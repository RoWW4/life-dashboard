'use strict';
/* ---------- Entreno: músculos de cada ejercicio, mapa del cuerpo y sesiones rápidas (Salud → Entreno) ----------
   ENT_MUS: por ejercicio, «principales|de ayuda» (claves de ENT_M). El mapa es una figura de frente y otra de espaldas en SVG. */
const ENT_M = {
  pec: 'Pecho',
  del: 'Hombros',
  bic: 'Bíceps',
  tri: 'Tríceps',
  abd: 'Abdomen',
  obl: 'Oblicuos',
  fle: 'Flexores de cadera',
  cua: 'Cuádriceps',
  add: 'Aductores',
  tib: 'Espinilla',
  tra: 'Trapecio y romboides',
  dep: 'Hombro posterior',
  dor: 'Dorsales',
  lum: 'Zona lumbar',
  glu: 'Glúteos',
  glm: 'Glúteo medio',
  isq: 'Isquiotibiales',
  gem: 'Gemelos'
};
const ENT_MUS = {
  marcha: 'fle cua|gem abd',
  jacks: 'gem del|glm cua',
  jackp: 'glm del|gem',
  brazos: 'del|dep tra',
  incl: 'obl|dor',
  cadera: 'glm|obl fle',
  rodpecho: 'glu|fle',
  gatovaca: 'lum abd|tra',
  sentadilla: 'cua glu|isq add',
  sentcopa: 'cua glu|isq abd',
  martillo: 'bic|',
  pullover: 'dor|pec tri',
  zancmanc: 'cua glu|isq glm',
  puentemanc: 'glu|isq',
  pressuelo: 'pec tri|del',
  sentpress: 'cua del|glu tri',
  sumo: 'add glu|cua isq',
  pared: 'cua|glu',
  saltosent: 'cua glu|gem isq',
  zancada: 'cua glu|isq glm',
  zanlat: 'add glu|cua glm',
  puente: 'glu|isq lum',
  puente1: 'glu isq|glm abd',
  patada: 'glu|isq lum',
  latpierna: 'glm|obl',
  talones: 'gem|',
  plancha: 'abd|del obl cua',
  planlat: 'obl|glm del',
  planlatr: 'obl|glm del',
  crunch: 'abd|obl',
  deadbug: 'abd|fle obl',
  escalador: 'abd fle|del cua',
  escaladorl: 'abd fle|del cua',
  elevpiernas: 'abd fle|',
  superman: 'lum glu|tra isq',
  birddog: 'lum abd|glu del',
  flexion: 'pec tri|del abd',
  flexrod: 'pec tri|del',
  flexpared: 'pec|tri del',
  fondos: 'tri|pec del',
  elevbrazos: 'del|tra',
  pike: 'del tri|tra pec',
  cobra: 'abd|lum',
  nino: 'dor lum|glu',
  isquios: 'isq|gem lum',
  cuadri: 'cua|fle',
  hombro: 'dep|tra',
  zancest: 'fle|cua glu',
  pesomuerto: 'isq glu|lum',
  remo: 'dor tra|bic dep',
  press: 'del|tri tra',
  curl: 'bic|',
  pasoband: 'glm|glu cua',
  remoband: 'dor tra|bic dep',
  planalta: 'abd|del tri pec',
  tocahombro: 'abd obl|del tri',
  planflex: 'abd tri|pec del',
  flexinc: 'pec tri|del',
  flexdiam: 'tri|pec del',
  latmanc: 'del|tra',
  frontal: 'del|pec',
  tricext: 'tri|',
  curlband: 'bic|',
  nadador: 'lum tra|glu dep',
  extesp: 'lum|tra glu',
  buenosdias: 'isq lum|glu',
  patadapie: 'glu|isq',
  puentemarcha: 'glu abd|isq fle',
  pmuerto1: 'isq glu|glm lum',
  bulgara: 'cua glu|isq glm',
  zanadel: 'cua glu|isq glm',
  subida: 'cua glu|isq gem',
  sentpulso: 'cua glu|add',
  tijeras: 'abd fle|',
  bici: 'obl abd|fle',
  talonesab: 'obl|abd',
  barca: 'abd fle|lum',
  giros: 'obl|abd fle',
  flexdecl: 'pec del|tri abd',
  flexlenta: 'pec tri|del abd',
  sentlenta: 'cua glu|isq',
  pistolcaja: 'cua glu|glm abd',
  vup: 'abd fle|obl',
  planlatcad: 'obl|glm del',
  zanest: 'cua glu|isq glm',
  reverencia: 'glu glm|cua add',
  zancsalto: 'cua glu|gem isq',
  senttalon: 'cua gem|glu',
  sentpasos: 'glm cua|glu add',
  talon1: 'gem|glm',
  puntas: 'tib|',
  intpierna: 'add|',
  equilibrio: 'glm|gem abd fle',
  almeja: 'glm|glu',
  patadarec: 'glu|isq lum',
  latpie: 'glm|obl',
  rana: 'glu|glm add',
  puenteiso: 'glu|isq abd',
  mesainv: 'glu|dep tri isq',
  flexneg: 'pec tri|del',
  flextoque: 'pec tri|abd obl del',
  tripared: 'tri|pec abd',
  circpeq: 'del|dep tra',
  angelpared: 'tra dep|del',
  cobraesp: 'tra lum|dep',
  elevy: 'tra dep|del lum',
  planinv: 'glu lum|dep tri isq',
  hueca: 'abd|fle obl',
  cien: 'abd|fle',
  estunapierna: 'abd|fle obl',
  oso: 'abd|cua del',
  planpierna: 'abd glu|del lum',
  oblipie: 'obl|fle',
  boxeo: 'del|tri obl',
  rodaltas: 'fle cua|gem abd',
  talonglu: 'isq|gem',
  pasotoque: 'glm|del gem',
  patinador: 'glu glm|cua obl',
  burpees: 'cua abd|pec del glu',
  burpee: 'cua abd|pec del glu gem',
  andamanos: 'abd del|isq pec'
};
// Músculos de un ejercicio: [principales, de ayuda].
const entMus = id => (ENT_MUS[id] || '|').split('|').map(s => s.split(' ').filter(Boolean));

/* ---------- Mapa del cuerpo ----------
   Cada músculo es medio dibujo (x = distancia al centro) que se repite en espejo. V: {músculo: 0 a 1 (intensidad)}. */
const ENT_MF = {
  del: '<ellipse cx="20" cy="46" rx="6.3" ry="7.6"/>',
  pec: '<path d="M1,43Q9,39 15,42Q17.5,54 10,58Q4,59.5 1,57Z"/>',
  bic: '<ellipse cx="24.2" cy="64" rx="4" ry="9.5" transform="rotate(-11 24.2 64)"/>',
  abd: '<path d="M.8,61H7.600Q8.4,82 6.4,97Q4,106 .8,108Z"/>',
  obl: '<path d="M9.2,62L14.6,59Q12.6,78 15,95L8.2,99Q10,80 9.2,62Z"/>',
  fle: '<path d="M8.5,101L16,98Q17,106 14,113L5,112Z"/>',
  add: '<path d="M1.5,115L5.5,116Q7,132 5,148Q2.5,134 1.5,115Z"/>',
  cua: '<path d="M7.5,116L16.5,112Q21,134 15,160Q11,164 7.5,159Q9,136 7.5,116Z"/>',
  tib: '<ellipse cx="12" cy="188" rx="3.6" ry="17"/>'
};
const ENT_MB = {
  tra: '<path d="M.8,30L4,35Q9,40 14.5,42Q10,54 .8,68Z"/>',
  dep: '<ellipse cx="20" cy="46" rx="6.3" ry="7.6"/>',
  tri: '<ellipse cx="24.2" cy="64" rx="4" ry="9.5" transform="rotate(-11 24.2 64)"/>',
  dor: '<path d="M15.5,52Q17,68 11.5,82L2.5,88V68Q10,60 15.5,52Z"/>',
  lum: '<path d="M.8,90L9.5,84.500L9.5,99H.8Z"/>',
  glm: '<path d="M7,101.500L15.5,97Q19,104 17.5,109Q12,103.5 7,101.500Z"/>',
  glu: '<path d="M.8,103Q14,102 17,113Q16,124 8,124.500Q1.5,124 .8,118Z"/>',
  isq: '<path d="M3.5,127L17,125Q18,146 14,163Q10,166 6.5,163Q3,146 3.5,127Z"/>',
  gem: '<path d="M6.5,171Q12,166 17,171Q19,186 14,201H9.500Q4.5,186 6.5,171Z"/>'
};
function entMapa(V, cls = '') {
  const cuerpo =
    '<circle cx="0" cy="15" r="10.5"/><path d="M-4.5,22H4.500V34H-4.500Z"/><path d="M0,33Q14,38 21,39Q24,41 18,58Q14,76 17,96Q20,108 18,118H-18Q-20,108 -17,96Q-14,76 -18,58Q-24,41 -21,39Q-14,38 0,33Z"/>' +
    [1, -1]
      .map(
        s =>
          `<g transform="scale(${s} 1)"><path d="M20.5,46L26.5,80L31,112" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" class="entmt"/><path d="M10,112L11.5,162" fill="none" stroke-width="17" stroke-linecap="round" class="entmt"/><path d="M11.5,162L12,212" fill="none" stroke-width="11.5" stroke-linecap="round" class="entmt"/><path d="M12,216H16.5" fill="none" stroke-width="8" stroke-linecap="round" class="entmt"/></g>`
      )
      .join('');
  const lado = (M, x) =>
    `<g transform="translate(${x} 2)"><g class="entmc">${cuerpo}</g>${[1, -1]
      .map(
        s =>
          `<g transform="scale(${s} 1)">${Object.entries(M)
            .map(
              ([k, d]) =>
                `<g class="${V[k] ? 'on' : 'off'}"${V[k] ? ` style="opacity:${(0.3 + 0.7 * Math.min(1, V[k])).toFixed(2)}"` : ''}>${d}</g>`
            )
            .join('')}</g>`
      )
      .join('')}</g>`;
  const L = Object.keys(V)
    .filter(k => V[k] && ENT_M[k])
    .map(k => ENT_M[k].toLowerCase());
  return `<svg class="entmapa ${cls}" viewBox="0 0 180 236" role="img" aria-label="Mapa del cuerpo: ${L.length ? L.join(', ') : 'sin músculos marcados'}">${lado(ENT_MF, 44)}${lado(ENT_MB, 136)}<text x="44" y="234">Delante</text><text x="136" y="234">Detrás</text></svg>`;
}
const entMusN = L => L.map((k, i) => (i ? ENT_M[k].toLowerCase() : ENT_M[k])).join(', ');
// Qué trabaja un ejercicio (en su ficha).
function entMusHTML(idE) {
  const [p, s] = entMus(idE),
    e = entEj(idE);
  if (!p.length) return '';
  const est = e && e.fase.includes('est') && !e.fase.includes('pri');
  return `<div class="entmusc">${entMapa({ ...Object.fromEntries(s.map(k => [k, 0.15])), ...Object.fromEntries(p.map(k => [k, 1])) })}<div><small>${est ? 'Estira sobre todo' : 'Trabaja sobre todo'}</small><b>${entMusN(p)}</b>${s.length ? `<small>También</small><span>${entMusN(s)}</span>` : ''}</div></div>`;
}
// Vistazo de lo completa que es una selección de ejercicios (entreno libre): mapa y zonas trabajadas o que faltan.
const ENT_ZONAS = ['pier', 'glu', 'esp', 'pecho', 'hom', 'bra', 'core'];
function entZonasDe(ids) {
  const V = {},
    Z = new Set();
  ids.forEach(idE => {
    const e = entEj(idE),
      [p, s] = entMus(idE);
    if (!e) return;
    e.g.forEach(g => ENT_ZONAS.includes(g) && Z.add(g));
    p.forEach(k => (V[k] = 1));
    s.forEach(k => (V[k] = Math.max(V[k] || 0, 0.15)));
  });
  return {
    V,
    si: ENT_ZONAS.filter(g => Z.has(g)),
    falta: ENT_ZONAS.filter(g => !Z.has(g)),
    mus: ['cua', 'glu', 'isq', 'gem', 'pec', 'tra', 'dor', 'del', 'bic', 'tri', 'abd', 'obl', 'lum'].filter(k => !V[k])
  };
}
function entVistazoHTML(ids) {
  const R = entZonasDe(ids),
    n = R.si.length,
    t = !ids.length ? 'Marca ejercicios para ver qué trabajas' : n === 7 ? 'Cuerpo completo' : `Trabajas ${n} de 7 zonas`;
  return `<div class="entvis">${entMapa(R.V)}<div aria-live="polite"><b>${t}</b><div class="entz">${ENT_ZONAS.map(g =>
    R.si.includes(g)
      ? entChipG(g)
      : `<button type="button" class="entzf" data-a="entlibg" data-i="${g}" title="Ver ejercicios de esta zona" aria-label="Falta ${ENT_G[g][0].toLowerCase()}: ver ejercicios">${ENT_G[g][0]}</button>`
  ).join(
    ''
  )}</div>${n >= 5 && R.mus.length ? `<small>Sin trabajar: ${entMusN(R.mus.slice(0, 4))}${R.mus.length > 4 ? '…' : ''}</small>` : ids.length && n < 7 ? '<small>En gris, lo que falta: tócalo para ver ejercicios</small>' : ''}</div></div>`;
}
// Qué movimiento es cada ejercicio, en pocas palabras (se ve en las listas, junto a los músculos). Obligatorio al añadir uno.
const ENT_MOVI = {};
Object.entries({
  'Agacharse':
    'sentadilla sumo saltosent sentlenta pistolcaja sentpulso senttalon sentcopa sentpasos fb-sentadilla fb-frontal fb-sentlateral',
  'Aguantar agachada': 'pared',
  'Agacharse y empujar': 'sentpress',
  'Dar una zancada': 'zancada zanlat bulgara zanadel zanest reverencia zancsalto zancmanc fb-zancada',
  'Subir un escalón': 'subida',
  'Subir la cadera': 'puente puente1 puentemarcha rana puentemanc mesainv fb-puente fb-cadera',
  'Aguantar con la cadera arriba': 'puenteiso planinv',
  'Levantar del suelo': 'fb-muerto',
  'Inclinarse': 'pesomuerto buenosdias pmuerto1 fb-rumano fb-rumano1',
  'Llevar la pierna atrás': 'patada patadapie patadarec fb-patadapie fb-patada4',
  'Subir la pierna al lado': 'latpierna latpie',
  'Separar las piernas': 'pasoband almeja',
  'Subir la pierna de dentro': 'intpierna',
  'Doblar las rodillas': 'fb-femoral',
  'Ponerse de puntillas': 'talones talon1 fb-talones',
  'Subir las puntas': 'puntas',
  'Mantener el equilibrio': 'equilibrio',
  'Empujar':
    'flexion flexrod flexpared pike press flexinc flexdiam flexdecl flexlenta flextoque pressuelo fb-presssuelo fb-cerrado fb-presspie',
  'Bajar despacio': 'flexneg',
  'Tirar hacia ti': 'remo remoband fb-remoincl fb-estrecho fb-remo1 fb-remosent',
  'Tirar hacia arriba': 'fb-menton',
  'Tirar hacia abajo': 'fb-jalon fb-brazosrectos',
  'Llevar los brazos atrás': 'pullover',
  'Subir los brazos': 'elevbrazos latmanc frontal angelpared elevy fb-lateral',
  'Girar los brazos': 'circpeq',
  'Doblar los codos': 'curl curlband martillo fb-curlrod fb-curl fb-curlconc',
  'Estirar los codos': 'fondos tricext tripared fb-triceps fb-tricabeza',
  'Aguantar la postura': 'plancha planlat planlatr planalta oso hueca barca cien',
  'Aguantar y mover los brazos': 'tocahombro planflex',
  'Aguantar y subir la pierna': 'planpierna',
  'Aguantar y mover la cadera': 'planlatcad',
  'Encoger el abdomen': 'crunch talonesab vup fb-crunch',
  'Subir las piernas': 'elevpiernas tijeras fb-piernas fb-juntas',
  'Alternar brazo y pierna': 'deadbug birddog',
  'Alternar las piernas': 'escalador escaladorl estunapierna',
  'Llevar el codo a la rodilla': 'bici oblipie',
  'Girar el tronco': 'giros',
  'Levantar el pecho': 'superman nadador extesp cobraesp',
  'Arquear la espalda': 'gatovaca',
  'Moverse sin parar': 'marcha jacks jackp boxeo rodaltas talonglu pasotoque patinador burpees burpee andamanos'
}).forEach(([m, L]) => L.split(' ').forEach(idE => (ENT_MOVI[idE] = m)));
// Zona (y color) de cada músculo.
const ENT_MZ = {
  cua: 'pier',
  isq: 'pier',
  gem: 'pier',
  add: 'pier',
  tib: 'pier',
  fle: 'pier',
  glu: 'glu',
  glm: 'glu',
  abd: 'core',
  obl: 'core',
  lum: 'esp',
  dor: 'esp',
  tra: 'esp',
  dep: 'hom',
  del: 'hom',
  pec: 'pecho',
  bic: 'bra',
  tri: 'bra'
};
// «Empujar ● Pecho»: movimiento y músculos principales de un ejercicio.
const entQueHTML = idE =>
  `<span class="entque">${ENT_MOVI[idE] ? ENT_MOVI[idE] + ' ' : ''}${entMus(idE)[0]
    .map(k => `<i style="--c:${ENT_G[ENT_MZ[k]][1]}">${ENT_M[k]}</i>`)
    .join(' ')}</span>`;
// Miniatura de un ejercicio: al tocarla se mueve ahí mismo (acción «entplay»).
const entThumb = idE =>
  `<span class="entth" data-a="entplay" data-i="${idE}" role="button" tabindex="0" aria-pressed="false" aria-label="Ver en movimiento">${edCaja('mini', ` data-ej="${idE}" data-quieto`)}</span>`;
/* Mapa de una rutina: cuerpo, series por zona y ejercicios. L: [{e (id), n (series), t (texto), i (data-i de la ficha)}].
   Al tocar una zona (entzona) se marcan sus ejercicios. */
let entRutL = [],
  entZona = '';
function entRutHTML(L = entRutL) {
  entRutL = L;
  const C = {};
  L.forEach(x => entEj(x.e).g.forEach(g => (C[g] = (C[g] || 0) + x.n)));
  if (!C[entZona]) entZona = '';
  const max = Math.max(...Object.values(C)),
    si = x => !entZona || entEj(x.e).g.includes(entZona);
  return `<div class="entrmap">${entMapa(entZonasDe(L.filter(si).map(x => x.e)).V)}<div>${ENT_ZONAS.map(
    g =>
      `<button type="button" class="entrz${entZona === g ? ' on' : ''}" data-a="entzona" data-i="${g}" aria-pressed="${entZona === g}"${C[g] ? '' : ' disabled'}><span>${ENT_G[g][0]}</span><i style="--c:${ENT_G[g][1]};width:${C[g] ? Math.max(12, Math.round((C[g] / max) * 100)) : 0}%"></i><b>${C[g] || '–'}</b></button>`
  ).join('')}</div></div><div class="entnota">Series por zona. Toca una para ver sus ejercicios.</div>
    <ul class="entejs">${L.map(
      x =>
        `<li class="entejr${si(x) ? '' : ' no'}" data-a="entej" data-i="${x.i}" role="button" tabindex="0">${entThumb(x.e)}<div><b>${entEj(x.e).n}</b>${entQueHTML(x.e)}<small>${x.t}</small></div>${I('chevron-right', 'sm')}</li>`
    ).join('')}</ul>`;
}
// Series por músculo en los últimos «n» días (las de ayuda cuentan la mitad). Los estiramientos no cuentan.
function entMusSeries(hoy = TD(), n = 7) {
  const V = {},
    ini = entMas(hoy, 1 - n);
  entHechos()
    .filter(h => h.d >= ini && h.d <= hoy && h.det)
    .forEach(h =>
      Object.entries(h.det).forEach(([idE, x]) => {
        const e = entEj(idE),
          s = +(x && x[2]) || 0;
        if (!e || !s || !e.fase.includes('pri') || e.g[0] === 'mov') return;
        const [p, a] = entMus(idE);
        p.forEach(k => (V[k] = (V[k] || 0) + s));
        a.forEach(k => (V[k] = (V[k] || 0) + s / 2));
      })
    );
  return V;
}
// Mapa de la semana en «Mi progreso»: lo más trabajado, más intenso; y lo que falta.
function entMusSemHTML(hoy = TD()) {
  const V = entMusSeries(hoy),
    L = Object.entries(V).sort((a, b) => b[1] - a[1]);
  if (!L.length) return '';
  const mx = Math.max(6, L[0][1]),
    falta = ['cua', 'glu', 'isq', 'pec', 'tra', 'dor', 'del', 'abd', 'lum', 'bic', 'tri'].filter(k => !V[k]);
  return `<div class="entsec">Músculos trabajados · Últimos 7 días</div><div class="entmusc">${entMapa(Object.fromEntries(L.map(([k, v]) => [k, v / mx])))}<div><small>Los que más</small><b>${entMusN(L.slice(0, 3).map(x => x[0]))}</b>${falta.length ? `<small>Sin trabajar aún</small><span>${entMusN(falta.slice(0, 5))}${falta.length > 5 ? '…' : ''}</span>` : '<small>Equilibrio</small><span>Has trabajado todo el cuerpo</span>'}</div></div>`;
}

/* ---------- Sesiones rápidas ----------
   Entrenos cortos ya montados, sin tocar el plan: cuentan como actividad pero no sustituyen al entreno de la semana.
   ids: ejercicios en orden («a/b» = b si el nivel es principiante; «|» separa bloques); t trabajo y d descanso en segundos;
   r rondas (de cada bloque); db descanso entre bloques; hi: 1 HIIT, 2 cardio (van en su apartado); como: explicación corta; fo: ejercicio de la portada;
   sua: descansos activos; mto: cada ejercicio empieza con el minuto y se descansa lo que sobra. Los HIIT llevan calentamiento. */
const ENT_RAP_CAL = ['marcha', 'brazos', 'pasotoque'];
const ENT_RAP = {
  hiit1: {
    fo: 'boxeo',
    n: 'HIIT para empezar',
    s: '30 s de trabajo y 60 s de descanso',
    como: 'Haz cada ejercicio 30 segundos con ganas y descansa 60. Si terminas entera, prueba el HIIT 30/30.',
    ic: 'flame',
    hi: 1,
    t: 30,
    d: 60,
    r: 2,
    ids: 'boxeo sentadilla jackp escaladorl'
  },
  hiit30: {
    fo: 'patinador',
    n: 'HIIT 30/30',
    s: '30 s fuerte y 30 s suave',
    como: 'Alterna 30 segundos fuertes con 30 suaves. En los suaves no te pares: camina en el sitio.',
    ic: 'flame',
    hi: 1,
    sua: 1,
    t: 30,
    d: 30,
    r: 3,
    ids: 'jacks sentadilla escalador/escaladorl patinador/pasotoque boxeo'
  },
  tabata: {
    fo: 'escaladorl',
    n: 'Tabata',
    s: '20 s a tope y 10 s de descanso',
    como: 'Dos bloques de 4 minutos. Son 20 segundos todo lo fuerte que puedas y 10 de descanso, 8 veces por bloque.',
    ic: 'timer',
    hi: 1,
    t: 20,
    d: 10,
    db: 60,
    r: 4,
    ids: 'jacks sentadilla | rodaltas/marcha escalador/escaladorl'
  },
  minuto: {
    fo: 'flexion',
    n: 'Cada minuto',
    s: 'Repeticiones y descansas lo que sobre',
    como: 'Cada ejercicio empieza con un minuto nuevo. Haz las repeticiones, toca «Hecho» y descansa lo que quede de ese minuto.',
    ic: 'clock',
    hi: 1,
    mto: 1,
    t: 30,
    d: 30,
    r: 3,
    ids: 'sentadilla flexion/flexrod burpee/burpees/oblipie puente'
  },
  siete: {
    n: 'Circuito clásico',
    s: 'Todo el cuerpo, estilo 7 minutos',
    ic: 'timer',
    t: 30,
    d: 10,
    r: 1,
    ids: 'jacks pared flexion/flexrod crunch subida sentadilla fondos plancha rodaltas zancada flextoque/tocahombro planlat/planlatr'
  },
  cardio: {
    fo: 'rodaltas',
    n: 'Cardio sin saltos',
    s: 'Sube pulsaciones sin hacer ruido',
    ic: 'heart-pulse',
    hi: 2,
    t: 35,
    d: 10,
    r: 2,
    ids: 'pasotoque boxeo talonglu oblipie sentpasos escaladorl jackp'
  },
  abs: {
    n: 'Abdomen',
    s: 'Recto, oblicuos y faja abdominal',
    ic: 'target',
    t: 30,
    d: 10,
    r: 2,
    ids: 'deadbug bici plancha talonesab puentemarcha/birddog planlat/planlatr'
  },
  glu: {
    n: 'Glúteos',
    s: 'En la esterilla, sin material',
    ic: 'footprints',
    t: 35,
    d: 10,
    r: 2,
    ids: 'rana almeja patadarec puente1/puente latpierna puenteiso'
  },
  esp: {
    n: 'Espalda y postura',
    s: 'Para quien pasa el día sentada',
    ic: 'user',
    t: 35,
    d: 10,
    r: 2,
    ids: 'gatovaca angelpared birddog elevy cobraesp extesp mesainv'
  },
  pil: {
    n: 'Pilates suave',
    s: 'Control, abdomen y cadera',
    ic: 'sparkles',
    t: 40,
    d: 10,
    r: 1,
    ids: 'gatovaca puente deadbug cien/crunch estunapierna/puentemarcha/talonesab almeja intpierna birddog barca/plancha cobraesp'
  },
  brazos: {
    n: 'Brazos y hombros',
    s: 'Sin pesas',
    ic: 'dumbbell',
    t: 30,
    d: 10,
    r: 2,
    ids: 'circpeq tripared boxeo flexion/flexneg elevbrazos planflex/planalta'
  }
};
// Monta una sesión rápida según el nivel, los saltos y los ejercicios quitados (se cambian por otro del mismo tipo).
// bajo: sin saltos solo en esta sesión (si no se dice, lo del plan).
function entRapida(k, c = entCfg(), bajo = c.bajo) {
  const R = ENT_RAP[k];
  if (!R) return null;
  c = { ...c, bajo: !!bajo };
  const ids = [],
    blq = [[]];
  R.ids.split(' ').forEach(x => {
    if (x === '|') return blq.push([]);
    const op = x.split('/').map(entEj),
      vale = e => e && entVale(e, c) && !ids.includes(e.id);
    // Primero uno de su nivel; si tiene saltos y no los quiere, su versión sin saltos; si está quitado, otro parecido.
    let e = op.find(y => vale(y) && y.niv <= c.niv) || op.map(y => y && y.alt && entEj(y.alt)).find(vale);
    if (!e) {
      const b = op[op.length - 1],
        fase = b.fase.includes('pri') ? 'pri' : 'est';
      e = b.pat.flatMap(p => ENT_EJ.filter(y => y.pat.includes(p) && y.fase.includes(fase) && y.niv <= c.niv && !y.mat)).find(vale);
    }
    if (e) {
      ids.push(e.id);
      blq[blq.length - 1].push(e.id);
    }
  });
  const mat = entMaterial(ids),
    pasos = [{ k: 'prep', s: mat.length ? 20 : 10, e: ids[0] }];
  if (R.hi === 1)
    ENT_RAP_CAL.map(entEj)
      .filter(e => entVale(e, c))
      .forEach(e => pasos.push({ k: 'cal', e: e.id, f: 't', v: 30, s: 30 }));
  if (pasos[1]) pasos[0].e = pasos[1].e;
  if (pasos[1]) pasos.push({ k: 'des', s: 10, e: ids[0], txt: 'Empieza lo bueno' });
  const paso = (B, b, r, j) => {
    const e = entEj(B[j]),
      lado = e.f === 'l' || e.f === 'lt',
      v = lado ? Math.max(15, Math.round(R.t / 2)) : R.t;
    let p = { k: 'pri', e: e.id, f: lado ? 'lt' : 't', v, s: lado ? 2 * v + ENT_CAMBIO : v, r, rs: R.r };
    // «Cada minuto»: por repeticiones si el ejercicio las tiene, dejando al menos 20 s para descansar.
    if (R.mto && e.f === 'r') {
      const seg = e.ms / (e.rc || 1) / 1000,
        n = Math.min(entCuanto(e, c, 1, false).v, Math.floor(40 / seg));
      p = { ...p, f: 'r', v: n, s: Math.round(n * seg) };
    }
    pasos.push(p);
    if (j < B.length - 1 || r < R.r)
      pasos.push({
        k: 'des',
        s: R.mto ? 60 - p.s : R.d,
        e: B[(j + 1) % B.length],
        ...(R.mto ? { mto: 1 } : {}),
        ...(R.sua ? { txt: 'Suave: camina en el sitio' } : {})
      });
    else if (blq[b + 1]) pasos.push({ k: 'des', s: R.db, e: blq[b + 1][0], txt: 'Fin del bloque ' + (b + 1) });
  };
  blq.forEach((B, b) => {
    for (let r = 1; r <= R.r; r++) B.forEach((_, j) => paso(B, b, r, j));
  });
  const seg = pasos.reduce((a, p) => a + p.s, 0);
  return {
    tipo: 'RAP',
    rap: k,
    n: R.n,
    sub: R.s,
    dur: Math.round(seg / 60),
    niv: c.niv,
    semB: 1,
    fase: '',
    pasos,
    seg,
    min: Math.round(seg / 60),
    nEj: ids.length,
    rondas: R.r,
    g: [...new Set(ids.flatMap(i => entEj(i).g))].filter(g => g !== 'mov'),
    mat,
    foto: R.fo || ids[Math.min(1, ids.length - 1)]
  };
}
// Aviso si se junta demasiado HIIT: ayer u hoy, o ya dos en los últimos 7 días (contando hoy).
function entHiitAviso(hoy = TD()) {
  const H = entHechos().filter(h => h.rap && (ENT_RAP[h.rap] || {}).hi === 1 && h.ok !== false && h.d <= hoy && h.d >= entMas(hoy, -6));
  if (H.some(h => h.d === hoy)) return 'Hoy ya has hecho HIIT. Mejor deja descansar el cuerpo al menos un día.';
  if (H.some(h => h.d === entMas(hoy, -1))) return 'Ayer hiciste HIIT. Mejor deja un día en medio.';
  if (new Set(H.map(h => h.d)).size >= 2)
    return 'Ya llevas 2 días de HIIT en la última semana. Con eso es suficiente: hoy va mejor algo suave.';
  return '';
}
// Los dos grupos de sesiones (una línea cada uno en «Mi entrenamiento»; al tocarla se abre la lista).
const ENT_RAPG = {
  hi: {
    n: 'HIIT y cardio',
    ic: 'flame',
    c: 'Para subir pulsaciones',
    s: 'Sin material. Con 1 o 2 días a la semana basta.',
    f: k => !!ENT_RAP[k].hi
  },
  ra: {
    n: 'Sesiones rápidas',
    ic: 'timer',
    c: 'Abdomen, glúteos, espalda…',
    s: 'Cortas y sueltas. Son un extra: no cambian tu plan.',
    f: k => !ENT_RAP[k].hi
  }
};
const entRapFila = k => {
  const s = entRapida(k);
  return `<li class="entejr" data-a="entrap" data-i="${k}" role="button" tabindex="0">${edCaja('mini', ` data-ej="${s.foto}" data-quieto`)}<div><b>${esc(s.n)}</b><small>${s.min} min · ${esc(s.sub)}</small></div>${I('chevron-right', 'sm')}</li>`;
};
