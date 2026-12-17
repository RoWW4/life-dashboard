'use strict';
/* Sección «Menú»: ¿qué cocino hoy? Por pasos: para cuántas personas, qué apetece y qué ingredientes hay o gustan;
   con eso propone recetas de entre las que se han guardado (de TikTok, YouTube, webs o escritas a mano).
   Datos en S.cocina: {pers (personas de la última vez), fav: [ids de recetas favoritas], recetas propias y fotos}. Las fotos
   van dentro de los datos del panel y son la mayor parte de lo que ocupan (y de cada copia automática).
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
/* El recetario de serie (82 recetas) se quitó a petición: Menú tiene solo las recetas que se añaden (ver LEEME, «Piezas quitadas»). */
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
  jamon: ['jamon', 'bacon', 'beicon', 'panceta', 'guanciale', 'tocino', 'tocineta'],
  atun: ['atun'],
  leche: ['leche', 'nata', 'crema de leche'],
  queso: [
    'mozzarella',
    'mozarella',
    'mozzarela',
    'burrata',
    'parmesano',
    'grana padano',
    'pecorino',
    'cheddar',
    'gouda',
    'emmental',
    'ricotta',
    'mascarpone',
    'feta',
    'brie',
    'camembert',
    'gorgonzola',
    'provolone',
    'rulo de cabra',
    'havarti',
    'edam'
  ],
  pasta: [
    'espaguetis',
    'espagueti',
    'macarrones',
    'tallarines',
    'fideos',
    'spaghetti',
    'penne',
    'lasana',
    'fettuccini',
    'fettuccine',
    'fetuccini',
    'tagliatelle',
    'linguine',
    'rigatoni',
    'fusilli',
    'farfalle',
    'orzo',
    'noquis',
    'gnocchi',
    'ravioli',
    'tortellini',
    'canelones',
    'pappardelle',
    'conchiglie',
    'pasta'
  ],
  garbanzos: ['garbanzo'],
  lentejas: ['lenteja'],
  tortilla: ['tortillas', 'wrap', 'wraps'],
  coco: ['leche de coco', 'coco'],
  yogur: ['yogur', 'yogurt', 'kefir', 'skyr'],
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
      // Ingredientes para las propuestas: los marcados y, además, los que se reconozcan en su lista (por si se editó).
      i: [...new Set([...(Array.isArray(x.i) ? x.i : []), ...ckFindIng([x.n, ...(Array.isArray(x.ing) ? x.ing : [])].join('\n'))])].map(
        i => [i, 0]
      ),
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
const ckAll = () => ckMine();
const ckRec = i => ckMine().find(r => r.id === i);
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
  // Restos del recetario de serie (quitado): recetas ocultas, fotos y favoritas suyas.
  if ('ocultas' in c) delete c.ocultas;
  if ('fotos' in c) delete c.fotos;
  if (c.fav.some(i => !String(i).startsWith('m-'))) c.fav = c.fav.filter(i => String(i).startsWith('m-'));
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
    r => (!ckB.f || ckWant(r)[ckB.f]) && (!k || nt([r.n, ...(r.ingL || []), ...r.i.map(x => ckIng(x[0])[1])].join(' ')).includes(k))
  );
}
const ckListHTML = () => {
  const L = ckBrowse(),
    all = ckB.all || ckB.q.trim() || L.length <= 30;
  return L.length
    ? `<div class="ckgrid2">${(all ? L : L.slice(0, 12)).map(ckCard).join('')}</div>${all ? '' : `<button class="btn ghost ckmorel" data-a="ckall">Ver las ${L.length}</button>`}`
    : empty(ckB.q ? `Ninguna receta con «${esc(ckB.q)}».` : 'Ninguna de tus recetas es de este tipo.');
};
function ckHome() {
  const mine = ckMine(),
    favs = CK().fav.map(ckRec).filter(Boolean);
  return `<div class="cksrch2">${I('search', 'sm')}<input id="ckq" type="search" placeholder="Buscar receta o ingrediente" value="${esc(ckB.q)}" autocomplete="off" aria-label="Buscar receta"></div>
  <div id="ckhb"${ckB.q ? ' hidden' : ''}>
  <div class="ckacts2"><button class="ckbig" data-a="ckpaso" data-i="0"><span class="ckbe">✨</span><b>¿Qué cocino hoy?</b><span>Dime cuántos sois y qué tienes, y te propongo recetas</span></button><button class="ckbig alt" data-a="ckmn"><span class="ckbe">＋</span><b>Añadir receta</b><span>De TikTok, YouTube, una web o a mano</span></button></div>
  ${favs.length && mine.length > 4 ? `<h4 class="ckgh2 fv">${I('heart', 'sm')} Favoritas</h4><div class="ckrow ckrowc">${favs.map(ckCard).join('')}</div>` : ''}
  <h4 class="ckgh2">${I('book-open', 'sm')} Tus recetas${mine.length ? ` <span class="mu">· ${mine.length}</span>` : ''}</h4>
  ${mine.length > 4 ? `<div class="ckchs ckfil2">${CK_FIL.map(([k, l]) => `<button class="ckch${ckB.f === k ? ' on' : ''}" data-a="ckfil" data-i="${k}" aria-pressed="${ckB.f === k}">${l}</button>`).join('')}</div>` : ''}</div>
  ${mine.length ? `<div id="cklist">${ckListHTML()}</div>` : `<button class="ckempty" data-a="ckmn">${I('plus', 'sm')} Aún no tienes recetas. Guarda aquí las que veas en TikTok, YouTube o webs (el panel saca los ingredientes y los pasos) o escríbelas a mano.</button>`}`;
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
  <div class="ckwant">${CK_WANT.map(([k, l, e, d]) =>
    // Cuántas de tus recetas encajan con cada opción (las que no tienen ninguna salen apagadas).
    (n =>
      `<button class="${ckW.want === k ? 'on' : ''}${n ? '' : ' off'}" data-a="ckwant" data-i="${k}" ${n ? '' : 'disabled'}><span class="ckwe">${e}</span><b>${l}</b><span class="mu">${n ? `${n} receta${n === 1 ? '' : 's'}` : 'Ninguna de tus recetas'}</span></button>`)(
      ckMine().filter(r => !k || ckWant(r)[k]).length
    )
  ).join('')}</div>`;
}
function ckPaso2() {
  const n = ckMatch().length;
  // Primero los ingredientes que salen en tus recetas; el resto, plegado (elegirlos no daría resultados).
  const usados = new Set(ckMine().flatMap(r => r.i.map(x => x[0]))),
    tile = ([i, l, e]) =>
      `<button class="${ckSel.has(i) ? 'on' : ''}" data-a="ckhay" data-i="${i}" aria-pressed="${ckSel.has(i)}"><span class="cke2">${e}</span><span class="ckl2">${l}</span>${ckSel.has(i) ? `<i class="ckok">${I('check', 'sm')}</i>` : ''}</button>`,
    otros = CK_ING.filter(x => !usados.has(x[0]));
  return `<div class="ckqh"><div class="ckqe">🧺</div><h3>¿Qué tienes o te gusta?</h3><p class="mu">Toca los ingredientes. Aceite, sal y especias se dan por hechos.</p></div>
  ${
    usados.size
      ? `<h4 class="ckgh2">En tus recetas</h4><div class="ckings2">${CK_ING.filter(x => usados.has(x[0]))
          .map(tile)
          .join('')}</div>`
      : ''
  }
  ${otros.length ? `<details class="ckotros"${usados.size && !otros.some(x => ckSel.has(x[0])) ? '' : ' open'}><summary>Otros ingredientes <span class="mu">(no salen en tus recetas)</span></summary>${CK_GR.map(([g, gl]) => (L => (L.length ? `<h4 class="ckgh2">${gl}</h4><div class="ckings2">${L.map(tile).join('')}</div>` : ''))(otros.filter(x => x[3] === g))).join('')}</details>` : ''}
  <div class="ckgo">${ckSel.size ? `<button class="btn ghost" data-a="ckclr">${I('x', 'sm')} Quitar (${ckSel.size})</button>` : ''}<button class="btn" data-a="ckpaso" data-i="3" ${n ? '' : 'disabled'}>${n ? `Ver ${n} receta${n === 1 ? '' : 's'} ${I('arrow-right', 'sm')}` : 'Ninguna receta con eso'}</button></div>`;
}
function ckPaso3() {
  const L = ckMatch(),
    p = ckPers(),
    w = CK_WANT.find(x => x[0] === ckW.want);
  const res = `<div class="ckres"><button data-a="ckpaso" data-i="0">${I('users', 'sm')} ${p} ${p === 1 ? 'persona' : 'personas'}</button><button data-a="ckpaso" data-i="1">${w[2]} ${w[1]}</button><button data-a="ckpaso" data-i="2">${ckSel.size ? [...ckSel].map(i => ckIng(i)[2]).join('') : '🧺 Cualquier ingrediente'}</button></div>`;
  if (!ckMine().length)
    return empty(
      `Aún no tienes recetas guardadas: te propondré entre las que añadas.<br><button class="btn sm" data-a="ckmn" style="margin-top:10px">${I('plus', 'sm')} Añadir receta</button>`
    );
  if (!L.length) return res + empty('Ninguna de tus recetas encaja con esa combinación. Prueba con otros ingredientes o con «Lo que sea».');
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

/* Pestañas de Menú: las calorías del día (vistas/calorias.js), las recetas o la lista de la compra (vistas/compra.js).
   Se recuerda la última en este dispositivo. */
let ckTab = (() => {
  try {
    return (t => (t === 'rec' || t === 'compra' ? t : 'kcal'))(localStorage.getItem('ldb-cktab'));
  } catch (e) {
    return 'kcal';
  }
})();
const ckTabs = () =>
  `<div class="seg dtabs cktabs" role="tablist" aria-label="Menú">${[
    ['kcal', 'Calorías'],
    ['rec', 'Recetas'],
    ['compra', 'Compra', S.shop.filter(x => !x.done).length]
  ]
    .map(
      ([k, l, n]) =>
        `<button role="tab" class="${ckTab === k ? 'on' : ''}" aria-selected="${ckTab === k}" data-a="cktab" data-i="${k}">${l}${n ? ` <span class="cnt">${n}</span>` : ''}</button>`
    )
    .join('')}</div>`;
function vComidas() {
  VIS.comidas = [];
  if (ckW.paso < 0)
    return `<div class="hdr dinh"><div><h2>Menú</h2></div></div>${ckTabs()}${ckTab === 'compra' ? (h => ((VIS.comidas = VIS.compra || []), h))(vCompra()) : ckTab === 'kcal' ? `<div class="nuwrap">${vCalorias()}</div>` : `<div class="ckwiz">${ckHome()}</div>`}`;
  const body = [ckPaso0, ckPaso1, ckPaso2, ckPaso3][ckW.paso] || ckPaso0;
  return `<div class="hdr dinh"><div><h2>¿Qué cocino hoy?</h2></div></div><div class="ckwiz">${ckTop()}<div class="ckstep2">${body()}</div></div>`;
}
