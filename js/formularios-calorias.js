'use strict';
/* Ventanas de la pestaña «Calorías» (vistas/calorias.js): añadir lo comido (buscar, recientes, tus alimentos,
   escanear o «rápido»), elegir la cantidad, editar un apunte, crear un alimento y calcular el objetivo. */

/* Alimentos que se han apuntado en los últimos 60 días en la comida m (o en todas, sin m), el último de cada nombre,
   los más usados primero. Así en Desayuno no salen los de la Cena. */
function nuRecent(m) {
  const c = new Map(),
    dia = NU().dia;
  Object.keys(dia)
    .filter(d => d >= addD(TD(), -60))
    .sort()
    .forEach(d =>
      dia[d].forEach(x => {
        if (!x.b || (m && x.m !== m)) return;
        const k = nt(x.n),
          o = c.get(k);
        c.set(k, { x, n: (o ? o.n : 0) + 1 });
      })
    );
  return [...c.values()]
    .sort((a, b) => b.n - a.n)
    .map(({ x }) => ({ un: x.un, uw: x.uw, ...(nuFood(x.fid) || {}), id: 'r-' + x.id, n: x.n, e: x.e, b: x.b, last: x }));
}
/* Súper de un producto con su nombre normal («carrefour-fr» → «Carrefour», «HACENDADO» → «Mercadona»), para que salga
   con el color que esa tienda tiene en Compra (stVar). De varias, una de las tuyas si la hay. '' = no se sabe. */
const NU_SUPER =
  'Mercadona,Lidl,Aldi,Carrefour,Dia,Eroski,Alcampo,Consum,Hipercor,El Corte Inglés,Ahorramas,Bonpreu,BonÀrea,Condis,Caprabo,Coviran,Spar,Gadis,Froiz,Costco'.split(
    ','
  );
function nuTienda(t, soloConocida) {
  const L = String(t || '')
      .split(',')
      .map(x =>
        nt(x)
          .replace(/ hacendado /, ' mercadona ')
          .replace(/ milbona /, ' lidl ')
      )
      .filter(x => x.trim()),
    va = n => L.some(x => x.startsWith(nt(n)));
  return (
    S.stores.find(va) ||
    NU_SUPER.find(va) ||
    (soloConocida
      ? ''
      : nuMarca(String(t || ''))
          .split(',')[0]
          .trim())
  );
}
/* Fila de un alimento. Si se sabe el súper, va teñida de su color y sin repetirlo en el nombre («Yogur · Mercadona»). */
const nuRow = (f, sub) => {
  const st = nuTienda(f.st),
    [, n, br] = (st && /^(.+) · ([^·]+)$/.exec(f.n)) || [];
  return `<button class="nuit${st ? ' nust' : ''}"${st ? ` style="${stVar(st)}"` : ''} data-f="${esc(f.id)}"><span class="e">${f.e || '🍽️'}</span><span class="g"><b>${esc(n && nuTienda(br, true) === st ? n : f.n)}</b><span class="mu">${st ? `<span class="nustn">${esc(st)}</span> · ` : ''}${sub}</span></span><span class="nuplus">${I('plus', 'sm')}</span></button>`;
};
const nuSub = f =>
  f.last
    ? `${nuQty(f.last)} · ${f.last.kcal} kcal`
    : `${Math.round(f.b[0])} kcal / 100 g${f.un && f.uw ? ` · 1 ${f.un} ≈ ${Math.round((f.b[0] * f.uw) / 100)} kcal` : ''}`;

/* Cantidad de partida de un alimento: la de la última vez, o 1 ración, o 100 g. P = raciones, pi = índice (-1 = gramos). */
function nuDefQ(f, pre) {
  const P = nuPortions(f);
  if (pre && pre.u === 'ud' && pre.un && !P.some(x => x[0] === pre.un)) P.push([pre.un, pre.uw]);
  const pi =
    !P.length || (pre && pre.u === 'g')
      ? -1
      : pre
        ? Math.max(
            0,
            P.findIndex(x => x[0] === pre.un)
          )
        : 0;
  return { P, pi, qv: pre && (pre.u === 'g' || pre.u === 'ud') ? pre.q : pi < 0 ? 100 : 1 };
}
/* Apunte nuevo (o editado, ed) de n raciones c = {u, un, uw} de un alimento. */
function nuMkX(f, meal, n, c, ed) {
  const fid = (ed && ed.fid) || (f.last && f.last.fid) || (/^[tm]-/.test(f.id) ? f.id : ''),
    x = { id: ed ? ed.id : id(), m: meal, n: f.n, e: f.e || '🍽️', q: n, ...c, b: f.b, ...nuCalc(f.b, n, c.u, c.uw) };
  if (fid) x.fid = fid;
  return x;
}
/* Apunte con la cantidad de partida (para añadir varios a la vez). */
function nuDefX(f, meal) {
  const { P, pi, qv } = nuDefQ(f, f.last);
  return nuMkX(f, meal, qv, pi < 0 ? { u: 'g', un: '', uw: 0 } : { u: 'ud', un: P[pi][0], uw: P[pi][1] });
}

/* Buscar por palabras: valen en cualquier orden, sin acentos, en plural o a medio escribir («griego yogur», «huevos»). */
const NU_NEXO = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'y', 'en', 'al']);
const nuPal = q => {
  const W = nt(q)
      .trim()
      .split(' ')
      .filter(Boolean)
      .map(w => w.replace(/^yogh?urt/, 'yogur')),
    X = W.filter(w => !NU_NEXO.has(w));
  return X.length ? X : W;
};
const nuRaiz = w => (w.length > 4 && /[lnrdz]es$/.test(w) ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
const nuHit = (n, W) => (x => W.every(w => x.includes(nuRaiz(w))))(nt(n));

/* Ventana «Añadir»: m = comida. Con «Varios» se marcan varios alimentos y se añaden juntos con su cantidad de partida.
   pick = función: se elige un alimento para un grupo o una foto (sin comidas, grupos ni atajos) y se le pasa el apunte en vez
   de guardarlo; tit = título de la ventana. */
function nuAdd(m = nuMealNow(), pick, tit = 'Añadir al grupo') {
  let meal = m,
    q = '',
    multi = false;
  const sel = new Map(); // nombre → alimento marcado (en «Varios»)
  const o =
    modal(`<div class="nuaddh"><h3>${pick ? tit : 'Añadir'}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    ${pick ? '' : `<div class="ckchs numsel">${NU_MEAL.map(([k, l, e]) => `<button class="ckch${k === meal ? ' on' : ''}" data-m="${k}">${e} ${l}</button>`).join('')}</div>`}
    <div class="cksrch2">${I('search', 'sm')}<input id="nuq" type="search" placeholder="Buscar alimento" autocomplete="off" aria-label="Buscar alimento"></div>
    ${pick ? '' : `<div class="nuqa"><button class="btn ghost sm" data-x="foto">${I('camera', 'sm')} Foto del plato</button>${SCAN_OK ? `<button class="btn ghost sm" data-x="scan">${I('scan-barcode', 'sm')} Escanear</button>` : ''}<button class="btn ghost sm" data-x="rap">${I('flame', 'sm')} Rápido</button><button class="btn ghost sm" data-x="new">${I('plus', 'sm')} Crear alimento</button><button class="btn ghost sm nuvar" data-x="multi" aria-pressed="false">${I('list-checks', 'sm')} Varios</button><button class="btn ghost sm" data-x="grp">${I('layers', 'sm')} Grupos</button></div>`}
    <div class="nulist"></div>
    <div class="numul" hidden><span class="g"><b></b><span class="mu"></span></span><button class="btn" data-x="addmul">Añadir</button></div>`);
  o.querySelector('.dlg').classList.add('nudlg');
  const list = o.querySelector('.nulist'),
    bar = o.querySelector('.numul'),
    byId = new Map();
  // En «Varios»: cada fila marcada lleva su visto y abajo sale cuántos van y sus kcal.
  const mark = () => {
    list.querySelectorAll('[data-f]').forEach(b => {
      const f = byId.get(b.dataset.f),
        on = multi && !!f && sel.has(nt(f.n));
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', multi ? String(on) : 'false');
      const ic = b.querySelector('.nuplus');
      if (ic) ic.innerHTML = I(on ? 'check' : 'plus', 'sm');
    });
    list.classList.toggle('numode', multi);
    bar.hidden = !multi;
    const X = [...sel.values()].map(f => nuDefX(f, meal)),
      k = X.reduce((a, x) => a + (x.kcal || 0), 0);
    bar.querySelector('b').textContent = X.length
      ? `${X.length} elegido${X.length === 1 ? '' : 's'} · ${k.toLocaleString('es-ES')} kcal`
      : 'Toca los alimentos que quieras';
    bar.querySelector('.mu').textContent = X.length ? 'Con su cantidad habitual · Luego puedes cambiarla' : 'Se añaden todos juntos';
    bar.querySelector('button').disabled = !X.length;
  };
  const paint = () => {
    const k = nt(q).trim(),
      rec = nuRecent(meal),
      gr = pick ? [] : nuGrupos(meal),
      mis = NU().mis,
      tab = NU_FOOD.map(nuFromTab);
    byId.clear();
    // Al buscar, también lo apuntado en otras comidas (detrás de lo de esta).
    const recAll = k ? nuRecent() : [];
    [...recAll, ...rec, ...mis, ...tab].forEach(f => byId.set(f.id, f));
    if (k) {
      const W = nuPal(k),
        hit = f => nuHit(f.n, W),
        // Primero lo que ya se ha comido y, dentro de cada grupo, lo que empieza por lo escrito.
        pos = f => (f.last ? 0 : 2) + (nt(f.n).startsWith(' ' + nuRaiz(W[0])) ? 0 : 1);
      const seen = new Set(),
        L = [...rec, ...recAll, ...mis, ...tab]
          .filter(f => hit(f) && !seen.has(nt(f.n)) && seen.add(nt(f.n)))
          .sort((a, b) => pos(a) - pos(b))
          .slice(0, 40);
      list.innerHTML =
        gr
          .filter(g => nuHit(g.n, W))
          .map(nuGrRow)
          .join('') +
        (L.length ? L.map(f => nuRow(f, nuSub(f))).join('') : '') +
        `<h4 class="ckgh2">${I('shopping-cart', 'sm')} En supermercados</h4><div class="nuoff">${k.length < 3 ? '<p class="mu cksm">Escribe un poco más para buscar productos de supermercado.</p>' : ''}</div>`;
      if (k.length >= 3) {
        // Mientras llega la respuesta, lo ya encontrado en otras búsquedas que encaje.
        const ya = nuOffYa(k);
        o.querySelector('.nuoff').innerHTML = offRows(ya) + (nuOffCache.has(k) ? '' : OFF_ESP);
        offGo();
      }
      mark();
      return;
    }
    list.innerHTML =
      (gr.length ? `<h4 class="ckgh2">${I('layers', 'sm')} Tus grupos</h4>${gr.map(nuGrRow).join('')}` : '') +
      (rec.length
        ? `<h4 class="ckgh2">${I('clock', 'sm')} Recientes en ${NU_MEAL.find(x => x[0] === meal)[1]}</h4>${rec
            .slice(0, 8)
            .map(f => nuRow(f, nuSub(f)))
            .join('')}`
        : '') +
      (mis.length ? `<h4 class="ckgh2">${I('star', 'sm')} Tus alimentos</h4>${mis.map(f => nuRow(f, nuSub(f))).join('')}` : '') +
      `<h4 class="ckgh2">${I('apple', 'sm')} Alimentos comunes</h4>${tab.map(f => nuRow(f, nuSub(f))).join('')}`;
    mark();
  };
  // Productos de supermercado: se buscan cuando se deja de escribir un momento (o al pulsar Intro).
  const OFF_ESP = '<p class="mu cksm nuoffw">Buscando productos…</p>';
  const offRows = L =>
    L.map((p, i) => {
      const k = 'o-' + (p.bc || i);
      byId.set(k, { ...p, id: k, off: true });
      return nuRow(
        { id: k, n: p.n, e: nuEmo(p.n), st: p.st },
        `${p.b[0]} kcal / 100 g${p.uw ? ` · ${esc(p.un || 'ración')} ${fmtN(p.uw)} g` : ''}`
      );
    }).join('');
  let offT = 0;
  const offGo = (now = false) => {
    clearTimeout(offT);
    const k = nt(q).trim(),
      // Lo que se pinta es siempre la caja que está a la vista (se rehace al cambiar de comida).
      pinta = h => {
        if (!o.isConnected || nt(q).trim() !== k) return;
        const box = o.querySelector('.nuoff');
        if (box) ((box.innerHTML = h()), mark());
      };
    const ir = async () => {
      if (!o.isConnected) return;
      try {
        const L = await nuOffSearch(k);
        pinta(() =>
          L.length
            ? offRows(L)
            : `<p class="mu cksm">No he encontrado «${esc(q.trim())}» en supermercados. Prueba con otras palabras, escanéalo o <button class="link" data-x="new">créalo</button>.</p>`
        );
      } catch (e) {
        pinta(
          () =>
            offRows(nuOffYa(k)) +
            `<p class="mu cksm">${navigator.onLine === false ? 'Sin conexión: no puedo buscar en supermercados.' : 'La base de productos no contesta ahora mismo.'} <button class="link" data-x="reoff">Reintentar</button></p>`
        );
      }
    };
    now || nuOffCache.has(k) ? ir() : (offT = setTimeout(ir, 450));
  };
  paint();
  o.querySelector('#nuq').addEventListener('keydown', e => {
    if (e.key === 'Enter' && nt(q).trim().length >= 3) (e.preventDefault(), offGo(true));
  });
  o.querySelector('#nuq').addEventListener('input', e => {
    const antes = nt(q);
    q = e.target.value;
    if (nt(q) !== antes) paint(); // un espacio o un acento no cambian la búsqueda
  });
  o.addEventListener('click', e => {
    const mb = e.target.closest('[data-m]');
    if (mb) {
      meal = mb.dataset.m;
      o.querySelectorAll('[data-m]').forEach(b => b.classList.toggle('on', b === mb));
      return paint(); // los recientes cambian con la comida
    }
    const ge = e.target.closest('[data-ge]');
    if (ge) return nuGrupoForm(meal, ge.dataset.ge, () => nuAdd(meal));
    const gb = e.target.closest('[data-g]');
    if (gb) return nuPutGrupo(gb.dataset.g);
    const fb = e.target.closest('[data-f]');
    if (fb) {
      const f = byId.get(fb.dataset.f);
      if (f && multi) {
        const k = nt(f.n);
        sel.has(k) ? sel.delete(k) : sel.set(k, f);
        return mark();
      }
      return f && f.off ? nuQtyForm(nuOffSave(f), meal, null, pick) : nuQtyForm(f, meal, null, pick);
    }
    const x = (e.target.closest('[data-x]') || {}).dataset?.x;
    if (x === 'multi') {
      multi = !multi;
      if (!multi) sel.clear();
      const vb = o.querySelector('.nuvar');
      vb.classList.toggle('on', multi);
      vb.setAttribute('aria-pressed', String(multi));
      return mark();
    }
    if (x === 'addmul' && sel.size) return nuPutMany([...sel.values()].map(f => nuDefX(f.off ? nuOffSave(f) : f, meal)));
    if (x === 'reoff') {
      o.querySelector('.nuoff').innerHTML = OFF_ESP;
      return offGo(true);
    }
    if (x === 'grp') return nuGrLista(() => nuAdd(meal));
    if (x === 'rap') nuQuick(meal);
    if (x === 'new') nuFoodForm(meal, q);
    if (x === 'foto') nuFoto(meal);
    if (x === 'scan') nuScan(meal);
  });
}

/* Azúcares, fibra y sal de la cantidad elegida (solo productos que los traen, como los de supermercado). */
const nuXn = (xn, _, n, c) => {
  if (!Array.isArray(xn) || !xn.some(v => v !== null)) return '';
  const g = c.u === 'g' ? n : n * c.uw;
  return `<div class="nuxn">${[
    ['Azúcares', xn[0]],
    ['Fibra', xn[1]],
    ['Sal', xn[2]]
  ]
    .filter(([, v]) => v !== null)
    .map(([l, v]) => `<span>${l} <b>${fmtN((v * g) / 100)} g</b></span>`)
    .join('')}</div>`;
};
/* Comidas para elegir (o mover un alimento a otra) dentro de una ventana. */
const nuMealChips = meal =>
  `<div class="ckchs numsel numv">${NU_MEAL.map(([k, l, e]) => `<button class="ckch${k === meal ? ' on' : ''}" data-m="${k}" aria-pressed="${k === meal}">${e} ${l}</button>`).join('')}</div>`;
const nuMealPick = (o, e, set) => {
  const mb = e.target.closest('[data-m]');
  if (!mb) return false;
  set(mb.dataset.m);
  o.querySelectorAll('[data-m]').forEach(b => (b.classList.toggle('on', b === mb), b.setAttribute('aria-pressed', b === mb)));
  return true;
};
/* Cantidad: se elige la ración (1 huevo, capa fina, plato pequeño…) o gramos, y cuántas. ed = apunte que se edita.
   pick = función: el apunte es para un grupo (se le pasa en vez de guardarlo en el día). */
function nuQtyForm(f, meal, ed, pick) {
  if (!f) return;
  // Alimento tuyo (creado o de supermercado): su ración se puede ajustar.
  const mf = [f.id, f.last && f.last.fid, ed && ed.fid].map(i => (/^m-/.test(i || '') ? nuFood(i) : null)).find(Boolean);
  // Ración elegida (índice en P, o -1 = gramos) y cantidad: las de la última vez, o 1 ración.
  let { P, pi, qv } = nuDefQ(f, ed || f.last);
  const k1 = g => Math.round((f.b[0] * g) / 100);
  const o =
    modal(`<div class="nuqh"><span class="nuqe">${f.e || '🍽️'}</span><div><h3>${esc(f.n)}</h3>${ed || pick ? '' : `<span class="mu">${NU_MEAL.find(x => x[0] === meal)[1]}</span>`}</div></div>
    ${ed && !pick ? `<h4 class="ckgh2 nuqt">En qué comida</h4>${nuMealChips(meal)}` : ''}
    <h4 class="ckgh2 nuqt">¿Cuánto?</h4>
    <div class="nupo">${P.map(([un, g, ap], i) => `<button data-p="${i}" class="${i === pi ? 'on' : ''}"><b>${esc(cap(un))}</b><span>${ap ? '≈ ' : ''}${fmtN(g)} g · ${k1(g)} kcal</span></button>`).join('')}<button data-p="-1" class="${pi < 0 ? 'on' : ''}"><b>En gramos</b><span>${k1(100)} kcal / 100 g</span></button></div>
    <div class="nuapx"></div>${mf ? `<button class="link nuajr" data-x="ajr">${I('pencil', 'sm')} Ajustar ración (lo que pone el paquete)</button>` : ''}
    <div class="nuqrow"><button class="ib" data-s="-1" aria-label="Menos">${I('minus')}</button><div class="nuqin"><input id="nuqv" class="in" type="number" inputmode="decimal" min="0" step="any" value="${qv}" aria-label="Cantidad"><span class="nuqu"></span></div><button class="ib" data-s="1" aria-label="Más">${I('plus')}</button></div>
    <div class="nuqres"></div>
    <div class="acts">${ed && !pick ? `<button class="btn ghost" data-x="del" style="color:var(--er)">${I('trash-2', 'sm')} Quitar</button>` : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${ed ? 'Guardar' : 'Añadir'}</button></div>`);
  const inp = o.querySelector('#nuqv'),
    res = o.querySelector('.nuqres'),
    lab = o.querySelector('.nuqu'),
    apx = o.querySelector('.nuapx');
  const val = () => Math.max(0, pnum(inp.value) || 0);
  const cur = () => (pi < 0 ? { u: 'g', un: '', uw: 0 } : { u: 'ud', un: P[pi][0], uw: P[pi][1] });
  const upd = () => {
    const n = val(),
      c = cur(),
      r = nuCalc(f.b, n, c.u, c.uw);
    lab.textContent = c.u === 'g' ? 'gramos' : `${nuPl(c.un, n)} · ${fmtN(Math.round(n * c.uw))} g`;
    // Ración con un peso medio (no del producto): aviso para comprobarlo en el paquete y corregirlo en el momento.
    const ap = pi >= 0 && P[pi][2];
    apx.innerHTML = ap
      ? `${I('info', 'sm')}<span>1 ${esc(P[pi][0])} ≈ ${fmtN(P[pi][1])} g es un peso medio: compruébalo en el paquete.</span>${mf ? `<button class="link" data-x="ajr">Corregir</button>` : ''}`
      : '';
    apx.classList.toggle('on', !!ap);
    res.innerHTML = `<div class="nuqk"><b>${r.kcal}</b> kcal</div><div class="nuqm"><span style="--c:${NU_COL.c}"><b>${fmtN(r.c)} g</b>Carbohidratos</span><span style="--c:${NU_COL.p}"><b>${fmtN(r.p)} g</b>Proteínas</span><span style="--c:${NU_COL.g}"><b>${fmtN(r.g)} g</b>Grasas</span></div>${nuXn(f.xn, nuCalc([0, 0, 0, 0], n, c.u, c.uw), n, c)}`;
  };
  upd();
  inp.addEventListener('input', upd);
  o.addEventListener('click', e => {
    if (nuMealPick(o, e, v => (meal = v))) return;
    const pb = e.target.closest('[data-p]');
    if (pb && +pb.dataset.p !== pi) {
      // Al pasar a gramos se mantiene la misma cantidad de comida; al elegir otra ración, 1.
      const g = pi < 0 ? val() : val() * P[pi][1];
      pi = +pb.dataset.p;
      inp.value = pi < 0 ? Math.round(g) || 100 : 1;
      o.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b === pb));
      return upd();
    }
    const sb = e.target.closest('[data-s]');
    if (sb) {
      const v = val(),
        st = pi < 0 ? (v < 50 || (v === 50 && sb.dataset.s < 0) ? 5 : 10) : v < 1 || (v === 1 && sb.dataset.s < 0) ? 0.25 : 0.5;
      inp.value = Math.max(0, Math.round((v + st * sb.dataset.s) * 100) / 100);
      return upd();
    }
    if (e.target.closest('[data-x="del"]')) {
      o.remove();
      nuDel(ed.id);
    }
    if (e.target.closest('[data-x="ajr"]'))
      nuRacForm(mf, pi >= 0 && P[pi][2] ? P[pi] : null, () =>
        nuQtyForm({ ...f, ...mf, id: f.id, last: null }, meal, ed && { ...ed, un: mf.un, uw: mf.uw, u: 'ud', q: 1 }, pick)
      );
  });
  o.querySelector('#ok').onclick = () => {
    const n = val();
    if (!n) return toast('Pon una cantidad');
    const x = nuMkX(f, meal, n, cur(), ed);
    document.querySelectorAll('.ov').forEach(v => v.remove());
    pick ? pick(x) : nuPut(x, !ed);
  };
  setTimeout(() => (inp.focus(), inp.select()), 50);
}
/* Ajustar la ración de un alimento tuyo: cómo se llama (rebanada, galleta…) y cuánto pesa, según el paquete. */
function nuRacForm(f, guess, back) {
  // guess: la ración aproximada que se estaba usando ([nombre, gramos]): su nombre sale ya puesto y el peso, para cambiarlo.
  const g0 = f.uw || (guess && guess[1]) || '';
  const o =
    modal(`<h3>Ración de ${esc(f.n)}</h3><p class="mu cksm">Mira en el paquete cuánto pesa una unidad o ración (por ejemplo: «1 rebanada = 45 g»).</p><div class="fs">
    <div class="nu2"><label>Se llama <input id="rn" class="in" value="${esc(f.un && f.un !== 'ración' ? f.un : (guess && guess[0]) || f.un || '')}" placeholder="rebanada, galleta…"></label><label>Pesa (g) <input id="rw" class="in" type="number" inputmode="decimal" min="1" value="${g0}" placeholder="g"></label></div>
    <div class="nuqk nurk"></div></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`);
  const w = () => pnum(o.querySelector('#rw').value) || 0,
    k = o.querySelector('.nurk'),
    upd = () =>
      (k.innerHTML = w()
        ? `1 ${esc(o.querySelector('#rn').value.trim() || 'ración')} = <b>${Math.round((f.b[0] * w()) / 100)}</b> kcal`
        : '');
  upd();
  o.addEventListener('input', upd);
  o.querySelector('#ok').onclick = () => {
    if (!w()) return toast('Pon cuánto pesa');
    f.un = o.querySelector('#rn').value.trim().toLowerCase() || 'ración';
    f.uw = w();
    if (/pan/.test(nt(f.n)) && f.e === '🧁') f.e = '🍞';
    save();
    toast(`Guardado: 1 ${f.un} = ${fmtN(f.uw)} g`);
    back();
  };
  setTimeout(() => o.querySelector(g0 ? '#rw' : '#rn').focus(), 50);
}
/* Guarda un apunte en el día que se está viendo (o lo cambia). */
function nuPut(x, nuevo) {
  const s = NU(),
    L = (s.dia[nuDay] = s.dia[nuDay] || []),
    i = L.findIndex(y => y.id === x.id);
  const antes = i >= 0 ? L[i].m : '';
  i >= 0 ? (L[i] = x) : L.push(x);
  ch();
  if (nuevo) toast(`${x.e} ${x.n} · ${x.kcal} kcal`);
  else if (antes && antes !== x.m) toast(`${x.e} ${x.n} · Pasado a ${NU_MEAL.find(m => m[0] === x.m)[1]}`);
}
/* Varios apuntes nuevos de una vez (con «Deshacer» para quitarlos todos). */
/* ---------- Grupos ---------- */
/* Grupos de alimentos guardados con su nombre («Desayuno de tostadas»): S.nutri.grupos = [{id, n, m, it}], con it = los
   apuntes sin id ni comida. Cada grupo sale solo en su comida y se añade entero con un toque. */
const nuGrupos = m =>
  (Array.isArray(NU().grupos) ? NU().grupos : []).filter(g => g && g.id && Array.isArray(g.it) && g.it.length && (!m || g.m === m));
/* Dibujos de un grupo: los de sus alimentos, primero los que más calorías tienen (hasta 3, sin repetir). */
const nuGrE = g =>
  [...new Set([...g.it].sort((a, b) => (b.kcal || 0) - (a.kcal || 0)).map(x => x.e || '🍽️'))]
    .slice(0, 3)
    .map(e => `<i>${e}</i>`)
    .join('');
/* Bajo el nombre de un grupo: sus kcal y los gramos de hidratos, proteínas y grasas con su puntito de color. */
const nuGrSub = g => (T => nuMacs(T, `<b>${T.kcal.toLocaleString('es-ES')} kcal</b>`))(nuSum(g.it));
/* Grupos guardados cuyos alimentos están todos apuntados en una comida, primero los que más llevan (cada apunte va solo
   en uno, y un grupo apuntado dos veces sale dos veces): {G: [{g, en (sus apuntes)}], resto (lo que no es de ninguno)}. */
function nuGrsIn(m, L) {
  const G = [];
  let resto = [...L];
  for (const g of nuGrupos(m).sort((a, b) => b.it.length - a.it.length))
    for (;;) {
      const libre = [...resto],
        en = [];
      if (
        !g.it.every(x => {
          const i = libre.findIndex(y => nt(y.n) === nt(x.n));
          return i >= 0 && en.push(libre.splice(i, 1)[0]);
        })
      )
        break;
      G.push({ g, en });
      resto = libre;
    }
  return { G, resto };
}
const nuGrRow = g =>
  `<div class="nugr"><button class="nuit" data-g="${esc(g.id)}"><span class="e nuge n${Math.min(3, new Set(g.it.map(x => x.e)).size)}">${nuGrE(g)}</span><span class="g"><b>${esc(g.n)}</b>${nuGrSub(g)}</span><span class="nuplus">${I('plus', 'sm')}</span></button><button class="ib" data-ge="${esc(g.id)}" aria-label="Editar ${esc(g.n)}">${I('pencil', 'sm')}</button></div>`;
/* Añade todos los alimentos de un grupo al día que se está viendo (en su comida). */
function nuPutGrupo(gid) {
  const g = nuGrupos().find(x => x.id === gid);
  if (g) nuPutMany(g.it.map(x => ({ ...x, id: id(), m: g.m })));
}
/* Guardar como grupo lo apuntado en una comida que aún no es de ninguno (m = comida) o editar un grupo (gid). back = qué abrir al terminar. */
function nuGrupoForm(m, gid, back) {
  const g = gid && nuGrupos().find(x => x.id === gid),
    L = g
      ? g.it
      : nuGrsIn(
          m,
          nuDayL(nuDay).filter(x => x.m === m)
        ).resto;
  if (!g && !L.length) return;
  nuGrEd({ n: g ? g.n : '', m: g ? g.m : m, it: L.map(({ m: _m, ...x }) => ({ ...x, id: id() })) }, g ? g.id : '', back);
}
/* Ventana «Mis grupos»: todos los grupos por comida; tocar uno (o el lápiz) lo edita, y abajo se crea uno nuevo. */
function nuGrLista(back) {
  const G = nuGrupos(),
    vuelve = () => nuGrLista(back);
  const o = modal(`<div class="nuaddh"><h3>Mis grupos</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    ${
      G.length
        ? NU_MEAL.map(([k, l, e]) =>
            (L => (L.length ? `<h4 class="ckgh2">${e} ${l}</h4>${L.map(nuGrLRow).join('')}` : ''))(G.filter(g => g.m === k))
          ).join('')
        : '<p class="mu cksm">Aún no tienes grupos. Un grupo junta los alimentos que sueles comer juntos (tu batido, tus tostadas…) para añadirlos de un toque.</p>'
    }
    <button class="nugnew" data-x="new">${I('plus', 'sm')} Nuevo grupo</button>
    ${back ? `<div class="acts"><button class="btn ghost" data-x="back">${I('chevron-left', 'sm')} Volver</button></div>` : ''}`);
  o.addEventListener('click', e => {
    const ge = e.target.closest('[data-ge]');
    if (ge) return nuGrupoForm(null, ge.dataset.ge, vuelve);
    const x = (e.target.closest('[data-x]') || {}).dataset?.x;
    if (x === 'new') nuGrEd({ n: '', m: nuMealNow(), it: [] }, '', vuelve);
    if (x === 'back') back();
  });
}
const nuGrLRow = g =>
  `<div class="nugr"><button class="nuit" data-ge="${esc(g.id)}"><span class="e nuge n${Math.min(3, new Set(g.it.map(x => x.e)).size)}">${nuGrE(g)}</span><span class="g"><b>${esc(g.n)}</b>${nuGrSub(g)}</span></button><button class="ib" data-ge="${esc(g.id)}" aria-label="Editar ${esc(g.n)}">${I('pencil', 'sm')}</button></div>`;
/* Crear o editar un grupo: d = borrador {n, m, it} (it con id de trabajo), gid = el grupo que se edita ('' si es nuevo).
   Para añadir un alimento o cambiar su cantidad se abre otra ventana, que al terminar vuelve aquí con el borrador. */
function nuGrEd(d, gid, back) {
  const s = NU(),
    g = gid && nuGrupos().find(x => x.id === gid),
    otra = () => nuGrEd(d, gid, back),
    done = () => (back ? back() : document.querySelectorAll('.ov').forEach(v => v.remove()));
  const o =
    modal(`<div class="nuaddh"><h3>${g ? 'Editar grupo' : 'Nuevo grupo'}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div><div class="fs">
    <label>Nombre <input id="gn" class="in" value="${esc(d.n)}" placeholder="Por ejemplo: Batido de proteínas" autocomplete="off"></label>
    <div><div class="mu cksm">Sale en</div>${nuMealChips(d.m)}</div>
    <div><div class="mu cksm">Alimentos</div><div class="nugel">${d.it
      .map(
        x =>
          `<div class="nuger"><span class="e">${x.e || '🍽️'}</span><span class="g"><b>${esc(x.n)}</b>${nuMacs(x)}</span>${x.b ? `<button class="nugq" data-q="${esc(x.id)}" aria-label="Cambiar la cantidad de ${esc(x.n)}">${nuQtyC(x)}</button>` : `<span class="nugq off">${x.kcal} kcal</span>`}<button class="ib" data-del="${esc(x.id)}" aria-label="Quitar ${esc(x.n)}">${I('x', 'sm')}</button></div>`
      )
      .join('')}<button class="nugadd" data-x="add">${I('plus', 'sm')} Añadir alimento</button></div></div>
    ${d.it.length ? (T => `<div class="nugtot"><b>${T.kcal.toLocaleString('es-ES')} kcal</b>${nuMacs(T)}</div>`)(nuSum(d.it)) : ''}</div>
    <div class="acts">${g ? `<button class="btn ghost danger" data-x="del">${I('trash-2', 'sm')} Borrar</button>` : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`);
  o.querySelector('#gn').addEventListener('input', e => (d.n = e.target.value));
  if (!d.n) setTimeout(() => o.querySelector('#gn').focus(), 50);
  o.addEventListener('click', e => {
    if (nuMealPick(o, e, v => (d.m = v))) return;
    const del = e.target.closest('[data-del]');
    if (del) {
      d.it = d.it.filter(x => x.id !== del.dataset.del);
      return otra();
    }
    const qb = e.target.closest('[data-q]');
    if (qb) {
      const x = d.it.find(y => y.id === qb.dataset.q);
      return nuQtyForm({ un: x.un, uw: x.uw, ...(nuFood(x.fid) || {}), id: x.fid || x.id, n: x.n, e: x.e, b: x.b }, d.m, x, y => {
        d.it = d.it.map(z => (z.id === x.id ? y : z));
        otra();
      });
    }
    const x = (e.target.closest('[data-x]') || {}).dataset?.x;
    if (x === 'add')
      nuAdd(d.m, y => {
        d.it.push(y);
        otra();
      });
    if (x === 'del') {
      const i = s.grupos.indexOf(g);
      s.grupos.splice(i, 1);
      ch();
      done();
      toast(`Borrado: ${g.n}`, () => {
        s.grupos.splice(i, 0, g);
        ch();
      });
    }
  });
  o.querySelector('#ok').onclick = () => {
    const n = d.n.trim(),
      it = d.it.map(({ id: _i, m: _m, ...r }) => r),
      ml = (NU_MEAL.find(x => x[0] === d.m) || [])[1] || '';
    if (!n) return toast('Pon un nombre al grupo');
    if (!it.length) return toast('Añade al menos un alimento');
    if (!Array.isArray(s.grupos)) s.grupos = [];
    if (g) Object.assign(g, { n: cap(n), m: d.m, it });
    else s.grupos.push({ id: id(), n: cap(n), m: d.m, it });
    ch();
    done();
    toast(g ? 'Grupo guardado' : `Guardado · Saldrá al añadir en ${ml}`);
  };
}

function nuPutMany(X) {
  const s = NU(),
    d = nuDay,
    k = X.reduce((a, x) => a + (x.kcal || 0), 0);
  (s.dia[d] = s.dia[d] || []).push(...X);
  ch();
  document.querySelectorAll('.ov').forEach(v => v.remove());
  const ids = new Set(X.map(x => x.id));
  toast(`Añadidos ${X.length} alimento${X.length === 1 ? '' : 's'} · ${k.toLocaleString('es-ES')} kcal`, () => {
    s.dia[d] = (s.dia[d] || []).filter(y => !ids.has(y.id));
    if (!s.dia[d].length) delete s.dia[d];
    ch();
  });
}
function nuDel(i) {
  const s = NU(),
    d = nuDay,
    L = s.dia[d] || [],
    x = L.find(y => y.id === i);
  if (!x) return;
  s.dia[d] = L.filter(y => y.id !== i);
  if (!s.dia[d].length) delete s.dia[d];
  ch();
  toast(`Quitado: ${x.n}`, () => {
    (s.dia[d] = s.dia[d] || []).push(x);
    ch();
  });
}
/* «Rápido»: solo calorías (y, si se quiere, proteínas, hidratos y grasas), sin buscar nada. */
/* Las calorías y nutrientes que se escriben son de una ración entera; al lado, cuántas se han comido (0,5 = la mitad). El
   apunte guarda lo comido y, si no es 1, la ración entera en r = [kcal, p, c, g] para poder cambiar la cantidad después. */
function nuQuick(meal, ed) {
  const R = ed && (ed.r || [ed.kcal, ed.p, ed.c, ed.g]),
    x = R ? { n: ed.n, kcal: R[0], p: R[1], c: R[2], g: R[3] } : { n: '', kcal: '', p: '', c: '', g: '' };
  let m2 = ed ? ed.m : meal;
  const o = modal(`<h3>${ed ? 'Editar' : 'Añadir rápido'}</h3>${ed ? nuMealChips(m2) : ''}<div class="fs">
    <label>Qué era <input id="qn" class="in" value="${esc(x.n)}" placeholder="Por ejemplo: menú del día"></label>
    <label>Calorías <input id="qk" class="in" type="number" inputmode="numeric" min="0" value="${x.kcal}" placeholder="kcal"></label>
    <div class="nu3"><label>Proteínas <input id="qp" class="in" type="number" inputmode="decimal" min="0" value="${x.p}" placeholder="g"></label><label>Hidratos <input id="qc" class="in" type="number" inputmode="decimal" min="0" value="${x.c}" placeholder="g"></label><label>Grasas <input id="qg" class="in" type="number" inputmode="decimal" min="0" value="${x.g}" placeholder="g"></label></div>
    <p class="mu cksm">Pon los datos de la ración entera. Proteínas, hidratos y grasas son opcionales.</p></div>
    <h4 class="ckgh2 nuqt">¿Cuánto has comido?</h4>
    <div class="seg nuuseg">${[
      [0.5, 'La mitad'],
      [1, 'Entera'],
      [2, 'Dos']
    ]
      .map(([v, l]) => `<button data-c="${v}">${l}</button>`)
      .join('')}</div>
    <div class="nuqrow"><button class="ib" data-s="-1" aria-label="Menos">${I('minus')}</button><div class="nuqin"><input id="qq" class="in" type="number" inputmode="decimal" min="0" step="any" value="${(ed && +ed.q) || 1}" aria-label="Cantidad"><span class="nuqu"></span></div><button class="ib" data-s="1" aria-label="Más">${I('plus')}</button></div>
    <div class="acts">${ed ? `<button class="btn ghost" data-x="del" style="color:var(--er)">${I('trash-2', 'sm')} Quitar</button>` : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${ed ? 'Guardar' : 'Añadir'}</button></div>`);
  const v = s => pnum(o.querySelector(s).value) || 0,
    qq = o.querySelector('#qq'),
    upd = () => {
      const n = Math.max(0, v('#qq'));
      o.querySelector('.nuqu').textContent = `${nuRac(n)}${v('#qk') ? ` · ${Math.round(v('#qk') * n).toLocaleString('es-ES')} kcal` : ''}`;
      o.querySelectorAll('[data-c]').forEach(
        b => (b.classList.toggle('on', +b.dataset.c === n), b.setAttribute('aria-pressed', +b.dataset.c === n))
      );
    };
  upd();
  o.addEventListener('input', upd);
  o.addEventListener('click', e => {
    const c = e.target.closest('[data-c]'),
      s = e.target.closest('[data-s]'),
      n = v('#qq');
    if (c) qq.value = c.dataset.c;
    else if (s) qq.value = Math.max(0, Math.round((n + (n < 1 || (n === 1 && s.dataset.s < 0) ? 0.25 : 0.5) * s.dataset.s) * 100) / 100);
    else return;
    upd();
  });
  o.querySelector('[data-x="del"]')?.addEventListener('click', () => (o.remove(), nuDel(ed.id)));
  o.addEventListener('click', e => nuMealPick(o, e, v => (m2 = v)));
  o.querySelector('#ok').onclick = () => {
    if (!v('#qk')) return toast('Pon las calorías');
    const n = v('#qq'),
      r = [Math.round(v('#qk')), v('#qp'), v('#qc'), v('#qg')],
      d1 = y => +(y * n).toFixed(1);
    if (!(n > 0)) return toast('Pon una cantidad');
    nuPut(
      {
        id: ed ? ed.id : id(),
        m: m2,
        n: o.querySelector('#qn').value.trim() || 'Comida rápida',
        e: (ed && ed.e) || '⚡',
        q: n,
        u: 'r',
        un: 'ración',
        kcal: Math.round(r[0] * n),
        p: d1(r[1]),
        c: d1(r[2]),
        g: d1(r[3]),
        ...(n === 1 ? {} : { r })
      },
      !ed
    );
    document.querySelectorAll('.ov').forEach(v => v.remove());
  };
  setTimeout(() => o.querySelector(ed ? '#qk' : '#qn').focus(), 50);
}
/* Crear (o corregir) un alimento tuyo: valores por 100 g, o por ración de tantos gramos (se pasan a 100 g). */
function nuFoodForm(meal, nom = '', pre) {
  const x = pre || { n: cap(nom.trim()), e: '', b: ['', '', '', ''], un: '', uw: '' };
  let por = pre && pre.porR ? 'r' : '100';
  const o = modal(`<h3>${pre && pre.bc ? 'Producto escaneado' : 'Crear alimento'}</h3><div class="fs">
    <label>Nombre <input id="fn" class="in" value="${esc(x.n)}" placeholder="Por ejemplo: tortitas de maíz"></label>
    <div class="seg nuuseg"><button data-p="100" class="${por === '100' ? 'on' : ''}">Por 100 g</button><button data-p="r" class="${por === 'r' ? 'on' : ''}">Por ración</button></div>
    <div class="nu2 fr"${por === 'r' ? '' : ' hidden'}><label>La ración se llama <input id="fu" class="in" value="${esc(x.un || '')}" placeholder="paquete, galleta…"></label><label>Pesa (g) <input id="fw" class="in" type="number" inputmode="decimal" min="1" value="${x.uw || ''}" placeholder="g"></label></div>
    <label>Calorías <input id="fk" class="in" type="number" inputmode="decimal" min="0" value="${x.b[0]}" placeholder="kcal"></label>
    <div class="nu3"><label>Proteínas <input id="fp" class="in" type="number" inputmode="decimal" min="0" value="${x.b[1]}" placeholder="g"></label><label>Hidratos <input id="fc" class="in" type="number" inputmode="decimal" min="0" value="${x.b[2]}" placeholder="g"></label><label>Grasas <input id="fg" class="in" type="number" inputmode="decimal" min="0" value="${x.b[3]}" placeholder="g"></label></div>
    <p class="mu cksm">Copia los datos de la tabla de información nutricional del envase.</p></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar y elegir cantidad</button></div>`);
  o.addEventListener('click', e => {
    const pb = e.target.closest('[data-p]');
    if (!pb) return;
    por = pb.dataset.p;
    o.querySelectorAll('[data-p]').forEach(b => b.classList.toggle('on', b === pb));
    o.querySelector('.fr').hidden = por !== 'r';
  });
  const v = s => pnum(o.querySelector(s).value) || 0;
  o.querySelector('#ok').onclick = () => {
    const n = o.querySelector('#fn').value.trim();
    if (!n) return toast('Pon un nombre');
    if (!v('#fk')) return toast('Pon las calorías');
    const w = v('#fw');
    if (por === 'r' && !w) return toast('Pon cuánto pesa la ración');
    const k = por === 'r' ? 100 / w : 1,
      f = {
        id: (pre && pre.id) || 'm-' + id(),
        n: cap(n),
        e: x.e || (typeof ckEmoGuess === 'function' ? ckEmoGuess(n, []) : '🍽️'),
        b: ['#fk', '#fp', '#fc', '#fg'].map(s => +(v(s) * k).toFixed(1)),
        un: por === 'r' ? o.querySelector('#fu').value.trim() || 'ración' : x.un || '',
        uw: por === 'r' ? w : x.uw || 0
      };
    if (pre && pre.bc) f.bc = pre.bc;
    const s = NU(),
      i = s.mis.findIndex(y => y.id === f.id || (f.bc && y.bc === f.bc));
    i >= 0 ? (s.mis[i] = f) : s.mis.push(f);
    save();
    nuQtyForm(f, meal);
  };
  setTimeout(() => o.querySelector(x.n ? '#fk' : '#fn').focus(), 50);
}

/* ---------- Escáner: el código de barras se busca en tus alimentos y si no, en Open Food Facts ---------- */
/* Dibujo para un producto de supermercado por su nombre. */
const NU_EMO = [
  [/croissant|cruasan|napolitana|bolleria|palmera/, '🥐'],
  [/galleta|cookie/, '🍪'],
  [/magdalena|muffin|bizcocho|\bdonuts?\b/, '🧁'],
  [/chocolate|bombon|cacao/, '🍫'],
  [/yogur|skyr|kefir|natillas|flan|postre/, '🥣'],
  [/leche|bebida de|batido/, '🥛'],
  [/zumo|nectar/, '🧃'],
  [/refresco|cola|tonica|isotonica/, '🥤'],
  [/cerveza/, '🍺'],
  [/vino/, '🍷'],
  [/queso/, '🧀'],
  [/jamon|pavo|chorizo|salchichon|fuet|embutido|bacon/, '🥓'],
  [/\bpan\b|tostada|biscote|tortita/, '🍞'],
  [/cereal|muesli|granola|avena/, '🥣'],
  [/patatas fritas|chips|snack/, '🍟'],
  [/pizza/, '🍕'],
  [/helado/, '🍨'],
  [/fruto|almendra|nuez|nueces|cacahuete|pistacho/, '🥜'],
  [/atun|sardina|caballa|bonito/, '🥫']
];
const nuEmo = n =>
  (NU_EMO.find(([r]) => r.test(nt(String(n).split(' · ')[0]))) || [])[1] || (typeof ckEmoGuess === 'function' ? ckEmoGuess(n, []) : '🛒');
/* Producto de Open Food Facts como alimento del panel: valores por 100 g, ración del envase, marca y tienda.
   xn: [azúcares, fibra, sal] por 100 g (si el producto los trae). */
function nuOffProd(p) {
  const nu = p.nutriments || {},
    kcal = +nu['energy-kcal_100g'] || (+(nu['energy_100g'] || nu['energy-kj_100g']) || 0) / 4.184,
    r1 = v => (v === undefined || v === '' || isNaN(+v) ? null : +(+v).toFixed(1)),
    br = String(p.brands || '')
      .split(',')[0]
      .trim(),
    code = String(p.code || ''),
    n = offName(p);
  return {
    n: n && br && !nt(n).includes(nt(br)) ? `${n} · ${br}` : n || br,
    b: [Math.round(kcal), r1(nu.proteins_100g) || 0, r1(nu.carbohydrates_100g) || 0, r1(nu.fat_100g) || 0],
    xn: [r1(nu.sugars_100g), r1(nu.fiber_100g), r1(nu.salt_100g)],
    // La ración del envase; muchos productos traen «100 g» de relleno, y eso no es una ración de verdad.
    // Si el texto de la ración dice qué es («2 rebanadas (45 g)»), se coge el nombre y el peso de una.
    ...(r => (r ? { un: r[0], uw: r[1] } : { uw: (v => (v > 0 && v !== 100 && v < 1000 ? v : 0))(+p.serving_quantity || 0) }))(
      offRacion(p.serving_size)
    ),
    // Si la marca es de un súper (Hacendado), ese; si no, donde se vende.
    st: (code && bcStore(code)) || nuTienda(p.brands, true) || nuTienda(p.stores),
    bc: code,
    ok: !!kcal
  };
}
/* Texto de la ración de Open Food Facts → [nombre de una unidad, gramos de una]: «1 rebanada (45 g)» → ['rebanada', 45],
   «2 galletas (25 g)» → ['galleta', 12.5], «1 slice (30 g)» → ['rebanada', 30]. Sin nombre claro o con 100 g de relleno, null. */
const OFF_UN = {
  slice: 'rebanada',
  slices: 'rebanada',
  piece: 'pieza',
  pieces: 'pieza',
  cookie: 'galleta',
  cookies: 'galleta',
  biscuit: 'galleta',
  biscuits: 'galleta',
  bar: 'barrita',
  serving: 'ración',
  portion: 'ración',
  porcion: 'ración',
  porción: 'ración',
  unit: 'unidad',
  unidad: 'unidad',
  unidades: 'unidad',
  ud: 'unidad',
  uds: 'unidad',
  cup: 'taza',
  glass: 'vaso',
  can: 'lata',
  tablespoon: 'cucharada',
  tbsp: 'cucharada',
  teaspoon: 'cucharadita',
  tsp: 'cucharadita'
};
function offRacion(t) {
  const m = String(t || '')
    .toLowerCase()
    .match(/^\s*(\d+(?:[.,]\d+)?|una?|medi[oa])?\s*([a-záéíóúñü ]{2,25}?)\s*\(\s*(\d+(?:[.,]\d+)?)\s*(g|gr|ml)\s*\)/);
  if (!m) return null;
  const n = !m[1] || /^un/.test(m[1]) ? 1 : /^medi/.test(m[1]) ? 0.5 : parseFloat(m[1].replace(',', '.')),
    g = parseFloat(m[3].replace(',', '.')) / (n || 1);
  let un = m[2].trim().replace(/^de /, '');
  un =
    OFF_UN[un] ||
    (n > 1 ? un.replace(/(\w+?)(es|s)\b/, (x, a, b) => (b === 'es' && /[lnrdz]$/.test(a) ? a : a + (b === 'es' ? 'e' : ''))) : un);
  if (!(g > 0 && g < 1000 && g !== 100) || /^(g|gr|ml|gramos?)$/.test(un)) return null;
  return [un, Math.round(g * 10) / 10];
}
/* Lo encontrado (escaneado o buscado) como alimento tuyo: se guarda para que la próxima vez salga al momento. */
function nuOffSave(p) {
  const s = NU(),
    old = p.bc && s.mis.find(f => f.bc === p.bc);
  if (old) return old;
  const f = { id: 'm-' + id(), n: p.n || 'Producto', e: nuEmo(p.n), b: p.b, un: p.uw ? p.un || 'ración' : '', uw: p.uw, bc: p.bc };
  if (p.xn && p.xn.some(v => v !== null)) f.xn = p.xn;
  if (p.st) f.st = p.st;
  s.mis.push(f);
  save();
  return f;
}
const NU_OFF_F = 'code,product_name,product_name_es,generic_name_es,brands,stores,nutriments,serving_quantity,serving_size';
async function nuOffLook(code) {
  const r = await fetch(OFF_API + encodeURIComponent(code) + '.json?fields=' + NU_OFF_F);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('Open Food Facts: HTTP ' + r.status);
  const j = await r.json();
  return j.status === 1 && j.product ? nuOffProd({ code, ...j.product }) : null;
}
/* Buscar por nombre en Open Food Facts, solo productos de España y que traen calorías, los más escaneados primero.
   Se usa su buscador nuevo, rápido. El antiguo (nuOffViejo) rechaza muchas consultas (error 503) y queda de reserva. */
const nuOffGet = async (url, ms) => {
  const ctl = new AbortController(),
    t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('Open Food Facts: HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
};
/* La última palabra puede estar a medias («pan int»); con apr = true se admiten faltas («galetas»).
   Lo de Mercadona está apuntado unas veces con su marca y otras con el nombre de la tienda. */
const nuOffQ = (W, apr) =>
  W.map((w, i) =>
    /^(hacendado|mercadona)$/.test(w)
      ? '(hacendado OR mercadona OR brands:"xx:MERCADONA" OR brands:"xx:hacendado")'
      : apr && w.length > 3
        ? w + '~'
        : i === W.length - 1 && w.length > 2
          ? `(${w} OR ${w}*)`
          : w
  ).join(' ');
/* Marca legible: «COCA-COLA SERVICES SA/NV» → «Coca-Cola», «carrefour-classic» → «Carrefour». */
const nuMarca = t =>
  t
    .split(',')
    .map(b => {
      b = b
        .trim()
        .replace(/[\s,]+(services|france|españa|s\.?\s?[al]\.?(u\.?)?|sa\/nv|nv|gmbh)(?=\s|$).*$/i, '')
        .replace(/^(carrefour)-.+$/i, '$1');
      return b === b.toUpperCase() || b === b.toLowerCase()
        ? b.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (x, a, c) => a + c.toUpperCase())
        : b;
    })
    .join(', ');
async function nuOffNuevo(W, apr) {
  const j = await nuOffGet(
    'https://search.openfoodfacts.org/search?langs=es,en&page_size=50&sort_by=-unique_scans_n&fields=' +
      NU_OFF_F +
      '&q=' +
      encodeURIComponent(nuOffQ(W, apr) + ' countries:"en:spain"'),
    6000
  );
  if (!Array.isArray(j.hits)) throw new Error('Open Food Facts: respuesta rara');
  const tx = v => (Array.isArray(v) ? v.map(x => String(x).replace(/^[a-z]{2}:/, '')).join(', ') : v || '');
  return j.hits.map(p => ({ ...p, brands: nuMarca(tx(p.brands)), stores: tx(p.stores) }));
}
async function nuOffViejo(W) {
  const j = await nuOffGet(
    'https://world.openfoodfacts.org/cgi/search.pl?action=process&json=1&search_simple=1&sort_by=unique_scans_n&page_size=30&lc=es&cc=es&tagtype_0=countries&tag_contains_0=contains&tag_0=spain&fields=' +
      NU_OFF_F +
      '&search_terms=' +
      encodeURIComponent(W.join(' ')),
    8000
  );
  return j.products || [];
}
/* Si uno falla se prueba el otro y, por último, el nuevo otra vez. */
async function nuOffPide(q) {
  const W = nuPal(q);
  let H, err;
  for (const f of [nuOffNuevo, nuOffViejo, nuOffNuevo]) {
    try {
      H = await f(W);
      break;
    } catch (e) {
      err = e;
      if (navigator.onLine === false) break;
      await new Promise(r => setTimeout(r, 300));
    }
  }
  if (!H) throw err;
  if (!H.length) H = await nuOffNuevo(W, true).catch(() => []);
  const seen = new Set(),
    va = p => (!nuHit(`${p.n} ${p.st}`, W) ? 2 : nt(p.n).startsWith(' ' + nuRaiz(W[0])) ? 0 : 1);
  return H.map(nuOffProd)
    .filter(p => p.ok && p.n && !seen.has(nt(p.n)) && seen.add(nt(p.n)))
    .sort((a, b) => va(a) - va(b)) // delante, los que empiezan por lo escrito; detrás, los que no lo llevan en el nombre
    .slice(0, 25);
}
/* Lo buscado se guarda (nuOffCache) para no repetir la consulta, y si ya está en camino (nuOffVia) se espera a esa. */
const nuOffCache = new Map(),
  nuOffVia = new Map();
function nuOffSearch(q) {
  const k = nt(q).trim();
  if (nuOffCache.has(k)) return Promise.resolve(nuOffCache.get(k));
  if (!nuOffVia.has(k))
    nuOffVia.set(
      k,
      nuOffPide(k)
        .then(L => (nuOffCache.set(k, L), L))
        .finally(() => nuOffVia.delete(k))
    );
  return nuOffVia.get(k);
}
/* Lo que se puede enseñar ya: esa misma búsqueda si está hecha, o lo de otras que encaje. */
function nuOffYa(q) {
  const k = nt(q).trim();
  if (nuOffCache.has(k)) return nuOffCache.get(k);
  const W = nuPal(k),
    seen = new Set();
  return [...nuOffCache.values()]
    .flat()
    .filter(p => nuHit(`${p.n} ${p.st}`, W) && !seen.has(nt(p.n)) && seen.add(nt(p.n)))
    .slice(0, 25);
}
async function nuScan(meal) {
  const o = document.createElement('div');
  o.className = 'scan';
  o.setAttribute('role', 'dialog');
  o.setAttribute('aria-label', 'Escanear un producto');
  o.innerHTML = `<video playsinline muted autoplay></video><div class="scfr" aria-hidden="true"><i></i></div>
    <div class="scbot"><div class="scmsg" aria-live="polite">Abriendo la cámara…</div><div class="scend"><span class="sp"></span><button class="btn ghost" data-x="end">Cancelar</button></div></div>`;
  document.body.appendChild(o);
  document.body.classList.add('scanning');
  const v = o.querySelector('video'),
    msg = o.querySelector('.scmsg');
  let stream = null,
    alive = true;
  const close = () => {
    if (!alive) return;
    alive = false;
    stream && stream.getTracks().forEach(t => t.stop());
    o.remove();
    document.body.classList.remove('scanning');
  };
  o.querySelector('[data-x="end"]').onclick = close;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    v.srcObject = stream;
    msg.textContent = 'Apunta al código de barras del envase';
  } catch (e) {
    msg.textContent = e && e.name === 'NotAllowedError' ? camNo() : 'No se ha podido abrir la cámara.';
    return;
  }
  const det = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
  while (alive) {
    await new Promise(r => setTimeout(r, 200));
    if (!alive || v.readyState < 2) continue;
    let code = '';
    try {
      code = ((await det.detect(v))[0] || {}).rawValue || '';
    } catch (e) {}
    if (!bcValid(code)) continue;
    navigator.vibrate && navigator.vibrate(60);
    const mine = NU().mis.find(f => f.bc === code);
    if (mine) return (close(), nuQtyForm(mine, meal));
    msg.textContent = 'Buscando el producto…';
    let p = null;
    try {
      p = await nuOffLook(code);
    } catch (e) {
      close();
      return (
        toast('Sin conexión: créalo a mano con los datos del envase'),
        nuFoodForm(meal, '', { bc: code, n: '', e: '', b: ['', '', '', ''] })
      );
    }
    close();
    if (p && p.ok) return nuQtyForm(nuOffSave(p), meal);
    toast(p ? 'Este producto no trae calorías: cópialas del envase' : 'No conozco este producto: cópialo del envase');
    return nuFoodForm(meal, p ? p.n : '', { bc: code, n: p ? p.n : '', e: '', b: ['', '', '', ''] });
  }
}

/* ---------- Objetivo ---------- */
function nuObjForm() {
  const s = NU(),
    pf = { sexo: 'm', edad: '', alt: '', peso: '', act: 1.375, meta: 0, rep: 'eq', ej: 'no', ...((s.obj && s.obj.perf) || {}) };
  const chips = (k, L) =>
    `<div class="nuopt">${L.map(([v, l, d]) => `<button data-k="${k}" data-v="${v}" class="${String(pf[k]) === String(v) ? 'on' : ''}"><b>${l}</b>${d ? `<span class="mu">${d}</span>` : ''}</button>`).join('')}</div>`;
  const o =
    modal(`<h3>Tu objetivo</h3><p class="mu cksm">Te calculo las calorías con la fórmula de Mifflin-St Jeor, la que usan la mayoría de apps. Es una estimación: si en unas semanas no ves el cambio que buscas, ajústala.</p><div class="fs">
    <div class="seg nuuseg"><button data-k="sexo" data-v="m" class="${pf.sexo === 'm' ? 'on' : ''}">Mujer</button><button data-k="sexo" data-v="h" class="${pf.sexo === 'h' ? 'on' : ''}">Hombre</button></div>
    <div class="nu3"><label>Edad <input id="oe" class="in" type="number" inputmode="numeric" value="${pf.edad}" placeholder="años"></label><label>Altura <input id="oa" class="in" type="number" inputmode="numeric" value="${pf.alt}" placeholder="cm"></label><label>Peso <input id="op" class="in" type="number" inputmode="decimal" value="${pf.peso}" placeholder="kg"></label></div>
    <label>Peso objetivo <input id="opm" class="in" type="number" inputmode="decimal" step="0.1" value="${pf.pesoMeta || ''}" placeholder="kg (opcional)"></label>
    <h4 class="ckgh2">Sumar el ejercicio del reloj</h4>${chips('ej', NU_EJ)}
    <p class="mu cksm nuejn">Tu objetivo parte de un día tranquilo (casi sin moverte) y cada día se le suma lo que te hayas movido de verdad: tus pasos y tus entrenos del reloj, los que ves en Salud. Si un día te mueves poco, el objetivo es más bajo.</p>
    <div class="nuact"><h4 class="ckgh2">Actividad</h4>${chips('act', NU_ACT)}</div>
    <h4 class="ckgh2">Qué quieres</h4>${chips('meta', NU_META)}
    <h4 class="ckgh2">Reparto</h4>${chips(
      'rep',
      NU_REP.map(([k, l, r]) => [k, l, `${r[0]} % prot · ${r[1]} % hidr · ${r[2]} % grasa`])
    )}
    <div class="nuobjr"></div>
    <label>O escribe tú las calorías <input id="ok2" class="in" type="number" inputmode="numeric" placeholder="kcal al día"></label></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`);
  const out = o.querySelector('.nuobjr');
  const read = () => {
    pf.edad = pnum(o.querySelector('#oe').value) || '';
    pf.alt = pnum(o.querySelector('#oa').value) || '';
    pf.peso = pnum(o.querySelector('#op').value) || '';
    pf.pesoMeta = Math.round((pnum(o.querySelector('#opm').value) || 0) * 10) / 10 || '';
    const man = pnum(o.querySelector('#ok2').value) || 0;
    pf.man = !!man;
    if (man) {
      const rep = (NU_REP.find(r => r[0] === pf.rep) || NU_REP[0])[2];
      return {
        kcal: Math.round(man),
        p: Math.round((man * rep[0]) / 400),
        c: Math.round((man * rep[1]) / 400),
        g: Math.round((man * rep[2]) / 900)
      };
    }
    // Sumando el ejercicio, se parte de un día tranquilo (actividad «Poca»): el movimiento se suma cada día.
    const ej = pf.ej && pf.ej !== 'no';
    return pf.edad && pf.alt && pf.peso ? nuGoal({ ...pf, act: ej ? 1.2 : +pf.act, meta: +pf.meta }) : null;
  };
  const upd = () => {
    const g = read(),
      ej = pf.ej && pf.ej !== 'no';
    o.querySelector('.nuejn').hidden = !ej;
    o.querySelector('.nuact').hidden = ej;
    out.innerHTML = g
      ? `<div class="nuqk"><b>${g.kcal.toLocaleString('es-ES')}</b> kcal ${ej ? 'en un día tranquilo, más lo que te muevas' : 'al día'}</div><div class="nuqm"><span style="--c:${NU_COL.c}"><b>${g.c} g</b>Carbohidratos</span><span style="--c:${NU_COL.p}"><b>${g.p} g</b>Proteínas</span><span style="--c:${NU_COL.g}"><b>${g.g} g</b>Grasas</span></div>`
      : '<p class="mu cksm">Rellena edad, altura y peso para ver tu objetivo.</p>';
  };
  upd();
  o.addEventListener('input', upd);
  o.addEventListener('click', e => {
    const b = e.target.closest('[data-k]');
    if (!b) return;
    pf[b.dataset.k] = b.dataset.v;
    o.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.classList.toggle('on', x === b));
    upd();
  });
  o.querySelector('#ok').onclick = () => {
    const g = read();
    if (!g) return toast('Rellena tus datos o escribe las calorías');
    s.obj = { ...g, perf: { ...pf, act: +pf.act, meta: +pf.meta } };
    o.remove();
    ch();
    toast(`🎯 Objetivo: ${g.kcal.toLocaleString('es-ES')} kcal ${pf.ej && pf.ej !== 'no' ? '+ lo que te muevas' : 'al día'}`);
  };
}

/* ---------- Peso ---------- */
/* Apuntar una pesada (o cambiar/borrar la de x). Una por día: si ese día ya tenía, se cambia.
   Si es la más reciente, pasa a ser el peso del perfil y el objetivo se recalcula (si no está escrito a mano). */
function nuPesoForm(x) {
  const s = NU(),
    o = modal(`<h3>${x ? 'Cambiar pesada' : 'Apuntar peso'}</h3><div class="fs">
    <div class="nu3 nup2"><label>Peso <input id="pk" class="in" type="number" inputmode="decimal" step="0.1" value="${x ? x.kg : ''}" placeholder="kg"></label><label>Día <input id="pd" class="in" type="date" value="${x ? x.d : TD()}" max="${TD()}"></label></div>
    <p class="mu cksm">Para comparar bien, pésate siempre a la misma hora: por la mañana, en ayunas y después de ir al baño.</p></div>
    <div class="acts">${x ? '<button class="btn ghost" id="pb">Borrar</button>' : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`);
  setTimeout(() => o.querySelector('#pk').focus(), 50);
  const after = msg => {
    const L = (s.peso || []).filter(y => y && y.d && +y.kg > 0).sort((a, b) => (a.d < b.d ? -1 : 1)),
      ult = L[L.length - 1],
      pf = s.obj && s.obj.perf;
    if (ult && pf && +pf.peso !== +ult.kg) {
      pf.peso = +ult.kg;
      if (!pf.man && pf.edad && pf.alt) s.obj = { ...nuGoal({ ...pf, act: +pf.act, meta: +pf.meta }), perf: pf };
    }
    o.remove();
    ch();
    toast(msg);
  };
  if (x)
    o.querySelector('#pb').onclick = () => {
      s.peso = (s.peso || []).filter(y => y.id !== x.id);
      after('Pesada borrada');
    };
  o.querySelector('#ok').onclick = () => {
    const kg = Math.round((pnum(o.querySelector('#pk').value) || 0) * 10) / 10,
      d = o.querySelector('#pd').value || TD();
    if (!(kg > 20 && kg < 400)) return toast('Revisa el peso');
    if (d > TD()) return toast('Ese día aún no ha llegado');
    if (!Array.isArray(s.peso)) s.peso = [];
    // Si ese día ya había otra pesada, se queda solo esta.
    s.peso = s.peso.filter(y => y.d !== d || (x && y.id === x.id));
    const y = x && s.peso.find(z => z.id === x.id);
    y ? Object.assign(y, { d, kg }) : s.peso.push({ id: id(), d, kg });
    after(`⚖️ ${fmtKg(kg)} kg apuntados`);
  };
}

/* Cada cuánto toca pesarse (para la fecha de la próxima pesada). */
function nuPesoCadaForm() {
  const o = modal(`<h3>Próxima pesada</h3><div class="fs">
    <label>Cada cuánto <select id="pc" class="in">${NU_CADA.map(([n, l]) => `<option value="${n}"${n === nuPesoCada() ? ' selected' : ''}>${l}</option>`).join('')}</select></label>
    <p class="mu cksm">La fecha se cuenta desde tu última pesada y cambia sola al apuntar otra.</p></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`);
  o.querySelector('#ok').onclick = () => {
    NU().pesoCada = +o.querySelector('#pc').value;
    const p = nuPesoProx();
    o.remove();
    ch();
    toast(p ? `🗓️ Próxima pesada: ${fdc(p)}` : 'Fecha quitada');
  };
}

/* Todas las pesadas, por semanas (la más reciente arriba), con la media de cada semana. Tocar una para cambiarla o borrarla. */
function nuPesoLista() {
  const W = nuSemanas().reverse();
  const o = modal(`<h3>Tus pesadas</h3><div class="nupls">${W.map(
    s =>
      `<div class="nuplw"><div class="nuplh"><b>${nuSemTxt(s.l)}</b><span class="mu">media ${fmtKg(s.m)} kg</span></div>${s.L.slice()
        .reverse()
        .map(
          x =>
            `<button class="nuplr" data-i="${x.id}"><span>${nuDayTxt(x.d)}</span><b>${fmtKg(+x.kg)} kg</b>${I('chevron-right', 'sm')}</button>`
        )
        .join('')}</div>`
  ).join('')}</div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button><button class="btn" id="pn">Apuntar</button></div>`);
  o.querySelector('#pn').onclick = () => nuPesoForm();
  o.addEventListener('click', e => {
    const b = e.target.closest('.nuplr');
    if (b) nuPesoForm((NU().peso || []).find(x => x.id === b.dataset.i));
  });
}
