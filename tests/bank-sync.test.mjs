// Pruebas del robot del banco (scripts/bank-sync.mjs) sin conexión: Enable Banking y Supabase se simulan con un
// servidor local. Datos de prueba inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import { heldBalance } from '../scripts/eb.mjs';

const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const PEM = privateKey.export({ type: 'pkcs8', format: 'pem' });

async function run({ supa503 = 0, probar = '', pdngStatus = 200, balances = [], txs = null, delante = '', psu = null } = {}) {
  const calls = []; let fails = supa503;
  const srv = createServer((q, r) => {
    let b = ''; q.on('data', c => b += c); q.on('end', () => {
      calls.push({ m: q.method, u: decodeURIComponent(q.url), body: b ? JSON.parse(b) : null, ip: q.headers['psu-ip-address'] || '', ua: q.headers['psu-user-agent'] || '' });
      const json = (code, v) => { r.writeHead(code, { 'content-type': 'application/json' }); r.end(v === undefined ? '' : JSON.stringify(v)); };
      const u = q.url;
      if (u.startsWith('/sessions/')) return json(200, { status: 'AUTHORIZED', accounts: ['cuenta-prueba'], access: { valid_until: '2027-01-01T00:00:00Z' } });
      if (u.includes('/transactions') && u.includes('transaction_status=PDNG'))
        return pdngStatus !== 200 ? json(pdngStatus, { message: 'no admitido' }) : json(200, { transactions: [
          { status: 'PDNG', transaction_date: '2026-11-09', transaction_amount: { amount: '3.00', currency: 'EUR' }, credit_debit_indicator: 'DBIT', remittance_information: ['Pendiente'] },
          { status: 'PDNG', transaction_date: '2026-11-10', transaction_amount: { amount: '7.50', currency: 'EUR' }, credit_debit_indicator: 'DBIT', remittance_information: ['Retenida'] }] });
      if (u.includes('/transactions') && txs) return json(200, { transactions: txs });
      if (u.includes('/transactions')) return json(200, { transactions: [
        { status: 'BOOK', entry_reference: 'r1', booking_date: '2026-11-08', transaction_amount: { amount: '10.00', currency: 'EUR' }, credit_debit_indicator: 'DBIT', remittance_information: ['Prueba'] },
        { status: 'PDNG', transaction_date: '2026-11-09', transaction_amount: { amount: '3.00', currency: 'EUR' }, credit_debit_indicator: 'DBIT', remittance_information: ['Pendiente'] }] });
      if (u.includes('/balances')) return json(200, { balances });
      if (q.method === 'GET' && u.startsWith('/rest/v1/bank_connections')) return json(200, [{ session_id: 'sesion', last_sync: '2026-11-01T00:00:00Z', fail_count: 0 }]);
      if (q.method === 'GET' && u.startsWith('/rest/v1/bank_psu')) return json(200, psu ? [psu] : []);
      if (q.method === 'GET' && u.startsWith('/rest/v1/bank_tx')) { if (fails-- > 0) return json(503, { message: 'unavailable' }); return json(200, []); }
      json(q.method === 'POST' ? 201 : 204);
    });
  });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}`;
  const code = await new Promise(res => spawn(process.execPath, ['scripts/bank-sync.mjs'], { env: { ...process.env,
    EB_API: url, EB_APP_ID: 'app', EB_PRIVATE_KEY: PEM, SUPABASE_URL: url, SUPABASE_SERVICE_KEY: 'clave-de-prueba',
    LDB_USER_ID: '00000000-0000-0000-0000-000000000000', GITHUB_STEP_SUMMARY: '', SIN_CORREO: '1', PROBAR_RETENCIONES: probar, DELANTE: delante } }).on('exit', res));
  srv.close();
  return { code, calls };
}

test('las retenciones pendientes se guardan antes de quitar las viejas (la lista nunca queda vacía)', async () => {
  const { code, calls } = await run();
  assert.equal(code, 0);
  const ins = calls.findIndex(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_pending'));
  const del = calls.findIndex(c => c.m === 'DELETE' && c.u.startsWith('/rest/v1/bank_pending'));
  assert.ok(ins >= 0 && del > ins, 'primero se insertan, después se borran');
  assert.match(calls[del].u, /id=not\.in\.\(p[0-9a-f]+\)/, 'solo se borran las que ya no están');
  assert.match(calls[del].u, /conn=eq.openbank/, 'solo las de la conexión de gastos');
  const tx = calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_tx'));
  assert.ok(tx, 'el movimiento confirmado se guarda');
  assert.ok(tx.body.every(r => r.conn === 'openbank'), 'cada movimiento lleva su conexión');
  const st = calls.filter(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_connections'));
  assert.ok(st.length && st.every(c => c.body.id === 'openbank' && c.body.purpose === 'gastos'), 'el estado se guarda en la fila openbank');
  const jobs = calls.filter(c => c.u === '/rest/v1/rpc/ldb_job').map(c => c.body.p_event);
  assert.deepEqual(jobs, ['start', 'ok']);
});

test('un fallo momentáneo de Supabase (503) se reintenta y la sincronización termina bien', async () => {
  const { code, calls } = await run({ supa503: 1 });
  assert.equal(code, 0);
  assert.equal(calls.filter(c => c.m === 'GET' && c.u.startsWith('/rest/v1/bank_tx')).length, 2);
  assert.deepEqual(calls.filter(c => c.u === '/rest/v1/rpc/ldb_job').map(c => c.body.p_event), ['start', 'ok']);
});

test('«Conectar banco» con un código ya usado explica que el banco ya está conectado (sin error)', async () => {
  const { mkdtempSync, readFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const srv = createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => {
    if (q.url.startsWith('/sessions')) { r.writeHead(422, { 'content-type': 'application/json' }); return r.end('{"code":422,"message":"Session is already authorized","error":"ALREADY_AUTHORIZED","detail":null}'); }
    r.writeHead(201); r.end(); }); });
  await new Promise(r => srv.listen(0, r));
  const url = `http://localhost:${srv.address().port}`, sum = join(mkdtempSync(join(tmpdir(), 'ldb-')), 'resumen.md');
  const code = await new Promise(res => spawn(process.execPath, ['scripts/bank-link.mjs'], { env: { ...process.env,
    EB_API: url, EB_APP_ID: 'app', EB_PRIVATE_KEY: PEM, EB_CODE: 'codigo-de-prueba', SUPABASE_URL: url, SUPABASE_SERVICE_KEY: 'clave-de-prueba',
    LDB_USER_ID: '00000000-0000-0000-0000-000000000000', GITHUB_STEP_SUMMARY: sum } }).on('exit', res));
  srv.close();
  assert.equal(code, 0, 'no sale como error');
  assert.match(readFileSync(sum, 'utf8'), /ya se había usado/);
});

test('sin la prueba de retenciones no se hace la consulta extra', async () => {
  const { calls } = await run();
  assert.equal(calls.filter(c => c.u.includes('transaction_status=PDNG')).length, 0);
});

test('prueba de retenciones: una sola consulta, las nuevas se guardan y la repetida no se duplica', async () => {
  const { code, calls } = await run({ probar: 'true' });
  assert.equal(code, 0);
  assert.equal(calls.filter(c => c.u.includes('transaction_status=PDNG')).length, 1);
  const ins = calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_pending'));
  assert.deepEqual(ins.body.map(r => r.amount).sort(), ['-3.00', '-7.50']);
  const lg = calls.filter(c => c.u.startsWith('/rest/v1/ops_log')).map(c => JSON.stringify(c.body)).join(' ');
  assert.match(lg, /aceptó la consulta de retenciones: 2/);
});

test('prueba de retenciones: si el banco la rechaza, la sincronización normal sigue bien', async () => {
  const { code, calls } = await run({ probar: 'true', pdngStatus: 400 });
  assert.equal(code, 0);
  assert.equal(calls.filter(c => c.u.includes('transaction_status=PDNG')).length, 1, 'sin reintentos');
  assert.ok(calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_tx')), 'los movimientos se guardan igual');
  assert.deepEqual(calls.filter(c => c.u === '/rest/v1/rpc/ldb_job').map(c => c.body.p_event), ['start', 'ok']);
});

const bal = (type, amount) => ({ balance_type: type, balance_amount: { amount: String(Math.abs(amount)), currency: 'EUR' }, credit_debit_indicator: amount < 0 ? 'DBIT' : 'CRDT' });

test('dinero retenido: diferencia entre el saldo disponible y el contable', () => {
  assert.equal(heldBalance([bal('ITBD', 500), bal('ITAV', 470)]).held, -30);
  assert.equal(heldBalance([bal('CLBD', 500), bal('CLAV', 488.5)]).held, -11.5);
  // contable del cierre y disponible de ahora: lo cobrado hoy (−20) no es retención
  assert.equal(heldBalance([bal('CLBD', 500), bal('ITAV', 450)], -20).held, -30);
  assert.equal(heldBalance([bal('CLBD', 500), bal('ITAV', 480)], -20).held, 0, 'solo lo cobrado hoy: nada retenido');
  assert.equal(heldBalance([bal('CLBD', 500), bal('ITAV', 600)]).held, 0, 'disponible mayor (p. ej. crédito): no se toma por retención');
  assert.equal(heldBalance([bal('CLBD', 500)]).held, 0, 'con un solo saldo no se puede saber');
});

test('el dinero retenido se guarda como una pendiente si el banco no manda las retenciones', async () => {
  const txs = [{ status: 'BOOK', entry_reference: 'r1', booking_date: '2026-11-08', transaction_amount: { amount: '10.00', currency: 'EUR' }, credit_debit_indicator: 'DBIT', remittance_information: ['Prueba'] }];
  const { code, calls } = await run({ txs, balances: [bal('CLBD', 500), bal('CLAV', 475)] });
  assert.equal(code, 0);
  const ins = calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_pending'));
  assert.ok(ins, 'se guarda la pendiente');
  assert.deepEqual(ins.body.map(r => [r.amount, r.description]), [['-25.00', 'Retenido por el banco (sin detalle)']]);
  const st = calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_connections') && c.body.balance);
  assert.equal(st.body.balance_type, 'CLBD', 'el saldo que se enseña sigue siendo el contable');
});

test('si el banco sí manda las retenciones, no se añade la del total', async () => {
  const { calls } = await run({ balances: [bal('CLBD', 500), bal('CLAV', 497)] });
  const ins = calls.find(c => c.m === 'POST' && c.u.startsWith('/rest/v1/bank_pending'));
  assert.ok(ins.body.every(r => r.description !== 'Retenido por el banco (sin detalle)'));
});

test('«Actualizar banco»: con la usuaria delante, cada consulta al banco lleva su IP y su navegador', async () => {
  const psu = { ip: '203.0.113.7', ua: 'Navegador de prueba', asked_at: new Date().toISOString(), used_at: null };
  const { code, calls } = await run({ delante: 'true', psu });
  assert.equal(code, 0);
  const banco = calls.filter(c => !c.u.startsWith('/rest/'));
  assert.ok(banco.length && banco.every(c => c.ip === psu.ip && c.ua === psu.ua), 'todas las llamadas al banco llevan los datos');
  assert.ok(calls.some(c => c.m === 'PATCH' && c.u.startsWith('/rest/v1/bank_psu') && c.body.used_at), 'se marcan como usados');
});

test('sincronización automática o petición vieja: sin datos de la usuaria', async () => {
  const vieja = { ip: '203.0.113.7', ua: 'x', asked_at: new Date(Date.now() - 60 * 60e3).toISOString(), used_at: null };
  for (const o of [{}, { delante: 'true', psu: vieja }, { delante: 'true', psu: { ...vieja, asked_at: new Date().toISOString(), used_at: new Date().toISOString() } }]) {
    const { code, calls } = await run(o);
    assert.equal(code, 0);
    assert.ok(calls.filter(c => !c.u.startsWith('/rest/')).every(c => !c.ip), 'sin cabeceras de la usuaria');
  }
});
