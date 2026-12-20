'use strict';
/* ---------- Salud → Entreno: el entrenador ----------
   Cuatro paneles: «Mi entrenamiento» (el de hoy y el botón de empezar), «Mi semana» (plan de lunes a domingo con
   los hechos en verde), «Estadísticas» y «Historial» (calendario del mes). Los datos y las rutinas están en
   js/entreno-datos.js; el reproductor guiado y las ventanas, en js/acciones-entreno.js.
   Los entrenos hechos también entran en Actividad como un entreno más (entUnir): cuentan para el objetivo de la semana. */
const ENT_DL = ['L', 'M', 'X', 'J', 'V', 'S', 'D'],
  ENT_DN = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
let entDurV = null, // duración elegida en la tarjeta de hoy (sin guardar)
  entExtra = 'MO', // rutina elegida para un entreno extra
  entMesV = null, // mes que se ve en el historial ('AAAA-MM')
  entDiaV = null; // día tocado en el historial

const entMin = s => Math.max(1, Math.round((s || 0) / 60));
const entChipG = g => `<span class="entg" style="--c:${ENT_G[g][1]}">${ENT_G[g][0]}</span>`;
const entDiaN = d => ENT_DN[entDow(d)];
// Texto de un día respecto a hoy: «Hoy», «Mañana», «El viernes», «El lunes 21».
function entCuando(d, hoy = TD()) {
  const k = dd(d, hoy);
  if (k === 0) return 'Hoy';
  if (k === 1) return 'Mañana';
  if (k === -1) return 'Ayer';
  return 'El ' + entDiaN(d) + (Math.abs(k) > 6 ? ' ' + +d.slice(8) : '');
}

/* ---------- Mi entrenamiento ---------- */
function entHeroHTML() {
  const c = entCfg(),
    hoy = TD(),
    run = typeof entRunLeer === 'function' ? entRunLeer() : null;
  if (run) {
    const p = run.pasos[run.i] || {},
      hechos = run.pasos.filter((x, j) => j < run.i && x.e && x.k !== 'des' && x.k !== 'prep').length,
      tot = run.pasos.filter(x => x.e && x.k !== 'des' && x.k !== 'prep').length;
    return `<div class="enth"><div class="entfig">${edCaja('', ` data-ej="${esc(p.e || run.foto)}"`)}<span class="entbadge">${I('timer', 'sm')} A medias</span></div>
    <div class="entb"><div class="entsub">${esc(ENT_R[run.tipo] ? ENT_R[run.tipo].s : '')}</div><h3 class="entt">${esc(run.n)}</h3>
    <div class="entmeta"><span>${hechos} de ${tot} ejercicios</span><span>${entMin(run.act)} min hechos</span></div>
    <div class="entbar"><i style="width:${Math.round((hechos / Math.max(1, tot)) * 100)}%"></i></div>
    <button class="entgo" data-a="entsigue">${I('play', 'fill')} CONTINUAR ENTRENAMIENTO</button>
    <button class="link entver mu" data-a="entdesc">Descartar este entreno</button></div></div>`;
  }
  const t = entToca(hoy),
    extra = t.modo === 'hecha',
    tipo = extra ? entExtra : t.p.tipo,
    d = extra ? hoy : t.p.d,
    dur = entDurV || c.dur,
    s = entSesion(tipo, { dur, d: extra ? hoy : t.p.d }),
    R = ENT_R[tipo];
  const badge = {
    hoy: `${I('calendar-check', 'sm')} Hoy · ${cap(entDiaN(hoy))}`,
    atras: `${I('clock', 'sm')} Pendiente del ${entDiaN(d)}`,
    descanso: `${I('moon', 'sm')} Hoy toca descanso`,
    hecha: `${I('check', 'sm')} ¡Semana completada!`
  }[t.modo];
  const nota =
    t.modo === 'descanso'
      ? `<div class="entnota">${cap(entCuando(d))} toca este entreno. Descansar también es parte del plan, pero si te apetece puedes hacerlo hoy.</div>`
      : t.modo === 'hecha'
        ? `<div class="entnota">Ya has hecho todos los entrenos de esta semana. Si quieres uno más, elige cuál:</div><div class="entext">${Object.entries(
            ENT_R
          )
            .map(([k, r]) => `<button class="chip${k === tipo ? ' on' : ''}" data-a="entext" data-i="${k}">${r.n}</button>`)
            .join('')}</div>`
        : t.modo === 'atras'
          ? `<div class="entnota">Te quedó pendiente. Puedes hacerlo hoy y cuenta igual para la semana.</div>`
          : '';
  const durs = [10, 15, 20, 30]
    .map(m => `<button class="${m === dur ? 'on' : ''}" data-a="entdur" data-i="${m}" aria-pressed="${m === dur}">${m} min</button>`)
    .join('');
  return `<div class="enth"><div class="entfig">${edCaja('', ` data-ej="${esc(s.foto)}"`)}<span class="entbadge">${badge}</span></div>
    <div class="entb"><div class="entsub">${esc(R.s)} · Semana ${s.semB} de 4</div><h3 class="entt">${esc(R.n)}</h3>
    <div class="entmeta"><span>${I('clock', 'sm')} ${s.min} min</span><span>${I('dumbbell', 'sm')} ${s.nEj} ejercicios${s.rondas > 1 ? ' × ' + s.rondas + ' rondas' : ''}</span><span>${ENT_NIV[c.niv - 1]}</span></div>
    <div class="entz">${s.g.map(entChipG).join('')}</div>${nota}
    <div class="seg entdur" role="group" aria-label="Duración">${durs}</div>
    <button class="entgo" data-a="entgo" data-i="${tipo}|${d}">${t.modo === 'descanso' ? 'ENTRENAR HOY IGUALMENTE' : t.modo === 'hecha' ? 'EMPEZAR ENTRENO EXTRA' : 'EMPEZAR ENTRENAMIENTO'}</button>
    <button class="link entver" data-a="entver" data-i="${tipo}|${d}">Ver los ejercicios</button></div></div>`;
}

/* ---------- Mi semana ---------- */
function entSemanaHTML() {
  const c = entCfg(),
    hoy = TD(),
    lun = entLun(hoy),
    sem = entSemana(lun, hoy),
    F = ENT_FOCO[c.foco],
    semB = entSemBloque(lun, c),
    porDia = {};
  sem.plan.forEach(p => (porDia[p.d] = p));
  const extraDia = d => sem.extra.filter(h => h.d === d);
  const cols = ENT_DL.map((l, i) => {
    const d = entMas(lun, i),
      p = porDia[d],
      ex = extraDia(d),
      hecho = (p && p.h && p.h.d === d) || ex.length || sem.plan.some(x => x.h && x.h.d === d),
      cls = hecho ? 'ok' : p ? (p.est === 'atras' ? 'atras' : 'plan') : 'desc',
      ic = hecho ? I('check') : p ? (/^F/.test(p.tipo) ? `<b>${p.tipo[1]}</b>` : I(ENT_R[p.tipo].ic, 'sm')) : '';
    const tit = p
      ? `${cap(ENT_DN[i])}: ${ENT_R[p.tipo].n}${p.h ? ' (hecho)' : ''}`
      : `${cap(ENT_DN[i])}: ${hecho ? 'Entreno extra' : 'Descanso'}`;
    return `<button class="entd ${cls}${d === hoy ? ' hoy' : ''}" data-a="${p ? 'entver' : 'entnada'}" data-i="${p ? p.tipo + '|' + d : ''}" aria-label="${esc(tit)}" title="${esc(tit)}"><small>${l}</small><span>${ic}</span></button>`;
  }).join('');
  const filas = sem.plan
    .map(p => {
      const R = ENT_R[p.tipo],
        est = p.h
          ? `<span class="entok">${I('check', 'sm')} Hecho${p.h.d !== p.d ? ' el ' + entDiaN(p.h.d) : ''}</span>`
          : p.est === 'hoy'
            ? '<span class="enthoy">Hoy</span>'
            : p.est === 'atras'
              ? '<span class="entatr">Pendiente</span>'
              : `<span class="mu">${entCuando(p.d, hoy)}</span>`;
      return `<li class="entpl${p.h ? ' ok' : ''}" data-a="entver" data-i="${p.tipo}|${p.d}" role="button" tabindex="0"><span class="entpli">${I(R.ic, 'sm')}</span><div><small>${cap(entDiaN(p.d))}</small><b>${esc(R.n)}</b></div>${est}</li>`;
    })
    .join('');
  const n = sem.plan.length,
    r = entRacha(hoy),
    seg = [...Array(n)].map((_, i) => `<i class="${i < sem.hechos ? 'ok' : ''}"></i>`).join('');
  return `<div class="entsl"><div><b>${c.dsem.length} días · ${esc(F.n)}</b><span class="mu">${ENT_NIV[c.niv - 1]} · Semana ${semB} de 4</span></div><button class="btn ghost sm" data-a="entcfg">${I('settings', 'sm')} Plan</button></div>
  <div class="entwk">${cols}</div>
  <div class="fobjl${sem.hechos >= n ? ' ok' : ''}"><div class="fobjt"><b>${sem.hechos} de ${n} entrenos</b><span class="${sem.hechos >= n ? 'okt' : ''}">${sem.hechos >= n ? I('check', 'sm') + ' ¡Semana cumplida!' : 'Esta semana'}</span></div><div class="fobjseg">${seg}</div>${r > 1 || (r === 1 && sem.hechos >= n) ? `<div class="fobjrr"><span class="fobjr">${I('flame', 'sm')} ${r} ${r === 1 ? 'semana' : 'semanas seguidas'}</span></div>` : ''}</div>
  <ul class="entpls">${filas}</ul>${sem.extra.length ? `<div class="mu entxx">${I('sparkles', 'sm')} Y ${sem.extra.length === 1 ? 'un entreno extra' : sem.extra.length + ' entrenos extra'} esta semana.</div>` : ''}`;
}

/* ---------- Estadísticas ---------- */
function entStatsHTML() {
  const H = entHechos(),
    hoy = TD(),
    mes = hoy.slice(0, 7);
  if (!H.length) return empty('Cuando termines tu primer entreno, aquí verás tus días entrenados, los minutos y las zonas que trabajas.');
  const HM = H.filter(h => h.d.startsWith(mes)),
    dias = new Set(HM.map(h => h.d)).size,
    min = entMin(HM.reduce((a, h) => a + (h.seg || 0), 0)),
    ej = HM.reduce((a, h) => a + (h.ej || 0), 0),
    r = entRacha(hoy);
  const tile = (v, k, sub) => `<div class="entst"><b>${v}</b><span>${k}</span>${sub ? `<small>${sub}</small>` : ''}</div>`;
  // Minutos de las últimas 8 semanas (una barra por semana; la actual, más marcada).
  const lun = entLun(hoy),
    W = [...Array(8)].map((_, i) => {
      const l = entMas(lun, (i - 7) * 7),
        f = entMas(l, 6),
        hs = H.filter(h => h.d >= l && h.d <= f);
      return { l, n: hs.length, m: entMin(hs.reduce((a, h) => a + (h.seg || 0), 0)) * (hs.length ? 1 : 0) };
    }),
    mx = Math.max(10, ...W.map(w => w.m));
  const barras = W.map(
    (w, i) =>
      `<div class="entbw${i === 7 ? ' cur' : ''}" title="Semana del ${+w.l.slice(8)}/${+w.l.slice(5, 7)}: ${w.n} ${w.n === 1 ? 'entreno' : 'entrenos'}, ${w.m} min"><span class="entbv">${w.m || ''}</span><i style="height:${w.m ? Math.max(4, (w.m / mx) * 100) : 0}%"></i><small>${+w.l.slice(8)}/${+w.l.slice(5, 7)}</small></div>`
  ).join('');
  // Zonas trabajadas en los últimos 30 días (cuántos entrenos han tocado cada una).
  const d30 = entMas(hoy, -29),
    Z = Object.keys(ENT_G)
      .map(g => [g, H.filter(h => h.d >= d30 && (h.g || []).includes(g)).length])
      .filter(([, n]) => n),
    zmx = Math.max(1, ...Z.map(([, n]) => n));
  const zonas = Z.sort((a, b) => b[1] - a[1])
    .map(
      ([g, n]) =>
        `<div class="entzr" title="${ENT_G[g][0]}: ${n} ${n === 1 ? 'entreno' : 'entrenos'}"><span>${ENT_G[g][0]}</span><div><i style="width:${(n / zmx) * 100}%"></i></div><b>${n}</b></div>`
    )
    .join('');
  return `<div class="entsts">${tile(dias, dias === 1 ? 'Día entrenado' : 'Días entrenados', 'Este mes')}${tile(min, 'Minutos', 'Este mes')}${tile(ej, 'Ejercicios', 'Este mes')}${tile(r, r === 1 ? 'Semana seguida' : 'Semanas seguidas', 'Cumpliendo el plan')}</div>
  <div class="entsec">Minutos por semana</div><div class="entbars" role="img" aria-label="Minutos entrenados en las últimas 8 semanas: ${W.map(w => w.m).join(', ')}">${barras}</div>
  ${zonas ? `<div class="entsec">Zonas trabajadas · Últimos 30 días</div><div class="entzs">${zonas}</div>` : ''}`;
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
              `<li class="entli"><span class="entpli">${I(h.ok === false ? 'clock' : 'check', 'sm')}</span><div><b>${esc(h.n || 'Entreno')}</b><span class="mu">${entMin(h.seg)} min · ${h.ej || 0} ejercicios${h.ok === false ? ' · A medias' : ''}</span><div class="entz">${(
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
  return {
    ent: panel('salud', 'ent', `${I('dumbbell')} Mi entrenamiento`, `<div id="entho">${entHeroHTML()}</div>`, 'wide'),
    esem: panel('salud', 'esem', `${I('calendar-days')} Mi semana`, entSemanaHTML()),
    eest: panel('salud', 'eest', `${I('trending-up')} Estadísticas`, entStatsHTML()),
    ehis: panel('salud', 'ehis', `${I('calendar-check')} Historial`, `<div id="enthis">${entHistHTML()}</div>`)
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
    .filter(h => h.at && h.ok !== false)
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
          name: h.n,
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
