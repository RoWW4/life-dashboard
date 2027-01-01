'use strict';
/* Pestaña «Calorías» de la sección «Menú»: lo comido cada día, repartido en comidas (desayuno, comida, merienda,
   cena y picoteo), con calorías, proteínas, carbohidratos y grasas frente al objetivo del día.
   Datos en S.nutri = {obj: {kcal, p, c, g, perf}, dia: {'AAAA-MM-DD': [apunte]}, mis: [alimento]}.
   apunte: {id, m (comida), n, e, q (cantidad), u ('g' | 'ud' | 'r'), un (nombre de la unidad), uw (gramos por unidad),
            b: [kcal, p, c, g por 100 g] (no en «rápido»), kcal, p, c, g (ya calculados para esa cantidad)}.
   alimento (tuyos y escaneados): {id, n, e, b, un, uw, bc}.
   La ventana de añadir y el escáner están en formularios-calorias.js; los botones, en acciones-calorias.js. */

/* Comidas del día: [id, nombre, dibujo, hora a partir de la que se propone, color]. */
const NU_MEAL = [
  ['des', 'Desayuno', '☕', 0, '#f0a83a'],
  ['com', 'Comida', '🍽️', 12, '#34c77b'],
  ['mer', 'Merienda', '🍎', 17, '#ec84f7'],
  ['cen', 'Cena', '🌙', 20, '#7aa7ff'],
  ['pic', 'Picoteo', '🍿', 99, '#2dd4bf']
];
/* Comida que toca a esta hora (para abrir «Añadir» en la buena). */
const nuMealNow = () => {
  const h = new Date().getHours();
  return h < 12 ? 'des' : h < 17 ? 'com' : h < 20 ? 'mer' : 'cen';
};
/* Raciones que se repiten en varios alimentos: [nombre, gramos]. */
const NU_LECHE = [
    ['taza', 200],
    ['chorrito', 30]
  ],
  NU_PLATO = [
    ['plato pequeño', 150],
    ['plato grande', 350]
  ];
/* Alimentos de uso diario, por 100 g (o 100 ml): [id, nombre, dibujo, kcal, proteínas, carbohidratos, grasas, unidad, g por unidad,
   otras raciones [[nombre, g]…] (opcional)]. Lo que se unta va por «capa fina» / «capa generosa» (lo que se pone en una tostada).
   Valores aproximados de tablas públicas de composición de alimentos; bastan para llevar la cuenta del día. */
const NU_FOOD = [
  ['huevo', 'Huevo', '🥚', 143, 12.6, 0.7, 9.5, 'huevo', 55, [['huevo grande', 65]]],
  ['clara', 'Claras de huevo', '🥚', 52, 10.9, 0.7, 0.2, 'clara', 33],
  ['lsemi', 'Leche semidesnatada', '🥛', 46, 3.3, 4.8, 1.6, 'vaso', 250, NU_LECHE],
  ['lent', 'Leche entera', '🥛', 63, 3.2, 4.7, 3.6, 'vaso', 250, NU_LECHE],
  ['ldes', 'Leche desnatada', '🥛', 35, 3.4, 5, 0.1, 'vaso', 250, NU_LECHE],
  ['avena-b', 'Bebida de avena', '🥛', 45, 1, 7, 1.5, 'vaso', 250, NU_LECHE],
  ['yogur', 'Yogur natural', '🥣', 61, 3.5, 4.7, 3.3, 'yogur', 125],
  ['griego', 'Yogur griego', '🥣', 122, 3.6, 4.5, 10, 'yogur', 125],
  ['skyr', 'Skyr o yogur alto en proteínas', '🥣', 62, 10, 4, 0.2, 'yogur', 150],
  ['qbatido', 'Queso fresco batido 0 %', '🥣', 46, 8, 3.5, 0.2, 'cucharada', 30, [['tarrina', 250]]],
  ['qfresco', 'Queso fresco (tipo Burgos)', '🧀', 180, 12.5, 3, 13, 'ración', 60],
  ['qcurado', 'Queso curado', '🧀', 400, 26, 0.5, 33, 'cuña', 30],
  ['qlonchas', 'Queso en lonchas', '🧀', 300, 20, 1.5, 24, 'loncha', 20],
  ['mozza', 'Mozzarella', '🧀', 250, 18, 2, 19, 'ración', 60],
  [
    'mantequilla',
    'Mantequilla',
    '🧈',
    717,
    0.9,
    0.1,
    81,
    'capa fina',
    5,
    [
      ['capa generosa', 10],
      ['cucharada', 15]
    ]
  ],
  [
    'margarina',
    'Margarina',
    '🧈',
    540,
    0.2,
    0.5,
    60,
    'capa fina',
    5,
    [
      ['capa generosa', 10],
      ['cucharada', 15]
    ]
  ],
  [
    'qcrema',
    'Queso crema para untar',
    '🧀',
    235,
    5.4,
    4,
    22,
    'capa fina',
    15,
    [
      ['capa generosa', 30],
      ['cucharada', 20]
    ]
  ],
  ['tomrallado', 'Tomate rallado', '🍅', 20, 0.9, 3.5, 0.2, 'tostada', 30, [['cucharada', 15]]],
  [
    'crcacahuete',
    'Crema de cacahuete',
    '🥜',
    600,
    25,
    15,
    50,
    'capa fina',
    10,
    [
      ['capa generosa', 20],
      ['cucharada', 15]
    ]
  ],
  ['pate', 'Paté', '🥫', 320, 12, 3, 29, 'capa fina', 10, [['capa generosa', 20]]],
  ['aceite', 'Aceite de oliva', '🫒', 884, 0, 0, 100, 'chorrito', 5, [['cucharada', 10]]],
  [
    'pan',
    'Pan de barra',
    '🥖',
    265,
    9,
    49,
    3.2,
    'trozo',
    40,
    [
      ['media barra', 110],
      ['barra entera', 220]
    ]
  ],
  ['panint', 'Pan integral', '🍞', 247, 13, 41, 3.4, 'rebanada', 30],
  ['molde', 'Pan de molde', '🍞', 260, 8, 47, 4, 'rebanada', 25],
  ['tostada', 'Tostadas o biscotes', '🍞', 410, 11, 72, 7, 'tostada', 9],
  ['avena', 'Copos de avena', '🥣', 379, 13, 60, 6.5, 'puñado', 40],
  ['cereales', 'Cereales de desayuno', '🥣', 380, 7, 84, 1.5, 'bol', 30],
  ['galleta', 'Galletas tipo María', '🍪', 440, 7, 72, 13, 'galleta', 6],
  ['arroz', 'Arroz cocido', '🍚', 130, 2.7, 28, 0.3, 'plato', 200, NU_PLATO],
  ['arrozc', 'Arroz crudo', '🍚', 360, 7, 79, 0.6, 'ración', 80],
  ['pasta', 'Pasta cocida', '🍝', 158, 5.8, 31, 0.9, 'plato', 200, NU_PLATO],
  ['pastac', 'Pasta cruda', '🍝', 359, 12.5, 72, 1.5, 'ración', 80],
  ['patata', 'Patata cocida o al horno', '🥔', 87, 1.9, 20, 0.1, 'patata', 150],
  ['fritas', 'Patatas fritas', '🍟', 312, 3.4, 41, 15, 'ración', 100],
  ['lentejas', 'Lentejas cocidas', '🫘', 116, 9, 20, 0.4, 'plato', 250, NU_PLATO],
  ['garbanzos', 'Garbanzos cocidos', '🫘', 164, 8.9, 27, 2.6, 'plato', 250, NU_PLATO],
  ['alubias', 'Alubias cocidas', '🫘', 127, 8.7, 22, 0.5, 'plato', 250, NU_PLATO],
  ['pollo', 'Pechuga de pollo a la plancha', '🍗', 165, 31, 0, 3.6, 'filete', 120],
  ['muslo', 'Muslo de pollo', '🍗', 209, 26, 0, 11, 'muslo', 100],
  ['ternera', 'Filete de ternera', '🥩', 180, 26, 0, 8, 'filete', 120],
  ['picada', 'Carne picada', '🥩', 250, 17, 0, 20, 'ración', 125],
  ['lomo', 'Lomo de cerdo', '🍖', 190, 28, 0, 8, 'filete', 100],
  ['serrano', 'Jamón serrano', '🥓', 241, 31, 0, 13, 'loncha', 15],
  ['york', 'Jamón cocido', '🥓', 110, 18, 1.5, 3.5, 'loncha', 15],
  ['pavo', 'Pechuga de pavo (fiambre)', '🦃', 105, 18, 3, 2, 'loncha', 15],
  ['chorizo', 'Chorizo', '🌭', 455, 24, 2, 38, 'loncha', 6],
  ['salmon', 'Salmón', '🐟', 208, 20, 0, 13, 'filete', 150],
  ['merluza', 'Merluza', '🐠', 90, 18, 0, 1.5, 'filete', 150],
  ['atun', 'Atún en aceite (escurrido)', '🥫', 198, 29, 0, 8, 'lata', 56],
  ['atunn', 'Atún al natural', '🥫', 116, 26, 0, 1, 'lata', 56],
  ['gambas', 'Gambas', '🦐', 99, 24, 0.2, 0.3, 'ración', 100],
  ['tofu', 'Tofu', '🧊', 144, 15.8, 3, 8.7, 'ración', 100],
  ['lechuga', 'Lechuga o ensalada verde', '🥗', 15, 1.4, 2.9, 0.2, 'plato', 100],
  ['tomate', 'Tomate', '🍅', 18, 0.9, 3.9, 0.2, 'tomate', 120],
  ['cebolla', 'Cebolla', '🧅', 40, 1.1, 9, 0.1, 'cebolla', 110],
  ['zanahoria', 'Zanahoria', '🥕', 41, 0.9, 10, 0.2, 'zanahoria', 70],
  ['brocoli', 'Brócoli', '🥦', 34, 2.8, 7, 0.4, 'ración', 150],
  ['calabacin', 'Calabacín', '🥒', 17, 1.2, 3.1, 0.3, 'ración', 150],
  ['pimiento', 'Pimiento', '🫑', 31, 1, 6, 0.3, 'pimiento', 150],
  ['espinacas', 'Espinacas', '🥬', 23, 2.9, 3.6, 0.4, 'ración', 150],
  ['champi', 'Champiñones', '🍄', 22, 3.1, 3.3, 0.3, 'ración', 100],
  ['pepino', 'Pepino', '🥒', 15, 0.7, 3.6, 0.1, 'pepino', 200],
  ['aguacate', 'Aguacate', '🥑', 160, 2, 8.5, 14.7, 'aguacate', 140],
  ['platano', 'Plátano', '🍌', 89, 1.1, 23, 0.3, 'plátano', 120],
  ['manzana', 'Manzana', '🍎', 52, 0.3, 14, 0.2, 'manzana', 180],
  ['naranja', 'Naranja', '🍊', 47, 0.9, 12, 0.1, 'naranja', 180],
  ['mandarina', 'Mandarina', '🍊', 53, 0.8, 13, 0.3, 'mandarina', 80],
  ['pera', 'Pera', '🍐', 57, 0.4, 15, 0.1, 'pera', 170],
  ['fresas', 'Fresas', '🍓', 32, 0.7, 7.7, 0.3, 'bol', 150],
  ['uvas', 'Uvas', '🍇', 69, 0.7, 18, 0.2, 'racimo', 120],
  ['kiwi', 'Kiwi', '🥝', 61, 1.1, 15, 0.5, 'kiwi', 75],
  ['pina', 'Piña', '🍍', 50, 0.5, 13, 0.1, 'rodaja', 120],
  ['sandia', 'Sandía o melón', '🍉', 32, 0.7, 7.8, 0.2, 'tajada', 250],
  ['arandanos', 'Arándanos', '🫐', 57, 0.7, 14, 0.3, 'puñado', 50],
  ['almendras', 'Almendras', '🌰', 579, 21, 22, 50, 'puñado', 25],
  ['nueces', 'Nueces', '🌰', 654, 15, 14, 65, 'puñado', 25],
  ['cacahuetes', 'Cacahuetes', '🥜', 567, 26, 16, 49, 'puñado', 25],
  ['anacardos', 'Anacardos', '🥜', 553, 18, 30, 44, 'puñado', 30, [['anacardo', 1.6]]],
  ['pistachos', 'Pistachos', '🥜', 562, 20, 28, 45, 'puñado', 30],
  ['avellanas', 'Avellanas', '🌰', 628, 15, 17, 61, 'puñado', 25],
  ['choconeg', 'Chocolate negro 70 %', '🍫', 600, 8, 46, 43, 'onza', 10],
  ['chocolech', 'Chocolate con leche', '🍫', 535, 7.7, 59, 30, 'onza', 10],
  ['cacaopuro', 'Cacao puro desgrasado en polvo', '🍫', 355, 22, 15, 11, 'cucharada', 7, [['cucharadita', 3]]],
  ['cacaosol', 'Cacao soluble (tipo Cola Cao)', '🍫', 380, 5.5, 78, 3.4, 'cucharada', 12, [['cucharadita', 6]]],
  [
    'cremacacao',
    'Crema de cacao',
    '🍫',
    540,
    6,
    57,
    31,
    'capa fina',
    10,
    [
      ['capa generosa', 20],
      ['cucharada', 15]
    ]
  ],
  ['croissant', 'Cruasán', '🥐', 406, 8, 46, 21, 'cruasán', 60],
  ['magdalena', 'Magdalena', '🧁', 420, 6, 52, 21, 'magdalena', 30],
  ['helado', 'Helado', '🍨', 207, 3.5, 24, 11, 'bola', 60],
  ['azucar', 'Azúcar', '🍬', 400, 0, 100, 0, 'cucharadita', 5, [['sobre', 8]]],
  ['miel', 'Miel', '🍯', 304, 0.3, 82, 0, 'cucharadita', 7, [['cucharada', 20]]],
  ['mermelada', 'Mermelada', '🍓', 250, 0.4, 62, 0.1, 'capa fina', 10, [['cucharada', 15]]],
  ['cafe', 'Café solo', '☕', 2, 0.1, 0, 0, 'taza', 50],
  ['cafeleche', 'Café con leche', '☕', 28, 1.8, 2.7, 1, 'taza', 200],
  ['zumo', 'Zumo de naranja', '🧃', 45, 0.7, 10, 0.2, 'vaso', 200],
  ['refresco', 'Refresco de cola', '🥤', 42, 0, 10.6, 0, 'lata', 330],
  ['zero', 'Refresco sin azúcar', '🥤', 1, 0, 0, 0, 'lata', 330],
  ['cerveza', 'Cerveza', '🍺', 43, 0.5, 3.6, 0, 'caña', 200],
  ['vino', 'Vino', '🍷', 85, 0.1, 2.6, 0, 'copa', 150],
  ['pizza', 'Pizza', '🍕', 266, 11, 33, 10, 'porción', 100],
  ['hamburguesa', 'Hamburguesa con pan', '🍔', 250, 13, 28, 10, 'hamburguesa', 220],
  ['tortilla', 'Tortilla de patata', '🍳', 160, 6, 13, 10, 'ración', 150],
  ['croqueta', 'Croqueta', '🧆', 250, 7, 23, 14, 'croqueta', 30],
  ['paella', 'Paella', '🥘', 160, 7, 22, 5, 'plato', 300, NU_PLATO],
  ['lasana', 'Lasaña', '🍝', 165, 9, 14, 8, 'ración', 300],
  ['gazpacho', 'Gazpacho', '🍅', 45, 0.8, 4, 3, 'vaso', 250],
  ['sushi', 'Sushi', '🍣', 140, 5, 26, 1.5, 'pieza', 30],
  ['hummus', 'Hummus', '🫘', 166, 8, 14, 10, 'cucharada', 30, [['tarrina pequeña', 100]]],
  ['mayonesa', 'Mayonesa', '🥚', 680, 1, 0.6, 75, 'cucharada', 15],
  ['ketchup', 'Kétchup', '🍅', 112, 1.2, 26, 0.1, 'cucharada', 15],
  ['tomfrito', 'Tomate frito', '🍅', 75, 1.5, 10, 3, 'cucharada', 20]
];
/* Un alimento de la tabla como alimento del panel: {id, n, e, b, un, uw}. */
const nuFromTab = f => ({ id: 't-' + f[0], n: f[1], e: f[2], b: [f[3], f[4], f[5], f[6]], un: f[7], uw: f[8], po: f[9] || [] });
const nuFood = fid =>
  fid ? (fid.startsWith('t-') ? (f => f && nuFromTab(f))(NU_FOOD.find(x => 't-' + x[0] === fid)) : NU().mis.find(x => x.id === fid)) : null;
/* Raciones para elegir de un alimento: la suya, las de la tabla y, para lo escaneado o creado, las que encajan con el nombre. */
const NU_GUESS = [
  // Primero lo que es el producto (un yogur con azúcar es un yogur, no azúcar).
  [/yogur|skyr/, [['yogur', 125]]],
  [/postre|natillas|flan/, [['unidad', 125]]],
  [
    /cacao (puro|en polvo|desgrasado|natural)|cacao 100|polvo de cacao/,
    [
      ['cucharada', 7],
      ['cucharadita', 3]
    ]
  ],
  [
    /cola ?cao|nesquik|cacao soluble|soluble|cacao instantaneo/,
    [
      ['cucharada', 12],
      ['cucharadita', 6]
    ]
  ],
  [/proteina en polvo|whey|proteina de suero/, [['cacito', 30]]],
  [/harina|maicena/, [['cucharada', 10]]],
  [
    /azucar|edulcorante|stevia|eritritol/,
    [
      ['cucharadita', 5],
      ['sobre', 8]
    ]
  ],
  [/pan de molde|pan de centeno|pan integral|pan blanco|pan de espelta|rebanad|sandwich|bimbo/, [['rebanada', 35]]],
  [/^ (tostadas? de |pan (?!rallado))/, [['rebanada', 30]]],
  [
    /^ (queso (en lonchas|havarti|gouda|edam|emmental|maasdam|cheddar|tierno|semi|curado|manchego)|jamon|pavo|pechuga de pavo|lacon|bacon|salchichon|mortadella)/,
    [['loncha', 20]]
  ],
  [
    /mantequilla|margarina|queso (crema|para untar)|untar|crema de (cacao|cacahuete|avellana)|nocilla|nutella|pate|mermelada|confitura|tahini/,
    [
      ['capa fina', 10],
      ['capa generosa', 20],
      ['cucharada', 15]
    ]
  ],
  [
    /leche|bebida|zumo|batido|kefir|refresco|agua/,
    [
      ['vaso', 250],
      ['taza', 200]
    ]
  ],
  [/galleta|biscote|tostada|tortita/, [['unidad', 10]]],
  [
    /aceite/,
    [
      ['chorrito', 5],
      ['cucharada', 10]
    ]
  ]
];
function nuPortions(f) {
  const L = [];
  // Tercer dato: true si es un peso medio adivinado por el nombre (no viene del producto): se avisa de comprobarlo.
  const add = ([un, g], ap) => un && g > 0 && !L.some(x => x[0] === un) && L.push([un, +g, !!ap]);
  if (f.un && f.uw) add([f.un, f.uw]);
  (f.po || []).forEach(x => add(x));
  if (!f.id || !String(f.id).startsWith('t-')) (NU_GUESS.find(([r]) => r.test(nt(f.n))) || [0, []])[1].forEach(x => add(x, 1));
  return L;
}
/* Plural de una ración: «capa fina» → «capas finas», «plato pequeño» → «platos pequeños», «media barra» → «medias barras». */
const nuPl = (un, n) =>
  n > 0 && n <= 1
    ? un
    : un
        .split(' ')
        .map(w => (/^(de|en|con|para)$/.test(w) ? w : ckPl(w)))
        .join(' ');

const NU = () => {
  const s = (S.nutri = S.nutri && typeof S.nutri === 'object' && !Array.isArray(S.nutri) ? S.nutri : {});
  if (!s.dia || typeof s.dia !== 'object' || Array.isArray(s.dia)) s.dia = {};
  if (!Array.isArray(s.mis)) s.mis = [];
  // Productos guardados antes con la ración de relleno de Open Food Facts («ración» = 100 g) o con un dibujo equivocado.
  s.mis.forEach(f => {
    if (f.bc && f.un === 'ración' && +f.uw === 100) ((f.un = ''), (f.uw = 0));
    if (f.bc && f.e === '🧁' && typeof nuEmo === 'function' && !/magdalena|muffin|bizcocho|donut/.test(nt(f.n))) f.e = nuEmo(f.n);
  });
  return s;
};
const nuDayL = d => NU().dia[d] || [];
/* Calorías y nutrientes de una cantidad: q en gramos, o en unidades de uw gramos. */
const nuCalc = (b, q, u, uw) => {
  const g = u === 'ud' ? q * (uw || 100) : q,
    k = g / 100;
  return { kcal: Math.round(b[0] * k), p: +(b[1] * k).toFixed(1), c: +(b[2] * k).toFixed(1), g: +(b[3] * k).toFixed(1) };
};
const nuSum = L =>
  L.reduce((a, x) => ({ kcal: a.kcal + (+x.kcal || 0), p: a.p + (+x.p || 0), c: a.c + (+x.c || 0), g: a.g + (+x.g || 0) }), {
    kcal: 0,
    p: 0,
    c: 0,
    g: 0
  });
/* Hidratos, proteínas y grasas con su puntito de color (lead = lo que va delante, p. ej. la cantidad o las kcal). */
const nuMacG = v => (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('es-ES');
const nuMacs = (T, lead = '') =>
  `<span class="nugmac">${lead}${['c', 'p', 'g'].map(k => `<span style="--m:${NU_COL[k]}">${nuMacG(+T[k] || 0)} g</span>`).join('')}</span>`;
/* Raciones de un apunte rápido: «½ ración», «1½ raciones», «0,3 raciones». */
const nuRac = n => {
  const e = Math.floor(n),
    f = { 0.25: '¼', 0.5: '½', 0.75: '¾' }[n - e];
  return `${f ? (e || '') + f : fmtN(n)} ${n > 1 || (n < 1 && !f) ? 'raciones' : 'ración'}`;
};
/* Cantidad en corto: «2 huevos», «150 g», «1 ración». */
const nuQty = x => {
  if (x.u === 'g') return `${fmtN(x.q)} g`;
  if (x.u === 'r') return nuRac(+x.q || 1);
  const n = +x.q || 1;
  return `${fmtN(n)} ${nuPl(x.un || 'ración', n)}${x.uw ? ` · ${fmtN(Math.round(n * x.uw))} g` : ''}`;
};
/* Cantidad aún más corta, para debajo de las kcal: sin repetir el alimento («1 plátano · 120 g» → «120 g», «1 ración · 8 g» → «8 g»). */
const nuQtyC = x => {
  if (x.u !== 'ud') return nuQty(x);
  const n = +x.q || 1,
    un = x.un || 'ración',
    g = x.uw ? Math.round(n * x.uw) : 0,
    w = nt(un).trim().split(' ')[0].slice(0, 4);
  return g && (un === 'ración' || (w && nt(x.n).includes(w))) ? `${fmtN(g)} g` : `${fmtN(n)} ${nuPl(un, n)}`;
};
const fmtN = n => String(Math.round(n * 10) / 10).replace('.', ',');

/* Objetivo: Mifflin-St Jeor (la fórmula que usan la mayoría de apps) × actividad, ± lo que se quiera perder o ganar.
   El reparto de proteínas, carbohidratos y grasas va en % de las calorías (4, 4 y 9 kcal por gramo). */
const NU_ACT = [
  [1.2, 'Poca', 'Trabajo sentada y casi sin ejercicio'],
  [1.375, 'Ligera', 'Paseos o ejercicio 1-3 días'],
  [1.55, 'Moderada', 'Ejercicio 3-5 días'],
  [1.725, 'Mucha', 'Ejercicio intenso casi a diario']
];
const NU_META = [
  [-500, 'Perder peso', 'Unos 0,5 kg por semana'],
  [-250, 'Perder poco a poco', 'Unos 0,25 kg por semana'],
  [0, 'Mantenerme', 'Sin cambiar de peso'],
  [300, 'Ganar músculo', 'Un poco por encima']
];
const NU_REP = [
  ['eq', 'Equilibrado', [25, 45, 30]],
  ['pro', 'Más proteína', [35, 35, 30]],
  ['low', 'Pocos hidratos', [30, 25, 45]]
];
function nuGoal(pf) {
  const base = 10 * pf.peso + 6.25 * pf.alt - 5 * pf.edad + (pf.sexo === 'h' ? 5 : -161),
    act = pf.act,
    kcal = Math.max(1200, Math.round((base * act + pf.meta) / 10) * 10),
    rep = (NU_REP.find(r => r[0] === pf.rep) || NU_REP[0])[2];
  return {
    kcal,
    p: Math.round((kcal * rep[0]) / 100 / 4),
    c: Math.round((kcal * rep[1]) / 100 / 4),
    g: Math.round((kcal * rep[2]) / 100 / 9)
  };
}

/* Movimiento del día (Google Health, los mismos datos que enseña Salud): con «Realista» o «Todo» el objetivo es un día
   tranquilo (actividad «Poca», ×1,2: basal y vida normal) más lo que te muevas de verdad. Lo que te mueves se calcula así:
   - Pasos: todos los del día (paseos sueltos y entrenos de caminar), por los km andados y el peso. Los primeros 2.500 pasos
     no cuentan (ya van en la vida normal). Realista ≈ 0,6 kcal por kg y km (lo que se gasta andando además del reposo);
     Todo ≈ 0,9 (sin descontar el reposo).
   - Entrenos que no son caminar (bici…): lo que marca el reloj; con «Realista», menos lo que se gastaría igual en reposo
     y un 20 % (los relojes suelen exagerar). Los pasos que el reloj contó durante ese entreno no se cuentan dos veces.
   Con calorías escritas a mano, se parte de esas y se suma todo el movimiento. */
const NU_EJ = [
  ['no', 'No sumarlo', 'El objetivo es el mismo todos los días, según la actividad que elijas'],
  ['real', 'Realista', 'Recomendado: tus pasos y entrenos, quitando lo que el reloj suele exagerar'],
  ['todo', 'Todo', 'Tus pasos y entrenos según el reloj, sin descontar nada']
];
const NU_PBASE = 2500; // pasos de un día tranquilo, ya incluidos en la base
const nuEx = { L: null, D: null, t: 0, on: false };
function nuExLoad() {
  if (typeof sb === 'undefined' || !sb || !user || nuEx.on || Date.now() - nuEx.t < 10 * 60000) return;
  nuEx.on = true;
  const desde = addD(TD(), -14);
  Promise.all([
    sb.from('health_exercise').select('day,type,name,dur_min,kcal,dist_m,steps').gte('day', desde),
    sb.from('health_daily').select('day,steps,dist_m').gte('day', desde)
  ]).then(
    ([r, q]) => {
      nuEx.on = false;
      nuEx.t = Date.now();
      if (r.error || q.error) return logErr('calorias', r.error || q.error);
      nuEx.L = r.data || [];
      nuEx.D = Object.fromEntries((q.data || []).map(x => [x.day, x]));
      if (view === 'comidas' && ckTab === 'kcal' && !document.querySelector('.ov')) render();
    },
    e => ((nuEx.on = false), logErr('calorias', e))
  );
}
const nuWalk = e => (typeof fitTipo === 'function' ? fitTipo(e).n === 'Caminar' : /walk/i.test(e.type || ''));
/* Datos del día: entrenos que no son caminar (E) y pasos y metros del día (st, m). */
const nuExDay = d => {
  const L = (nuEx.L || (typeof HLE !== 'undefined' && HLE) || []).filter(x => x.day === d),
    dd = (nuEx.D && nuEx.D[d]) || ((typeof HL !== 'undefined' && HL) || []).find(x => x.day === d) || {};
  return { E: L.filter(x => !nuWalk(x)), st: +dd.steps || 0, m: +dd.dist_m || 0 };
};
// «mitad» era la opción de antes de «Realista».
const nuEjMode = o => (m => (m === 'mitad' ? 'real' : m))((o && o.perf && o.perf.ej) || 'no');
/* Gasto en reposo por minuto (Mifflin-St Jeor del perfil; si falta, uno medio). */
const nuRestMin = pf =>
  (pf && pf.peso && pf.alt && pf.edad ? 10 * pf.peso + 6.25 * pf.alt - 5 * pf.edad + (pf.sexo === 'h' ? 5 : -161) : 1400) / 1440;
/* Lo que suma el movimiento de un día: {st: pasos, ps: kcal de los pasos, E: [{n, min, k}], tot}. */
const nuMove = (d, o) => {
  const m = nuEjMode(o),
    pf = (o && o.perf) || {},
    X = nuExDay(d),
    peso = +pf.peso || 70,
    r = nuRestMin(pf),
    // Pasos de andar: los del día menos los que el reloj contó durante otros entrenos.
    stE = X.E.reduce((a, e) => a + (+e.steps || 0), 0),
    st = Math.max(0, X.st - stE),
    zan = (+pf.alt || 165) * 0.00414, // zancada en metros (≈ 0,414 × altura)
    km = (X.st ? (X.m || X.st * zan) * (st / X.st) : 0) / 1000,
    kmX = st > NU_PBASE ? km * ((st - NU_PBASE) / st) : 0,
    ps = Math.round(kmX * peso * (m === 'todo' ? 0.9 : 0.6)),
    E = X.E.map(e => ({
      n: e.name || 'Entreno',
      min: +e.dur_min || 0,
      k: Math.round(m === 'todo' ? +e.kcal || 0 : Math.max(0, (+e.kcal || 0) - r * (+e.dur_min || 0)) * 0.8)
    }));
  return { st: X.st, ps, E, tot: ps + E.reduce((a, e) => a + e.k, 0) };
};
/* Objetivo de un día. Sin sumar el ejercicio: el de siempre (con la actividad elegida). Sumándolo: un día tranquilo
   (actividad «Poca», o las calorías escritas a mano) más lo que te hayas movido de verdad ese día; los días que te mueves
   poco el objetivo baja y los que te mueves mucho sube (los macros cambian en la misma proporción). min: el día tranquilo; ex: lo que se suma. */
const nuGoalDay = (d, o) => {
  if (!o || !o.kcal || nuEjMode(o) === 'no') return o || {};
  const pf = o.perf || {},
    auto = !pf.man && pf.peso && pf.alt && pf.edad,
    b = auto ? nuGoal({ ...pf, act: 1.2 }) : o,
    mv = nuMove(d, o),
    kcal = b.kcal + mv.tot,
    f = kcal / b.kcal;
  return { ...o, kcal, p: Math.round(b.p * f), c: Math.round(b.c * f), g: Math.round(b.g * f), mv, min: b.kcal, ex: mv.tot };
};

/* ---------- Pintar ---------- */
let nuDay = TD();
const NU_COL = { kcal: '#f97362', p: '#38bdf8', c: '#f0a83a', g: '#a78bfa' };
/* Anillo de calorías: lo comido sobre el objetivo; si se pasa, el anillo entero en rojo suave. */
function nuRing(eat, goal) {
  const r = 52,
    L = 2 * Math.PI * r,
    f = goal ? Math.min(1, eat / goal) : 0,
    over = goal && eat > goal,
    left = goal - eat;
  return `<div class="nuring${over ? ' over' : ''}"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="${r}" class="bg"/><circle cx="60" cy="60" r="${r}" class="fg" stroke-dasharray="${(f * L).toFixed(1)} ${L.toFixed(1)}"/></svg>
  <div class="nurc"><b>${goal ? Math.abs(left).toLocaleString('es-ES') : eat.toLocaleString('es-ES')}</b><span>${goal ? (over ? 'kcal de más' : 'kcal te quedan') : 'kcal comidas'}</span></div></div>`;
}
const nuBar = (k, l, v, goal) => {
  const f = goal ? Math.min(100, (v / goal) * 100) : 0;
  return `<div class="numac" style="--c:${NU_COL[k]}"><span class="l">${l}</span><span class="t"><i style="width:${f.toFixed(0)}%"></i></span><span class="v"><b>${Math.round(v)}</b>${goal ? ` / ${goal} g` : ' g'}</span></div>`;
};
function nuHero(T, o0) {
  const o = nuGoalDay(nuDay, o0),
    mv = o.mv,
    hoy = nuDay === TD(),
    nN = n => n.toLocaleString('es-ES', { useGrouping: 'always' }),
    // Detalle: cada cosa que suma y cuánto.
    det = mv
      ? [
          mv.st ? `${nN(mv.st)} pasos ${mv.ps ? `+${nN(mv.ps)}` : `(no suman hasta pasar de ${nN(NU_PBASE)})`}` : '',
          ...mv.E.map(e => `${esc(e.n)} ${e.min} min +${nN(e.k)}`)
        ]
          .filter(Boolean)
          .join(' · ')
      : '',
    yo = hoy ? 'Hoy te has movido' : 'Ese día te moviste',
    exTxt = !mv
      ? ''
      : `<div class="nuex"><span class="e">🔥</span><span class="g">${
          mv.st || mv.E.length
            ? o.ex
              ? `<b>${yo}: se suman +${nN(o.ex)} kcal</b><span class="mu">${det}</span>`
              : `<b>${yo}: aún no suma</b><span class="mu">${det}</span>`
            : `<b>Sin movimiento${hoy ? ' aún' : ''}</b><span class="mu">Según te muevas con el reloj, tu objetivo irá subiendo</span>`
        }</span></div>`;
  return `<div class="card nuhero"><div class="nuhr">
    <div class="nust"><span class="mu">Comido</span><b>${T.kcal.toLocaleString('es-ES')}</b><span class="mu">kcal</span></div>
    ${nuRing(T.kcal, o.kcal || 0)}
    <div class="nust"><span class="mu">Objetivo</span><b>${o.kcal ? o.kcal.toLocaleString('es-ES') : '—'}</b>${o.ex ? `<span class="mu nuexs" title="Un día tranquilo + lo que se suma por lo que te has movido">${o.min.toLocaleString('es-ES', { useGrouping: 'always' })} + 🔥${o.ex}</span>` : ''}<button class="nuobjb" data-a="nuobj">${I('pencil', 'sm')} ${o.kcal ? 'Cambiar' : 'Poner'}</button></div>
  </div>${exTxt}<div class="numacs">${nuBar('c', 'Carbohidratos', T.c, o.c)}${nuBar('p', 'Proteínas', T.p, o.p)}${nuBar('g', 'Grasas', T.g, o.g)}</div></div>`;
}
/* Elegir varios alimentos del día para borrarlos juntos: se empieza dejando uno pulsado (eventos.js) o con «Seleccionar».
   nuSel = ids elegidos, o null si no se está eligiendo. Una fila puede ser un grupo entero: lleva todos sus ids en data-sel. */
let nuSel = null;
const nuSelOn = ids => !!nuSel && ids.every(i => nuSel.has(i));
function nuSelToca(ids) {
  nuSel = nuSel || new Set();
  const on = nuSelOn(ids);
  ids.forEach(i => (on ? nuSel.delete(i) : nuSel.add(i)));
  nuSelPinta();
}
/* Marca las filas y pone la barra de abajo sin repintar la sección (así no se corta el toque). La llama también render(). */
function nuSelPinta() {
  if (nuSel && !(view === 'comidas' && ckTab === 'kcal')) nuSel = null;
  if (nuSel) {
    // Lo que ya no esté (borrado en el otro dispositivo) deja de contar.
    const hay = new Set(nuDayL(nuDay).map(x => x.id));
    nuSel.forEach(i => hay.has(i) || nuSel.delete(i));
    if (!hay.size) nuSel = null;
  }
  document.body.classList.toggle('nuselm', !!nuSel);
  document.querySelectorAll('.nuits [data-sel]').forEach(b => {
    const on = nuSelOn(b.dataset.sel.split(' '));
    b.classList.toggle('sel', on);
    nuSel ? b.setAttribute('aria-pressed', on) : b.removeAttribute('aria-pressed');
  });
  let bar = $('#nuselb');
  if (!nuSel) return bar && bar.remove();
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'nuselb';
    document.body.append(bar);
  }
  const n = nuSel.size;
  bar.innerHTML = `<button class="ib" data-a="nuselx" aria-label="Cancelar">${I('x')}</button><span role="status">${n ? `${n} seleccionado${n === 1 ? '' : 's'}` : 'Toca los que quieras'}</span><button class="btn" data-a="nuseldel" ${n ? '' : 'disabled'}>${I('trash-2', 'sm')} Borrar</button>`;
}
function nuMealCard([m, l, e, , col]) {
  const L = nuDayL(nuDay).filter(x => x.m === m),
    T = nuSum(L),
    ayer = !L.length && nuDayL(addD(nuDay, -1)).filter(x => x.m === m),
    { G, resto } = nuGrsIn(m, L),
    fila = x =>
      `<button class="nuit" data-a="nued" data-i="${x.id}" data-sel="${x.id}"><span class="e">${x.e || '🍽️'}</span><span class="g"><b>${esc(x.n)}</b>${nuMacs(x)}</span><span class="k nukq">${x.kcal} kcal<small>${nuQtyC(x)}</small></span></button>`;
  return `<div class="card numeal${L.length ? '' : ' vac'}" style="--c:${col}"><div class="numh"><span class="nume">${e}</span><span class="g"><b>${l}</b><span class="mu">${L.length ? `${L.length} alimento${L.length === 1 ? '' : 's'}` : 'Sin apuntar'}</span></span>${L.length ? `<span class="nuk">${T.kcal.toLocaleString('es-ES')} <small>kcal</small></span>` : ''}<button class="nuadd" data-a="nuadd" data-i="${m}" aria-label="Añadir a ${l}">${I('plus')}</button></div>
  ${
    L.length
      ? `<div class="nuits">${G.map(({ g, en }, k) => {
          const xk = `nug-${nuDay}-${m}-${g.id}-${k}`;
          return `<button class="nuit nugrow" data-a="xp" data-i="${xk}" data-sel="${en.map(x => x.id).join(' ')}" aria-expanded="${!!exp[xk]}"><span class="e nuge n${Math.min(3, new Set(g.it.map(x => x.e)).size)}">${nuGrE(g)}</span><span class="g"><b>${esc(g.n)}</b>${nuMacs(nuSum(en))}</span><span class="k">${nuSum(en).kcal} kcal</span>${I(exp[xk] ? 'chevron-up' : 'chevron-down', 'sm')}</button>${exp[xk] ? `<div class="nugin">${en.map(fila).join('')}<div class="nugacs"><button class="nuged" data-a="nugedit" data-i="${esc(g.id)}">${I('pencil', 'sm')} Editar grupo</button><button class="nuged del" data-a="nugquit" data-i="${m}|${k}">${I('trash-2', 'sm')} Quitar de ${l}</button></div></div>` : ''}`;
        }).join('')}${resto
          .map(fila)
          .join(
            ''
          )}<div class="numf"><span style="--m:${NU_COL.c}">Hidratos <b>${Math.round(T.c)} g</b></span><span style="--m:${NU_COL.p}">Proteínas <b>${Math.round(T.p)} g</b></span><span style="--m:${NU_COL.g}">Grasas <b>${Math.round(T.g)} g</b></span></div><div class="nugsvs">${!resto.length ? '' : `<button class="nugsv" data-a="nugsave" data-i="${m}">${I('layers', 'sm')} Guardar como grupo</button>`}${L.length < 2 ? '' : `<button class="nugsv" data-a="nuselm" data-i="${m}">${I('check', 'sm')} <span class="nuse0">Seleccionar</span><span class="nuse1">Todo</span></button>`}</div></div>`
      : (ayer && ayer.length
          ? `<button class="nucopy" data-a="nucopy" data-i="${m}">${I('repeat', 'sm')} Repetir lo de ayer · ${nuSum(ayer).kcal} kcal</button>`
          : '') +
        nuGrupos(m)
          .slice(0, 3)
          .map(
            g =>
              `<button class="nucopy" data-a="nugput" data-i="${esc(g.id)}">${I('layers', 'sm')} ${esc(g.n)} · ${nuSum(g.it).kcal.toLocaleString('es-ES')} kcal</button>`
          )
          .join('')
  }</div>`;
}
/* Fila «Mis grupos» debajo de las comidas: abre la lista para verlos, editarlos o crear uno nuevo. */
function nuGrBtn() {
  const G = nuGrupos(),
    n = G.length,
    pv = [...new Set(G.map(g => [...g.it].sort((a, b) => (b.kcal || 0) - (a.kcal || 0))[0].e || '🍽️'))].slice(0, 4);
  return `<button class="card numeal vac nugbtn" style="--c:#f97362" data-a="nugrupos"><span class="numh"><span class="nume">🧺</span><span class="g"><b>Mis grupos</b><span class="mu">${n ? `${n} guardado${n === 1 ? '' : 's'} · Editar o crear` : 'Guarda lo que comes a menudo'}</span></span>${pv.length ? `<span class="nugpv">${pv.map(e => `<i>${e}</i>`).join('')}</span>` : ''}<span class="nuadd">${I('chevron-right')}</span></span></button>`;
}
/* Últimos 7 días: barras de calorías frente al objetivo y la media de los días apuntados. */
function nuWeek(o) {
  const D = Array.from({ length: 7 }, (_, i) => addD(nuDay, i - 6)),
    V = D.map(d => nuSum(nuDayL(d)).kcal),
    mx = Math.max(o.kcal || 0, ...V, 1) * 1.1,
    con = V.filter(Boolean),
    avg = con.length ? Math.round(con.reduce((a, b) => a + b, 0) / con.length) : 0,
    WD = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  return `<div class="card nuweek"><div class="nuwh"><b>Últimos 7 días</b><span class="mu">${avg ? `Media ${avg.toLocaleString('es-ES')} kcal` : 'Aún sin datos'}</span></div>
  <div class="nubars">${o.kcal ? `<i class="nugl" style="bottom:calc(20px + (100% - 20px) * ${(o.kcal / mx).toFixed(3)})"></i>` : ''}${D.map(
    (d, i) =>
      `<button class="nub${d === nuDay ? ' on' : ''}${o.kcal && V[i] > nuGoalDay(d, o).kcal * 1.05 ? ' over' : ''}" data-a="nuday" data-i="${d}" aria-label="${fd(d)}: ${V[i]} kcal"><span class="c"><i style="height:${((V[i] / mx) * 100).toFixed(1)}%"></i></span><span class="d">${WD[new Date(d + 'T00:00').getDay()]}</span></button>`
  ).join('')}</div></div>`;
}
const nuDayTxt = d => (d === TD() ? 'Hoy' : d === addD(TD(), -1) ? 'Ayer' : fdc(d));
/* ---------- Peso ---------- */
/* Pesadas en S.nutri.peso = [{id, d: 'AAAA-MM-DD', kg}], una por día. El progreso va por semanas (de lunes a domingo):
   la media de las pesadas de cada semana, que varía menos que una pesada suelta. */
const nuPesos = () => (Array.isArray(NU().peso) ? NU().peso.filter(x => x && x.d && +x.kg > 0) : []);
const nuLun = d => addD(d, -((new Date(d + 'T00:00').getDay() + 6) % 7));
const fmtKg = n => n.toLocaleString('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const nuKgDif = n => (Math.abs(n) < 0.05 ? '= 0,0' : (n > 0 ? '+' : '−') + fmtKg(Math.abs(n))) + ' kg';
function nuSemanas() {
  const W = {};
  nuPesos().forEach(x => (W[nuLun(x.d)] = W[nuLun(x.d)] || []).push(x));
  return Object.keys(W)
    .sort()
    .map(l => ({ l, L: W[l].sort((a, b) => (a.d < b.d ? -1 : 1)), m: W[l].reduce((a, x) => a + +x.kg, 0) / W[l].length }));
}
// «8–14 dic» (o «29 dic–4 ene» si cambia de mes).
const nuSemTxt = l => {
  const f = addD(l, 6);
  return l.slice(0, 7) === f.slice(0, 7) ? `${+l.slice(8)}–${fdc(f)}` : `${fdc(l)}–${fdc(f)}`;
};
/* Curva de las 6 últimas pesadas: kilos en cada punto, fecha debajo, cambio frente a la anterior (verde si va hacia la meta,
   rojo si no, gris sin meta; tono lo decide) y la meta en línea discontinua. Los puntos van a la misma distancia entre sí
   (la fecha está escrita), para que los números no se monten si hay pesadas muy seguidas. */
function nuPesoGraf(meta, dir, tono) {
  const A = nuPesos()
      .map(x => ({ d: x.d, kg: +x.kg }))
      .sort((a, b) => (a.d < b.d ? -1 : 1)),
    P = A.map((x, i) => ({ ...x, c: i ? x.kg - A[i - 1].kg : null })).slice(-6),
    V = P.map(x => x.kg).concat(meta || []),
    lo = Math.min(...V),
    hi = Math.max(...V),
    // Al subir de peso los kilos van debajo del punto, para no pisar la línea de la meta, que queda arriba.
    abajo = dir > 0,
    y0 = abajo ? 22 : 30,
    y1 = abajo ? 94 : 110,
    x = i => 28 + (264 * i) / (P.length - 1),
    y = v => (hi === lo ? (y0 + y1) / 2 : y0 + ((y1 - y0) * (hi - v)) / Math.max(1, hi - lo)),
    f = n => n.toFixed(1);
  return `<svg class="nupg" viewBox="0 0 320 168" role="img" aria-label="Tus últimas pesadas: ${P.map(z => `${fdc(z.d)}, ${fmtKg(z.kg)} kg`).join('; ')}${meta ? `. Meta: ${fmtKg(meta)} kg` : ''}">
  ${meta ? `<line class="m" x1="4" x2="316" y1="${f(y(meta))}" y2="${f(y(meta))}"/><text class="mt" x="4" y="${f(y(meta) - 7)}">meta ${fmtKg(meta)} kg</text>` : ''}
  <path class="l" d="${P.map((z, i) => (i ? 'L' : 'M') + f(x(i)) + ' ' + f(y(z.kg))).join(' ')}"/>
  ${P.map((z, i) => {
    const X = f(x(i)),
      Y = y(z.kg);
    return `<circle cx="${X}" cy="${f(Y)}" r="${i === P.length - 1 ? 5.5 : 4}"/><text class="k" x="${X}" y="${f(Y + (abajo ? 19 : -11))}">${fmtKg(z.kg)}</text><text class="d" x="${X}" y="134">${fdc(z.d).split(' ').slice(0, 2).join(' ')}</text>${z.c === null ? '' : `<g class="c${tono(z.c)}"><rect x="${f(x(i) - 20)}" y="143" width="40" height="19" rx="9.5"/><text x="${X}" y="156.5">${nuKgDif(z.c).replace(' kg', '')}</text></g>`}`;
  }).join('')}</svg>`;
}
/* Fecha de la próxima pesada, a la vista en la tarjeta y, cuando toca, en «Lo próximo» de Mi día (no manda avisos): S.nutri.pesoCada = días entre pesadas
   (sin elegir, 14; 0 = no enseñarla), contados desde la última. */
const NU_CADA = [
  [7, 'Cada semana'],
  [14, 'Cada 2 semanas'],
  [28, 'Cada 4 semanas'],
  [0, 'No mostrar la fecha']
];
const nuPesoCada = () => (NU_CADA.some(x => x[0] === NU().pesoCada) ? NU().pesoCada : 14);
const nuPesoProx = () => {
  const u = nuPesos().reduce((a, x) => (x.d > a ? x.d : a), ''),
    n = nuPesoCada();
  return u && n ? addD(u, n) : '';
};
/* Fecha aproximada de llegar a la meta: n semanas desde la última pesada (así no se mueve hasta apuntar otra). Con el año si
   queda casi un año o más; vacía si ya ha pasado o si quedan más de dos años (a ese ritmo no dice nada útil). */
const nuLlegada = (d, n) => {
  const f = addD(d, n * 7);
  return !n || n > 104 || f <= TD() ? '' : `${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}${n >= 48 ? ' de ' + f.slice(0, 4) : ''}`;
};
/* Tarjeta de Peso: la media de esta semana, el cambio frente a la anterior, la barra desde el peso del principio hasta
   el peso objetivo (perf.pesoMeta, en «Tu objetivo»), lo que falta, en cuántas semanas a este ritmo y la fecha aproximada, y la curva. */
function nuPeso() {
  const W = nuSemanas(),
    pf = (NU().obj || {}).perf || {},
    meta = +pf.pesoMeta || 0,
    ini = W.length ? W[0].m : 0,
    // Hacia dónde es bueno ir: hacia el peso objetivo; sin él, según «Qué quieres» (perder o ganar).
    dir = meta && ini ? Math.sign(meta - ini) : Math.sign(+pf.meta || 0),
    tono = n => (!dir || Math.abs(n) < 0.05 ? '' : Math.sign(n) === dir ? ' bien' : ' mal'),
    head = `<div class="nuwh"><b class="nupt1"><span>⚖️</span>Peso</b><button class="nuobjb" data-a="nupeso">${I('plus', 'sm')} Apuntar</button></div>`;
  if (!W.length)
    return `<div class="card nupeso">${head}<p class="mu cksm">Apunta tu peso (mejor por la mañana y en ayunas) y aquí verás cómo cambia semana a semana.</p></div>`;
  const cur = W[W.length - 1],
    prev = W[W.length - 2],
    ult = cur.L[cur.L.length - 1],
    esta = cur.l === nuLun(TD()),
    prox = nuPesoProx();
  let prog = '';
  if (meta) {
    const tot = ini - meta,
      f = tot ? Math.max(0, Math.min(1, (ini - cur.m) / tot)) : 1,
      falta = Math.abs(cur.m - meta),
      sems = dd(cur.l, W[0].l) / 7,
      ritmo = sems ? ((cur.m - ini) / sems) * Math.sign(meta - ini || 1) : 0, // kg por semana hacia la meta
      n = ritmo > 0 ? Math.ceil(falta / ritmo) : 0,
      fecha = nuLlegada(ult.d, n),
      llegada = f >= 1 || falta < 0.05;
    prog = `<div class="nupp"><div class="nupt"><i style="width:${(f * 100).toFixed(0)}%"></i><em style="left:${(f * 100).toFixed(0)}%"></em></div>
    <div class="nupl"><span><b>${fmtKg(ini)}</b> inicio</span><span class="c">${Math.round(f * 100)} % del camino</span><span><b>${fmtKg(meta)}</b> meta 🎯</span></div></div>
    <div class="nupi">${
      llegada
        ? '<span>🎉 <b>¡Has llegado a tu meta!</b></span>'
        : `<span>${meta < cur.m ? '📉' : '📈'} Te faltan <b>${fmtKg(falta)} kg</b></span><span>⏱️ ${n ? `A este ritmo, unas <b>${n} semana${n === 1 ? '' : 's'}</b>` : W.length < 2 ? 'Con unas semanas más de pesadas te digo cuánto tardarás' : 'Aún no vas hacia tu meta: sigue apuntando'}</span>${fecha ? `<span>📅 Llegarías hacia el <b>${fecha}</b></span>` : ''}`
    }</div>`;
  } else
    prog = `<button class="nupset" data-a="nuobj">🎯 <span><b>Pon tu peso objetivo</b><span class="mu">y te enseño cuánto te falta y cuánto tardarás</span></span>${I('chevron-right')}</button>`;
  return `<div class="card nupeso">${head}
  <div class="nupr1"><div class="nupn"><b>${fmtKg(cur.m)}</b><span class="mu">kg ${esta ? 'esta semana' : 'la última semana'}</span></div>${prev ? `<div class="nupd"><span class="nupill${tono(cur.m - prev.m)}">${nuKgDif(cur.m - prev.m)}</span><span class="mu">frente a la anterior</span></div>` : ''}</div>
  ${prog}
  <button class="nupu" data-a="nupesos">Última pesada: <b>${fmtKg(+ult.kg)} kg</b> ${ult.d === TD() ? 'hoy' : ult.d === addD(TD(), -1) ? 'ayer' : 'el ' + fdc(ult.d)} · Ver todas ${I('chevron-right', 'sm')}</button>
  <button class="nupu" data-a="nupesoc">${prox ? `🗓️ Próxima pesada: <b>${prox < TD() ? `tocaba el ${fdc(prox)}` : prox === TD() ? 'hoy' : `${new Intl.DateTimeFormat('es-ES', { weekday: 'long' }).format(new Date(prox + 'T00:00'))} ${fdc(prox)}`}</b> · ${NU_CADA.find(x => x[0] === nuPesoCada())[1].toLowerCase()}` : '🗓️ Poner fecha de la próxima pesada'} ${I('chevron-right', 'sm')}</button>
  ${nuPesos().length > 1 ? nuPesoGraf(meta, dir, tono) : ''}</div>`;
}
function vCalorias() {
  nuExLoad();
  const o = NU().obj || {},
    T = nuSum(nuDayL(nuDay));
  // En el ordenador, dos columnas: a la izquierda el día, el resumen y la semana (se quedan fijos al bajar); a la derecha las comidas.
  // La semana se pinta dos veces (nuwd a la izquierda en el ordenador, nuwm debajo de las comidas en el móvil) y el CSS enseña una.
  return `<div class="nucols"><div class="nudnav"><button class="ib" data-a="nuday" data-i="${addD(nuDay, -1)}" aria-label="Día anterior">${I('chevron-left')}</button><b>${nuDayTxt(nuDay)}</b><button class="ib" data-a="nuday" data-i="${addD(nuDay, 1)}" aria-label="Día siguiente" ${nuDay >= TD() ? 'disabled' : ''}>${I('chevron-right')}</button></div><div class="nul">
  ${o.kcal ? '' : `<button class="card nuset" data-a="nuobj"><span class="e">🎯</span><span class="g"><b>Pon tu objetivo de calorías</b><span class="mu">Con tu edad, altura, peso y actividad te calculo cuánto comer y el reparto de proteínas, hidratos y grasas.</span></span>${I('chevron-right')}</button>`}
  ${nuHero(T, o)}<div class="nuwd">${nuWeek(o)}${nuPeso()}</div></div>
  <div class="nur"><div class="numeals">${NU_MEAL.map(nuMealCard).join('')}${nuGrBtn()}</div>
  <div class="nuwm">${nuWeek(o)}${nuPeso()}</div></div></div>`;
}
