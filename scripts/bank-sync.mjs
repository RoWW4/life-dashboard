// Descarga los movimientos recientes de Enable Banking y los guarda en Supabase (bank_tx).
// Solo la conexión de gastos (openbank); la cuenta de ahorro la sincroniza savings-sync.mjs en sus propias tablas.
// El panel los recoge al abrirse, los clasifica y evita duplicados con fijos y facturas.
import crypto from 'node:crypto';
import { eb, sb, uid, getStatus, setStatus, summary, transient, FAILMAX, pickBalance, heldBalance, setPsu, psuOn } from './eb.mjs';
import { log, job, guard, redact } from './log.mjs';

guard('bank-sync');
const CONN = 'openbank';
const inicio = job('bank-sync', 'start'); // a la vez que lo demás: no hace falta esperarlo para empezar

const DAYS = +(process.env.DAYS_BACK || 14);
const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);

const st = await getStatus(CONN).catch(async e => { await log('ERROR', 'bank-sync', 'No se pudo leer el estado del banco en Supabase', { func: 'getStatus', err: e }); await job('bank-sync', 'fail', e.message); summary('## ❌ ' + redact(e.message)); process.exit(process.env.SIN_CORREO === '1' ? 0 : 1); });
await inicio;
if (!st || !st.session_id) { await job('bank-sync', 'ok'); summary('Banco aún no conectado: ejecuta antes «Conectar banco».'); process.exit(0); }

// Pedida desde el panel («Actualizar banco»): se usan la IP y el navegador con los que se pulsó, si son de hace menos de 15 min.
if (/^(1|true)$/.test(process.env.DELANTE || '')) {
  try {
    const [p] = await sb(`bank_psu?user_id=eq.${uid()}&select=ip,ua,asked_at,used_at`);
    if (p && !p.used_at && Date.now() - new Date(p.asked_at).getTime() < 15 * 60e3) {
      setPsu(p);
      await sb(`bank_psu?user_id=eq.${uid()}`, { method: 'PATCH', body: { used_at: new Date().toISOString() }, prefer: 'return=minimal' });
    }
  } catch (e) { await log('WARNING', 'bank-sync', 'No se pudieron leer los datos de «Actualizar banco»', { func: 'psu', err: e }); }
}
const quien = () => (psuOn() ? ' (pedida desde el panel, con la usuaria delante)' : '');

const diag = [];
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()); // AAAA-MM-DD en España
let bookedToday = 0, held = null, futuros = 0, nota = '';
const accUrl = acc => `/accounts/${encodeURIComponent(acc)}`;

/* Retención (PDNG) a bank_pending. La de la consulta de prueba no se repite si ya vino en la normal. */
const pend = new Map(),
  pendKeys = new Set();
function addPend(acc, t, date, amount, desc, probe = false) {
  const d = t.transaction_date || date, k = `${acc}|${d}|${amount}|${desc}|${t.entry_reference || t.transaction_id || ''}`;
  if (probe && pendKeys.has(k)) return;
  pendKeys.add(k);
  const pid = 'p' + crypto.createHash('sha1').update(`${acc}|${d}|${amount}|${desc}|${pend.size}`).digest('hex').slice(0, 24);
  pend.set(pid, { id: pid, user_id: uid(), conn: CONN, booking_date: d, amount: amount.toFixed(2), description: desc.slice(0, 300) });
}
/* Prueba a mano (Run workflow con «probar_retenciones»): pide al banco solo las retenciones de los últimos 10 días.
   Una sola llamada, sin reintentos (el banco permite pocas consultas al día). Si las da, se guardan como pendientes.
   En el resumen solo se escribe cuántas y de qué tipo, nunca importes ni conceptos (el resumen de GitHub es público). */
const PROBAR = /^(1|true)$/.test(process.env.PROBAR_RETENCIONES || '');
const prueba = [];
async function probarRetenciones(acc) {
  try {
    const r = await eb(`${accUrl(acc)}/transactions?${new URLSearchParams({ date_from: day(10), transaction_status: 'PDNG' })}`, {}, 1);
    const L = r.transactions || [], est = {};
    L.forEach(t => (est[t.status || 'sin estado'] = (est[t.status || 'sin estado'] || 0) + 1));
    prueba.push(`✅ El banco aceptó la consulta de retenciones: ${L.length} movimiento(s)${L.length ? ' · ' + Object.entries(est).map(([k, n]) => `${k}: ${n}`).join(', ') : ''}`);
    for (const t of L) {
      if (t.status && t.status !== 'PDNG') continue;
      const raw = +(t.transaction_amount && t.transaction_amount.amount);
      const date = t.booking_date || t.value_date || t.transaction_date;
      if (!raw || !date) continue;
      const amount = t.credit_debit_indicator ? Math.abs(raw) * (t.credit_debit_indicator === 'DBIT' ? -1 : 1) : raw;
      const party = amount < 0 ? t.creditor && t.creditor.name : t.debtor && t.debtor.name;
      addPend(acc, t, date, amount, [party, ...(t.remittance_information || [])].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim(), true);
    }
  } catch (e) {
    prueba.push(`❌ El banco rechazó la consulta de retenciones: ${e.status ?? ''} ${(e.body || e.message).slice(0, 200)}`);
  }
}

async function fetchTx(acc, params) {
  const out = [];
  let ck;
  do {
    const q = new URLSearchParams(params);
    if (ck) q.set('continuation_key', ck);
    const r = await eb(`${accUrl(acc)}/transactions?${q}`);
    out.push(...(r.transactions || []));
    ck = r.continuation_key;
  } while (ck);
  return out;
}

/* Si Openbank rechaza la consulta normal, se prueban otras más pequeñas (sin reintentos, para no gastar
   consultas) y se apunta qué acepta y qué no: sirve para el soporte de Enable Banking. */
async function diagnose(acc) {
  const one = async (label, fn) => {
    try { const v = await fn(); diag.push(`✅ ${label}`); return v; }
    catch (e) { diag.push(`❌ ${label}: ${e.status ?? ''} ${(e.body || e.message).slice(0, 160)}${e.rid ? ' · id ' + e.rid : ''}`); return null; }
  };
  await one('Saldo (/balances)', () => eb(`${accUrl(acc)}/balances`, {}, 1));
  const r = await one(`Movimientos de 3 días (${day(3)} → ${day(0)})`,
    () => eb(`${accUrl(acc)}/transactions?${new URLSearchParams({ date_from: day(3), date_to: day(0) })}`, {}, 1));
  return r ? r.transactions || [] : null;
}

try {
  const sess = await eb('/sessions/' + st.session_id);
  if (sess.status && sess.status !== 'AUTHORIZED') throw new Error(`El permiso del banco no está activo (estado ${sess.status}). Renuévalo con «Conectar banco».`);
  const accounts = (sess.accounts || st.accounts || []).map(x => (typeof x === 'string' ? x : x.uid)).filter(Boolean);
  const from = st.last_sync ? day(DAYS) : new Date().toISOString().slice(0, 8) + '01';
  const rows = new Map();

  // El saldo y lo ya guardado se piden a la vez que los movimientos. Si el saldo falla así, se pide otra vez al final.
  const antesP = sb(`bank_tx?user_id=eq.${uid()}&conn=eq.${CONN}&booking_date=gte.${from}&select=id,booking_date,amount,description`);
  antesP.catch(() => {}); // si falla, se ve al esperarlo más abajo
  const pideSaldo = () => eb(`${accUrl(accounts[0])}/balances`, {}, 1);
  const saldoP = accounts[0] ? pideSaldo().catch(() => null) : null;

  for (const acc of accounts) {
    let list;
    // Se piden también los próximos días: los movimientos de fin de semana el banco los fecha el lunes siguiente.
    // Si el banco no acepta una fecha futura, se repite la consulta como antes (hasta hoy).
    try {
      try { list = await fetchTx(acc, { date_from: from, date_to: day(-4) }); }
      catch (e) {
        if (transient(e)) throw e;
        nota = (`El banco no acepta fechas futuras: ${e.status ?? ''} ${(e.body || e.message).slice(0, 120)}`);
        list = await fetchTx(acc, { date_from: from });
      }
    }
    catch (e) {
      if (!transient(e)) throw e;
      diag.push(`❌ Movimientos desde ${from}: ${e.status} ${(e.body || '').slice(0, 160)}${e.rid ? ' · id ' + e.rid : ''}`);
      list = await diagnose(acc);
      if (!list) throw e;
    }
    const seen = {};
    for (const t of list) {
      const raw = +(t.transaction_amount && t.transaction_amount.amount);
      if (!raw) continue;
      const amount = t.credit_debit_indicator ? Math.abs(raw) * (t.credit_debit_indicator === 'DBIT' ? -1 : 1) : raw;
      const date = t.booking_date || t.value_date || t.transaction_date;
      if (!date) continue;
      const party = amount < 0 ? t.creditor && t.creditor.name : t.debtor && t.debtor.name;
      const desc = [party, ...(t.remittance_information || [])].filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
      // Retenciones de tarjeta y bizums sin cerrar: van a bank_pending, que se rehace en cada sincronización.
      if (t.status && t.status !== 'BOOK') {
        if (t.status === 'PDNG') addPend(acc, t, date, amount, desc);
        continue;
      }
      if (date > today) futuros++;
      if (acc === accounts[0] && date === today) bookedToday += amount;
      let ref = t.entry_reference || t.transaction_id;
      if (!ref) { const b = `${date}|${amount}|${desc}`; seen[b] = (seen[b] || 0) + 1; ref = b + '|' + seen[b]; }
      const id = 'a' + crypto.createHash('sha1').update(acc + '|' + ref).digest('hex').slice(0, 24);
      rows.set(id, { id, user_id: uid(), conn: CONN, account: acc.slice(-6), booking_date: date, amount: amount.toFixed(2), currency: (t.transaction_amount && t.transaction_amount.currency) || 'EUR', description: desc.slice(0, 300) });
    }  if (PROBAR) await probarRetenciones(acc);
  }

  // Al renovar el permiso el banco da otro identificador a la cuenta y los ids cambian: los movimientos
  // que ya estaban guardados con el id antiguo (misma fecha, importe y concepto) no se vuelven a guardar.
  const key = r => `${r.booking_date}|${(+r.amount).toFixed(2)}|${r.description}`;
  const old = {}, total = rows.size;
  for (const r of await antesP) {
    if (!rows.has(r.id)) old[key(r)] = (old[key(r)] || 0) + 1;
    else rows.delete(r.id); // ya guardado con este mismo id
  }
  for (const [id, r] of rows) if (old[key(r)]) { old[key(r)]--; rows.delete(id); }
  // Saldo real de la cuenta (la primera; solo hay una conectada). Se prefiere el contable (el que enseña el banco)
  // y, si no lo da, el disponible. Si el banco no responde, se deja el último guardado. En el resumen de GitHub
  // (público) solo se escribe el tipo de saldo, nunca el importe.
  let bal = null;
  if (accounts[0]) try {
    const { balances = [] } = (await saldoP) || (await pideSaldo());
    const b = pickBalance(balances);
    if (b) bal = { balance: b.amount.toFixed(2), balance_type: b.type, balance_at: new Date().toISOString() };
    // Retenciones sin detalle: si el banco no las manda como movimiento, se apunta una sola pendiente con el total.
    held = heldBalance(balances, bookedToday);
    if (held.held < 0 && !pend.size) {
      const pid = 'p' + crypto.createHash('sha1').update(`${accounts[0]}|retenido`).digest('hex').slice(0, 24);
      pend.set(pid, { id: pid, user_id: uid(), conn: CONN, booking_date: today, amount: held.held.toFixed(2), description: 'Retenido por el banco (sin detalle)' });
    }
  } catch (e) { diag.push(`⚠️ Saldo (/balances): ${e.status ?? ''} ${(e.body || e.message).slice(0, 120)}`); }
  if (rows.size) await sb('bank_tx?on_conflict=id', { method: 'POST', body: [...rows.values()], prefer: 'resolution=ignore-duplicates,return=minimal' });
  // Pendientes: primero se guardan los nuevos y después se quitan los que ya no están (si algo falla, nunca queda la lista vacía).
  if (pend.size) await sb('bank_pending?on_conflict=id', { method: 'POST', body: [...pend.values()], prefer: 'resolution=merge-duplicates,return=minimal' });
  await sb(`bank_pending?user_id=eq.${uid()}&conn=eq.${CONN}${pend.size ? `&id=not.in.(${[...pend.keys()].join(',')})` : ''}`, { method: 'DELETE', prefer: 'return=minimal' });
  await setStatus({ last_sync: new Date().toISOString(), last_error: null, fail_count: 0, valid_until: (sess.access && sess.access.valid_until) || st.valid_until, ...(bal || {}) }, CONN);
  await log('INFO', 'bank-sync', 'Sincronización correcta' + quien(), { func: 'main', detail: `${total} revisados, ${rows.size} nuevos, ${pend.size} pendientes, ${futuros} con fecha futura${nota ? ' | ' + nota : ''}${diag.length ? ', con consulta reducida' : ''}${prueba.length ? ' | Prueba de retenciones: ' + prueba.join(' | ') : ''}${held ? ` | Saldos del banco: ${held.types.join(', ') || 'ninguno'}${held.pair ? ` (${held.pair}): ${held.held < 0 ? 'hay dinero retenido' : 'sin retenciones'}` : ''}` : ''}` });
  await job('bank-sync', 'ok');
  summary(`## ✅ Sincronizado${quien()}\n\n${total} movimientos revisados (${rows.size} nuevos) y ${pend.size} pendientes en ${accounts.length} cuenta(s). Los repetidos se ignoran.` +
    (bal ? `\n\nSaldo de la cuenta guardado (tipo ${bal.balance_type}).` : '\n\nEl banco no dio el saldo de la cuenta: se mantiene el último.') +
    (diag.length ? `\n\n### ⚠️ La consulta normal falló y se usó una más corta\n${diag.map(d => '- ' + redact(d)).join('\n')}` : '') +
    (held ? `\n\nSaldos que da el banco: ${held.types.join(', ') || 'ninguno'}${held.pair ? ` · ${held.held < 0 ? 'hay dinero retenido (se apunta como pendiente)' : 'sin retenciones'}` : ''}.` : '') +
    (prueba.length ? `\n\n### Prueba de retenciones\n${prueba.map(d => '- ' + redact(d)).join('\n')}` : ''));
} catch (e) {
  // Fallo pasajero del banco: se apunta y la ejecución termina «bien» (sin correo) hasta que se repita FAILMAX veces.
  const soft = transient(e), fc = soft ? (st.fail_count || 0) + 1 : FAILMAX, quiet = soft && fc < FAILMAX;
  const msg = (String(e.message).slice(0, 300) + (e.rid ? ` · id ${e.rid}` : '') + (diag.length ? ' | ' + diag.join(' | ') : '')).slice(0, 1200);
  await setStatus({ last_error: msg, fail_count: fc }, CONN).catch(e2 => log('ERROR', 'bank-sync', 'No se pudo guardar el error en bank_connections', { func: 'setStatus', err: e2 }));
  await log(quiet ? 'WARNING' : 'ERROR', 'bank-sync', (quiet ? `El banco no respondió (fallo ${fc} de ${FAILMAX})` : 'Error al sincronizar') + quien(), { func: 'main', err: e, detail: (e.rid ? 'id petición ' + e.rid : '') + (diag.length ? ' | ' + diag.join(' | ') : '') });
  await job('bank-sync', 'fail', msg);
  summary(`## ${quiet ? `⚠️ El banco no respondió (fallo ${fc} de ${FAILMAX} antes de avisar)` : '❌ Error al sincronizar'}\n\n\`\`\`\n${redact(e.message)}\n\`\`\`` +
    (e.rid ? `\nID de la petición: \`${e.rid}\`` : '') +
    (diag.length ? `\n\n### Diagnóstico\n${diag.map(d => '- ' + redact(d)).join('\n')}` : ''));
  // SIN_CORREO=1 (en bank-sync.yml): el fallo se guarda igual (el panel lo enseña), pero la ejecución acaba «bien» y GitHub no manda correo.
  process.exit(quiet || process.env.SIN_CORREO === '1' ? 0 : 1);
}
