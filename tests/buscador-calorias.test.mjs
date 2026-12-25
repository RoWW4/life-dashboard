// Prueba del buscador de alimentos de Calorías (ventana «Añadir»): si la base de productos falla, se reintenta sola;
// no repite consultas, enseña al momento lo ya buscado y encuentra las palabras en cualquier orden.
// Open Food Facts se simula. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

const prod = (code, n, kcal = 100) => ({ code, product_name: n, brands: '', nutriments: { 'energy-kcal_100g': kcal } });

async function abre(responde) {
  const ped = [];
  const app = await startApp(cloud(), {
    extra: ctx =>
      ctx.route(/openfoodfacts\.org/, async r => {
        const u = new URL(r.request().url()),
          // Del buscador nuevo, las palabras sueltas: «cereal (miel OR miel*) countries:…» → «cereal miel»
          q = u.searchParams.get('search_terms') || u.searchParams.get('q').replace(/ countries:.*/, '').replace(/\((\w+) OR [^)]*\)/g, '$1');
        ped.push(q);
        const x = await responde(q, ped.length),
          headers = { 'access-control-allow-origin': '*' };
        await (x === null
          ? r.fulfill({ status: 503, contentType: 'text/html', body: '<html>', headers })
          : r.fulfill({ contentType: 'application/json', body: JSON.stringify({ products: x, hits: x }), headers })
        ).catch(() => {});
      })
  });
  const pg = await app.open();
  await pg.evaluate(() => nuAdd('des'));
  return { app, pg, ped, off: () => pg.locator('.nuoff').innerText() };
}
const op = { skip: !pw && 'Playwright no está instalado', timeout: 60000 };

test('si la base falla las primeras veces, reintenta sola sin volver a escribir', op, async () => {
  const { app, pg, ped } = await abre((q, n) => (n < 3 ? null : [prod('1', 'Galletas Prueba')]));
  try {
    await pg.fill('#nuq', 'galletas prueba');
    await pg.waitForSelector('.nuoff [data-f]', { timeout: 12000 });
    assert.equal(ped.length, 3);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('si no contesta nunca, lo dice y deja un botón para reintentar', op, async () => {
  let va = false;
  const { app, pg } = await abre(() => (va ? [prod('1', 'Galletas Prueba')] : null));
  try {
    await pg.fill('#nuq', 'galletas');
    await pg.waitForSelector('.nuoff [data-x="reoff"]', { timeout: 20000 });
    va = true;
    await pg.click('.nuoff [data-x="reoff"]');
    await pg.waitForSelector('.nuoff [data-f]', { timeout: 5000 });
  } finally {
    await app.close();
  }
});

test('no repite consultas y enseña mientras lo ya encontrado que encaja', op, async () => {
  let suelta;
  const { app, pg, ped, off } = await abre(q =>
    q === 'cereal'
      ? [prod('1', 'Cereales Miel'), prod('2', 'Cereales Choco')]
      : new Promise(ok => (suelta = () => ok([prod('1', 'Cereales Miel'), prod('3', 'Cereales Miel y Nueces')])))
  );
  try {
    await pg.fill('#nuq', 'cereal');
    await pg.waitForSelector('.nuoff [data-f]');
    await pg.fill('#nuq', 'cereal '); // un espacio detrás no cambia la búsqueda
    await pg.waitForTimeout(1200);
    assert.deepEqual(ped, ['cereal']);
    await pg.fill('#nuq', 'cereal miel');
    assert.match(await off(), /Cereales Miel/); // al momento, sin esperar a la red
    assert.doesNotMatch(await off(), /Choco/);
    await pg.click('.numsel [data-m="cen"]'); // cambiar de comida a media búsqueda no la repite ni la pierde
    await pg.waitForTimeout(1200);
    suelta();
    await pg.waitForFunction(() => /Nueces/.test(document.querySelector('.nuoff').innerText), null, { timeout: 5000 });
    assert.deepEqual(ped, ['cereal', 'cereal miel']);
    await pg.fill('#nuq', 'cereal'); // lo ya buscado sale al momento
    await pg.waitForFunction(() => /Choco/.test(document.querySelector('.nuoff').innerText), null, { timeout: 300 });
    assert.equal(ped.length, 2);
  } finally {
    await app.close();
  }
});

test('en tus alimentos y los comunes, las palabras valen en cualquier orden y en plural', op, async () => {
  const { app, pg } = await abre(() => []);
  try {
    const sale = async q => (await pg.fill('#nuq', q), pg.locator('.nulist > [data-f]').allInnerTexts());
    assert.match((await sale('griego yogur'))[0] || '', /Yogur griego/);
    assert.match((await sale('huevos'))[0] || '', /^\W*Huevo/);
    assert.match((await sale('leches desnat')).join(), /Leche desnatada/);
    assert.match((await sale('yogur'))[0] || '', /Yogur/); // primero lo que empieza por lo escrito
    assert.equal((await sale('zzz')).length, 0);
  } finally {
    await app.close();
  }
});

test('cada producto lleva el color de su súper, como en Compra, y sin repetirlo en el nombre', op, async () => {
  const { app, pg } = await abre(() => [
    { ...prod('8480000000019', 'Yogur prueba'), brands: 'Hacendado' },
    { ...prod('2', 'Yogur natural'), brands: 'Marca', stores: 'carrefour-fr' },
    { ...prod('3', 'Yogur sin tienda'), brands: 'Otra' }
  ]);
  try {
    await pg.fill('#nuq', 'yogur');
    await pg.waitForSelector('.nuoff [data-f]');
    const R = await pg.$$eval('.nuoff [data-f]', L =>
      L.map(x => [x.querySelector('.g b').textContent, x.querySelector('.nustn')?.textContent || '', x.style.getPropertyValue('--c')])
    );
    const col = await pg.evaluate(() => [stCol('Mercadona'), stCol('Carrefour')]);
    assert.deepEqual(R, [
      ['Yogur prueba', 'Mercadona', col[0]],
      ['Yogur natural · Marca', 'Carrefour', col[1]],
      ['Yogur sin tienda · Otra', '', '']
    ]);
  } finally {
    await app.close();
  }
});
