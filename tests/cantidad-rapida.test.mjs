// Calorías: cantidad en los apuntes «rápidos» (la mitad, dos…), sin perder los datos de la ración entera. Datos inventados.
// Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('apunte rápido: la mitad cuenta la mitad y se puede volver a la ración entera', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.evaluate(() => {
      NU().dia[TD()] = [{ id: 'k', m: 'com', n: 'Plato prueba', e: '🌯', q: 1, u: 'r', un: 'ración', kcal: 501, p: 25, c: 41, g: 20 }];
      ch(); view = 'comidas'; A.cktab('kcal');
    });
    const x = () => pg.evaluate(() => { const { kcal, p, c, g, q, e, r } = nuDayL(TD())[0]; return { kcal, p, c, g, q, e, r }; });
    await pg.click('[data-a="nued"]');
    await pg.click('[data-c="0.5"]');
    assert.equal(await pg.locator('[data-c].on').innerText(), 'La mitad');
    if (process.env.FOTO) await pg.waitForTimeout(600);
    if (process.env.FOTO) await pg.screenshot({ path: process.env.FOTO });
    await pg.click('#ok');
    assert.deepEqual(await x(), { kcal: 251, p: 12.5, c: 20.5, g: 10, q: 0.5, e: '🌯', r: [501, 25, 41, 20] });
    assert.match(await pg.locator('.nukq').innerText(), /½ ración/);
    // Al volver a abrirlo salen los datos de la entera; de la mitad a la entera no se pierde nada.
    await pg.click('[data-a="nued"]');
    assert.equal(await pg.inputValue('#qk'), '501');
    assert.equal(await pg.inputValue('#qq'), '0.5');
    await pg.click('[data-c="1"]');
    await pg.click('#ok');
    assert.deepEqual(await x(), { kcal: 501, p: 25, c: 41, g: 20, q: 1, e: '🌯', r: undefined });
    // Uno nuevo, con los botones de más y menos.
    await pg.evaluate(() => nuQuick('cen'));
    await pg.fill('#qn', 'Otro'); await pg.fill('#qk', '200'); await pg.click('[data-s="1"]'); await pg.click('#ok');
    assert.deepEqual(await pg.evaluate(() => (y => [y.kcal, y.q, nuQty(y)])(nuDayL(TD())[1])), [300, 1.5, '1½ raciones']);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
