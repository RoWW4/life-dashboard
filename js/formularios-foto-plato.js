'use strict';
/* «Foto del plato» (Menú → Calorías → Añadir): el servicio «foto-plato» de Supabase mira la foto y propone los alimentos con
   sus gramos aproximados; aquí se corrigen y se añaden como cualquier otro alimento. La foto no se guarda.
   Si se describe el plato, la IA lo tiene en cuenta, las cantidades escritas mandan («200 g de arroz») y, si se nombra un
   supermercado, se proponen sus productos de Open Food Facts. */

/* Alimento de la tabla del panel que es justo ese («tomates cherry» → Tomate), sin forzar parecidos. */
const NU_FOTO_SOBRA =
  / (cherry|cocid[oa]s?|cocinad[oa]s?|asad[oa]s?|hervid[oa]s?|salteados?|salteadas?|a la (plancha|parrilla)|al (horno|vapor)|roj[oa]s?|verdes?|amarill[oa]s?)(?= )/g;
const NU_FOTO_ALIAS = [
  [/^aceite( de oliva)?$/, 'aceite'],
  [/^arroz( blanco)?$/, 'arroz'],
  [/^(pasta|macarron|espagueti|spaghetti|tallarin)$/, 'pasta'],
  [/^patata$/, 'patata'],
  [/^patata frita$/, 'fritas'],
  [/^tortilla (de patata|espanola)$/, 'tortilla'],
  [/^pan( blanco)?$/, 'pan'],
  [/^(pechuga de )?pollo$/, 'pollo'],
  [/^(gamba|langostino)$/, 'gambas'],
  [/^(lechuga|ensalada)$/, 'lechuga'],
  [/^lenteja$/, 'lentejas'],
  [/^garbanzo$/, 'garbanzos'],
  [/^(alubia|judia blanca)$/, 'alubias'],
  [/^paella( de (marisco|pollo|verdura|carne))?$/, 'paella']
];
const nuFotoK = n =>
  nt(String(n).replace(/\(.*?\)/g, ''))
    .replace(NU_FOTO_SOBRA, '')
    .trim()
    .split(/\s+/)
    .map(nuRaiz)
    .join(' ');
function nuFotoTab(n) {
  const k = nuFotoK(n),
    al = NU_FOTO_ALIAS.find(([r]) => r.test(k)),
    f = al ? NU_FOOD.find(x => x[0] === al[1]) : NU_FOOD.find(x => nuFotoK(x[1]) === k);
  return f ? nuFromTab(f) : null;
}
/* Lo que ha visto la IA → alimento del panel: el de la tabla si es ese; si no, con los valores por 100 g que da ella. */
function nuFotoX(a, meal) {
  const f = nuFotoTab(a.n) || { id: '', n: cap(a.n), e: nuEmo(a.n), b: a.b || [0, 0, 0, 0] };
  return nuMkX(f, meal, a.g, { u: 'g', un: '', uw: 0 });
}
/* Cantidades escritas en la descripción: «200 g de arroz», «una cucharada de aceite», «dos huevos fritos» → [{n, g, f}]
   (f = alimento de la tabla, si lo es). Las raciones pesan lo que dice la tabla. */
const NU_FOTO_NUM = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, media: 0.5, medio: 0.5 };
const nuFotoLisa = t =>
  String(t || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
function nuFotoCant(desc) {
  const out = [],
    R =
      /(?<![\w,.])(\d+(?:[.,]\d+)?|una?|uno|dos|tres|cuatro|cinco|seis|medi[ao])\s*([a-z][a-z ]*?)(?=\s+(?:y|con|mas|sin|del?\s+(?:el\s+)?(?:mercadona|lidl|aldi|carrefour))\s|\s*[,.;+()\n]|\s*$)/g;
  for (const [, num, resto] of nuFotoLisa(desc).matchAll(R)) {
    const n = NU_FOTO_NUM[num] || pnum(num) || 0,
      m = /^(\S+)\s+de\s+(.+)$/.exec(resto),
      tab = t => nuFotoTab(t) || nuFotoTab(t.split(' ')[0]);
    if (!n) continue;
    if (m && /^(g|gr|grs|gramos?|ml)$/.test(m[1])) out.push({ n: m[2], g: Math.round(n), f: tab(m[2]) });
    else {
      const un = m ? nuFotoK(m[1]) : '',
        f = tab(m ? m[2] : resto);
      if (!f) continue;
      const P = nuPortions(f).find(([u]) => nuFotoK(u).split(' ')[0] === (un || nuFotoK(f.n).split(' ')[0]));
      if (P) out.push({ n: m ? m[2] : resto, g: Math.round(n * P[1]), f });
    }
  }
  return out;
}
/* El apunte de la lista que es ese alimento (por su primera palabra), o -1. */
const nuFotoDe = (it, n) => it.findIndex(x => nuHit(x.n, [nuPal(nt(n))[0]]));
const nuFotoPon = (x, g) => ({ ...x, u: 'g', un: '', uw: 0, q: g, ...nuCalc(x.b, g, 'g', 0) });
/* Supermercado nombrado en la descripción: {st, q (qué producto es), todo (si toda la descripción es ese producto)}. */
function nuFotoSuper(desc) {
  const T = [...new Set([...S.stores, ...NU_SUPER])].map(s => [s, nt(s)]);
  T.push(['Mercadona', ' hacendado '], ['Lidl', ' milbona ']);
  const trozos = String(desc || '')
    .split(/[,;.+\n]/)
    .filter(t => t.trim());
  for (const t of trozos) {
    const k = nt(t).replace(/ (menu|plato|pescado|sopa|crema|postre) del dia /, ' $1 '),
      h = T.find(([, s]) => s.trim() && k.includes(s));
    if (!h) continue;
    const q = k
      .replace(h[1], ' ')
      .replace(/ \d+ ?(g|gr|gramos|ml) /, ' ')
      .replace(/^ (el|la|los|las|un|una|y|con) /, ' ')
      .replace(/( (es|son|del|de|la|marca|supermercado))+ $/, ' ')
      .trim();
    if (q) return { st: h[0], q, todo: trozos.length === 1 };
  }
  return null;
}
/* Sus productos: si con todas las palabras no sale ninguno, se prueba quitando una cada vez (menos la primera, que dice qué es). */
// El nombre tiene que empezar por lo mismo («tortilla de patatas» no es «Patata para tortilla»).
async function nuFotoProds({ st, q }) {
  const W = nuPal(q).slice(0, 5),
    prueba = async L =>
      (await nuOffSearch([...L, st].join(' '))).filter(p => nuTienda(p.st) === st && nuHit(nuPal(nt(p.n))[0] || '', [W[0]]));
  const L = await prueba(W);
  // Están todas las palabras: delante, el de nombre más sencillo (con «ya» se pone elegido).
  const largo = p => nuPal(p.n).length;
  if (L.length || W.length < 2) return { L: L.sort((a, b) => largo(a) - largo(b)).slice(0, 5), ya: L.length > 0 };
  // Uno de cada búsqueda por turnos: «salteado de verduras y pollo» → los de verduras y los de pollo.
  const R = await Promise.all(W.slice(1).map((_, i) => prueba(W.filter((_, j) => j !== i + 1)))),
    out = new Map();
  for (let i = 0; i < 5; i++) R.forEach(l => l[i] && !out.has(nt(l[i].n)) && out.set(nt(l[i].n), l[i]));
  return { L: [...out.values()].slice(0, 5), ya: false };
}
async function nuFotoPide(img, desc) {
  if (!sb || !user) throw new Error('Inicia sesión en el panel para analizar fotos');
  if (navigator.onLine === false) throw new Error('Sin conexión: la foto no se puede analizar ahora');
  const { data, error } = await sb.functions.invoke('foto-plato', { body: { img, desc } });
  if (error) {
    let m = '';
    try {
      m = (await error.context.json()).error;
    } catch (e) {}
    throw new Error(m || 'No se pudo analizar la foto');
  }
  return data || {};
}

/* Primera ventana: hacer la foto o elegirla. */
function nuFoto(meal, desc = '') {
  const o = modal(`<div class="nuaddh"><h3>Foto del plato</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <p class="mu cksm">Te digo qué lleva y cuánto, aproximadamente. Sale mejor desde arriba y con el plato entero. La foto se envía para analizarla y no se guarda.</p>
    <div class="nufob"><label class="btn">${I('camera', 'sm')} Hacer foto<input type="file" accept="image/*" capture="environment"></label><label class="btn ghost">${I('image', 'sm')} Elegir una<input type="file" accept="image/*"></label></div>`);
  o.addEventListener('change', e => {
    const f = e.target.files && e.target.files[0];
    if (f) ckShrink(f, img => o.isConnected && nuFotoDesc(img, meal, desc));
  });
}
/* Segunda: decir qué es (opcional). */
function nuFotoDesc(img, meal, desc) {
  const o = modal(`<div class="nuaddh"><h3>Foto del plato</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <img class="nufoi md" src="${img}" alt="Tu plato"><div class="fs nufod">
    <label>¿Qué es? (Opcional) <input id="nufd" class="in" maxlength="300" value="${esc(desc)}" placeholder="Salteado de pollo del Mercadona" autocomplete="off"></label>
    <p class="mu cksm">Ayuda a acertar. Puedes decir cantidades («200 g de arroz», «una cucharada de aceite») y el supermercado.</p></div>
    <div class="acts"><button class="btn ghost" data-x="otra">Otra foto</button><span class="sp"></span><button class="btn" id="ok">${I('sparkles', 'sm')} Analizar</button></div>`);
  const t = () => o.querySelector('#nufd').value.trim();
  o.querySelector('[data-x="otra"]').onclick = () => nuFoto(meal, t());
  o.querySelector('#ok').onclick = () => nuFotoMira(img, meal, t());
}
/* Analizando… (si se cierra mientras tanto, no pasa nada). */
async function nuFotoMira(img, meal, desc = '') {
  const o = modal(`<div class="nuaddh"><h3>Foto del plato</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <img class="nufoi" src="${img}" alt="Tu plato"><p class="nufow" role="status">${I('sparkles', 'sm')} Mirando qué lleva…</p>`);
  const mal = m => {
    o.querySelector('.nufow').textContent = m;
    o.querySelector('.dlg').insertAdjacentHTML(
      'beforeend',
      `<div class="acts"><button class="btn ghost" data-x="otra">Otra foto</button><span class="sp"></span><button class="btn" data-x="re">Reintentar</button></div>`
    );
    o.querySelector('[data-x="otra"]').onclick = () => nuFoto(meal, desc);
    o.querySelector('[data-x="re"]').onclick = () => nuFotoMira(img, meal, desc);
  };
  try {
    // Los productos del súper se buscan a la vez; si tardan, salen después.
    const sup = nuFotoSuper(desc),
      via = sup && nuFotoProds(sup).catch(() => ({ L: [], ya: false })),
      r = await nuFotoPide(img, desc);
    if (!o.isConnected) return;
    const it = (Array.isArray(r.alimentos) ? r.alimentos : []).map(a => nuFotoX(a, meal));
    for (const c of nuFotoCant(desc)) {
      const i = nuFotoDe(it, c.n);
      if (i >= 0) it[i] = nuFotoPon(it[i], c.g);
      else if (c.f) it.push(nuMkX(c.f, meal, c.g, { u: 'g', un: '', uw: 0 }));
    }
    if (!it.length) return mal('No veo comida en esta foto.');
    const d = { img, desc, m: meal, it, sup: sup && { ...sup, L: null } };
    // Se espera un poco a los productos para poner ya el que coincide; si tardan, salen después solo para elegir.
    const pr = via && (await Promise.race([via, new Promise(ok => setTimeout(ok, 5000))]));
    if (!o.isConnected) return;
    if (pr) {
      d.sup.L = pr.L;
      if (pr.ya) nuFotoProd(d, 0);
    }
    nuFotoVer(d);
    if (!via || pr) return;
    d.sup.L = (await via).L;
    d.pinta();
  } catch (e) {
    if (o.isConnected) mal(e.message || 'No se pudo analizar la foto');
  }
}
/* Elegir (o quitar) un producto del súper: ocupa el sitio del plato entero o del alimento que es. */
function nuFotoProd(d, i) {
  const p = d.sup.L[i],
    f = { id: '', n: p.n, e: nuEmo(p.n), b: p.b },
    mk = g => ({ ...nuMkX(f, d.m, g, { u: 'g', un: '', uw: 0 }), _p: p }),
    ya = d.it.findIndex(x => x._p);
  if (ya >= 0 && d.it[ya]._p === p) {
    d.it = d.sup.antes;
    return;
  }
  if (ya >= 0) return void (d.it[ya] = mk(nuFotoG(d.it[ya])));
  d.sup.antes = [...d.it];
  if (d.sup.todo) d.it = [mk(d.it.reduce((a, x) => a + nuFotoG(x), 0) || p.uw || 100)];
  else {
    const j = nuFotoDe(d.it, d.sup.q);
    j >= 0 ? (d.it[j] = mk(nuFotoG(d.it[j]))) : d.it.push(mk(p.uw || 100));
  }
}
/* Resultado para corregir: d = {img, desc, m (comida), it (apuntes en gramos; _p = producto del súper), sup (súper
   nombrado y sus productos)}. */
function nuFotoVer(d) {
  const o = modal(`<div class="nuaddh"><h3>Foto del plato</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <img class="nufoi sm" src="${d.img}" alt="Tu plato">
    <button class="link nufoe" data-x="desc">${I('pencil', 'sm')} <span>${d.desc ? esc(cap(d.desc)) : 'Decir qué es para afinar'}</span></button>
    ${nuMealChips(d.m)}
    <p class="mu cksm">Los gramos son aproximados: corrige lo que no cuadre. Toca un alimento para cambiarlo por otro. El aceite no se ve: añádelo si llevaba.</p>
    <div class="nufos"></div>
    <div class="nugel">${d.it
      .map(
        (x, i) =>
          `<div class="nuger"><span class="e">${x.e || '🍽️'}</span><button class="g nufon" data-c="${i}" aria-label="Cambiar ${esc(x.n)} por otro"><b>${esc(x.n)}</b><span class="nufom"></span></button><span class="nufog"><input class="in" type="number" inputmode="numeric" min="0" value="${nuFotoG(x)}" data-g="${i}" aria-label="Gramos de ${esc(x.n)}"> g</span><button class="ib" data-del="${i}" aria-label="Quitar ${esc(x.n)}">${I('x', 'sm')}</button></div>`
      )
      .join('')}<button class="nugadd" data-x="add">${I('plus', 'sm')} Añadir alimento</button></div>
    <div class="nugtot"></div>
    <div class="acts"><button class="btn ghost" data-x="otra">Otra foto</button><span class="sp"></span><button class="btn" id="ok">Añadir</button></div>`);
  // Productos del súper nombrado, para elegir uno de un toque (otro toque lo quita).
  d.pinta = () => {
    const box = o.querySelector('.nufos'),
      s = d.sup,
      hay = d.it.some(x => x._p);
    if (!s || !o.isConnected) return;
    box.innerHTML = !s.L
      ? `<p class="mu cksm">Buscando en ${esc(s.st)}…</p>`
      : s.L.length
        ? `<h4 class="ckgh2">${I('shopping-cart', 'sm')} ${hay ? `Producto de ${esc(s.st)}` : '¿Es uno de estos?'}</h4>${s.L.map((p, i) => {
            const on = d.it.some(x => x._p === p);
            if (hay && !on) return ''; // elegido uno, los demás se esconden (tocarlo los vuelve a sacar)
            return nuRow(
              { id: String(i), n: p.n, e: nuEmo(p.n), st: p.st },
              `${p.b[0]} kcal / 100 g${on && s.L.length > 1 ? ' · Tócalo para ver otros' : ''}`
            )
              .replace('data-f=', `aria-pressed="${on}" data-pr=`)
              .replace(I('plus', 'sm'), I(on ? 'check' : 'plus', 'sm'));
          }).join('')}<h4 class="ckgh2">${I('utensils', 'sm')} Tu plato</h4>`
        : `<p class="mu cksm">No encuentro ese producto de ${esc(s.st)}: uso lo que se ve en la foto.</p>`;
  };
  d.pinta();
  const upd = () => {
    o.querySelectorAll('.nufom').forEach((s, i) => (s.innerHTML = nuMacs(d.it[i], `<b>${d.it[i].kcal} kcal</b>`)));
    const T = nuSum(d.it);
    o.querySelector('.nugtot').innerHTML = `<b>${T.kcal.toLocaleString('es-ES')} kcal</b>${nuMacs(T)}`;
    o.querySelector('#ok').disabled = !d.it.some(x => x.q > 0);
  };
  // Elegir un alimento abre otra ventana; si se cierra sin elegir, se vuelve aquí con lo que había.
  const elige = (tit, cb) => {
    let hecho = false;
    nuAdd(d.m, y => ((hecho = true), cb(y), nuFotoVer(d)), tit);
    const ob = new MutationObserver(() => {
      if (hecho) return ob.disconnect();
      if (document.querySelector('.ov')) return;
      ob.disconnect();
      nuFotoVer(d);
    });
    ob.observe(document.body, { childList: true });
  };
  upd();
  o.addEventListener('input', e => {
    const i = e.target.dataset.g;
    if (i === undefined) return;
    const x = d.it[i],
      g = Math.max(0, pnum(e.target.value) || 0);
    d.it[i] = nuFotoPon(x, g);
    upd();
  });
  o.addEventListener('click', e => {
    if (nuMealPick(o, e, v => (d.m = v))) return;
    const del = e.target.closest('[data-del]');
    if (del) {
      d.it.splice(+del.dataset.del, 1);
      return nuFotoVer(d);
    }
    const pr = e.target.closest('[data-pr]');
    if (pr) {
      nuFotoProd(d, +pr.dataset.pr);
      return nuFotoVer(d);
    }
    const c = e.target.closest('[data-c]');
    if (c) {
      // Se cambia por otro con los gramos que ya había.
      const i = +c.dataset.c,
        g = nuFotoG(d.it[i]);
      return elige('Cambiar por…', y => (d.it[i] = nuFotoPon(y, g)));
    }
    const x = (e.target.closest('[data-x]') || {}).dataset?.x;
    if (x === 'otra') nuFoto(d.m, d.desc);
    if (x === 'desc') nuFotoDesc(d.img, d.m, d.desc);
    if (x === 'add') elige('Añadir al plato', y => d.it.push(y));
  });
  o.querySelector('#ok').onclick = () =>
    nuPutMany(d.it.filter(x => nuFotoG(x) > 0).map(({ _p, ...x }) => ({ ...x, m: d.m, ...(_p ? { fid: nuOffSave(_p).id } : {}) })));
}
/* Gramos de un apunte, aunque esté en raciones. */
const nuFotoG = x => Math.round(x.u === 'ud' ? x.q * x.uw : x.q);
