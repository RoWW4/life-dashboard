// Compras en grupo: devoluciones enlazadas a su compra (x.dev, x.mia). Datos inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

const TX = [
  { id: 'c', t: 'g', amt: 50, cat: 'Ocio', date: '2026-11-28', desc: 'Entradas', bank: 'b1' },
  { id: 'r1', t: 'i', amt: 10, cat: 'Otros', date: '2026-11-29', desc: 'BIZUM DE PERSONA UNO CONCEPTO entradas', bank: 'b2' },
  { id: 'r2', t: 'i', amt: 20, cat: 'Otros', date: '2026-12-02', desc: 'BIZUM DE PERSONA DOS CONCEPTO Sin concepto', bank: 'b3' }
];

test('una devolución enlazada resta de su compra, en su mes, y no es ingreso', { skip: !pw }, async () => {
  const st = cloud(); st.db.ldb_state[0].data.tx = JSON.parse(JSON.stringify(TX));
  const app = await startApp(st);
  try {
    const a = await app.open();
    const r = await a.evaluate(() => {
      const T = i => S.tx.find(x => x.id === i), nov = '2026-11', dic = '2026-12',
        foto = () => ({ gN: spent(nov), gD: spent(dic), iN: income(nov).length, iD: income(dic).length, oc: (byCat(nov).find(e => e[0] === 'Ocio') || [0, 0])[1] });
      const o = { antes: foto() };
      T('r1').dev = 'c'; T('r2').dev = 'c'; T('c').mia = 10;
      o.con = foto(); o.sum = devSum(T('c')); o.nom = [devName(T('r1')), devName(T('r2'))]; o.cat = T('r1').cat;
      T('c').mano = 10; o.mano = foto(); o.manoS = devSum(T('c')); T('c').enc = true; o.manoE = foto(); delete T('c').enc; delete T('c').mano;
      T('c').ex = true; o.ex = foto(); delete T('c').ex;
      T('c').enc = true; o.enc = foto(); delete T('c').enc;
      T('c').cat = 'Otros'; o.otros = foto(); T('c').cat = 'Ocio';
      // Dividida con encargo: la devolución cubre primero el encargo (15) y el resto se reparte entre lo tuyo.
      T('c').parts = [{ cat: 'Ocio', amt: 20 }, { cat: 'Restaurantes', amt: 15 }, { cat: 'Ocio', amt: 15, enc: true }];
      o.div = foto(); o.divS = devSum(T('c')); o.suma = TXP().filter(x => x.t === 'i').reduce((s, x) => s + x.amt, 0); delete T('c').parts;
      const c = S.tx.shift(); o.sin = foto(); S.tx.unshift(c);
      return o;
    });
    assert.deepEqual(r.antes, { gN: 50, gD: 0, iN: 1, iD: 1, oc: 50 });
    assert.deepEqual(r.con, { gN: 20, gD: 0, iN: 0, iD: 0, oc: 20 });
    assert.deepEqual(r.sum, { n: 2, dev: 30, mio: 20, falta: 10 });
    assert.deepEqual(r.nom, ['Persona Uno · Entradas', 'Persona Dos']);
    assert.equal(r.cat, 'Otros', 'no cambia lo guardado');
    assert.deepEqual(r.mano, { gN: 10, gD: 0, iN: 0, iD: 0, oc: 10 }, 'lo pagado en mano también resta');
    assert.deepEqual(r.manoS, { n: 3, dev: 40, mio: 10, falta: 0 }); assert.equal(r.manoE.gN, 0);
    assert.equal(r.ex.gN, 0); assert.equal(r.ex.iN, 0);
    assert.equal(r.enc.gN, 0); assert.equal(r.enc.iN, 0);
    assert.equal(r.otros.gN, 20);
    assert.ok(Math.abs(r.div.gN - 20) < 0.001 && Math.abs(r.suma - 30) < 0.001); assert.equal(r.divS.mio, 20);
    assert.deepEqual(r.sin, { gN: 0, gD: 0, iN: 1, iD: 1, oc: 0 }, 'sin la compra, vuelven a ser ingresos');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('las ventanas enlazan y quitan, y dos dispositivos pueden enlazar a la vez', { skip: !pw }, async () => {
  const st = cloud(); st.db.ldb_state[0].data.tx = JSON.parse(JSON.stringify(TX));
  const app = await startApp(st);
  try {
    const a = await app.open(), b = await app.open();
    await a.evaluate(() => devForm(S.tx.find(x => x.id === 'c')));
    await a.check('.dvr input[value=r1]'); await a.fill('#dvm', '10'); await a.fill('#dvh', '5');
    assert.match(await a.textContent('#dvs'), /Tuyo: 35,00.*Faltan 25,00/);
    await b.evaluate(() => devPick(S.tx.find(x => x.id === 'r2')));
    st.barrier = 2;
    await Promise.all([a.click('#ok'), b.click('.dvr[data-k=c]')]);
    const nube = () => Object.fromEntries(st.db.ldb_state[0].data.tx.map(x => [x.id, x]));
    for (let i = 0; i < 60 && !(nube().r1.dev && nube().r2.dev); i++) await new Promise(r => setTimeout(r, 250));
    assert.equal(nube().r1.dev, 'c'); assert.equal(nube().r2.dev, 'c'); assert.equal(nube().c.mia, 10); assert.equal(nube().c.mano, 5);
    await b.evaluate(() => devPick(S.tx.find(x => x.id === 'r2'))); await b.click('#dvno');
    assert.equal(await b.evaluate(() => 'dev' in S.tx.find(x => x.id === 'r2')), false);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('sugiere la compra de cada Bizum recibido, sin enlazar nada hasta confirmarlo', { skip: !pw }, async () => {
  const hoy = n => { const d = new Date(); d.setDate(d.getDate() - n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const g = (id, amt, cat, n, desc, m) => ({ id, t: 'g', amt, cat, date: hoy(n), desc, ...m }), i = (id, amt, n, desc, m) => ({ id, t: 'i', amt, cat: 'Otros', date: hoy(n), desc, ...m });
  const st = cloud(); st.db.ldb_state[0].data.tx = [
    g('cine', 40, 'Ocio', 5, 'Cines Prueba'), g('cena', 60, 'Restaurantes', 6, 'Bar Prueba'), g('super', 80, 'Supermercado', 3, 'Super Prueba', { note: 'regalo especial' }), g('viejo', 40, 'Ocio', 50, 'Cines Prueba'),
    i('b1', 8, 3, 'BIZUM DE PERSONA UNO CONCEPTO Cine'), i('b2', 8, 3, 'BIZUM DE PERSONA DOS CONCEPTO Dooom'), i('b3', 20, 2, 'BIZUM DE PERSONA TRES CONCEPTO Cena'),
    i('b4', 500, 3, 'BIZUM DE PERSONA UNO CONCEPTO Cine'), i('b5', 8, 45, 'BIZUM DE PERSONA UNO CONCEPTO Cine'), i('b6', 8, 3, 'Transferencia de alguien'), i('b7', 8, 3, 'BIZUM DE PERSONA UNO CONCEPTO Cine', { ndv: true })];
  const app = await startApp(st);
  try {
    const a = await app.open();
    const sug = () => a.evaluate(() => Object.fromEntries(devSugs().map(({ x, y }) => [x.id, y && y.id])));
    assert.deepEqual(await sug(), { b1: 'cine', b2: 'cine', b3: 'cena', b4: null });
    assert.equal(await a.evaluate(() => S.tx.some(x => x.dev)), false, 'no enlaza nada solo');
    // No propone más de lo que costó la compra.
    assert.equal(await a.evaluate(() => { const c = S.tx.find(x => x.id === 'cine'); c.mia = 32; const r = devSugs().filter(s => s.y === c).length; delete c.mia; return r; }), 1);
    // El aviso abre la ventana y va de uno en uno: sí, deshacer, siguiente, no es devolución y elegir otra.
    await a.setViewportSize({ width: 390, height: 844 });
    await a.evaluate(() => { view = 'fin'; render(); });
    assert.match(await a.textContent('.dvav'), /4 Bizum sin enlazar/);
    await a.click('.dvav');
    const dev = id => a.evaluate(q => S.tx.find(x => x.id === q).dev, id), orden = await a.evaluate(() => devSugs().map(s => s.x.id));
    assert.equal(orden[0], 'b3'); assert.match(await a.textContent('.ov'), /Bizum 1 de 4.*Bar Prueba/s);
    await a.click('#dvsi'); assert.equal(await dev('b3'), 'cena');
    await a.evaluate(() => document.querySelector('#toast button').click()); assert.equal(await dev('b3'), undefined);
    assert.match(await a.textContent('.ov'), /Bizum 2 de 4/);
    await a.evaluate(() => document.querySelectorAll('.ov').forEach(e => e.remove()));
    await a.evaluate(() => devAsk(devPend().map(x => x.id).filter(q => q !== 'b2' && q !== 'b4')));
    for (let n = 0; n < 2; n++) {
      if (/500/.test(await a.textContent('.ov'))) await a.click('#dvnd');
      else { await a.click('#dvot'); await a.fill('#dvq', 'especial'); assert.match(await a.textContent('.dvr[data-k=super]'), /Regalo especial/); await a.click('.dvr[data-k=super]'); }
    }
    assert.equal(await dev('b2'), 'super'); assert.equal(await a.locator('.ov').count(), 0, 'al acabar se cierra');
    assert.deepEqual(Object.keys(await sug()).sort(), ['b1', 'b3']);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('un encargo se propone y se puede elegir aunque el Bizum venga redondeado o llegue antes', { skip: !pw }, async () => {
  const hoy = n => { const d = new Date(); d.setDate(d.getDate() - n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const st = cloud(); st.db.ldb_state[0].data.tx = [
    { id: 'e1', t: 'g', amt: 10.35, cat: 'Compras', enc: true, date: hoy(4), desc: 'Tienda · AAA', note: 'Encargo Marta', bank: 'k1' },
    { id: 'e2', t: 'g', amt: 56.7, cat: 'Compras', enc: true, date: hoy(5), desc: 'Tienda · BBB', bank: 'k2' },
    { id: 'o', t: 'g', amt: 90, cat: 'Compras', date: hoy(4), desc: 'Tienda · CCC', bank: 'k3' },
    { id: 'b1', t: 'i', amt: 10.5, cat: 'Otros', date: hoy(5), desc: 'BIZUM DE MARTA P L CONCEPTO Dos figuras', bank: 'k4' },
    { id: 'b2', t: 'i', amt: 56.7, cat: 'Otros', date: hoy(8), desc: 'BIZUM DE MARTA P L CONCEPTO magic', bank: 'k5' }];
  const app = await startApp(st);
  try {
    const a = await app.open();
    assert.deepEqual(await a.evaluate(() => Object.fromEntries(devSugs().map(({ x, y }) => [x.id, y && y.id]))), { b1: 'e1', b2: 'e2' });
    await a.evaluate(() => devPick(S.tx.find(x => x.id === 'b1')));
    assert.equal(await a.getAttribute('.dvr >> nth=0', 'data-k'), 'e1', 'la de importe parecido, primero');
    await a.click('.dvr[data-k=e1]');
    const r = await a.evaluate(() => { const m = [...new Set(S.tx.map(x => mon(x.date)))]; return { g: m.reduce((s, x) => s + spent(x), 0), i: m.flatMap(x => income(x)).map(x => x.id) }; });
    assert.equal(r.g, 90, 'el encargo no cuenta como gasto'); assert.deepEqual(r.i, ['b2']);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
