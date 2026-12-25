// Pruebas de la casilla de añadir de la Compra. Con datos inventados y un Supabase de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('Compra: al escribir salen los productos ya comprados y se añaden de un toque', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => {
      S.stores = ['Lidl', 'Aldi']; S.shop = [{ id: 'x', name: 'Lentejas', qty: 1, done: false }];
      const N = (n, c, o) => (S.shopN[shopKey(n)] = { n, c, t: TD(), ...o });
      S.shopN = {}; N('Lechuga', 2, { st: 'Aldi' }); N('Leche', 9, { st: 'Lidl', p: 1.5, ai: 'Bebidas' }); N('Lentejas', 5); N('Café con leche', 20); N('Pan', 30);
      view = 'comidas'; ckTab = 'compra'; render();
    });
    const sug = () => pg.evaluate(() => [...document.querySelectorAll('.shsg')].map(b => b.innerText.replace(/\s+/g, ' ').trim()));
    const lista = () => pg.evaluate(() => S.shop.map(s => [s.name, s.st || '', s.price].join('|')));
    assert.deepEqual(await sug(), []);
    await pg.locator('#s1').pressSequentially('LE');
    assert.deepEqual(await sug(), ['Leche Lidl', 'Lentejas Ya en la lista', 'Lechuga Aldi', 'Café con leche', 'Añadir «LE»']);
    await pg.click('.shsg:first-child');
    assert.deepEqual(await lista(), ['Lentejas||', 'Leche|Lidl|1.5']);
    assert.equal(await pg.evaluate(() => S.shopN.leche.ai + S.shopN.leche.c), 'Bebidas10', 'recuerda su pasillo');
    assert.equal(await pg.inputValue('#s1'), '');
    assert.equal(await pg.evaluate(() => document.activeElement.id), 's1');
    // Repetido: no se duplica. Nuevo: con Intro, o con la última fila.
    await pg.fill('#s1', 'leche'); await pg.press('#s1', 'Enter');
    assert.equal((await lista()).length, 2);
    await pg.fill('#s1', 'mango "maduro"'); await pg.press('#s1', 'Enter');
    await pg.fill('#s1', 'kiwi'); await pg.click('.shsg');
    assert.deepEqual((await lista()).slice(2), ['Mango "maduro"||0', 'Kiwi||0']);
    await pg.press('#s1', 'Enter'); // vacía: no añade nada
    assert.equal((await lista()).length, 4);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
