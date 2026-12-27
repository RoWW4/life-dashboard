// «Actualizar» de Salud y del banco en el panel (tests/harness.mjs, sin conexión): enseña lo guardado al abrir, trae solo
// lo reciente y termina en cuanto acaba el robot. Datos inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('salud y banco: se actualizan en cuanto termina el robot, sin perder lo antiguo', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const st = cloud(), dia = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  const hd = (day, steps) => ({ user_id: 'u1', day, steps }), he = (id, day) => ({ user_id: 'u1', id, day, start_at: day + 'T10:00:00Z', end_at: day + 'T10:30:00Z', type: 'BIKING', dur_min: 30, det: null });
  Object.assign(st.db, { activity_track: [], health_exercise: [he('hoy', dia(0)), he('antiguo', dia(60))], health_daily: [hd(dia(60), 111), hd(dia(12), 222), hd(dia(0), 1000)] });
  st.db.health_status = [{ user_id: 'u1', last_sync: new Date().toISOString(), last_error: null, sync_url: 'https://script.google.com/macros/s/prueba/exec' }];
  const conn = { user_id: 'u1', id: 'openbank', purpose: 'gastos', session_id: 's', balance: '10', balance_at: '2026-11-10T10:00:00Z', last_sync: '2026-11-10T10:00:05+00:00' };
  st.db.bank_connections.push(conn);
  const app = await startApp(st, { extra: ctx => ctx.route('https://script.google.com/**', async r => {
    await new Promise(ok => setTimeout(ok, 700));
    st.db.health_daily.at(-1).steps = 2000; st.db.health_exercise.push(he('recién', dia(0)));
    st.db.health_status[0].last_sync = new Date().toISOString();
    r.fulfill({ body: '{}' });
  }) });
  try {
    const pg = await app.open();
    const est = () => pg.evaluate(d => ({ hoy: HL.at(-1).steps, n: HL.length, viejo: HLP[d], ids: HLE.map(e => e.id).sort() }), dia(60));
    await pg.evaluate(() => hlLoad());
    assert.deepEqual(await est(), { hoy: 1000, n: 2, viejo: 111, ids: ['antiguo', 'hoy'] });
    const ms = await pg.evaluate(async () => { const t = Date.now(); await hlSync(false); return Date.now() - t; });
    assert.ok(ms < 2500, 'tarda ' + ms);
    assert.deepEqual(await est(), { hoy: 2000, n: 2, viejo: 111, ids: ['antiguo', 'hoy', 'recién'] });
    // Al volver a abrir, lo último se ve sin esperar a la nube.
    await pg.reload();
    await pg.waitForFunction(() => typeof cloudOK !== 'undefined' && cloudOK === true);
    assert.equal(await pg.evaluate(() => { HL = null; hlCopia(); return HL.at(-1).steps; }), 2000);
    // Banco
    await pg.evaluate(() => { const r = sb.rpc; sb.rpc = (n, a) => (n === 'bank_sync_now' ? Promise.resolve({ data: 'ok' }) : r(n, a)); return pull(); });
    await pg.evaluate(() => A.bnow());
    assert.equal(await pg.evaluate(() => bnowOn()), true);
    st.db.bank_tx.push({ user_id: 'u1', conn: 'openbank', id: 'n1', booking_date: '2026-11-11', amount: '-5.00', description: 'Tienda', created_at: '2026-11-11T10:00:01Z' });
    Object.assign(conn, { last_sync: '2026-11-11T10:00:05+00:00', balance: '5', balance_at: '2026-11-11T10:00:00Z' });
    await pg.waitForFunction(() => !bnowOn(), null, { timeout: 15000 });
    assert.ok(await pg.evaluate(() => S.tx.some(x => x.bank === 'n1')));
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
