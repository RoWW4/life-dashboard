// Avisos de las tareas por Telegram (hora de España):
//  · aviso a la fecha y hora elegidas en la tarea (t.rem) o, si no tiene, 1 día antes (24 h antes de la hora de la tarea,
//    no se repite al aplazarla a menos de 24 h ni se manda si la tarea se añadió cuando ya faltaba menos;
//    si no tiene hora, como si fuera a las 9:00);
//  · cumpleaños: además, dos semanas antes con las ideas de regalo (y los años que cumple, si se sabe el año de nacimiento);
//  · resumen a las 7:00 con las tareas de hoy, las atrasadas y los cumpleaños (si no hay nada, no se manda);
//  · Salud (3 días antes), documentos que caducan, fechas del coche y batería del reloj (ver apartados 3 a 6).
// La lanza Supabase cada 15 minutos (pg_cron, tarea «task-reminders»). Lo ya avisado se apunta en la tabla
// task_reminders para no repetirlo.
import { env, sb, uid, summary } from './eb.mjs';
import { log, job, guard } from './log.mjs';
import { telegram } from './telegram.mjs';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

// Previsión de Salud: el mismo archivo que usa la app (js/salud-calculo.js), para que los avisos coincidan con lo que se ve.
const SAL = vm.runInNewContext(readFileSync(new URL('../js/salud-calculo.js', import.meta.url), 'utf8') + '\n;({ salPrevision });');

// Registro y latido (ver scripts/log.mjs): cualquier error que corte la ejecución queda apuntado en ops_log y job_health.
guard('task-reminders');
await job('task-reminders', 'start');

const TZ = 'Europe/Madrid', HOUR = 7, DEF_TM = '09:00', DAY = 864e5;
const DOW = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const p2 = n => String(n).padStart(2, '0');
const fd = s => s.split('-').reverse().join('/').slice(0, 5);

// Fecha y hora de España como si fueran UTC: basta para restar horas entre «ahora» y la tarea.
const P = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  .formatToParts(new Date()).map(p => [p.type, p.value]));
const today = `${P.year}-${P.month}-${P.day}`, nowL = Date.UTC(+P.year, P.month - 1, +P.day, +P.hour, +P.minute);
const at = (d, tm) => { const [y, m, dd] = d.split('-'), [h, mi] = tm.split(':'); return Date.UTC(+y, m - 1, +dd, +h, +mi); };
const iso = t => new Date(t).toISOString().slice(0, 10);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const row = (await sb(`ldb_state?user_id=eq.${uid()}&select=data`))[0];
const tasks = ((row && row.data && row.data.tasks) || []).filter(t => !t.done && t.due && t.title);
// Título de la tarea; en un cumpleaños con año de nacimiento, también los años que cumple.
const bdTxt = t => t.title + (t.area === 'Cumpleaños' && t.by > 1900 && /^\d{4}/.test(t.due || '') ? ` (cumple ${+t.due.slice(0, 4) - t.by})` : '');
const sent = new Set((await sb(`task_reminders?user_id=eq.${uid()}&select=key`)).map(r => r.key));
const out = [];
const mark = key => sb('task_reminders', { method: 'POST', body: { user_id: uid(), key }, prefer: 'resolution=ignore-duplicates,return=minimal' });
const fails = [], msgIds = [];

/* Manda un aviso y lo apunta como enviado. Si un aviso falla, se registra el motivo y se sigue con los demás:
   como no queda apuntado, se vuelve a intentar en la siguiente pasada. El apunte se reintenta para no repetir avisos. */
async function send(key, text, kind) {
  let ids;
  try { ids = await telegram(text); }
  catch (e) { fails.push(e.message); await log('ERROR', 'task-reminders', `No se pudo mandar un aviso (${kind})`, { process: kind, func: 'telegram', err: e }); return false; }
  for (let i = 1; ; i++) {
    try { await mark(key); break; }
    catch (e) {
      if (i < 3) { await sleep(2000); continue; }
      await log('CRITICAL', 'task-reminders', 'Aviso mandado pero sin apuntar: puede repetirse', { process: kind, func: 'mark', err: e, detail: 'message_id ' + ids.join(',') });
      break;
    }
  }
  out.push(kind); msgIds.push(...ids);
  return true;
}
/* Un aviso cuya hora ya pasó sin que se mandara (por ejemplo, si GitHub no ejecutó los robots): se registra una vez. */
async function lost(key, kind, why) {
  if (sent.has('lost:' + key)) return;
  await log('WARNING', 'task-reminders', `Aviso no enviado a tiempo (${kind})`, { process: kind, func: 'lost', detail: why });
  await mark('lost:' + key).catch(e => log('ERROR', 'task-reminders', 'No se pudo apuntar un aviso perdido', { func: 'lost', err: e }));
}

// 0) Aviso elegido en la tarea (t.rem = 'AAAA-MM-DDTHH:MM', hora de España): se manda en cuanto llega la hora
//    (si la ejecución se retrasa, hasta 6 h después). Sustituye al aviso de 1 día antes.
const REM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
for (const t of ((row && row.data && row.data.tasks) || []).filter(t => !t.done && t.title && REM.test(t.rem || ''))) {
  const w = at(t.rem.slice(0, 10), t.rem.slice(11, 16)), key = `tr:${t.id}:${t.rem}`;
  if (w > nowL || sent.has(key)) continue;
  if (nowL - w > 6 * 36e5) { if (nowL - w < 7 * DAY) await lost(key, 'Aviso elegido', 'pasaron más de 6 h desde la hora elegida'); continue; }
  const hm = /^\d{1,2}:\d{2}$/.test(t.tm || '') ? t.tm : '', due = /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : '';
  const cuando = !due ? '' : (due === today ? 'hoy' : due === iso(nowL + DAY) ? 'mañana' : `el ${DOW[new Date(at(due, '12:00')).getUTCDay()]} ${fd(due)}`) + (hm ? ' a las ' + hm : '');
  await send(key, `🔔 ${t.title}${cuando ? ' · ' + cuando : ''}`, 'Aviso elegido');
}

// 1) Aviso 24 h antes (o en cuanto se crea, si ya falta menos). Las tareas sin hora cuentan como a las 9:00.
for (const t of tasks.filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.due) && !REM.test(t.rem || ''))) {
  const hm = /^\d{1,2}:\d{2}$/.test(t.tm || '') ? t.tm : '', tm = hm || DEF_TM;
  const w = at(t.due, tm), key = `tk:${t.id}:${t.due}T${tm}`;
  if (w <= nowL || w - nowL > DAY || sent.has(key)) continue;
  // Tarea aplazada a una fecha que ya está a menos de 24 h (ya se avisó con la fecha anterior): no se repite el aviso
  // al momento de aplazarla; el resumen de las 7:00 ya la recuerda.
  if (DAY - (w - nowL) > 36e5 && [...sent].some(k => k.startsWith(`tk:${t.id}:`))) continue;
  // Tarea añadida cuando ya faltaba menos de 24 h (t.ca = cuándo se creó): no se avisa al momento, porque se acaba
  // de apuntar; la recuerda el resumen de las 7:00 (o el aviso elegido, si se puso uno).
  if (t.ca > 0 && Date.now() - t.ca < DAY - (w - nowL) + 36e5) continue;
  const cuando = t.due === today ? 'Hoy' : t.due === iso(nowL + DAY) ? 'Mañana' : `El ${DOW[new Date(w).getUTCDay()]} ${fd(t.due)}`;
  await send(key, `${t.area === 'Cumpleaños' ? '🎂' : '⏰'} ${cuando}${hm ? ' a las ' + hm : ''}: ${bdTxt(t)}`, 'Aviso de tarea');
}

// 1b) Cumpleaños: también dos semanas antes (desde las 9:00 hasta el aviso del día anterior), con las ideas de regalo apuntadas.
//     La clave sigue siendo «bd7» (antes avisaba una semana antes) para no repetir los avisos ya mandados.
for (const t of tasks.filter(t => t.area === 'Cumpleaños' && /^\d{4}-\d{2}-\d{2}$/.test(t.due))) {
  const w = at(t.due, DEF_TM) - 14 * DAY, key = `bd7:${t.id}:${t.due}`;
  if (nowL < w || nowL >= w + 13 * DAY || sent.has(key)) continue;
  const ideas = (t.notes || []).filter(n => n && !n.gy && n.tx).map(n => '• ' + n.tx);
  const n = Math.round((at(t.due, '12:00') - at(today, '12:00')) / DAY);
  await send(key, `🎁 ${n === 14 ? 'Dentro de dos semanas' : n === 7 ? 'Dentro de una semana' : `Dentro de ${n} días`}, el ${DOW[new Date(at(t.due, '12:00')).getUTCDay()]} ${fd(t.due)}: ${bdTxt(t)}${ideas.length ? '\nIdeas de regalo:\n' + ideas.join('\n') : ''}`, 'Cumpleaños');
}

// 2) Resumen de la mañana (desde las 7:00 hasta mediodía, una vez al día).
const sk = 'sum:' + today;
if (+P.hour >= HOUR && +P.hour < 12 && !sent.has(sk)) {
  const byTm = (a, b) => (a.tm || '').localeCompare(b.tm || '');
  const hoy = tasks.filter(t => t.due === today).sort(byTm), atr = tasks.filter(t => t.due < today).sort((a, b) => a.due.localeCompare(b.due));
  const li = t => `• ${t.area === 'Cumpleaños' ? '🎂 ' : ''}${t.tm ? t.tm + ' ' : ''}${bdTxt(t)}`;
  const L = [];
  if (hoy.length) L.push(`☀️ Hoy, ${DOW[new Date(nowL).getUTCDay()]} ${fd(today)}:`, ...hoy.map(li));
  if (atr.length) L.push(...(L.length ? [''] : []), '⚠️ Atrasadas:', ...atr.map(t => `${li(t)} (desde ${fd(t.due)})`));
  if (L.length) await send(sk, L.join('\n'), 'Resumen');
  else await mark(sk).catch(e => log('ERROR', 'task-reminders', 'No se pudo apuntar el resumen', { func: 'mark', err: e }));
} else if (+P.hour >= 12 && !sent.has(sk)) await lost(sk, 'Resumen', 'no hubo ninguna pasada correcta entre las 7:00 y las 12:00');

// 3) Sección Salud: aviso 3 días antes del próximo inicio previsto (desde las 9:00). El cálculo es el mismo archivo que usa la app.
const sal = row && row.data && row.data.salud;
if (sal && Array.isArray(sal.ini) && sal.ini.length && +P.hour >= 9) {
  const { avg, next } = SAL.salPrevision(sal.ini, sal.len), dd = (a, b) => Math.round((Date.parse(a) - Date.parse(b)) / DAY);
  const left = dd(next, today), key = 'sal:' + next;
  if (left >= 0 && left <= 3 && !sent.has(key)) {
    await send(key, `🩺 Salud: el próximo inicio previsto es el ${DOW[new Date(next).getUTCDay()]} ${fd(next)} (${left === 0 ? 'hoy' : left === 1 ? 'mañana' : 'en ' + left + ' días'}).`, 'Aviso de seguimiento');
  }
}

// 4) Documentos con fecha «Vence»: aviso 30 días antes (60 los de Personal, p. ej. el DNI, que suelen pedir cita), 7 días antes,
//    el mismo día y, si sigue caducado, una vez por semana durante un mes (desde las 9:00). Una sola vez por aviso.
const docs = ((row && row.data && row.data.docs) || []).filter(d => d.exp && /^\d{4}-\d{2}-\d{2}$/.test(d.exp) && d.name);
if (+P.hour >= 9) for (const d of docs) {
  const left = Math.round((Date.parse(d.exp) - Date.parse(today)) / DAY);
  if (left < -34) continue;
  const st = [(d.cat === 'Personal' || d.cat === 'Identidad') ? 60 : 30, 7, 0, -7, -14, -21, -28].filter(t => left <= t).pop();
  if (st === undefined) continue;
  const key = `doc:${d.id || d.name}:${d.exp}:${st}`;
  if (sent.has(key)) continue;
  const fecha = `${DOW[new Date(d.exp).getUTCDay()]} ${d.exp.split('-').reverse().join('/')}`;
  await send(key, left > 0 ? `📄 «${d.name}» caduca el ${fecha} (en ${left} día${left === 1 ? '' : 's'}).`
    : left === 0 ? `📄 «${d.name}» caduca hoy.`
    : `📄 «${d.name}» caducó el ${fecha} (hace ${-left} días). Cuando lo renueves, cambia la fecha en el panel.`, 'Aviso de documento');
}

// 5) Coche: fechas de «Lo próximo» (ITV, mantenimiento…): aviso 30 días antes, 7 días antes y el mismo día (desde las 9:00).
//    La fecha se calcula como en la app (js/vistas/coche.js): la fecha fija (nd) o la última vez (ld) más cada cuántos meses (m).
//    Los pagos de Facturas y los documentos que vencen ya avisan por su lado.
const addM = (d, n) => {
  const [y, m, dd] = d.split('-').map(Number), r = new Date(Date.UTC(y, m - 1 + n, 1));
  r.setUTCDate(Math.min(dd, new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate()));
  return r.toISOString().slice(0, 10);
};
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const carMt = ((row && row.data && row.data.car && row.data.car.mt) || []).filter(x => x && x.n);
// ITV y pre-ITV con matrícula: como en la app (carItvNext / carItvDate): a los 4 años, luego cada 2 y desde los 10 cada año;
// la pre-ITV, 30 días antes de la ITV que toca.
const carReg = (row && row.data && row.data.car && row.data.car.info && row.data.car.info.reg) || '';
const addDay = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
const itvNext = (reg, after) => {
  const r = /^\d{4}-\d{2}$/.test(reg) ? reg + '-01' : reg;
  if (!ISO.test(r)) return '';
  let y = 4, d = addM(r, 48);
  while (after && d <= addDay(after, 30)) { y += y >= 10 ? 1 : 2; d = addM(r, y * 12); }
  return d;
};
// Si ya hay cita (una «última vez» futura o una fecha fija posterior a la última vez), manda la cita.
const cita = x => (ISO.test(x.ld || '') && x.ld > today ? x.ld : ISO.test(x.nd || '') && (!x.ld || x.nd > x.ld) ? x.nd : '');
const itvDate = x => {
  if (!carReg || !/\bitv\b/i.test(x.n)) return '';
  if (cita(x)) return cita(x);
  if (!/pre-?\s?itv/i.test(x.n)) return itvNext(carReg, x.ld);
  const itv = carMt.find(m => m !== x && /\bitv\b/i.test(m.n) && !/pre-?\s?itv/i.test(m.n)),
    n = (itv && cita(itv)) || itvNext(carReg, itv && itv.ld), pre = addDay(n, -30);
  return x.ld && x.ld >= addDay(n, -90) ? addDay(itvNext(carReg, n), -30) : pre;
};
if (+P.hour >= 9) for (const x of carMt) {
  const nd = itvDate(x) || (ISO.test(x.ld || '') && x.ld > today ? x.ld : '') || (ISO.test(x.nd || '') ? x.nd : ISO.test(x.ld || '') && +x.m > 0 ? addM(x.ld, +x.m) : '');
  if (!nd) continue;
  const left = Math.round((Date.parse(nd) - Date.parse(today)) / DAY);
  if (left < 0) continue;
  const st = [30, 7, 0].filter(t => left <= t).pop();
  if (st === undefined) continue;
  const key = `car:${x.id || x.n}:${nd}:${st}`;
  if (sent.has(key)) continue;
  const fecha = `${DOW[new Date(nd).getUTCDay()]} ${nd.split('-').reverse().join('/')}`;
  const nm = x.ld && /^primera itv$/i.test(x.n.trim()) ? 'ITV' : x.n;
  await send(key, left === 0 ? `🚗 Coche: hoy toca «${nm}».` : `🚗 Coche: «${nm}» toca el ${fecha} (en ${left} día${left === 1 ? '' : 's'}).`, 'Aviso del coche');
}

// 5b) Mascotas: próxima dosis de cada vacuna (la última dosis de cada tipo manda, como en js/vistas/mascotas.js): aviso
//     30 días antes, 7 días antes y el mismo día (desde las 9:00). Las de una mascota el mismo día van en un solo mensaje.
//     Si ya hay una tarea de vacunación de esa mascota ese día, no se avisa aquí (ya avisa la tarea).
const ntx = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const allTasks = (row && row.data && row.data.tasks) || [];
if (+P.hour >= 9) for (const p of ((row && row.data && row.data.pets) || []).filter(p => p && p.id)) {
  const nm = p.n || 'Mascota', G = {};
  for (const v of p.vac || []) { const k = ntx(v.n).trim(); if (!G[k] || (v.d || '') > (G[k].d || '')) G[k] = v; }
  const byD = {};
  for (const v of Object.values(G)) if (ISO.test(v.nx || '')) (byD[v.nx] = byD[v.nx] || []).push(v.n || 'Vacuna');
  for (const [nd, L] of Object.entries(byD)) {
    const left = Math.round((Date.parse(nd) - Date.parse(today)) / DAY);
    if (left < 0) continue;
    const st = [30, 7, 0].filter(t => left <= t).pop();
    if (st === undefined) continue;
    if (allTasks.some(t => t && !t.done && t.due === nd && /vacun|desparasit/.test(ntx(t.title)) && ntx(t.title).includes(ntx(nm)))) continue;
    const key = `pet:${p.id}:${nd}:${st}`;
    if (sent.has(key)) continue;
    const fecha = `${DOW[new Date(nd).getUTCDay()]} ${nd.split('-').reverse().join('/')}`,
      que = L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0];
    await send(key, left === 0 ? `💉 ${nm}: hoy toca ${que}.` : `💉 ${nm}: ${que} toca el ${fecha} (en ${left} día${left === 1 ? '' : 's'}).`, 'Aviso de vacuna');
  }
}

// 6) Batería del reloj (la deja el script de Google Health en health_status): aviso al llegar al 25 % o menos, una sola vez
//    por descarga (de 8:00 a 23:00). Al cargarlo (más del 25 %) se borra el apunte para volver a avisar en la siguiente.
const BAT = 25;
try {
  const hs = ((await sb(`health_status?user_id=eq.${uid()}&select=battery_level,battery_at`)) || [])[0];
  const lv = hs && hs.battery_level;
  const bk = [...sent].filter(k => k.startsWith('bat:'));
  if (lv != null && lv > BAT && bk.length) await sb(`task_reminders?user_id=eq.${uid()}&key=like.bat:*`, { method: 'DELETE' });
  else if (lv != null && lv <= BAT && !bk.length && +P.hour >= 8 && +P.hour < 23)
    await send('bat:' + (hs.battery_at || today), `⌚ Batería del reloj al ${lv} %. Toca cargarlo.`, 'Aviso de batería');
} catch (e) { fails.push(e.message); await log('ERROR', 'task-reminders', 'No se pudo revisar la batería del reloj', { process: 'Aviso de batería', func: 'bateria', err: e }); }

// Limpieza: lo avisado hace más de 60 días ya no hace falta.
await sb(`task_reminders?user_id=eq.${uid()}&sent_at=lt.${new Date(Date.now() - 60 * DAY).toISOString()}`, { method: 'DELETE' });
// El registro de GitHub es público: solo qué tipo de aviso y cuántos, nunca títulos ni nombres.
const cnt = out.reduce((m, s) => (m[s] = (m[s] || 0) + 1, m), {});
await log(fails.length ? 'ERROR' : 'INFO', 'task-reminders', fails.length ? `Pasada con ${fails.length} aviso(s) sin mandar` : out.length ? `Avisos enviados: ${out.length}` : 'Nada que avisar',
  { func: 'main', detail: [Object.entries(cnt).map(([s, n]) => `${s}: ${n}`).join(', '), msgIds.length ? 'message_id ' + msgIds.join(',') : ''].filter(Boolean).join(' · ') });
// Si algún aviso falla, el latido queda en «fallo» con el motivo (el vigilante avisa si se repite), pero la ejecución
// acaba bien: así GitHub no manda un correo cada 15 minutos.
await job('task-reminders', fails.length ? 'fail' : 'ok', fails.length ? fails.join(' | ') : undefined);
summary((out.length ? Object.entries(cnt).map(([s, n]) => `- ${s}: ${n}`).join('\n') : 'Nada que avisar.') + (fails.length ? `\n\n⚠️ ${fails.length} aviso(s) sin mandar: se reintentan en la siguiente pasada.` : ''));
