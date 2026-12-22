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
