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
