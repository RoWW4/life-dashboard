// Prueba del bloqueo con huella (js/bloqueo.js) con un lector de huella simulado de Chromium (WebAuthn virtual).
// Usa el Supabase de mentira de tests/harness.mjs. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('bloqueo con huella: se activa, bloquea al abrir y al volver tras un rato, y solo abre con la huella', { skip: !pw && 'Playwright no está instalado', timeout: 90000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const cdp = await pg.context().newCDPSession(pg);
    await cdp.send('WebAuthn.enable');
    const { authenticatorId: aid } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
      protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    await pg.evaluate(async () => { lockAv = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); view = 'ajus'; render(); });
    assert.ok(await pg.evaluate(() => lockAv), 'el lector simulado cuenta como huella');
    await pg.click('[data-a=lockset][data-i="1"]');
    await pg.waitForFunction(() => !!localStorage.getItem('ldb-lock'));
    assert.ok(await pg.$('[data-a=lockmin]'), 'sale la opción de cuándo volver a pedirla');

    // Al abrir de nuevo: bloqueado y, con la huella buena, se abre solo.
    await pg.reload();
    await pg.waitForFunction(() => typeof lockOn !== 'undefined');
    await pg.waitForFunction(() => !document.getElementById('lock') && !lockOn, null, { timeout: 10000 });

    // Huella que no coincide: sigue bloqueado aunque se toque el botón.
    await cdp.send('WebAuthn.setUserVerified', { authenticatorId: aid, isUserVerified: false });
    await pg.reload();
    await pg.waitForFunction(() => typeof lockOn !== 'undefined' && lockOn);
    await pg.waitForTimeout(500);
    await pg.click('[data-a=unlock]');
    await pg.waitForFunction(() => document.getElementById('lockmsg').textContent.length > 0, null, { timeout: 10000 });
    assert.ok(await pg.evaluate(() => lockOn && getComputedStyle(document.querySelector('.app')).visibility === 'hidden'), 'el panel sigue tapado');

    // Con la huella buena, al tocar se abre; al volver tras más de 5 min fuera, se bloquea otra vez; tras 1 min, no.
    await cdp.send('WebAuthn.setUserVerified', { authenticatorId: aid, isUserVerified: true });
    await pg.click('[data-a=unlock]');
    await pg.waitForFunction(() => !lockOn);
    const vuelta = min => pg.evaluate(async min => {
      lockQuiet = 0;
      const vis = v => { Object.defineProperty(document, 'visibilityState', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); };
      vis('hidden'); lockHid = Date.now() - min * 6e4; vis('visible');
      const r = lockOn; await new Promise(r => setTimeout(r, 300)); return r;
    }, min);
    assert.equal(await vuelta(1), false, 'tras 1 min fuera no se bloquea');
    assert.equal(await vuelta(6), true, 'tras 6 min fuera se bloquea');
    await pg.waitForFunction(() => !lockOn, null, { timeout: 10000 });

    // Quitarlo.
    await pg.evaluate(() => { view = 'ajus'; render(); });
    await pg.click('[data-a=lockset][data-i="0"]');
    await pg.click('.ov #ok, .ov .btn:not(.ghost)');
    await pg.waitForFunction(() => !localStorage.getItem('ldb-lock'));
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
