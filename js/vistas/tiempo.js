'use strict';
/* Ficha del tiempo (se abre al tocar un día en la portada). Arriba los 4 días; debajo la hora elegida en grande, una gráfica
   de 24 horas (temperatura, lluvia o viento) por la que se desliza el dedo o el ratón, y unas fichas con los datos de esa hora:
   lluvia, viento, sensación, humedad, índice UV, luna y sol. Usa los datos guardados por wxLoad (dia.js); si aún no hay
   datos por horas, los pide y se repinta sola al llegar. Sin datos de un campo, su ficha no sale. */
let wxK = 0, // día elegido (0 = hoy)
  wxH = 12, // hora elegida
  wxM = 't'; // gráfica: t temperatura · p lluvia · w viento
const wxDec = v => String(Math.round(v * 10) / 10).replace('.', ',');
const wxDir = d =>
  ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'][Math.round(d / 22.5) % 16];
const wxMin = s => (s ? +s.slice(11, 13) * 60 + +s.slice(14, 16) : null); // «2026-12-18T08:30» → minutos desde las 0:00
const wxHm = m => Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0');
/* Las horas del día j: un objeto por hora con lo que haya (lo que falte queda en null). */
function wxHoras(d, j) {
  const h = d.hourly,
    f = d.daily.time[j],
    v = (k, i) => (h[k] && h[k][i] != null ? h[k][i] : null),
    o = [];
  if (!h || !h.time) return o;
  h.time.forEach((t, i) => {
    if (t.slice(0, 10) !== f) return;
    o.push({
      h: +t.slice(11, 13),
      t: v('temperature_2m', i),
      f: v('apparent_temperature', i),
      p: v('precipitation_probability', i),
      mm: v('precipitation', i),
      wc: v('weather_code', i),
      day: v('is_day', i),
      ws: v('wind_speed_10m', i),
      wg: v('wind_gusts_10m', i),
      wd: v('wind_direction_10m', i),
      hum: v('relative_humidity_2m', i),
      uv: v('uv_index', i)
    });
  });
  return o;
}
/* Fase de la luna (0 nueva, 0,5 llena) del día «aaaa-mm-dd». */
const wxLuna = f => ((((Date.parse(f + 'T12:00:00Z') - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1) + 1) % 1;
const wxLunaN = p =>
  p < 0.03 || p > 0.97
    ? 'Luna nueva'
    : p < 0.22
      ? 'Creciente'
      : p < 0.28
        ? 'Cuarto creciente'
        : p < 0.47
          ? 'Gibosa creciente'
          : p < 0.53
            ? 'Luna llena'
            : p < 0.72
              ? 'Gibosa menguante'
              : p < 0.78
                ? 'Cuarto menguante'
                : 'Menguante';
function wxLunaSVG(p) {
  // Mitad iluminada (derecha si crece, izquierda si mengua) y la línea de sombra como media elipse.
  const r = 11,
    rx = Math.abs(Math.cos(2 * Math.PI * p)) * r,
    cre = p < 0.5,
    s1 = cre ? 1 : 0,
    s2 = cre ? (p < 0.25 ? 0 : 1) : p > 0.75 ? 1 : 0; // la sombra se curva hacia la luz (creciente/menguante) o hacia fuera (gibosa)
  return `<svg viewBox="-12 -12 24 24" class="wxmoon" aria-hidden="true"><circle r="${r}" fill="color-mix(in srgb,var(--tx) 14%,transparent)"/><path d="M0 -${r} A${r} ${r} 0 0 ${s1} 0 ${r} A${rx.toFixed(2)} ${r} 0 0 ${s2} 0 -${r}Z" fill="#ece8d8"/></svg>`;
}
/* Fondo de arriba según el tiempo de la hora elegida (no según la hora del día): solo cambia si cambia el tiempo. */
const WXFONDO = {
  sol: '#1f5fae 0%,#3f86cf 60%,#6aa6dc 100%',
  nubes: '#2f5f96 0%,#52789f 60%,#7890aa 100%',
  nublado: '#3a4656 0%,#4f5b6b 60%,#677282 100%',
  niebla: '#596069 0%,#717880 60%,#8a8f96 100%',
  lluvia: '#1f3049 0%,#2d4461 60%,#40577a 100%',
  nieve: '#4b5d78 0%,#6b7f9b 60%,#93a5bd 100%',
  tormenta: '#1c1a2c 0%,#332b48 60%,#4a3f5e 100%'
};
const wxTipo = c =>
  c == null
    ? 'nublado'
    : c >= 95
      ? 'tormenta'
      : (c >= 71 && c <= 77) || c === 85 || c === 86
        ? 'nieve'
        : c >= 51
          ? 'lluvia'
          : c >= 45
            ? 'niebla'
            : c === 3
              ? 'nublado'
              : c === 2
                ? 'nubes'
                : 'sol';
// De noche, el cielo despejado o poco nuboso va en azul noche (con estrellas en la animación).
const wxCielo = (c, dia) => {
  const k = wxTipo(c);
  return 'linear-gradient(180deg,' + (!dia && (k === 'sol' || k === 'nubes') ? '#0d1a36 0%,#172c56 60%,#25406c 100%' : WXFONDO[k]) + ')';
};
/* Animación del fondo (solo CSS, sin imágenes): gotas que caen, copos, niebla que se desplaza, nubes que pasan, el sol
   brillando (o estrellas de noche) y relámpagos en las tormentas. Cada gota va siempre en el mismo sitio y su retraso sale
   del reloj, así al deslizar por las horas la animación sigue sin saltos aunque se repinte la ficha. */
function wxFx(c, dia) {
  const k = wxTipo(c),
    t = performance.now() / 1000,
    rn = i => (((Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1) + 1) % 1,
    n = (m, f) => Array.from({ length: m }, (_, i) => f(i)).join(''),
    an = (d, o) => `animation-duration:${d.toFixed(2)}s;animation-delay:${(-((t + o * d) % d)).toFixed(2)}s`;
  const gotas = (m, fina) =>
    n(m, i => {
      const d = fina ? 1.1 + rn(i + 7) * 0.6 : 0.5 + rn(i + 7) * 0.35;
      return `<i class="dr${fina ? ' fn' : ''}" style="left:${(rn(i) * 115 - 10).toFixed(1)}%;--l:${(fina ? 8 : 14) + rn(i + 3) * (fina ? 6 : 14)}px;opacity:${(0.35 + rn(i + 5) * 0.5).toFixed(2)};${an(d, rn(i + 9))}"></i>`;
    });
  const nubes = (m, o, osc) =>
    n(m, i => {
      const d = 45 + rn(i + 20) * 35;
      return `<i class="cl${osc ? ' os' : ''}" style="top:${(rn(i + 11) * 55 - 8).toFixed(0)}%;--sc:${(0.8 + rn(i + 13) * 0.9).toFixed(2)};--o:${o};${an(d, rn(i + 17))}"></i>`;
    });
  const estrellas = m =>
    n(
      m,
      i =>
        `<i class="st" style="left:${(rn(i + 30) * 100).toFixed(1)}%;top:${(rn(i + 31) * 70).toFixed(1)}%;${an(2 + rn(i + 32) * 3, rn(i + 33))}"></i>`
    );
  const sol = dia ? `<b class="sun"><i></i></b>` : `<b class="lun"></b>${estrellas(28)}`;
  const fx =
    k === 'sol'
      ? sol
      : k === 'nubes'
        ? sol + nubes(3, 0.22)
        : k === 'nublado'
          ? nubes(5, 0.17)
          : k === 'niebla'
            ? n(4, i => `<i class="fg" style="top:${(i * 24 - 6).toFixed(0)}%;${an(18 + rn(i + 40) * 14, rn(i + 41))}"></i>`)
            : k === 'nieve'
              ? nubes(2, 0.2) +
                n(
                  45,
                  i =>
                    `<i class="sn" style="left:${(rn(i + 50) * 100).toFixed(1)}%;--s:${(2 + rn(i + 51) * 4).toFixed(1)}px;opacity:${(0.5 + rn(i + 52) * 0.5).toFixed(2)};${an(6 + rn(i + 53) * 6, rn(i + 54))}"></i>`
                )
              : k === 'tormenta'
                ? nubes(3, 0.16, 1) +
                  gotas(70) +
                  `<b class="fl"></b><svg class="bolt" viewBox="0 0 40 120"><path d="M26 0 L10 52 L22 52 L8 120 L34 40 L21 40 L30 0Z"/></svg>`
                : nubes(2, 0.16, 1) + gotas(c >= 80 || c === 65 || c === 63 ? 70 : c >= 61 ? 50 : 30, c < 61);
  return `<div class="wxfx wxfx-${k}" aria-hidden="true">${fx}</div>`;
}
function wxFicha() {
  const c = wxCache();
  const cab = `<button class="wxx" data-close aria-label="Cerrar">${I('x')}</button>`;
  if (!c) return `${cab}<p class="wxvac">Cargando el tiempo…</p>`;
  const d = c.d,
    dd = d.daily,
    hs = wxHoras(d, wxK);
  if (!hs.length) return `${cab}<p class="wxvac">Cargando el tiempo por horas…</p>`;
  if (!hs.some(y => y.h === wxH)) wxH = hs[0].h;
  const x = hs.find(y => y.h === wxH),
    r = Math.round,
    sr = wxMin((dd.sunrise || [])[wxK]),
    ss = wxMin((dd.sunset || [])[wxK]),
    nd = j => (j ? new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(new Date(dd.time[j] + 'T12:00')) : 'hoy'),
    nomD = cap(nd(wxK)),
    hh = String(wxH).padStart(2, '0') + ':00';
  // Los 4 días: icono, máxima, mínima y lluvia (probabilidad o, si no la hay, litros).
  const dias = dd.time
    .slice(0, 4)
    .map((t, j) => {
      const [dt, di] = wxTxt(dd.weather_code[j], 1),
        p = (dd.precipitation_probability_max || [])[j],
        l = (dd.precipitation_sum || [])[j],
        ll = p != null ? (p >= 20 ? r(p) + ' %' : '') : l >= 0.5 ? wxDec(l) + ' mm' : '';
      return `<button class="${j === wxK ? 'on' : ''}" data-a="wxk" data-i="${j}" aria-pressed="${j === wxK}" aria-label="${cap(nd(j))}: ${dt}"><em>${j ? new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(new Date(t + 'T12:00')).replace('.', '') : 'hoy'}</em>${I(di)}<b>${r(dd.temperature_2m_max[j])}°</b><span>${r(dd.temperature_2m_min[j])}°</span><small>${ll}</small></button>`;
    })
    .join('');
  const [wt, wi] = x.wc != null ? wxTxt(x.wc, x.day == null ? 1 : x.day) : ['', 'cloud'];
  const sub = [
    x.f != null ? 'Sensación ' + r(x.f) + '°' : '',
    x.p != null ? (x.p >= 10 ? r(x.p) + ' % lluvia' : 'sin lluvia') : x.mm ? wxDec(x.mm) + ' mm' : ''
  ]
    .filter(Boolean)
    .join(' · ');
  const top = `<div class="wxtop" style="--sky:${wxCielo(x.wc, x.day == null ? 1 : x.day)}">${wxFx(x.wc, x.day == null ? 1 : x.day)}<div class="wxhd"><small>${I('map-pin', 'sm')}${esc(wxLoc().n)}</small>${cab}</div><div class="wxnow"><b>${x.t != null ? r(x.t) + '°' : '—'}</b><div class="wxnt"><span>${I(wi, 'sm')}${wt}</span><small>${sub}</small></div><div class="wxhr"><small>${nomD}</small><b>${hh}</b></div></div><div class="wxdays">${dias}</div></div>`;
  // Pestañas de la gráfica: sale Lluvia o Viento solo si hay datos.
  const hay = k => hs.some(y => y[k] != null);
  const tabs = [
    ['t', 'Temperatura', 'thermometer', hay('t')],
    ['p', 'Lluvia', 'droplet', hay('p') || hay('mm')],
    ['w', 'Viento', 'wind', hay('ws')]
  ].filter(t => t[3]);
  if (!tabs.some(t => t[0] === wxM)) wxM = 't';
  const graf = `<div class="wxbox"><div class="seg wxseg">${tabs.map(([k, n, ic]) => `<button class="${wxM === k ? 'on' : ''}" data-a="wxm" data-i="${k}">${I(ic, 'sm')}${n}</button>`).join('')}</div><div class="wxch" tabindex="0" role="slider" aria-label="Hora" aria-valuemin="0" aria-valuemax="23" aria-valuenow="${wxH}" aria-valuetext="${hh}"></div><p class="wxhint">${I('move-horizontal', 'sm')}Desliza por la gráfica para ver cada hora</p></div>`;
  // Fichas de la hora elegida.
  const ft = [],
    tl = (ic, n, v, p, extra = '', cl = '') =>
      `<div class="wxtl${cl}"><small>${I(ic, 'sm')}${n}</small>${extra}<b>${v}</b><p>${p}</p></div>`;
  const pmx = (dd.precipitation_probability_max || [])[wxK],
    ltot = (dd.precipitation_sum || [])[wxK],
    tot = [pmx != null ? r(pmx) + ' %' : '', ltot != null ? wxDec(ltot) + ' mm' : ''].filter(Boolean).join(' · ');
  if (x.p != null || x.mm != null)
    ft.push(
      tl(
        'droplet',
        'Lluvia',
        x.p != null ? `${r(x.p)}<sub>%</sub>` : `${wxDec(x.mm)}<sub>mm</sub>`,
        (x.p == null ? '' : x.mm ? wxDec(x.mm) + ' mm en esta hora. ' : 'Sin lluvia en esta hora. ') + (tot ? `${nomD}: ${tot}.` : '')
      )
    );
  if (x.ws != null) {
    // Flecha que señala hacia donde va el viento (viene del lado contrario).
    const va = x.wd != null ? (x.wd + 180) % 360 : null,
      br =
        va != null
          ? `<svg class="wxcmp" viewBox="-32 -32 64 64" aria-hidden="true"><circle r="27" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="5" stroke-dasharray="1 3"/><text y="-17" text-anchor="middle">N</text><text y="23" text-anchor="middle">S</text><text x="20" y="3" text-anchor="middle">E</text><text x="-20" y="3" text-anchor="middle">O</text><g transform="rotate(${va})"><line x1="0" y1="11" x2="0" y2="-5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M0 -14 L-5.5 -4.5 L5.5 -4.5 Z" fill="currentColor" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></g></svg>`
          : '';
    ft.push(
      tl(
        'wind',
        'Viento',
        `${r(x.ws)}<sub>km/h</sub>`,
        [x.wd != null ? 'Viene del ' + wxDir(x.wd) + ', va hacia el ' + wxDir(va) : '', x.wg != null ? 'rachas de ' + r(x.wg) + ' km/h' : ''].filter(Boolean).join(' · '),
        br
      )
    );
  }
  if (x.f != null)
    ft.push(
      tl(
        'thermometer',
        'Sensación',
        r(x.f) + '°',
        x.t != null && x.f < x.t - 1.5
          ? 'Parece más fresco de lo que marca el termómetro.'
          : x.t != null && x.f > x.t + 1.5
            ? 'Parece más cálido de lo que marca el termómetro.'
            : 'Parecida a la temperatura real.'
      )
    );
  if (x.hum != null)
    ft.push(
      tl(
        'droplets',
        'Humedad',
        `${r(x.hum)}<sub>%</sub>`,
        x.hum >= 85 ? 'Muy húmedo: la ropa tarda en secar.' : x.hum <= 35 ? 'Ambiente seco.' : 'Humedad normal.',
        `<div class="wxbar"><i style="width:${r(x.hum)}%"></i></div>`
      )
    );
  const uv = x.uv != null ? x.uv : null;
  if (uv != null)
    ft.push(
      tl(
        'sun',
        'Índice UV',
        r(uv),
        uv < 3
          ? 'Bajo: no hace falta crema.'
          : uv < 6
            ? 'Moderado: mejor con crema al mediodía.'
            : uv < 8
              ? 'Alto: crema y gorra.'
              : 'Muy alto: evita el sol de mediodía.',
        `<div class="wxuv"><i style="left:${Math.min(100, (uv / 11) * 100).toFixed(0)}%"></i></div>`
      )
    );
  const lp = wxLuna(dd.time[wxK]),
    llena = Math.round(((0.5 - lp + 1) % 1) * 29.53);
  ft.push(
    tl(
      'moon-star',
      'Luna',
      `${wxLunaSVG(lp)}<span>${wxLunaN(lp)}</span>`,
      (llena ? `Luna llena en ${llena} ${llena === 1 ? 'día' : 'días'}` : 'Hoy hay luna llena') +
        ` · ilumina el ${Math.round(((1 - Math.cos(2 * Math.PI * lp)) / 2) * 100)} %`,
      '',
      ' wxluna'
    )
  );
  if (sr != null && ss != null) {
    // Curva del sol de todo el día (como en macOS): sube sobre el horizonte entre la salida y la puesta y baja de noche
    // (punteada y más plana). Lo que ya ha pasado del día va en dorado; el sol (o un punto gris de noche) marca la hora elegida.
    // Se dibuja sin estirar (viewBox con su proporción), así el sol es redondo.
    const W = 330,
      H = 86,
      hz = 56,
      amp = 40,
      m = wxH * 60 + 30,
      mid = (sr + ss) / 2,
      k = Math.cos(((sr - mid) / 1440) * 2 * Math.PI),
      X = t => (t / 1440) * W,
      Y = t => {
        const v = (Math.cos(((t - mid) / 1440) * 2 * Math.PI) - k) / (1 - k);
        return hz - (v < 0 ? (v * amp * 0.88 * (1 - k)) / (1 + k) : v * amp);
      },
      tramo = (a, b, n) => {
        let p = '';
        for (let i = 0; i <= n; i++) {
          const t = a + ((b - a) * i) / n;
          p += (i ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(t).toFixed(1);
        }
        return p;
      },
      dia = m > sr && m < ss,
      sr2 = wxMin((dd.sunrise || [])[wxK + 1]),
      dur = x => (x >= 60 ? Math.floor(x / 60) + ' h ' : '') + Math.round(x % 60) + ' min',
      falta =
        m < sr
          ? 'Amanece en ' + dur(sr - m)
          : dia
            ? 'Quedan ' + dur(ss - m) + ' de luz'
            : 'Amanece mañana a las ' + wxHm(sr2 != null ? sr2 : sr),
      [gr, gt] = dia
        ? [wxHm(ss), 'puesta del sol']
        : [wxHm(m < sr ? sr : sr2 != null ? sr2 : sr), m < sr ? 'salida del sol' : 'salida del sol (mañana)'],
      pd = tramo(sr, ss, 40),
      cx = X(m).toFixed(1),
      cy = Y(m).toFixed(1);
    ft.push(
      `<div class="wxtl wxsol"><small>${I('sunrise', 'sm')}Sol</small><b class="wxsg">${gr}<sub>${gt}</sub></b><svg viewBox="0 0 ${W} ${H}" aria-hidden="true"><defs><linearGradient id="wxsga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f5c96a" stop-opacity=".35"/><stop offset="1" stop-color="#f5c96a" stop-opacity="0"/></linearGradient><radialGradient id="wxsgl"><stop offset="0" stop-color="#ffe7a3" stop-opacity=".9"/><stop offset="1" stop-color="#ffd36b" stop-opacity="0"/></radialGradient></defs><rect class="nx" x="0" y="${hz}" width="${W}" height="${H - hz}"/><path d="${pd} L${X(ss).toFixed(1)} ${hz} L${X(sr).toFixed(1)} ${hz}Z" fill="url(#wxsga)"/><path class="nt" d="${tramo(0, 1440, 96)}"/><path class="wxdd" d="${pd}"/>${m > sr ? `<path class="hc" d="${tramo(sr, Math.min(m, ss), 40)}"/>` : ''}<line x1="0" x2="${W}" y1="${hz}" y2="${hz}"/>${dia ? `<circle cx="${cx}" cy="${cy}" r="16" fill="url(#wxsgl)"/><circle class="so" cx="${cx}" cy="${cy}" r="7"/>` : `<circle class="no" cx="${cx}" cy="${cy}" r="6"/>`}</svg><div><span>${I('sunrise', 'sm')} <b>${wxHm(sr)}</b></span><span>${falta}</span><span><b>${wxHm(ss)}</b> ${I('sunset', 'sm')}</span></div></div>`
    );
  }
  return `${top}${graf}<h4 class="wxh4">A las ${hh} <span>${nd(wxK)}</span></h4><div class="wxtiles">${ft.join('')}</div><p class="wxsrc">Open-Meteo · modelo europeo · se actualiza cada 30 min</p>`;
}
/* Gráfica de 24 horas con el ancho real (para que el texto no se estire): iconos encima, curva o barras, noche sombreada y cursor. */
function wxGraf() {
  const el = document.querySelector('.wxch'),
    c = wxCache();
  if (!el || !c) return;
  const hs = wxHoras(c.d, wxK),
    dd = c.d.daily,
    W = Math.max(220, el.clientWidth - 34),
    Ht = innerWidth >= 900 ? 170 : 130,
    pad = 10,
    r = Math.round;
  const usaP = wxM === 'p' && hs.some(y => y.p != null),
    val = y => (wxM === 't' ? y.t : wxM === 'w' ? y.ws : usaP ? y.p : y.mm);
  const vs = hs.map(val).filter(v => v != null);
  if (!vs.length) return (el.innerHTML = '');
  let lo, hi;
  if (wxM === 't') ((lo = Math.floor(Math.min(...vs) - 2)), (hi = Math.ceil(Math.max(...vs) + 2)));
  else if (usaP) ((lo = 0), (hi = 100));
  else if (wxM === 'w') ((lo = 0), (hi = Math.max(10, ...hs.map(y => y.wg || 0), ...vs) + 4));
  else ((lo = 0), (hi = Math.max(1, ...vs)));
  const X = h => (h / 23) * W,
    Y = v => pad + (1 - (v - lo) / (hi - lo)) * (Ht - pad),
    linea = k =>
      hs
        .filter(y => k(y) != null)
        .map((y, i) => (i ? 'L' : 'M') + X(y.h).toFixed(1) + ' ' + Y(k(y)).toFixed(1))
        .join(' ');
  const sr = wxMin((dd.sunrise || [])[wxK]),
    ss = wxMin((dd.sunset || [])[wxK]);
  let s = `<defs><linearGradient id="wxgt" x1="0" x2="0" y1="${pad}" y2="${Ht}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f3c56b"/><stop offset=".5" stop-color="#7fd6b5"/><stop offset="1" stop-color="#4fb3ff"/></linearGradient><linearGradient id="wxga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${wxM === 'w' ? '#7fd6c4' : '#7fd6b5'}" stop-opacity=".32"/><stop offset="1" stop-color="#4fb3ff" stop-opacity="0"/></linearGradient></defs>`;
  if (sr != null && ss != null)
    s += `<rect class="nx" x="0" y="0" width="${X(sr / 60).toFixed(1)}" height="${Ht}"/><rect class="nx" x="${X(ss / 60).toFixed(1)}" y="0" width="${(W - X(ss / 60)).toFixed(1)}" height="${Ht}"/>`;
  [0.25, 0.5, 0.75].forEach(f => (s += `<line class="gl" x1="0" x2="${W}" y1="${pad + f * (Ht - pad)}" y2="${pad + f * (Ht - pad)}"/>`));
  if (wxM === 'p') {
    const bw = Math.max(3, W / 24 - 4);
    s += hs
      .filter(y => val(y) != null)
      .map(
        y =>
          `<rect class="wxbr${y.h === wxH ? ' on' : ''}" x="${(X(y.h) - bw / 2).toFixed(1)}" y="${Y(val(y)).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(1, Ht - Y(val(y))).toFixed(1)}" rx="2"/>`
      )
      .join('');
  } else {
    const l = linea(val),
      prim = hs.find(y => val(y) != null),
      ult = [...hs].reverse().find(y => val(y) != null);
    s += `<path d="${l} L${X(ult.h).toFixed(1)} ${Ht} L${X(prim.h).toFixed(1)} ${Ht}Z" fill="url(#wxga)"/><path d="${l}" class="ln ${wxM}"/>`;
    if (wxM === 'w' && hs.some(y => y.wg != null)) s += `<path d="${linea(y => y.wg)}" class="ln rach"/>`;
  }
  if (wxM === 't') {
    const con = hs.filter(y => y.t != null),
      mx = con.reduce((a, b) => (b.t > a.t ? b : a)),
      mn = con.reduce((a, b) => (b.t < a.t ? b : a));
    s += `<circle class="mn" cx="${X(mn.h)}" cy="${Y(mn.t)}" r="3.5"/><text class="lb" x="${X(mn.h)}" y="${Y(mn.t) - 9}" text-anchor="middle">Mín ${r(mn.t)}°</text><text class="lb" x="${X(mx.h)}" y="${Y(mx.t) - 10}" text-anchor="middle">Máx ${r(mx.t)}°</text>`;
  }
  const xh = hs.find(y => y.h === wxH),
    vh = xh && val(xh);
  s += `<line class="cur" x1="${X(wxH)}" x2="${X(wxH)}" y1="0" y2="${Ht}"/>`;
  if (wxM !== 'p' && vh != null) s += `<circle class="dot" cx="${X(wxH)}" cy="${Y(vh)}" r="7"/>`;
  const u = wxM === 't' ? '°' : wxM === 'p' ? (usaP ? ' %' : ' mm') : '';
  [0.25, 0.5, 0.75].forEach(f => {
    const v = hi - (hi - lo) * f;
    s += `<text class="ax" x="${W + 6}" y="${pad + f * (Ht - pad) + 3}">${wxM === 'p' && !usaP ? wxDec(v) : r(v)}${u}</text>`;
  });
  [0, 6, 12, 18].forEach(h => (s += `<text class="ax" x="${X(h)}" y="${Ht + 16}" text-anchor="${h ? 'middle' : 'start'}">${h}h</text>`));
  if (wxM !== 'p' && sr != null && ss != null) {
    // Salida y puesta del sol: icono y hora dentro de una pastilla con fondo (sin borde difuminado), en píxeles enteros para que se vean nítidas.
    const pw = 58,
      py = Ht - 22,
      p1 = Math.round(X(sr / 60) + 3),
      p2 = Math.round(X(ss / 60) - 3 - pw);
    s += `<rect class="solp" x="${p1}" y="${py}" width="${pw}" height="18" rx="9"/><svg class="si" x="${p1 + 6}" y="${py + 2.5}" width="13" height="13" viewBox="0 0 24 24">${ICONS.sunrise}</svg><text class="wxsl" x="${p1 + 22}" y="${py + 13}">${wxHm(sr)}</text><rect class="solp" x="${p2}" y="${py}" width="${pw}" height="18" rx="9"/><text class="wxsl" x="${p2 + pw - 22}" y="${py + 13}" text-anchor="end">${wxHm(ss)}</text><svg class="si" x="${p2 + pw - 19}" y="${py + 2.5}" width="13" height="13" viewBox="0 0 24 24">${ICONS.sunset}</svg>`;
  }
  if (wxM === 'w') s += `<text class="ax" x="2" y="${pad - 1}">— viento · · · rachas (km/h)</text>`;
  // Iconos del cielo cada 2 horas, encima de su hora.
  const ics = hs
    .filter(y => y.h % 2 === 0 && y.wc != null)
    .map(y => `<span style="left:${X(y.h + 0.5).toFixed(1)}px">${I(wxTxt(y.wc, y.day == null ? 1 : y.day)[1])}</span>`)
    .join('');
  el.innerHTML = `<div class="wxics">${ics}</div><svg width="${W + 34}" height="${Ht + 22}" viewBox="0 0 ${W + 34} ${Ht + 22}" aria-hidden="true">${s}</svg>`;
}
function wxPaint() {
  const dl = document.querySelector('.wxdlg');
  if (!dl) return;
  const sc = dl.scrollTop;
  dl.innerHTML = wxFicha();
  wxGraf();
  dl.scrollTop = sc;
}
/* Al mover el dedo o el ratón por la gráfica cambia la hora (solo se repinta si cambia). */
function wxHora(e) {
  const el = document.querySelector('.wxch');
  if (!el) return;
  const b = el.getBoundingClientRect(),
    W = Math.max(220, el.clientWidth - 34),
    h = Math.max(0, Math.min(23, Math.round(((e.clientX - b.left) / W) * 23)));
  if (h !== wxH) {
    wxH = h;
    wxPaint();
  }
}
function wxOpen(j) {
  if (!wxLoc()) return;
  wxK = +j || 0;
  wxH = new Date().getHours();
  const o = modal('');
  const dl = o.querySelector('.dlg');
  dl.classList.add('wxdlg');
  dl.setAttribute('aria-label', 'El tiempo por horas');
  let arr = false;
  dl.addEventListener('pointerdown', e => {
    if (!e.target.closest('.wxch')) return;
    arr = true;
    dl.setPointerCapture(e.pointerId);
    wxHora(e);
  });
  dl.addEventListener('pointermove', e => {
    if (arr || (e.pointerType === 'mouse' && e.target.closest('.wxch'))) wxHora(e);
  });
  const fin = () => (arr = false);
  dl.addEventListener('pointerup', fin);
  dl.addEventListener('pointercancel', fin);
  dl.addEventListener('keydown', e => {
    if (!e.target.closest('.wxch') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    wxH = Math.max(0, Math.min(23, wxH + (e.key === 'ArrowLeft' ? -1 : 1)));
    wxPaint();
    document.querySelector('.wxch')?.focus();
  });
  wxPaint();
  wxLoad();
}
addEventListener('resize', () => {
  if (document.querySelector('.wxdlg')) wxGraf();
});
