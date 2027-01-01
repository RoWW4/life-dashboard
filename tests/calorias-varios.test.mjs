// Calorías: dejar pulsado un alimento del día empieza a elegir varios, y se borran juntos (con «Deshacer»). Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

const op = { skip: !pw && 'Playwright no está instalado', timeout: 60000 };
test('elegir varios alimentos y borrarlos juntos', op, async () => {
  const app = await startApp(cloud()),
    pg = await app.open();
  try {
    await pg.setViewportSize({ width: 390, height: 844 });
    await pg.evaluate(() => {
      const f = (i, n, m) => ({ id: i, m, n, e: '🍽️', b: [100, 5, 10, 3], q: 100, u: 'g', un: '', uw: 0, kcal: 100, p: 5, c: 10, g: 3 });
      NU().dia[nuDay] = [f('a', 'Pan', 'cen'), f('b', 'Queso', 'cen'), f('c', 'Tomate', 'cen'), f('d', 'Arroz', 'com')];
      ch();
      A.go('comidas');
      A.cktab('kcal');
    });
    const ids = () => pg.evaluate(() => nuDayL(nuDay).map(x => x.id).join('')),
      fila = i => pg.locator(`.nuits [data-sel="${i}"]`),
      cdp = await pg.context().newCDPSession(pg),
      dedo = async (i, ms, dy = 0) => {
        await fila(i).scrollIntoViewIfNeeded();
        const r = await fila(i).boundingBox(),
          p = y => [{ x: r.x + 60, y: r.y + r.height / 2 + y }];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: p(0) });
        if (dy) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: p(dy) });
        await pg.waitForTimeout(ms);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      },
      barra = () => pg.locator('#nuselb span').innerText();
    await pg.waitForTimeout(1200); // la entrada de las tarjetas
    await dedo('a', 650, 30); // deslizar no elige
    assert.equal(await pg.locator('#nuselb').count(), 0);
    await dedo('a', 650);
    assert.equal(await barra(), '1 seleccionado');
    assert.equal(await pg.locator('.ov').count(), 0);
    await pg.waitForTimeout(900);
    await fila('c').click(); // ya eligiendo, tocar marca en vez de abrir
    assert.equal(await barra(), '2 seleccionados');
    await fila('b').click();
    await fila('b').click();
    await pg.evaluate(() => render()); // un repintado (llega algo del otro dispositivo) no pierde lo elegido
    assert.equal(await pg.locator('.nuits .sel').count(), 2);
    if (process.env.FOTO) await pg.screenshot({ path: process.env.FOTO });
    await pg.click('[data-a="nuseldel"]');
    assert.equal(await ids(), 'bd');
    assert.equal(await pg.locator('#nuselb').count(), 0);
    await pg.click('#toast button');
    assert.equal(await ids(), 'abcd'); // vuelven a su sitio
    await pg.click('[data-a="nuselm"]'); // con el botón: la primera pulsación empieza, la segunda marca todo
    assert.ok(await pg.locator('[data-a="nuseldel"]').isDisabled());
    await pg.click('[data-a="nuselm"]');
    assert.equal(await barra(), '3 seleccionados');
    await pg.click('[data-a="nuselx"]');
    assert.equal(await pg.locator('.nuits .sel').count(), 0);
    await fila('b').click(); // fuera del modo, tocar abre el alimento como siempre
    assert.equal(await pg.locator('.ov').count(), 1);
    await pg.evaluate(() => document.querySelectorAll('.ov').forEach(x => x.remove()));
    await fila('b').click({ button: 'right' });
    assert.equal(await barra(), '1 seleccionado');
    await pg.evaluate(() => A.go('dia')); // al salir de la sección se cancela
    assert.equal(await pg.locator('#nuselb').count(), 0);
    assert.equal(await ids(), 'abcd');
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});
