// En el móvil, abrir una ventana no saca el teclado: el cursor solo se pone al tocar la casilla. En el ordenador, sí se pone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cloud, startApp, pw, FAKE } from './harness.mjs';

test('teclado en ventanas: móvil y ordenador', { skip: !pw && 'sin Playwright' }, async () => {
  const st = cloud(), app = await startApp(st);
  try {
    const pc = await app.open();
    const foco = pg => pg.evaluate(() => document.activeElement.id);
    await pc.evaluate(() => CF('Nombre', () => {}, 'uno'));
    assert.equal(await foco(pc), 'cfi');

    const ctx = await pc.context().browser().newContext({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true });
    await ctx.exposeFunction('__db', raw => st.handle(raw, 'M'));
    await ctx.route(/^https:\/\//, r => r.abort());
    await ctx.route(/supabase-js@.*\/supabase\.js/, r => r.fulfill({ contentType: 'text/javascript', body: FAKE }));
    const pg = await ctx.newPage();
    await pg.goto(pc.url());
    await pg.waitForFunction(() => typeof cloudOK !== 'undefined' && cloudOK === true);
    await pg.evaluate(() => CF('Nombre', () => {}, 'uno'));
    assert.equal(await foco(pg), '');
    await pg.tap('#cfi'); // al tocarla sí, con lo que había ya seleccionado
    assert.equal(await foco(pg), 'cfi');
    await pg.keyboard.type('dos');
    assert.equal(await pg.inputValue('#cfi'), 'dos');

    // Cantidad de un alimento: tampoco con el foco que se pide un poco después de abrir.
    await pg.evaluate(() => nuQtyForm({ id: 'x', n: 'Prueba', e: '🍪', b: [450, 7, 70, 16] }, 'des'));
    await pg.waitForTimeout(150);
    assert.equal(await foco(pg), '');

    // Teclado abierto (simulado): la ventana cabe en el hueco y su botón se ve.
    await pg.evaluate(() => {
      nuObjForm();
      Object.defineProperty(visualViewport, 'height', { value: 450, configurable: true });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => ['.dlg', '#ok'].map(q => document.querySelector(q).getBoundingClientRect()).map(b => [b.top, b.bottom]));
    assert.ok(r.every(([a, b]) => a >= 0 && b <= 450), JSON.stringify(r));
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});
