'use strict';
/* Sección «Menú»: ¿qué cocino hoy? Por pasos: para cuántas personas, qué apetece y qué ingredientes hay o gustan;
   con eso propone recetas de un recetario de cocina casera que va en el propio panel (CK_REC, abajo).
   Se guarda poco en S.cocina: {pers (personas de la última vez), fav: [ids de recetas favoritas]}.
   La ficha de la receta y el modo cocina están en formularios-comidas.js; los botones, en acciones-comidas.js. */

/* Ingredientes que se pueden elegir: [id, nombre, dibujo, grupo]. */
const CK_ING = [
  ['huevo', 'Huevos', '🥚', 'b'],
  ['patata', 'Patatas', '🥔', 'v'],
  ['cebolla', 'Cebolla', '🧅', 'v'],
  ['ajo', 'Ajo', '🧄', 'v'],
  ['tomate', 'Tomate', '🍅', 'v'],
  ['pimiento', 'Pimiento', '🫑', 'v'],
  ['calabacin', 'Calabacín', '🥒', 'v'],
  ['berenjena', 'Berenjena', '🍆', 'v'],
  ['zanahoria', 'Zanahoria', '🥕', 'v'],
  ['champi', 'Champiñones', '🍄', 'v'],
  ['espinaca', 'Espinacas', '🥬', 'v'],
  ['brocoli', 'Brócoli', '🥦', 'v'],
  ['lechuga', 'Lechuga', '🥗', 'v'],
  ['aguacate', 'Aguacate', '🥑', 'v'],
  ['calabaza', 'Calabaza', '🎃', 'v'],
  ['maiz', 'Maíz', '🌽', 'v'],
  ['limon', 'Limón', '🍋', 'v'],
  ['platano', 'Plátano', '🍌', 'v'],
  ['pollo', 'Pollo', '🍗', 'c'],
  ['picada', 'Carne picada', '🥩', 'c'],
  ['lomo', 'Lomo de cerdo', '🍖', 'c'],
  ['jamon', 'Jamón o bacon', '🥓', 'c'],
  ['chorizo', 'Chorizo', '🌭', 'c'],
  ['salmon', 'Salmón', '🐟', 'c'],
  ['merluza', 'Merluza', '🐠', 'c'],
  ['gambas', 'Gambas', '🦐', 'c'],
  ['atun', 'Atún en lata', '🥫', 'c'],
  ['queso', 'Queso', '🧀', 'b'],
  ['leche', 'Leche o nata', '🥛', 'b'],
  ['mantequilla', 'Mantequilla', '🧈', 'b'],
  ['pasta', 'Pasta', '🍝', 'd'],
  ['arroz', 'Arroz', '🍚', 'd'],
  ['garbanzos', 'Garbanzos', '🫘', 'd'],
  ['lentejas', 'Lentejas', '🫛', 'd'],
  ['pan', 'Pan', '🍞', 'd'],
  ['tortilla', 'Tortillas de trigo', '🌯', 'd'],
  ['harina', 'Harina', '🌾', 'd'],
  ['coco', 'Leche de coco', '🥥', 'd'],
  ['pesto', 'Pesto', '🌿', 'd'],
  ['yogur', 'Yogur natural', '🥣', 'b']
];
const CK_GR = [
  ['v', 'Verdura y fruta'],
  ['c', 'Carne y pescado'],
  ['b', 'Huevos y lácteos'],
  ['d', 'Despensa']
];
const ckIng = i => CK_ING.find(x => x[0] === i) || [i, i, '🍽️', 'd'];
/* Lo que apetece: [id, nombre, dibujo, explicación]. */
const CK_WANT = [
  ['', 'Lo que sea', '🍽️', 'Cualquier receta'],
  ['rap', 'Algo rápido', '⚡', '30 minutos o menos'],
  ['lig', 'Algo ligero', '🥗', 'Verduras, pescado, ensaladas'],
  ['cuc', 'De cuchara', '🥣', 'Guisos, cremas y sopas'],
  ['pa', 'Pasta o arroz', '🍝', 'Platos de pasta y arroces'],
  ['dul', 'Algo dulce', '🍰', 'Postres y meriendas']
];
/* Recetario (cantidades para 2 personas). n nombre · e dibujo · t minutos · d dificultad (f fácil, m media) ·
   k etiquetas (lig ligero, cuc de cuchara, dul dulce) · i ingredientes [id, cantidad, unidad] · b básicos que se dan por hechos · s pasos. */
const CK_REC = [
  {
    id: 'tortilla-patatas',
    n: 'Tortilla de patatas',
    e: '🍳',
    t: 40,
    d: 'm',
    k: [],
    i: [
      ['huevo', 4],
      ['patata', 3],
      ['cebolla', 1]
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Pela y corta las patatas en láminas finas y la cebolla en tiras.',
      'Fríelas a fuego medio-bajo en abundante aceite unos 20 min, hasta que estén tiernas.',
      'Escúrrelas y mézclalas con los huevos batidos y sal.',
      'Cuaja la mezcla en una sartén con un poco de aceite 3 min, dale la vuelta con un plato y deja 2 min más.'
    ]
  },
  {
    id: 'huevos-rotos',
    n: 'Huevos rotos con jamón',
    e: '🍳',
    t: 30,
    d: 'f',
    k: [],
    i: [
      ['patata', 3],
      ['huevo', 4],
      ['jamon', 80, 'g']
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Corta las patatas en bastones o rodajas finas.',
      'Fríelas en aceite caliente unos 15 min hasta que estén doradas. Sálalas.',
      'Fríe los huevos en el mismo aceite.',
      'Pon los huevos sobre las patatas con el jamón y rómpelos al servir.'
    ]
  },
  {
    id: 'revuelto-champi',
    n: 'Revuelto de champiñones',
    e: '🍄',
    t: 15,
    d: 'f',
    k: ['lig'],
    i: [
      ['huevo', 4],
      ['champi', 200, 'g'],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Limpia y lamina los champiñones; pica el ajo.',
      'Saltéalos en una sartén con un poco de aceite 5 min.',
      'Añade los huevos batidos con sal y remueve a fuego bajo hasta que cuajen jugosos.'
    ]
  },
  {
    id: 'tortilla-francesa',
    n: 'Tortilla francesa con queso',
    e: '🧀',
    t: 10,
    d: 'f',
    k: ['lig'],
    i: [
      ['huevo', 3],
      ['queso', 40, 'g']
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Bate los huevos con una pizca de sal.',
      'Cuájalos en una sartén con unas gotas de aceite a fuego medio.',
      'Pon el queso en el centro, dobla la tortilla y sirve.'
    ]
  },
  {
    id: 'shakshuka',
    n: 'Huevos en salsa de tomate',
    e: '🍅',
    t: 30,
    d: 'f',
    k: ['lig'],
    i: [
      ['huevo', 4],
      ['tomate', 4],
      ['pimiento', 1],
      ['cebolla', 1],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal, comino y pimentón',
    s: [
      'Pica la cebolla, el pimiento y el ajo y sofríelos 8 min.',
      'Añade el tomate troceado, sal, comino y pimentón, y cuece 10 min.',
      'Haz huecos en la salsa, casca los huevos dentro y tapa 6 min, hasta que la clara cuaje.'
    ]
  },
  {
    id: 'patatas-pobre',
    n: 'Patatas a lo pobre con huevo',
    e: '🥔',
    t: 35,
    d: 'f',
    k: [],
    i: [
      ['patata', 3],
      ['pimiento', 1],
      ['cebolla', 1],
      ['huevo', 2]
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Corta las patatas en rodajas, el pimiento y la cebolla en tiras.',
      'Ponlo todo en una sartén con bastante aceite a fuego medio 25 min, tapado al principio.',
      'Escurre, sala y sirve con un huevo frito encima.'
    ]
  },
  {
    id: 'carbonara',
    n: 'Espaguetis a la carbonara',
    e: '🍝',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['huevo', 2],
      ['jamon', 100, 'g'],
      ['queso', 50, 'g']
    ],
    b: 'sal y pimienta',
    s: [
      'Cuece la pasta en agua con sal.',
      'Dora el bacon o jamón en una sartén sin aceite.',
      'Bate los huevos con el queso rallado y pimienta.',
      'Fuera del fuego, mezcla la pasta escurrida con el bacon y el huevo, añadiendo un chorrito del agua de cocer hasta que quede cremosa.'
    ]
  },
  {
    id: 'bolonesa',
    n: 'Macarrones a la boloñesa',
    e: '🍝',
    t: 35,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['picada', 250, 'g'],
      ['tomate', 3],
      ['cebolla', 1],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Sofríe la cebolla y el ajo picados 5 min.',
      'Añade la carne, sal y dórala 5 min.',
      'Agrega el tomate rallado y el orégano y cuece 15 min.',
      'Mezcla con la pasta cocida y escurrida.'
    ]
  },
  {
    id: 'pasta-gambas',
    n: 'Espaguetis con gambas al ajillo',
    e: '🦐',
    t: 20,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['gambas', 200, 'g'],
      ['ajo', 3, 'diente'],
      ['limon', 0.5]
    ],
    b: 'aceite de oliva, sal y guindilla',
    s: [
      'Cuece la pasta en agua con sal.',
      'Dora el ajo laminado en aceite con un poco de guindilla.',
      'Añade las gambas peladas 2 min y un chorrito de limón.',
      'Mezcla con la pasta escurrida.'
    ]
  },
  {
    id: 'pasta-atun',
    n: 'Pasta con atún y tomate',
    e: '🍝',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['atun', 2, 'lata'],
      ['tomate', 3],
      ['cebolla', 1]
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Cuece la pasta en agua con sal.',
      'Sofríe la cebolla picada 5 min y añade el tomate rallado, sal y orégano; cuece 10 min.',
      'Añade el atún escurrido y mezcla con la pasta.'
    ]
  },
  {
    id: 'pasta-verduras',
    n: 'Pasta con verduras salteadas',
    e: '🥒',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['calabacin', 1],
      ['pimiento', 1],
      ['champi', 150, 'g'],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Cuece la pasta en agua con sal.',
      'Corta las verduras en trozos pequeños.',
      'Saltéalas con el ajo a fuego fuerte 8 min.',
      'Mezcla con la pasta y un chorrito de aceite.'
    ]
  },
  {
    id: 'ensalada-pasta',
    n: 'Ensalada de pasta',
    e: '🥗',
    t: 20,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 150, 'g'],
      ['atun', 1, 'lata'],
      ['tomate', 2],
      ['maiz', 100, 'g'],
      ['huevo', 2]
    ],
    b: 'aceite, vinagre y sal',
    s: [
      'Cuece la pasta y los huevos (10 min) y enfríalos.',
      'Trocea el tomate y los huevos.',
      'Mézclalo todo con el atún y el maíz, y aliña.'
    ]
  },
  {
    id: 'arroz-cubana',
    n: 'Arroz a la cubana',
    e: '🍚',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['arroz', 150, 'g'],
      ['huevo', 2],
      ['tomate', 3],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal y azúcar',
    s: [
      'Dora el ajo en aceite, añade el arroz y el doble de agua con sal; cuece 18 min.',
      'Haz una salsa con el tomate rallado, sal y una pizca de azúcar (10 min).',
      'Fríe los huevos y sirve con el arroz y la salsa.'
    ]
  },
  {
    id: 'arroz-pollo',
    n: 'Arroz con pollo',
    e: '🥘',
    t: 45,
    d: 'm',
    k: ['cuc'],
    i: [
      ['arroz', 150, 'g'],
      ['pollo', 300, 'g'],
      ['pimiento', 1],
      ['tomate', 1],
      ['cebolla', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal, pimentón y azafrán o colorante',
    s: [
      'Dora el pollo troceado con sal y apártalo.',
      'Sofríe la cebolla, el pimiento y el ajo 8 min; añade el tomate rallado y el pimentón.',
      'Vuelve a poner el pollo, el arroz y 3 veces su volumen de agua con sal y azafrán.',
      'Cuece 18 min y deja reposar 5 min.'
    ]
  },
  {
    id: 'arroz-verduras',
    n: 'Arroz con verduras',
    e: '🍚',
    t: 35,
    d: 'f',
    k: ['lig'],
    i: [
      ['arroz', 150, 'g'],
      ['calabacin', 1],
      ['pimiento', 1],
      ['zanahoria', 1],
      ['cebolla', 1]
    ],
    b: 'aceite, sal y pimentón',
    s: [
      'Corta las verduras en daditos y sofríelas 10 min.',
      'Añade el arroz, el pimentón y el doble y medio de agua con sal.',
      'Cuece 18 min a fuego medio y reposa 5 min.'
    ]
  },
  {
    id: 'lentejas',
    n: 'Lentejas estofadas',
    e: '🍲',
    t: 50,
    d: 'f',
    k: ['cuc'],
    i: [
      ['lentejas', 200, 'g'],
      ['zanahoria', 2],
      ['patata', 1],
      ['cebolla', 1],
      ['pimiento', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal, pimentón y laurel',
    s: [
      'Pica la cebolla, el pimiento, el ajo y la zanahoria y sofríelos 10 min.',
      'Añade el pimentón, las lentejas, la patata troceada, el laurel y agua que cubra de sobra.',
      'Cuece 35 min a fuego suave y sala al final.'
    ]
  },
  {
    id: 'garbanzos-espinacas',
    n: 'Garbanzos con espinacas',
    e: '🫘',
    t: 20,
    d: 'f',
    k: ['cuc', 'lig'],
    i: [
      ['garbanzos', 400, 'g'],
      ['espinaca', 200, 'g'],
      ['ajo', 2, 'diente'],
      ['pan', 1, 'rebanada']
    ],
    b: 'aceite, sal, comino y pimentón',
    s: [
      'Fríe el ajo y el pan en aceite y májalos con comino y pimentón.',
      'Saltea las espinacas en la misma sartén 3 min.',
      'Añade los garbanzos cocidos, el majado y un vaso de agua; cuece 10 min.'
    ]
  },
  {
    id: 'ensalada-garbanzos',
    n: 'Ensalada de garbanzos',
    e: '🥗',
    t: 15,
    d: 'f',
    k: ['lig'],
    i: [
      ['garbanzos', 400, 'g'],
      ['tomate', 2],
      ['pimiento', 1],
      ['cebolla', 0.5],
      ['atun', 1, 'lata']
    ],
    b: 'aceite, vinagre y sal',
    s: ['Escurre y lava los garbanzos cocidos.', 'Pica el tomate, el pimiento y la cebolla.', 'Mézclalo con el atún y aliña.']
  },
  {
    id: 'crema-calabacin',
    n: 'Crema de calabacín',
    e: '🥣',
    t: 30,
    d: 'f',
    k: ['cuc', 'lig'],
    i: [
      ['calabacin', 2],
      ['patata', 1],
      ['cebolla', 1],
      ['queso', 40, 'g']
    ],
    b: 'aceite y sal',
    s: [
      'Sofríe la cebolla 5 min.',
      'Añade el calabacín y la patata troceados y agua que casi los cubra; cuece 20 min.',
      'Tritura con el queso y sala al gusto.'
    ]
  },
  {
    id: 'crema-calabaza',
    n: 'Crema de calabaza',
    e: '🎃',
    t: 35,
    d: 'f',
    k: ['cuc', 'lig'],
    i: [
      ['calabaza', 500, 'g'],
      ['zanahoria', 1],
      ['cebolla', 1],
      ['leche', 100, 'ml']
    ],
    b: 'aceite, sal y nuez moscada',
    s: [
      'Sofríe la cebolla 5 min.',
      'Añade la calabaza y la zanahoria troceadas y agua que casi las cubra; cuece 25 min.',
      'Tritura con la leche o nata y una pizca de nuez moscada.'
    ]
  },
  {
    id: 'sopa-pollo',
    n: 'Sopa de pollo con fideos',
    e: '🍜',
    t: 40,
    d: 'f',
    k: ['cuc', 'lig'],
    i: [
      ['pollo', 200, 'g'],
      ['pasta', 80, 'g'],
      ['zanahoria', 1],
      ['cebolla', 1]
    ],
    b: 'sal',
    s: [
      'Pon el pollo, la zanahoria y la cebolla en una olla con 1,5 l de agua y sal.',
      'Cuece 30 min, saca el pollo y desmígalo.',
      'Añade los fideos al caldo 5 min y vuelve a poner el pollo.'
    ]
  },
  {
    id: 'ramen',
    n: 'Ramen casero',
    e: '🍜',
    t: 40,
    d: 'f',
    k: ['cuc'],
    i: [
      ['pollo', 300, 'g'],
      ['pasta', 160, 'g'],
      ['huevo', 2],
      ['champi', 100, 'g'],
      ['cebolla', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'salsa de soja, jengibre, aceite (mejor de sésamo) y sal',
    s: [
      'Cuece los huevos 6 min, enfríalos en agua fría y pélalos (quedan con la yema jugosa).',
      'Dora el pollo en tiras con un poco de aceite y apártalo.',
      'En la misma olla sofríe el ajo, un poco de jengibre rallado y la cebolla 3 min; añade 1 l de agua, 4 cucharadas de soja y cuece 15 min.',
      'Añade los champiñones laminados 5 min y cuece los fideos (de ramen o espaguetis finos) aparte.',
      'Sirve los fideos en cuencos con el caldo, el pollo y medio huevo por encima.'
    ]
  },
  {
    id: 'pollo-ajillo',
    n: 'Pollo al ajillo',
    e: '🍗',
    t: 40,
    d: 'f',
    k: [],
    i: [
      ['pollo', 500, 'g'],
      ['ajo', 6, 'diente'],
      ['limon', 0.5]
    ],
    b: 'aceite, sal, laurel y un chorro de vino blanco (si hay)',
    s: [
      'Sala el pollo troceado y dóralo bien en aceite.',
      'Añade los ajos enteros chafados y el laurel 3 min.',
      'Echa el vino o un chorrito de agua y el limón, tapa y cuece 20 min.'
    ]
  },
  {
    id: 'pollo-horno',
    n: 'Pollo al horno con patatas',
    e: '🍗',
    t: 60,
    d: 'f',
    k: [],
    i: [
      ['pollo', 500, 'g'],
      ['patata', 3],
      ['cebolla', 1],
      ['limon', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal y hierbas',
    s: [
      'Precalienta el horno a 200 °C.',
      'Pon las patatas y la cebolla en rodajas en una bandeja, con sal y aceite.',
      'Encima, el pollo con sal, hierbas, ajo y el zumo del limón.',
      'Hornea 50 min, dándole la vuelta a mitad.'
    ]
  },
  {
    id: 'pollo-verduras',
    n: 'Pollo salteado con verduras',
    e: '🥕',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['pollo', 300, 'g'],
      ['pimiento', 1],
      ['calabacin', 1],
      ['zanahoria', 1],
      ['cebolla', 1]
    ],
    b: 'aceite, sal y salsa de soja (si hay)',
    s: [
      'Corta el pollo y las verduras en tiras.',
      'Dora el pollo a fuego fuerte y apártalo.',
      'Saltea las verduras 8 min, vuelve a poner el pollo y un chorrito de soja.'
    ]
  },
  {
    id: 'fajitas',
    n: 'Fajitas de pollo',
    e: '🌯',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['pollo', 300, 'g'],
      ['pimiento', 2],
      ['cebolla', 1],
      ['tortilla', 4],
      ['aguacate', 1]
    ],
    b: 'aceite, sal, comino y pimentón',
    s: [
      'Corta el pollo, los pimientos y la cebolla en tiras.',
      'Saltéalo todo a fuego fuerte con las especias 12 min.',
      'Calienta las tortillas y rellénalas con el pollo y el aguacate en láminas.'
    ]
  },
  {
    id: 'quesadillas',
    n: 'Quesadillas',
    e: '🌮',
    t: 15,
    d: 'f',
    k: [],
    i: [
      ['tortilla', 4],
      ['queso', 100, 'g'],
      ['pollo', 150, 'g'],
      ['pimiento', 1]
    ],
    b: 'aceite',
    s: [
      'Saltea el pollo y el pimiento en tiras 8 min.',
      'Reparte el relleno y el queso sobre dos tortillas y tápalas con las otras dos.',
      'Dóralas en una sartén 2 min por cada lado y corta en triángulos.'
    ]
  },
  {
    id: 'albondigas',
    n: 'Albóndigas en salsa',
    e: '🍝',
    t: 50,
    d: 'm',
    k: ['cuc'],
    i: [
      ['picada', 400, 'g'],
      ['huevo', 1],
      ['pan', 1, 'rebanada'],
      ['cebolla', 1],
      ['tomate', 3],
      ['ajo', 1, 'diente'],
      ['harina', 1, 'cda']
    ],
    b: 'aceite y sal',
    s: [
      'Mezcla la carne con el huevo, el pan mojado en leche o agua, ajo picado y sal.',
      'Forma bolitas, pásalas por harina y dóralas. Apártalas.',
      'Sofríe la cebolla 5 min, añade el tomate rallado y cuece 10 min.',
      'Vuelve a poner las albóndigas en la salsa con un poco de agua y cuece 15 min.'
    ]
  },
  {
    id: 'hamburguesas',
    n: 'Hamburguesas caseras',
    e: '🍔',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['picada', 300, 'g'],
      ['huevo', 1],
      ['pan', 2, 'bollo'],
      ['lechuga', 0.5],
      ['tomate', 1],
      ['queso', 2, 'loncha']
    ],
    b: 'sal y pimienta',
    s: [
      'Mezcla la carne con el huevo, sal y pimienta y forma dos hamburguesas.',
      'Hazlas a la plancha 4 min por cada lado; pon el queso al final.',
      'Monta los panes con lechuga, tomate y la hamburguesa.'
    ]
  },
  {
    id: 'berenjenas-rellenas',
    n: 'Berenjenas rellenas',
    e: '🍆',
    t: 60,
    d: 'm',
    k: [],
    i: [
      ['berenjena', 2],
      ['picada', 250, 'g'],
      ['cebolla', 1],
      ['tomate', 2],
      ['queso', 60, 'g']
    ],
    b: 'aceite y sal',
    s: [
      'Parte las berenjenas a lo largo, haz cortes en la carne y hornéalas 25 min a 200 °C.',
      'Vacíalas y sofríe su pulpa con la cebolla, la carne y el tomate 15 min.',
      'Rellénalas, cubre con queso y gratina 10 min.'
    ]
  },
  {
    id: 'lomo-pimientos',
    n: 'Lomo con pimientos',
    e: '🍖',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['lomo', 300, 'g'],
      ['pimiento', 2],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite y sal',
    s: [
      'Corta los pimientos en tiras y fríelos a fuego medio con el ajo 15 min.',
      'Haz el lomo a la plancha con sal, 2 min por cada lado.',
      'Sirve el lomo con los pimientos por encima.'
    ]
  },
  {
    id: 'salmon-horno',
    n: 'Salmón al horno con verduras',
    e: '🐟',
    t: 35,
    d: 'f',
    k: ['lig'],
    i: [
      ['salmon', 300, 'g'],
      ['patata', 2],
      ['calabacin', 1],
      ['limon', 1]
    ],
    b: 'aceite, sal y eneldo o perejil',
    s: [
      'Precalienta el horno a 200 °C.',
      'Hornea la patata y el calabacín en rodajas con sal y aceite 15 min.',
      'Añade el salmón con sal, limón y las hierbas, y hornea 12 min más.'
    ]
  },
  {
    id: 'merluza-verde',
    n: 'Merluza en salsa verde',
    e: '🐠',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['merluza', 400, 'g'],
      ['ajo', 3, 'diente'],
      ['harina', 1, 'cda'],
      ['gambas', 100, 'g']
    ],
    b: 'aceite, sal, perejil y un chorrito de vino blanco (si hay)',
    s: [
      'Dora el ajo picado en aceite y añade la harina 1 min.',
      'Echa el vino o un vaso de agua y remueve hasta que espese.',
      'Pon la merluza con sal y las gambas, y cuece 6 min moviendo la cazuela. Termina con perejil.'
    ]
  },
  {
    id: 'gambas-ajillo',
    n: 'Gambas al ajillo',
    e: '🦐',
    t: 10,
    d: 'f',
    k: ['lig'],
    i: [
      ['gambas', 300, 'g'],
      ['ajo', 4, 'diente'],
      ['pan', 4, 'rebanada']
    ],
    b: 'aceite de oliva, sal y guindilla',
    s: [
      'Calienta bastante aceite con el ajo laminado y la guindilla.',
      'Cuando el ajo empiece a dorarse, añade las gambas peladas y sal.',
      'Cocina 2 min y sirve con pan para mojar.'
    ]
  },
  {
    id: 'ensalada-mixta',
    n: 'Ensalada completa',
    e: '🥗',
    t: 15,
    d: 'f',
    k: ['lig'],
    i: [
      ['lechuga', 1],
      ['tomate', 2],
      ['atun', 2, 'lata'],
      ['huevo', 2],
      ['maiz', 80, 'g'],
      ['cebolla', 0.5]
    ],
    b: 'aceite, vinagre y sal',
    s: [
      'Cuece los huevos 10 min y enfríalos.',
      'Lava y corta la lechuga, el tomate y la cebolla.',
      'Añade el atún, el maíz y los huevos en cuartos, y aliña.'
    ]
  },
  {
    id: 'pisto',
    n: 'Pisto con huevo',
    e: '🍆',
    t: 45,
    d: 'f',
    k: ['lig'],
    i: [
      ['calabacin', 1],
      ['berenjena', 1],
      ['pimiento', 1],
      ['tomate', 3],
      ['cebolla', 1],
      ['huevo', 2]
    ],
    b: 'aceite, sal y azúcar',
    s: [
      'Pica todas las verduras en dados.',
      'Pocha la cebolla y el pimiento 10 min; añade la berenjena y el calabacín 10 min.',
      'Añade el tomate rallado, sal y una pizca de azúcar y cuece 15 min.',
      'Sirve con un huevo frito o cuajado encima.'
    ]
  },
  {
    id: 'brocoli-gratinado',
    n: 'Brócoli gratinado',
    e: '🥦',
    t: 30,
    d: 'f',
    k: ['lig'],
    i: [
      ['brocoli', 1],
      ['queso', 80, 'g'],
      ['leche', 250, 'ml'],
      ['harina', 1, 'cda'],
      ['mantequilla', 20, 'g']
    ],
    b: 'sal y nuez moscada',
    s: [
      'Cuece el brócoli en ramitos 5 min y escúrrelo.',
      'Haz una bechamel: mantequilla y harina 1 min, añade la leche poco a poco hasta que espese.',
      'Cubre el brócoli con la bechamel y el queso, y gratina 10 min.'
    ]
  },
  {
    id: 'tostas-aguacate',
    n: 'Tostas de aguacate y huevo',
    e: '🥑',
    t: 15,
    d: 'f',
    k: ['lig'],
    i: [
      ['pan', 4, 'rebanada'],
      ['aguacate', 1],
      ['huevo', 2],
      ['tomate', 1]
    ],
    b: 'aceite, sal y pimienta',
    s: [
      'Tuesta el pan.',
      'Machaca el aguacate con sal y un chorrito de aceite.',
      'Cubre el pan con el aguacate, tomate en rodajas y un huevo a la plancha o escalfado.'
    ]
  },
  {
    id: 'sandwich-mixto',
    n: 'Sándwich mixto',
    e: '🥪',
    t: 10,
    d: 'f',
    k: [],
    i: [
      ['pan', 4, 'rebanada'],
      ['jamon', 4, 'loncha'],
      ['queso', 4, 'loncha'],
      ['mantequilla', 15, 'g']
    ],
    b: '',
    s: [
      'Monta los sándwiches con jamón y queso.',
      'Unta el pan por fuera con mantequilla.',
      'Dóralos en una sartén 2 min por cada lado, aplastando un poco.'
    ]
  },
  {
    id: 'pizza-tortilla',
    n: 'Pizza rápida en tortilla',
    e: '🍕',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['tortilla', 2],
      ['tomate', 2],
      ['queso', 100, 'g'],
      ['jamon', 60, 'g'],
      ['champi', 80, 'g']
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Precalienta el horno a 220 °C.',
      'Unta las tortillas con tomate rallado y sal.',
      'Pon el queso, el jamón y los champiñones laminados, y orégano.',
      'Hornea 8-10 min hasta que el borde esté crujiente.'
    ]
  },
  {
    id: 'tortitas',
    n: 'Tortitas',
    e: '🥞',
    t: 20,
    d: 'f',
    k: ['dul'],
    i: [
      ['harina', 150, 'g'],
      ['leche', 200, 'ml'],
      ['huevo', 1],
      ['mantequilla', 20, 'g']
    ],
    b: 'azúcar y levadura (o una pizca de bicarbonato)',
    s: [
      'Mezcla la harina, 1 cucharada de azúcar y la levadura.',
      'Añade la leche, el huevo y la mantequilla derretida, y bate sin grumos.',
      'Haz las tortitas en una sartén con unas gotas de mantequilla, 1 min por cada lado.'
    ]
  },
  {
    id: 'arroz-leche',
    n: 'Arroz con leche',
    e: '🍮',
    t: 45,
    d: 'f',
    k: ['dul'],
    i: [
      ['arroz', 80, 'g'],
      ['leche', 750, 'ml'],
      ['limon', 1]
    ],
    b: 'azúcar y canela',
    s: [
      'Calienta la leche con la piel del limón y una rama de canela.',
      'Añade el arroz y cuece a fuego suave 35 min, removiendo a menudo.',
      'Añade 70 g de azúcar 5 min antes de terminar. Sirve con canela.'
    ]
  },
  {
    id: 'bizcocho-platano',
    n: 'Bizcocho de plátano',
    e: '🍌',
    t: 55,
    d: 'f',
    k: ['dul'],
    i: [
      ['platano', 3],
      ['harina', 200, 'g'],
      ['huevo', 2],
      ['mantequilla', 80, 'g']
    ],
    b: 'azúcar y levadura',
    s: [
      'Precalienta el horno a 180 °C.',
      'Machaca los plátanos y mézclalos con los huevos, la mantequilla derretida y 100 g de azúcar.',
      'Añade la harina con la levadura y mezcla lo justo.',
      'Hornea en un molde 40 min (un palillo debe salir limpio).'
    ]
  },
  {
    id: 'torrijas',
    n: 'Torrijas',
    e: '🍞',
    t: 25,
    d: 'f',
    k: ['dul'],
    i: [
      ['pan', 6, 'rebanada'],
      ['leche', 300, 'ml'],
      ['huevo', 2],
      ['limon', 1]
    ],
    b: 'aceite, azúcar y canela',
    s: [
      'Calienta la leche con la piel del limón, canela y 2 cucharadas de azúcar; deja templar.',
      'Empapa el pan en la leche y pásalo por huevo batido.',
      'Fríelas en aceite caliente y rebózalas en azúcar con canela.'
    ]
  },
  {
    id: 'pollo-curry',
    n: 'Pollo al curry',
    e: '🍛',
    t: 35,
    d: 'f',
    k: ['cuc'],
    i: [
      ['pollo', 400, 'g'],
      ['cebolla', 1],
      ['ajo', 2, 'diente'],
      ['coco', 200, 'ml'],
      ['arroz', 150, 'g']
    ],
    b: 'aceite, sal, curry en polvo y jengibre',
    s: [
      'Cuece el arroz en el doble de agua con sal 18 min.',
      'Dora el pollo en dados con sal y apártalo.',
      'Sofríe la cebolla y el ajo 5 min, añade 2 cucharadas de curry y un poco de jengibre 1 min.',
      'Echa la leche de coco y el pollo, y cuece 10 min hasta que espese. Sirve con el arroz.'
    ]
  },
  {
    id: 'curry-garbanzos',
    n: 'Curry de garbanzos y espinacas',
    e: '🍛',
    t: 25,
    d: 'f',
    k: ['cuc', 'lig'],
    i: [
      ['garbanzos', 400, 'g'],
      ['espinaca', 150, 'g'],
      ['tomate', 2],
      ['coco', 200, 'ml'],
      ['cebolla', 1],
      ['arroz', 150, 'g']
    ],
    b: 'aceite, sal, curry en polvo y comino',
    s: [
      'Cuece el arroz en el doble de agua con sal 18 min.',
      'Sofríe la cebolla 5 min con 2 cucharadas de curry y comino.',
      'Añade el tomate rallado 5 min, luego la leche de coco y los garbanzos cocidos; cuece 8 min.',
      'Echa las espinacas 2 min al final y sirve con el arroz.'
    ]
  },
  {
    id: 'curry-gambas',
    n: 'Curry de gambas',
    e: '🦐',
    t: 20,
    d: 'f',
    k: ['lig'],
    i: [
      ['gambas', 300, 'g'],
      ['coco', 200, 'ml'],
      ['pimiento', 1],
      ['ajo', 2, 'diente'],
      ['arroz', 150, 'g']
    ],
    b: 'aceite, sal, curry o pasta de curry y lima o limón',
    s: [
      'Cuece el arroz en el doble de agua con sal 18 min.',
      'Saltea el ajo y el pimiento en tiras 4 min con el curry.',
      'Añade la leche de coco y, cuando hierva, las gambas peladas 3 min.',
      'Termina con un chorrito de limón y sirve con el arroz.'
    ]
  },
  {
    id: 'burritos',
    n: 'Burritos de carne',
    e: '🌯',
    t: 30,
    d: 'f',
    k: [],
    i: [
      ['tortilla', 4],
      ['picada', 300, 'g'],
      ['cebolla', 1],
      ['pimiento', 1],
      ['arroz', 80, 'g'],
      ['queso', 80, 'g'],
      ['maiz', 80, 'g']
    ],
    b: 'aceite, sal, comino, pimentón y salsa picante (si te gusta)',
    s: [
      'Cuece el arroz en el doble de agua con sal 18 min.',
      'Sofríe la cebolla y el pimiento picados 5 min, añade la carne, sal, comino y pimentón, y dórala 8 min.',
      'Calienta las tortillas y rellénalas con el arroz, la carne, el maíz y el queso.',
      'Enróllalas cerrando los lados y dóralas 1 min por cada lado en la sartén.'
    ]
  },
  {
    id: 'burritos-pollo',
    n: 'Burritos de pollo',
    e: '🌯',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['tortilla', 4],
      ['pollo', 300, 'g'],
      ['pimiento', 1],
      ['cebolla', 1],
      ['aguacate', 1],
      ['queso', 60, 'g']
    ],
    b: 'aceite, sal, comino y pimentón',
    s: [
      'Corta el pollo, el pimiento y la cebolla en tiras.',
      'Saltéalo todo con sal y especias 12 min.',
      'Rellena las tortillas con el pollo, el aguacate en láminas y el queso, y enróllalas.'
    ]
  },
  {
    id: 'pizza-casera',
    n: 'Pizza casera',
    e: '🍕',
    t: 75,
    d: 'm',
    k: [],
    i: [
      ['harina', 250, 'g'],
      ['tomate', 2],
      ['queso', 125, 'g'],
      ['jamon', 80, 'g'],
      ['champi', 80, 'g']
    ],
    b: 'levadura de panadería, aceite, sal y orégano',
    s: [
      'Mezcla la harina con 150 ml de agua templada, 5 g de levadura, sal y un chorrito de aceite; amasa 5 min.',
      'Deja reposar la masa tapada 45 min, hasta que crezca.',
      'Precalienta el horno a 250 °C y estira la masa en la bandeja.',
      'Cubre con tomate rallado, queso, jamón, champiñones y orégano. Hornea 10-12 min.'
    ]
  },
  {
    id: 'pizza-pan',
    n: 'Pizza en pan de molde o de barra',
    e: '🍕',
    t: 15,
    d: 'f',
    k: [],
    i: [
      ['pan', 4, 'rebanada'],
      ['tomate', 1],
      ['queso', 80, 'g'],
      ['jamon', 50, 'g']
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Precalienta el horno o el grill a 220 °C.',
      'Unta el pan con tomate rallado y sal.',
      'Pon el jamón, el queso y orégano, y gratina 6-8 min.'
    ]
  },
  {
    id: 'smash-burger',
    n: 'Hamburguesa con bacon y cebolla',
    e: '🍔',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['picada', 300, 'g'],
      ['pan', 2, 'bollo'],
      ['queso', 2, 'loncha'],
      ['jamon', 4, 'loncha'],
      ['cebolla', 1]
    ],
    b: 'sal, pimienta y salsas al gusto',
    s: [
      'Haz la cebolla en aros a fuego medio 10 min, hasta que esté dorada.',
      'Dora el bacon en la sartén.',
      'Haz dos bolas de carne, aplástalas bien en la sartén muy caliente, sal y pimienta; 2 min por cada lado y el queso encima al final.',
      'Monta en el pan tostado con el bacon y la cebolla.'
    ]
  },
  {
    id: 'burger-pollo',
    n: 'Hamburguesa de pollo crujiente',
    e: '🍔',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['pollo', 300, 'g'],
      ['pan', 2, 'bollo'],
      ['huevo', 1],
      ['harina', 50, 'g'],
      ['lechuga', 0.5],
      ['tomate', 1]
    ],
    b: 'aceite, sal, pan rallado y mayonesa',
    s: [
      'Abre las pechugas en filetes finos y sálalos.',
      'Pásalos por harina, huevo batido y pan rallado.',
      'Fríelos en aceite caliente 3 min por cada lado.',
      'Monta en el pan con lechuga, tomate y mayonesa.'
    ]
  },
  {
    id: 'kebab',
    n: 'Kebab de pollo casero',
    e: '🥙',
    t: 30,
    d: 'f',
    k: [],
    i: [
      ['pollo', 400, 'g'],
      ['tortilla', 4],
      ['lechuga', 0.5],
      ['tomate', 1],
      ['cebolla', 0.5],
      ['yogur', 1],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal, comino, pimentón, curry y limón',
    s: [
      'Corta el pollo en tiras finas y mézclalo con sal, comino, pimentón, curry y un chorrito de limón.',
      'Haz la salsa: yogur con el ajo rallado, sal y un poco de limón.',
      'Dora el pollo a fuego fuerte 8 min.',
      'Rellena las tortillas (o pan de pita) con lechuga, tomate, cebolla, el pollo y la salsa.'
    ]
  },
  {
    id: 'kebab-plato',
    n: 'Plato de kebab con patatas',
    e: '🥙',
    t: 35,
    d: 'f',
    k: [],
    i: [
      ['pollo', 400, 'g'],
      ['patata', 3],
      ['lechuga', 0.5],
      ['tomate', 1],
      ['yogur', 1]
    ],
    b: 'aceite, sal, comino, pimentón, ajo en polvo y limón',
    s: [
      'Fríe o hornea las patatas en bastones.',
      'Adoba el pollo en tiras con las especias y un chorrito de limón y dóralo 8 min.',
      'Haz la salsa de yogur con sal, ajo en polvo y limón.',
      'Sirve el pollo sobre las patatas con la ensalada y la salsa.'
    ]
  },
  {
    id: 'pasta-pesto',
    n: 'Pasta al pesto',
    e: '🌿',
    t: 15,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['pesto', 4, 'cda'],
      ['queso', 30, 'g']
    ],
    b: 'sal',
    s: [
      'Cuece la pasta en agua con sal.',
      'Guarda un poco del agua de cocerla y escurre.',
      'Mezcla la pasta con el pesto y un chorrito del agua hasta que quede cremosa. Termina con queso rallado.'
    ]
  },
  {
    id: 'pasta-nata-champi',
    n: 'Pasta con nata, champiñones y bacon',
    e: '🍝',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['leche', 200, 'ml'],
      ['champi', 150, 'g'],
      ['jamon', 100, 'g'],
      ['cebolla', 0.5]
    ],
    b: 'aceite, sal y pimienta',
    s: [
      'Cuece la pasta en agua con sal.',
      'Dora el bacon y la cebolla picada 5 min; añade los champiñones laminados 5 min.',
      'Echa la nata, sal y pimienta, y deja espesar 3 min.',
      'Mezcla con la pasta escurrida.'
    ]
  },
  {
    id: 'pasta-4quesos',
    n: 'Pasta cuatro quesos',
    e: '🧀',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['queso', 150, 'g'],
      ['leche', 200, 'ml'],
      ['mantequilla', 15, 'g']
    ],
    b: 'sal, pimienta y nuez moscada',
    s: [
      'Cuece la pasta en agua con sal.',
      'Derrite la mantequilla, añade la nata y los quesos troceados a fuego suave hasta que se fundan.',
      'Salpimienta con una pizca de nuez moscada y mezcla con la pasta.'
    ]
  },
  {
    id: 'pasta-salmon',
    n: 'Pasta con salmón y nata',
    e: '🐟',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['salmon', 200, 'g'],
      ['leche', 200, 'ml'],
      ['cebolla', 0.5],
      ['limon', 0.5]
    ],
    b: 'aceite, sal, pimienta y eneldo o perejil',
    s: [
      'Cuece la pasta en agua con sal.',
      'Pocha la cebolla 5 min y añade el salmón en dados 2 min.',
      'Echa la nata, sal, pimienta y un chorrito de limón, y deja espesar 3 min.',
      'Mezcla con la pasta y las hierbas.'
    ]
  },
  {
    id: 'lasana',
    n: 'Lasaña boloñesa',
    e: '🍝',
    t: 75,
    d: 'm',
    k: [],
    i: [
      ['pasta', 150, 'g'],
      ['picada', 300, 'g'],
      ['tomate', 3],
      ['cebolla', 1],
      ['leche', 400, 'ml'],
      ['harina', 30, 'g'],
      ['mantequilla', 30, 'g'],
      ['queso', 80, 'g']
    ],
    b: 'aceite, sal, orégano y nuez moscada (las placas de lasaña son la pasta)',
    s: [
      'Haz la boloñesa: cebolla picada 5 min, la carne 5 min y el tomate rallado con sal y orégano 15 min.',
      'Haz la bechamel: mantequilla y harina 1 min y la leche poco a poco hasta que espese; sal y nuez moscada.',
      'Cuece las placas si lo pide el paquete.',
      'Monta capas de placas, boloñesa y bechamel; termina con bechamel y queso.',
      'Hornea a 200 °C 25 min.'
    ]
  },
  {
    id: 'aglio-olio',
    n: 'Espaguetis con ajo y guindilla',
    e: '🌶️',
    t: 15,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['ajo', 4, 'diente'],
      ['queso', 30, 'g']
    ],
    b: 'aceite de oliva, sal, guindilla y perejil',
    s: [
      'Cuece la pasta en agua con sal.',
      'Calienta bastante aceite a fuego suave con el ajo laminado y la guindilla, sin que se queme.',
      'Mezcla con la pasta y un poco de su agua; termina con perejil y queso.'
    ]
  },
  {
    id: 'pasta-pomodoro',
    n: 'Pasta con tomate natural',
    e: '🍅',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['tomate', 4],
      ['ajo', 2, 'diente'],
      ['queso', 30, 'g']
    ],
    b: 'aceite de oliva, sal, azúcar y albahaca u orégano',
    s: [
      'Cuece la pasta en agua con sal.',
      'Dora el ajo, añade el tomate rallado, sal y una pizca de azúcar, y cuece 15 min.',
      'Mezcla con la pasta, la albahaca y el queso.'
    ]
  },
  {
    id: 'pasta-pollo-nata',
    n: 'Pasta con pollo y nata',
    e: '🍗',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['pollo', 250, 'g'],
      ['leche', 200, 'ml'],
      ['champi', 100, 'g'],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal, pimienta y orégano',
    s: [
      'Cuece la pasta en agua con sal.',
      'Dora el pollo en dados con sal y el ajo.',
      'Añade los champiñones 4 min y la nata, y deja espesar 3 min.',
      'Mezcla con la pasta.'
    ]
  },
  {
    id: 'pasta-calabacin-gambas',
    n: 'Pasta con calabacín y gambas',
    e: '🥒',
    t: 20,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['calabacin', 1],
      ['gambas', 200, 'g'],
      ['ajo', 2, 'diente'],
      ['limon', 0.5]
    ],
    b: 'aceite de oliva, sal y guindilla',
    s: [
      'Cuece la pasta en agua con sal.',
      'Saltea el ajo y el calabacín en dados 5 min.',
      'Añade las gambas peladas 2 min, sal y un chorrito de limón.',
      'Mezcla con la pasta.'
    ]
  },
  {
    id: 'patatas-bravas',
    n: 'Patatas bravas',
    e: '🥔',
    t: 35,
    d: 'f',
    k: [],
    i: [
      ['patata', 4],
      ['ajo', 1, 'diente'],
      ['harina', 1, 'cda']
    ],
    b: 'aceite, sal, pimentón dulce y picante, y agua o caldo',
    s: [
      'Corta las patatas en dados, cuécelas 5 min en agua con sal y sécalas.',
      'Fríelas en aceite caliente 10 min hasta que estén crujientes.',
      'Para la salsa: dora el ajo, añade la harina y el pimentón 30 segundos y echa un vaso de agua o caldo; remueve hasta que espese.',
      'Sirve las patatas con la salsa por encima.'
    ]
  },
  {
    id: 'patatas-horno',
    n: 'Patatas al horno crujientes',
    e: '🥔',
    t: 40,
    d: 'f',
    k: ['lig'],
    i: [
      ['patata', 4],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal, pimentón y romero u orégano',
    s: [
      'Precalienta el horno a 220 °C (o usa la freidora de aire a 200 °C).',
      'Corta las patatas en gajos y mézclalas con aceite, sal, ajo picado y especias.',
      'Hornea 35 min, dándoles la vuelta a mitad, hasta que estén doradas.'
    ]
  },
  {
    id: 'patatas-panaderas',
    n: 'Patatas panaderas',
    e: '🥔',
    t: 50,
    d: 'f',
    k: ['lig'],
    i: [
      ['patata', 4],
      ['cebolla', 1],
      ['pimiento', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite de oliva y sal',
    s: [
      'Corta las patatas en rodajas finas y la cebolla y el pimiento en tiras.',
      'Ponlo en una bandeja con el ajo, sal y un buen chorro de aceite, y mezcla.',
      'Hornea a 190 °C 45 min, removiendo a mitad. Sirven de guarnición para carne o pescado.'
    ]
  },
  {
    id: 'pure-patata',
    n: 'Puré de patatas',
    e: '🥔',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['patata', 4],
      ['leche', 150, 'ml'],
      ['mantequilla', 30, 'g']
    ],
    b: 'sal, pimienta y nuez moscada',
    s: [
      'Pela las patatas, trocéalas y cuécelas en agua con sal 20 min.',
      'Escúrrelas y aplástalas con un tenedor o pasapurés (sin batidora, que queda pegajoso).',
      'Añade la mantequilla y la leche caliente poco a poco, y sazona.'
    ]
  },
  {
    id: 'patatas-gratinadas',
    n: 'Patatas gratinadas',
    e: '🧀',
    t: 60,
    d: 'f',
    k: [],
    i: [
      ['patata', 4],
      ['leche', 300, 'ml'],
      ['queso', 80, 'g'],
      ['ajo', 1, 'diente']
    ],
    b: 'sal, pimienta y nuez moscada',
    s: [
      'Precalienta el horno a 180 °C y frota la fuente con el ajo.',
      'Corta las patatas en rodajas muy finas y colócalas en capas con sal y pimienta.',
      'Cubre con la leche o nata y hornea 40 min.',
      'Pon el queso encima y gratina 10 min más.'
    ]
  },
  {
    id: 'patatas-rellenas',
    n: 'Patatas rellenas al horno',
    e: '🥔',
    t: 60,
    d: 'f',
    k: [],
    i: [
      ['patata', 2],
      ['jamon', 60, 'g'],
      ['queso', 60, 'g'],
      ['mantequilla', 20, 'g']
    ],
    b: 'sal y pimienta',
    s: [
      'Hornea las patatas enteras y pinchadas a 200 °C 45 min (o 10 min en el microondas).',
      'Córtalas por la mitad y vacíalas con una cuchara.',
      'Mezcla la pulpa con la mantequilla, el jamón picado, sal y pimienta.',
      'Rellénalas, cubre con queso y gratina 8 min.'
    ]
  },
  {
    id: 'ensaladilla',
    n: 'Ensaladilla rusa',
    e: '🥗',
    t: 35,
    d: 'f',
    k: [],
    i: [
      ['patata', 3],
      ['zanahoria', 1],
      ['huevo', 2],
      ['atun', 1, 'lata'],
      ['maiz', 50, 'g']
    ],
    b: 'mayonesa y sal',
    s: [
      'Cuece las patatas y la zanahoria peladas en dados 15 min, y los huevos 10 min.',
      'Deja que se enfríe todo.',
      'Mézclalo con el atún, el maíz, los huevos picados y la mayonesa. Sirve fría.'
    ]
  },
  {
    id: 'patatas-riojana',
    n: 'Patatas a la riojana',
    e: '🍲',
    t: 45,
    d: 'f',
    k: ['cuc'],
    i: [
      ['patata', 4],
      ['chorizo', 150, 'g'],
      ['cebolla', 1],
      ['pimiento', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal, pimentón y laurel',
    s: [
      'Sofríe la cebolla, el pimiento y el ajo picados 8 min.',
      'Añade el chorizo en rodajas 2 min y el pimentón.',
      'Echa las patatas «chascadas» (cortadas rompiéndolas), el laurel y agua que las cubra.',
      'Cuece 25 min a fuego suave y sala al final.'
    ]
  },
  {
    id: 'arroz-tres-delicias',
    n: 'Arroz tres delicias',
    e: '🍚',
    t: 25,
    d: 'f',
    k: [],
    i: [
      ['arroz', 150, 'g'],
      ['huevo', 2],
      ['jamon', 80, 'g'],
      ['zanahoria', 1],
      ['maiz', 60, 'g']
    ],
    b: 'aceite y salsa de soja',
    s: [
      'Cuece el arroz en el doble de agua con sal 18 min y deja que se enfríe un poco (mejor si es del día anterior).',
      'Haz una tortilla fina con los huevos y córtala en tiras.',
      'Saltea la zanahoria picada 3 min, añade el jamón en dados y el maíz.',
      'Echa el arroz, la tortilla y un chorro de soja, y saltea a fuego fuerte 3 min.'
    ]
  },
  {
    id: 'risotto-champi',
    n: 'Risotto de champiñones',
    e: '🍄',
    t: 35,
    d: 'm',
    k: ['cuc'],
    i: [
      ['arroz', 160, 'g'],
      ['champi', 200, 'g'],
      ['cebolla', 1],
      ['queso', 50, 'g'],
      ['mantequilla', 20, 'g']
    ],
    b: 'aceite, sal, caldo (o agua con pastilla) y vino blanco si hay',
    s: [
      'Calienta 800 ml de caldo y mantenlo caliente.',
      'Pocha la cebolla picada 5 min y añade los champiñones laminados 5 min.',
      'Echa el arroz 1 min y el vino; después, el caldo poco a poco, removiendo, durante 18 min.',
      'Fuera del fuego, mezcla con la mantequilla y el queso rallado.'
    ]
  },
  {
    id: 'paella',
    n: 'Paella mixta',
    e: '🥘',
    t: 50,
    d: 'm',
    k: [],
    i: [
      ['arroz', 160, 'g'],
      ['pollo', 250, 'g'],
      ['gambas', 150, 'g'],
      ['pimiento', 1],
      ['tomate', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal, pimentón, azafrán o colorante y caldo',
    s: [
      'Dora el pollo troceado con sal en la paellera; añade el pimiento en tiras.',
      'Agrega el ajo y el tomate rallado 3 min y una cucharadita de pimentón.',
      'Echa el caldo (3 veces el volumen del arroz) con el azafrán y, cuando hierva, el arroz repartido.',
      'Cuece 10 min fuerte y 8 suave sin remover; pon las gambas encima los últimos 5 min. Reposa 5 min.'
    ]
  },
  {
    id: 'arroz-horno',
    n: 'Arroz al horno',
    e: '🥘',
    t: 60,
    d: 'm',
    k: [],
    i: [
      ['arroz', 160, 'g'],
      ['garbanzos', 150, 'g'],
      ['patata', 1],
      ['tomate', 1],
      ['chorizo', 100, 'g'],
      ['ajo', 1, 'diente']
    ],
    b: 'aceite, sal, pimentón y caldo',
    s: [
      'Precalienta el horno a 220 °C.',
      'En una cazuela de barro o fuente, dora las rodajas de patata, tomate y el chorizo; apártalos.',
      'Sofríe el arroz con el pimentón, añade los garbanzos y coloca encima la patata, el tomate, el chorizo y la cabeza de ajo.',
      'Echa el caldo caliente (el doble que de arroz) y hornea 20 min. Reposa 5 min.'
    ]
  },
  {
    id: 'ensalada-arroz',
    n: 'Ensalada de arroz',
    e: '🥗',
    t: 25,
    d: 'f',
    k: ['lig'],
    i: [
      ['arroz', 120, 'g'],
      ['atun', 1, 'lata'],
      ['maiz', 80, 'g'],
      ['tomate', 2],
      ['huevo', 2]
    ],
    b: 'aceite, vinagre y sal',
    s: ['Cuece el arroz 18 min y los huevos 10 min; enfríalos.', 'Trocea el tomate y los huevos.', 'Mezcla con el atún y el maíz, y aliña.']
  },
  {
    id: 'macarrones-chorizo',
    n: 'Macarrones gratinados con chorizo',
    e: '🍝',
    t: 40,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['chorizo', 100, 'g'],
      ['tomate', 3],
      ['cebolla', 1],
      ['queso', 80, 'g']
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Cuece la pasta en agua con sal.',
      'Sofríe la cebolla 5 min, añade el chorizo en dados 2 min y el tomate rallado con sal y orégano 10 min.',
      'Mezcla con la pasta en una fuente, cubre con queso y gratina 10 min.'
    ]
  },
  {
    id: 'pasta-brocoli',
    n: 'Pasta con brócoli y ajo',
    e: '🥦',
    t: 20,
    d: 'f',
    k: ['lig'],
    i: [
      ['pasta', 200, 'g'],
      ['brocoli', 1],
      ['ajo', 2, 'diente'],
      ['queso', 30, 'g']
    ],
    b: 'aceite de oliva, sal y guindilla',
    s: [
      'Cuece la pasta y, los últimos 4 min, los ramitos de brócoli en la misma olla.',
      'Dora el ajo laminado y la guindilla en aceite.',
      'Mezcla la pasta y el brócoli escurridos con el ajo y el queso rallado.'
    ]
  },
  {
    id: 'fideua',
    n: 'Fideuá',
    e: '🦐',
    t: 35,
    d: 'm',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['gambas', 200, 'g'],
      ['tomate', 1],
      ['ajo', 2, 'diente']
    ],
    b: 'aceite, sal, pimentón, caldo de pescado y alioli',
    s: [
      'Dora las gambas en la paellera y apártalas.',
      'Tuesta los fideos (finos o gordos) en el aceite 2 min, removiendo.',
      'Añade el ajo, el tomate rallado y el pimentón 2 min, y el caldo caliente (el doble que de fideos).',
      'Cuece 10 min, pon las gambas y deja 2 min más. Sirve con alioli.'
    ]
  },
  {
    id: 'tallarines-wok',
    n: 'Tallarines salteados al wok',
    e: '🍜',
    t: 20,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['pollo', 200, 'g'],
      ['pimiento', 1],
      ['zanahoria', 1],
      ['cebolla', 1]
    ],
    b: 'aceite, salsa de soja y jengibre',
    s: [
      'Cuece los tallarines (o espaguetis) y escúrrelos.',
      'Saltea el pollo en tiras a fuego muy fuerte 4 min.',
      'Añade las verduras en tiras finas 4 min, con jengibre.',
      'Echa los tallarines y un buen chorro de soja, y saltea 2 min.'
    ]
  },
  {
    id: 'pasta-horno-verduras',
    n: 'Pasta al horno con verduras',
    e: '🍆',
    t: 45,
    d: 'f',
    k: [],
    i: [
      ['pasta', 200, 'g'],
      ['berenjena', 1],
      ['calabacin', 1],
      ['tomate', 3],
      ['queso', 100, 'g']
    ],
    b: 'aceite, sal y orégano',
    s: [
      'Cuece la pasta en agua con sal.',
      'Saltea la berenjena y el calabacín en dados 8 min y añade el tomate rallado con sal y orégano 10 min.',
      'Mézclalo con la pasta en una fuente, cubre con queso y gratina a 200 °C 12 min.'
    ]
  }
];
const CK_SV = 2;
/* De dónde es un enlace, en corto: «TikTok», «Instagram», «YouTube» o la web. */
const ckHost = u => {
  try {
    const h = new URL(u).hostname.replace(/^www\.|^m\.|^vm\./, '');
    return /tiktok/.test(h)
      ? 'TikTok'
      : /instagram/.test(h)
        ? 'Instagram'
        : /youtu/.test(h)
          ? 'YouTube'
          : /pinterest|pin\.it/.test(h)
            ? 'Pinterest'
            : /facebook|fb\./.test(h)
              ? 'Facebook'
              : h;
  } catch (e) {
    return '';
  }
};
/* Ingredientes que se nombran en un texto (la descripción de un vídeo, por ejemplo). */
const ckFindIng = t => {
  // «caldo de pollo», «sabor a queso»…: no son ingredientes de verdad.
  const k = nt(t).replace(/ (caldo|pastilla|consome|sabor a|aroma de|polvo de) (de )?[a-z]+/g, ' ');
  return CK_ING.filter(([i, l]) =>
    [l, ...(CK_SYN[i] || [])].some(w => {
      const n = nt(w).trim();
      return n && (k.includes(' ' + n + ' ') || k.includes(' ' + n.replace(/s$/, '') + ' ') || k.includes(' ' + n + 's '));
    })
  ).map(x => x[0]);
};
const CK_SYN = {
  huevo: ['huevo'],
  patata: ['papa', 'papas'],
  pimiento: ['pimientos'],
  champi: ['champinon', 'setas', 'hongos'],
  espinaca: ['espinaca'],
  picada: ['carne molida', 'carne picada', 'ternera'],
  lomo: ['cerdo', 'lomo'],
  jamon: ['jamon', 'bacon', 'beicon', 'panceta'],
  atun: ['atun'],
  leche: ['leche', 'nata', 'crema de leche'],
  pasta: ['espaguetis', 'macarrones', 'tallarines', 'fideos', 'spaghetti', 'penne', 'lasana'],
  garbanzos: ['garbanzo'],
  lentejas: ['lenteja'],
  tortilla: ['tortillas', 'wrap', 'wraps'],
  coco: ['leche de coco', 'coco'],
  yogur: ['yogur', 'yogurt'],
  platano: ['banana'],
  calabacin: ['zucchini']
}; // las cantidades del recetario son para 2
/* Tus recetas (guardadas desde TikTok, Instagram, una web…): S.cocina.mias = [{id, n, e, url, i: [ids de ingredientes], t, k, nota}].
   Se convierten a la misma forma que las del recetario (sin cantidades) para proponerlas igual. */
const ckMine = () =>
  (CK().mias || [])
    .filter(x => x && x.id && x.n)
    .map(x => ({
      ...x,
      d: 'f',
      t: +x.t || 0,
      k: Array.isArray(x.k) ? x.k : [],
      i: (Array.isArray(x.i) ? x.i : []).map(i => [i, 0]),
      s: (Array.isArray(x.st) && x.st.length ? x.st : String(x.nota || '').split('\n')).map(l => String(l).trim()).filter(Boolean),
      ingL: (Array.isArray(x.ing) ? x.ing : []).map(l => String(l).trim()).filter(Boolean),
      sv: Math.max(0, Math.round(+x.sv || 0)),
      b: '',
      tip: Array.isArray(x.tip) ? x.tip : [],
      mine: true
    }));
/* ---------- Separar una receta escrita (la descripción de un vídeo, una nota…) en ingredientes y pasos ---------- */
const CK_UNI = [
  ['kg', /^(kg|kgs|kilos?|kilogramos?)$/],
  ['g', /^(g|gr|grs|gramos?)$/],
  ['l', /^(l|lt|litros?)$/],
  ['ml', /^(ml|mililitros?)$/],
  ['cda', /^(cda|cdas|cucharadas?)$/],
  ['cdta', /^(cdta|cdtas|cucharaditas?)$/],
  ['taza', /^tazas?$/],
  ['vaso', /^vasos?$/],
  ['diente', /^dientes?$/],
  ['lata', /^latas?$/],
  ['sobre', /^sobres?$/],
  ['pizca', /^pizcas?$/],
  ['puñado', /^puñados?$/],
  ['loncha', /^lonchas?$/],
  ['rebanada', /^rebanadas?$/]
];
const CK_FR = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
/* «200 g de pasta», «1/2 cebolla», «2 cdas aceite» → {q, u, n}; sin cantidad, q = 0. */
function ckIngParse(line) {
  const L = String(line).trim(),
    m = L.match(/^(\d+(?:[.,]\d+)?(?:\s*[½¼¾⅓⅔]|\s+\d\/\d|\/\d+)?|[½¼¾⅓⅔])(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*(.*)$/);
  if (!m) {
    // «Camarón 200 GR», «Pulpo 300 gr»: el nombre delante.
    const b = L.match(/^(.+?)\s+(\d+(?:[.,]\d+)?|½|¼|¾)\s*([a-záéíóúñ]+)?\.?$/i);
    if (b) {
      const un = b[3] && CK_UNI.find(([, r]) => r.test(b[3].toLowerCase()));
      if (!b[3] || un || /^unid|^uds?$/i.test(b[3]))
        return { q: CK_FR[b[2]] || parseFloat(b[2].replace(',', '.')), u: un ? un[0] : '', n: b[1].trim() };
    }
    return { q: 0, u: '', n: L };
  }
  let t = m[1].replace(',', '.'),
    q = 0,
    f;
  if ((f = t.match(/^(\d+)\s*([½¼¾⅓⅔])$/))) q = +f[1] + CK_FR[f[2]];
  else if (CK_FR[t]) q = CK_FR[t];
  else if ((f = t.match(/^(\d+)\s+(\d)\/(\d)$/))) q = +f[1] + f[2] / f[3];
  else if ((f = t.match(/^(\d+)\/(\d+)$/))) q = f[1] / f[2];
  else q = parseFloat(t) || 0;
  const rest = m[2].trim(),
    w = rest.match(/^([a-záéíóúñ]+)\.?\s+(.*)$/i),
    un = w && CK_UNI.find(([, r]) => r.test(w[1].toLowerCase()));
  return un ? { q, u: un[0], n: w[2].replace(/^de\s+/i, '').trim() } : { q, u: '', n: rest };
}
/* Plural sencillo de la primera palabra («pechuga» → «pechugas», «diente» → «dientes», «limón» → «limones»). */
const ckPl = w => (/s$/i.test(w) ? w : /[aeiouáéó]$/i.test(w) ? w + 's' : w.replace(/ó(n)$/, 'o$1').replace(/á(n)$/, 'a$1') + 'es');
/* Una línea de ingrediente con la cantidad multiplicada por k (si tiene cantidad). */
const ckIngScale = (line, k) => {
  if (!k || Math.abs(k - 1) < 0.01) return line;
  const x = ckIngParse(line);
  if (!x.q) return line;
  const q = x.q * k,
    n = ['g', 'ml'].includes(x.u) ? String(q >= 100 ? Math.round(q / 10) * 10 : Math.round(q)) : fmtNum(q, x.u),
    many = q > 1.01,
    u = x.u && many && !['g', 'kg', 'ml', 'l', 'cda', 'cdta'].includes(x.u) ? ckPl(x.u) : x.u,
    nn = !x.u && many ? x.n.replace(/^([a-záéíóúñ]+)/i, w => ckPl(w)) : x.u ? x.n.charAt(0).toLowerCase() + x.n.slice(1) : x.n;
  return `${n}${u ? ' ' + u : ''} ${u ? 'de ' : ''}${nn}`.replace(/\s+/g, ' ');
};
const CK_VERB =
  /^(bate|batir|mezcla|mezclar|añade|añadir|agrega|echa|echar|corta|cortar|pica|picar|hornea|hornear|cuece|cocer|cocina|fríe|freír|frie|sofríe|sofrie|saltea|saltear|calienta|calentar|pon|poner|deja|dejar|sirve|servir|precalienta|tritura|triturar|remueve|incorpora|vierte|verter|dora|dorar|cubre|monta|montar|lava|pela|pelar|reserva|enfría|espolvorea|unta|rellena|amasa|forma|retira|escurre|lleva|tapa|baja|sube|ralla|rallar|marina|adoba|coloca|reparte|decora|disfruta|termina|cuaja|aplasta|enrolla|machaca|sazona|salpimienta|hierve|hervir|derrite|funde)\b/i;
const CK_SEC_I = /^(ingredientes|ingredients|necesitas|lo que necesitas)\b/i,
  CK_SEC_S =
    /^(preparaci[oó]n|elaboraci[oó]n|instrucciones|pasos|procedimiento|modo de (preparaci[oó]n|hacerlo)|c[oó]mo (se )?hace(rlo)?|receta paso a paso|steps|method)\b/i;
/* Texto → {n, ing, st, sv, t}. Pensado para descripciones de TikTok, Instagram o YouTube: a veces en una sola línea,
   con emojis o guiones como viñetas y pasos numerados. */
function ckParseRecipe(txt) {
  const HI = 'ingredientes|ingredients|necesitas|lo que necesitas|lista de ingredientes',
    HS =
      'preparaci[oó]n|elaboraci[oó]n|instrucciones|pasos|procedimiento|modo de preparaci[oó]n|paso a paso|c[oó]mo (?:se )?hac(?:e|er)(?:lo|la|los|las)?|m[eé]todo',
    HX = 'consejos?|trucos?|tips?|notas?|errores a evitar';
  let s = String(txt || '')
    .replace(/\r/g, '')
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/@[\w.]+/g, ' ')
    // TikTok junta todo en una línea: los saltos de línea llegan como dos espacios.
    .replace(/ {2,}/g, '\n')
    .replace(/[\t ]+/g, ' ')
    // Precios («$7», «$.50», «2,50 €») entre ingredientes: sirven de separador.
    .replace(/\$\s?\d*(?:[.,]?\d+)|\d+(?:[.,]\d+)?\s?€/g, '\n')
    // Títulos de las partes, estén donde estén.
    .replace(
      new RegExp(`(^|[^\\p{L}])(${HI})(\\s*\\([^)]{0,30}\\))?\\s*(?:[:：]|(?=\\n)|(?=\\s*[\\p{Extended_Pictographic}]))`, 'giu'),
      '$1\nINGREDIENTES:\n'
    )
    .replace(new RegExp(`(^|[^\\p{L}])(${HS})\\s*(?:[:：]|(?=\\n)|(?=\\s*[\\p{Extended_Pictographic}]))`, 'giu'), '$1\nPASOS:\n')
    .replace(new RegExp(`(^|[^\\p{L}])(${HX})\\s*(?:[:：]|(?=\\n)|(?=\\s*[\\p{Extended_Pictographic}]))`, 'giu'), '$1\nCONSEJOS:\n')
    // Frases en MAYÚSCULAS (títulos como «ESTOS SON LOS ERRORES A EVITAR»): línea propia.
    .replace(/(?<!\p{L})((?:\p{Lu}{1,}[ ,]+){2,}\p{Lu}{2,}[.!:]?)(?!\p{L})/gu, '\n$1\n')
    // Rangos («700 - 750 ml»): que el guion no parezca una viñeta.
    .replace(/(\d)\s*[-–]\s*(\d)/g, '$1–$2')
    // Subtítulos tipo «Para la salsa:» o «ADICIONAL:».
    .replace(/(^|\s)(para (?:el|la|los|las) [\p{L} ]{2,25}|[A-ZÁÉÍÓÚÑ]{4,}(?: [A-ZÁÉÍÓÚÑ]+)*)\s*:\s*/gu, '$1\n$2:\n')
    // Viñetas: emojis, guiones y puntos.
    .replace(/[\p{Extended_Pictographic}‍️\u{1F3FB}-\u{1F3FF}]+/gu, '\n')
    .replace(/(^|\s)[-–—*•·▪◦]\s*(?=[\p{L}\d½¼¾])/gu, '\n')
    // Pasos numerados: «1.», «2)», «1️⃣».
    .replace(/(\d)⃣/gu, '\n$1. ')
    .replace(/(^|\s)(\d{1,2})\s*[.)]\s+(?=\p{L})/gu, '\n$2. ');
  const L = s
    .split('\n')
    .map(l => l.replace(/^[\s:.,;]+|[\s,;]+$/g, '').trim())
    .filter(l => l && !/^total\b/i.test(l) && !/^(pesos|euros|d[oó]lares|=)$/i.test(l));
  const all = L.join('\n'),
    sv = all.match(
      /(?:para|raciones?|porciones?)\s*:?\s*(\d{1,2})\s*(?:personas|raciones|porciones|comensales)?|(\d{1,2})\s*(?:personas|raciones|porciones|comensales)/i
    ),
    tm = all.match(
      /(?:\ben|tiempo(?: total)?|total|listo en|lista en)\s*:?\s*(\d{1,3})\s*(?:min\b|minutos)|(?:\ben|tiempo(?: total)?|total)\s*:?\s*(\d)\s*(?:h\b|horas?)/i
    );
  const out = { n: '', ing: [], st: [], tip: [], sv: sv ? +(sv[1] || sv[2]) : 0, t: tm ? (tm[1] ? +tm[1] : +tm[2] * 60) : 0 };
  const hasH = L.some(l => /^(INGREDIENTES|PASOS):$/.test(l));
  const verb = l => CK_VERB.test(l.replace(/^\d{1,2}\s*[.)-]\s*/, ''));
  const looksIng = l =>
    /\b(al gusto|c\/n|cantidad necesaria|opcional)\.?$/i.test(l) ||
    (l.length <= 70 &&
      (/^(\d|[½¼¾⅓⅔]|un[ao]?\s|media?\s|medio\s)/i.test(l) ||
        /\d+\s*(g|gr|kg|ml|l|unid)\.?$/i.test(l) ||
        (!/[.!?]$/.test(l) && l.split(' ').length <= 5)));
  const addIng = l => {
    let parts = [l];
    // Varios ingredientes seguidos en una línea: por comas (si hay dos o más) o donde empieza otra cantidad.
    if ((l.match(/,/g) || []).length >= 2) parts = l.split(/,\s*|\s+y\s+(?=\D)/);
    else if (l.length > 50) parts = l.split(/(?<=[^\d\s/,.–-])\s+(?=(?:\d+(?:[.,/–]\d+)?|½|¼|¾)\s)/);
    parts
      .map(x =>
        x
          .replace(/^de\s+/i, '')
          .replace(/[.;:]$/, '')
          .trim()
      )
      .filter(x => x && !/:$/.test(x))
      .forEach(x => out.ing.push(x));
  };
  const addSteps = l =>
    l
      .replace(/^\d{1,2}\s*[.)-]\s*/, '')
      .split(/(?<=[.!?])\s+(?=\S)/)
      .map(x => x.trim())
      .filter(Boolean)
      .forEach(x => {
        // Trozos muy cortos («reserva.») van con el paso anterior.
        if (x.length < 18 && out.st.length) out.st[out.st.length - 1] += ' ' + x;
        else out.st.push(cap(x));
      });
  let mode = '';
  for (const l of L) {
    if (l === 'INGREDIENTES:') {
      mode = 'i';
      continue;
    }
    if (l === 'PASOS:') {
      mode = 's';
      continue;
    }
    if (l === 'CONSEJOS:') {
      mode = 'x';
      continue;
    }
    // Título en mayúsculas: el nombre si aún no hay; si habla de errores, trucos o consejos, empiezan los consejos.
    if (l.length > 8 && l === l.toUpperCase() && /\p{Lu}{3}/u.test(l)) {
      if (/(ERROR|CONSEJO|TRUCO|TIP|NOTA|EVITAR)/.test(l)) {
        mode = 'x';
        continue;
      }
      if (!out.n && !mode) {
        out.n = l.replace(/[.:!¡]+$/, '');
        continue;
      }
    }
    if (mode === 'x') {
      out.tip.push(cap(l.replace(/^\d{1,2}\s*[.)-]\s*/, '')));
      continue;
    }
    if (/:$/.test(l) && l.length <= 30) continue; // «Para la salsa:», «ADICIONAL:»
    if (!mode) {
      if (!out.n && !verb(l) && (!looksIng(l) || (hasH && !/^(\d|[½¼¾])/.test(l)))) {
        out.n = l.replace(/[.:!¡]+$/, '').slice(0, 80);
        continue;
      }
      if (hasH) continue; // antes de «Ingredientes:» suele ir una presentación, no la receta
      if (verb(l)) addSteps(l);
      else if (looksIng(l) || /^(\d|[½¼¾])/.test(l)) addIng(l);
      continue;
    }
    if (mode === 'i') {
      if (verb(l) && !looksIng(l)) {
        mode = 's';
        addSteps(l);
      } else addIng(l);
    } else addSteps(l);
  }
  // Sin partes reconocibles (todo seguido en frases): las que empiezan por un verbo = pasos; una lista tras «:» = ingredientes.
  if (!out.ing.length && !out.st.length) {
    out.n = '';
    all
      .split(/(?<=[.!?])\s+|\n/)
      .map(x => x.trim())
      .filter(Boolean)
      .forEach(f => {
        const c = f.match(/:\s*([^:]+,[^:]+)$/);
        if (verb(f)) out.st.push(cap(f));
        else if (c)
          c[1]
            .replace(/\.$/, '')
            .split(/,\s*|\s+y\s+/)
            .forEach(x => x.trim() && out.ing.push(x.trim()));
        else if (!out.n) out.n = f.replace(/[.:!]+$/, '').slice(0, 80);
      });
  }
  if (!out.n && L[0] && L[0].length <= 80 && !/^(INGREDIENTES|PASOS|CONSEJOS):$/.test(L[0])) out.n = L[0];
  // «Esta es la receta, chef»: eso no es un nombre.
  if (/^(est[aá] es la receta|esta es mi receta|la receta|receta|aqu[ií] (tienes|va|os dejo))\b/i.test(out.n)) out.n = '';
  // Nombre limpio: solo la primera frase y sin «Para 2 personas…» o «lista en 20 minutos».
  out.n = out.n
    .split(/[.!?]\s|\s[|–—-]\s/)[0]
    .replace(/[,;:]?\s*(para \d+|en \d+ min|listas? en|\d+ personas|\d+ raciones).*$/i, '')
    .replace(/[!¡]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70);
  if (out.n && out.n === out.n.toUpperCase()) out.n = out.n.toLowerCase(); // TÍTULOS EN MAYÚSCULAS → normales
  out.n = cap(out.n.replace(/^receta( de)?\s*[:\-]?\s*/i, '') || out.n);
  return out;
}
/* Lo que se dice en el vídeo (subtítulos) → pasos: una frase por paso, juntando las muy cortas. */
function ckSpeechSteps(t) {
  const out = [],
    F = String(t || '')
      .split(/(?<=[.!?])\s+/)
      .map(x => x.trim())
      .filter(Boolean);
  // Se empieza en la primera frase en la que se cocina («Empezamos dorando…», «Ponemos…»); lo de antes es presentación.
  const ini = F.findIndex(x => CK_START.test(x));
  (ini > 0 ? F.slice(ini) : F)
    // La despedida del final («y así de fácil…», «sígueme…») se corta.
    .map(x =>
      x
        .replace(
          /,?\s*(y as[ií] de f[aá]cil|as[ií] de f[aá]cil|encantad[oa] de|mi nombre es|s[ií]gueme|nos vemos|dale (a )?like|suscr[ií]bete|recuerda (no|seguir)|y listo para|te va a encantar|os va a encantar).*$/i,
          ''
        )
        .trim()
    )
    .filter(x => x.length > 12)
    .forEach(x => {
      if ((x.length < 40 || /^(y|e|pero|luego|después)\b/i.test(x)) && out.length) out[out.length - 1] += ' ' + x;
      else out.push(cap(x));
    });
  return out;
}
const CK_START =
  /\b(empezamos|comenzamos|primero|ponemos|añadimos|agregamos|echamos|doramos|cocemos|cocinamos|mezclamos|preparamos|tostamos|picamos|cortamos|calentamos|hervimos|batimos|incorporamos|sofreímos|horneamos|precalentamos|lavamos|pelamos|vamos a (poner|cocinar|preparar|empezar|agregar|añadir|cortar|picar|dorar))\b/i;
/* Nombre del plato dicho al principio del vídeo («…? Falso risotto carbonara, una pasta…» → «Falso risotto carbonara»). */
const ckSpeechName = t => {
  const c = String(t || '')
    .slice(0, 300)
    .split(/[.?!,¿¡]/)
    .map(x => x.trim())
    .filter(Boolean)
    .find(
      x =>
        x.split(' ').length >= 2 &&
        x.split(' ').length <= 6 &&
        !/\b(hoy|vamos|te|os|es|hacer|qu[eé]|c[oó]mo|aqu[ií]|mira|receta|voy|tengo|esto|este|esta|una|un)\b/i.test(x)
    );
  return c ? cap(c) : '';
};
/* Las del recetario que se han ocultado («No me interesa») no se proponen; se pueden volver a mostrar. */
const ckHid = i => (CK().ocultas || []).includes(i);
const ckAll = () => [...ckMine(), ...CK_REC.filter(r => !ckHid(r.id))];
const ckRec = i => ckMine().find(r => r.id === i) || CK_REC.find(r => r.id === i);
const ckWant = r => ({
  rap: r.t > 0 && r.t <= 30,
  lig: r.k.includes('lig'),
  cuc: r.k.includes('cuc'),
  dul: r.k.includes('dul'),
  pa: r.i.some(x => x[0] === 'pasta' || x[0] === 'arroz') && !r.k.includes('dul')
});

/* ---------- Cantidades ---------- */
const PLU = { diente: 'dientes', lata: 'latas', rebanada: 'rebanadas', loncha: 'lonchas', bollo: 'bollos' };
const fmtNum = (q, u) => {
  if (!(q > 0)) return '';
  if (['g', 'ml'].includes(u)) return String(q >= 100 ? Math.round(q / 10) * 10 : Math.round(q));
  const ent = Math.floor(q + 1e-6),
    fr = q - ent,
    F = [
      [0, ''],
      [0.25, '¼'],
      [0.5, '½'],
      [0.75, '¾'],
      [1, '']
    ],
    near = F.reduce((a, b) => (Math.abs(b[0] - fr) < Math.abs(a[0] - fr) ? b : a));
  const e = near[0] === 1 ? ent + 1 : ent;
  return (e ? String(e) : '') + (near[1] ? (e ? ' ' : '') + near[1] : '') || '¼';
};
/* Cantidad para p personas: los huevos y lo que va por unidades sueltas (latas, lonchas…), redondeado hacia arriba. */
const ckAmt = (x, p) => {
  const [i, q0, u = ''] = x;
  if (!(q0 > 0)) return '';
  let q = (q0 * p) / CK_SV;
  if (i === 'huevo' || ['lata', 'rebanada', 'loncha', 'bollo', 'diente'].includes(u)) q = Math.max(1, Math.ceil(q - 0.01));
  const n = fmtNum(q, u);
  return u ? `${n} ${q > 1 && PLU[u] ? PLU[u] : u === 'cda' ? 'cucharada' + (q > 1 ? 's' : '') : u}` : n;
};

/* ---------- Estado del asistente (no se guarda en la nube; los ingredientes elegidos se recuerdan en este dispositivo) ---------- */
const CK = () => {
  const c = (S.cocina = S.cocina && typeof S.cocina === 'object' && !Array.isArray(S.cocina) ? S.cocina : {});
  if (!Array.isArray(c.fav)) c.fav = [];
  if (!Array.isArray(c.mias)) c.mias = [];
  if (!Array.isArray(c.ocultas)) c.ocultas = [];
  // Restos de la primera versión de esta sección (planificador semanal), que se quitó: se borran si están vacíos.
  for (const k of ['rec', 'plan', 'tpl', 'lst', 'pref']) if (k in c) delete c[k];
  return c;
};
const ckSel = (() => {
  try {
    return new Set(JSON.parse(localStorage.getItem('ldb-ckhay') || '[]'));
  } catch (e) {
    return new Set();
  }
})();
const ckSelSave = () => {
  try {
    localStorage.setItem('ldb-ckhay', JSON.stringify([...ckSel]));
  } catch (e) {}
};
const ckW = { paso: -1, want: '', idx: 0 }; // -1 entrada de Menú · 0 personas · 1 qué apetece · 2 ingredientes · 3 recetas
const ckPers = () => Math.max(1, Math.min(8, +CK().pers || 2));
const ckFav = i => CK().fav.includes(i);

/* Recetas que encajan: lo que apetece y al menos un ingrediente de los elegidos (si se eligió alguno).
   Primero las que tienen todo; luego las que piden menos cosas que no hay; a igualdad, favoritas y más rápidas. */
function ckMatch(want = ckW.want, sel = ckSel) {
  return ckAll()
    .filter(r => !want || ckWant(r)[want])
    .map(r => {
      const has = r.i.filter(x => sel.has(x[0])).map(x => x[0]),
        miss = r.i.filter(x => !sel.has(x[0])).map(x => x[0]);
      return { r, has, miss };
    })
    .filter(o => !sel.size || o.has.length)
    .sort(
      (a, b) =>
        a.miss.length - b.miss.length || b.has.length - a.has.length || (ckFav(b.r.id) ? 1 : 0) - (ckFav(a.r.id) ? 1 : 0) || a.r.t - b.r.t
    );
}

/* ---------- Piezas ---------- */
const ckDots = () =>
  `<div class="ckdots2" aria-hidden="true">${[0, 1, 2, 3].map(i => `<i class="${i === ckW.paso ? 'on' : i < ckW.paso ? 'ok' : ''}"></i>`).join('')}</div>`;
const ckBack = () =>
  `<button class="ckback" data-a="ckpaso" data-i="${ckW.paso - 1}">${I('chevron-left', 'sm')} ${ckW.paso ? 'Atrás' : 'Menú'}</button>`;
const ckTop = () =>
  `<div class="cktop">${ckBack()}${ckDots()}<span class="cksp">${ckW.paso ? `<button class="ckback ckx" data-a="ckpaso" data-i="-1" aria-label="Salir al Menú">${I('x', 'sm')}</button>` : ''}</span></div>`;
/* Plato con su dibujo (sin fotos: el dibujo de la receta sobre un fondo de color). */
const CK_BG = ['#f97362', '#f0a83a', '#34c77b', '#38bdf8', '#a78bfa', '#ec84f7', '#2dd4bf', '#fb923c'];
const ckBg = r => CK_BG[[...r.id].reduce((a, c) => a + c.charCodeAt(0), 0) % CK_BG.length];
const ckDish = (r, cls = '') => {
  const ph = typeof ckImgOf === 'function' ? ckImgOf(r) : '';
  return `<span class="ckdish ${cls}${ph ? ' ph' : ''}" style="--c:${ckBg(r)}" aria-hidden="true">${ph ? `<img src="${esc(ph)}" alt="" loading="lazy">` : r.e}</span>`;
};
const ckMissTxt = o =>
  o.miss.length ? `Te falta: ${o.miss.map(i => ckIng(i)[1].toLowerCase()).join(', ')}` : ckSel.size ? '¡Tienes todo!' : '';

function ckPaso0() {
  const p = ckPers();
  return `<div class="ckqh"><div class="ckqe">👋</div><h3>¿Para cuántas personas cocinas?</h3></div>
  <div class="ckpers">${[1, 2, 3, 4, 5, 6]
    .map(
      n =>
        `<button class="${n === p ? 'on' : ''}" data-a="ckpers" data-i="${n}" aria-pressed="${n === p}"><b>${n}</b><span>${n === 1 ? 'persona' : 'personas'}</span></button>`
    )
    .join('')}</div>`;
}
/* ---------- Entrada de Menú: tus recetas, favoritas y el recetario; el asistente «¿Qué cocino hoy?» solo si se quiere ---------- */
const ckB = { q: '', f: '', all: false }; // buscador, filtro y «ver todas» del recetario (no se guardan)
const CK_FIL = [
  ['', 'Todas'],
  ['rap', 'Rápidas'],
  ['lig', 'Ligeras'],
  ['cuc', 'De cuchara'],
  ['pa', 'Pasta y arroz'],
  ['dul', 'Dulces']
];
const ckCard = r =>
  `<button class="ckcard" data-a="ckr" data-i="${r.id}">${ckDish(r, 'card')}${ckFav(r.id) ? `<span class="ckcfav">${I('heart', 'sm')}</span>` : ''}<span class="ckcn">${esc(r.n)}</span><span class="ckcm">${r.mine ? esc(ckHost(r.url) || 'Tu receta') : r.t + ' min'}</span></button>`;
/* Recetas que encajan con el buscador (nombre o ingredientes) y el filtro. */
function ckBrowse() {
  const k = nt(ckB.q).trim();
  // Sin buscar, el recetario no repite tus recetas (ya salen arriba); al buscar, salen todas.
  return ckAll().filter(
    r =>
      (k || !r.mine) &&
      (!ckB.f || ckWant(r)[ckB.f]) &&
      (!k || nt([r.n, ...(r.ingL || []), ...r.i.map(x => ckIng(x[0])[1])].join(' ')).includes(k))
  );
}
const ckListHTML = () => {
  const L = ckBrowse(),
    all = ckB.all || ckB.q.trim() || L.length <= 15;
  return L.length
    ? `<div class="ckgrid2">${(all ? L : L.slice(0, 12)).map(ckCard).join('')}</div>${all ? '' : `<button class="btn ghost ckmorel" data-a="ckall">Ver las ${L.length} recetas</button>`}`
    : empty(ckB.q ? `Ninguna receta con «${esc(ckB.q)}».` : 'No hay recetas con este filtro.');
};
function ckHome() {
  const mine = ckMine(),
    favs = CK()
      .fav.map(ckRec)
      .filter(r => r && !ckHid(r.id)),
    nh = CK().ocultas.length;
  return `<div class="cksrch2">${I('search', 'sm')}<input id="ckq" type="search" placeholder="Buscar receta o ingrediente" value="${esc(ckB.q)}" autocomplete="off" aria-label="Buscar receta"></div>
  <div id="ckhb"${ckB.q ? ' hidden' : ''}>
  <div class="ckacts2"><button class="ckbig" data-a="ckpaso" data-i="0"><span class="ckbe">✨</span><b>¿Qué cocino hoy?</b><span>Dime cuántos sois y qué tienes, y te propongo recetas</span></button><button class="ckbig alt" data-a="ckmn"><span class="ckbe">＋</span><b>Añadir receta</b><span>De TikTok, YouTube, una web o a mano</span></button></div>
  <h4 class="ckgh2">${I('book-open', 'sm')} Tus recetas${mine.length ? ` <span class="mu">· ${mine.length}</span>` : ''}</h4>
  ${mine.length ? `<div class="ckrow ckrowc">${mine.map(ckCard).join('')}</div>` : `<button class="ckempty" data-a="ckmn">${I('plus', 'sm')} Guarda aquí las recetas que veas en TikTok o en webs: el panel saca los ingredientes y los pasos.</button>`}
  ${favs.length ? `<h4 class="ckgh2 fv">${I('heart', 'sm')} Favoritas</h4><div class="ckrow ckrowc">${favs.map(ckCard).join('')}</div>` : ''}
  <h4 class="ckgh2">${I('chef-hat', 'sm')} Recetario</h4>
  <div class="ckchs ckfil2">${CK_FIL.map(([k, l]) => `<button class="ckch${ckB.f === k ? ' on' : ''}" data-a="ckfil" data-i="${k}" aria-pressed="${ckB.f === k}">${l}</button>`).join('')}</div></div>
  <div id="cklist">${ckListHTML()}</div>
  ${nh ? `<div class="ckhidl"><button class="link mu" data-a="ckhidv">${I('eye-off', 'sm')} Recetas que ocultaste (${nh})</button></div>` : ''}`;
}
/* El buscador filtra sin repintar toda la sección (así no se pierde el teclado). */
document.addEventListener('input', e => {
  if (e.target.id !== 'ckq') return;
  ckB.q = e.target.value;
  const l = $('#cklist'),
    h = $('#ckhb');
  if (l) l.innerHTML = ckListHTML();
  if (h) h.hidden = !!ckB.q.trim();
});
function ckPaso1() {
  return `<div class="ckqh"><div class="ckqe">🤔</div><h3>¿Qué te apetece?</h3></div>
  <div class="ckwant">${CK_WANT.map(
    ([k, l, e, d]) =>
      `<button class="${ckW.want === k ? 'on' : ''}" data-a="ckwant" data-i="${k}"><span class="ckwe">${e}</span><b>${l}</b><span class="mu">${d}</span></button>`
  ).join('')}</div>`;
}
function ckPaso2() {
  const n = ckMatch().length;
  return `<div class="ckqh"><div class="ckqe">🧺</div><h3>¿Qué tienes o te gusta?</h3><p class="mu">Toca los ingredientes. Aceite, sal y especias se dan por hechos.</p></div>
  ${CK_GR.map(
    ([g, gl]) =>
      `<h4 class="ckgh2">${gl}</h4><div class="ckings2">${CK_ING.filter(x => x[3] === g)
        .map(
          ([i, l, e]) =>
            `<button class="${ckSel.has(i) ? 'on' : ''}" data-a="ckhay" data-i="${i}" aria-pressed="${ckSel.has(i)}"><span class="cke2">${e}</span><span class="ckl2">${l}</span>${ckSel.has(i) ? `<i class="ckok">${I('check', 'sm')}</i>` : ''}</button>`
        )
        .join('')}</div>`
  ).join('')}
  <div class="ckgo">${ckSel.size ? `<button class="btn ghost" data-a="ckclr">${I('x', 'sm')} Quitar (${ckSel.size})</button>` : ''}<button class="btn" data-a="ckpaso" data-i="3" ${n ? '' : 'disabled'}>${n ? `Ver ${n} receta${n === 1 ? '' : 's'} ${I('arrow-right', 'sm')}` : 'Ninguna receta con eso'}</button></div>`;
}
function ckPaso3() {
  const L = ckMatch(),
    p = ckPers(),
    w = CK_WANT.find(x => x[0] === ckW.want);
  const res = `<div class="ckres"><button data-a="ckpaso" data-i="0">${I('users', 'sm')} ${p} ${p === 1 ? 'persona' : 'personas'}</button><button data-a="ckpaso" data-i="1">${w[2]} ${w[1]}</button><button data-a="ckpaso" data-i="2">${ckSel.size ? [...ckSel].map(i => ckIng(i)[2]).join('') : '🧺 Cualquier ingrediente'}</button></div>`;
  if (!L.length) return res + empty('No hay recetas con esa combinación. Prueba con otros ingredientes o con «Lo que sea».');
  const i = ckW.idx % L.length,
    o = L[i];
  const top = `<div class="ckhero2" style="--c:${ckBg(o.r)}"><div class="ckhl"><span class="ckpro">Te propongo</span>${ckDish(o.r, 'xl')}</div><div class="ckhr"><button class="ckfav ckfavh${ckFav(o.r.id) ? ' on' : ''}" data-a="ckfav" data-i="${o.r.id}" aria-pressed="${ckFav(o.r.id)}" aria-label="${ckFav(o.r.id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${I('heart')}</button><h3>${esc(o.r.n)}</h3>${o.r.mine ? '<span class="chip">Tu receta</span>' : ''}<div class="ckmeta">${o.r.t ? `${I('clock', 'sm')} ${o.r.t} min · ` : ''}${o.r.mine ? ckHost(o.r.url) : `${o.r.d === 'm' ? 'Media' : 'Fácil'} · ${p} ${p === 1 ? 'persona' : 'personas'}`}</div><div class="ckhave">${o.r.i
    .map(
      x =>
        `<span class="${ckSel.has(x[0]) ? 'y' : ''}" title="${esc(ckIng(x[0])[1])}${ckSel.has(x[0]) ? ': lo tienes' : ': te falta'}">${ckIng(x[0])[2]}</span>`
    )
    .join(
      ''
    )}</div>${ckMissTxt(o) ? `<div class="ckmiss${o.miss.length ? '' : ' ok'}">${ckMissTxt(o)}</div>` : ''}<div class="ckqa"><button class="btn" data-a="ckr" data-i="${o.r.id}">${I('book-open', 'sm')} Ver receta</button>${L.length > 1 ? `<button class="btn ghost" data-a="ckotra">${I('shuffle', 'sm')} Otra idea</button>` : ''}</div></div></div>`;
  const more = L.filter((_, j) => j !== i).slice(0, 12);
  return (
    res +
    top +
    (more.length
      ? `<h4 class="ckgh2">Más ideas</h4><div class="ckmore3">${more
          .map(
            x =>
              `<button class="ckpi" data-a="ckr" data-i="${x.r.id}">${ckDish(x.r, 'sm')}<span class="g"><b>${esc(x.r.n)}</b><span class="mu">${x.r.mine ? 'Tu receta' : x.r.t + ' min'}${ckSel.size ? ' · ' + (x.miss.length ? `faltan ${x.miss.length}` : 'tienes todo') : ''}</span></span>${ckFav(x.r.id) ? `<span class="ckfh">${I('heart', 'sm')}</span>` : ''}</button>`
          )
          .join('')}</div>`
      : '')
  );
}

function vComidas() {
  VIS.comidas = [];
  if (ckW.paso < 0) return `<div class="hdr dinh"><div><h2>Menú</h2></div></div><div class="ckwiz">${ckHome()}</div>`;
  const body = [ckPaso0, ckPaso1, ckPaso2, ckPaso3][ckW.paso] || ckPaso0;
  return `<div class="hdr dinh"><div><h2>¿Qué cocino hoy?</h2></div></div><div class="ckwiz">${ckTop()}<div class="ckstep2">${body()}</div></div>`;
}
