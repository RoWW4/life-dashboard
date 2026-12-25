// Documentos, Vivienda y Ajustes en el móvil: listas cortas. Con datos inventados y un Supabase de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';
const skip = !pw && 'Playwright no está instalado';
const movil = async app => { const pg = await app.open(); await pg.setViewportSize({ width: 390, height: 800 }); return pg; };

test('Ajustes en el móvil: lista, abrir un panel y volver (botón y «atrás» del móvil)', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await movil(app);
    await pg.evaluate(() => A.go('ajus'));
    assert.equal(await pg.locator('.ajr').count(), 11);
    assert.equal(await pg.locator('#m .card[data-k]').count(), 0, 'los paneles no se ven en la lista');
    const abierto = () => pg.evaluate(() => [...document.querySelectorAll('#m .card[data-k]')].map(c => c.dataset.k).join());
    await pg.click('[data-a="ajs"][data-i="dinero"]');
    assert.equal(await abierto(), 'dinero');
    // Una ventana encima: «atrás» cierra la ventana y el panel sigue abierto.
    await pg.click('[data-a="eb2"]');
    await pg.goBack();
    await pg.waitForFunction(() => !document.querySelector('.ov'));
    assert.equal(await abierto(), 'dinero');
    await pg.goBack();
    await pg.waitForSelector('.ajr');
    for (const k of await pg.evaluate(() => Object.keys(AJI))) {
      await pg.click(`[data-a="ajs"][data-i="${k}"]`);
      assert.equal(await abierto(), k);
      await pg.click('[data-a="ajback"]');
      await pg.waitForSelector('.ajr');
    }
    await pg.evaluate(() => A.go('ajus:bank'));
    assert.equal(await abierto(), 'bank', 'los avisos del banco abren su panel');
    await pg.setViewportSize({ width: 1300, height: 800 });
    await pg.waitForFunction(() => document.querySelectorAll('#m .card[data-k]').length === 11);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('Documentos: filtro por carpeta y buscador en todas', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await movil(app);
    await pg.evaluate(() => {
      const D = (id, name, cat) => ({ id, name, cat, url: 'https://example.com', notes: '', exp: '' });
      S.docs = [D('a', 'Papel uno', 'Coche'), D('b', 'Papel dos', 'Coche'), D('c', 'Papel tres', 'Hogar'), D('d', 'Papel raro', 'NoExiste')];
      view = 'docs'; render();
    });
    const filas = () => pg.locator('.docr').count();
    assert.equal(await filas(), 4);
    await pg.click('[data-a="dcf"][data-i="Coche"]');
    assert.equal(await filas(), 2);
    await pg.click('[data-a="nd"]');
    assert.equal(await pg.inputValue('#fd2'), 'Coche', 'el nuevo va a la carpeta elegida');
    await pg.waitForTimeout(450); // las ventanas no se cierran en sus primeros 400 ms
    await pg.click('.ov [data-close]');
    await pg.waitForFunction(() => !document.querySelector('.ov'));
    await pg.fill('#docq', 'tres');
    assert.equal(await filas(), 1, 'busca también en las demás carpetas');
    await pg.fill('#docq', '');
    assert.equal(await filas(), 4);
    await pg.click('[data-a="dcf"][data-i="Hogar"]');
    await pg.evaluate(() => { S.docs = S.docs.filter(d => d.cat !== 'Hogar'); render(); });
    assert.equal(await filas(), 3, 'si la carpeta se queda vacía, vuelven a salir todas');
    await pg.setViewportSize({ width: 1300, height: 800 });
    await pg.waitForFunction(() => document.querySelectorAll('.card.dcat').length === 2);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('Vivienda: ficha corta que se abre y sigue abierta al apuntar un paso', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await movil(app);
    await pg.evaluate(() => {
      S.viv = { at: TD(), items: [{ id: 'P1', n: 'Prueba', g: 'act', v: 'v', pr: 100000, tot: 112000, cuo: 400, paso: 0, vm: 'sale bien', mail: { to: 'a@example.com' } }, { id: 'P2', n: 'Otra', g: 'act', v: 'a' }] };
      view = 'viv'; render();
    });
    const c = pg.locator('.vvc').first();
    assert.match(await c.innerText(), /Sin confirmar[\s\S]*Paso 1 de 5/);
    assert.equal(await pg.locator('.vvb').count(), 0);
    await c.locator('.vvver').click();
    await c.locator('[data-a="vpaso"]').click();
    assert.match(await c.innerText(), /Paso 2 de 5[\s\S]*Ver menos[\s\S]*Sale bien/);
    assert.equal(await c.locator('a[href^="mailto:"]').count(), 1);
    await c.locator('.vvver').click();
    assert.equal(await pg.locator('.vvb').count(), 0);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
