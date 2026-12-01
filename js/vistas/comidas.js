'use strict';
/* Sección «Menú»: recetas, menú de la semana, lista de lo que hace falta y menús guardados.
   Datos en S.cocina (se crea al usarla):
   - rec: recetas [{id, n, d, photo, sv (raciones), tp/tc (min de preparación y cocción), dif ('f','m','d'), cat, ml (comidas: des/com/mer/cen),
          ing: [{n, q, u}], st: [pasos], tags, fav, src, ts}]
   - plan: {'AAAA-MM-DD': {des|com|mer|cen: [{id, r (receta), sv} | {id, t (nota: «Sobras», «Comer fuera»…)}]}}
   - tpl: menús guardados [{id, n, d: [7 días como en plan, lunes primero]}]
   - pref: {sv (comensales), ml (comidas que se planifican), no (alimentos que se evitan)}
   - lst: lista de cada semana {'lunes': {ok: {clave: 1} comprado o en casa, no: {clave: 1} quitado, q: {clave: cantidad a mano},
          x: [{id, n, q}] añadidos a mano, sh: {clave: id en Compra}}}
   Las ventanas están en formularios-comidas.js y los botones en acciones-comidas.js. */
const ML = [
  ['des', 'Desayuno', 'coffee'],
  ['com', 'Comida', 'utensils'],
  ['mer', 'Merienda', 'cookie'],
  ['cen', 'Cena', 'moon']
];
const mlName = k => (ML.find(m => m[0] === k) || [, k])[1];
const CK_CAT = [
  'Desayunos',
  'Entrantes',
  'Ensaladas',
  'Sopas y cremas',
  'Verduras',
  'Legumbres',
  'Arroces',
  'Pasta',
  'Carnes',
  'Pescados',
  'Huevos',
  'Bocadillos',
  'Postres',
  'Otros'
];
/* Color e icono de cada categoría (para el fondo de las recetas sin foto). */
const CK_CI = {
  Desayunos: ['coffee', '#f0a83a'],
  Entrantes: ['utensils', '#f472b6'],
  Ensaladas: ['salad', '#34c77b'],
  'Sopas y cremas': ['soup', '#fb923c'],
  Verduras: ['carrot', '#34c77b'],
  Legumbres: ['bean', '#b08968'],
  Arroces: ['wheat', '#e5b85c'],
  Pasta: ['wheat', '#f5d33d'],
  Carnes: ['beef', '#ef4444'],
  Pescados: ['fish', '#38bdf8'],
  Huevos: ['egg', '#f5d33d'],
  Bocadillos: ['sandwich', '#e5b85c'],
  Postres: ['cake', '#ec84f7'],
  Otros: ['cooking-pot', '#f97362']
};
const ckCI = c => CK_CI[c] || CK_CI.Otros;
const DIF = { f: 'Fácil', m: 'Media', d: 'Difícil' };
const CK_DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const isObjC = o => o && typeof o === 'object' && !Array.isArray(o);
/* S.cocina siempre con su forma (también si llega a medias de otro dispositivo). */
function CK() {
  const c = (S.cocina = isObjC(S.cocina) ? S.cocina : {});
  if (!Array.isArray(c.rec)) c.rec = [];
  if (!isObjC(c.plan)) c.plan = {};
  if (!Array.isArray(c.tpl)) c.tpl = [];
  if (!isObjC(c.lst)) c.lst = {};
  if (!isObjC(c.pref)) c.pref = {};
  const p = c.pref;
  if (!(p.sv > 0)) p.sv = 2;
  if (!Array.isArray(p.ml) || !p.ml.length) p.ml = ML.map(m => m[0]);
  if (!Array.isArray(p.no)) p.no = [];
  return c;
}
const ckRec = i => CK().rec.find(r => r.id === i);
const ckML = () => ML.filter(m => CK().pref.ml.includes(m[0]));
/* Estado de la pantalla (no se guarda en la nube): pestaña, semana que se ve y filtros de Recetas. */
let ckTab = (() => {
  try {
    return localStorage.getItem('ldb-cktab') || 'ini';
  } catch (e) {
    return 'ini';
  }
})();
const ckMon = d => {
  const x = new Date(d + 'T12:00'),
    w = (x.getDay() + 6) % 7;
  return addD(d, -w);
};
let ckWk = ckMon(TD());
const ckF = { q: '', fav: false, t: 0, cat: '', ml: '', ord: 'rec', have: '' };
const ckWeek = (w = ckWk) => Array.from({ length: 7 }, (_, i) => addD(w, i));
const ckDayN = d => CK_DAYS[(new Date(d + 'T12:00').getDay() + 6) % 7];
const ckWkLabel = w => {
  const a = w,
    b = addD(w, 6),
    o = dd(w, ckMon(TD())) / 7;
  const t = o === 0 ? 'Esta semana' : o === 1 ? 'La semana que viene' : o === -1 ? 'La semana pasada' : '';
  return {
    t,
    r: `${+a.slice(8)}${a.slice(5, 7) === b.slice(5, 7) ? '' : ' ' + MS[+a.slice(5, 7)]} – ${+b.slice(8)} ${MS[+b.slice(5, 7)]}`
  };
};

/* ---------- Cantidades ---------- */
const UNI = [
  ['kg', /^(kg|kgs|kilo|kilos|kilogramos?)$/],
  ['g', /^(g|gr|grs|gramos?)$/],
  ['l', /^(l|lt|litros?)$/],
  ['ml', /^(ml|mililitros?)$/],
  ['cl', /^(cl|centilitros?)$/],
  ['cda', /^(cda|cdas|cucharadas?)$/],
  ['cdta', /^(cdta|cdtas|cucharaditas?)$/],
  ['taza', /^tazas?$/],
  ['vaso', /^vasos?$/],
  ['diente', /^dientes?$/],
  ['lata', /^latas?$/],
  ['bote', /^botes?$/],
  ['sobre', /^sobres?$/],
  ['paquete', /^paquetes?$/],
  ['pizca', /^pizcas?$/],
  ['puñado', /^puñados?$/],
  ['rebanada', /^rebanadas?$/],
  ['loncha', /^lonchas?$/],
  ['filete', /^filetes?$/],
  ['ramita', /^ramitas?$/],
  ['hoja', /^hojas?$/],
  ['chorro', /^chorros?$/],
  ['manojo', /^manojos?$/]
];
const FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const numTxt = s => {
  s = String(s).trim().replace(',', '.');
  let m;
  if ((m = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛])$/))) return +m[1] + FRAC[m[2]];
  if (FRAC[s]) return FRAC[s];
  if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + m[2] / m[3];
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return m[1] / m[2];
  const n = parseFloat(s);
  return n > 0 ? n : 0;
};
/* «200 g de arroz», «2 tomates», «1/2 cebolla», «Sal al gusto» → {n, q, u}. */
function parseIng(line) {
  let s = String(line || '')
    .replace(/^[\s\-•*·–—]+/, '')
    .trim();
  if (!s) return null;
  const m = s.match(/^(\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔⅛]|\s+\d+\/\d+|\/\d+)?|[½¼¾⅓⅔⅛])(?:\s*[-–a]\s*\d+(?:[.,]\d+)?)?\s*(.*)$/i);
  if (!m) return { n: cap(s), q: 0, u: '' };
  const q = numTxt(m[1]);
  let rest = m[2].trim(),
    u = '';
  const w = rest.match(/^([a-záéíóúñ]+)\.?\s*(.*)$/i);
  if (w) {
    const un = UNI.find(([, r]) => r.test(w[1].toLowerCase()));
    if (un && w[2]) {
      u = un[0];
      rest = w[2];
    }
  }
  rest = rest.replace(/^de\s+/i, '').trim();
  return rest ? { n: q ? rest : cap(rest), q, u } : { n: cap(s), q: 0, u: '' };
}
/* Cantidad bonita: 0,5 → ½ en cucharadas y unidades; los gramos y mililitros, redondeados. */
const fmtNum = (q, u) => {
  if (!(q > 0)) return '';
  if (['g', 'ml'].includes(u)) return String(q >= 100 ? Math.round(q / 5) * 5 : Math.round(q));
  const ent = Math.floor(q + 1e-6),
    fr = q - ent,
    F = [
      [0, ''],
      [0.25, '¼'],
      [1 / 3, '⅓'],
      [0.5, '½'],
      [2 / 3, '⅔'],
      [0.75, '¾'],
      [1, '']
    ],
    near = F.reduce((a, b) => (Math.abs(b[0] - fr) < Math.abs(a[0] - fr) ? b : a));
  if (Math.abs(near[0] - fr) < 0.06) {
    const e = near[0] === 1 ? ent + 1 : ent;
    return (e ? String(e) : '') + (near[1] ? (e ? ' ' : '') + near[1] : '') || '0';
  }
  return String(Math.round(q * 10) / 10).replace('.', ',');
};
const PLU = {
  diente: 'dientes',
  lata: 'latas',
  bote: 'botes',
  sobre: 'sobres',
  paquete: 'paquetes',
  pizca: 'pizcas',
  puñado: 'puñados',
  rebanada: 'rebanadas',
  loncha: 'lonchas',
  filete: 'filetes',
  ramita: 'ramitas',
  hoja: 'hojas',
  chorro: 'chorros',
  manojo: 'manojos',
  taza: 'tazas',
  vaso: 'vasos'
};
const fmtQ = (q, u) => {
  const n = fmtNum(q, u);
  if (!n) return '';
  return u ? `${n} ${q > 1 && PLU[u] ? PLU[u] : u}` : n;
};
const ingTxt = (x, k = 1) => {
  const q = fmtQ(x.q * k, x.u);
  return q ? `${q} ${x.u ? 'de ' : ''}${x.n}` : cap(x.n);
};
/* Clave para juntar el mismo ingrediente: sin tildes y en singular («Tomates» y «tomate» son lo mismo). */
const ingKey = n =>
  nt(n)
    .trim()
    .split(' ')
    .map(w => (w.length > 3 && /[nrldz]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) ? w.slice(0, -1) : w))
    .join(' ');
const ckTime = r => (+r.tp || 0) + (+r.tc || 0);
const fmtMin = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : m + ' min');
/* Alimentos que se evitan que lleva la receta. */
const ckNo = r => {
  const N = CK().pref.no.map(ingKey).filter(Boolean);
  if (!N.length) return [];
  const I2 = (r.ing || []).map(x => ' ' + ingKey(x.n) + ' ');
  return CK().pref.no.filter((n, i) => I2.some(k => k.includes(' ' + N[i] + ' ') || k.includes(' ' + N[i])));
};

/* ---------- Menú de la semana ---------- */
const ckSlot = (d, m) => ((CK().plan[d] || {})[m] || []).filter(e => e && e.id);
const ckSlotW = (d, m) => {
  const P = CK().plan;
  P[d] = isObjC(P[d]) ? P[d] : {};
  P[d][m] = Array.isArray(P[d][m]) ? P[d][m] : [];
  return P[d][m];
};
/* Quita días y comidas vacíos para que los datos no crezcan. */
const ckTidy = () => {
  const P = CK().plan;
  for (const d of Object.keys(P)) {
    if (!isObjC(P[d])) {
      delete P[d];
      continue;
    }
    for (const m of Object.keys(P[d])) if (!Array.isArray(P[d][m]) || !P[d][m].length) delete P[d][m];
    if (!Object.keys(P[d]).length) delete P[d];
  }
};
const ckEntName = e => (e.r ? (ckRec(e.r) || {}).n || 'Receta borrada' : e.t || '');
/* Cuándo se comió (o se va a comer) una receta por última vez antes de una fecha, y cuántas veces en total. */
function ckUse() {
  const o = {},
    P = CK().plan;
  Object.keys(P)
    .sort()
    .forEach(d =>
      ML.forEach(([m]) =>
        ((P[d] || {})[m] || []).forEach(e => {
          if (!e || !e.r) return;
          const u = (o[e.r] = o[e.r] || { n: 0, last: '', dates: [] });
          u.n++;
          u.dates.push(d);
          if (d <= TD()) u.last = d;
        })
      )
    );
  return o;
}
const ckLastBefore = (u, d) => ((u && u.dates) || []).filter(x => x < d).pop() || '';
/* Huecos de la semana: comidas que se planifican y aún están vacías. */
const ckGaps = (w = ckWk) =>
  ckWeek(w).flatMap(d =>
    ckML()
      .map(([m]) => [d, m])
      .filter(([d2, m]) => !ckSlot(d2, m).length)
  );
/* Puntos de una receta para sugerirla en un hueco: favorita, no repetida, que aproveche ingredientes de la semana, rápida si hace falta. */
function ckScore(r, d, m, ctx) {
  let s = Math.random() * 1.5;
  if (r.ml && r.ml.length && !r.ml.includes(m)) return -99;
  if (ckNo(r).length) return -99;
  if (r.fav) s += 3;
  const u = ctx.use[r.id],
    last = ckLastBefore(u, d);
  s -= 6 * (ctx.week.get(r.id) || 0); // cada vez que ya sale en la semana resta más (así no se repiten las favoritas)
  if (ctx.day && ctx.day.has(d + '|' + r.id)) s -= 20; // nunca dos veces el mismo día
  if (last) {
    const g = dd(d, last);
    s += g < 7 ? -4 : g < 14 ? -1.5 : g > 30 ? 1 : 0;
  } else s += 0.5;
  const K = new Set((r.ing || []).map(x => ingKey(x.n)));
  let sh = 0;
  ctx.ing.forEach(k => K.has(k) && sh++);
  s += Math.min(sh, 3) * 0.7;
  if (ctx.quick && ckTime(r) > 0) s += ckTime(r) <= 30 ? 1.5 : ckTime(r) > 60 ? -2 : 0;
  return s;
}
const ckCtx = (w, skip) => {
  const use = ckUse(),
    week = new Map(),
    day = new Set(),
    ing = new Set();
  ckWeek(w).forEach(d =>
    ML.forEach(([m]) =>
      ckSlot(d, m).forEach(e => {
        if (!e.r || e === skip) return;
        week.set(e.r, (week.get(e.r) || 0) + 1);
        day.add(d + '|' + e.r);
        const r = ckRec(e.r);
        if (r) (r.ing || []).forEach(x => ing.add(ingKey(x.n)));
      })
    )
  );
  return { use, week, day, ing };
};
/* Recetas ordenadas de mejor a peor para un hueco (sugerencias y alternativas). */
const ckSuggest = (d, m, skip) => {
  const ctx = { ...ckCtx(ckMon(d), skip), quick: true };
  return CK()
    .rec.map(r => [r, ckScore(r, d, m, ctx)])
    .filter(x => x[1] > -50)
    .sort((a, b) => b[1] - a[1])
    .map(x => x[0]);
};
/* Rellenar huecos: o = {ml: comidas a rellenar, quick: entre semana rápidas, fav: solo favoritas}. Devuelve cuántas puso. */
function ckFill(w, o) {
  const R = CK().rec.filter(r => !o.fav || r.fav);
  if (!R.length) return 0;
  const ctx = ckCtx(w);
  let n = 0;
  ckWeek(w).forEach((d, i) =>
    o.ml.forEach(m => {
      if (ckSlot(d, m).length) return;
      const best = R.map(r => [r, ckScore(r, d, m, { ...ctx, quick: o.quick && i < 5 })])
        .filter(x => x[1] > -9) // como mucho, una repetición por semana
        .sort((a, b) => b[1] - a[1])[0];
      if (!best) return;
      const r = best[0];
      ckSlotW(d, m).push({ id: id(), r: r.id, sv: CK().pref.sv });
      ctx.week.set(r.id, (ctx.week.get(r.id) || 0) + 1);
      ctx.day.add(d + '|' + r.id);
      (r.ing || []).forEach(x => ctx.ing.add(ingKey(x.n)));
      n++;
    })
  );
  return n;
}

/* ---------- Lista de lo que hace falta ---------- */
/* Secciones del súper. Primero palabras de cocina que Compra no conoce; luego, el icono de Compra (SHOP_IC). */
const CK_AIS = [
  'Frutas y verduras',
  'Carnicería',
  'Pescadería',
  'Lácteos y huevos',
  'Panadería',
  'Despensa',
  'Congelados',
  'Bebidas',
  'Otros'
];
const CK_AIS_IC = {
  'Frutas y verduras': ['apple', '#34c77b'],
  Carnicería: ['beef', '#ef4444'],
  Pescadería: ['fish', '#38bdf8'],
  'Lácteos y huevos': ['milk', '#7aa7ff'],
  Panadería: ['croissant', '#f0a83a'],
  Despensa: ['wheat', '#e5b85c'],
  Congelados: ['snowflake', '#7dd3fc'],
  Bebidas: ['cup-soda', '#f43f5e'],
  Otros: ['shopping-basket', '#94a3b8']
};
const CK_KW = [
  [/\b(congelad)/, 'Congelados'],
  [
    /\b(aceite|sal|pimienta|azucar|vinagre|especia|oregano|comino|pimenton|curry|canela|laurel|tomillo|romero|nuez moscada|levadura|maicena|tomate frito|tomate triturado|salsa|mostaza|mayonesa|ketchup|miel|caldo|pastilla de caldo|concentrado|cacao|chocolate)\b/,
    'Despensa'
  ],
  [
    /\b(perejil|cilantro|albahaca|hierbabuena|menta|aguacate|esparrago|judia verde|judias verdes|alcachofa|apio|jengibre|rabano|remolacha|boniato|nabo|lima|frutos rojos|mango|papaya)/,
    'Frutas y verduras'
  ],
  [/\b(atun en lata|atun|sardinas en lata|conserva)\b/, 'Despensa'],
  [
    /\b(gamba|langostino|calamar|sepia|pulpo|mejillon|almeja|merluza|bacalao|salmon|dorada|lubina|rape|boqueron|sardina|pescado)/,
    'Pescadería'
  ],
  [
    /\b(pollo|pavo|ternera|cerdo|cordero|conejo|carne|chorizo|morcilla|jamon|bacon|panceta|salchicha|lomo|solomillo|costilla|hamburguesa)/,
    'Carnicería'
  ],
  [/\b(queso|leche|yogur|nata|mantequilla|huevo|kefir|requeson)/, 'Lácteos y huevos'],
  [/\b(pan|tortilla de trigo|pan rallado|picatoste|biscote)\b/, 'Panadería']
];
const CK_FROM_IC = {
  'Frutas y verduras': ['apple', 'banana', 'citrus', 'cherry', 'grape', 'leafy-green', 'salad', 'carrot'],
  Carnicería: ['drumstick', 'ham', 'beef'],
  Pescadería: ['fish'],
  'Lácteos y huevos': ['milk', 'egg'],
  Panadería: ['croissant', 'cookie', 'sandwich'],
  Despensa: ['wheat', 'bean', 'soup', 'nut', 'popcorn', 'coffee', 'candy'],
  Congelados: ['snowflake', 'ice-cream-cone', 'pizza'],
  Bebidas: ['glass-water', 'cup-soda', 'wine', 'beer']
};
const ckAisle = n => {
  const k = nt(n);
  const kw = CK_KW.find(([r]) => r.test(k));
  if (kw) return kw[1];
  const ic = shopIco(n)[1];
  return Object.keys(CK_FROM_IC).find(a => CK_FROM_IC[a].includes(ic)) || 'Otros';
};
const ckL = (w = ckWk) => {
  const L = CK().lst;
  L[w] = isObjC(L[w]) ? L[w] : {};
  const o = L[w];
  for (const k of ['ok', 'no', 'q', 'sh']) if (!isObjC(o[k])) o[k] = {};
  if (!Array.isArray(o.x)) o.x = [];
  return o;
};
const ckLr = (w = ckWk) => {
  const o = CK().lst[w];
  return {
    ok: (o && o.ok) || {},
    no: (o && o.no) || {},
    q: (o && o.q) || {},
    sh: (o && o.sh) || {},
    x: (o && Array.isArray(o.x) && o.x) || []
  };
};
/* Suma de cantidades por unidad (g y kg juntos, ml/cl/l juntos). */
const toBase = (q, u) => (u === 'kg' ? [q * 1000, 'g'] : u === 'l' ? [q * 1000, 'ml'] : u === 'cl' ? [q * 10, 'ml'] : [q, u]);
const amtTxt = a => {
  const p = Object.entries(a.u)
    .filter(([, q]) => q > 0)
    .map(([u, q]) => (u === 'g' && q >= 1000 ? fmtQ(q / 1000, 'kg') : u === 'ml' && q >= 1000 ? fmtQ(q / 1000, 'l') : fmtQ(q, u)));
  return p.join(' + ');
};
/* Ingredientes de las recetas de la semana, juntos, con cantidades ajustadas a las raciones de cada comida. */
function ckNeeds(w = ckWk) {
  const M = new Map(),
    lr = ckLr(w);
  ckWeek(w).forEach(d =>
    ML.forEach(([m]) =>
      ckSlot(d, m).forEach(e => {
        const r = e.r && ckRec(e.r);
        if (!r) return;
        const k0 = (e.sv || r.sv || 1) / (r.sv || 1);
        (r.ing || []).forEach(x => {
          if (!x || !x.n) return;
          const k = ingKey(x.n);
          if (!k) return;
          const it = M.get(k) || { k, n: x.n, u: {}, some: false, rec: new Set() };
          if (x.q > 0) {
            const [q, u] = toBase(x.q * k0, x.u);
            it.u[u] = (it.u[u] || 0) + q;
          } else it.some = true;
          it.rec.add(r.n);
          M.set(k, it);
        });
      })
    )
  );
  const out = [...M.values()]
    .filter(it => !lr.no[it.k])
    .map(it => ({ ...it, amt: lr.q[it.k] != null ? lr.q[it.k] : amtTxt(it), rec: [...it.rec] }));
  lr.x.forEach(x => out.push({ k: 'x:' + x.id, n: x.n, amt: x.q || '', rec: [], man: x.id }));
  return out.map(it => ({ ...it, ai: ckAisle(it.n), st: ckItSt(it, lr) }));
}
/* Estado de una línea: 'ok' (comprado o ya en casa), 'cart' (pasada a la lista de Compra, sin comprar) o '' (pendiente).
   Si se pasó a Compra, manda lo que se marque allí. */
function ckItSt(it, lr) {
  const sid = lr.sh[it.k],
    s = sid && S.shop.find(x => x.id === sid);
  if (s) return s.done ? 'ok' : 'cart';
  return lr.ok[it.k] ? 'ok' : '';
}

/* ---------- Piezas de la vista ---------- */
const ckPh = (r, cls = '') => {
  const [ic, c] = ckCI(r && r.cat);
  return r && r.photo
    ? `<span class="ckph ${cls}"><img src="${esc(r.photo)}" alt="" loading="lazy"></span>`
    : `<span class="ckph ${cls} np" style="--c:${c}">${I(ic)}</span>`;
};
const ckMeta = r => {
  const t = ckTime(r);
  return [t ? `${I('clock', 'sm')} ${fmtMin(t)}` : '', r.dif ? DIF[r.dif] : '', r.sv ? `${r.sv} rac.` : ''].filter(Boolean).join(' · ');
};
/* Tarjeta de una receta (biblioteca, favoritas, ideas). */
const ckCard = (r, extra = '') =>
  `<div class="ckc"><button class="ckcb" data-a="ckr" data-i="${r.id}" aria-label="Ver ${esc(r.n)}">${ckPh(r)}<span class="ckcn">${esc(r.n)}</span><span class="ckcm">${ckMeta(r) || esc(r.cat || '')}</span>${extra ? `<span class="ckcx">${extra}</span>` : ''}</button><button class="ckfav${r.fav ? ' on' : ''}" data-a="ckfav" data-i="${r.id}" aria-label="${r.fav ? 'Quitar de favoritas' : 'Añadir a favoritas'}" aria-pressed="${!!r.fav}">${I('heart', 'sm')}</button></div>`;
/* Plato del menú (se puede arrastrar en el ordenador; al tocarlo, sus opciones). */
const ckEnt = (d, m, e) => {
  const r = e.r && ckRec(e.r),
    sv = e.r && e.sv && e.sv !== CK().pref.sv ? `<i class="cksv">${e.sv}p</i>` : '';
  return `<button class="cke${e.r ? '' : ' nt'}${e.r && !r ? ' gone' : ''}" draggable="true" data-ck="${d}|${m}|${e.id}" data-a="cke" data-i="${d}|${m}|${e.id}">${e.r ? ckPh(r, 'xs') : `<span class="ckph xs np" style="--c:var(--mu)">${I('message-square')}</span>`}<span class="cken">${esc(ckEntName(e))}</span>${sv}</button>`;
};
const ckAddBtn = (d, m, lbl) =>
  `<button class="ckadd" data-a="ckpick" data-i="${d}|${m}" aria-label="Añadir a ${mlName(m)} del ${ckDayN(d).toLowerCase()}">${I('plus', 'sm')}${lbl ? `<span>${lbl}</span>` : ''}</button>`;
const ckWkNav = () => {
  const l = ckWkLabel(ckWk);
  return `<div class="ckwn"><button class="ib" data-a="ckwk" data-i="-1" aria-label="Semana anterior">${I('chevron-left')}</button><div class="ckwt"><b>${l.t || l.r}</b>${l.t ? `<span class="mu">${l.r}</span>` : ''}</div><button class="ib" data-a="ckwk" data-i="1" aria-label="Semana siguiente">${I('chevron-right')}</button>${l.t === 'Esta semana' ? '' : `<button class="btn ghost sm" data-a="ckwk" data-i="0">Hoy</button>`}</div>`;
};
/* Comida que toca ahora (para resaltar la próxima). */
const ckNowMeal = () => {
  const h = new Date().getHours();
  return h < 11 ? 'des' : h < 16 ? 'com' : h < 19 ? 'mer' : h < 23 ? 'cen' : '';
};

/* ---------- Pestaña «Inicio» ---------- */
function ckIni() {
  const c = CK(),
    td = TD(),
    w0 = ckMon(td),
    act = ckML(),
    tot = act.length * 7,
    hechos = ckWeek(w0).reduce((a, d) => a + act.filter(([m]) => ckSlot(d, m).length).length, 0),
    now = ckNowMeal(),
    nx = act.findIndex(([m]) => m === now),
    hoy = act
      .map(
        ([m, l, ic], i) =>
          `<div class="cktm${i === nx ? ' nx' : ''}${nx > i ? ' past' : ''}"><div class="cktl">${I(ic, 'sm')} ${l}${i === nx ? '<span class="chip ac">Ahora</span>' : ''}</div><div class="ckts">${ckSlot(
            td,
            m
          )
            .map(e => ckEnt(td, m, e))
            .join('')}${ckAddBtn(td, m, ckSlot(td, m).length ? '' : 'Añadir')}</div></div>`
      )
      .join(''),
    man = addD(td, 1),
    manL = act
      .map(([m, l]) => {
        const L = ckSlot(man, m);
        return L.length ? `<span class="ckmn"><b>${l}:</b> ${L.map(e => esc(ckEntName(e))).join(', ')}</span>` : '';
      })
      .filter(Boolean)
      .join(''),
    need = ckNeeds(w0),
    pend = need.filter(x => x.st !== 'ok').length,
    dots = ckWeek(w0)
      .map(d => {
        const n = act.filter(([m]) => ckSlot(d, m).length).length;
        return `<span class="ckdot${d === td ? ' td' : ''}" title="${ckDayN(d)}: ${n} de ${act.length}"><i style="--p:${act.length ? n / act.length : 0}"></i><b>${ckDayN(d)[0]}</b></span>`;
      })
      .join('');
  const favs = c.rec.filter(r => r.fav),
    use = ckUse(),
    ideas = c.rec
      .filter(r => !ckNo(r).length && !ckWeek(w0).some(d => ML.some(([m]) => ckSlot(d, m).some(e => e.r === r.id))))
      .map(r => [r, use[r.id] ? use[r.id].last : ''])
      .sort((a, b) => (a[1] || '0').localeCompare(b[1] || '0') || (b[0].fav ? 1 : 0) - (a[0].fav ? 1 : 0))
      .slice(0, 8);
  const C = {
    hoy: panel(
      'comidas',
      'hoy',
      `${I('utensils')} Hoy · ${ckDayN(td).toLowerCase()} ${+td.slice(8)} ${MS[+td.slice(5, 7)]}`,
      `<div class="cktoday">${hoy}</div>${manL ? `<div class="ckman"><span class="mu">Mañana</span>${manL}</div>` : ''}`,
      'wide'
    ),
    sem: panel(
      'comidas',
      'sem',
      `${I('calendar-range')} Esta semana <span class="cnt">${hechos} de ${tot}</span>`,
      `<div class="ckprog"><i style="width:${tot ? Math.round((hechos / tot) * 100) : 0}%"></i></div><div class="ckdots">${dots}</div><div class="mu cksm">${hechos === tot ? 'Todas las comidas planificadas.' : `${tot - hechos} comida${tot - hechos === 1 ? '' : 's'} sin planificar.`}${pend ? ` · ${pend} cosa${pend === 1 ? '' : 's'} por comprar.` : ''}</div><div class="ckqa"><button class="btn sm" data-a="cktab" data-i="sem">${I('calendar-range', 'sm')} Planificar la semana</button><button class="btn ghost sm" data-a="cktab" data-i="lis">${I('shopping-cart', 'sm')} Lista de la compra${pend ? ` <span class="ckn">${pend}</span>` : ''}</button>${c.rec.length && hechos < tot ? `<button class="btn ghost sm" data-a="ckfill">${I('sparkles', 'sm')} Rellenar huecos</button>` : ''}<button class="btn ghost sm" data-a="ckpref">${I('users', 'sm')} Preferencias</button></div>`
    ),
    fav: panel(
      'comidas',
      'fav',
      `${I('heart')} Favoritas${favs.length ? ` <span class="cnt">${favs.length}</span>` : ''}`,
      favs.length
        ? `<div class="ckrow">${favs.map(r => ckCard(r)).join('')}</div>`
        : empty(c.rec.length ? 'Toca el corazón de una receta para tenerla aquí a mano.' : 'Aquí saldrán tus recetas favoritas.')
    ),
    ideas: panel(
      'comidas',
      'ideas',
      `${I('sparkles')} Ideas para esta semana`,
      ideas.length
        ? `<div class="ckrow">${ideas.map(([r, l]) => ckCard(r, l ? 'La última vez, ' + rel(l) : 'Todavía no la has comido')).join('')}</div>`
        : empty(
            c.rec.length
              ? 'Ya están todas tus recetas en el menú de esta semana.'
              : 'Cuando tengas recetas, aquí te propondré las que hace más tiempo que no comes.'
          )
    )
  };
  VIS.comidas = ord('comidas', ['hoy', 'sem', 'fav', 'ideas']);
  const start = c.rec.length
    ? ''
    : `<div class="ckstart"><span class="ckph np lg" style="--c:#f97362">${I('chef-hat')}</span><div><b>Empieza por tus recetas</b><div class="mu">Apunta las que sueles cocinar (o pega una que te guste) y luego organiza la semana, prepara la lista de la compra y guarda tus menús.</div></div><div class="ckqa"><button class="btn" data-a="ckrn">${I('plus', 'sm')} Nueva receta</button><button class="btn ghost" data-a="ckimp">${I('clipboard-list', 'sm')} Pegar una receta</button></div></div>`;
  return start + `<div class="grid2">${VIS.comidas.map(k => C[k]).join('')}</div>`;
}

/* ---------- Pestaña «Semana» ---------- */
function ckSem() {
  const td = TD(),
    act = ckML(),
    gaps = ckGaps().length,
    days = ckWeek()
      .map(
        d =>
          `<div class="ckday${d === td ? ' td' : ''}${d < td ? ' past' : ''}"><div class="ckdh"><b>${ckDayN(d)}</b><span>${d === td ? 'hoy' : +d.slice(8) + ' ' + MS[+d.slice(5, 7)]}</span><button class="ib ckdm" data-a="ckday" data-i="${d}" aria-label="Opciones del ${ckDayN(d).toLowerCase()}">${I('ellipsis', 'sm')}</button></div>${act
            .map(
              ([m, l]) =>
                `<div class="ckslot" data-drop="${d}|${m}"><span class="cksl">${l}</span><div class="ckss">${ckSlot(d, m)
                  .map(e => ckEnt(d, m, e))
                  .join('')}${ckAddBtn(d, m)}</div></div>`
            )
            .join('')}</div>`
      )
      .join('');
  const tools = `<div class="cktools"><button class="btn sm" data-a="ckfill"${CK().rec.length ? '' : ' disabled'}>${I('sparkles', 'sm')} Rellenar huecos${gaps ? ` <span class="ckn">${gaps}</span>` : ''}</button><button class="btn ghost sm" data-a="cktab" data-i="lis">${I('shopping-cart', 'sm')} Lista</button><button class="btn ghost sm ckmore2" data-a="ckwm" aria-label="Más opciones de la semana">${I('ellipsis', 'sm')} Más</button></div>`;
  return `${ckWkNav()}${tools}<div class="ckweek">${days}</div><div class="mu ckhint">${gaps ? `${gaps} comida${gaps === 1 ? '' : 's'} sin planificar. ` : ''}Toca un plato para verlo, cambiar raciones, moverlo o copiarlo${matchMedia('(pointer: fine)').matches ? '; o arrástralo a otro hueco' : ''}. Los cambios se guardan solos.</div>`;
}

/* ---------- Pestaña «Recetas» ---------- */
function ckFilt() {
  const q = nt(ckF.q).trim(),
    have = ckF.have
      .split(/[,;\n]/)
      .map(x => ingKey(x))
      .filter(Boolean),
    use = ckUse();
  let L = CK().rec.filter(
    r =>
      (!q || nt([r.n, r.d, r.cat, ...(r.tags || []), ...(r.ing || []).map(x => x.n)].join(' ')).includes(q)) &&
      (!ckF.fav || r.fav) &&
      (!ckF.t || (ckTime(r) > 0 && ckTime(r) <= ckF.t)) &&
      (!ckF.cat || r.cat === ckF.cat) &&
      (!ckF.ml || !r.ml || !r.ml.length || r.ml.includes(ckF.ml))
  );
  if (have.length) {
    const sc = r => {
      const K = (r.ing || []).map(x => ' ' + ingKey(x.n) + ' ');
      return have.filter(h => K.some(k => k.includes(' ' + h))).length;
    };
    return L.map(r => [r, sc(r), (r.ing || []).length])
      .filter(x => x[1] > 0)
      .sort((a, b) => b[1] - a[1] || a[2] - b[2])
      .map(([r, n, t]) => ({ r, x: `Tienes ${n} de ${t} ingrediente${t === 1 ? '' : 's'}` }));
  }
  const O = {
    rec: (a, b) => (b.ts || 0) - (a.ts || 0),
    az: (a, b) => a.n.localeCompare(b.n, 'es'),
    rap: (a, b) => (ckTime(a) || 999) - (ckTime(b) || 999),
    uso: (a, b) => ((use[b.id] || {}).n || 0) - ((use[a.id] || {}).n || 0),
    old: (a, b) => ((use[a.id] || {}).last || '0').localeCompare((use[b.id] || {}).last || '0')
  };
  return L.sort(O[ckF.ord] || O.rec).map(r => ({ r, x: ckNo(r).length ? 'Lleva ' + ckNo(r).join(', ').toLowerCase() : '' }));
}
const ckGridHTML = () => {
  const L = ckFilt();
  if (!CK().rec.length)
    return empty(
      `Aún no tienes recetas.<br><button class="btn sm" data-a="ckrn" style="margin-top:10px">${I('plus', 'sm')} Crear la primera</button>`
    );
  return L.length
    ? `<div class="ckgrid">${L.map(o => ckCard(o.r, o.x)).join('')}</div>`
    : empty(ckF.have ? 'Ninguna receta lleva esos ingredientes.' : 'Ninguna receta encaja con la búsqueda.');
};
function ckRecs() {
  const n = CK().rec.length,
    act = (ckF.fav ? 1 : 0) + (ckF.t ? 1 : 0) + (ckF.cat ? 1 : 0) + (ckF.ml ? 1 : 0);
  const chip = (a, i, on, l) => `<button class="ckch${on ? ' on' : ''}" data-a="${a}" data-i="${i}" aria-pressed="${on}">${l}</button>`;
  return `<div class="cktools"><button class="btn sm" data-a="ckrn">${I('plus', 'sm')} Nueva receta</button><button class="btn ghost sm" data-a="ckimp">${I('clipboard-list', 'sm')} Pegar una receta</button><span class="sp"></span><span class="mu">${n} receta${n === 1 ? '' : 's'}</span></div>
  <div class="ckfil"><label class="cksrch">${I('search', 'sm')}<input id="ckq" type="search" placeholder="Buscar receta o ingrediente" value="${esc(ckF.q)}" autocomplete="off"></label>
  <div class="ckchs">${chip('ckff', 'fav', ckF.fav, `${I('heart', 'sm')} Favoritas`)}${[15, 30, 60].map(t => chip('ckft', t, ckF.t === t, `≤ ${t} min`)).join('')}${chip('ckfh', '', !!ckF.have || ckF.hv, `${I('cooking-pot', 'sm')} Con lo que tengo`)}</div>
  <div class="ckchs"><select id="ckfc" aria-label="Categoría"><option value="">Todas las categorías</option>${CK_CAT.filter(c =>
    CK().rec.some(r => r.cat === c)
  )
    .map(c => `<option ${ckF.cat === c ? 'selected' : ''}>${c}</option>`)
    .join(
      ''
    )}</select><select id="ckfm" aria-label="Comida"><option value="">Cualquier comida</option>${ML.map(([k, l]) => `<option value="${k}" ${ckF.ml === k ? 'selected' : ''}>${l}</option>`).join('')}</select><select id="ckfo" aria-label="Ordenar"><option value="rec" ${ckF.ord === 'rec' ? 'selected' : ''}>Recientes</option><option value="az" ${ckF.ord === 'az' ? 'selected' : ''}>De la A a la Z</option><option value="rap" ${ckF.ord === 'rap' ? 'selected' : ''}>Más rápidas</option><option value="uso" ${ckF.ord === 'uso' ? 'selected' : ''}>Más usadas</option><option value="old" ${ckF.ord === 'old' ? 'selected' : ''}>Hace más que no las comes</option></select>${act ? `<button class="link mu" data-a="ckfx">Quitar filtros</button>` : ''}</div>
  ${ckF.have || ckF.hv ? `<label class="cksrch hv">${I('cooking-pot', 'sm')}<input id="ckhv" placeholder="¿Qué tienes? Ej.: pollo, arroz, pimiento" value="${esc(ckF.have)}" autocomplete="off"></label>` : ''}</div>
  <div id="ckgrid">${ckGridHTML()}</div>`;
}

/* ---------- Pestaña «Lista» ---------- */
function ckLis() {
  const N = ckNeeds(),
    planned = ckWeek().some(d => ML.some(([m]) => ckSlot(d, m).some(e => e.r))),
    P = N.filter(x => x.st !== 'ok'),
    D = N.filter(x => x.st === 'ok'),
    sinPasar = P.filter(x => x.st === '').length;
  const row = it =>
    `<div class="row ckli${it.st === 'ok' ? ' is-done' : ''}"><input type="checkbox" class="ck" data-a="cklt" data-i="${esc(it.k)}" ${it.st === 'ok' ? 'checked' : ''} aria-label="${esc(it.n)}: comprado o ya en casa"><button class="link g" data-a="cklq" data-i="${esc(it.k)}" title="Cambiar la cantidad"><span class="tt">${esc(cap(it.n.toLowerCase()))}</span>${it.amt ? ` <b class="ckam">${esc(it.amt)}</b>` : ''}${it.rec.length ? `<em class="mu">${esc(it.rec.join(' · '))}</em>` : it.man ? '<em class="mu">Añadido a mano</em>' : ''}</button>${it.st === 'cart' ? `<span class="chip ac" title="Está en tu lista de Compra">${I('shopping-cart', 'sm')}</span>` : ''}<button class="ib" data-a="cklx" data-i="${esc(it.k)}" aria-label="Quitar ${esc(it.n)} de la lista">${I('x', 'sm')}</button></div>`;
  const groups = CK_AIS.map(a => [a, P.filter(x => x.ai === a)])
    .filter(([, L]) => L.length)
    .map(
      ([a, L]) =>
        `<div class="ckgh">${tile(...CK_AIS_IC[a])}<b>${a}</b><span class="mu">${L.length}</span></div>${L.sort((x, y) =>
          x.n.localeCompare(y.n, 'es')
        )
          .map(row)
          .join('')}`
    )
    .join('');
  const lr = ckLr(),
    hidden = Object.keys(lr.no).length + Object.keys(lr.q).length;
  return `${ckWkNav()}<div class="grid2"><div class="card wide" data-v="comidas" data-k="lis"><h3><span class="t">${I('shopping-cart')} Lista de la compra <span class="cnt">${P.length ? P.length + ' por comprar' : ''}</span></span></h3>
  ${
    !N.length
      ? empty(
          planned
            ? 'Las recetas de esta semana no tienen ingredientes apuntados.'
            : `Cuando pongas recetas en el menú de la semana, aquí saldrá todo lo que necesitas, junto y por secciones del súper.<br><button class="btn sm" data-a="cktab" data-i="sem" style="margin-top:10px">${I('calendar-range', 'sm')} Planificar la semana</button>`
        )
      : `<div class="mu cksm">Sale del menú de la semana y se actualiza solo. Marca lo que ya tienes en casa o lo que compres.</div>${groups || '<div class="empty">Ya lo tienes todo.</div>'}${D.length ? `<details class="ckdone"><summary>Comprado o en casa · ${D.length}</summary>${D.map(row).join('')}</details>` : ''}`
  }
  <div class="f inl ckaddm"><input id="ckx" placeholder="Añadir algo más (ej. servilletas)" autocomplete="off"><button class="btn ghost" data-a="cklx2">${I('plus')} Añadir</button></div>
  <div class="ckqa">${sinPasar ? `<button class="btn" data-a="cksend">${I('shopping-cart', 'sm')} Pasar ${sinPasar} a la lista de Compra</button>` : ''}${hidden ? `<button class="btn ghost sm" data-a="cklr">${I('undo-2', 'sm')} Deshacer cambios a mano</button>` : ''}</div>
  <div class="mu cksm">Al pasarlas a Compra puedes usar tus tiendas y pasillos; lo que marques allí se marca aquí también.</div></div></div>`;
}

/* ---------- Pestaña «Menús» (guardados) ---------- */
function ckMen() {
  const T = CK().tpl;
  const card = t => {
    const n = t.d.reduce((a, d) => a + ML.reduce((b, [m]) => b + ((d && d[m]) || []).length, 0), 0);
    return `<div class="card ckmc" data-v="comidas" data-k="tpl-${t.id}"><h3><span class="t">${I('book-open')} ${esc(t.n)} <span class="cnt">${n} plato${n === 1 ? '' : 's'}</span></span><button class="ib" data-a="cktpm" data-i="${t.id}" aria-label="Opciones de ${esc(t.n)}">${I('ellipsis')}</button></h3><div class="ckmd">${t.d
      .map((d, i) => {
        const L = ML.flatMap(([m]) => ((d && d[m]) || []).map(e => ckEntName(e)));
        return `<div><b>${CK_DAYS[i].slice(0, 3)}</b><span>${L.length ? esc(L.join(', ')) : '<i class="mu">—</i>'}</span></div>`;
      })
      .join(
        ''
      )}</div><div class="ckqa"><button class="btn sm" data-a="ckuse" data-i="${t.id}">${I('calendar-range', 'sm')} Usar en una semana</button></div></div>`;
  };
  return `<div class="cktools"><button class="btn sm" data-a="cksave">${I('save', 'sm')} Guardar la semana como menú</button><span class="sp"></span><span class="mu">${T.length} menú${T.length === 1 ? '' : 's'}</span></div>${
    T.length
      ? `<div class="grid2">${T.map(card).join('')}</div>`
      : `<div class="card">${empty('Guarda una semana que te guste (habitual, saludable, rápida, de invierno…) para volver a usarla cuando quieras.')}</div>`
  }`;
}

function vComidas() {
  if (!['ini', 'sem', 'rec', 'lis', 'men'].includes(ckTab)) ckTab = 'ini';
  const tabs = `<div class="seg dtabs cktabs" role="tablist" aria-label="Menú">${[
    ['ini', 'Inicio'],
    ['sem', 'Semana'],
    ['rec', 'Recetas'],
    ['lis', 'Lista'],
    ['men', 'Menús']
  ]
    .map(
      ([k, l]) =>
        `<button role="tab" class="${ckTab === k ? 'on' : ''}" aria-selected="${ckTab === k}" data-a="cktab" data-i="${k}">${l}</button>`
    )
    .join('')}</div>`;
  const body = { ini: ckIni, sem: ckSem, rec: ckRecs, lis: ckLis, men: ckMen }[ckTab]();
  if (ckTab !== 'ini') VIS.comidas = [];
  return `<div class="hdr dinh"><div><h2>Menú</h2></div></div>${tabs}<div class="ckbody ck-${ckTab}">${body}</div>`;
}

/* Después de pintar: búsqueda sin perder el foco, filtros y arrastrar platos entre huecos (ordenador). */
function ckMount() {
  const x = $('#ckx');
  if (x) x.onkeydown = e => e.key === 'Enter' && (e.preventDefault(), A.cklx2());
  const q = $('#ckq'),
    hv = $('#ckhv'),
    upd = () => {
      const g = $('#ckgrid');
      if (g) g.innerHTML = ckGridHTML();
    };
  if (q)
    q.oninput = () => {
      ckF.q = q.value;
      upd();
    };
  if (hv) {
    hv.oninput = () => {
      ckF.have = hv.value;
      upd();
    };
    if (ckF.hv && !ckF.have) hv.focus();
  }
  [
    ['#ckfc', 'cat'],
    ['#ckfm', 'ml'],
    ['#ckfo', 'ord']
  ].forEach(([s, k]) => {
    const e = $(s);
    if (e)
      e.onchange = () => {
        ckF[k] = e.value;
        render();
      };
  });
}
/* Arrastrar un plato a otro hueco (ratón). Se mueve; con Ctrl o Alt pulsado, se copia. */
let ckDrag = null;
document.addEventListener('dragstart', e => {
  const b = e.target.closest && e.target.closest('[data-ck]');
  if (!b) return;
  ckDrag = b.dataset.ck;
  e.dataTransfer.effectAllowed = 'copyMove';
  e.dataTransfer.setData('text/plain', ckEntName((ckFind(ckDrag) || {}).e || {}));
  b.classList.add('dragging');
});
document.addEventListener('dragover', e => {
  const s = ckDrag && e.target.closest && e.target.closest('[data-drop]');
  document.querySelectorAll('.ckslot.dropto').forEach(x => x !== s && x.classList.remove('dropto'));
  if (!s) return;
  e.preventDefault();
  s.classList.add('dropto');
});
document.addEventListener('drop', e => {
  const s = ckDrag && e.target.closest && e.target.closest('[data-drop]');
  if (!s) return;
  e.preventDefault();
  const [d, m] = s.dataset.drop.split('|');
  ckMoveTo(ckDrag, d, m, e.ctrlKey || e.altKey || e.metaKey);
  ckDrag = null;
});
document.addEventListener('dragend', () => {
  ckDrag = null;
  document.querySelectorAll('.ckslot.dropto, .cke.dragging').forEach(x => x.classList.remove('dropto', 'dragging'));
});
/* Buscar un plato por «fecha|comida|id». */
function ckFind(k) {
  const [d, m, i] = String(k).split('|'),
    L = ckSlot(d, m),
    e = L.find(x => x.id === i);
  return e ? { d, m, e } : null;
}
function ckMoveTo(k, d, m, copy) {
  const f = ckFind(k);
  if (!f) return;
  if (f.d === d && f.m === m && !copy) return;
  const n = { ...f.e, id: id() };
  if (!copy) {
    const L = ckSlotW(f.d, f.m);
    L.splice(L.indexOf(f.e), 1);
  }
  ckSlotW(d, m).push(n);
  ckTidy();
  ch();
  toast(`${ckEntName(n)} ${copy ? 'copiada' : 'movida'} a ${mlName(m).toLowerCase()} del ${ckDayN(d).toLowerCase()}`);
}
