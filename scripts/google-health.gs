/**
 * Salud del panel (Google Apps Script, en la cuenta de Google de la dueña del panel).
 *
 * Cada hora lee de Google Health los últimos 10 días (y cuando el panel pulsa «Sincronizar ahora», solo ayer y hoy):
 *   pasos, kcal y distancia (dailyRollUp), sueño (sesiones, sin siestas: minutos, fases y horas), pulso en reposo, pulso de todo el día (media, máximo y mínimo) y entrenos,
 * y los deja en Supabase: tabla health_daily (un día por fila), health_exercise (un entreno por fila) y health_status (hora, error, batería del reloj
 * y la dirección de esta app web, que el panel usa para el botón «Sincronizar ahora»).
 *
 * Necesita un proyecto de Google Cloud propio con «Google Health API» habilitada y la pantalla de consentimiento
 * «En producción» (si se queda en «Prueba», el permiso caduca cada 7 días). El manifiesto es scripts/google-health-appsscript.json.
 * Google Health rechaza el token propio de Apps Script (lleva otros permisos), así que el script pide uno aparte, solo
 * con los permisos de salud, con un cliente OAuth «Aplicación web» del proyecto cuya URI de redirección es la de esta app web.
 *
 * Propiedades del script (Configuración del proyecto → Propiedades del script), NUNCA en el código:
 *   EMAIL / PASSWORD · cuenta del panel     CLIENT_ID / CLIENT_SECRET · cliente OAuth del proyecto de Google Cloud
 *   APP_URL · URL de la app web (la que acaba en /exec)
 *   (REFRESH, REFRESH_PANEL, STATE y COMPLETA las escribe el propio script)
 * Instalar: pegar este archivo y el manifiesto, rellenar las propiedades, implementar como «Aplicación web»
 * (ejecutar como: yo · acceso: cualquier usuario), ejecutar conectar() y abrir el enlace del registro, y luego instalar().
 */
const SB_URL = 'https://lvsjvdpxnuydtwajlvsv.supabase.co';
const SB_KEY = 'sb_publishable_9XIhDkRWUeUjFY0qvk7Jhg_hgBc93wo'; // clave pública del panel (la misma que usa la web)
const GH = 'https://health.googleapis.com/v4/users/me/dataTypes/';
const DIAS = 10; // días que se vuelven a leer en la sincronización completa, la de cada hora (las kcal admiten como mucho 14)
const DIAS_RAPIDA = 2; // la que pide el panel solo lee ayer y hoy, si hubo una completa hace menos de HORAS_COMPLETA
const HORAS_COMPLETA = 3;

const P = () => PropertiesService.getScriptProperties();
const prop = k => { const v = P().getProperty(k); if (!v) throw new Error('Falta la propiedad del script ' + k); return v.trim(); };
const zona = () => Session.getScriptTimeZone();
const dia = d => Utilities.formatDate(d, zona(), 'yyyy-MM-dd');
const sumar = (s, n) => { const [y, m, d] = s.split('-').map(Number); return dia(new Date(y, m - 1, d + n, 12)); };
const civil = s => { const [y, m, d] = s.split('-').map(Number); return { date: { year: y, month: m, day: d } }; };
const deCivil = c => c && c.date ? c.date.year + '-' + ('0' + c.date.month).slice(-2) + '-' + ('0' + c.date.day).slice(-2) : '';

/* ---------- Permiso de Google Health (OAuth aparte, solo con estos permisos) ---------- */
const SCOPES = ['activity_and_fitness', 'sleep', 'health_metrics_and_measurements', 'settings'] // settings: dispositivos (batería del reloj)
  .map(s => 'https://www.googleapis.com/auth/googlehealth.' + s + '.readonly').join(' ');
// Dirección /exec de la app web. Desde el editor getUrl() da la de pruebas (/dev), que solo vale con la sesión
// de Google abierta, así que se guarda la buena en la propiedad APP_URL.
const urlApp = () => (P().getProperty('APP_URL') || '').trim() || ScriptApp.getService().getUrl();
function pedirToken(datos) {
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', muteHttpExceptions: true,
    payload: Object.assign({ client_id: prop('CLIENT_ID'), client_secret: prop('CLIENT_SECRET') }, datos) });
  const j = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() !== 200) throw new Error('permiso de Google: ' + (j.error_description || j.error || r.getResponseCode()));
  return j;
}
function token() {
  const c = CacheService.getScriptCache(), t = c.get('AT'); if (t) return t;
  const rt = P().getProperty('REFRESH');
  if (!rt) throw new Error('falta conectar con Google Health: ejecuta conectar() y abre el enlace');
  const j = pedirToken({ grant_type: 'refresh_token', refresh_token: rt });
  c.put('AT', j.access_token, Math.max(60, Math.min(3000, (j.expires_in || 3600) - 300)));
  return j.access_token;
}
/** Ejecutar desde el editor: escribe en el registro la URI de redirección (para el cliente OAuth) y el enlace para dar permiso. */
function conectar() {
  prop('CLIENT_ID'); prop('CLIENT_SECRET');
  if (!/\/exec$/.test(urlApp())) throw new Error('Falta la propiedad APP_URL con la URL de la app web (la que acaba en /exec)');
  const st = Utilities.getUuid(); P().setProperty('STATE', st);
  const url = 'https://accounts.google.com/o/oauth2/v2/auth?' + [['client_id', prop('CLIENT_ID')], ['redirect_uri', urlApp()],
    ['response_type', 'code'], ['scope', SCOPES], ['access_type', 'offline'], ['prompt', 'consent'], ['state', st]]
    .map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
  console.log('1) URI de redirección del cliente OAuth:\n' + urlApp());
  console.log('2) Abre este enlace y da permiso:\n' + url);
}
function recibirPermiso(p) {
  const pag = t => HtmlService.createHtmlOutput('<meta name="viewport" content="width=device-width"><p style="font:18px system-ui;padding:24px">' + t + '</p>');
  if (p.error) return pag('❌ Google no ha dado el permiso: ' + p.error);
  if (!p.state || p.state !== P().getProperty('STATE')) return pag('❌ Enlace caducado: vuelve a ejecutar conectar().');
  const j = pedirToken({ grant_type: 'authorization_code', code: p.code, redirect_uri: urlApp() });
  if (!j.refresh_token) return pag('❌ Google no ha mandado el permiso permanente. Quita el acceso de «Panel salud» en tu cuenta de Google y repite conectar().');
  P().setProperty('REFRESH', j.refresh_token); P().deleteProperty('STATE');
  CacheService.getScriptCache().put('AT', j.access_token, 3000);
  let r = ''; try { r = sincronizar(); } catch (e) { r = 'error: ' + e.message; }
  return pag('✅ Conectado con Google Health. Primera sincronización: ' + r + '.<br>Ya puedes cerrar esta pestaña.');
}

/* ---------- Google Health ---------- */
/* Pide a Google Health. Si contesta 429 (demasiadas peticiones en un minuto), espera y lo vuelve a intentar (hasta 3 veces). */
function pedirGH(url, opciones) {
  let r;
  for (let i = 0; i < 4; i++) {
    r = UrlFetchApp.fetch(url, Object.assign({ headers: { Authorization: 'Bearer ' + token() }, muteHttpExceptions: true }, opciones || {}));
    if (r.getResponseCode() !== 429 || i === 3) break;
    Utilities.sleep(20000 * (i + 1));
  }
  return r;
}
/* Una petición a Google Health: totales por día (tok = página siguiente) o lista con filtro. */
const pedirDias = (tipo, desde, hasta, tok) => ({ ruta: tipo + '/dataPoints:dailyRollUp', op: { method: 'post', payload: JSON.stringify(
  Object.assign({ range: { start: civil(desde), end: civil(hasta) }, windowSizeDays: 1 }, tok ? { pageToken: tok } : {})) } });
const pedirLista = (tipo, filtro, tok) => ({ ruta: tipo + '/dataPoints?filter=' + encodeURIComponent(filtro) + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''), op: {} });
/* Pide a la vez la primera página de cada tipo de dato (lo que más tardaba era pedirlas una detrás de otra). gh() usa
   lo ya traído; si alguna falló, la vuelve a pedir ella sola con sus reintentos. */
let PRE = {};
const clavePre = q => q.ruta + '|' + (q.op.payload || '');
function precargar(Q) {
  PRE = {};
  try {
    const t = token();
    UrlFetchApp.fetchAll(Q.map(q => Object.assign({ url: GH + q.ruta, contentType: 'application/json', headers: { Authorization: 'Bearer ' + t }, muteHttpExceptions: true }, q.op)))
      .forEach((r, i) => { if (r.getResponseCode() === 200) PRE[clavePre(Q[i])] = r.getContentText(); });
  } catch (e) { console.warn('a la vez: ' + e.message); }
}
function gh(q) {
  const k = clavePre(q), ya = PRE[k];
  if (ya != null) { delete PRE[k]; return JSON.parse(ya || '{}'); }
  const r = pedirGH(GH + q.ruta, Object.assign({ contentType: 'application/json' }, q.op));
  if (r.getResponseCode() !== 200) throw new Error(q.ruta.split('/')[0] + ' → ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  return JSON.parse(r.getContentText() || '{}');
}
/* Busca dentro de un punto el objeto que lleva el valor (p. ej. {steps:{countSum:'9037'}} → 9037). */
function valor(punto, campo) {
  for (const k in punto) { const v = punto[k]; if (v && typeof v === 'object' && v[campo] != null) return Number(v[campo]); }
  return null;
}
/* Totales por día de un tipo «sumable» (steps → countSum, total-calories → kcalSum). */
function porDia(tipo, campo, desde, hasta) {
  const out = {}; let tok = '';
  do {
    const j = gh(pedirDias(tipo, desde, hasta, tok));
    (j.rollupDataPoints || []).forEach(p => { const d = deCivil(p.civilStartTime), v = valor(p, campo); if (d && v != null) out[d] = Math.round(v); });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
/* Distancia total de cada día en metros (todo lo andado, no solo los entrenos). El nombre del campo puede venir en
   milímetros o en metros (p. ej. millimetersSum / metersSum), así que se busca el primer «…Sum» y se pasa a metros. */
function distancia(desde, hasta) {
  const out = {}; let tok = '';
  do {
    const j = gh(pedirDias('distance', desde, hasta, tok));
    (j.rollupDataPoints || []).forEach(p => {
      const d = deCivil(p.civilStartTime);
      for (const k in p) {
        const o = p[k]; if (!o || typeof o !== 'object') continue;
        const c = Object.keys(o).find(x => /sum$/i.test(x) && o[x] != null && !isNaN(Number(o[x])));
        if (!c) continue;
        const v = Number(o[c]), m = /milli/i.test(c) ? v / 1000 : /kilo/i.test(c) ? v * 1000 : v;
        if (d) out[d] = Math.round(m);
        break;
      }
    });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
/* Lista de puntos con filtro, siguiendo las páginas. */
function lista(tipo, filtro) {
  const out = []; let tok = '';
  do {
    const j = gh(pedirLista(tipo, filtro, tok));
    out.push(...(j.dataPoints || []));
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}
/* Sueño por día (el día en que te despiertas), sin contar siestas: minutos dormidos, minutos de cada fase
   (despierta, ligero, profundo, REM) y hora de dormirte y de despertar. Si hay varias sesiones, se suman las fases
   y se toma la primera hora de inicio y la última de fin. */
const FASES = { AWAKE: 'awake_min', LIGHT: 'light_min', DEEP: 'deep_min', REM: 'rem_min' };
/* Línea de tiempo de una sesión (para el gráfico de «Última noche»): {s: inicio, f: [[minuto desde el inicio, minutos, fase]]},
   fase a (despierta), r (REM), l (ligero) o d (profundo). Admite las dos formas en que Google puede dar cada tramo. */
const LETRA = { AWAKE: 'a', WAKE: 'a', REM: 'r', LIGHT: 'l', DEEP: 'd' };
function tramos(s) {
  const ini = (s.interval || {}).startTime, L = s.stages || s.sleepStages || (s.levels && s.levels.data) || [];
  if (!ini || !Array.isArray(L)) return null;
  const t0 = new Date(ini).getTime(), f = [];
  L.forEach(x => {
    const iv = x.interval || x, a = iv.startTime || x.dateTime, b = iv.endTime;
    const k = LETRA[String(x.type || x.stage || x.level || '').toUpperCase().replace(/^SLEEP_STAGE_TYPE_|^STAGE_/, '')];
    if (!a || !k) return;
    const off = Math.round((new Date(a).getTime() - t0) / 60000);
    const dur = b ? Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000) : x.seconds != null ? Math.round(Number(x.seconds) / 60) : 0;
    if (dur > 0 && off >= 0) f.push([off, dur, k]);
  });
  return f.length ? { s: ini, f: f.sort((x, y) => x[0] - y[0]) } : null;
}
/** Ejecutar a mano si la línea de tiempo del sueño no sale: enseña en el registro la última sesión de sueño tal como la manda Google. */
function verSueno() {
  const hoy = dia(new Date()), L = lista('sleep', 'sleep.interval.civil_end_time >= "' + sumar(hoy, -3) + 'T00:00:00"');
  console.log(L.length ? JSON.stringify(L[L.length - 1], null, 1).slice(0, 6000) : 'No hay sueño en los últimos 3 días.');
  if (L.length) console.log('Línea de tiempo: ' + JSON.stringify(tramos(L[L.length - 1].sleep || {})).slice(0, 500));
}
const filtroSueno = (desde, hasta) => 'sleep.interval.civil_end_time >= "' + desde + 'T00:00:00" AND sleep.interval.civil_end_time < "' + hasta + 'T00:00:00"';
function sueno(desde, hasta) {
  const out = { sleep_min: {}, awake_min: {}, light_min: {}, deep_min: {}, rem_min: {}, bed_at: {}, wake_at: {}, stages: {} }, larga = {};
  lista('sleep', filtroSueno(desde, hasta)).forEach(p => {
    const s = p.sleep || {}, iv = s.interval || {}, fin = iv.endTime, sm = s.summary || {};
    if (!fin || sm.minutesAsleep == null || (s.metadata && s.metadata.nap)) return;
    const d = dia(new Date(fin)), suma = (c, v) => { out[c][d] = (out[c][d] || 0) + Number(v); };
    suma('sleep_min', sm.minutesAsleep);
    (sm.stagesSummary || []).forEach(f => { const c = FASES[String(f.type || '').toUpperCase()]; if (c && f.minutes != null) suma(c, f.minutes); });
    if (iv.startTime && (!out.bed_at[d] || iv.startTime < out.bed_at[d])) out.bed_at[d] = iv.startTime;
    if (!out.wake_at[d] || fin > out.wake_at[d]) out.wake_at[d] = fin;
    // Línea de tiempo: la de la sesión más larga del día (la noche).
    if (!larga[d] || sm.minutesAsleep > larga[d]) { const t = tramos(s); if (t) { out.stages[d] = t; larga[d] = sm.minutesAsleep; } }
  });
  return out;
}
/* Pulso en reposo de cada día. */
const filtroPulso = (desde, hasta) => 'daily_resting_heart_rate.date >= "' + desde + '" AND daily_resting_heart_rate.date < "' + hasta + '"';
function pulso(desde, hasta) {
  const out = {};
  lista('daily-resting-heart-rate', filtroPulso(desde, hasta)).forEach(p => {
    for (const k in p) { const v = p[k]; if (v && v.date && v.beatsPerMinute != null) out[deCivil(v)] = Math.round(Number(v.beatsPerMinute)); }
  });
  return out;
}
/* Pulso de todo el día (también al caminar o entrenar): media, máximo y mínimo de cada día (dailyRollUp de heart-rate). */
function pulsoDia(desde, hasta) {
  const out = { hr_avg: {}, hr_max: {}, hr_min: {} }; let tok = '';
  do {
    const j = gh(pedirDias('heart-rate', desde, hasta, tok));
    (j.rollupDataPoints || []).forEach(p => {
      const d = deCivil(p.civilStartTime); if (!d) return;
      [['hr_avg', 'beatsPerMinuteAvg'], ['hr_max', 'beatsPerMinuteMax'], ['hr_min', 'beatsPerMinuteMin']].forEach(([c, k]) => {
        const v = valor(p, k); if (v != null && v > 0) out[c][d] = Math.round(v);
      });
    });
    tok = j.nextPageToken || '';
  } while (tok);
  return out;
}

/* Entrenos que empezaron en [desde, hasta) (Google solo deja filtrar los entrenos por la hora de inicio): tipo, nombre,
   inicio y fin, minutos activos (sin pausas), kcal, metros, pulso medio y pasos (del resumen metricsSummary). */
const filtroEntrenos = (desde, hasta) => 'exercise.interval.civil_start_time >= "' + desde + '" AND exercise.interval.civil_start_time < "' + hasta + '"';
const numero = v => (v == null || isNaN(parseFloat(v)) ? null : parseFloat(v)); // «1800s» → 1800
function entrenos(desde, hasta, detalle, previos, rapida) {
  previos = previos || {};
  return lista('exercise', filtroEntrenos(desde, hasta)).map(p => {
    const e = p.exercise || {}, iv = e.interval || {}, m = e.metricsSummary || {}, ini = iv.startTime, fin = iv.endTime;
    if (!ini) return null;
    const seg = numero(e.activeDuration) != null ? numero(e.activeDuration) : fin ? (new Date(fin) - new Date(ini)) / 1000 : null;
    const r = (x, f) => (x == null ? null : Math.round(x * (f || 1)));
    return {
      id: String(p.name || ini), day: dia(new Date(ini)), start_at: ini, end_at: fin || null,
      type: e.exerciseType || null, name: e.displayName ? String(e.displayName).slice(0, 80) : null,
      dur_min: r(seg, 1 / 60), kcal: r(numero(m.caloriesKcal)), dist_m: r(numero(m.distanceMillimeters), 1 / 1000),
      avg_hr: r(numero(m.averageHeartRateBeatsPerMinute)), steps: r(numero(m.steps)),
      // Detalle (solo en la sincronización normal, no en historico()): el resumen entero tal como lo da Google
      // (pulso máximo, desnivel, velocidad, minutos en zona…) y el pulso minuto a minuto, para la ficha del entreno.
      // El pulso minuto a minuto es lo más lento de leer (muchas páginas por entreno): si ya está guardado y el entreno
      // acabó hace más de 6 horas, se reutiliza en vez de volver a pedirlo en cada sincronización (en la rápida, también
      // si lo guardado ya llega hasta el final del entreno).
      ...(detalle ? { det: { m: m, hr: fin ? (pulsoVale(previos[String(p.name || ini)], ini, fin, rapida) ? previos[String(p.name || ini)] : pulsoEntreno(ini, fin)) : null, sp: tramosKm(e.splits) } } : {})
    };
  }).filter(x => x && (x.dur_min == null || x.dur_min > 0));
}
const pulsoVale = (hr, ini, fin, rapida) => !!hr && (Date.now() - new Date(fin) > 6 * 3600000 ||
  (rapida && hr[hr.length - 1][0] >= (new Date(fin) - new Date(ini)) / 60000 - 2));
/* Pulso de un entreno minuto a minuto: [[minuto desde el inicio, ppm medio de ese minuto]]. Google Health no documenta
   aquí un único filtro, así que se prueban dos formas; si ninguna sirve, null (la ficha sale igual, sin gráfico). */
function pulsoEntreno(ini, fin) {
  const civ = t => Utilities.formatDate(new Date(t), zona(), "yyyy-MM-dd'T'HH:mm:ss");
  const filtros = [
    'heart_rate.sample_time.physical_time >= "' + ini + '" AND heart_rate.sample_time.physical_time < "' + fin + '"',
    'heart_rate.sample_time.civil_time >= "' + civ(ini) + '" AND heart_rate.sample_time.civil_time < "' + civ(fin) + '"'
  ];
  const t0 = new Date(ini).getTime(), t1 = new Date(fin).getTime();
  for (const f of filtros) {
    let L; try { L = lista('heart-rate', f); } catch (e) { continue; }
    const min = {};
    L.forEach(p => {
      const v = hondo(p, k => /beatsPerMinute/i.test(k), x => typeof x === 'number' || (typeof x === 'string' && !isNaN(parseFloat(x))));
      const t = hondo(p, k => /physicalTime|time$/i.test(k), x => typeof x === 'string' && /^\d{4}-\d\d-\d\dT/.test(x));
      if (v == null || !t) return;
      const ms = new Date(t).getTime(); if (isNaN(ms) || ms < t0 || ms > t1) return;
      const k = Math.floor((ms - t0) / 60000); (min[k] = min[k] || []).push(Number(v));
    });
    const out = Object.keys(min).map(Number).sort((a, b) => a - b).map(k => [k, Math.round(min[k].reduce((a, n) => a + n, 0) / min[k].length)]);
    if (out.length) return out;
  }
  return null;
}
/* Tramos por kilómetro de un entreno (splits de tipo DISTANCE): [[metros, segundos en movimiento]]. */
function tramosKm(L) {
  const out = (L || []).filter(x => x && x.splitType === 'DISTANCE').map(x => [
    Math.round((numero((x.metricsSummary || {}).distanceMillimeters) || 0) / 1000), Math.round(numero(x.activeDuration) || 0)
  ]).filter(x => x[0] > 0 && x[1] > 0);
  return out.length ? out : null;
}
/* Primer valor dentro de un objeto (a cualquier profundidad) cuya clave cumple fk y el valor fv. */
function hondo(o, fk, fv) {
  if (!o || typeof o !== 'object') return null;
  for (const k in o) { if (fk(k) && fv(o[k])) return o[k]; }
  for (const k in o) { const v = hondo(o[k], fk, fv); if (v != null) return v; }
  return null;
}
/** Ejecutar a mano si los entrenos salen raros: enseña en el registro el último entreno tal como lo manda Google y cómo se guarda. */
function verEntreno() {
  const hoy = dia(new Date()), L = lista('exercise', filtroEntrenos(sumar(hoy, -30), sumar(hoy, 1))); // del más reciente al más antiguo
  console.log(L.length ? JSON.stringify(L[0], null, 1) : 'No hay entrenos en los últimos 30 días.');
  if (L.length) console.log(JSON.stringify(entrenos(sumar(hoy, -30), sumar(hoy, 1), true)[0], null, 1));
}

/* Batería del reloj (dispositivos vinculados). Google Health la da como dato del dispositivo, no como tipo de dato.
   Si hay varios (p. ej. una báscula), se elige el reloj/pulsera; si no, el primero con batería. */
function bateria() {
  const r = pedirGH('https://health.googleapis.com/v4/users/me/pairedDevices');
  if (r.getResponseCode() !== 200) throw new Error('dispositivos → ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  const j = JSON.parse(r.getContentText() || '{}'), lista = j.pairedDevices || j.devices || [];
  const nivel = d => d.batteryLevel != null ? d.batteryLevel : d.battery_level;
  const conBat = lista.filter(d => nivel(d) != null);
  const d = conBat.find(x => /TRACKER|WATCH/i.test(String(x.deviceType || x.device_type || x.type || ''))) || conBat[0];
  if (!d) return null;
  const sync = d.lastSyncTime || d.last_sync_time;
  return {
    battery_level: Math.round(Number(nivel(d))),
    battery_status: String(d.batteryStatus || d.battery_status || d.battery || '') || null,
    battery_at: sync && !isNaN(new Date(sync)) ? new Date(sync).toISOString() : new Date().toISOString(),
  };
}

/* ---------- Supabase ---------- */
/* Sesión del panel: se renueva con el token de renovación guardado (REFRESH_PANEL), sin volver a usar la contraseña ni
   abrir sesiones nuevas cada vez. Solo si no hay o ya no vale, se entra con EMAIL y PASSWORD (y se guarda el nuevo). */
function pedirSesion(tipo, datos) {
  return UrlFetchApp.fetch(SB_URL + '/auth/v1/token?grant_type=' + tipo, {
    method: 'post', contentType: 'application/json', headers: { apikey: SB_KEY }, payload: JSON.stringify(datos), muteHttpExceptions: true });
}
function sesionPanel() {
  const c = CacheService.getScriptCache(), ya = c.get('PANEL'); if (ya) return ya; // dura una hora: no hace falta entrar cada vez
  const rt = P().getProperty('REFRESH_PANEL');
  let r = rt ? pedirSesion('refresh_token', { refresh_token: rt }) : null;
  if (!r || r.getResponseCode() !== 200) r = pedirSesion('password', { email: prop('EMAIL'), password: prop('PASSWORD') });
  if (r.getResponseCode() !== 200) throw new Error('no he podido entrar en el panel (HTTP ' + r.getResponseCode() + '; revisa EMAIL y PASSWORD)');
  const j = JSON.parse(r.getContentText());
  if (j.refresh_token) P().setProperty('REFRESH_PANEL', j.refresh_token);
  c.put('PANEL', j.access_token, Math.max(60, Math.min(3000, (j.expires_in || 3600) - 600)));
  return j.access_token;
}
const entrar = sesionPanel;
/* Pulso minuto a minuto de los entrenos ya guardados desde «desde» ({id: [[minuto, ppm]]}), para no volver a pedirlo a Google. */
function pulsosGuardados(token, desde) {
  // UrlFetchApp no admite «>» en la dirección: va como %3E. Si esta lectura falla, se sigue sin ella (se pide todo a Google).
  const out = {};
  try {
    const r = UrlFetchApp.fetch(SB_URL + '/rest/v1/health_exercise?select=id,hr:det-%3Ehr&day=gte.' + desde + '&det-%3Ehr=not.is.null', {
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
    if (r.getResponseCode() === 200) JSON.parse(r.getContentText() || '[]').forEach(x => { if (Array.isArray(x.hr) && x.hr.length) out[x.id] = x.hr; });
  } catch (e) { console.warn('pulsos guardados: ' + e.message); }
  return out;
}
function guardar(token, tabla, filas, clave) {
  const r = UrlFetchApp.fetch(SB_URL + '/rest/v1/' + tabla + '?on_conflict=' + clave, {
    method: 'post', contentType: 'application/json', muteHttpExceptions: true,
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token, Prefer: 'resolution=merge-duplicates,return=minimal' },
    payload: JSON.stringify(filas) });
  if (r.getResponseCode() >= 300) throw new Error('no he podido guardar en ' + tabla + ': ' + r.getContentText().slice(0, 300));
}

/* ---------- Sincronizar ---------- */
/* Lee todos los datos de [desde, hasta) y los guarda. Cada tipo por separado: si uno falla, los demás se guardan
   igual y esa columna no se toca. Devuelve los avisos. */
function leerYGuardar(token, desde, hasta, sinDetalle, rapida) {
  const avisos = [], datos = {}, ahora = new Date().toISOString();
  const tipos = { // cada lectura devuelve {columna: {día: valor}}
    pasos: () => ({ steps: porDia('steps', 'countSum', desde, hasta) }),
    kcal: () => ({ kcal: porDia('total-calories', 'kcalSum', desde, hasta) }),
    distancia: () => ({ dist_m: distancia(desde, hasta) }),
    sueño: () => sueno(desde, hasta),
    pulso: () => ({ rhr: pulso(desde, hasta) }),
    'pulso del día': () => pulsoDia(desde, hasta),
  };
  precargar(['steps', 'total-calories', 'distance', 'heart-rate'].map(t => pedirDias(t, desde, hasta)).concat([
    pedirLista('sleep', filtroSueno(desde, hasta)), pedirLista('daily-resting-heart-rate', filtroPulso(desde, hasta)), pedirLista('exercise', filtroEntrenos(desde, hasta))]));
  for (const t in tipos) { try { Object.assign(datos, tipos[t]()); } catch (e) { avisos.push(t + ': ' + e.message); } }
  try { const E = entrenos(desde, hasta, !sinDetalle, sinDetalle ? {} : pulsosGuardados(token, desde), rapida); if (E.length) guardar(token, 'health_exercise', E.map(x => Object.assign(x, { updated_at: ahora })), 'user_id,id'); }
  catch (e) { avisos.push('entrenos: ' + e.message); }
  const cols = Object.keys(datos);
  const dias = [...new Set(cols.flatMap(c => Object.keys(datos[c])))].filter(d => d >= desde && d < hasta).sort();
  if (dias.length && cols.length) guardar(token, 'health_daily', dias.map(d => {
    const f = { day: d, updated_at: ahora }; cols.forEach(c => { f[c] = datos[c][d] != null ? datos[c][d] : null; }); return f; }), 'user_id,day');
  return avisos;
}
/* rapida === true: la pide el panel (doGet). Lee solo ayer y hoy si hace poco que terminó bien una completa; si no, la hace
   completa. La de cada hora es siempre completa (Google le pasa un objeto, no true). */
function sincronizar(rapida) {
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return 'ocupado';
  let token = null;
  try {
    const hoy = dia(new Date()); token = entrar();
    const corta = rapida === true && Date.now() - Number(P().getProperty('COMPLETA') || 0) < HORAS_COMPLETA * 3600000;
    const avisos = leerYGuardar(token, sumar(hoy, -((corta ? DIAS_RAPIDA : DIAS) - 1)), sumar(hoy, 1), false, corta), estado0 = {};
    if (!corta && !avisos.length) P().setProperty('COMPLETA', String(Date.now()));
    let url = ''; try { url = urlApp() || ''; } catch (e) {}
    if (/\/dev$/.test(url)) url = '';
    try { const b = bateria(); if (b) Object.assign(estado0, b); } catch (e) { avisos.push('batería: ' + e.message); }
    const estado = Object.assign(estado0, { last_sync: new Date().toISOString(), last_error: avisos.length ? avisos.join(' · ').slice(0, 500) : null });
    if (url) estado.sync_url = url;
    guardar(token, 'health_status', [estado], 'user_id');
    if (avisos.length) console.warn(avisos.join('\n'));
    return avisos.length ? 'con avisos' : 'ok';
  } catch (e) {
    // Si falla todo (permiso de Google caducado, Google caído…), el panel lo ve igualmente en Salud y el vigilante avisa.
    // Si ni siquiera se pudo entrar en el panel, no se puede apuntar: el vigilante lo detecta porque no llegan datos nuevos.
    try { if (token) guardar(token, 'health_status', [{ last_error: ('Error: ' + e.message).slice(0, 500) }], 'user_id'); }
    catch (e2) { console.warn('no se pudo apuntar el error en el panel: ' + e2.message); }
    throw e;
  } finally { lock.releaseLock(); }
}
/** Ejecutar UNA vez desde el editor: trae el histórico de Google Health (por defecto el último año) en tramos de 14 días. */
function historico(dias) {
  dias = dias || 365;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return console.log('Hay otra sincronización en marcha; prueba en un minuto.');
  try {
    const hoy = dia(new Date()), token = entrar(), avisos = [];
    for (let fin = sumar(hoy, -(DIAS - 1)), n = 0; n < dias; n += 14) {
      const ini = sumar(fin, -14);
      leerYGuardar(token, ini, fin, true).forEach(a => avisos.push(ini + ' · ' + a));
      console.log('Hecho hasta el ' + ini);
      fin = ini;
    }
    console.log(avisos.length ? 'Terminado con avisos:\n' + avisos.join('\n') : 'Histórico terminado sin errores.');
  } finally { lock.releaseLock(); }
}

/* El botón «Sincronizar ahora» del panel abre esta dirección; Google vuelve aquí también al dar el permiso (?code=…). */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.code || p.error) return recibirPermiso(p);
  let res; try { res = { ok: true, estado: sincronizar(true) }; } catch (e) { res = { ok: false, error: String(e.message || e) }; }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/** Ejecutar UNA vez (después de implementar la app web): pide los permisos, sincroniza y deja la sincronización cada hora. */
function instalar() {
  ['EMAIL', 'PASSWORD', 'CLIENT_ID', 'CLIENT_SECRET', 'REFRESH'].forEach(prop);
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'sincronizar').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sincronizar').timeBased().everyHours(1).create();
  console.log('Primera sincronización: ' + sincronizar());
}
