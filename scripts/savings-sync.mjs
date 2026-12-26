// Cuentas de ahorro (conexiones de tipo «ahorro»: trade-republic, bankinter…), una tras otra: de cada una guarda el saldo del día en savings_daily y los
// movimientos recientes en savings_tx, clasificados (interes, aporte, retirada). Nunca escribe en bank_tx: los gastos
// de Finanzas no se mezclan con el ahorro. La app junta estos datos con los apuntes a mano al mostrar Inversiones.
// Termina siempre «bien»: el fallo queda en bank_connections y job_health, y es el vigilante quien avisa.
import crypto from 'node:crypto';
import { eb, sb, uid, getStatus, setStatus, summary, transient, FAILMAX, pickBalance, savKind, setPsu, CONNECTIONS } from './eb.mjs';
import { log, job, guard, redact } from './log.mjs';

guard('savings-sync');
// SAV_CONN: una o varias separadas por comas; sin ella, todas las de ahorro de CONNECTIONS.
const CONNS = (process.env.SAV_CONN || Object.keys(CONNECTIONS).filter(k => CONNECTIONS[k].purpose === 'ahorro').join(','))
  .split(',').map(x => x.trim()).filter(Boolean);
await job('savings-sync', 'start');

const day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()); // AAAA-MM-DD en España

// Pedida desde el panel («Actualizar»): se usan la IP y el navegador con los que se pulsó, si son de hace menos de 15 min,
// para que el banco sepa que la usuaria está delante y no la cuente entre las consultas automáticas del día.
if (/^(1|true)$/.test(process.env.DELANTE || '')) {
  try {
    const [p] = await sb(`sav_psu?user_id=eq.${uid()}&select=ip,ua,asked_at,used_at`);
    if (p && !p.used_at && Date.now() - new Date(p.asked_at).getTime() < 15 * 60e3) {
      setPsu(p);
      await sb(`sav_psu?user_id=eq.${uid()}`, { method: 'PATCH', body: { used_at: new Date().toISOString() }, prefer: 'return=minimal' });
    }
  } catch (e) { await log('WARNING', 'savings-sync', 'No se pudieron leer los datos de «Actualizar»', { func: 'psu', err: e }); }
}

const accUrl = acc => `/accounts/${encodeURIComponent(acc)}`;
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

// Una cuenta. Devuelve null si fue bien (o aún no está conectada) o el mensaje de error.
async function syncOne(CONN) {
  let st;
  try { st = await getStatus(CONN); } catch (e) {
    await log('ERROR', 'savings-sync', 'No se pudo leer el estado de la conexión en Supabase', { func: 'getStatus', detail: CONN, err: e });
    summary(`## ❌ ${CONN}: ` + redact(e.message));
    return e.message;
  }
  if (!st || !st.session_id) { summary(`Cuenta de ahorro (${CONN}) aún no conectada: ejecuta antes «Conectar banco».`); return null; }
  try {
    const sess = await eb('/sessions/' + st.session_id);
    if (sess.status && sess.status !== 'AUTHORIZED') throw new Error(`El permiso no está activo (estado ${sess.status}). Renuévalo con «Conectar banco».`);
    const accounts = (sess.accounts || st.accounts || []).map(x => (typeof x === 'string' ? x : x.uid)).filter(Boolean);
    // Sin cuentas no hay nada que traer: es un fallo (el vigilante debe enterarse). Se apunta qué devolvió el banco,
    // solo nombres de campos y recuentos, para saber por qué (p. ej. no se eligió ninguna cuenta al dar el permiso).
    if (!accounts.length) {
      const shape = Object.entries(sess).map(([k, v]) => `${k}${Array.isArray(v) ? `[${v.length}]` : v && typeof v === 'object' ? `{${Object.keys(v).join(',')}}` : ''}`).join(' ');
      throw Object.assign(new Error(`El banco no ha dado ninguna cuenta con este permiso (estado ${sess.status || '—'}). Vuelve a conectarlo con «Conectar banco» y elige la cuenta al aprobarlo.`), { detail: 'Respuesta de /sessions: ' + shape });
    }
    // La primera vez, todo lo que deja el banco (90 días); después, los últimos 10 (por si alguno llega con retraso).
    const from = st.last_sync ? day(+(process.env.DAYS_BACK || 10)) : day(89);
    const rows = new Map(), kinds = {}, fields = new Set(); // fields: qué campos traen los movimientos (solo nombres)
    let total = null, btype = '';

    for (const acc of accounts) {
      const seen = {};
      // Primero el saldo: sin textos del banco, la clasificación compara cada importe con él (savKind).
      const { balances = [] } = await eb(`${accUrl(acc)}/balances`);
      const b = pickBalance(balances);
      if (b) { total = (total || 0) + b.amount; btype = btype || b.type; }
      for (const t of await fetchTx(acc, { date_from: from })) {
        if (t.status && t.status !== 'BOOK') continue; // solo lo ya confirmado
        const raw = +(t.transaction_amount && t.transaction_amount.amount);
        if (!raw) continue;
        const amount = t.credit_debit_indicator ? Math.abs(raw) * (t.credit_debit_indicator === 'DBIT' ? -1 : 1) : raw;
        const date = t.booking_date || t.value_date || t.transaction_date;
        if (!date) continue;
        const party = amount < 0 ? t.creditor && t.creditor.name : t.debtor && t.debtor.name;
        // Trade Republic deja vacíos el nombre y el concepto: el tipo de movimiento puede venir en la nota o en el código bancario.
        const btc = t.bank_transaction_code || {};
        const desc = [party, ...(t.remittance_information || []), t.note, btc.description, [btc.code, btc.sub_code].filter(Boolean).join('/')]
          .filter(Boolean).join(' · ').replace(/\s+/g, ' ').trim();
        for (const [k, v] of Object.entries(t)) if (v !== null && v !== '' && !(Array.isArray(v) && !v.length)) fields.add(k);
        let ref = t.entry_reference || t.transaction_id;
        if (!ref) { const b = `${date}|${amount}|${desc}`; seen[b] = (seen[b] || 0) + 1; ref = b + '|' + seen[b]; }
        const id = 's' + crypto.createHash('sha1').update(CONN + '|' + acc + '|' + ref).digest('hex').slice(0, 24);
        const kind = savKind(amount, desc, { date, balance: b ? b.amount : 0 });
        kinds[kind] = (kinds[kind] || 0) + 1;
        rows.set(id, { id, user_id: uid(), conn: CONN, booking_date: date, amount: amount.toFixed(2), description: desc.slice(0, 300), kind });
      }
    }

    // Al volver a conectar, el banco da otro identificador a la cuenta y los ids cambian: los movimientos ya guardados
    // con el id antiguo (misma fecha e importe) no se guardan otra vez. Se cuentan, para no perder dos iguales del mismo día.
    const seenN = rows.size, old = {}, had = new Set(), key = r => `${r.booking_date}|${(+r.amount).toFixed(2)}`;
    if (rows.size) for (const r of await sb(`savings_tx?user_id=eq.${uid()}&conn=eq.${CONN}&booking_date=gte.${from}&select=id,booking_date,amount`)) {
      if (rows.has(r.id)) had.add(r.id); // ya guardado con este mismo id: solo se actualiza
      else old[key(r)] = (old[key(r)] || 0) + 1;
    }
    for (const [id, r] of rows) if (!had.has(id) && old[key(r)]) { old[key(r)]--; rows.delete(id); }

    // merge-duplicates: si se mejora la clasificación, los ya guardados se corrigen en la siguiente sincronización.
    if (rows.size) await sb('savings_tx?on_conflict=id', { method: 'POST', body: [...rows.values()], prefer: 'resolution=merge-duplicates,return=minimal' });
    const bal = total === null ? null : { balance: total.toFixed(2), balance_type: btype, balance_at: new Date().toISOString() };
    if (bal) await sb('savings_daily?on_conflict=user_id,conn,day', {
      method: 'POST', body: { user_id: uid(), conn: CONN, day: today, balance: bal.balance, balance_type: btype, updated_at: bal.balance_at },
      prefer: 'resolution=merge-duplicates,return=minimal'
    });
    await setStatus({ last_sync: new Date().toISOString(), last_error: null, fail_count: 0, valid_until: (sess.access && sess.access.valid_until) || st.valid_until, ...(bal || {}) }, CONN);
    const k = Object.entries(kinds).map(([a, n]) => `${n} ${a}`).join(', ') || 'ninguno';
    await log('INFO', 'savings-sync', 'Sincronización correcta', { func: 'main', detail: `${CONN}: ${seenN} movimientos (${k})${bal ? '' : ', sin saldo'} · campos: ${[...fields].sort().join(',')}` });
    // En el resumen de GitHub (público) solo cuentas y tipos, nunca importes ni conceptos.
    summary(`## ✅ Ahorro sincronizado (${CONN})\n\n${seenN} movimientos revisados desde ${from}: ${k}.` +
      (bal ? `\n\nSaldo del día guardado (tipo ${btype}).` : '\n\nEl banco no dio el saldo: se mantiene el último.'));
  } catch (e) {
    // Permiso anulado por el banco aunque Enable Banking aún lo dé por bueno (p. ej. al dar otro permiso el mismo día):
    // mensaje claro de qué hacer; el error original queda en el detalle.
    if (/EXPIRED_SESSION/.test(e.body || e.message)) {
      e.detail = [e.detail, e.message].filter(Boolean).join(' · ');
      e.message = 'El banco ha dado por caducado el permiso (EXPIRED_SESSION). Renuévalo con «Conectar banco» una sola vez; si se ha conectado hoy varias veces, mejor esperar a mañana.';
    }
    const fc = (st.fail_count || 0) + 1, soft = transient(e) && fc < FAILMAX;
    const msg = (String(e.message).slice(0, 300) + (e.rid ? ` · id ${e.rid}` : '')).slice(0, 1200);
    await setStatus({ last_error: msg, fail_count: fc }, CONN).catch(e2 => log('ERROR', 'savings-sync', 'No se pudo guardar el error en bank_connections', { func: 'setStatus', err: e2 }));
    await log(soft ? 'WARNING' : 'ERROR', 'savings-sync', soft ? `El banco no respondió (fallo ${fc} de ${FAILMAX})` : 'Error al sincronizar el ahorro', { func: 'main', err: e, detail: [CONN, e.rid && 'id petición ' + e.rid, e.detail].filter(Boolean).join(' · ') });
    summary(`## ${soft ? '⚠️ El banco no respondió' : '❌ Error al sincronizar el ahorro'} (${CONN})\n\n\`\`\`\n${redact(e.message)}\n\`\`\`` + (e.rid ? `\nID de la petición: \`${e.rid}\`` : '') + (e.detail ? `\n\n${redact(e.detail)}` : ''));
    return `${CONN}: ${msg}`;
  }
  return null;
}

const errs = [];
for (const c of CONNS) {
  const e = await syncOne(c);
  if (e) errs.push(e);
}
await job('savings-sync', errs.length ? 'fail' : 'ok', errs.length ? errs.join(' | ') : undefined);
