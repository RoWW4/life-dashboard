// Calorías: quitar de una comida un grupo entero ya apuntado, sin borrar el grupo guardado ni lo demás. Datos inventados.
// Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('quitar un grupo de la comida: solo sus alimentos, solo ese día, y se puede deshacer', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.evaluate(() => {
      const s = NU(), a = (id, n, m) => ({ id, n, m, e: '🍚', kcal: 100, p: 5, c: 10, g: 2 });
      s.grupos = [{ id: 'g1', n: 'Grupo prueba', m: 'com', it: [a('', 'Arroz'), a('', 'Pollo')] }];
      s.dia[TD()] = [a('1', 'Arroz', 'com'), a('2', 'Pollo', 'com'), a('3', 'Yogur', 'com'), a('4', 'Arroz', 'cen')];
      s.dia[addD(TD(), -1)] = [a('5', 'Arroz', 'com'), a('6', 'Pollo', 'com')];
      ch(); view = 'comidas'; A.cktab('kcal');
    });
    const ids = () => pg.evaluate(() => nuDayL(TD()).map(x => x.id).sort().join());
    await pg.click('.nugrow');
    if (process.env.FOTO) await pg.locator('.numeal', { has: pg.locator('.nugrow') }).screenshot({ path: process.env.FOTO });
    await pg.click('[data-a="nugquit"]');
    assert.equal(await ids(), '3,4');
    assert.equal(await pg.evaluate(() => nuGrupos().length), 1);
    assert.equal(await pg.evaluate(() => nuDayL(addD(TD(), -1)).length), 2);
    await pg.getByText('Deshacer').click();
    assert.equal(await ids(), '1,2,3,4');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('dos grupos en la misma comida salen los dos, y «Guardar como grupo» solo coge lo que aún no es de ninguno', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.evaluate(() => {
      const s = NU(), a = (id, n) => ({ id, n, m: 'des', e: '🍞', kcal: 100, p: 5, c: 10, g: 2 });
      s.grupos = [{ id: 'g1', n: 'Tostadas prueba', m: 'des', it: [a('', 'Pan'), a('', 'Queso')] }];
      s.dia[TD()] = ['Pan', 'Queso', 'Leche', 'Cacao'].map((n, i) => a('' + i, n));
      ch(); view = 'comidas'; A.cktab('kcal');
    });
    await pg.click('[data-a="nugsave"]');
    assert.deepEqual(await pg.locator('.nuger b').allInnerTexts(), ['Leche', 'Cacao']);
    await pg.fill('#gn', 'Vaso prueba');
    await pg.click('#ok');
    assert.deepEqual(await pg.locator('.nugrow .g > b').allInnerTexts(), ['Tostadas prueba', 'Vaso prueba']);
    assert.equal(await pg.locator('.nuits > .nuit:not(.nugrow)').count(), 0);
    if (process.env.FOTO2) await pg.locator('.numeal', { has: pg.locator('.nugrow') }).screenshot({ path: process.env.FOTO2 });
    // Cada uno se abre y se quita por su lado.
    await pg.locator('.nugrow').nth(1).click();
    assert.equal(await pg.locator('.nugin').count(), 1);
    await pg.click('[data-a="nugquit"]');
    assert.equal(await pg.evaluate(() => nuDayL(TD()).map(x => x.n).join()), 'Pan,Queso');
    // El mismo grupo dos veces sale dos veces.
    await pg.evaluate(() => nuPutGrupo('g1'));
    assert.equal(await pg.locator('.nugrow').count(), 2);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
