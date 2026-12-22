// Al entrar en Finanzas → Movimientos se pide al banco lo nuevo (bankAuto en js/acciones.js), con un Supabase de
// mentira (tests/harness.mjs). Datos de prueba inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('banco al entrar: se pide solo si hace más de 3 minutos, y trae lo nuevo', { skip: !pw && 'Playwright no está instalado', timeout: 90000 }, async () => {
  const st = cloud(), viejo = new Date(Date.now() - 3600e3).toISOString();
  const conn = { user_id: 'u1', id: 'openbank', purpose: 'gastos', session_id: 's', balance: '500.00', last_sync: viejo, balance_at: viejo };
  st.db.bank_connections.push(conn);
  let pedidas = 0;
  const h0 = st.handle;
  st.handle = async (raw, who) => {
    if (JSON.parse(raw).name !== 'bank_sync_now') return h0(raw, who);
    pedidas++;
    return JSON.stringify({ data: 'ok', error: null });
  };
  const app = await startApp(st), { open, errs } = app;
  const ir = (pg, v) => pg.evaluate(async x => { A.go(x); await new Promise(r => setTimeout(r, 300)); }, v);
  try {
    const A = await open();
    await A.waitForFunction(() => BANK && !pushT && !pushing);
    assert.equal(pedidas, 0, 'fuera de Movimientos no se pide');
    await ir(A, 'fin');
    assert.equal(pedidas, 1, 'al entrar se pide');
    // Salir y volver a entrar mientras se actualiza no lo pide otra vez.
    await ir(A, 'dia'); await ir(A, 'fin');
    assert.equal(pedidas, 1);
    // El banco contesta: aparece el movimiento, pero no mientras hay una ventana abierta.
    const ya = new Date().toISOString();
    st.db.bank_tx.push({ user_id: 'u1', conn: 'openbank', id: 'n1', booking_date: ya.slice(0, 10), amount: '-20.00', description: 'Tienda', created_at: ya });
    Object.assign(conn, { last_sync: ya, balance: '480.00' });
    await A.evaluate(() => { window.__v = modal('<h3>Prueba</h3><button data-close>Cerrar</button>'); });
    await A.waitForTimeout(14000);
    assert.equal(await A.evaluate(() => S.tx.length), 0);
    await A.evaluate(() => window.__v.remove());
    await A.waitForFunction(() => S.tx.length === 1 && !bnowOn(), null, { timeout: 10000 });
    // Recién actualizado: volver a entrar o a la app no pide nada; pasado un rato, sí.
    await A.evaluate(() => { bautoT = 0; });
    await ir(A, 'dia'); await ir(A, 'fin');
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await A.waitForTimeout(500);
    assert.equal(pedidas, 1);
    conn.last_sync = viejo;
    await A.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await A.waitForTimeout(800);
    assert.equal(pedidas, 2, 'al volver a la app con Movimientos abierto');
    // Permiso caducado: no se pide.
    await A.evaluate(() => { bnowAt = 0; bautoT = 0; BANK.valid_until = '2020-01-01T00:00:00Z'; });
    await ir(A, 'dia'); await ir(A, 'fin');
    assert.equal(pedidas, 2);
    // Recargar la app con Movimientos abierto: se pide en cuanto se conoce el estado del banco.
    await A.reload();
    await A.waitForFunction(() => BANK && cloudOK);
    await A.waitForTimeout(1000);
    assert.equal(pedidas, 3);
    assert.deepEqual(errs, []);
  } finally { await app.close(); }
});
