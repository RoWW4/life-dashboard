'use strict';
/* Sección «Salud»: seguimiento por fechas de inicio y previsión del siguiente.
   Datos en S.salud = {ini:['AAAA-MM-DD',…], len:días habituales}; solo en Supabase (privado). Avisos por Telegram en scripts/task-reminders.mjs. */
/* La previsión (salPrevision, SAL_LEN, SAL_DUR) está en js/salud-calculo.js, compartida con el robot de avisos. */
function salStats() {
  const s = S.salud || { ini: [], len: SAL_LEN },
    p = salPrevision(s.ini, s.len);
  const fin = s.fin || {},
    d = salDuracion(fin, s.dur),
    day = p.last ? dd(TD(), p.last) + 1 : 0,
    f = fin[p.last] || '',
    finP = p.last ? f || addD(p.last, d.dur - 1) : '',
    // «Ahora»: del inicio al último día (el ajustado o, si no, el de la media).
    now = !!p.last && TD() <= finP;
  return {
    ...p,
    ...d,
    fin,
    day,
    f,
    now,
    finP,
    len: s.len || SAL_LEN,
    durHab: s.dur || SAL_DUR
  };
}
/* Recordatorio de cuántos días duró: la última vez sin final apuntado, desde el último día previsto (el 6.º si duró 6)
   y hasta 14 días después del inicio (salvo «Ahora no»). Propone lo que duró la última vez apuntada
   (si no hay ninguna, la duración de Ajustes). */
function salFinPend() {
  const st = salStats(),
    s = S.salud || {};
  if (!st.last || st.f || s.finNo === st.last) return null;
  const K = Object.keys(st.fin).sort(),
    k = K[K.length - 1],
    ref = k ? dd(st.fin[k], k) + 1 : st.durHab,
    n = dd(TD(), st.last);
  return n >= ref - 1 && n <= 14 ? { ini: st.last, ref } : null;
}
function salFinHTML() {
  const p = salFinPend();
  if (!p) return '';
  return `<div class="sfin"><div><b>¿Ya terminó?</b><span class="mu">Empezó el ${fdc(p.ini)}. Apunta cuántos días duró: así la previsión se ajusta sola.</span></div><div class="sfinr"><div class="stp"><button class="ib" data-a="safd" data-i="-1" aria-label="Un día menos">${I('minus')}</button><b id="safn">${p.ref}</b><span class="mu">días</span><button class="ib" data-a="safd" data-i="1" aria-label="Un día más">${I('plus')}</button></div><button class="btn" data-a="saf" data-i="${p.ini}">${I('check', 'sm')} Guardar</button><button class="link txl mu" data-a="safno" data-i="${p.ini}">Ahora no</button></div></div>`;
}
/* Inicio al que pertenece un día (hasta 11 días después de un inicio), para ajustar en el calendario dónde termina. */
function salIni(d) {
  const L = ((S.salud || {}).ini || []).filter(i => i < d && dd(d, i) <= 11).sort();
  return L[L.length - 1] || '';
}
/* Días a marcar en el calendario: los apuntados y los 3 siguientes previstos, cada uno con su duración. */
function salDays() {
  const st = salStats(),
    M = new Map();
  if (!st.last) return M;
  const mark = (d, prev) => {
    const n = st.fin[d] ? dd(st.fin[d], d) + 1 : st.dur;
    for (let i = 0; i < n; i++) {
      const k = addD(d, i);
      if (!M.has(k) || !prev) M.set(k, prev);
    }
  };
  st.L.forEach(d => mark(d, false));
  for (let i = 1; i <= 3; i++) mark(addD(st.last, st.avg * i), true);
  return M;
}
/* Anillo: la parte llena es lo que ya ha pasado del ciclo; en el centro, lo que falta para el siguiente.
   Con retraso, el anillo rosa queda lleno y encima crece un tramo frambuesa (un trozo por día de retraso). */
function salRing(st, n) {
  const R = 54,
    C = 2 * Math.PI * R,
    late = n < 0,
    p = late ? 1 : Math.min(1, (st.day - 1) / st.avg);
  const col = 'var(--rose)';
  return `<div class="sring"><svg viewBox="0 0 128 128" role="img" aria-label="Días que faltan para el próximo inicio"><g transform="rotate(-90 64 64)"><circle r="${R}" cx="64" cy="64" fill="none" stroke="var(--roses)" stroke-width="12"/><circle r="${R}" cx="64" cy="64" fill="none" stroke="${col}" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}"/>${late ? `<circle r="${R}" cx="64" cy="64" fill="none" stroke="var(--rose2)" stroke-width="12" stroke-linecap="round" stroke-dasharray="${(C * Math.min(1, -n / st.avg)).toFixed(1)} ${C.toFixed(1)}"/>` : ''}</g></svg>
    <div class="c">${late ? `<b class="late">+${-n}</b><span>${-n === 1 ? 'Día' : 'Días'} de<br>retraso</span>` : n === 0 ? `<b class="hoy">Hoy</b><span>Próximo<br>previsto</span>` : `<b>${n}</b><span>${n === 1 ? 'Día' : 'Días'} para<br>el próximo</span>`}</div></div>`;
}
/* ---------- Actividad (Google Health) ----------
   Un Google Apps Script de la cuenta de Google (scripts/google-health.gs) deja cada hora en Supabase los pasos, kcal,
   sueño y pulso en reposo de los últimos días (tabla health_daily), los entrenos (health_exercise) y su estado y dirección de «sincronizar ahora» (health_status).
   Aquí solo se leen; no se guardan en S. */
let HL = null,
  HLS = null,
  HLE = null, // entrenos del último año (health_exercise), del más reciente al más antiguo
  HLP = null, // pasos de cada día del último año ({día: pasos}), para saber qué días cuentan como entrenados
  hlT = 0;
const HL_OLD = 5 * 60 * 1000; // al abrir Salud se pide sincronizar si lo último tiene más de 5 min
/* Trae los datos. Con «nuevo» (después de sincronizar) solo los últimos 10 días, que es lo único que puede haber cambiado,
   y se juntan con los que ya había. Se guarda una copia en este dispositivo (HL_K) para enseñarla al momento la próxima vez. */
const HL_K = 'ldb-hl',
  HL_EX = 'id,day,start_at,end_at,type,name,dur_min,kcal,dist_m,avg_hr,steps,det';
let hlRaw = null; // entrenos tal como vienen de la nube, sin los que añade el panel
async function hlLoad(nuevo) {
  if (!sb || !user) return;
  nuevo = nuevo === true && !!(HL && HL.length && hlRaw && HLP);
  const d10 = addD(TD(), -10),
    d400 = addD(TD(), -400);
  const [a, b, c, p] = await Promise.all([
    sb
      .from('health_daily')
      .select(HL_COLS)
      .gte('day', nuevo ? d10 : addD(TD(), -13))
      .order('day'),
    sb.from('health_status').select('last_sync,last_error,sync_url').eq('user_id', user.id).maybeSingle(),
    sb
      .from('health_exercise')
      .select(HL_EX)
      .gte('day', nuevo ? d10 : d400)
      .order('start_at', { ascending: false }),
    nuevo ? { data: null } : sb.from('health_daily').select('day,steps').gte('day', d400),
    // Actividades grabadas con el móvil (vistas/actividad.js): se unen con el entreno del reloj de la misma hora.
    nuevo ? null : rutLoad().catch(() => {})
  ]);
  const pasos = L => Object.fromEntries((L || []).filter(x => x.steps != null).map(x => [x.day, x.steps]));
  if (nuevo) {
    if (!a.error) {
      HL = [...HL.filter(x => x.day < d10), ...(a.data || [])];
      HLP = { ...HLP, ...pasos(a.data) };
    }
    if (!c.error) hlRaw = [...(c.data || []), ...hlRaw.filter(x => x.day < d10)];
  } else {
    if (!p.error) HLP = pasos(p.data);
    if (!a.error) {
      HL = a.data || [];
      hlDesde = null;
      if (hlWk < 0) await hlMas(hlDesdeWk());
    } else HL = HL || [];
    if (!c.error) hlRaw = c.data || [];
  }
  HLE = (hlRaw || []).map(x => ({ ...x }));
  rutUnir();
  if (!b.error) HLS = b.data || null;
  hlT = Date.now();
  try {
    const d13 = addD(TD(), -13);
    localStorage.setItem(HL_K, JSON.stringify({ u: user.id, HL: HL.filter(x => x.day >= d13), HLS, HLP, E: hlRaw, R: RUT }));
  } catch (e) {} // sin sitio: la próxima vez se espera a la nube, como antes
}
// Lo último que se vio en este dispositivo, para no empezar en «Cargando…». Lo de la nube lo sustituye enseguida.
function hlCopia() {
  if (HL !== null) return;
  try {
    const c = JSON.parse(localStorage.getItem(HL_K));
    if (!c || c.u !== user.id || !Array.isArray(c.HL) || !c.HL.length) return;
    HL = c.HL;
    HLS = c.HLS;
    HLP = c.HLP;
    hlRaw = c.E || [];
    HLE = hlRaw.map(x => ({ ...x }));
    if (RUT === null) RUT = c.R || null;
    rutUnir();
    hlPaint();
  } catch (e) {}
}
const hlPaint = () => {
  const e = document.getElementById('hlbox');
  if (e) e.innerHTML = hlHTML();
  const n = document.getElementById('hlnotab');
  if (n) n.innerHTML = hlNotaTop();
  const b = document.querySelector('.hlsb');
  if (b) b.outerHTML = hlSyncBtn();
};
/* Flechita de «Sincronizar ahora», arriba a la derecha del panel (como la de actualizar banco en Finanzas). */
const hlSyncBtn = () => {
  const st = HLS ? (hlSync.on ? 'Sincronizando…' : 'Actualizado ' + ago(HLS.last_sync)) : 'Aún no se ha sincronizado nunca';
  return `<button class="ib hlsb${hlSync.on ? ' spin' : ''}" data-a="hls" aria-label="Sincronizar ahora" title="Sincronizar ahora · ${st}" ${hlSync.on ? 'disabled' : ''}>${I('refresh-cw')}</button>`;
};
/* Al abrir Salud: trae los datos (como mucho una vez por minuto) y, si la última sincronización tiene más de 5 min (HL_OLD), pide otra. */
function hlOpen() {
  if (!sb || !user || Date.now() - hlT < 60000) return;
  hlT = Date.now();
  hlCopia();
  hlLoad()
    .then(() => {
      hlPaint();
      if (HLS && HLS.sync_url && (!HLS.last_sync || Date.now() - new Date(HLS.last_sync) > HL_OLD)) hlSync(false);
    })
    .catch(e => logErr('salud', e));
}
/* Avisa al script de Google para que sincronice ya y espera (hasta 3 min) a que cambie la hora de la última sincronización.
   Mientras espera solo mira health_status (es ligero); los datos se traen una vez al final. */
async function hlSync(manual) {
  if (hlSync.on) return;
  if (!HLS || !HLS.sync_url) {
    if (manual) toast('Falta instalar el programa de Google Health');
    return;
  }
  hlSync.on = 1;
  hlPaint();
  const antes = HLS.last_sync,
    errAntes = HLS.last_error;
  try {
    // La llamada va sin CORS (no se puede leer la respuesta): el resultado se sabe por health_status (hora o error nuevos).
    // Se mira cada 2 s y también en cuanto responde (el script contesta al terminar).
    let red = '';
    const fin = fetch(HLS.sync_url, { mode: 'no-cors' }).catch(e => {
        red = e.message || 'sin conexión';
        logErr('salud', e);
      }),
      t0 = Date.now(),
      pausa = () => new Promise(r => setTimeout(r, 2000));
    let espera = Promise.race([fin, pausa()]),
      dicho = false;
    fin.then(() => (dicho = true));
    while (Date.now() - t0 < 180e3) {
      await espera;
      if (red) break;
      const { data, error } = await sb.from('health_status').select('last_sync,last_error,sync_url').eq('user_id', user.id).maybeSingle();
      if (!error && data && (data.last_sync !== antes || data.last_error !== errAntes)) break;
      espera = dicho ? pausa() : Promise.race([fin, pausa()]);
    }
    await hlLoad(true);
    if (manual)
      toast(
        red
          ? 'No se pudo llamar a Google Health: ' + red
          : HLS && HLS.last_sync !== antes
            ? HLS.last_error
              ? 'Sincronizado con avisos: ' + String(HLS.last_error).slice(0, 90)
              : 'Datos de salud al día'
            : HLS && HLS.last_error && HLS.last_error !== errAntes
              ? String(HLS.last_error).slice(0, 120)
              : 'Google Health no ha respondido; prueba más tarde'
      );
  } finally {
    hlSync.on = 0;
    hlPaint();
  }
}
const hlH = m => (m == null ? '—' : Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0'));
const hlN = n => (n == null ? '—' : Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' }));
const hlD = m => (m == null ? '—' : `${Math.floor(m / 60)}<small>h</small> ${String(m % 60).padStart(2, '0')}<small>min</small>`);
const hlHM = t => (t ? new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '');
/* Objetivos para las barras de progreso: los pone Rocío (se guardan en S.salud); si no, 10.000 pasos y 8 h. */
const hlMeta = () => ({ pasos: (S.salud || {}).pasos || 10000, sueno: (S.salud || {}).sueno || 8 * 60 });
const hlHm = m => (m % 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}` : `${m / 60} h`);
/* Colores: cada dato y cada fase del sueño tiene el suyo (se usan como --c en las piezas). */
const HLC = { pasos: '#34d399', kcal: '#fb923c', sueno: '#a78bfa', pulso: '#f472b6' };
const HLF = [
  ['awake_min', 'Despierta', '#fbbf24'],
  ['rem_min', 'REM', '#38bdf8'],
  ['light_min', 'Ligero', '#818cf8'],
  ['deep_min', 'Profundo', '#4f46e5']
];
/* Tarjeta de un dato: icono de color, valor grande y, si hay objetivo, barra de progreso. */
const hlKm = m => (m / 1000).toFixed(m < 10000 ? 2 : 1).replace('.', ',') + ' km';
function hlKpi(c, ic, k, v, sub, pct, m) {
  return (
    `<div class="hlk${m ? ' hlkx' : ''}" style="--c:${c}"${m ? ` data-a="hlxo" data-i="${m}" role="button" tabindex="0" aria-label="${k}: ver el histórico"` : ''}><div class="hlkt"><span class="hico">${I(ic)}</span><span class="k">${k}</span>${m ? `<span class="hlkg">${I('chevron-right', 'sm')}</span>` : ''}</div><b>${v}</b>` +
    (pct != null
      ? `<div class="hlp" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, Math.max(2, pct)).toFixed(0)}%"></i></div>`
      : '') +
    (sub ? `<small>${sub}</small>` : '') +
    `</div>`
  );
}
/* Línea de tiempo de la noche (como en Google Health): una fila por fase con sus tramos colocados a su hora, y abajo
   la hora de inicio, la de en medio y la de fin. r.stages = {s: inicio, f: [[minuto desde el inicio, minutos, a|r|l|d]]}. */
const HLL = { a: 0, r: 1, l: 2, d: 3 }; // letra de la fase → posición en HLF
let hlTr = null; // tramo tocado en la línea de tiempo (minuto de inicio): debajo se ve su hora exacta
function hlLinea(st, r) {
  const f = st && Array.isArray(st.f) ? st.f.filter(x => Array.isArray(x) && HLL[x[2]] != null) : [];
  if (!f.length || !st.s) return '';
  const t0 = new Date(st.s).getTime(),
    tot = Math.max(...f.map(([o, d]) => o + d)),
    pc = m => ((m / tot) * 100).toFixed(2) + '%',
    hm = m => hlHM(t0 + m * 60000),
    // Burbuja sobre el tramo tocado con su hora exacta (pegada al borde si el tramo está en un extremo).
    burbuja = (o, d, n) => {
      const c = ((o + d / 2) / tot) * 100,
        pos = c < 22 ? `left:${pc(o)}` : c > 78 ? `right:${pc(tot - o - d)}` : `left:${c.toFixed(2)}%;transform:translateX(-50%)`;
      return `<span class="hllb" style="${pos}"><b>${n}</b> ${hm(o)} – ${hm(o + d)} <small>· ${d < 60 ? d + ' min' : hlH(d)}</small></span>`;
    };
  return (
    `<div class="hlln" role="img" aria-label="Fases de la noche según la hora">` +
    HLF.map(([k, n, c], i) => {
      const T = f.filter(x => HLL[x[2]] === i),
        sel = T.find(([o]) => o === hlTr);
      return `<div class="hllr" style="--c:${c}"><span>${n}</span><div>${T.map(([o, d]) => `<i class="${hlTr === o ? 'on' : ''}" style="left:${pc(o)};width:${pc(d)}" data-a="hlt" data-i="${o}" role="button" tabindex="0" aria-label="${n}: de ${hm(o)} a ${hm(o + d)}"></i>`).join('')}${sel ? burbuja(sel[0], sel[1], n) : ''}</div><b class="hllt">${r && r[k] != null ? hlD(r[k]) : ''}</b></div>`;
    }).join('') +
    `<div class="hllx"><span></span><div><small>${hm(0)}</small><small>${hm(tot / 2)}</small><small>${hm(tot)}</small></div><span></span></div></div>`
  );
}
/* Última noche: hora de dormirse → despertar, línea de tiempo de las fases (o, si no la hay, barra con el reparto) y una ficha por fase. */
function hlNoche(r, tit = 'Última noche') {
  if (!r) return '';
  const F = HLF.filter(([k]) => r[k] != null),
    tot = F.reduce((a, [k]) => a + r[k], 0);
  const hrs =
    r.bed_at && r.wake_at
      ? `<span class="hlhr">${I('moon', 'sm')}${hlHM(r.bed_at)}<i>→</i>${I('sunrise', 'sm')}${hlHM(r.wake_at)}</span>`
      : '';
  if (!tot && !hrs) return '';
  // Con línea de tiempo, cada fila lleva al final el total de esa fase (una sola gráfica); sin ella, la barra y la lista.
  const lin = tot ? hlLinea(r.stages, r) : '';
  return (
    `<div class="hln" style="--c:${HLC.sueno}"><div class="hlnh"><span class="hico">${I('bed')}</span><b>${tit}</b>${hrs}</div>` +
    (tot
      ? (lin ||
          `<div class="hlst" role="img" aria-label="Fases del sueño">${F.map(([k, n, c]) => (r[k] ? `<i style="flex:${r[k]};--c:${c}" title="${n}: ${hlH(r[k])}"></i>` : '')).join('')}</div>`) +
        (lin
          ? ''
          : `
      <div class="hlleg">${F.map(([k, n, c]) => `<div style="--c:${c};--w:${Math.round((r[k] / tot) * 100)}%" title="${Math.round((r[k] / tot) * 100)} % de la noche"><span><i></i>${n}</span><b>${hlD(r[k])}</b><small>${Math.round((r[k] / tot) * 100)} %</small></div>`).join('')}</div>`)
      : '') +
    `</div>`
  );
}
/* Pasos equivalentes de un entreno que no es caminar (caminar ya está en los pasos del día):
   bici ≈ 600 por km o 130 por minuto (lo que dé más), el resto ≈ 100 por minuto. Se restan los pasos que el reloj
   ya contó durante el entreno, para no contarlos dos veces. Ej.: 1 h de bici y 13 km ≈ 7.800 pasos. */
function hlEquiv(e) {
  const t = fitTipo(e).n;
  if (t === 'Caminar') return 0;
  const min = e.dur_min || 0,
    km = (e.dist_m || 0) / 1000,
    eq = t === 'Ciclismo' ? Math.max(km * 600, min * 130) : min * 100;
  return Math.max(0, Math.round(eq - (e.steps || 0)));
}
/* Actividad de un día: pasos, entrenos (sin caminar), sus km y pasos equivalentes. null si no hay ningún dato. */
function hlAct(by, d) {
  const st = (by[d] || {}).steps,
    E = (HLE || []).filter(e => e.day === d && fitTipo(e).n !== 'Caminar');
  if (st == null && !E.length) return null;
  const extra = E.reduce((a, e) => a + hlEquiv(e), 0),
    km = E.reduce((a, e) => a + (e.dist_m || 0), 0),
    min = E.reduce((a, e) => a + (e.dur_min || 0), 0),
    bici = E.length && E.every(e => fitTipo(e).n === 'Ciclismo');
  return { st: st || 0, extra, tot: (st || 0) + extra, km, min, n: E.length, bici };
}
/* Nota del día (como la «preparación» de Oura): de 0 a 100 con tres datos, cada uno de 0 a 1:
   sueño de anoche frente a la meta (50 %), pulso en reposo frente a la media de los 30 días anteriores (30 %; cada
   ppm por encima resta un 10 %) y actividad de ayer frente a la meta de pasos (20 %). Si falta alguno, cuentan los demás.
   Actividad = pasos + entrenos que no son caminar pasados a «pasos equivalentes» (hlEquiv).
   Debajo, una frase y lo que más ha bajado la nota. */
function hlNota(by, td, M) {
  const ayer = addD(td, -1),
    sd = by[td] && by[td].sleep_min != null ? td : ayer,
    sl = (by[sd] || {}).sleep_min;
  const rr = [...HL].reverse().find(r => r.rhr != null && r.day >= addD(td, -2)),
    base = HL.filter(r => r.rhr != null && rr && r.day < rr.day && r.day >= addD(rr.day, -30)).map(r => r.rhr),
    med = base.length >= 5 ? base.reduce((a, n) => a + n, 0) / base.length : null,
    ac = hlAct(by, ayer);
  const P = [
    sl != null && {
      k: 'Sueño',
      d: hlHm(sl),
      c: HLC.sueno,
      w: 0.5,
      v: Math.min(1, sl / M.sueno),
      why: sl >= M.sueno ? `Dormiste ${hlHm(sl)}, tu meta` : `Dormiste ${hlHm(M.sueno - sl)} menos de tu meta`
    },
    rr &&
      med != null && {
        k: 'Pulso',
        d: `${rr.rhr} ppm`,
        c: HLC.pulso,
        w: 0.3,
        v: Math.max(0, Math.min(1, 1 - (rr.rhr - med) / 10)),
        why:
          rr.rhr - med >= 1
            ? `Pulso en reposo ${Math.round(rr.rhr - med)} ppm por encima de tu media`
            : 'Pulso en reposo en tu media o por debajo'
      },
    ac && {
      k: 'Actividad ayer',
      d: ac.n ? `${hlN(ac.st)} pasos<br>+ ${ac.km ? hlKm(ac.km) : fitMin(ac.min)}` : `${hlN(ac.st)} pasos`,
      c: HLC.pasos,
      w: 0.2,
      v: Math.min(1, ac.tot / M.pasos),
      why: ac.n
        ? `Ayer ${hlN(ac.st)} pasos y ${ac.km ? hlKm(ac.km) : fitMin(ac.min)} ${ac.bici ? 'en bici' : 'de entreno'} (≈ ${hlN(ac.tot)} pasos)`
        : `Ayer ${hlN(ac.st)} pasos`
    }
  ].filter(Boolean);
  if (!P.length) return null;
  const W = P.reduce((a, p) => a + p.w, 0),
    n = Math.round((P.reduce((a, p) => a + p.w * p.v, 0) / W) * 100),
    peor = P.reduce((a, p) => (p.w * (1 - p.v) > a.w * (1 - a.v) ? p : a));
  const [txt, c] =
    n >= 85
      ? ['Vas descansada: buen día para darle caña', '#34d399']
      : n >= 70
        ? ['Buen día, a tu ritmo normal', '#2dd4bf']
        : n >= 50
          ? ['Hoy mejor ir con calma', '#fbbf24']
          : ['Hoy toca descansar', '#f87171'];
  return { n, txt, c, P, why: peor.v < 0.95 ? peor.why : 'Todo en orden: sueño, pulso y actividad' };
}
/* Nota de hoy arriba de las pestañas Actividad y Sueño (junta las dos: sueño, pulso y actividad). */
function hlNotaTop() {
  if (!sb || !user || !HL || !HL.length) return '';
  return hlNotaHTML(hlNota(Object.fromEntries(HL.map(r => [r.day, r])), TD(), hlMeta()));
}
// Cada barrita de la nota lleva a su sitio: el sueño a su pestaña, el pulso a su histórico y la actividad a la suya.
const HLN_IR = { Sueño: ['sls', 'sue'], Pulso: ['hlxo', 'rhr'], 'Actividad ayer': ['sls', 'act'] };
function hlNotaHTML(o) {
  if (!o) return '';
  const R = 26,
    L = 2 * Math.PI * R;
  return `<div class="hlnota" style="--c:${o.c}"><div class="hlnr" role="img" aria-label="Nota de hoy: ${o.n} de 100"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="${R}" class="bg"/><circle cx="32" cy="32" r="${R}" class="fg" stroke-dasharray="${((o.n / 100) * L).toFixed(1)} ${L.toFixed(1)}"/></svg><b>${o.n}</b></div><div class="hlnt"><span class="k">Nota de hoy</span><b>${o.txt}</b><span class="mu">${o.why}</span></div><div class="hlnp">${o.P.map(p => `<span style="--c:${p.c}" title="${p.k}: ${Math.round(p.v * 100)} de 100" data-a="${HLN_IR[p.k][0]}" data-i="${HLN_IR[p.k][1]}" role="button" tabindex="0"><i><em style="width:${Math.max(4, p.v * 100).toFixed(0)}%"></em></i>${p.k} <b>${p.d}</b></span>`).join('')}</div></div>`;
}
/* ---------- Día a día ----------
   Arriba, la semana de lunes a domingo (esta o, con las flechas, las anteriores): en Sueño, cada día su anillo y sus
   horas; en Actividad, el círculo del entreno y los pasos (hlTira). Al tocar un día, las tarjetas y la noche de debajo pasan
   a ser de ese día. Debajo de las tarjetas, esa semana frente a la anterior. */
let hlSel = null, // día elegido (null = hoy)
  hlWk = 0, // semana que se ve, de lunes a domingo: 0 = esta, -1 = la anterior… (la misma para el día a día y los entrenos)
  hlDesde = null; // desde qué día hay datos traídos en HL (para pedir más al ir hacia atrás)
const HL_COLS = 'day,steps,kcal,dist_m,sleep_min,rhr,awake_min,light_min,deep_min,rem_min,bed_at,wake_at,stages';
const HL_TOPE = 400; // días hacia atrás que se pueden ver
/* Tira de la semana en Actividad: por día un círculo con el icono del entreno (si no fue caminar) o huellas verdes si
   solo se llegó al objetivo de pasos; debajo, los pasos y una barrita de lo hecho del objetivo. */
function hlTira(dias, by, sel, td, M) {
  const wd = new Intl.DateTimeFormat('es-ES', { weekday: 'narrow' });
  return dias
    .map(d => {
      const x = by[d] || {},
        fut = d > td,
        EN = (HLE || []).filter(e => e.day === d && fitTipo(e).n !== 'Caminar'),
        t = EN.length ? fitTipo(EN[0]) : null,
        ok = !fut && (t || fitPasosOK(d)),
        lab = `${hlN(x.steps)} pasos${t ? ', con entreno: ' + EN.map(e => fitTipo(e).n.toLowerCase()).join(', ') : ok ? ', objetivo de pasos' : ''}`,
        f = fut ? 0 : Math.min(100, ((x.steps || 0) / M.pasos) * 100);
      return `<button class="hlday${d === sel ? ' on' : ''}${fut ? ' fut' : ''}" ${fut ? 'disabled' : `data-a="hlb" data-i="${d}"`} aria-label="${hlLargo(d)}${fut ? '' : ': ' + lab}" aria-pressed="${d === sel}"><em>${d === td ? 'Hoy' : wd.format(new Date(d + 'T12:00')).toUpperCase()}</em><strong>${+d.slice(8)}</strong><span class="hlvb${ok ? ' ok' : ''}" style="--c:${t ? t.c : HLC.pasos}">${ok ? I(t ? t.ic : 'footprints') : ''}${EN.length > 1 ? `<small>${EN.length}</small>` : ''}</span><span class="hldp">${fut ? '&nbsp;' : hlK(x.steps)}</span><i class="hlvbar"><b style="width:${f.toFixed(0)}%"></b></i></button>`;
    })
    .join('');
}
const hlLunWk = () => addD(fitLun(TD()), 7 * hlWk); // lunes de la semana que se ve
const hlDesdeWk = () => addD(hlLunWk(), -7); // desde qué día hacen falta datos (esa semana y la anterior, para comparar)
/* Nombre de la semana del lunes «lun»: «Esta semana», «Semana pasada» o «7–13 dic». */
function fitRango(lun) {
  const td = TD(),
    dom = addD(lun, 6),
    a = new Date(lun + 'T12:00'),
    b = new Date(dom + 'T12:00'),
    m = x => fitMes.format(x).replace('.', '');
  return lun === fitLun(td)
    ? 'Esta semana'
    : lun === addD(fitLun(td), -7)
      ? 'Semana pasada'
      : a.getMonth() === b.getMonth()
        ? `${a.getDate()}–${b.getDate()} ${m(b)}`
        : `${a.getDate()} ${m(a)} – ${b.getDate()} ${m(b)}`;
}
const hlCorto = d =>
  new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
    .format(new Date(d + 'T12:00'))
    .replace(/[.,]/g, '');
const hlLargo = d =>
  cap(
    new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'short' })
      .format(new Date(d + 'T12:00'))
      .replace(/[.,]/g, '')
  );
/* Trae de health_daily los días desde «desde» que aún no estén en HL. */
async function hlMas(desde) {
  if (!sb || !user || !HL || (hlDesde && desde >= hlDesde)) return;
  const hasta = hlDesde || addD(TD(), -13);
  const r = await sb.from('health_daily').select(HL_COLS).gte('day', desde).lt('day', hasta).order('day');
  if (r.error) return;
  const ya = new Set(HL.map(x => x.day));
  HL = [...(r.data || []).filter(x => !ya.has(x.day)), ...HL].sort((a, b) => a.day.localeCompare(b.day));
  hlDesde = desde;
}
/* Anillo de un día: pasos (Actividad) o sueño (Sueño) frente a su meta; ✓ si llegó (o si «ok»: ese día hubo un entreno). */
function hlAnillo(v, meta, c, ok) {
  const R = 18,
    L = 2 * Math.PI * R,
    f = (v || 0) / meta;
  return `<svg viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="${R}" fill="none" stroke="${c}" stroke-opacity=".18" stroke-width="5"/>${f > 0 ? `<circle cx="22" cy="22" r="${R}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(Math.min(1, f) * L).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 22 22)"/>` : ''}${v >= meta || ok ? `<path d="M17 22.3l3.2 3.2 6.3-6.6" fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}</svg>`;
}
const hlK = n => (n == null ? '–' : n >= 1000 ? (n / 1000).toFixed(1).replace('.', ',') + 'k' : String(n));
/* Hora del día en minutos contando desde las 18:00 (para hacer medias de horas que cruzan la medianoche). */
const hlMin18 = t => {
  const d = new Date(t);
  return (d.getHours() * 60 + d.getMinutes() - 18 * 60 + 1440) % 1440;
};
const hlHora18 = m => {
  const x = Math.round(m + 18 * 60) % 1440;
  return String(Math.floor(x / 60)).padStart(2, '0') + ':' + String(x % 60).padStart(2, '0');
};
/* Resumen de la semana que acaba el domingo «fin» frente a la anterior, de Actividad o de Sueño. Los pasos y kcal de hoy
   no cuentan (el día no ha acabado); los días que aún no han llegado tampoco. */
function hlSemana(by, fin, M, tab) {
  const td = TD(),
    tramo = f => [...Array(7)].map((_, i) => addD(f, i - 6)),
    med = (D, k) => {
      const v = D.filter(d => !(k !== 'sleep_min' && d === td))
        .map(d => (by[d] || {})[k])
        .filter(x => x != null);
      return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null;
    },
    A = tramo(fin),
    B = tramo(addD(fin, -7));
  const dif = (a, b, f) => {
    if (a == null || b == null) return '';
    const x = Math.round(a - b);
    return x ? ` <span class="${x > 0 ? 'hlup' : 'hldn'}">${x > 0 ? '▲' : '▼'} ${f(Math.abs(x))}</span>` : ' <span class="mu">=</span>';
  };
  const fila = (k, v) => `<div><span>${k}</span><span>${v}</span></div>`;
  let filas;
  if (tab === 'sue') {
    const sa = med(A, 'sleep_min'),
      sbm = med(B, 'sleep_min'),
      N = A.filter(d => (by[d] || {}).sleep_min != null),
      ok = N.filter(d => by[d].sleep_min >= M.sueno).length,
      hm = k => {
        const v = A.map(d => (by[d] || {})[k])
          .filter(Boolean)
          .map(hlMin18);
        return v.length ? hlHora18(v.reduce((a, x) => a + x, 0) / v.length) : '—';
      };
    filas =
      fila('Sueño por noche', (sa == null ? '—' : hlHm(Math.round(sa))) + dif(sa, sbm, m => (m >= 60 ? hlHm(m) : m + ' min'))) +
      fila('Noches con tu meta', N.length ? `${ok} de ${N.length}` : '—') +
      fila('Te duermes de media', hm('bed_at')) +
      fila('Te despiertas de media', hm('wake_at'));
  } else {
    const pa = med(A, 'steps'),
      pb = med(B, 'steps'),
      ka = med(A, 'kcal'),
      kb = med(B, 'kcal'),
      conPasos = A.filter(d => d !== td && (by[d] || {}).steps != null),
      ok = conPasos.filter(d => by[d].steps >= M.pasos).length,
      E = (HLE || []).filter(e => e.day >= A[0] && e.day <= fin && fitVale(e)),
      km = E.reduce((a, e) => a + (e.dist_m || 0), 0);
    filas =
      fila('Pasos al día', (pa == null ? '—' : hlN(pa)) + dif(pa, pb, hlN)) +
      fila('Días con objetivo de pasos', conPasos.length ? `${ok} de ${conPasos.length}` : '—') +
      fila('Calorías al día', (ka == null ? '—' : hlN(ka) + ' kcal') + dif(ka, kb, hlN)) +
      fila('Entrenos', E.length ? `${E.length}${km ? ' · ' + hlKm(km) : ''}` : 'Ninguno');
  }
  return `<div class="hlsem"><div class="hlsemh"><b>${hlWk ? 'Esa semana' : 'Esta semana'}</b><small>frente a la anterior</small></div>${filas}</div>`;
}
/* Contenido de la pestaña Actividad (tab «act») o Sueño (tab «sue»). */
function hlHTML(tab = salSec === 'sue' ? 'sue' : 'act') {
  if (!sb || !user) return empty('Inicia sesión para ver los datos de Google Health.');
  if (HL === null) return `<div class="mu">Cargando…</div>`;
  if (!HL.length)
    return (
      empty(
        HLS
          ? 'Google Health todavía no ha mandado datos.'
          : 'Cuando el programa de Google Health esté instalado, aquí saldrán tus pasos, kcal y sueño.'
      ) +
      (HLS && HLS.last_error ? `<div class="mu wa" style="margin-top:8px">${I('triangle-alert', 'sm')} ${esc(HLS.last_error)}</div>` : '')
    );
  const by = Object.fromEntries(HL.map(r => [r.day, r])),
    td = TD(),
    M = hlMeta(),
    lun = hlLunWk(),
    fin = addD(lun, 6),
    dias = [...Array(7)].map((_, i) => addD(lun, i)),
    sel = hlSel && dias.includes(hlSel) && hlSel <= td ? hlSel : fin < td ? fin : td,
    esHoy = sel === td,
    r = by[sel] || {},
    sue = tab === 'sue';
  // Sueño: hoy, el de anoche (si aún no ha llegado, el de la noche anterior); otro día, la noche que terminó ese día.
  const sleepDay = esHoy && r.sleep_min == null ? addD(td, -1) : sel,
    rs = by[sleepDay] || {},
    sl = rs.sleep_min;
  const rhrRow = esHoy ? [...HL].reverse().find(x => x.rhr != null) : r.rhr != null ? r : null;
  const wd = new Intl.DateTimeFormat('es-ES', { weekday: 'narrow' });
  const semana = sue
    ? dias
        .map(d => {
          const x = by[d] || {},
            fut = d > td;
          return `<button class="hlday${d === sel ? ' on' : ''}${fut ? ' fut' : ''}" ${fut ? 'disabled' : `data-a="hlb" data-i="${d}"`} aria-label="${hlLargo(d)}${fut ? '' : ': sueño ' + hlH(x.sleep_min)}" aria-pressed="${d === sel}"><em>${d === td ? 'Hoy' : wd.format(new Date(d + 'T12:00')).toUpperCase()}</em><strong>${+d.slice(8)}</strong>${hlAnillo(fut ? null : x.sleep_min, M.sueno, HLC.sueno)}<span class="hlds">${fut ? '&nbsp;' : x.sleep_min != null ? hlHm(x.sleep_min).replace(' ', '') : '–'}</span></button>`;
        })
        .join('')
    : hlTira(dias, by, sel, td, M);
  const tope = addD(td, -HL_TOPE),
    rango = fitRango(lun);
  const cab = `<div class="hldnav"><button class="btn ghost sm ico" data-a="hlwk" data-i="-1" ${dias[0] <= tope ? 'disabled' : ''} aria-label="Semana anterior">${I('chevron-left', 'sm')}</button><div><b>${esHoy ? 'Hoy, ' + hlLargo(td).toLowerCase() : hlLargo(sel)}</b><small>${rango}</small></div><button class="btn ghost sm ico" data-a="hlwk" data-i="1" ${hlWk >= 0 ? 'disabled' : ''} aria-label="Semana siguiente">${I('chevron-right', 'sm')}</button></div>`;
  const leyenda = `<div class="hldleg">${sue ? `<span style="--c:${HLC.sueno}"><i></i>Horas dormidas · Meta ${hlHm(M.sueno)}</span>` : `<span style="--c:${HLC.pasos}"><i></i>Pasos · Objetivo ${hlN(M.pasos)}</span>`}<button class="btn ghost sm hlxb" data-a="hlxo" data-i="${sue ? 'sleep_min' : 'steps'}">${I('calendar-days', 'sm')} Histórico</button></div>`;
  const noche = esHoy ? (sleepDay !== td ? 'Noche anterior' : 'Anoche') : 'Noche al ' + hlCorto(sel);
  const dias7 = `<div class="hldias">${cab}<div class="hlweek${sue ? '' : ' hlwb'}" role="group" aria-label="${sue ? 'Sueño' : 'Pasos'} de cada día">${semana}</div>${leyenda}</div>`;
  const err =
    HLS && HLS.last_error ? `<div class="mu wa" style="margin-top:8px">${I('triangle-alert', 'sm')} ${esc(HLS.last_error)}</div>` : '';
  if (sue) {
    const hor = rs.bed_at && rs.wake_at ? `<span class="hlhor">${hlHM(rs.bed_at)}<i class="hlto">→</i>${hlHM(rs.wake_at)}</span>` : '—';
    const cama = rs.bed_at && rs.wake_at ? Math.round((new Date(rs.wake_at) - new Date(rs.bed_at)) / 60000) : null;
    return (
      dias7 +
      `<div class="hlg">${hlKpi(HLC.sueno, 'moon', 'Sueño', hlD(sl), `<button class="hlmb" data-a="hlm" data-i="sueno" title="Cambiar el objetivo de sueño">${noche} · Meta ${hlHm(M.sueno)} ${I('pencil', 'sm')}</button>`, sl != null ? (sl / M.sueno) * 100 : null, 'sleep_min')}` +
      `${hlKpi('#38bdf8', 'bed', 'Horario', hor, cama ? `${hlHm(cama)} en la cama` : 'Al dormirte y al despertar', null, null)}</div>` +
      hlSemana(by, fin, M, 'sue') +
      hlNoche(rs, esHoy ? 'Última noche' : 'Noche al ' + hlCorto(sleepDay)) +
      err
    );
  }
  // Tarjeta «Entrenos»: los de la semana (lunes a domingo) del día elegido; un paseo solo si es largo, como en la meta semanal.
  const estaSem = hlWk === 0,
    E = (HLE || []).filter(e => e.day >= lun && e.day <= addD(lun, 6) && fitVale(e)),
    emin = E.reduce((a, e) => a + (e.dur_min || 0), 0),
    ekm = E.reduce((a, e) => a + (e.dist_m || 0), 0);
  return (
    dias7 +
    `<div class="hlg">${hlKpi(HLC.pasos, 'footprints', 'Pasos', hlN(r.steps) + (r.dist_m ? `<small class="km">${hlKm(r.dist_m)}</small>` : ''), `<button class="hlmb" data-a="hlm" data-i="pasos" title="Cambiar el objetivo de pasos">${r.steps != null ? Math.round((r.steps / M.pasos) * 100) + ' % de ' : 'Objetivo '}${hlN(M.pasos)} ${I('pencil', 'sm')}</button>`, r.steps != null ? (r.steps / M.pasos) * 100 : null, 'steps')}` +
    `${hlKpi(HLC.kcal, 'flame', 'Calorías', `${hlN(r.kcal)}<small>kcal</small>`, esHoy ? 'Quemadas hoy' : 'Quemadas ese día', null, 'kcal')}` +
    `${hlKpi(HLC.pulso, 'heart-pulse', 'Pulso', rhrRow ? `${rhrRow.rhr}<small>ppm</small>` : '—', 'En reposo' + (rhrRow && rhrRow.day !== sel ? ' · ' + fd(rhrRow.day) : ''), null, 'rhr')}` +
    `${hlKpi('#38bdf8', 'dumbbell', 'Entrenos', `${E.length}<small>${estaSem ? 'esta semana' : 'sem. ' + hlCorto(lun).replace(/^\S+ /, '')}</small>`, E.length ? [fitMin(emin), ekm ? hlKm(ekm) : ''].filter(Boolean).join(' · ') : estaSem ? 'Ninguno todavía' : 'Ninguno', null, null)}</div>` +
    hlSemana(by, fin, M, 'act') +
    fitHTML() +
    err
  );
}
/* ---------- Entrenos del reloj (health_exercise) ----------
   En la pestaña Actividad, debajo del resumen de los 7 días: la semana de lunes a domingo (un círculo por día, con el
   icono de la actividad si hubo entreno) y los últimos 5 entrenos con su hora, duración, km, kcal y pulso medio. */
const FIT_T = [
  [/hik|sender|trek|mountain/i, 'Senderismo', 'mountain', '#a3e635'],
  [/run|corr|jog/i, 'Correr', 'runner', '#fb923c'],
  [/walk|camin|pasear/i, 'Caminar', 'footprints', '#34d399'],
  [/bik|cycl|bici|spinning/i, 'Ciclismo', 'bike', '#38bdf8'],
  [/./, 'Entrenamiento', 'dumbbell', '#a78bfa']
];
function fitTipo(e) {
  const t = String(e.type || '') + ' ' + String(e.name || ''),
    [, n, ic, c] = FIT_T.find(([re]) => re.test(t));
  return { n, ic, c };
}
const fitMin = m => (m == null ? '' : m >= 60 ? hlHm(m) : m + ' min');
function fitDia(d) {
  const k = dd(TD(), d);
  return k === 0
    ? 'Hoy'
    : k === 1
      ? 'Ayer'
      : cap(
          new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })
            .format(new Date(d + 'T12:00'))
            .replace(/\./g, '')
        );
}
const fitLun = d => addD(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
/* Día entrenado: con algún entreno que no sea caminar (bici, gym, natación…) o, si solo se caminó, llegando al
   objetivo de pasos. Un paseo cuenta como entreno si dura al menos FOBJ_PASEO minutos y ese día se llegó a los pasos. */
const fitPasosOK = d => !!HLP && HLP[d] != null && HLP[d] >= hlMeta().pasos;
const fitVale = e => fitTipo(e).n !== 'Caminar' || ((e.dur_min || 0) >= FOBJ_PASEO && fitPasosOK(e.day));
const fitEnt = () => (HLE || []).filter(fitVale);
const fitDiaOK = d => (HLE || []).some(e => e.day === d && fitTipo(e).n !== 'Caminar') || fitPasosOK(d);
const fitDe = (d, todos) => (todos ? HLE || [] : fitEnt()).filter(e => e.day === d);
/* Círculo de un día: vacío, o con el icono (y color) del primer entreno del día y, si hubo más, cuántos. */
function fitDot(d) {
  const L = fitDe(d),
    t = L.length ? fitTipo(L[L.length - 1]) : null;
  return t
    ? `<span class="fitdot ok" style="--c:${t.c}">${I(t.ic)}${L.length > 1 ? `<small>${L.length}</small>` : ''}</span>`
    : fitPasosOK(d)
      ? `<span class="fitdot ok" style="--c:${HLC.pasos}">${I('footprints')}</span>`
      : '<span class="fitdot"></span>';
}
function fitFila(e) {
  // Con ruta del móvil, el tiempo en movimiento y la distancia son los de la ruta (como en su ficha).
  const t = fitTipo(e),
    dm = e._r ? e._r.dist_m : e.dist_m,
    dat = [
      hlHM(e.start_at),
      fitMin(e._r ? Math.round(e._r.mov_s / 60) : e.dur_min),
      dm ? (dm / 1000).toFixed(dm < 10000 ? 2 : 1).replace('.', ',') + ' km' : ''
    ].filter(Boolean);
  const der = [
    e.kcal ? `<b>${hlN(e.kcal)}</b><small>kcal</small>` : '',
    e.avg_hr ? `<span>${I('heart-pulse', 'sm')} ${e.avg_hr} ppm</span>` : ''
  ].join('');
  return `<li class="fitli" style="--c:${t.c}" data-a="fitver" data-i="${esc(e.id)}" role="button" tabindex="0"><span class="fitic">${I(t.ic)}</span><div class="fitn"><small>${fitDia(e.day)}</small><b>${e._ent ? esc(entNom(e._ent)) + (e._ent.ok === false ? ' · A medias' : '') : t.n}</b><span>${dat.join(' · ')}</span></div><div class="fitr">${der}</div></li>`;
}
/* ---------- Ficha de un entreno (al tocarlo) ----------
   Datos básicos de la tabla y, si el script de Google Health ya guarda el detalle (det: {m: resumen de Google,
   hr: [[minuto, ppm]]}), pulso máximo, desnivel, velocidad, minutos en zona, gráfico del pulso y tiempo en cada zona.
   Los nombres de los campos de Google se buscan por parecido (no están todos documentados). */
const FIT_Z = [
  [/peak|pico/i, 'Pico', '#f87171'],
  [/vigor|hard|intens|cardio/i, 'Intensa', '#fbbf24'],
  [/moder|fat/i, 'Moderada', '#4ade80'],
  [/light|easy|suave|out|below/i, 'Suave', '#38bdf8']
];
const fitNum = v => (typeof v === 'number' ? v : typeof v === 'string' && /^-?[\d.]+s?$/.test(v) ? parseFloat(v) : null);
function fitBusca(o, re, d = 0) {
  if (!o || typeof o !== 'object' || d > 4) return null;
  for (const k in o) if (re.test(k) && fitNum(o[k]) != null) return [k, fitNum(o[k])];
  for (const k in o) {
    const v = fitBusca(o[k], re, d + 1);
    if (v) return v;
  }
  return null;
}
const fitSuma = o =>
  fitNum(o) != null ? fitNum(o) : o && typeof o === 'object' ? Object.values(o).reduce((a, v) => a + fitSuma(v), 0) : 0;
/* Tiempo en cada zona: lista u objeto con el nombre de la zona y su duración (segundos o «123s») o minutos. */
function fitZonas(m) {
  const k = Object.keys(m || {}).find(x => /zone/i.test(x) && !/activeZoneMinutes/i.test(x) && m[x] && typeof m[x] === 'object');
  if (!k) return null;
  const src = m[k],
    L = Array.isArray(src) ? src : Object.entries(src).map(([n, v]) => (v && typeof v === 'object' ? { n, ...v } : { n, v }));
  const out = {};
  L.forEach(z => {
    const nom = Object.values(z).find(v => typeof v === 'string' && FIT_Z.some(([re]) => re.test(v))) || z.n || '',
      t = FIT_Z.find(([re]) => re.test(nom));
    if (!t) return;
    const d = fitBusca(z, /duration|second|time|^v$/i),
      m2 = fitBusca(z, /minute/i),
      min = d ? (/minute/i.test(d[0]) ? d[1] : d[1] / 60) : m2 ? m2[1] : null,
      lo = fitBusca(z, /^(min|lower|from|start).*|.*(MinBpm|LowerBound|min)$/i);
    if (min == null) return;
    out[t[1]] = { n: t[1], c: t[2], min: (out[t[1]] ? out[t[1]].min : 0) + min, lo: lo ? lo[1] : null };
  });
  const Z = FIT_Z.map(([, n]) => out[n]).filter(Boolean);
  return Z.length ? Z : null;
}
function fitFicha(e) {
  const t = fitTipo(e),
    r = e._r,
    h = e._ent, // hecho con el entrenador del panel: su nombre, cómo fue y las zonas trabajadas
    m = (e.det && e.det.m) || {},
    hr = (e.det && Array.isArray(e.det.hr) && e.det.hr) || [],
    max = (fitBusca(m, /max.*(heart|bpm|beats)|(heart|bpm).*max/i) || [])[1] || (hr.length ? Math.max(...hr.map(x => x[1])) : null),
    el = fitBusca(m, /elevation/i),
    elev = r && r.gain_m != null ? r.gain_m : el ? (/milli/i.test(el[0]) ? el[1] / 1000 : el[1]) : null,
    sp = fitBusca(m, /averageSpeed/i),
    // Con ruta del móvil: distancia, tiempo en movimiento y velocidad salen de la ruta (coinciden con su ficha).
    km = ((r ? r.dist_m : e.dist_m) || 0) / 1000,
    durM = r ? Math.round(r.mov_s / 60) : e.dur_min,
    vel = r && r.mov_s ? (r.dist_m / r.mov_s) * 3.6 : fitVel(e, sp),
    az = Object.keys(m).find(k => /activeZoneMinutes/i.test(k)),
    azm = az ? Math.round(fitSuma(m[az])) : null,
    Z = fitZonas(m);
  const f1 = v => v.toFixed(1).replace('.', ','),
    kmT = v => v.toFixed(v < 10 ? 2 : 1).replace('.', ','),
    fin = e.end_at ? ' – ' + hlHM(e.end_at) : '',
    tres = (k, v, u) => (v == null || v === '' ? '' : `<div><small>${k}</small><b>${v}${u ? `<em>${u}</em>` : ''}</b></div>`);
  // Cabecera: los km en grande (o el tiempo si no hay distancia) y tres datos debajo.
  const big = km ? `${kmT(km)}<em>km</em>` : durM ? fitMin(durM) : '—',
    abajo = [
      km ? tres('Tiempo', durM ? fitMin(durM) : null) : '',
      km ? tres('Velocidad', vel ? f1(vel) : null, 'km/h') : tres('Pulso medio', e.avg_hr || null, 'ppm'),
      tres('Energía', e.kcal ? hlN(e.kcal) : null, e._solo ? 'kcal aprox.' : 'kcal')
    ].join('');
  const pills = [
    h ? ['dumbbell', `${entNumEj(h)} ${entNumEj(h) === 1 ? 'ejercicio' : 'ejercicios'}`] : '',
    h ? ['gauge', ENT_NIV[(h.niv || 1) - 1] + (h.sen ? ' · ' + ENT_SEN[h.sen] : '')] : '',
    h && h.ok === false ? ['clock', 'A medias'] : '',
    h && h.mol ? ['info', 'Con alguna molestia'] : '',
    !km || !e.avg_hr ? '' : ['heart-pulse', max ? `${e.avg_hr} / ${Math.round(max)} ppm` : `pulso medio ${e.avg_hr} ppm`],
    !e.avg_hr && max ? ['heart-pulse', `máx. ${Math.round(max)} ppm`] : '',
    elev > 0 ? ['trending-up', `${hlN(elev)} m de desnivel`] : '',
    e.steps ? ['footprints', `${hlN(e.steps)} pasos`] : '',
    azm ? ['target', `${azm} min en zona`] : ''
  ].filter(Boolean);
  const log = fitLogros(e, vel);
  // Google no da los límites de cada zona: se estiman con el pulso minuto a minuto, repartiendo los minutos
  // de menor a mayor pulso según el tiempo que estuviste en cada zona (suave, moderada, intensa, pico).
  if (Z && hr.length > 10 && !Z.some(z => z.lo)) {
    const V = hr.map(x => x[1]).sort((a, b) => a - b),
      tot = Z.reduce((a, z) => a + z.min, 0);
    let acc = 0;
    [...Z].reverse().forEach((z, i) => {
      if (i) z.lo = V[Math.min(V.length - 1, Math.round((acc / tot) * V.length))];
      acc += z.min;
    });
  }
  // Zonas: anillo con los minutos en zona en el centro y la lista al lado.
  const enZona = azm != null ? azm : Z ? Math.round(Z.filter(z => z.n !== 'Suave').reduce((a, z) => a + z.min, 0)) : 0,
    zonas = Z
      ? `<div class="fitfs"><b>Zonas de pulso</b><div class="fitzz">${fitDonut(Z, enZona, 'min en zona')}<div class="fitzl">${Z.map(z => `<div><i style="background:${z.c}"></i><span>${z.n}</span><b>${Math.round(z.min)} min</b></div>`).join('')}</div></div></div>`
      : '';
  return `<div class="fithero" style="--c:${t.c}"><div class="fitht"><span class="fitic">${I(t.ic)}</span><div><b>${h ? esc(entNom(h)) : t.n}</b><small>${fitDia(e.day)} · ${hlHM(e.start_at)}${fin}</small></div><button class="fitx" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="fitbig">${big}</div><div class="fit3">${abajo}</div></div>
    ${log.length ? `<div class="fitlog">${log.map(([ic, tx, c]) => `<span style="--c:${c}">${I(ic, 'sm')}${tx}</span>`).join('')}</div>` : ''}
    ${pills.length ? `<div class="fitpil">${pills.map(([ic, tx]) => `<span>${I(ic, 'sm')}${tx}</span>`).join('')}</div>` : ''}${h && (h.g || []).length ? `<div class="fitfs"><b>Zonas trabajadas</b>${entZonasHTML(h)}</div>` : ''}
    ${r ? rutVelFs(r, t) + rutPerfil(r, t.c) : ''}${Z ? fitEsfuerzo(Z) : ''}${fitGraf(e, hr, Z)}${zonas}${r && !(e.det && e.det.sp) ? fitKm({ ...e, det: { sp: rutParciales(r) } }) : fitKm(e)}${fitHist(e)}
    ${e.det ? '' : r ? `<div class="hlxi mu">${I('watch', 'sm')} El pulso, las zonas y las kcal del reloj se añaden solos si también lo iniciaste en el reloj (al sincronizar).</div>` : `<div class="hlxi mu">${I('info', 'sm')} El esfuerzo, el pulso minuto a minuto y las zonas saldrán en los entrenos nuevos.</div>`}
    <div class="acts"><span class="sp"></span>${h ? '<button class="btn ghost" data-a="entirse">Ir a Entreno</button>' : ''}<button class="btn ghost" data-close>Cerrar</button></div>`;
}
const fitVel = (e, sp) => {
  const km = (e.dist_m || 0) / 1000;
  return sp ? (/milli/i.test(sp[0]) ? (sp[1] / 1000) * 3.6 : sp[1] * 3.6) : km && e.dur_min ? km / (e.dur_min / 60) : null;
};
/* Entrenos anteriores del mismo tipo (para logros, esfuerzo y barras). */
const fitIguales = e => HLE.filter(x => x.id !== e.id && x.day <= e.day && fitTipo(x).n === fitTipo(e).n);
/* Logros automáticos frente a tus entrenos del mismo tipo: el más largo en 30 días, más rápido que tu media,
   pulso más bajo a ritmo parecido y las kcal en raciones de pasta (≈ 250 kcal). */
function fitLogros(e, vel) {
  const P = fitIguales(e),
    out = [],
    f1 = v => v.toFixed(1).replace('.', ','),
    mes = P.filter(x => x.day >= addD(e.day, -30) && x.dist_m);
  if (e.dist_m && mes.length >= 2 && e.dist_m > Math.max(...mes.map(x => x.dist_m)))
    out.push(['star', fitTipo(e).n === 'Ciclismo' ? 'Tu salida más larga en 30 días' : 'Tu entreno más largo en 30 días', '#fbbf24']);
  const V = P.map(x => fitVel(x)).filter(Boolean);
  if (vel && V.length >= 3) {
    const vm = V.reduce((a, v) => a + v, 0) / V.length;
    if (vel - vm >= 0.3) out.push(['trending-up', `${f1(vel - vm)} km/h más rápido que tu media`, '#4ade80']);
  }
  // Pulso medio frente a entrenos a ritmo parecido (±1,5 km/h): si es más bajo, vas cogiendo fondo.
  const S = P.filter(x => x.avg_hr && vel && Math.abs((fitVel(x) || 0) - vel) <= 1.5);
  if (e.avg_hr && S.length >= 3) {
    const hm = S.reduce((a, x) => a + x.avg_hr, 0) / S.length;
    if (hm - e.avg_hr >= 2)
      out.push(['heart-pulse', `Pulso ${Math.round(hm - e.avg_hr)} ppm más bajo que a ritmo parecido: vas cogiendo fondo`, '#f472b6']);
  }
  if (e.kcal >= 200) out.push(['flame', `${hlN(e.kcal)} kcal ≈ ${f1(e.kcal / 250).replace(',0', '')} raciones de pasta`, '#fb923c']);
  return out;
}
/* Anillo de zonas: un arco por zona, con un número y su texto en el centro. */
function fitDonut(Z, centro, sub) {
  const tot = Z.reduce((a, z) => a + z.min, 0) || 1,
    R = 52,
    C = 2 * Math.PI * R;
  let o = 0;
  const arcs = Z.map(z => {
    const l = (z.min / tot) * C,
      s =
        l < 1
          ? ''
          : `<circle r="${R}" cx="64" cy="64" fill="none" stroke="${z.c}" stroke-width="14" stroke-dasharray="${Math.max(0.1, l - 4)} ${C}" stroke-dashoffset="${-o}" stroke-linecap="round" transform="rotate(-90 64 64)"/>`;
    o += l;
    return s;
  }).join('');
  return `<div class="fitdon"><svg viewBox="0 0 128 128"><circle r="${R}" cx="64" cy="64" fill="none" stroke="var(--card2)" stroke-width="14"/>${arcs}</svg><div><b>${centro}</b><small>${sub}</small></div></div>`;
}
/* Esfuerzo de 0 a 100 con el tiempo en cada zona (moderada cuenta 1, intensa y pico 2; 150 puntos = 100),
   en un medidor de colores de azul (suave) a rojo. */
function fitEsfuerzo(Z) {
  const w = { Moderada: 1, Intensa: 2, Pico: 2 },
    sc = Math.min(100, Math.round(Z.reduce((a, z) => a + z.min * (w[z.n] || 0), 0) / 1.5)),
    tx = sc >= 70 ? 'Esfuerzo alto' : sc >= 40 ? 'Esfuerzo medio' : 'Esfuerzo suave',
    R = 70,
    arc = f => {
      const a0 = (135 * Math.PI) / 180,
        a1 = a0 + (270 * f * Math.PI) / 180,
        p = a => [(90 + R * Math.cos(a)).toFixed(1), (88 + R * Math.sin(a)).toFixed(1)];
      return `M${p(a0)} A${R},${R} 0 ${270 * f > 180 ? 1 : 0} 1 ${p(a1)}`;
    };
  return `<div class="fitfs fitesf"><b>Esfuerzo</b><div class="fitgau"><svg viewBox="0 0 180 150"><defs><linearGradient id="fitgg" gradientUnits="userSpaceOnUse" x1="20" y1="0" x2="160" y2="0"><stop offset="0" stop-color="#38bdf8"/><stop offset=".45" stop-color="#4ade80"/><stop offset=".75" stop-color="#fbbf24"/><stop offset="1" stop-color="#f87171"/></linearGradient></defs>
    <path d="${arc(1)}" fill="none" stroke="var(--card2)" stroke-width="14" stroke-linecap="round"/>${sc ? `<path d="${arc(Math.max(0.01, sc / 100))}" fill="none" stroke="url(#fitgg)" stroke-width="14" stroke-linecap="round"/>` : ''}</svg>
    <div><b>${sc}</b><span>${tx}</span></div></div></div>`;
}
/* Por kilómetro (det.sp = [[metros, segundos]]): velocidad en bici o ritmo (min/km) andando, con una barra
   proporcional a la velocidad; el más rápido resaltado. El último puede ser un trozo (p. ej. 0,9 km). */
function fitKm(e) {
  const sp = (e.det && Array.isArray(e.det.sp) && e.det.sp) || [];
  if (sp.length < 2) return '';
  const t = fitTipo(e),
    bici = t.n === 'Ciclismo',
    V = sp.map(([m, s]) => m / 1000 / (s / 3600)),
    mx = Math.max(...V),
    ri = (m, s) => {
      const x = Math.round(s / (m / 1000));
      return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
    };
  let acc = 0;
  return `<div class="fitfs"><b>Por kilómetro</b><div class="fitkm" style="--c:${t.c}">${sp
    .map(([m, s], i) => {
      acc += m;
      const top = V[i] === mx;
      return `<div class="${top ? 'top' : ''}"><span>${m < 950 ? (acc / 1000).toFixed(1).replace('.', ',') : Math.round(acc / 1000)}</span><i><s style="width:${Math.max(6, (V[i] / mx) * 100).toFixed(1)}%"></s></i><b>${bici ? V[i].toFixed(1).replace('.', ',') + '<em>km/h</em>' : ri(m, s) + '<em>/km</em>'}</b></div>`;
    })
    .join('')}</div></div>`;
}
/* Barras con tus últimos entrenos del mismo tipo (km, o minutos si no hay distancia); el de hoy resaltado. */
function fitHist(e) {
  const t = fitTipo(e),
    L = [e, ...fitIguales(e)]
      .sort((a, b) => b.start_at.localeCompare(a.start_at))
      .slice(0, 8)
      .reverse();
  if (L.length < 3) return '';
  const conKm = L.every(x => x.dist_m),
    v = x => (conKm ? x.dist_m / 1000 : x.dur_min || 0),
    mx = Math.max(...L.map(v)) || 1,
    tit = t.n === 'Ciclismo' ? 'Tus últimas salidas en bici' : t.n === 'Caminar' ? 'Tus últimos paseos' : 'Tus últimos entrenos';
  return `<div class="fitfs"><b>${tit}</b><div class="fithist" style="--c:${t.c}">${L.map(
    x =>
      `<div class="${x.id === e.id ? 'on' : ''}"><small>${conKm ? v(x).toFixed(1).replace('.', ',') : Math.round(v(x)) + '′'}</small><i style="height:${Math.max(4, (v(x) / mx) * 100)}%"></i><em>${x.id === e.id && fitDia(x.day) === 'Hoy' ? 'Hoy' : +x.day.slice(8)}</em></div>`
  ).join('')}</div></div>`;
}
/* Lista de entrenos agrupada por día: si un día tiene varios, encima va el total de ese día (km y tiempo de todos sus entrenos). */
function fitLista(L) {
  let d0 = '';
  return L.map(e => {
    let h = '';
    if (e.day !== d0) {
      d0 = e.day;
      const D = fitDe(d0, 1);
      if (D.length > 1) {
        const km = D.reduce((a, x) => a + (x.dist_m || 0), 0),
          min = D.reduce((a, x) => a + (x.dur_min || 0), 0);
        h = `<li class="fitdh"><span>${fitDia(d0)} · ${D.length} entrenos</span><span>${km ? `<b>${hlKm(km)}</b>` : ''}${km && min ? ' · ' : ''}${min ? fitMin(min) : ''}</span></li>`;
      }
    }
    return h + fitFila(e);
  }).join('');
}
const fitMes = new Intl.DateTimeFormat('es-ES', { month: 'short' });
let fitN = 5; // cuántos de los últimos entrenos se ven (crece con «Ver más»)
/* Bloque «Entrenos»: la semana es la de arriba (hlWk); aquí, el objetivo semanal y la lista: esta semana, los últimos
   (5, y «Ver más» enseña 5 más cada vez); otra semana, los de esa semana. */
function fitHTML() {
  const H = HLE || [];
  if (!H.length) return '';
  const lun = hlLunWk(),
    dom = addD(lun, 6),
    L = hlWk ? H.filter(e => e.day >= lun && e.day <= dom) : H.slice(0, fitN);
  return `<div class="hlw fitw"><div class="hlwh fith"><b>Entrenos <span class="mu fitrg">· ${fitRango(lun).toLowerCase()}</span></b><button class="btn ghost sm" data-a="fitm">${I('calendar-days', 'sm')} Mes</button></div>
    ${fobjLinea(lun)}
    ${hlWk ? `<div class="mu fitsub">${L.length ? L.length + (L.length === 1 ? ' entreno esa semana' : ' entrenos esa semana') : 'Sin entrenos esa semana'}</div>` : `<div class="mu fitsub">Últimos entrenos</div>`}
    <ul class="fitl">${fitLista(L)}</ul>${!hlWk && H.length > fitN ? `<button class="btn ghost sm fitmas" data-a="fitmas">${I('chevron-down', 'sm')} Ver más</button>` : ''}</div>`;
}
/* ---------- Mes de entrenos (ventana) ----------
   Calendario del mes (de lunes a domingo) con los días de entreno marcados; al tocar un día se ven sus entrenos. */
let fitM = { m: '', d: null };
function fitMOpen() {
  fitM = { m: TD().slice(0, 7), d: null };
  modal(`<div id="fitm">${fitMHTML()}</div>`);
}
function fitMHTML() {
  const { m, d } = fitM,
    td = TD(),
    ini = m + '-01',
    nd = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(),
    hueco = (new Date(ini + 'T12:00').getDay() + 6) % 7;
  const mes = fitEnt().filter(e => e.day.startsWith(m)),
    min = TD().slice(0, 7),
    tope = addD(td, -400).slice(0, 7);
  const cuenta = FIT_T.map(([, n, , c]) => [n, c, mes.filter(e => fitTipo(e).n === n).length]).filter(x => x[2]);
  const celdas =
    '<span></span>'.repeat(hueco) +
    [...Array(nd)]
      .map((_, i) => {
        const k = m + '-' + String(i + 1).padStart(2, '0'),
          n = fitDe(k).length;
        return `<button class="fitc${k === td ? ' hoy' : ''}${k === d ? ' sel' : ''}${k > td ? ' fut' : ''}" ${n ? `data-a="fitmd" data-i="${k}"` : 'disabled'} aria-label="${fitDia(k)}${n ? ': ' + n + (n === 1 ? ' entreno' : ' entrenos') : fitPasosOK(k) ? ': objetivo de pasos' : ''}">${fitDot(k)}<em>${i + 1}</em></button>`;
      })
      .join('');
  const sel = d ? fitDe(d, 1) : [];
  return `<div class="hlxh fitmh"><button class="btn ghost sm ico" data-a="fitmm" data-i="-1" ${m <= tope ? 'disabled' : ''} aria-label="Mes anterior">${I('chevron-left', 'sm')}</button><h3>${cap(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(ini + 'T12:00')))}</h3><button class="btn ghost sm ico" data-a="fitmm" data-i="1" ${m >= min ? 'disabled' : ''} aria-label="Mes siguiente">${I('chevron-right', 'sm')}</button></div>
    <div class="mu fitsub">${mes.length ? `${mes.length} ${mes.length === 1 ? 'entreno' : 'entrenos'}: ${cuenta.map(([n, c, k]) => `<span class="fitcnt" style="--c:${c}"><i></i>${k} ${n.toLowerCase()}</span>`).join(' ')}` : 'Sin entrenos este mes'}</div>
    <div class="fitcal">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(l => `<b>${l}</b>`).join('')}${celdas}</div>
    ${sel.length ? `<ul class="fitl">${fitLista(sel)}</ul>` : mes.length ? `<div class="hlxi mu">${I('info', 'sm')} Toca un día marcado para ver sus entrenos</div>` : ''}
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`;
}
/* ---------- Histórico (ventana) ----------
   Elige el dato (pasos, sueño, kcal, pulso) y el periodo (semana de lunes a domingo, mes, 6 meses o año), y con las
   flechas se va al anterior. Semana y mes: una barra por día; 6 meses: media de cada semana; año: media de cada mes.
   Arriba, la media y la diferencia con el periodo anterior; debajo, el gráfico con su eje y el mejor y peor día.
   Se lee de health_daily una vez (últimos dos años) y se filtra aquí. */
const HLX_M = {
  steps: ['Pasos', 'footprints', HLC.pasos],
  sleep_min: ['Sueño', 'moon', HLC.sueno],
  kcal: ['Calorías', 'flame', HLC.kcal],
  rhr: ['Pulso', 'heart-pulse', HLC.pulso]
};
const HLX_P = [
  ['sem', 'Semana'],
  ['mes', 'Mes'],
  ['6m', '6 meses'],
  ['ano', 'Año']
];
let hlx = { m: 'steps', p: 'mes', o: 0, s: null }, // p: periodo; o: 0 = el actual, -1 = el anterior…; s: barra tocada
  HLX = null;
const hlxF = (m, v) =>
  v == null
    ? '—'
    : m === 'sleep_min'
      ? hlHm(Math.round(v))
      : m === 'rhr'
        ? Math.round(v) + ' ppm'
        : m === 'kcal'
          ? hlN(v) + ' kcal'
          : hlN(v);
async function hlxOpen() {
  modal(`<div id="hlx">${hlxHTML()}</div>`);
  if (HLX === null && sb && user) {
    const r = await sb
      .from('health_daily')
      .select('day,steps,kcal,sleep_min,rhr,hr_avg,hr_max,hr_min')
      .gte('day', addD(TD(), -730))
      .order('day');
    // Pulso: el de todo el día (media, máximo y mínimo, también al caminar o entrenar); el de reposo queda en «rep».
    HLX = r.error ? [] : (r.data || []).map(x => ({ ...x, rep: x.rhr, rhr: x.hr_avg }));
    const e = document.getElementById('hlx');
    if (e) e.innerHTML = hlxHTML();
  }
}
const hlxMes = new Intl.DateTimeFormat('es-ES', { month: 'short' }),
  hlxMl = d => hlxMes.format(new Date(d + 'T12:00')).replace('.', '');
const hlxMesIni = (td, n) => {
  const x = new Date(td.slice(0, 7) + '-01T12:00');
  x.setMonth(x.getMonth() + n);
  return iso(x);
};
const hlxMesFin = ini => {
  const x = new Date(ini + 'T12:00');
  x.setMonth(x.getMonth() + 1, 0);
  return iso(x);
};
/* Periodo (p, o): primer y último día, nombre, nombre corto (para «frente a…») y sus tramos (un día, una semana o un mes). */
function hlxPeriodo(p, o) {
  const td = TD(),
    dias = (a, b) => [...Array(dd(b, a) + 1)].map((_, i) => addD(a, i));
  if (p === 'sem') {
    const ini = addD(fitLun(td), 7 * o),
      fin = addD(ini, 6),
      nom =
        o === 0
          ? 'Esta semana'
          : o === -1
            ? 'Semana pasada'
            : `${hlCorto(ini).replace(/^\S+ /, '')} – ${hlCorto(fin).replace(/^\S+ /, '')}`;
    return {
      ini,
      fin,
      nom,
      ant: o === 0 ? 'la semana pasada' : 'la semana anterior',
      T: dias(ini, fin).map(d => ({
        a: d,
        b: d,
        t: hlLargo(d),
        l: new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(new Date(d + 'T12:00')).replace('.', '') + ' ' + +d.slice(8)
      }))
    };
  }
  if (p === 'mes') {
    const ini = hlxMesIni(td, o),
      fin = hlxMesFin(ini),
      prev = hlxMesIni(td, o - 1);
    return {
      ini,
      fin,
      nom: mLabel(ini.slice(0, 7)),
      ant: new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date(prev + 'T12:00')),
      T: dias(ini, fin).map(d => ({ a: d, b: d, t: hlLargo(d), l: [1, 8, 15, 22, 29].includes(+d.slice(8)) ? String(+d.slice(8)) : '' }))
    };
  }
  if (p === '6m') {
    const ini = hlxMesIni(td, 6 * o - 5),
      fin = hlxMesFin(hlxMesIni(td, 6 * o));
    const T = [];
    let m0 = '';
    for (let l = fitLun(ini); l <= fin; l = addD(l, 7)) {
      const a = l < ini ? ini : l,
        b = addD(l, 6) > fin ? fin : addD(l, 6),
        mes = b.slice(0, 7);
      T.push({
        a,
        b,
        t: `Semana del ${hlCorto(a).replace(/^\S+ /, '')} al ${hlCorto(b).replace(/^\S+ /, '')}`,
        l: mes !== m0 ? hlxMl(b) : '',
        med: 1
      });
      m0 = mes;
    }
    return { ini, fin, nom: `${cap(hlxMl(ini))} – ${hlxMl(fin)} ${fin.slice(0, 4)}`, ant: 'los 6 meses anteriores', T };
  }
  const y = +td.slice(0, 4) + o,
    ini = y + '-01-01',
    fin = y + '-12-31';
  return {
    ini,
    fin,
    nom: String(y),
    ant: String(y - 1),
    T: [...Array(12)].map((_, i) => {
      const a = `${y}-${String(i + 1).padStart(2, '0')}-01`;
      return { a, b: hlxMesFin(a), t: mLabel(a.slice(0, 7)), l: hlxMl(a).slice(0, 1).toUpperCase(), med: 1 };
    })
  };
}
/* Datos de un periodo: filas con dato, filas que cuentan para medias (hoy no, salvo el sueño), media y barras. */
function hlxDatos(m, P) {
  const td = TD(),
    R = HLX.filter(r => r.day >= P.ini && r.day <= P.fin && r.day <= td && r[m] != null),
    Rs0 = R.filter(r => m === 'sleep_min' || r.day !== td),
    Rs = Rs0.length ? Rs0 : R, // si solo hay hoy (p. ej. un lunes), cuenta hoy
    media = L => {
      const v = L.filter(x => x != null);
      return v.length ? v.reduce((a, x) => a + x, 0) / v.length : null;
    };
  const B = P.T.map(t => {
    const L = (t.med ? Rs : R).filter(r => r.day >= t.a && r.day <= t.b),
      mn = L.map(r => r.hr_min).filter(v => v != null),
      mx = L.map(r => r.hr_max).filter(v => v != null);
    return {
      ...t,
      fut: t.a > td,
      v: media(L.map(r => r[m])),
      x:
        m === 'rhr' && L.length
          ? { mn: mn.length ? Math.min(...mn) : null, mx: mx.length ? Math.max(...mx) : null, rep: media(L.map(r => r.rep)) }
          : null
    };
  });
  return { R, Rs, B, avg: media(Rs.map(r => (m === 'rhr' ? r.rep : r[m]))) };
}
/* Eje: 3 o 4 valores «redondos» entre lo y hi. */
function hlxTicks(lo, hi) {
  const raw = (hi - lo) / 3,
    p = Math.pow(10, Math.floor(Math.log10(raw || 1))),
    st = [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw) || raw,
    T = [];
  for (let v = Math.ceil(lo / st) * st; v <= hi + 1e-9; v += st) T.push(v);
  return T;
}
const hlxTk = (m, v) =>
  m === 'sleep_min'
    ? Math.round(v / 60) + 'h'
    : m === 'rhr'
      ? String(Math.round(v))
      : v >= 1000
        ? +(v / 1000).toFixed(1) + 'k'
        : String(Math.round(v));
/* Burbuja sobre la barra tocada: el dato y el día (o la semana o el mes); con objetivo, si se cumplió. */
function hlxBur(B, j, m, meta) {
  const b = j != null ? B[j] : null;
  if (!b) return '';
  const c = ((j + 0.5) / B.length) * 100,
    pos =
      c < 22
        ? `left:${(j / B.length) * 100}%`
        : c > 78
          ? `right:${((B.length - j - 1) / B.length) * 100}%`
          : `left:${c.toFixed(2)}%;transform:translateX(-50%)`,
    ok =
      meta && b.v != null && !b.med && b.a !== TD()
        ? b.v >= meta
          ? ' <span class="ok">✓ objetivo</span>'
          : `<small> · Faltaron ${hlxF(m, meta - b.v)}</small>`
        : '';
  return `<span class="hlxtip" style="${pos}"><b>${b.v == null ? 'Sin datos' : (b.med ? 'Media ' : '') + hlxF(m, b.v)}${ok}</b><small>${b.t}</small></span>`;
}
function hlxHTML() {
  const { m, p, o } = hlx,
    [nom, ic, c] = HLX_M[m],
    M = hlMeta(),
    meta = m === 'steps' ? M.pasos : m === 'sleep_min' ? M.sueno : null,
    P = hlxPeriodo(p, o);
  const seg = (a, cur, L) =>
    `<div class="seg">${L.map(([k, n]) => `<button class="${String(cur) === String(k) ? 'on' : ''}" data-a="${a}" data-i="${k}">${n}</button>`).join('')}</div>`;
  const viejo = HLX && HLX.length ? P.ini <= HLX[0].day : true;
  const head = `<div class="hlxh"><span class="hico" style="--c:${c}">${I(ic)}</span><h3>Histórico de ${nom.toLowerCase()}</h3></div>
    <div class="hlxt">${seg(
      'hlxm',
      m,
      Object.entries(HLX_M).map(([k, [n]]) => [k, n])
    )}${seg('hlxd', p, HLX_P)}</div>
    <div class="hldnav hlxnav"><button class="btn ghost sm ico" data-a="hlxn" data-i="-1" ${viejo ? 'disabled' : ''} aria-label="Periodo anterior">${I('chevron-left', 'sm')}</button><div><b>${P.nom}</b></div><button class="btn ghost sm ico" data-a="hlxn" data-i="1" ${o >= 0 ? 'disabled' : ''} aria-label="Periodo siguiente">${I('chevron-right', 'sm')}</button></div>`;
  const close = `<div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`;
  if (HLX === null) return head + `<div class="mu" style="padding:24px 0">Cargando…</div>` + close;
  const X = hlxDatos(m, P);
  if (!X.R.length) return head + empty('No hay datos de este periodo.') + close;
  // Frente al periodo anterior (pulso: el de reposo, que cuanto más bajo, mejor).
  const A = hlxDatos(m, hlxPeriodo(p, o - 1)).avg,
    dx = A != null && X.avg != null ? Math.round(X.avg - A) : null,
    bueno = m === 'rhr' ? dx < 0 : dx > 0,
    dif =
      dx == null
        ? ''
        : dx === 0
          ? `Igual que ${P.ant}`
          : `<span class="${bueno ? 'hlup' : 'hldn'}">${dx > 0 ? '▲' : '▼'} ${m === 'sleep_min' && Math.abs(dx) < 60 ? Math.abs(dx) + ' min' : hlxF(m, Math.abs(dx))}</span> frente a ${P.ant}`;
  const ok = meta ? X.Rs.filter(r => r[m] >= meta).length : null,
    sub = [dif, meta && X.Rs.length ? `Objetivo ${ok} de ${X.Rs.length} ${m === 'sleep_min' ? 'noches' : 'días'}` : '']
      .filter(Boolean)
      .join(' · ');
  const big = `<div class="hlxbig" style="--c:${c}"><span>${m === 'rhr' ? 'Pulso en reposo · Media' : m === 'sleep_min' ? 'Media por noche' : 'Media al día'}</span><b>${hlxF(m, X.avg)}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  if (m === 'rhr') return head + big + hlxPulso(X, P, c, nom) + close;
  // Barras con su eje (de 0 al máximo o la meta).
  const all = X.B.map(b => b.v).filter(v => v != null),
    T = hlxTicks(0, Math.max(meta || 0, ...all) * 1.05),
    top = T[T.length - 1] < Math.max(meta || 0, ...all) ? T[T.length - 1] + (T[1] - T[0]) : T[T.length - 1],
    h = v => (v == null ? 0 : Math.max(2, (v / top) * 100));
  const eje = `<span class="hlxax" aria-hidden="true">${T.map(v => `<i style="bottom:${((v / top) * 100).toFixed(1)}%"><b>${hlxTk(m, v)}</b></i>`).join('')}</span>`;
  const barras = X.B.map(
    (b, j) =>
      `<div class="${hlx.s === j ? 'on' : ''}${b.fut ? ' fut' : ''}" ${b.fut ? '' : `data-a="hlxs" data-i="${j}" role="button" tabindex="0"`} title="${b.t}: ${hlxF(m, b.v)}" aria-label="${b.t}: ${hlxF(m, b.v)}"><div class="tr"><i class="${meta && b.v >= meta ? 'ok' : ''}" style="height:${h(b.v).toFixed(1)}%"></i></div><em>${b.l}</em></div>`
  ).join('');
  // Mejor y peor día (con dato completo) y el total.
  const best = X.Rs.length ? X.Rs.reduce((a, r) => (r[m] > a[m] ? r : a)) : null,
    worst = X.Rs.length ? X.Rs.reduce((a, r) => (r[m] < a[m] ? r : a)) : null,
    fila = (k, v) => `<div><span>${k}</span><span>${v}</span></div>`,
    noc = m === 'sleep_min';
  const filas = best
    ? `<div class="hlxrows">${fila(noc ? 'Noche más larga' : 'Mejor día', `${hlxF(m, best[m])} · ${hlCorto(best.day)}`)}${fila(noc ? 'Noche más corta' : 'Peor día', `${hlxF(m, worst[m])} · ${hlCorto(worst.day)}`)}${
        m === 'sleep_min'
          ? ''
          : fila(
              'Total',
              hlxF(
                m,
                X.Rs.reduce((a, r) => a + r[m], 0)
              )
            )
      }${fila(noc ? 'Noches con datos' : 'Días con datos', X.Rs.length)}</div>`
    : '';
  return (
    head +
    big +
    `<div class="hlxc hlxe${X.B.length > 14 ? ' dense' : ''}${X.B.length <= 12 && p !== 'sem' ? ' yr' : ''}${hlx.s != null ? ' picked' : ''}" style="--c:${c};--g:${meta ? ((meta / top) * 100).toFixed(1) : 0}%" role="group" aria-label="${nom}: ${P.nom}">${eje}${barras}${meta ? '<span class="hlgoal" aria-hidden="true"></span>' : ''}${hlxBur(X.B, hlx.s, m, meta)}</div>` +
    (meta ? `<div class="mu hlxl"><i></i>Objetivo: ${hlxF(m, meta)}</div>` : '') +
    (hlx.s == null ? `<div class="hlxi mu">${I('info', 'sm')} Toca una barra para ver su dato</div>` : '') +
    filas +
    close
  );
}
/* Pulso: cada tramo una barra del pulso más bajo al más alto y un punto blanco con el de reposo, unidos por una línea.
   Al tocar una barra, debajo salen sus cuatro datos (reposo, media, mínimo y máximo). */
function hlxPulso(X, P, c, nom) {
  const tile = (k, v, sub) => `<div class="hlxk"><span>${k}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`,
    ppm = v => (v == null ? '—' : Math.round(v) + ' ppm');
  const B = X.B,
    XX = B.map(b => b.x || {}),
    nums = XX.flatMap(x => [x.mn, x.mx, x.rep]).filter(v => v != null);
  if (!nums.length) return empty('No hay datos de pulso en este periodo.');
  const T = hlxTicks(Math.min(...nums) - 4, Math.max(...nums) + 4),
    lo = Math.min(T[0], Math.min(...nums) - 4),
    hi = Math.max(T[T.length - 1], Math.max(...nums) + 4),
    y = v => ((v - lo) / (hi - lo)) * 100;
  const R = X.R.filter(r => r.hr_min != null || r.hr_max != null),
    lw = R.length ? R.reduce((b, r) => ((r.hr_min ?? 999) < (b.hr_min ?? 999) ? r : b)) : null,
    hi2 = R.length ? R.reduce((b, r) => ((r.hr_max ?? -1) > (b.hr_max ?? -1) ? r : b)) : null;
  const eje = `<span class="hlxax" aria-hidden="true">${T.map(v => `<i style="bottom:${y(v).toFixed(1)}%"><b>${v}</b></i>`).join('')}</span>`;
  const barras = B.map((b, j) => {
    const x = XX[j],
      rng =
        x.mn != null && x.mx != null
          ? `<i class="rng" style="bottom:${y(x.mn).toFixed(1)}%;height:${Math.max(2, y(x.mx) - y(x.mn)).toFixed(1)}%"></i>`
          : '',
      dot = x.rep != null ? `<s style="bottom:${y(x.rep).toFixed(1)}%"></s>` : '',
      lab = `${b.t}: ${x.mn != null ? 'de ' + x.mn + ' a ' + x.mx + ' ppm' : 'sin datos'}${x.rep != null ? ', en reposo ' + Math.round(x.rep) : ''}`;
    return `<div class="${hlx.s === j ? 'on' : ''}${b.fut ? ' fut' : ''}" ${b.fut ? '' : `data-a="hlxs" data-i="${j}" role="button" tabindex="0"`} title="${lab}" aria-label="${lab}"><div class="tr">${rng}${dot}</div><em>${b.l}</em></div>`;
  }).join('');
  const pts = XX.map((x, j) =>
    x.rep != null ? `${(((j + 0.5) / B.length) * 100).toFixed(2)},${(100 - y(x.rep)).toFixed(2)}` : null
  ).filter(Boolean);
  const linea =
    pts.length > 1
      ? `<svg class="hlxrl" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts.join(' ')}"/></svg>`
      : '';
  const sel = hlx.s != null ? B[hlx.s] : null,
    sx = sel ? sel.x || {} : null;
  const dia = sel
    ? `<div class="hlxday"><b>${sel.t}</b><div class="hlxs dos" style="--c:${c}">${tile('En reposo', ppm(sx.rep))}${tile(sel.med ? 'Media' : 'Media del día', ppm(sel.v))}${tile('Mínimo', ppm(sx.mn))}${tile('Máximo', ppm(sx.mx))}</div></div>`
    : `<div class="hlxi mu">${I('info', 'sm')} Toca una barra para ver sus datos</div>`;
  const fila = (k, v) => `<div><span>${k}</span><span>${v}</span></div>`;
  return (
    `<div class="hlxc hlxe hlxp${B.length > 14 ? ' dense dn' : ''}${B.length <= 12 && hlx.p !== 'sem' ? ' yr' : ''}${hlx.s != null ? ' psel' : ''}" style="--c:${c}" role="group" aria-label="${nom}: ${P.nom}">${eje}${barras}<span class="hlxrw">${linea}</span></div>` +
    `<div class="mu hlxl hlxpl"><i></i>Del más bajo al más alto<s></s>En reposo</div>${dia}` +
    (lw
      ? `<div class="hlxrows">${fila('Más bajo', `${lw.hr_min} ppm · ${hlCorto(lw.day)}`)}${fila('Más alto', `${hi2.hr_max} ppm · ${hlCorto(hi2.day)}`)}</div>`
      : '')
  );
}
/* Pestañas de Salud: «Actividad», «Entreno», «Sueño» o «Salud» (se recuerda en este dispositivo). */
let salSec = (() => {
  try {
    const v = localStorage.getItem('ldb-salsec');
    return v === 'salud' || v === 'sue' || v === 'ent' ? v : 'act';
  } catch (e) {
    return 'act';
  }
})();
/* ---------- Objetivo de la semana (de lunes a domingo) ----------
   Se marca solo con el reloj: cuenta los días entrenados (fitDiaOK: algún entreno que no sea caminar, o el objetivo de pasos). La meta se guarda en S.salud.obj.dias (días a la semana). Cada día lleva el color de su actividad.
   Debajo, las últimas 8 semanas y la racha de semanas seguidas cumplidas. */
const FOBJ0 = 4,
  FOBJ_PASEO = 30; // un paseo cuenta como ejercicio si dura al menos estos minutos
const fobjMeta = () => {
  const n = ((S.salud || {}).obj || {}).dias;
  return n >= 1 && n <= 7 ? n : FOBJ0;
};
// Días con entreno de la semana que empieza el lunes «lun».
const fobjDias = lun => {
  return new Set([...Array(7)].map((_, i) => addD(lun, i)).filter(fitDiaOK));
};
// Racha: semanas seguidas cumpliendo, hasta la semana «lun» (la actual cuenta solo si ya se cumplió).
function fobjRacha(lun) {
  const m = fobjMeta(),
    ok = l => fobjDias(l).size >= m,
    td = TD();
  let r = ok(lun) ? 1 : 0;
  for (let l = addD(lun, -7); l > addD(td, -400) && ok(l); l = addD(l, -7)) r++;
  return r;
}
/* Línea del objetivo, debajo de la semana de Entrenos: lo hecho esa semana frente a la meta (un tramo por día) y la racha. */
function fobjLinea(lun) {
  const m = fobjMeta(),
    td = TD(),
    v = fobjDias(lun).size,
    hecho = v >= m,
    cur = lun === fitLun(td),
    quedan = dd(addD(lun, 6), td),
    falta = m - v,
    r = fobjRacha(lun);
  const est = hecho
    ? `${I('check', 'sm')} ¡Cumplido!`
    : cur
      ? `${falta === 1 ? 'Falta 1 día' : 'Faltan ' + falta + ' días'}${quedan ? '' : ' · Último día'}`
      : 'No se cumplió';
  const racha =
    r > 1 || (r === 1 && hecho) ? `<span class="fobjr">${I('flame', 'sm')} ${r} ${r === 1 ? 'semana' : 'semanas seguidas'}</span>` : '';
  const edit = `<button class="ib fobje" data-a="fobj" aria-label="Cambiar el objetivo" title="Cambiar el objetivo (${m} días)">${I('pencil', 'sm')}</button>`;
  const seg = [...Array(Math.max(m, v))].map((_, i) => `<i class="${i < v ? 'ok' : ''}"></i>`).join('');
  return `<div class="fobjl${hecho ? ' ok' : ''}"><div class="fobjt"><b>${v} de ${m} días</b><span class="${hecho ? 'okt' : ''}">${est}</span>${edit}</div><div class="fobjseg">${seg}</div>${racha ? `<div class="fobjrr">${racha}</div>` : ''}</div>`;
}
function vSalud() {
  setTimeout(hlOpen);
  const st = salStats(),
    n = st.next ? dayDiff(st.next) : null;
  const add = `<div class="f inl" style="margin-top:12px"><input id="sa1" type="date" value="${TD()}" max="${TD()}" aria-label="Fecha de inicio"><button class="btn" data-a="sai">${I('plus')} Apuntar inicio</button></div>`;
  const C = {
    act: panel(
      'salud',
      'act',
      `${I('footprints')} Actividad${user ? hlSyncBtn() : ''}`,
      `${rutBoton()}<div id="hlbox">${hlHTML('act')}</div>`,
      'wide'
    ),
    sue: panel('salud', 'sue', `${I('moon')} Sueño${user ? hlSyncBtn() : ''}`, `<div id="hlbox">${hlHTML('sue')}</div>`, 'wide'),
    seg: panel(
      'salud',
      'seg',
      `${I('heart-pulse')} Seguimiento`,
      st.last
        ? `<div class="gx">${salRing(st, n)}<div class="sinf">
          <div class="mu">Próximo previsto</div><div class="big">${fd(st.next)}</div><div class="mu swd">${cap(new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(new Date(st.next + 'T12:00')))}</div>
          <div class="schips">${
            st.now
              ? `<span class="schip on">Día <b>${st.day}</b> de ${dd(st.finP, st.last) + 1}</span><span class="schip">Termina el <b>${fdc(st.finP)}</b>${dd(st.finP, TD()) > 0 ? ` · Quedan ${dd(st.finP, TD())}` : ''}</span>`
              : `<span class="schip on">Día <b>${st.day}</b>${st.day <= st.avg ? ' de ' + st.avg : ''}</span><span class="schip">Empezó el <b>${fdc(st.last)}</b></span>`
          }</div>
          <div class="mu">Ciclo de ${st.avg} días · ${st.gaps.length ? (st.gaps.length === 1 ? 'Según el último ciclo' : 'Media de los últimos ' + st.gaps.length) : 'duración habitual'}</div>
          
          <div class="mu">${I('clock', 'sm')} Aviso por Telegram 3 días antes.</div></div></div>
        ${salFinHTML()}${add}<div class="sact"><button class="btn ghost" data-a="sah">${I('calendar-days')} Ver histórico</button><button class="link txl mu" data-a="sad" data-i="${st.last}">Quitar la última fecha (${fd(st.last)})</button></div>`
        : empty('Apunta el día de inicio para empezar a calcular el siguiente.') + add,
      'wide'
    ),
    conf: panel(
      'salud',
      'conf',
      `${I('settings')} Duración habitual`,
      `<div class="fs"><label>Días entre un inicio y el siguiente<input id="sa2" type="number" min="15" max="60" value="${st.len}"></label><div class="mu">Se usa mientras no haya al menos dos fechas apuntadas.</div><label>Días que dura (habitual)<input id="sa3" type="number" min="1" max="10" value="${st.durHab}"></label><div class="mu">Se usa hasta que ajustes en el calendario dónde terminó alguna vez; luego, la media de las últimas veces.</div></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-a="sal">Guardar</button></div>`,
      'wide'
    )
  };
  if (salSec === 'ent') Object.assign(C, entPaneles());
  VIS.salud = ord(
    'salud',
    salSec === 'salud' ? ['seg', 'conf'] : salSec === 'sue' ? ['sue'] : salSec === 'ent' ? ['ent', 'eprog'] : ['act']
  );
  const tabs = `<div class="seg dtabs" role="tablist" aria-label="Salud">${[
    ['act', 'Actividad'],
    ['ent', 'Entreno'],
    ['sue', 'Sueño'],
    ['salud', 'Salud']
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" class="${salSec === k ? 'on' : ''}" aria-selected="${salSec === k}" data-a="sls" data-i="${k}">${l}</button>`
    )
    .join('')}</div>`;
  return `<div class="hdr dinh"><div><h2>Salud</h2></div></div>${tabs}${salSec === 'salud' ? '<div class="sub shsub">Privado: los datos solo se guardan en tu cuenta.</div>' : salSec === 'ent' ? '' : `<div id="hlnotab">${hlNotaTop()}</div>`}
  <div class="grid2">${VIS.salud.map(k => C[k]).join('')}</div>`;
}

// Gráfico del pulso: curva suave con área debajo; el color cambia con la altura según las zonas (si se saben
// sus límites; si no, rosa). Al tocar o arrastrar se ve la hora y el pulso de ese minuto (fitPunto).
function fitGraf(e, hr, Z) {
  let graf = '';
  if (hr.length > 2) {
    const W = 320,
      H = 120,
      T = hr[hr.length - 1][0] || 1,
      lo = Math.min(...hr.map(x => x[1])) - 6,
      hi = Math.max(...hr.map(x => x[1])) + 6,
      X = mi => +((mi / T) * W).toFixed(1),
      Y = b => +(H - ((b - lo) / (hi - lo)) * H).toFixed(1),
      lim = (Z || []).filter(z => z.lo).sort((a, b) => a.lo - b.lo),
      P = hr.map(([m2, b2]) => [X(m2), Y(b2)]);
    // Curva suave: cada punto es el control y el punto medio entre dos seguidos es por donde pasa.
    let d = `M${P[0][0]},${P[0][1]}`;
    for (let i = 1; i < P.length - 1; i++) d += ` Q${P[i][0]},${P[i][1]} ${(P[i][0] + P[i + 1][0]) / 2},${(P[i][1] + P[i + 1][1]) / 2}`;
    d += ` L${P[P.length - 1][0]},${P[P.length - 1][1]}`;
    // Degradado vertical con cortes secos en los límites de zona (de abajo arriba).
    const pc = b => Math.max(0, Math.min(100, ((b - lo) / (hi - lo)) * 100)).toFixed(1);
    let stops = '';
    if (lim.length) {
      let c = (Z.find(z => z.n === 'Suave') || { c: '#38bdf8' }).c,
        o = 0;
      lim.forEach(z => {
        const k = pc(z.lo);
        stops += `<stop offset="${o}%" stop-color="${c}"/><stop offset="${k}%" stop-color="${c}"/>`;
        c = z.c;
        o = k;
      });
      stops += `<stop offset="${o}%" stop-color="${c}"/><stop offset="100%" stop-color="${c}"/>`;
    } else stops = '<stop offset="0%" stop-color="#f472b6"/><stop offset="100%" stop-color="#f472b6"/>';
    const guias = lim
      .filter(z => z.lo > lo && z.lo < hi)
      .map(z => `<line class="fitg" x1="0" x2="${W}" y1="${Y(z.lo)}" y2="${Y(z.lo)}" stroke="${z.c}" vector-effect="non-scaling-stroke"/>`)
      .join('');
    const med = e.avg_hr
      ? `<line class="fitgm" x1="0" x2="${W}" y1="${Y(e.avg_hr)}" y2="${Y(e.avg_hr)}" vector-effect="non-scaling-stroke"/>`
      : '';
    graf = `<div class="fitfs"><b>Pulso</b><div class="fitgr" data-hr="${esc(JSON.stringify(hr))}" data-t0="${esc(e.start_at)}" data-lo="${lo}" data-hi="${hi}">
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="fitgc" gradientUnits="userSpaceOnUse" x1="0" y1="${H}" x2="0" y2="0">${stops}</linearGradient>
    <linearGradient id="fitga" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity=".5"/><stop offset="100%" stop-color="#fff" stop-opacity="0"/></linearGradient><mask id="fitgk"><rect width="${W}" height="${H}" fill="url(#fitga)"/></mask></defs>
    ${guias}${med}<path d="${d} L${W},${H} L0,${H}Z" fill="url(#fitgc)" mask="url(#fitgk)" opacity=".35"/><path d="${d}" fill="none" stroke="url(#fitgc)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>
    <div class="fitgy"><span>${Math.round(hi - 6)}</span><span>${Math.round(lo + 6)}</span></div><i class="fitgl" hidden></i><i class="fitgp" hidden></i><span class="fitgt" hidden></span></div>
    <div class="fitgx"><span>${hlHM(e.start_at)}</span><span class="mu">Toca la gráfica para ver el pulso</span><span>${e.end_at ? hlHM(e.end_at) : ''}</span></div></div>`;
  }
  return graf;
}
/* Gráfica del pulso de un entreno: al tocar o arrastrar, raya vertical, punto y cartel con la hora y el pulso de ese minuto. */
function fitPunto(ev) {
  const g = ev.target.closest && ev.target.closest('.fitgr');
  if (!g) return;
  const svg = g.querySelector('svg'),
    r = svg.getBoundingClientRect(),
    hr = JSON.parse(g.dataset.hr),
    T = hr[hr.length - 1][0] || 1,
    lo = +g.dataset.lo,
    hi = +g.dataset.hi,
    f = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width)),
    p = hr.reduce((a, x) => (Math.abs(x[0] - f * T) < Math.abs(a[0] - f * T) ? x : a)),
    x = (p[0] / T) * r.width,
    y = (1 - (p[1] - lo) / (hi - lo)) * r.height,
    [ln, pt, tt] = ['.fitgl', '.fitgp', '.fitgt'].map(s => g.querySelector(s));
  ln.hidden = pt.hidden = tt.hidden = false;
  ln.style.left = x + 'px';
  pt.style.left = x + 'px';
  pt.style.top = y + 'px';
  tt.innerHTML = `<b>${p[1]} ppm</b> ${hlHM(new Date(new Date(g.dataset.t0).getTime() + p[0] * 60000).toISOString())}`;
  tt.style.left = Math.max(0, Math.min(r.width - tt.offsetWidth, x - tt.offsetWidth / 2)) + 'px';
}
document.addEventListener('pointerdown', fitPunto);
document.addEventListener('pointermove', e => (e.buttons || e.pointerType === 'mouse') && fitPunto(e));
