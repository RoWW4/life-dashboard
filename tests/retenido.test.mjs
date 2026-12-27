// Dinero que el saldo ya cuenta y el banco aún no ha detallado (heldUpd y retCalc en js/nube.js), con DOS dispositivos
// a la vez y un Supabase de mentira (tests/harness.mjs). Datos de prueba inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('retenido: gastos e ingresos sin detalle salen por separado y se van cuando el banco los manda', { skip: !pw && 'Playwright no está instalado', timeout: 90000 }, async () => {
  const st = cloud();
  const conn = { user_id: 'u1', id: 'openbank', purpose: 'gastos', session_id: 's' };
  let n = 0;
  // Sincronización del día d (noviembre): saldo y movimientos que llegan justo antes.
  const sync = (d, balance, ...llegan) => {
    llegan.forEach(a => st.db.bank_tx.push({ user_id: 'u1', conn: 'openbank', id: 'm' + ++n, booking_date: `2026-11-${d}`, amount: String(a), description: 'Movimiento ' + n, created_at: `2026-11-${d}T10:00:01Z` }));
    Object.assign(conn, { balance: String(balance), balance_at: `2026-11-${d}T10:00:00Z`, last_sync: `2026-11-${d}T10:00:05Z` });
  };
  sync('10', 500);
  st.db.bank_connections.push(conn);
  const app = await startApp(st), { open, errs } = app;
  const idle = pg => pg.waitForFunction(() => !pushT && !pushing && /Sincronizado/.test(syncTxt), null, { timeout: 20000 });
  const ve = async pg => { await pg.evaluate(() => pull()); await idle(pg); return pg.evaluate(() => pendList().map(p => p.amount)); };
  try {
    const A = await open(), B = await open();
    await idle(A); await idle(B);
    const los2 = async (L, m) => { assert.deepEqual(await ve(A), L, m + ' (A)'); assert.deepEqual(await ve(B), L, m + ' (B)'); };
    await los2([], 'la primera vez, el saldo es la referencia');
    sync('11', 470);
    await los2([-30], 'baja el saldo sin movimiento: retenido');
    sync('12', 450, -20);
    await los2([-30], 'un gasto ya cobrado no cambia lo retenido');
    sync('13', 550);
    await los2([-30, 100], 'un ingreso no esconde el gasto retenido');
    assert.match(await A.evaluate(() => txListHTML()), /Retenido desde 11[\s\S]*En el saldo desde 13/);
    // Otra compra retenida: el panel la suma en la misma fila.
    sync('14', 545);
    await los2([-35, 100], 'todo lo retenido, junto en una fila');
    sync('15', 545, 100, -5);
    await los2([-30], 'llega el ingreso');
    sync('15', 545, -30); conn.last_sync = '2026-11-15T12:00:05Z'; conn.balance_at = '2026-11-15T12:00:00Z'; st.db.bank_tx.at(-1).created_at = '2026-11-15T12:00:01Z';
    await los2([], 'llega el gasto');
    // Gasto de 40 e ingresos de 240 entre dos sincronizaciones: solo se ve +200; al llegar los ingresos aparece el gasto.
    sync('16', 745);
    await los2([200], 'a la vez, solo se ve la diferencia');
    sync('17', 745, 170, 70);
    await los2([-40], 'al llegar los ingresos queda el gasto');
    sync('18', 745, -40);
    await los2([], 'todo cuadra');
    // Mismo importe con signo contrario: se ven los dos aunque sumen 0, y se van a la vez.
    sync('19', 720); await los2([-25], 'encargo');
    sync('20', 745); await los2([-25, 25], 'encargo pagado');
    sync('21', 745, -25, 25); await los2([], 'llegan los dos');
    // Dos compras retenidas vistas juntas que llegan de una en una.
    sync('22', 695); sync('23', 695, -20); await los2([-30], 'llega solo una');
    sync('24', 695, -30); await los2([], 'llega la otra');
    // El banco no da el saldo en una sincronización: no se inventa nada.
    const antes = conn.balance_at;
    sync('25', 695, -10); conn.balance_at = antes; await los2([], 'saldo viejo');
    sync('26', 685); await los2([], 'saldo al día');
    // Retención anulada: a los 7 días se quitan las dos.
    assert.deepEqual(await A.evaluate(() => retCalc({ b: 50, at: '2026-11-01T10:00:00Z', l: [{ a: -20, d: '2026-11-01' }, { a: 20, d: '2026-11-02' }] }, 40, '2026-11-20T10:00:00Z', []).l), [{ a: -10, d: '2026-11-20' }]);
    // Con céntimos y concepto.
    assert.deepEqual(await A.evaluate(() => retCalc({ b: 100.1, at: '2026-11-01T10:00:00Z', l: [{ a: -10.05, d: '2026-10-30' }, { a: -20.35, d: '2026-11-01', t: 'Tienda' }, { a: 60.4, d: '2026-11-01' }] }, 100.1, '2026-11-02T10:00:00Z', [60.4, -20.35]).l), [{ a: -10.05, d: '2026-10-30' }]);
    assert.deepEqual(errs, []);
  } finally { await app.close(); }
});
