'use strict';
/* Sección «Mi día»: versión mínima. Portada (fecha, saludo y tiempo), «Lo próximo», el calendario
   con los próximos días y accesos a las secciones. Facturas y gasto se ven en su sección. */
/* ---------- vistas ---------- */
let gOff = 0; // meses hacia atrás en «Gasto del mes» (acción 'gm'; no se guarda)
/* Tiempo de la portada (Open-Meteo, gratis y sin clave) de la ciudad elegida en Ajustes (S.wx = {n, lat, lon}, va con tus datos).
   Se guarda 30 minutos en este dispositivo; al llegar uno nuevo se cambia solo ese trozo, sin repintar la sección. */
const WX = 'ldb-wx',
  WXLOC = 'ldb-wxloc',
  WXMIN = 30 * 60 * 1000;
/* Con «Mi ubicación» (S.wxAuto) el tiempo es el de donde está este dispositivo: se guarda solo aquí (ldb-wxloc = {n, lat, lon, t},
   redondeada a ~1 km) para que el móvil y el ordenador no se pisen. Si aún no se sabe o no hay permiso, la ciudad elegida (S.wx). */
const wxGeoGet = () => {
  try {
    const l = JSON.parse(localStorage.getItem(WXLOC));
    return l && l.lat != null ? l : null;
  } catch (e) {
    return null;
  }
};
const wxLoc = () => (S.wxAuto && wxGeoGet()) || S.wx || null;
/* Pide la ubicación (como mucho cada 30 min) y el nombre del sitio (OpenStreetMap); si cambia, recarga el tiempo.
   force: al activarlo en Ajustes (avisa si no hay permiso). */
function wxGeo(force) {
  const l = wxGeoGet();
  if (!S.wxAuto || !navigator.geolocation || wxGeo.on || (!force && l && Date.now() - l.t < WXMIN)) return;
  wxGeo.on = 1;
  navigator.geolocation.getCurrentPosition(
    p => {
      const lat = +p.coords.latitude.toFixed(2),
        lon = +p.coords.longitude.toFixed(2),
        fin = n => {
          wxGeo.on = 0;
          wxGeo.err = 0;
          try {
            localStorage.setItem(WXLOC, JSON.stringify({ n, lat, lon, t: Date.now() }));
          } catch (e) {}
          if (force) render();
          else {
            const e = document.getElementById('hwx');
            if (e) e.innerHTML = wxHTML();
          }
          wxLoad();
        };
      if (l && l.lat === lat && l.lon === lon && l.n) return fin(l.n);
      fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=es&lat=${lat}&lon=${lon}`)
        .then(r => r.json())
        .then(j => {
          const a = j.address || {};
          fin(a.city || a.town || a.village || a.municipality || j.name || 'Mi ubicación');
        })
        .catch(() => fin('Mi ubicación'));
    },
    e => {
      wxGeo.on = 0;
      wxGeo.err = 1;
      if (force) {
        render();
        toast(
          e.code === 1
            ? 'No hay permiso para saber tu ubicación: actívalo en los ajustes del navegador'
            : 'No puedo saber dónde estás ahora: inténtalo más tarde'
        );
      }
    },
    { maximumAge: WXMIN, timeout: 20000 }
  );
}
const wxCache = () => {
  try {
    const c = JSON.parse(localStorage.getItem(WX)),
      w = wxLoc();
    return c && w && c.k === w.lat + ',' + w.lon ? c : null;
  } catch (e) {
    return null;
  }
};
/* Código del tiempo (WMO) → texto e icono; de noche, luna en lugar de sol. */
const wxTxt = (c, day) =>
  c >= 95
    ? ['Tormenta', 'cloud-lightning']
    : c >= 85
      ? ['Chubascos de nieve', 'cloud-snow']
      : c >= 80
        ? ['Chubascos', 'cloud-rain']
        : c >= 71
          ? ['Nieve', 'cloud-snow']
          : c >= 61
            ? ['Lluvia', 'cloud-rain']
            : c >= 51
              ? ['Llovizna', 'cloud-drizzle']
              : c >= 45
                ? ['Niebla', 'cloud-fog']
                : c === 3
                  ? ['Nublado', 'cloud']
                  : c === 2
                    ? ['Algo nuboso', day ? 'cloud-sun' : 'cloud-moon']
                    : [c === 1 ? 'Casi despejado' : 'Despejado', day ? 'sun' : 'moon'];
function wxHTML() {
  const W = wxLoc();
  if (!W && S.wxAuto && navigator.geolocation && !wxGeo.err)
    return `<div class="hwx"><span class="hwt">${I('map-pin', 'sm')} Buscando dónde estás…</span></div>`;
  if (!W) return `<button class="hwxadd" data-a="wxc">${I('cloud-sun', 'sm')} Elige tu ciudad para ver el tiempo</button>`;
  const c = wxCache();
  if (!c) return `<div class="hwx"><span class="hwt">${esc(W.n)}</span></div>`;
  // Temperatura grande, el cielo y la ciudad, y una curva fina con la máxima de hoy y de los 3 días siguientes, con la mínima justo debajo de cada bolita
  // (cada punto sube o baja según haga más o menos calor; --y va de 0, el día más caluroso, a 1, el más fresco).
  const d = c.d,
    [t, ic] = wxTxt(d.current.weather_code, d.current.is_day),
    wd = new Intl.DateTimeFormat('es-ES', { weekday: 'short' }),
    r = Math.round;
  const mx = d.daily.temperature_2m_max.slice(0, 4).map(r),
    hi = Math.max(...mx),
    lo = Math.min(...mx),
    y = v => (hi === lo ? 0.5 : (hi - v) / (hi - lo));
  const pts = mx.map((v, j) => `${j + 0.5},${y(v).toFixed(2)}`).join(' ');
  // En el punto de cada día va el icono de su tiempo (sol, nube, lluvia…); al tocar el día se abre su ficha por horas (wxOpen, tiempo.js).
  const cols = mx
    .map((v, j) => {
      const [dt, di] = wxTxt(d.daily.weather_code[j], 1);
      return `<span style="--y:${y(v).toFixed(2)}" title="${dt}" role="button" tabindex="0" data-a="wxd" data-i="${j}" aria-label="${dt}: ver el tiempo por horas"><b>${v}°</b><i>${I(di)}</i><small>${r(d.daily.temperature_2m_min[j])}°</small><em>${j ? wd.format(new Date(d.daily.time[j] + 'T12:00')).replace('.', '') : 'hoy'}</em></span>`;
    })
    .join('');
  return `<div class="hwx" title="Tiempo en ${esc(W.n)} (Open-Meteo)"><div class="hwn"><b>${r(d.current.temperature_2m)}°</b><span class="hwt"><span>${I(ic, 'sm')}${t}</span><small>${esc(W.n)} · ${r(d.daily.temperature_2m_min[0])}° mín</small></span></div><div class="hwc"><svg viewBox="0 -.08 4 1.16" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" vector-effect="non-scaling-stroke"/></svg>${cols}</div>${wxLluvia(d)}</div>`;
}
/* Aviso de lluvia (o nieve o tormenta) para lo que queda de hoy, con las horas de la ciudad (Open-Meteo): «Lloverá de 15h
   a 20h» o, si ya llueve, hasta qué hora. Una hora cuenta si su cielo es de lluvia y la probabilidad es del 40 % o más
   (o, sin probabilidad, si caen 0,2 mm o más). Dice de qué hora a qué hora («Lloverá de 15h a 20h»). Al tocarlo se abre la ficha de hoy. */
function wxLluvia(d) {
  const h = d.hourly,
    ahora = d.current && d.current.time;
  if (!h || !h.time || !ahora) return '';
  const hoy = ahora.slice(0, 10),
    h0 = +ahora.slice(11, 13),
    moja = i => {
      const c = h.weather_code[i],
        p = (h.precipitation_probability || [])[i],
        mm = (h.precipitation || [])[i];
      return c >= 51 && (p != null ? p >= 40 : mm >= 0.2);
    };
  const hs = h.time.map((t, i) => [t, i]).filter(([t]) => t.slice(0, 10) === hoy && +t.slice(11, 13) >= h0);
  const ini = hs.find(([, i]) => moja(i));
  if (!ini) return '';
  const c = h.weather_code[ini[1]],
    nieve = (c >= 71 && c <= 77) || c === 85 || c === 86,
    [v1, v2, ic] =
      c >= 95
        ? ['Tormenta', 'Habrá tormenta', 'cloud-lightning']
        : nieve
          ? ['Nevando', 'Nevará', 'cloud-snow']
          : ['Lloviendo', 'Lloverá', 'cloud-rain'],
    hh = t => t.slice(11, 13) + 'h', // «08h», «15h»
    fin = hs.find(([t, i]) => t > ini[0] && !moja(i)); // primera hora seca después (sin ella, sigue hasta las 00h)
  const txt =
    +ini[0].slice(11, 13) === h0
      ? v1 + ' ahora · ' + (fin ? 'Hasta las ' + hh(fin[0]) : 'El resto del día')
      : v2 + ' de ' + hh(ini[0]) + ' a ' + (fin ? hh(fin[0]) : '00h') + (ic === 'cloud-rain' ? ' · Coge paraguas' : '');
  return `<div class="hwrw"><button class="hwrain" data-a="wxd" data-i="0">${I(ic, 'sm')}${txt}</button></div>`;
}
// Modelo europeo ECMWF (forzado con models=).
function wxLoad() {
  if (S.wxOff) return;
  wxGeo();
  const c = wxCache(),
    W = wxLoc();
  if (!W || S.wxOff || (c && c.d.hourly && c.d.daily.sunrise && Date.now() - c.t < WXMIN) || wxLoad.on) return;
  wxLoad.on = 1;
  const q = `https://api.open-meteo.com/v1/forecast?latitude=${W.lat}&longitude=${W.lon}&timezone=auto&forecast_days=4`;
  // El modelo europeo no da el índice UV: se pide aparte al modelo general y se junta (si falla, la ficha de UV no sale).
  Promise.all([
    fetch(
      q +
        '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,is_day,wind_speed_10m,wind_gusts_10m,wind_direction_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset&models=ecmwf_ifs025'
    ).then(r => (r.ok ? r.json() : Promise.reject(new Error('Open-Meteo → ' + r.status)))),
    fetch(q + '&hourly=uv_index')
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
  ])
    .then(([d, u]) => {
      if (u && u.hourly && d.hourly && u.hourly.time.join() === d.hourly.time.join()) d.hourly.uv_index = u.hourly.uv_index;
      return d;
    })
    .then(d => {
      try {
        localStorage.setItem(WX, JSON.stringify({ k: W.lat + ',' + W.lon, t: Date.now(), d }));
      } catch (e) {
        logErr('almacenamiento', e, 'tiempo');
      }
      const e = document.getElementById('hwx');
      if (e) e.innerHTML = wxHTML();
      wxPaint(); // si la ficha del tiempo está abierta, con los datos nuevos
    })
    .catch(e => logErr('tiempo', e))
    .finally(() => {
      wxLoad.on = 0;
      const w = wxLoc();
      if (w && (w.lat !== W.lat || w.lon !== W.lon)) wxLoad(); // la ubicación cambió mientras se pedía
    });
}
setInterval(
  () => {
    if (document.getElementById('hwx')) wxLoad();
  },
  5 * 60 * 1000
);
function vDia() {
  const now = new Date(),
    h = now.getHours(),
    g = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches',
    td = TD(),
    open = S.tasks.filter(t => !t.done);
  // Calendario: los próximos 7 días agrupados por día. Las tareas de mañana (y los cumpleaños de las dos próximas semanas) ya salen en «Lo próximo», así que aquí empiezan pasado mañana.
  const up = [
    ...open
      .filter(t => t.due && t.area !== 'Cumpleaños' && dayDiff(t.due) >= 2 && dayDiff(t.due) <= 7)
      .map(t => [t.due, t.tm || '', taskRow(t)]),
    ...[...new Set([td.slice(0, 4), addD(td, 7).slice(0, 4)])]
      .flatMap(y => holidays(+y))
      .filter(h => dayDiff(h.d) >= 1 && dayDiff(h.d) <= 7)
      .map(h => [h.d, '', holRow(h)]),
    ...S.periods.filter(p => dayDiff(p.from) >= 1 && dayDiff(p.from) <= 7).map(p => [p.from, '', perRow(p)])
  ].sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
  // Cabecera de cada día con el día de la semana (también el séptimo, que rel() daría como «En 7 d»).
  const wday = d => (dayDiff(d) === 7 ? new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(new Date(d + 'T00:00')) : rel(d));
  let lastU = '';
  const upRows = up.map(([d, , r]) => {
    const hd = d !== lastU ? `<div class="dh">${cap(wday(d))} · ${fdc(d)}</div>` : '';
    lastU = d;
    // El día ya va en su cabecera: a la derecha solo queda la hora, si tiene.
    return hd + r.replace(/(<span class="when[^>]*>)[^<]*?(\d\d:\d\d)?(<\/span>)/, (x, a, h, z) => (h ? a + h + z : ''));
  });
  // Las tareas no llevan casilla: se completan tocando su icono (con un cuadradito en la esquina que lo indica).
  // Cada aviso: [fecha, icono, título, color, id de tarea, sección, detalle]. El título va en negrita y el detalle (importe, tipo…) debajo, en gris.
  const cut = (x, sep) => {
    const i = x.indexOf(sep);
    return i < 0 ? [x, ''] : [x.slice(0, i), x.slice(i + sep.length)];
  };
  // Solo lo que toca en las dos próximas semanas (o está atrasado); lo de más adelante se ve en su sección y en el calendario.
  // Los documentos que caducan, con un mes, para que dé tiempo a renovarlos.
  const IMP_DIAS = 14;
  const imp = [
    // Los cumpleaños, con dos semanas de antelación (para el regalo); los años que cumple van en su icono.
    ...open
      .filter(t => t.due && dayDiff(t.due) <= (t.area === 'Cumpleaños' ? 14 : 1))
      .map(t => [t.due, ico(t), t.title, AC[t.area], t.id, '', [t.tm, t.area].filter(Boolean).join(' · ')]),
    // Lo que no es una tarea lleva a su sección al tocarlo (6.º dato).
    ...fxDue(7).map(o => [
      o.d,
      'receipt',
      fxPzName(o.f, o.d),
      col(o.f.cat),
      '',
      'fact',
      eur(o.f.amt) + (o.f.t === 'i' ? ' · Cobro' : ' · Factura')
    ]),
    ...fxPausedHit().map(o => [
      o.x.date,
      'receipt',
      o.f.name,
      '#f2b13d',
      '',
      'fact',
      `En pausa, pero el banco lo cobró el ${fdc(o.x.date)} · ${eur(o.x.amt)}`
    ]),
    ...S.docs
      .filter(d => d.exp && dayDiff(d.exp) <= 30)
      .map(d => [d.exp, DI[d.cat] || 'file-text', d.name, DCOL[d.cat], '', 'docs', 'Caduca · Documentos']),
    // Un mantenimiento ya pasado de km sale siempre, aunque su fecha quede lejos.
    ...carWarn().map(o => [
      o.s && o.s.kL !== null && o.s.kL <= 0 && o.d > td ? td : o.d,
      'car',
      o.n,
      CARC,
      '',
      'coche',
      (/km/.test(o.pill) ? o.pill + ' · ' : '') + 'Coche'
    ]),
    ...petWarn().map(o => (([a, b]) => [o.d, o.ic, a, PETC, '', 'mascotas', (b ? b + ' · ' : '') + 'Mascotas'])(cut(o.t, ' · '))),
    ...fxUp().map(o => [
      o.x.date,
      'trending-up',
      o.f.name,
      '#f2b13d',
      '',
      'fact',
      `Ha subido ${eur(o.x.amt - o.old)}: de ${eur(o.old)} a ${eur(o.x.amt)}`
    ]),
    ...(salFinPend() ? [[TD(), 'heart-pulse', '¿Ya terminó?', '#ec4899', '', 'salud', 'Apunta cuántos días duró · Salud']] : []),
    ...bankAlerts().map(([d, n, t, c]) =>
      (([a, b]) => [d, n, a, c, '', 'ajus:bank', cap(b)])(t.includes(': ') ? cut(t, ': ') : cut(t, ' · '))
    )
  ]
    .filter(x => x[5] === 'docs' || !(dayDiff(x[0]) > IMP_DIAS))
    .sort((a, b) => a[0].localeCompare(b[0]));
  const P = S.shop.filter(s => !s.done);
  // Etiqueta de cuándo: rojo si está atrasado, acento si es hoy y naranja si es más adelante.
  const when = d => {
    const n = dayDiff(d);
    return `<span class="chip ${n < 0 ? 'er' : n === 0 ? 'ac' : 'wa'}">${cap(rel(d))}</span>`;
  };
  const impRow = ([d, n, t, c, ti, go, sb]) => {
    const dt = `<span class="tt">${esc(t)}</span>${sb ? `<span class="dsub">${esc(sb)}</span>` : ''}`;
    return `<div class="row"${ti && NATIVE_DRAG ? ` draggable="true" data-tid="${ti}"` : ''}>${(tk => (ti ? `<button class="imk" data-a="tt" data-i="${ti}" aria-label="Completar «${esc(t)}»" title="Marcar como hecha">${tk && tk.area === 'Cumpleaños' ? bdTile(tk) : tile(n, c)}<span class="imq"></span></button>` : tile(n, c)))(ti && S.tasks.find(x => x.id === ti))}${ti ? `<button class="link" data-a="et" data-i="${ti}">${dt}</button>` : go ? `<button class="link" data-a="go" data-i="${go}" title="Abrir su sección">${dt}</button>` : `<span class="g">${dt}</span>`}${d === td ? '' : when(d)}${ti ? tppBtn(S.tasks.find(x => x.id === ti)) : ''}</div>`;
  };
  // El entreno que toca hoy según el plan (Salud → Entreno), o el que se quedó a medias; hecho o en descanso, nada.
  const entHoy = (() => {
      const e = S.entreno || {},
        run = entRunLeer();
      if (run) return [run.n, 'Entreno a medias', 'entsigue', '', 'Continuar'];
      if (!(e.hechos || []).length && !Object.keys(e.cfg || {}).length) return null; // aún no ha creado su plan
      const { p, modo } = entToca(td);
      return modo === 'hoy' ? [ENT_R[p.tipo].n, `${entCfg().dur} min · Entreno de hoy`, 'entgo', p.tipo + '|' + p.d, 'Empezar', p.d] : null;
    })(),
    entRow = entHoy
      ? `<div class="row">${tile('dumbbell', '#38bdf8')}<button class="link" data-a="entirse" title="Abrir Entreno"><span class="tt">${esc(entHoy[0])}</span><span class="dsub">${entHoy[1]}</span></button><button class="btn sm" data-a="${entHoy[2]}" data-i="${entHoy[3]}">${entHoy[4]}</button>${entHoy[5] ? entMovBtn(entHoy[5], 'ib tpp', '') : ''}</div>`
      : '',
    // La pesada que toca (Menú → Calorías, tarjeta de Peso): sale el día que toca y se queda hasta apuntarla.
    pesoD = (S.nutri || {}).peso ? nuPesoProx() : '',
    pesoRow =
      pesoD && pesoD <= td
        ? `<div class="row">${tile('scale', '#34c77b')}<button class="link" data-a="nupesoir" title="Abrir Calorías"><span class="tt">Pesarte</span><span class="dsub">${pesoD < td ? `Tocaba el ${fdc(pesoD)}` : 'Toca hoy'} · Calorías</span></button><button class="btn sm" data-a="nupeso">Apuntar</button></div>`
        : '',
    hoyRows = [pesoRow, entRow].filter(Boolean),
    nImp = imp.length + hoyRows.length;
  // En tres grupos: lo atrasado y lo de hoy, entero; de lo próximo, lo primero (el resto, en «Ver más»).
  const late = imp.filter(x => x[0] < td),
    lateT = late.filter(x => x[4]).length, // las que son tareas: solo esas se pueden pasar a hoy
    impGr = [
      ['Atrasado', late],
      ['Hoy', imp.filter(x => x[0] === td)],
      ['Próximamente', imp.filter(x => !(x[0] <= td))]
    ]
      .map(([n, L]) => [n, n === 'Hoy' ? [...L.map(impRow), ...hoyRows] : L.map(impRow)])
      .filter(([, R]) => R.length)
      .map(([n, R]) => {
        const at = n === 'Atrasado';
        return (
          `<div class="tsep${at ? ' er' : ''}">${n} <span>· ${R.length}</span>${at && lateT ? `<button class="link tsepb" data-a="tahoy">${I('calendar-check', 'sm')} Pasar ${lateT === R.length ? 'todas' : 'tareas'} a hoy</button>` : ''}</div>` +
          (n === 'Próximamente' ? fold('d-imp', R, 4) : R.join(''))
        );
      })
      .join('');
  const C = {
    imp: panel(
      'dia',
      'imp',
      `${I('sparkles')} Lo próximo${nImp ? ` <span class="cnt">· ${nImp}</span>` : ''}`,
      nImp ? impGr : empty('Nada urgente en las próximas dos semanas.'),
      'hl dimp'
    ),
    cal: panel(
      'dia',
      'cal',
      `${I('calendar-days')} Calendario`,
      calHTML() +
        `<div class="cup"><div class="cuph">${I('calendar-clock', 'sm')} Próximos 7 días</div>${upRows.length ? fold('d-prox', upRows, 4) : empty('Nada en los próximos 7 días.')}</div>`
    )
  };
  VIS.dia = ord('dia', DIA);
  // «Lo próximo» va primero mientras no se haya movido a mano (en un orden guardado antes de existir quedaría al final).
  if (!(S.order.dia || []).includes('imp') && VIS.dia.includes('imp')) VIS.dia = ['imp', ...VIS.dia.filter(k => k !== 'imp')];
  // Accesos a todas las secciones (en el orden del menú): cuadrícula de iconos con su color, de 4 en 4; Menú lleva
  // cuántos productos faltan por comprar (la Compra es una de sus pestañas).
  const QCOL = {
      tareas: '#9b87f5',
      fin: '#22c3b4',
      docs: '#e0b416',
      salud: 'var(--rose)',
      coche: CARC,
      mascotas: PETC,
      comidas: '#f97362',
      viv: VIVC
    },
    QS = secs().filter(([k]) => k !== 'dia' && k !== 'ajus');
  const quick = `<div class="qgrid" role="navigation" aria-label="Ir a una sección">${QS.map(
    ([k, ic, l, sh]) =>
      `<button class="qs" data-a="go" data-i="${k}" style="--c:${QCOL[k] || 'var(--ac)'}" aria-label="${l}"><span class="qsi">${I(ic)}${k === 'comidas' && P.length ? `<b>${P.length}</b>` : ''}</span><span class="qsl">${k === 'docs' ? sh : l}</span></button>`
  ).join('')}</div>`;
  setTimeout(wxLoad);
  return `<section class="hero" aria-label="Resumen de hoy">${heroBg()}
    <div class="hmain"><div class="eyb">${cap(new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' }).format(now))}</div>
      <h2>${g}${S.name ? ', ' + esc(S.name) : ''}</h2></div>
    ${S.wxOff ? '' : `<div id="hwx" class="haside">${wxHTML()}</div>`}
  </section>
  <div class="grid dgrid">
  ${VIS.dia.map(k => C[k]).join('')}
  ${quick}</div>`;
}
