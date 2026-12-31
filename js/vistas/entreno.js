'use strict';
/* ---------- Salud → Entreno: el entrenador ----------
   Cuatro paneles: «Mi entrenamiento» (el de hoy y el botón de empezar), «Mi semana» (plan de lunes a domingo con
   los hechos en azul), «Estadísticas» y «Historial» (calendario del mes). Los datos y las rutinas están en
   js/entreno-datos.js; el reproductor guiado y las ventanas, en js/acciones-entreno.js.
   Los entrenos hechos también entran en Actividad como un entreno más (entUnir): cuentan para el objetivo de la semana. */
const ENT_DL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  ENT_DN = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
let entDurV = null, // duración elegida en la tarjeta de hoy (sin guardar)
  entExtra = 'FA', // rutina elegida para un entreno extra
  entMesV = null, // mes que se ve en el historial ('AAAA-MM')
  entDiaV = null; // día tocado en el historial

const entMin = s => Math.max(1, Math.round((s || 0) / 60));
// Aviso del material que hace falta (antes de empezar).
const entMatHTML = L =>
  L && L.length ? `<div class="entmat">${I('dumbbell', 'sm')}<span>Necesitas: <b>${L.map(esc).join(' · ')}</b></span></div>` : '';
const entChipG = g => `<span class="entg" style="--c:${ENT_G[g][1]}">${ENT_G[g][0]}</span>`;
const entZonasHTML = h =>
  `<div class="entz">${((h && h.g) || [])
    .filter(g => ENT_G[g])
    .map(entChipG)
    .join('')}</div>`;
const entDiaN = d => ENT_DN[entDow(d)];
// Botón para mover un entreno previsto a otro día de esa semana (nada si ya está hecho o no quedan días).
const entMovBtn = (d, cls, t) =>
  entDiasMov(d).length
    ? `<button class="${cls}" data-a="entmov" data-i="${d}" aria-label="Mover el entreno a otro día" title="Mover a otro día">${I('redo-2', 'sm')}${t ? ' ' + t : ''}</button>`
    : '';
// Texto de un día respecto a hoy: «Hoy», «Mañana», «El viernes», «El lunes 21».
function entCuando(d, hoy = TD()) {
  const k = dd(d, hoy);
  if (k === 0) return 'Hoy';
  if (k === 1) return 'Mañana';
  if (k === -1) return 'Ayer';
  return 'El ' + entDiaN(d) + (Math.abs(k) > 6 ? ' ' + +d.slice(8) : '');
}

/* ---------- Mi entrenamiento ----------
   Un solo panel: la semana arriba (de lunes a domingo, con los hechos en azul), el entreno que toca en grande
   con su botón y, debajo, los ejercicios que trae (se pueden tocar para ver cómo se hacen). */
function entSemTira() {
  const c = entCfg(),
    hoy = TD(),
    lun = entLun(hoy),
    sem = entSemana(lun, hoy),
    porDia = {};
  sem.plan.forEach(p => (porDia[p.d] = p));
  const cols = ENT_DL.map((l, i) => {
    const d = entMas(lun, i),
      p = porDia[d],
      hecho = sem.plan.some(x => x.h && x.h.d === d) || sem.extra.some(h => h.d === d),
      cls = hecho ? 'ok' : p ? (p.est === 'atras' ? 'atras' : 'plan') : 'desc',
      ic = hecho ? I('check') : p ? (/^F/.test(p.tipo) ? p.tipo[1] : I(ENT_R[p.tipo].ic, 'sm')) : '';
    const tit = p
      ? `${cap(ENT_DN[i])}: ${ENT_R[p.tipo].n}${p.h ? ' (hecho)' : ''}`
      : `${cap(ENT_DN[i])}: ${hecho ? 'Entreno extra' : 'Descanso'}`;
    return `<button class="entd ${cls}${d === hoy ? ' hoy' : ''}" data-a="${p ? 'entver' : 'entnada'}" data-i="${p ? p.tipo + '|' + d : ''}" aria-label="${esc(tit)}" title="${esc(tit)}"><small>${l}</small><span>${ic}</span></button>`;
  }).join('');
  const n = sem.plan.length,
    r = entRacha(hoy),
    ok = sem.hechos >= n;
  return `<div class="entsl"><div><b>${!n ? 'Tu plan empieza el lunes' : ok ? '¡Semana cumplida!' : `${sem.hechos} de ${n} entrenos`}</b><span class="mu">Esta semana · ${esc(ENT_FOCO[c.foco].n)}${r > 1 ? ` · ${I('flame', 'sm')} ${r} semanas seguidas` : ''}</span></div><span class="entslb"><button class="ib entcfgb" data-a="entbib" aria-label="Ejercicios" title="Ejercicios">${I('book-open')}</button><button class="ib entcfgb" data-a="entcfg" aria-label="Mi plan" title="Mi plan">${I('settings')}</button></span></div>
  <div class="entwk">${cols}</div>`;
}
function entHeroHTML() {
  const c = entCfg(),
    hoy = TD(),
    run = typeof entRunLeer === 'function' ? entRunLeer() : null;
  if (run) {
    const p = run.pasos[run.i] || {},
      hechos = run.pasos.filter((x, j) => j < run.i && x.k === 'pri').length,
      tot = run.pasos.filter(x => x.k === 'pri').length;
    return `${entSemTira()}<div class="enthero"><div class="entfig">${edCaja('', ` data-ej="${esc(p.e || run.foto)}"`)}<span class="entbadge">${I('timer', 'sm')} A medias</span></div>
    <div class="entb"><div class="enttit"><small>${esc(ENT_R[run.tipo] ? ENT_R[run.tipo].s : run.fib ? 'Con Fibra' : '')}</small><h3>${esc(run.n)}</h3></div><div class="entbar"><i style="width:${Math.round((hechos / Math.max(1, tot)) * 100)}%"></i></div><div class="mu">${hechos} de ${tot} ${run.fib ? 'series' : 'ejercicios'} · ${entMin(run.act)} min hechos</div>
    <button class="entgo" data-a="entsigue">${I('play', 'fill')} CONTINUAR</button>
    <button class="link entver mu" data-a="entdesc">Descartar este entreno</button></div></div>`;
  }
  if (entFibModo()) return entSemTira() + entModoHTML() + entFibHeroHTML();
  const t = entToca(hoy),
    extra = t.modo === 'hecha',
    tipo = extra ? entExtra : t.p.tipo,
    d = extra ? hoy : t.p.d,
    dur = entDurV || c.dur,
    s = entSesion(tipo, { dur, d }),
    R = ENT_R[tipo];
  const badge = {
    hoy: `${I('calendar-check', 'sm')} Hoy`,
    atras: `${I('clock', 'sm')} Pendiente del ${entDiaN(d)}`,
    descanso: `${I('moon', 'sm')} Hoy descansas`,
    hecha: `${I('check', 'sm')} Entreno extra`
  }[t.modo];
  const nota =
    t.modo === 'descanso'
      ? `<div class="entnota">${cap(entCuando(d))} toca este. Si te apetece, puedes hacerlo hoy.</div>`
      : t.modo === 'hecha'
        ? `<div class="entnota">Has hecho todos los de la semana. ¿Uno más?</div><div class="entext">${Object.entries(ENT_R)
            .map(([k, r]) => `<button class="chip${k === tipo ? ' on' : ''}" data-a="entext" data-i="${k}">${r.n}</button>`)
            .join('')}</div>`
        : t.modo === 'atras'
          ? `<div class="entnota">Te quedó pendiente: si lo haces hoy cuenta igual.</div>`
          : '';
  const durs = [15, 20, 30, 40]
    .map(m => `<button class="${m === dur ? 'on' : ''}" data-a="entdur" data-i="${m}" aria-pressed="${m === dur}">${m} min</button>`)
    .join('');
  return `${entSemTira()}${entModoHTML()}<div class="enthero">${entPortHTML(badge)}
    <div class="entb"><div class="enttit"><small>${esc(R.s)}${s.fase ? ` · Semana ${s.semB} de 4 · ${s.fase}` : ''}</small><h3>${esc(R.n)}</h3><div class="entmeta">${s.min} min · ${s.nEj} ejercicios${s.rondas > 1 ? ` · ${s.rondas} rondas` : ''}</div></div>
    ${(() => {
      const k = entCoach(hoy);
      return k ? `<div class="entcoach">${I(k.ic, 'sm')}<span>${esc(k.t)}</span></div>` : '';
    })()}${entMatHTML(s.mat)}${s.semB === 4 && s.fase ? '<div class="entnota">Semana suave: algo menos de esfuerzo para recuperar y empezar el siguiente bloque con más fuerza.</div>' : ''}${nota}
    <div class="seg entdur" role="group" aria-label="Duración">${durs}</div>
    <button class="entgo" data-a="entgo" data-i="${tipo}|${d}">${I('play', 'fill')} ${t.modo === 'descanso' ? 'ENTRENAR HOY' : 'EMPEZAR'}</button>
    <div id="entrut">${entRutHTML(
      s.pasos
        .filter(p => p.k === 'pri' && p.r === 1)
        .map(p => ({ e: p.e, n: s.rondas || 1, t: entValTxt(p) + (s.rondas > 1 ? ` · ${s.rondas} rondas` : ''), i: `${p.e}|${tipo}|${d}` }))
    )}</div>
    <button class="link entver" data-a="entver" data-i="${tipo}|${d}">Ver los detalles de la rutina</button>${extra ? '' : entMovBtn(d, 'link entver mu', 'Mover a otro día')}</div></div>
    ${entMasHTML()}`;
}

/* ---------- Con Fibra (js/entreno-fibra.js) ---------- */
const entFibu = () => (S.entreno || {}).fibu || {},
  entFibModo = () => entFibOn() && !!entFibu().m;
// Interruptor «Mi plan / Con Fibra» y la portada: el mismo dibujo, sin el equipo o con él.
function entModoHTML() {
  if (!entFibOn()) return '';
  const m = entFibModo(),
    b = (v, t) =>
      `<button type="button" class="${m === !!v ? 'on' : ''}" data-a="entmodo" data-i="${v}" aria-pressed="${m === !!v}">${t}</button>`;
  return `<div class="entsw${m ? ' fib' : ''}" role="group" aria-label="¿Cómo entrenas hoy?">${b('', 'Mi plan')}${b('1', 'Con Fibra')}</div>`;
}
const entPortHTML = badge =>
  `<div class="entfig entport${entFibModo() ? ' fib' : ''}">${edCaja('', ` data-ej="${entFibModo() ? 'fb-sentadilla' : 'sentadilla'}" data-plano`)}${badge ? `<span class="entbadge">${badge}</span>` : ''}</div>`;
// Gomas y kg de un ejercicio (se actualizan solos al cambiarlas).
const entGomSpan = e => `<span data-gom="${e.id}">${entGomTxt(e)} <b class="entkg">${entKgTxt(e)}</b></span>`;
// Botones para poner o quitar gomas.
const entGomHTML = e =>
  `<div class="entgom"><button type="button" data-a="entgom" data-i="${e.id}|-1" aria-label="Quitar una goma">${I('minus')}</button><div aria-live="polite">${entGomSpan(e)}</div><button type="button" data-a="entgom" data-i="${e.id}|1" aria-label="Poner una goma más">${I('plus')}</button></div>`;
function entFibHeroHTML() {
  const dur = entDurV || entCfg().dur,
    s = entFibSesion(entFibu().r, dur),
    durs = [15, 20, 30, 40]
      .map(m => `<button class="${m === dur ? 'on' : ''}" data-a="entdur" data-i="${m}" aria-pressed="${m === dur}">${m} min</button>`)
      .join('');
  return `<div class="enthero">${entPortHTML(s.sub === 'Solo plataforma' ? '' : s.sub)}
    <div class="entb"><div class="enttit"><h3>${s.t}</h3><div class="entmeta">Unos ${s.min} min · ${s.nEj} ejercicios · ${s.ns} series</div></div>
    <div class="entruts" role="group" aria-label="Rutina">${Object.entries(ENT_FR)
      .map(
        ([k, r]) =>
          `<button type="button" class="${k === s.fib ? 'on' : ''}" data-a="entfibr" data-i="${k}" aria-pressed="${k === s.fib}">${entMapa(entZonasDe(r.ej.map(x => x[0])).V)}<span>${r.n}</span></button>`
      )
      .join('')}</div>
    <div class="seg entdur" role="group" aria-label="Duración">${durs}</div>
    <button class="entgo" data-a="entfibgo">${I('play', 'fill')} EMPEZAR</button>
    <div id="entrut">${entRutHTML(
      s.L.map(({ e, v, ns }) => ({ e: e.id, n: ns, t: `${ns} × ${v}${e.f === 'l' ? ' por lado' : ''} · ${entGomSpan(e)}`, i: e.id }))
    )}</div>
    <button class="link entver" data-a="entfibl">Ver todos los ejercicios con Fibra</button><div class="entnota">Los kg son aproximados y con la goma estirada del todo: al empezar cada repetición notas más o menos la mitad. Toca la miniatura para verla en movimiento, o el ejercicio para ver cómo se hace y cambiar las gomas.</div></div></div>
    <div class="entmasl">${entMasFila('list-checks', 'entlib', 'f', 'Entreno libre con Fibra', 'Elige tú los ejercicios')}</div>`;
}

/* ---------- Más entrenos: una línea por tipo; al tocarla se abre su lista ---------- */
const entMasFila = (ic, a, i, t, n) =>
  `<button class="entmas" data-a="${a}" data-i="${i}"><span class="entpli">${I(ic, 'sm')}</span><span><b>${t}</b><small>${n}</small></span>${I('chevron-right', 'sm')}</button>`;
function entMasHTML() {
  return `<div class="entmasl">${Object.entries(ENT_RAPG)
    .map(([k, g]) => entMasFila(g.ic, 'entrapl', k, g.n, g.c))
    .join('')}${entMasFila('list-checks', 'entlib', '', 'Entreno libre', 'Elige tú los ejercicios')}</div>`;
}

/* ---------- Mi progreso: resumen, calendario del mes y minutos por semana ---------- */
function entStatsHTML() {
  const H = entHechos(),
    hoy = TD();
  if (!H.length) return '';
  const lun = entLun(hoy),
    W = [...Array(8)].map((_, i) => {
      const l = entMas(lun, (i - 7) * 7),
        f = entMas(l, 6),
        hs = H.filter(h => h.d >= l && h.d <= f);
      return { l, n: hs.length, m: hs.length ? entMin(hs.reduce((a, h) => a + (h.seg || 0), 0)) : 0 };
    }),
    mx = Math.max(10, ...W.map(w => w.m));
  const barras = W.map(
    (w, i) =>
      `<div class="entbw${i === 7 ? ' cur' : ''}" title="Semana del ${+w.l.slice(8)}/${+w.l.slice(5, 7)}: ${w.n} ${w.n === 1 ? 'entreno' : 'entrenos'}, ${w.m} min"><span class="entbv">${w.m || ''}</span><i style="height:${w.m ? Math.max(4, (w.m / mx) * 100) : 0}%"></i><small>${+w.l.slice(8)}/${+w.l.slice(5, 7)}</small></div>`
  ).join('');
  return `${entSemResHTML(hoy)}${entMusSemHTML(hoy)}<div class="entpleg">${entPleg('bas', 'Ejercicios base', entBasesHTML(hoy))}${entPleg(
    'min',
    'Minutos por semana',
    `<div class="entbars" role="img" aria-label="Minutos entrenados en las últimas 8 semanas: ${W.map(w => w.m).join(', ')}">${barras}</div>`
  )}${entPleg('his', 'Historial', `<div id="enthis">${entHistHTML()}</div>`)}</div>`;
}
// Apartado plegado de «Mi progreso» (se recuerda abierto mientras no se cierre el panel).
const entAb = {};
document.addEventListener(
  'toggle',
  ev => {
    const d = ev.target;
    if (!d.matches || !d.matches('.entdet[data-ab]')) return;
    entAb[d.dataset.ab] = d.open;
    if (d.open) edVivos(d);
  },
  true
);
const entPleg = (k, t, h) =>
  h
    ? `<details class="entdet"${entAb[k] ? ' open' : ''} data-ab="${k}"><summary><b>${t}</b>${I('chevron-down', 'sm')}</summary><div>${h}</div></details>`
    : '';

/* ---------- Esta semana comparada con la anterior ---------- */
function entSemResHTML(hoy = TD()) {
  const lun = entLun(hoy),
    c = entCfg(),
    sem = l => {
      const fin = entMas(l, 6),
        hs = entHechos().filter(h => h.d >= l && h.d <= fin && h.ok !== false),
        S0 = entSemana(l, hoy);
      return { hs, n: S0.hechos, p: S0.plan.length, min: entMin(hs.reduce((a, h) => a + (h.seg || 0), 0)) };
    },
    a = sem(lun),
    b = sem(entMas(lun, -7));
  if (!a.hs.length && !b.hs.length) return '';
  const dif = a.min - b.min,
    sen = Object.keys(ENT_SEN)
      .map(k => [k, a.hs.filter(h => h.sen === k).length])
      .filter(([, n]) => n),
    cel = (v, k, cmp) => `<div><b>${v}</b><span>${k}</span><small>${cmp}</small></div>`;
  const falta =
    c.foco === 'full' && a.hs.length ? Object.keys(ENT_G).filter(g => g !== 'mov' && !a.hs.some(h => (h.g || []).includes(g))) : [];
  const lista = L => (L.length > 1 ? L.slice(0, -1).join(', ') + ' y ' + L[L.length - 1] : L[0] || '');
  return `<div class="entsec">Esta semana</div><div class="entres">${cel(
    a.p ? `${a.n}/${a.p}` : a.hs.length,
    'Entrenos',
    b.p ? `Semana pasada: ${b.n}/${b.p}` : `Semana pasada: ${b.hs.length}`
  )}${cel(a.min, 'Minutos', b.hs.length ? (dif > 0 ? `${dif} más que la pasada` : dif < 0 ? `${-dif} menos que la pasada` : 'Igual que la pasada') : 'Semana pasada: 0')}${
    sen.length
      ? cel(
          ENT_SEN[sen.reduce((m, x) => (x[1] > m[1] ? x : m))[0]],
          'Sensación',
          sen.map(([k, n]) => `${n} ${ENT_SEN[k].toLowerCase()}`).join(' · ')
        )
      : ''
  }</div>${falta.length ? `<p class="mu entfalta">Aún no has trabajado esta semana: ${lista(falta.map(g => ENT_G[g][0].toLowerCase()))}.</p>` : ''}`;
}

/* ---------- Ejercicios base: cómo vas en cada uno durante el bloque ---------- */
const entUd = f => (f === 'r' ? ' rep.' : f === 'l' ? ' por lado' : f === 'lt' ? ' s por lado' : ' s');
function entBasesHTML(hoy = TD()) {
  const c = entCfg(),
    lun = entLun(hoy),
    ini = entIniBloque(lun, c),
    ids = entBasesSemana(hoy, c);
  if (!ids.length) return '';
  const fila = id => {
    const e = entEj(id);
    if (!e) return '';
    const H = entHistEj(id).filter(x => x.d >= ini),
      OK = H.filter(x => x.ok),
      ult = H.slice(-8),
      mx = Math.max(1, ...ult.map(x => x.v));
    let txt = 'Aún no lo has hecho en este bloque',
      dif = '';
    if (OK.length) {
      const p = OK[0],
        u = OK[OK.length - 1],
        d = u.f === p.f ? u.v - p.v : 0;
      txt =
        OK.length > 1
          ? u.f === p.f
            ? `De ${p.v} a ${u.v}${entUd(u.f)}`
            : `Ahora ${u.v}${entUd(u.f)}`
          : `Primera vez: ${u.v}${entUd(u.f)}`;
      if (OK.length > 1) dif = `<span class="entdif${d > 0 ? ' up' : ''}">${d > 0 ? '+' + d : d < 0 ? '−' + -d : '='}</span>`;
    } else if (H.length) txt = 'Aún sin completar todas las series';
    const barras = ult.length
      ? `<span class="entspk" role="img" aria-label="Últimas veces: ${ult.map(x => x.v + (x.ok ? '' : ' (incompleto)')).join(', ')}">${ult
          .map(
            x =>
              `<i class="${x.ok ? '' : 'med'}" style="height:${Math.max(18, (x.v / mx) * 100)}%" title="${+x.d.slice(8)}/${+x.d.slice(5, 7)}: ${x.v}${entUd(x.f)}${x.ok ? '' : ' (incompleto)'}"></i>`
          )
          .join('')}</span>`
      : '';
    return `<li class="entbr" data-a="entej" data-i="${id}" role="button" tabindex="0"><span class="entbrf">${edCaja('mini', ` data-ej="${id}" data-quieto`)}</span><div><b>${esc(e.n)}</b><small>${txt}</small></div>${barras}${dif}</li>`;
  };
  return `<p class="mu entbrn">Bloque del ${+ini.slice(8)}/${+ini.slice(5, 7)} al ${+entMas(ini, 27).slice(8)}/${+entMas(ini, 27).slice(5, 7)}. ${entSemBloque(lun, c) === 4 ? 'Esta semana es suave: es normal que las cantidades bajen un poco.' : 'Se repiten las 4 semanas del bloque para que veas si vas a más.'}</p>
  <ul class="entbrs">${ids.slice(0, 4).map(fila).join('')}</ul>${
    ids.length > 4
      ? `<details class="entbrm"><summary>Ver los ${ids.length} ejercicios base</summary><ul class="entbrs">${ids.slice(4).map(fila).join('')}</ul></details>`
      : ''
  }`;
}

/* ---------- Historial (calendario del mes) ---------- */
function entHistHTML() {
  const hoy = TD(),
    m = entMesV || hoy.slice(0, 7),
    [y, mm] = m.split('-').map(Number),
    ini = m + '-01',
    nd = new Date(y, mm, 0).getDate(),
    pad = entDow(ini),
    H = entHechos(),
    porDia = {};
  H.forEach(h => (porDia[h.d] = porDia[h.d] || []).push(h));
  const plan = {};
  for (let l = entLun(ini); l <= m + '-' + nd; l = entMas(l, 7)) entPlan(l).forEach(p => (plan[p.d] = p));
  const celdas =
    [...Array(pad)].map(() => '<span></span>').join('') +
    [...Array(nd)]
      .map((_, i) => {
        const d = m + '-' + String(i + 1).padStart(2, '0'),
          hs = porDia[d] || [],
          ok = hs.some(h => h.ok !== false),
          med = !ok && hs.length,
          prev = !hs.length && plan[d] && d >= hoy;
        const cls = ok ? 'ok' : med ? 'med' : prev ? 'prev' : '';
        return `<button class="entc ${cls}${d === hoy ? ' hoy' : ''}${d === entDiaV ? ' sel' : ''}" data-a="entdia" data-i="${d}" aria-label="${+d.slice(8)}${ok ? ', entrenado' : prev ? ', previsto' : ''}">${ok ? I('check', 'sm') : i + 1}</button>`;
      })
      .join('');
  const mesN = cap(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(y, mm - 1, 1)));
  const sel = entDiaV && entDiaV.startsWith(m) ? porDia[entDiaV] || [] : null;
  const det = sel
    ? sel.length
      ? sel
          .map(
            h =>
              `<li class="entli"><span class="entpli">${I(h.ok === false ? 'clock' : 'check', 'sm')}</span><div><b>${esc(entNom(h))}</b><span class="mu">${entMin(h.seg)} min · ${entNumEj(h)} ${entNumEj(h) === 1 ? 'ejercicio' : 'ejercicios'}${h.ok === false ? ' · A medias' : ''}</span><div class="entz">${(
                h.g || []
              )
                .filter(g => ENT_G[g])
                .map(entChipG)
                .join(
                  ''
                )}</div></div><button class="ib" data-a="entborra" data-i="${esc(h.id)}" aria-label="Borrar este entreno" title="Borrar">${I('x', 'sm')}</button></li>`
          )
          .join('')
      : `<li class="mu entli0">${cap(entCuando(entDiaV, hoy))}: sin entrenos${plan[entDiaV] && entDiaV >= hoy ? ' · Previsto: ' + ENT_R[plan[entDiaV].tipo].n : ''}.</li>`
    : '';
  return `<div class="enthm"><button class="ib" data-a="entmes" data-i="-1" aria-label="Mes anterior">${I('chevron-left')}</button><b>${mesN}</b><button class="ib" data-a="entmes" data-i="1" aria-label="Mes siguiente">${I('chevron-right')}</button></div>
  <div class="entcal">${ENT_DL.map(l => `<small>${l}</small>`).join('')}${celdas}</div>
  <div class="entley"><span><i class="ok"></i>Hecho</span><span><i class="med"></i>A medias</span><span><i class="prev"></i>Previsto</span></div>
  ${det ? `<ul class="entlis">${det}</ul>` : ''}`;
}

/* Paneles de la pestaña Entreno (los pinta vSalud). */
function entPaneles() {
  entDatos();
  setTimeout(() => edVivos());
  const st = entStatsHTML();
  return {
    ent: panel('salud', 'ent', `${I('dumbbell')} Mi entrenamiento`, `<div id="entho">${entHeroHTML()}</div>`, 'wide'),
    eprog: panel(
      'salud',
      'eprog',
      `${I('trending-up')} Mi progreso`,
      `${st || `<p class="mu entvac">Cuando termines tu primer entreno, aquí verás tus días, minutos y zonas trabajadas.</p>`}`
    )
  };
}

/* ---------- Unión con Actividad ----------
   Cada entreno hecho entra en HLE como un entreno más (id «e:…»), salvo que el reloj ya tenga uno a la misma hora:
   entonces ese entreno del reloj lleva el del panel (e._ent). Se puede llamar varias veces (quita lo que puso antes). */
function entUnir() {
  if (!HLE) return;
  HLE = HLE.filter(e => !String(e.id).startsWith('e:'));
  HLE.forEach(e => delete e._ent);
  const ms = s => new Date(s).getTime();
  entHechos()
    // Los entrenos a medias también cuentan, con el tiempo que se entrenó de verdad (si es al menos un minuto).
    .filter(h => h.at && (h.ok !== false || (h.seg || 0) >= 60))
    .forEach(h => {
      const a = ms(h.at),
        b = h.fin ? ms(h.fin) : a + (h.seg || 0) * 1000;
      const rel = HLE.find(e => {
        if (!e.start_at || e._ent) return false;
        const c = ms(e.start_at),
          d = e.end_at ? ms(e.end_at) : c + (e.dur_min || 0) * 60000;
        return (Math.min(b, d) - Math.max(a, c)) / (Math.min(b - a, d - c) || 1) > 0.5;
      });
      if (rel) rel._ent = h;
      else
        HLE.push({
          id: 'e:' + h.id,
          _solo: 1,
          _ent: h,
          day: h.d,
          start_at: h.at,
          end_at: h.fin || null,
          type: 'STRENGTH_TRAINING',
          name: entNom(h) + (h.ok === false ? ' · A medias' : ''),
          dur_min: entMin(h.seg),
          kcal: null,
          dist_m: null,
          avg_hr: null,
          steps: null,
          det: null
        });
    });
  HLE.sort((x, y) => (x.start_at < y.start_at ? 1 : -1));
}
