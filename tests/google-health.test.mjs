// Pruebas del script de Google Health (scripts/google-health.gs) sin conexión: Google y Supabase se simulan. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function carga({ falla = '', props = {} } = {}) {
  const llam = [], guard = {}, P = { EMAIL: 'a@example.com', PASSWORD: 'x', CLIENT_ID: 'c', CLIENT_SECRET: 's', REFRESH: 'r', APP_URL: 'https://example.com/exec', ...props }, C = {};
  const hace = h => new Date(Date.now() - h * 3600e3).toISOString();
  const res = (code, v) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(v) });
  const hoy = new Date().toISOString().slice(0, 10), [year, month, day] = hoy.split('-').map(Number);
  const resp = (url, o = {}) => {
    const u = decodeURIComponent(url);
    if (u.includes('oauth2.googleapis.com')) return res(200, { access_token: 'g', expires_in: 3600 });
    if (u.includes('/auth/v1/token')) return res(200, { access_token: 'p', refresh_token: 'r2', expires_in: 3600 });
    if (u.includes('/rest/v1/') && o.method === 'post') { guard[u.match(/v1\/(\w+)/)[1]] = JSON.parse(o.payload); return res(201, ''); }
    if (u.includes('/rest/v1/health_exercise')) return res(200, [{ id: 'viejo', hr: [[0, 90], [29, 95]] }]);
    if (u.includes('pairedDevices')) return res(200, { pairedDevices: [{ deviceType: 'WATCH', batteryLevel: 70 }] });
    const t = u.match(/dataTypes\/([\w-]+)/)[1], c = { year, month, day };
    if (t === 'steps') return res(200, { rollupDataPoints: [{ civilStartTime: { date: c }, steps: { countSum: '5000' } }] });
    if (t === 'exercise') return res(200, { dataPoints: ['viejo', 'nuevo'].map((name, i) => ({ name, exercise: { exerciseType: 'WALKING', interval: { startTime: hace(2 - i), endTime: hace(1.5 - i) } } })) });
    if (t === 'heart-rate' && !o.payload) return res(200, { dataPoints: [{ heartRate: { sampleTime: { physicalTime: hace(0.8) }, beatsPerMinute: 100 } }] });
    return res(200, {});
  };
  const una = (via, url, o) => { llam.push({ via, url: decodeURIComponent(url), o }); return falla && url.includes(falla) && via === 'todas' ? res(500, {}) : resp(url, o); };
  const ctx = {
    console: { log() {}, warn() {} }, encodeURIComponent, Date, JSON,
    UrlFetchApp: { fetch: (u, o) => una('una', u, o), fetchAll: Q => Q.map(q => una('todas', q.url, q)) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => P[k] ?? null, setProperty: (k, v) => (P[k] = v), deleteProperty: k => delete P[k] }) },
    CacheService: { getScriptCache: () => ({ get: k => C[k] ?? null, put: (k, v) => (C[k] = v) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    Session: { getScriptTimeZone: () => 'UTC' }, ScriptApp: { getService: () => ({ getUrl: () => '' }) },
    ContentService: { MimeType: {}, createTextOutput: t => ({ setMimeType: () => t }) },
    Utilities: { sleep() {}, formatDate: (d, z, f) => (f === 'yyyy-MM-dd' ? d.toISOString().slice(0, 10) : d.toISOString().slice(0, 19)) }
  };
  vm.runInNewContext(readFileSync('scripts/google-health.gs', 'utf8') + ';globalThis.x={sincronizar,doGet};', ctx);
  return { x: ctx.x, llam, guard, P, hoy };
}
const dias = L => { const r = JSON.parse(L.find(c => c.url.includes('/steps/')).o.payload).range, d = o => Date.UTC(o.date.year, o.date.month - 1, o.date.day); return (d(r.end) - d(r.start)) / 864e5; };

test('la de cada hora lee 10 días; la del panel, solo ayer y hoy, pidiendo todo a la vez', () => {
  const g = carga();
  assert.equal(g.x.sincronizar({ evento: 1 }), 'ok');
  assert.equal(dias(g.llam), 10);
  assert.equal(g.guard.health_daily.find(d => d.day === g.hoy).steps, 5000);
  assert.equal(g.guard.health_status[0].battery_level, 70);
  g.llam.length = 0;
  assert.match(g.x.doGet({}), /"ok":true/);
  assert.equal(dias(g.llam), 2);
  assert.equal(g.guard.health_daily.find(d => d.day === g.hoy).steps, 5000);
  assert.equal(g.llam.filter(c => c.via === 'todas').length, 7);
  // De una en una solo quedan el pulso del entreno que aún no estaba guardado y los dispositivos; sin volver a entrar en el panel.
  const una = g.llam.filter(c => c.via === 'una' && c.url.includes('googleapis'));
  assert.equal(una.length, 2, una.map(c => c.url).join('\n'));
  assert.ok(!g.llam.some(c => c.url.includes('/auth/v1/')));
  assert.deepEqual(g.guard.health_exercise.find(e => e.id === 'viejo').det.hr, [[0, 90], [29, 95]]);
});

test('si hace mucho de la última completa, la del panel también es completa', () => {
  const g = carga({ props: { COMPLETA: String(Date.now() - 5 * 3600e3) } });
  g.x.doGet({});
  assert.equal(dias(g.llam), 10);
});

test('si una de las peticiones a la vez falla, se repite sola y no se pierde el dato', () => {
  const g = carga({ falla: '/steps/' });
  assert.equal(g.x.sincronizar(), 'ok');
  assert.equal(g.guard.health_daily.find(d => d.day === g.hoy).steps, 5000);
});
