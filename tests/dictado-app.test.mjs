// Prueba del dictado dentro de la app de Android (DictadoApp en js/interfaz.js) con un Capacitor de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('dictado en la app de Android: permiso, texto, silencio, errores y app sin complemento', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    // El complemento de mentira: start() espera a stop() y entonces responde lo que diga m.res.
    await pg.evaluate(() => {
      const m = (window.__m = { perm: 'prompt', da: 'granted', res: 'leche y pan', n: 0 });
      const P = {
        checkPermissions: async () => ({ speechRecognition: m.perm }),
        requestPermissions: async () => { m.perm = m.da; return { speechRecognition: m.perm }; },
        start: () => new Promise((ok, ko) => { m.n++; m.fin = () => (m.fin = () => {}, m.res instanceof Error ? ko(m.res) : ok({ matches: [m.res] })); }),
        stop: () => { const f = m.fin; setTimeout(() => f(), 30); return new Promise(() => {}); }
      };
      window.Capacitor = { isNativePlatform: () => true, Plugins: { SpeechRecognition: P }, isPluginAvailable: n => n in Capacitor.Plugins };
    });
    const abrir = () => pg.evaluate(() => { document.querySelectorAll('#vb').forEach(x => x.closest('.ov, .modal, body > div')?.remove()); listen(t => (window.__dicho = t), 'x'); });
    const ev = t => pg.evaluate(t => document.querySelector('#vb').dispatchEvent(new PointerEvent(t, { pointerId: 1 })), t);
    const pulsa = async () => { await ev('pointerdown'); await pg.waitForTimeout(80); await ev('pointerup'); await pg.waitForTimeout(120); };
    const txt = () => pg.$eval('#vs', x => x.textContent), val = () => pg.$eval('#vt', x => x.value);

    await abrir(); await pulsa();
    assert.equal(await val(), 'Leche y pan');
    assert.match(await txt(), /Revisa el texto/);
    await pg.click('#ok');
    assert.equal(await pg.evaluate(() => window.__dicho), 'Leche y pan');

    // Mientras siga pulsado, un silencio vuelve a escuchar solo; al soltar, para.
    await abrir();
    await pg.evaluate(() => { __m.n = 0; __m.res = new Error('No match'); });
    await ev('pointerdown'); await pg.waitForTimeout(50);
    await pg.evaluate(() => __m.fin()); await pg.waitForTimeout(50);
    assert.equal(await pg.evaluate(() => __m.n), 2);
    await ev('pointerup'); await pg.waitForTimeout(120);
    assert.match(await txt(), /No he oído nada/);

    await pg.evaluate(() => { __m.res = new Error('Network error'); });
    await ev('pointerdown'); await pg.waitForTimeout(50);
    await pg.evaluate(() => __m.fin()); await pg.waitForTimeout(50);
    assert.match(await txt(), /necesita conexión/);
    await ev('pointerup');
    await pulsa(); // también si el fallo llega después de soltar
    assert.match(await txt(), /necesita conexión/);

    await pg.evaluate(() => { __m.perm = 'denied'; __m.da = 'denied'; });
    await pulsa();
    assert.match(await txt(), /Ajustes → Aplicaciones → Panel/);

    await pg.evaluate(() => { delete Capacitor.Plugins.SpeechRecognition; });
    await pulsa();
    assert.match(await txt(), /instala la versión nueva/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
