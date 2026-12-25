// «Lo más importante» de Mi día: solo lo de las dos próximas semanas, lo atrasado y los mantenimientos pasados de km.
// Datos inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('Lo más importante: solo las dos próximas semanas', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const L = await pg.evaluate(() => {
      const d = n => addD(TD(), n);
      S.pets = [{ id: 'p', n: 'Prueba', vac: [[-3, 'V atrasada'], [14, 'V 14'], [15, 'V 15']].map(([n, t]) => ({ id: t, n: t, d: d(-300), nx: d(n) })), med: [] }];
      S.docs = [[10, 'Doc 10'], [22, 'Doc 22']].map(([n, t]) => ({ id: t, name: t, cat: 'Otros', exp: d(n) }));
      carNext = () => [
        { k: 'mt', n: 'M 22', lvl: 'er', d: d(22), pill: '22 días', s: { kL: null } },
        { k: 'mt', n: 'M km', lvl: 'er', d: d(60), pill: 'Pasado 100 km', s: { kL: -100 } }
      ];
      S.car = S.car || {};
      document.body.insertAdjacentHTML('beforeend', '<div id="t"></div>');
      document.querySelector('#t').innerHTML = vDia();
      return [...document.querySelectorAll('#t .dimp .tt')].map(x => x.textContent);
    });
    assert.deepEqual(L.sort(), ['Doc 10', 'M km', 'V 14', 'V atrasada']);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});
