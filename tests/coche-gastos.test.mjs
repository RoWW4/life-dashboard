// Coche → Gastos: reparto del año por tipo y coste por km. Con datos inventados y un Supabase de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';
const skip = !pw && 'Playwright no está instalado';

test('Gastos del coche por tipo: se reconocen solos, se corrigen a mano y el coste por km sale de las lecturas', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const tipos = await pg.evaluate(() => {
      S.fixed = [{ id: 'f1', name: 'Seguro anual', t: 'g', amt: 200, cat: 'Coche' }];
      const T = (desc, amt, date, x = {}) => ({ id: desc + date, t: 'g', cat: 'Coche', amt, desc, date, ...x });
      S.tx = [T('Gasolinera Norte', 100, '2025-03-01'), T('E.S. Prueba', 50, '2025-06-01'), T('Neumáticos Sur', 80, '2025-05-01'),
        T('Recibo 123', 200, '2025-04-01', { fid: 'f1' }), T('Cosa rara', 20, '2025-02-01'), T('Cosa rara', 10, '2025-08-01')];
      return S.tx.map(carGt);
    });
    assert.deepEqual(tipos, ['gas', 'gas', 'tal', 'seg', 'otr', 'otr']);
    const pk = P => pg.evaluate(P => { const r = carPerKm('2025', carTx(), { km: P.map(([d, km]) => ({ d, km })), vis: [], mt: [] }); return r && [Math.round(r.v * 1000) / 1000, r.a, r.b, r.km]; }, P);
    assert.deepEqual(await pk([['2025-01-01', 1000], ['2025-12-31', 5600]]), [0.1, '2025-01-01', '2025-12-31', 4600]);
    assert.deepEqual(await pk([['2025-04-15', 1000], ['2025-07-15', 2300]]), [0.1, '2025-04-15', '2025-07-15', 1300], 'solo cuenta el gasto de esos días');
    assert.equal(await pk([['2025-06-01', 1000], ['2025-06-20', 2000]]), null, 'pocos días');
    assert.equal(await pk([['2025-01-01', 1000], ['2025-12-31', 1100]]), null, 'pocos km');
    assert.equal(await pk([]), null);
    assert.equal(await pk([['2026-01-05', 1000]]), null);
    await pg.evaluate(() => { carOff = (2025 - new Date().getFullYear()) * 12; carTab = 'res'; view = 'coche'; showMoney = true; render(); });
    const caja = () => pg.evaluate(() => [...document.querySelectorAll('.cgt button')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
    assert.deepEqual(await caja(), ['Combustible 150,00 €', 'Taller 80,00 €', 'Seguro y tasas 200,00 €', 'Otros 30,00 €']);
    await pg.click('.cgt [data-i="otr:2025"]');
    await pg.selectOption('[data-q]', 'tal');
    assert.equal(await pg.locator('.ov').count(), 0, 'sin nada más en Otros, se cierra');
    assert.deepEqual(await caja(), ['Combustible 150,00 €', 'Taller 110,00 €', 'Seguro y tasas 200,00 €']);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
