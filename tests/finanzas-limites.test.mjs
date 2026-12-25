// Límite al mes por categoría (Finanzas → Gasto del mes): opcional. Con datos inventados y un Supabase de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';
const skip = !pw && 'Playwright no está instalado';

test('Límite por categoría: por defecto no hay; se pone, avisa al pasarse y se quita', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => {
      const T = (cat, amt) => ({ id: cat + amt, t: 'g', cat, amt, date: TD(), desc: 'Prueba' });
      S.tx = [T('Supermercado', 85), T('Ocio', 40)]; S.budget = 0; finOff = 0; view = 'fin'; render();
    });
    const fila = c => pg.evaluate(c => { const r = document.querySelector(`.catrow[data-i="${c}"]`), b = r.querySelector('.bar div').style; return [r.querySelector('.mu').innerText.replace(/\s/g, ' '), b.width, b.background].join('|'); }, c);
    assert.match(await fila('Ocio'), /1 mov\. · 32% del gasto/);
    const pon = async (c, v) => { await pg.click(`.catrow[data-i="${c}"]`); await pg.click('[data-lim]'); await pg.fill('#cfi', v); await pg.click('.ov #ok'); await pg.waitForSelector('.cdlim'); const t = await pg.innerText('.cdlim'); await pg.evaluate(() => document.querySelector('.ov').remove()); return t; };
    assert.match(await pon('Supermercado', '100'), /100,00/);
    assert.match(await fila('Supermercado'), /^Quedan 15,00 € de 100,00 €\|85%\|var\(--wa\)/);
    assert.match(await fila('Ocio'), /1 mov/, 'las demás siguen igual');
    await pon('Supermercado', '62,50');
    assert.match(await fila('Supermercado'), /^Te has pasado 22,50 €\|100%\|var\(--er\)/);
    assert.match(await pon('Supermercado', ''), /Sin límite/);
    assert.match(await fila('Supermercado'), /1 mov/);
    await pon('Ocio', 'abc');
    assert.deepEqual(await pg.evaluate(() => S.catLim), {}, 'un importe no válido no cambia nada');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('Límites puestos en dos dispositivos se juntan', { skip, timeout: 60000 }, async () => {
  const st = cloud(), app = await startApp(st);
  const idle = pg => pg.waitForFunction(() => !pushT && !pushing && /Sincronizado/.test(syncTxt), null, { timeout: 20000 });
  try {
    const A1 = await app.open(), B1 = await app.open();
    await idle(A1); await idle(B1);
    await A1.evaluate(() => { S.catLim = { ...S.catLim, Ocio: 50 }; save(); }); await idle(A1);
    await B1.evaluate(() => { S.catLim = { ...S.catLim, Hogar: 80 }; save(); }); await idle(B1);
    assert.deepEqual(st.db.ldb_state[0].data.catLim, { Ocio: 50, Hogar: 80 });
  } finally { await app.close(); }
});

test('Saldo tras las facturas: resta solo las que faltan este mes y desaparece cuando no queda ninguna', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const ver = pagadas => pg.evaluate(pagadas => {
      const m = TD().slice(0, 7), F = (id, amt) => ({ id, name: 'Pago ' + id, t: 'g', amt, cat: 'Hogar', day: +TD().slice(8), from: m });
      S.fixed = [F('uno', 30), F('dos', 20)];
      S.tx = pagadas.map(id => ({ id: 't' + id, t: 'g', fid: id, amt: id === 'uno' ? 30 : 20, cat: 'Hogar', date: TD(), desc: 'Pago ' + id }));
      S.acct = { bal: 40, d: TD(), t: Date.now(), seen: 0 }; showMoney = true; finOff = 0; view = 'fin'; render();
      const e = document.querySelector('.acfx'); return e ? e.innerText.replace(/\s+/g, ' ') + (e.querySelector('strong.er') ? ' rojo' : '') : null;
    }, pagadas);
    assert.match(await ver([]), /Faltan 2 este mes · 50,00 € -10,00 € rojo/);
    assert.match(await ver(['uno']), /Falta 1 este mes · 20,00 € 20,00 €$/);
    assert.equal(await ver(['uno', 'dos']), null);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
