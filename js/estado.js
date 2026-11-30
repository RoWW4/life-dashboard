'use strict';
/* Estado del panel (objeto S), semillas y migraciones de datos. */
/* ---------- estado ---------- */
const def = () => ({
  name: '',
  tasks: [],
  shop: [],
  tx: [],
  fixed: [],
  fxIgn: [],
  docs: [],
  order: {},
  fxDone: [],
  fxFrom: '',
  budget: 0,
  theme: 'dark',
  cur: 'EUR',
  seeded: [],
  rules: [],
  fixes: [],
  region: '',
  localHol: [],
  periods: [],
  bankSeen: [],
  bankLast: '',
  gacct: '',
  sav: null,
  goals: [],
  wish: [],
  topeH: {},
  hidP: {}, // paneles ocultos de cada sección: {sección: [claves]}
  planTope: 0, // «Para gastar» del Plan del mes (sin fijos); aparte del Tope mensual (budget)
  shopN: {},
  shopBC: {},
  stores: [],
  stCol: {},
  bar: null,
  _ts: 0
});
function normalize(o) {
  const s = { ...def(), ...(o || {}) };
  for (const k of [
    'tasks',
    'shop',
    'tx',
    'fixed',
    'fxIgn',
    'docs',
    'fxDone',
    'seeded',
    'rules',
    'fixes',
    'localHol',
    'periods',
    'bankSeen',
    'goals',
    'wish',
    'stores'
  ])
    if (!Array.isArray(s[k])) s[k] = [];
  if (!s.order || typeof s.order !== 'object') s.order = {};
  if (!s.hidP || typeof s.hidP !== 'object' || Array.isArray(s.hidP)) s.hidP = {};
  if (!s.topeH || typeof s.topeH !== 'object' || Array.isArray(s.topeH)) s.topeH = {}; // tope de gasto de cada mes: 'AAAA-MM' → €
  if (!s.shopN || typeof s.shopN !== 'object' || Array.isArray(s.shopN)) s.shopN = {};
  if (!s.stCol || typeof s.stCol !== 'object' || Array.isArray(s.stCol)) s.stCol = {}; // color elegido de cada tienda
  if (!s.shopBC || typeof s.shopBC !== 'object' || Array.isArray(s.shopBC)) s.shopBC = {}; // códigos de barras aprendidos: código → nombre
  return s;
}
let S = normalize(
  (() => {
    try {
      return JSON.parse(localStorage.getItem(K));
    } catch (e) {
      return null;
    }
  })()
);
/* Al recargar (p. ej. tirando hacia abajo en el móvil) se vuelve a la misma sección; al abrir la app de cero, Mi día. */
const VIEW0 = (() => {
  try {
    return sessionStorage.getItem('ldb-view');
  } catch (e) {
    return null;
  }
})();
let view = VIEW0 || 'dia',
  flt = 'pend',
  grp = 'fecha',
  tfa = '',
  selD = '',
  cm = new Date(),
  finOff = 0,
  VIS = {},
  exp = {};

/* Migraciones y limpieza. Devuelve true si cambió algo.
   El repositorio es público: aquí no van datos personales (ni semillas con nombres, importes o documentos); sus datos viven en Supabase. */
function seed() {
  let c = 0;
  const once = (k, fn) => {
    if (!S.seeded.includes(k)) {
      S.seeded.push(k);
      fn();
      c++;
    }
  };
  once('clean-desc-v1', () =>
    S.tx.forEach(x => {
      if (x.bank || x.xls) x.desc = cleanDesc(x.desc);
    })
  );
  // Compras con Google Pay (y similares) que habían caído en Suscripciones: se limpia el concepto y se reclasifican.
  once('gpay-v1', () =>
    S.tx.forEach(x => {
      if (!PAYP.test(x.desc || '')) return;
      x.desc = cleanDesc(x.desc);
      if (x.cat === 'Suscripciones') x.cat = classify(x.desc, x.t);
    })
  );
  // Categorías renombradas: Vivienda → Hogar, Alimentación → Supermercado y Transporte → Coche (movimientos, partes de un gasto dividido,
  // reglas y facturas). Siempre, no solo una vez: así se corrige también lo que guarde otro dispositivo con la versión anterior.
  const REN = { Vivienda: 'Hogar', Alimentación: 'Supermercado', Transporte: 'Coche' },
    ren = o => {
      if (Array.isArray(o)) o.forEach(ren);
      else if (o && typeof o === 'object')
        for (const k in o)
          if (k === 'cat' && REN[o[k]]) {
            o[k] = REN[o[k]];
            c++;
          } else if (o[k] && typeof o[k] === 'object') ren(o[k]);
    };
  ren([S.tx, S.rules, S.fixed]);
  // «Más usadas» de la compra: se empieza con lo que ya hay en la lista.
  // Tiendas de la compra (se pueden añadir y quitar en Compra).
  once('stores-v1', () => {
    if (!S.stores.length) S.stores = ['Mercadona', 'Lidl', 'Aldi'];
  });
  once('shopN-v1', () =>
    S.shop.forEach(x => {
      const k = shopKey(x.name),
        o = S.shopN[k] || { c: 0 };
      S.shopN[k] = { n: x.name, c: o.c + 1, t: TD(), ...(x.price ? { p: x.price } : {}) };
    })
  );
  // La carpeta de documentos «Identidad» pasa a llamarse «Personal» (como en Drive y en el bot).
  once('doc-personal-v1', () =>
    S.docs.forEach(d => {
      if (d.cat === 'Identidad') d.cat = 'Personal';
    })
  );
  // Prioridad de las tareas: solo Normal o Alta (Baja y Media pasan a Normal; Urgente, a Alta).
  once('pr-2-v1', () =>
    S.tasks.forEach(t => {
      t.pr = t.pr === 'Alta' || t.pr === 'Urgente' ? 'Alta' : 'Normal';
    })
  );
  // Migraciones de versiones anteriores
  if (Array.isArray(S.events) && S.events.length)
    S.events.forEach(e =>
      S.tasks.push({ id: id(), title: e.title, due: e.date, tm: e.start || '', pr: 'Normal', area: 'Personal', rep: '', done: false })
    );
  S.tasks.forEach(t => {
    if (t.rep === undefined) {
      t.rep = t.area === 'Cumpleaños' ? 'Anual' : '';
      c++;
    }
    if (t.tm === undefined) t.tm = '';
    // Cumpleaños con la fecha de nacimiento como fecha: pasa al próximo cumpleaños y ese año, a «Año de nacimiento».
    if (
      t.area === 'Cumpleaños' &&
      !t.done &&
      /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') &&
      +t.due.slice(0, 4) < new Date().getFullYear() - 1
    ) {
      if (!t.by) t.by = +t.due.slice(0, 4);
      t.due = bdNext(+t.due.slice(5, 7), +t.due.slice(8));
      c++;
    }
  });
  // Fijos y facturas pasan a ser una sola lista (S.fixed, sección Facturas). La app deja de apuntar gastos sola:
  // cada pago se da por hecho cuando llega su movimiento del banco (o se marca a mano).
  once('unify-v1', () => {
    (S.bills || [])
      .filter(b => !b.paid)
      .forEach(b => {
        const f = {
          id: 'fx-' + b.id,
          name: b.name,
          t: 'g',
          amt: b.amount || 0,
          cat: b.cat || classify(b.name),
          day: +b.due.slice(8),
          from: mon(b.due)
        };
        if (b.freq === 'Única') {
          f.once = b.due;
          delete f.day;
        } else if (b.freq === 'Anual') f.month = +b.due.slice(5, 7);
        else if (FQ[b.freq] > 1) f.every = FQ[b.freq];
        S.fixed.push(f);
        S.tx.forEach(x => {
          if (x.billId === b.id) {
            x.fid = f.id;
            delete x.billId;
          }
        });
      });
    S.fixed.forEach(f => {
      const x = S.tx.find(y => y.fid === f.id && fromBank(y));
      if (x && !f.k) f.k = nt(concept(x)).trim();
    });
    S.tx.filter(x => fromBank(x) && x.date >= addD(TD(), -90)).forEach(fxMatch);
  });
  // Cargos del banco cuya palabra clave venía detrás de « · » y no se enlazaron con su pago de Facturas.
  // «¿Cuánto ganarías?» pasó a ser un panel aparte de Inversiones: empieza oculto (se enciende en «Mostrar u ocultar paneles»).
  once('ganar-oculto-v1', () => (S.hidP.inv = [...new Set([...(S.hidP.inv || []), 'ganar'])]));
  once('fx-desc-v1', () => S.tx.filter(x => fromBank(x) && !x.fid && x.date >= addD(TD(), -60)).forEach(fxMatch));
  // «events» (agenda antigua) y «bills» (facturas antiguas) ya pasaron a Tareas y Facturas: se quitan de los datos.
  for (const k of ['events', 'bills'])
    if (k in S) {
      delete S[k];
      c++;
    }
  // Tareas completadas hace más de 6 meses: se borran (cada repetitiva dejaba una copia cada vez y la lista no paraba de crecer).
  // Como mucho un tercio de las tareas de una vez: la nube rechaza un guardado que pierda más de la mitad (ldb_state_guard).
  const viejas = S.tasks.filter(t => t.done && (t.doneAt || t.due) && dayDiff(t.doneAt || t.due) < -183),
    quita = new Set(viejas.slice(0, Math.floor(S.tasks.length / 3)).map(t => t.id));
  if (quita.size) {
    S.tasks = S.tasks.filter(t => !quita.has(t.id));
    c++;
  }
  c += fxLearn();
  if (S.theme === 'auto') S.theme = 'dark';
  return c > 0;
}
