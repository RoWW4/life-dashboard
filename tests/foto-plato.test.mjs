// Prueba de «Foto del plato» (Calorías → Añadir): la respuesta de la IA se lee aunque venga mal formada, los alimentos se
// corrigen antes de guardar y nada se pierde al cerrar una ventana. El servicio se simula. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';
import { leer } from '../supabase/functions/foto-plato/leer.js';

test('lee la respuesta de la IA, también con comillas de más, y la limpia', () => {
  const bien = '```json\n{"plato":"Salmón con arroz","alimentos":[{"n":"salmón","g":150,"b":[208,20,0,13]}]}\n```';
  assert.deepEqual(leer(bien), { plato: 'Salmón con arroz', alimentos: [{ n: 'salmón', g: 150, b: [208, 20, 0, 13] }] });
  const roto = '{"plato":"Pescado","alimentos":[{"n":"pescado","g":120,"b":[150,20,0,7]"},{"n":"patatas asadas","g":100,"b":[90,2,15,3]"}]}';
  assert.deepEqual(leer(roto).alimentos.map(a => [a.n, a.g, a.b[0]]), [['pescado', 120, 150], ['patatas asadas', 100, 90]]);
  assert.equal(leer('{"alimentos":[{"n":"pan","g":60,"b":[250,8,45,3]","u":"2 rebanadas"}]}').alimentos[0].u, '2 rebanadas');
  assert.equal(leer('No lo sé'), null);
  assert.deepEqual(leer('{"plato":"","alimentos":[]}').alimentos, []);
  const raro = leer({ plato: '<b>x', alimentos: [{ n: 'pan', g: 99999, b: [5000, 1, 1, 1] }, { n: 'Pan', g: 10 }, { n: 'aire', g: 0 }, { n: 'sopa', g: 200, b: [1, 2] }, null] });
  assert.deepEqual(raro, { plato: 'bx', alimentos: [{ n: 'pan', g: 2000, b: [900, 1, 1, 1] }, { n: 'sopa', g: 200, b: null }] });
});

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const AL = [
  { n: 'salmón', g: 150, b: [200, 20, 0, 13] },
  { n: 'arroz blanco', g: 100, b: [130, 2.7, 28, 0.3] },
  { n: 'tomates cherry', g: 50, b: [18, 1, 4, 0] },
  { n: 'cuscús', g: 100, b: [112, 3.8, 23, 0.2] }
];
const SALTEADO = [
  { code: '3', product_name: 'Pollo para salteado', brands: 'Hacendado', nutriments: { 'energy-kcal_100g': 300 } },
  { code: '1', product_name: 'Salteado de pollo', brands: 'Hacendado', nutriments: { 'energy-kcal_100g': 79, 'proteins_100g': 6 } },
  { code: '2', product_name: 'Salteado de pollo', brands: 'Carrefour', nutriments: { 'energy-kcal_100g': 90 } }
];
async function abre(resp, desc = '') {
  const app = await startApp(cloud(), {
      extra: ctx =>
        ctx.route(/openfoodfacts\.org/, r => {
          const x = /verdura/.test(decodeURIComponent(r.request().url())) ? [] : SALTEADO;
          return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ products: x, hits: x }), headers: { 'access-control-allow-origin': '*' } });
        })
    }),
    pg = await app.open();
  await pg.evaluate(r => {
    window.__n = 0;
    sb.functions = {
      invoke: async (s, { body }) => {
        window.__pide = [s, body.img.slice(0, 22), body.desc];
        const x = r[Math.min(window.__n++, r.length - 1)];
        return x.error ? { data: null, error: { context: { json: async () => x } } } : { data: x, error: null };
      }
    };
    nuAdd('com');
  }, resp);
  await pg.click('[data-x="foto"]');
  await pg.setInputFiles('.nufob input:not([capture])', { name: 'plato.png', mimeType: 'image/png', buffer: PNG });
  await pg.fill('#nufd', desc);
  await pg.click('#ok');
  return { app, pg };
}
const op = { skip: !pw && 'Playwright no está instalado', timeout: 60000 };

test('propone los alimentos, se corrigen los gramos, se quita uno y se guardan en su comida', op, async () => {
  const { app, pg } = await abre([{ plato: 'Salmón', alimentos: AL }]);
  try {
    await pg.waitForSelector('.nuger');
    assert.deepEqual(await pg.evaluate(() => window.__pide), ['foto-plato', 'data:image/jpeg;base64', '']);
    assert.deepEqual(await pg.locator('.nufon b:first-child').evaluateAll(L => L.filter(x => !x.closest('.nufom')).map(x => x.textContent)), ['Salmón', 'Arroz cocido', 'Tomate', 'Cuscús']);
    await pg.click('[data-q="0"]');
    await pg.click('[data-p="-1"]');
    await pg.fill('#nuqv', '100');
    await pg.click('#ok');
    await pg.waitForSelector('.nuger');
    assert.match(await pg.locator('.nugtot').innerText(), /459 kcal/); // 208 + 130 + 9 + 112
    await pg.click('[data-del="2"]');
    assert.match(await pg.locator('.nugtot').innerText(), /450 kcal/);
    await pg.click('.numsel [data-m="cen"]');
    await pg.click('#ok');
    const G = await pg.evaluate(() => S.nutri.dia[nuDay].map(x => [x.n, x.q, x.u, x.kcal, x.m, x.fid || '']));
    assert.deepEqual(G, [['Salmón', 100, 'g', 208, 'cen', 't-salmon'], ['Arroz cocido', 100, 'g', 130, 'cen', 't-arroz'], ['Cuscús', 100, 'g', 112, 'cen', '']]);
    assert.ok(!JSON.stringify(await pg.evaluate(() => S.nutri)).includes('data:image')); // la foto no se guarda
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('cambiar un alimento conserva los gramos, y cerrar sin elegir vuelve a la lista', op, async () => {
  const { app, pg } = await abre([{ plato: 'Salmón', alimentos: AL }]);
  try {
    await pg.waitForSelector('.nuger');
    await pg.click('[data-c="0"]');
    await pg.waitForTimeout(450);
    await pg.click('[data-close]');
    await pg.waitForSelector('.nuger');
    assert.equal(await pg.locator('.nuger').count(), 4);
    await pg.click('[data-c="0"]');
    await pg.click('[data-f="t-merluza"]');
    await pg.click('#ok');
    await pg.waitForSelector('.nuger');
    assert.match(await pg.locator('.nuger').first().innerText(), /Merluza[\s\S]*135 kcal/); // 150 g a 90 kcal
    assert.equal(await pg.locator('[data-q="0"]').innerText(), '1 filete');
    assert.equal(await pg.locator('.nuger').count(), 4);
    await pg.click('[data-q="1"]'); // cerrar la cantidad sin guardar también vuelve
    await pg.waitForTimeout(450);
    await pg.click('.acts [data-close]');
    await pg.waitForSelector('.nuger');
    assert.equal(await pg.locator('.nuger').count(), 4);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('si falla o no hay comida, lo dice y deja reintentar', op, async () => {
  const { app, pg } = await abre([{ error: 'Hoy ya se ha llegado al límite' }, { plato: '', alimentos: [] }, { plato: 'x', alimentos: AL }]);
  try {
    await pg.waitForSelector('[data-x="re"]');
    assert.match(await pg.locator('.nufow').innerText(), /límite/);
    await pg.click('[data-x="re"]');
    await pg.waitForFunction(() => /No veo comida/.test((document.querySelector('.nufow') || {}).textContent || ''));
    await pg.click('[data-x="re"]');
    await pg.waitForSelector('.nuger');
  } finally {
    await app.close();
  }
});

test('las cantidades escritas en la descripción mandan', op, async () => {
  const { app, pg } = await abre([{ plato: 'Salmón', alimentos: AL }], 'salmón, 200 g de arroz y dos cucharadas de aceite');
  try {
    await pg.waitForSelector('.nuger');
    assert.equal((await pg.evaluate(() => window.__pide))[2], 'salmón, 200 g de arroz y dos cucharadas de aceite');
    assert.equal(await pg.locator('[data-q="1"]').innerText(), '200 g');
    assert.match(await pg.locator('.nuger').last().innerText(), /Aceite de oliva[\s\S]*177 kcal/);
    const C = await pg.evaluate(() =>
      ['dos huevos fritos con pan', 'un chorrito de aceite', '150 gramos de pasta', 'un plato de lentejas', 'media manzana', 'paella'].map(t => nuFotoCant(t).map(x => x.g || Math.round(x.q * x.uw)))
    );
    assert.deepEqual(C, [[110], [5], [150], [250], [90], []]);
  } finally {
    await app.close();
  }
});

test('con un supermercado propone sus productos; se elige uno, se quita y se guarda con sus calorías', op, async () => {
  const { app, pg } = await abre([{ plato: 'Salteado', alimentos: AL.slice(1, 3) }], 'salteado de verduras y pollo del mercadona');
  try {
    await pg.waitForSelector('[data-pr]');
    assert.equal(await pg.locator('[data-pr]').count(), 1); // solo los de ese súper
    await pg.click('[data-pr="0"]');
    assert.equal(await pg.locator('.nuger').count(), 1);
    assert.equal(await pg.locator('[data-q="0"]').innerText(), '150 g'); // todo el plato es ese producto
    await pg.click('[data-pr="0"]');
    assert.equal(await pg.locator('.nuger').count(), 2);
    await pg.click('[data-pr="0"]');
    await pg.click('#ok');
    const r = await pg.evaluate(() => [S.nutri.dia[nuDay].map(x => [x.q, x.kcal, x.m, '_p' in x, !!nuFood(x.fid)]), S.nutri.mis.length]);
    assert.deepEqual(r, [[[150, 119, 'com', false, true]], 1]);
    const D = await pg.evaluate(() =>
      ['salteado de verduras y pollo del mercadona', 'salmón con arroz, el arroz es del lidl', 'menú del día', 'croquetas hacendado', 'pizza', 'Dos tostadas de centeno 52% del Mercadona, con queso', '2 lonchas de queso havarti del lidl'].map(t => {
        const s = nuFotoSuper(t);
        return s && [s.st, s.q, s.todo];
      })
    );
    assert.deepEqual(D, [['Mercadona', 'salteado de verduras y pollo', true], ['Lidl', 'arroz', false], null, ['Mercadona', 'croquetas', true], null, ['Mercadona', 'tostadas de centeno 52', false], ['Lidl', 'queso havarti', true]]);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('si el producto del súper coincide con lo escrito, sale ya puesto con los gramos de la foto', op, async () => {
  const { app, pg } = await abre([{ plato: 'Salteado', alimentos: AL.slice(1, 3) }], 'salteado de pollo del mercadona');
  try {
    await pg.waitForSelector('.nuger');
    assert.equal(await pg.locator('.nuger').count(), 1);
    assert.match(await pg.locator('.nuger').innerText(), /Salteado de pollo[\s\S]*119 kcal/); // 150 g a 79 kcal
    assert.equal(await pg.locator('[data-q="0"]').innerText(), '150 g');
    await pg.click('[data-pr="0"]'); // no era ese: vuelve lo que se ve en la foto
    assert.equal(await pg.locator('.nuger').count(), 2);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('lo que se cuenta sale en unidades y lo demás en gramos; las unidades escritas mandan', op, async () => {
  const D = [
    { n: 'tostada de centeno', g: 40, b: [250, 8, 45, 3], u: '1 rebanada' },
    { n: 'queso havarti', g: 40, b: [370, 23, 1, 31], u: '2 lonchas' },
    { n: 'queso cottage', g: 50, b: [98, 11, 3, 4] },
    { n: 'aguacate', g: 50, b: [160, 2, 9, 15], u: '5 láminas' },
    { n: 'huevos fritos', g: 100, b: [190, 13, 1, 15], u: '2 huevos' },
    { n: 'huevo', g: 50, b: [155, 13, 1, 11], u: '1 pieza' }
  ];
  const { app, pg } = await abre([{ plato: 'Desayuno', alimentos: D }], 'dos tostadas de centeno, 3 lonchas de queso havarti, queso cottage y aguacate');
  try {
    await pg.waitForSelector('.nuger');
    assert.deepEqual(await pg.locator('[data-q]').allInnerTexts(), ['2 rebanadas', '3 lonchas', '50 g', '50 g', '2 huevos', '1 huevo']);
    assert.match(await pg.locator('.nuger').nth(1).innerText(), /222 kcal/); // 3 × 20 g a 370
    await pg.click('[data-q="1"]'); // la misma ventana de cantidad que al añadir, con su ración
    assert.equal(await pg.locator('.nupo .on b').innerText(), 'Loncha');
    await pg.fill('#nuqv', '2');
    await pg.click('#ok');
    await pg.waitForSelector('.nuger');
    assert.equal(await pg.locator('[data-q="1"]').innerText(), '2 lonchas');
    await pg.click('#ok');
    const G = await pg.evaluate(() => S.nutri.dia[nuDay].slice(0, 3).map(x => [x.n, x.q, x.u, x.un, x.kcal]));
    assert.deepEqual(G, [['Tostada de centeno', 2, 'ud', 'rebanada', 150], ['Queso havarti', 2, 'ud', 'loncha', 148], ['Queso cottage', 50, 'g', '', 49]]);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});
