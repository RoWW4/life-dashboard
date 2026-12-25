'use strict';
/* Secciones «Finanzas» y «Resumen»: banco, reglas, movimientos y bandeja «Sin clasificar». */
function bankCard(v) {
  let st;
  if (!cloudCfg())
    st =
      '<div class="mu">Para que los movimientos lleguen solos cada día, conecta la nube (Supabase) y el banco siguiendo la guía <b>LEEME.md</b>. Mientras tanto, puedes importar el archivo de Openbank.</div>';
  else if (!user) st = '<div class="mu">Modo local: inicia sesión para recibir los movimientos del banco.</div>';
  else if (!BANK || !BANK.session_id)
    st = '<div class="mu">Banco aún no conectado. Sigue la guía (paso 6) para activar la sincronización diaria.</div>';
  else {
    const vu = BANK.valid_until ? BANK.valid_until.slice(0, 10) : '',
      n = vu ? dayDiff(vu) : 999;
    st = `<div class="row"><span class="g">Última sincronización</span><span class="mu">${cap(ago(BANK.last_sync))}</span></div><div class="row"><span class="g">Permiso del banco</span><span class="chip ${n < 0 ? 'er' : n <= 14 ? 'wa' : 'ok'}">${vu ? (n < 0 ? 'Caducado' : 'Hasta ' + fd(vu)) : '—'}</span></div>${BANK.last_error ? errFold('La última sincronización dio error', BANK.last_error) : ''}<div class="mu" style="margin-top:6px">El panel recoge los movimientos directamente del banco 4 veces al día (hacia las 7:00, 13:00, 18:00 y 22:00) y también al entrar en Finanzas → Movimientos, si hace más de 3 minutos de la última vez.</div>`;
  }
  if (user && BANKERR)
    st =
      `<div class="mu wa" style="margin-bottom:8px">${I('triangle-alert', 'sm')} No se ha podido comprobar el banco ahora (${esc(BANKERR)}). Lo de abajo puede no estar al día.</div>` +
      st;
  return panel(
    v,
    'bank',
    `${I('landmark')} Banco (Openbank)`,
    `${st}<div class="f" style="margin:12px 0 0"><label class="btn ghost" style="flex:none">${I('upload')} Importar movimientos (.xls de cuenta o prepago, o PDF de cuenta)<input type="file" id="bankfile" accept=".xls,.xlsx,.csv,.html,.htm,.txt,.pdf,application/pdf" hidden></label>${user ? `<a class="btn ghost" style="flex:none" href="https://github.com/RoWW4/life-dashboard/actions/workflows/bank-sync.yml" target="_blank" rel="noopener noreferrer">${I('external-link')} Sincronizar ahora en GitHub</a><a class="btn${BANK && BANK.session_id && !BANK.last_error && !(BANK.valid_until && dayDiff(BANK.valid_until.slice(0, 10)) < 0) ? ' ghost' : ''}" style="flex:none" href="https://github.com/RoWW4/life-dashboard/actions/workflows/bank-link.yml" target="_blank" rel="noopener noreferrer">${I('external-link')} Conectar con el banco</a>` : ''}</div>${user ? '<div class="mu" style="margin-top:6px">Si sincronizar falla o el permiso caduca: «Conectar con el banco» → <i>Run workflow</i> con el código vacío, entra en el banco con el enlace que aparece en el resultado, y vuelve a lanzarlo pegando el código que te muestra el panel.</div>' : ''}`
  );
}
/* Utilidades que usan también Inversiones (vistas/inversiones.js), Coche y Salud. */
const SAV_TAX = 19;
const pct = n => n.toFixed(2).replace('.', ',').replace(/,?0+$/, '') + ' %';
const money = v => `<span class="money">${v}</span>`;
/* Marcas que puede poner una regla además de la categoría (ver classifyX en banco.js). */
const RFL = { dev: ['Devolución', 'arrow-down-left'], ex: ['Extraordinario', 'sparkles'], enc: ['Encargo', 'hand-coins'] };
function rulesCard() {
  return panel(
    'fin',
    'reglas',
    `${I('tags')} Reglas de clasificación <span class="cnt">· ${S.rules.length}</span><button class="qhelp${exp.rhelp ? ' on' : ''}" data-a="rhelp" aria-expanded="${!!exp.rhelp}" aria-label="Cómo funcionan las reglas" title="Cómo funcionan">?</button>`,
    `<div class="mu" style="margin-bottom:8px"${exp.rhelp ? '' : ' hidden'}>Si el concepto del banco contiene la palabra, se asigna esa categoría. Se crean solas al cambiar la categoría de un movimiento del banco. Toca una para editarla. Una regla de devolución vale para dinero que te llega (p. ej. «bizum de»).</div>${fold(
      'reglas',
      S.rules.map(
        (r, i) =>
          `<div class="row"><button class="g link" data-a="er" data-i="${i}" title="Editar regla">«${esc(r.k)}»<span class="meta">${RFL[r.fl] ? `<span class="chip ${r.fl === 'dev' ? 'ok' : r.fl === 'ex' ? 'wa' : ''}">${I(RFL[r.fl][1], 'sm')} ${RFL[r.fl][0]}</span>` : ''}<span class="chip" style="color:${r.cat === DEVC ? 'var(--tx2)' : col(r.cat)}">${I(r.cat === DEVC ? 'file-text' : CI[r.cat] || 'package', 'sm')} ${esc(r.cat)}</span></span></button><button class="ib" data-a="dr" data-i="${i}" aria-label="Eliminar regla">${I('x')}</button></div>`
      ),
      3
    )}
  <div class="f" style="margin:10px 0 0"><input id="r1" placeholder="Palabra (ej. mercadona)"><select id="r3" aria-label="Tipo de regla"><option value="">Normal</option>${Object.entries(
    RFL
  )
    .map(([k, [n]]) => `<option value="${k}">${n}</option>`)
    .join(
      ''
    )}</select><select id="r2" aria-label="Categoría">${opts([...CATS, DEVC], 'Supermercado')}</select><button class="btn" data-a="ar">Añadir</button></div>`
  );
}
/* Mes que se está viendo en Finanzas y utilidades del desglose */
const finMonth = () => {
  const n = new Date();
  return MN(new Date(n.getFullYear(), n.getMonth() + finOff, 1));
};
const mAdd = (m, n) => MN(new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1));
// En el filtro de Movimientos, corto para que quepa en media pantalla del móvil: «Noviembre» (este año) o «Dic. 2025».
const mCorto = m =>
  m.slice(0, 4) === String(new Date().getFullYear())
    ? cap(new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date(m + '-01T00:00')))
    : cap(new Intl.DateTimeFormat('es-ES', { month: 'short' }).format(new Date(m + '-01T00:00'))).replace(/\.?$/, '.') +
      ' ' +
      m.slice(0, 4);
const mLabel = m => cap(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(new Date(m + '-01T00:00')));
/* Concepto sin lo de detrás de « · » (referencias, concepto del Bizum…), salvo un pago a plazos («Paypal · Pago 3 plazos»):
   así no se mezcla con las demás compras de esa tienda ni en Facturas ni en los resúmenes. */
const concept = x => {
  const [a, b] = String(x.desc || x.cat).split(' · ');
  return (b && /\bplazos\b/i.test(b) ? a + ' · ' + b : a).trim();
};
/* Lo que cuesta un pago en un año. Con fecha de fin, solo lo que queda de aquí a un año (un pago a plazos no cuesta lo mismo cada año). */
const yearly = f =>
  f.once
    ? 0
    : f.car
      ? (f.amt * fxOcc(f, TD(), addD(TD(), 729)).length) / 2 // la ITV: lo de 2 años repartido
      : f.until && !f.var
        ? f.amt * fxOcc(f, TD(), addD(TD(), 364)).length
        : f.amt * (f.month ? 1 : f.every ? 12 / f.every : 12 * (f.days ? f.days.length : 1));
let txf = { q: '', cat: '', per: 'mes', t: '' };
/* Movimientos: 5 al principio; «Ver más» añade una tanda (10 en el móvil, 40 en el ordenador). Se vuelve a empezar al cambiar filtros o mes. */
let txN = 0,
  txK = '';
/* Todos / Gastos / Ingresos: en el ordenador va en la cabecera del panel (txs1), junto al título; en el móvil, con los filtros (txs2). */
const txSeg = c =>
  `<div class="seg ${c}">${[
    ['', 'Todos'],
    ['g', 'Gastos'],
    ['i', 'Ingresos']
  ]
    .map(([k, n]) => `<button class="${txf.t === k ? 'on' : ''}" data-a="txft" data-i="${k}">${n}</button>`)
    .join('')}</div>`;
function txMore(rows) {
  const step = matchMedia('(max-width:760px)').matches ? 10 : 40,
    k = JSON.stringify(txf) + finMonth();
  if (k !== txK || !txN) {
    txK = k;
    txN = 5;
  }
  const more = rows.length - txN;
  return (
    rows.slice(0, txN).join('') +
    (more > 0
      ? `<button class="morebtn" data-a="txm">${I('chevron-down')}Ver ${Math.min(step, more)} más${more > step ? ` <span class="mu">· Quedan ${more}</span>` : ''}</button>`
      : '')
  );
}

/* Desglose de una compra dividida dentro de una categoría: total y cada parte (la de esta categoría resaltada),
   para que se vea qué es tuyo y qué es encargo. */
const splitBreak = (o, c) =>
  `<div class="cdsp"><span class="cdsp0">Compra de ${eur(o.amt)}${S.tx.filter(y => isSplit(y) && mon(y.date) === mon(o.date) && concept(y) === concept(o)).length > 1 ? ` · ${fd(o.date)}` : ''}</span>${o.parts
    .map(
      p =>
        `<span class="cdsp1${!p.enc && p.cat === c ? ' on' : ''}"><i style="background:${col(p.cat)}"></i>${esc(p.cat)}${p.enc ? ` <span class="chip ok">${I('hand-coins', 'sm')} Encargo</span>` : ''}<b>${eur(+p.amt)}</b></span>`
    )
    .join('')}</div>`;
/* Fila de «Por concepto» (desglose del mes y del año). Si junta varios movimientos (r.L), al tocarla se despliegan debajo,
   del más nuevo al más antiguo, con su detalle (lo que va tras « · » en el concepto, o la nota); cada uno se abre al tocarlo. */
function cdRow(r, meta, extra = '') {
  const amt = v => (r.dev ? '+' : '') + eur(v),
    cab = `<span class="g">${esc(r.n)}<span class="meta">${meta}</span></span><b class="amt">${amt(Math.abs(r.s))}</b>`,
    cls = `row cdr${r.dev ? ' dev' : ''}`;
  if (r.L.length < 2) return `<div class="${cls}">${cab}${extra}</div>`;
  const det = x => {
    const d = String(x.desc || '').trim();
    return [d.startsWith(r.n) ? d.slice(r.n.length).replace(/^[\s·]+/, '') : d, txNote(x)].filter(Boolean).map(cap).join(' · ');
  };
  return `<div class="${cls} cdm"><button class="cdt" data-a="cdx" aria-expanded="false" title="Ver los ${r.L.length} movimientos">${cab}${I('chevron-down', 'sm')}</button><div class="cdl" hidden>${[
    ...r.L
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      x =>
        `<button data-a="etx" data-i="${x.id}" title="Abrir el movimiento"><span class="g">${fd(x.date)}${det(x) ? `<span class="mu">${esc(det(x))}</span>` : ''}</span><b>${amt(x.amt)}</b></button>`
    )
    .join('')}</div>${extra}</div>`;
}
/* Desglose de una categoría: por concepto, evolución de 6 meses y gastos recurrentes (para revisar bajas). */
/* sel: mes elegido tocando una barra (las 6 barras se mantienen; cambia el mes seleccionado y sus datos). */
function catDetail(c, sel) {
  const base = finMonth(),
    m = sel || base,
    // los encargos (enteros o la parte de un gasto dividido) no son gasto tuyo: no cuentan aquí
    L = TXP().filter(x => ((x.t === 'g' && !x.enc) || isDev(x)) && x.cat === c && mon(x.date) === m),
    sg = x => (x.t === 'g' ? x.amt : -x.amt),
    tot = L.reduce((a, x) => a + sg(x), 0),
    all = spent(m),
    lim = catLim(c);
  const g = {};
  L.forEach(x => {
    // Las devoluciones van en su propio grupo aunque compartan concepto con un gasto.
    const k = (x.t === 'i' ? 'i' : 'g') + nt(concept(x));
    const e = (g[k] = g[k] || { n: concept(x), dev: x.t === 'i', s: 0, c: 0, last: '', fx: false, bank: false, of: 0, ofs: [], L: [] });
    e.L.push(x);
    e.s += sg(x);
    e.c++;
    if (x.of) {
      e.of = x.of.amt;
      if (!e.ofs.includes(x.of)) e.ofs.push(x.of);
    }
    if (x.date > e.last) e.last = x.date;
    if (x.fid) e.fx = true;
    if (fromBank(x)) e.bank = true;
  });
  // Primero los gastos (de mayor a menor) y después las devoluciones (de mayor a menor).
  const rows = Object.values(g).sort((a, b) => a.dev - b.dev || Math.abs(b.s) - Math.abs(a.s)),
    gst = L.filter(x => x.t === 'g').reduce((a, x) => a + x.amt, 0),
    dvt = Math.round((gst - tot) * 100) / 100;
  const ms = [-5, -4, -3, -2, -1, 0].map(i => mAdd(base, i)),
    hv = ms.map(k =>
      Math.max(
        0,
        TXP()
          .filter(x => x.cat === c && mon(x.date) === k)
          .reduce((a, x) => a + gAmt(x), 0)
      )
    ),
    hmax = Math.max(1, ...hv);
  const rec = S.fixed
    .filter(f => f.t === 'g' && f.cat === c && fxLive(f) && !f.once)
    .map(f => ({ n: f.name, y: yearly(f), d: fxWhen(f) }))
    .sort((a, b) => b.y - a.y);
  const ry = rec.reduce((a, r) => a + r.y, 0);
  const o =
    modal(`<div class="cdw" style="--cc:${col(c)}"><h3 class="cdh">${tile(CI[c] || 'package', col(c))}<span>${esc(c)}<span class="mu">${mLabel(m)}</span></span></h3>
    <div class="cdk"><div><b>${eur(tot)}</b><span>${dvt > 0 ? 'Te ha costado' : m === MN(new Date()) ? 'Este mes' : 'En ' + MS[+m.slice(5)]}</span></div><div><b>${all ? Math.round((tot / all) * 100) : 0}%</b><span>De tu gasto</span></div><div><b>${L.length}</b><span>Movimientos</span></div></div>
    <button class="cdlim" data-lim>${I('target', 'sm')}<span>Límite al mes</span><b>${lim ? eur(lim) : 'Sin límite'}</b>${I('pencil', 'sm')}</button>
    <div class="hist">${ms.map((k, i) => `<button class="hb ${k === m ? 'on' : ''}" data-m="${k}" title="${mLabel(k)}: ${eur(hv[i])}" aria-label="Ver ${mLabel(k)}"><i style="height:${Math.max(3, (hv[i] / hmax) * 100)}%;background:${k === m ? col(c) : 'var(--bd2)'}"></i><span>${cap(MS[+k.slice(5)])}</span></button>`).join('')}</div>
    ${dvt > 0 ? `<div class="cdsum"><div><span>Gastado</span><b>${eur(gst)}</b></div><div class="ok"><span>Te han devuelto</span><b>− ${eur(dvt)}</b></div><div class="t"><span>Te ha costado a ti</span><b>${eur(tot)}</b></div></div>` : ''}
    <h4>Por concepto</h4>${rows.length ? rows.map(r => cdRow(r, `${r.c > 1 ? `<span class="mu">${r.c} veces</span>` : ''}${r.of ? `<span class="chip" title="Es solo una parte de un movimiento dividido">${I('split', 'sm')} Compra dividida</span>` : ''}<span class="mu">${fd(r.last)}</span>${r.fx ? `<span class="chip">${I('repeat', 'sm')} Fijo</span>` : ''}${r.dev ? `<span class="chip ok" title="Te devuelven parte de un gasto: resta de esta categoría">${I('arrow-down-left', 'sm')} Te devuelven</span>` : r.bank ? `<span class="chip">${I('landmark', 'sm')} Banco</span>` : ''}`, r.ofs.map(o => splitBreak(o, c)).join(''))).join('') : empty('Sin gastos este mes.')}
    ${rec.length ? `<h4>Recurrentes · ${eur(ry)}/año <span class="mu">(≈ ${eur(ry / 12)}/mes)</span></h4><div class="mu" style="margin-bottom:4px">¿Sigues usando todas? Dar de baja una te ahorra su coste anual.</div>${rec.map(r => `<div class="row cdr"><span class="g">${esc(r.n)}<span class="meta"><span class="mu">${r.d}</span></span></span><span class="amt">${eur(r.y)}<span class="mu">/año</span></span></div>`).join('')}` : ''}
    <div class="acts" style="margin-top:14px"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button><button class="btn" id="ok">${I('list-checks')} Ver movimientos</button></div></div>`);
  o.querySelector('[data-lim]').onclick = () =>
    CF(
      `Límite al mes para ${c} (€). Déjalo vacío si no quieres ponerle límite.`,
      v => {
        const a = v.trim() ? pnum(v) : 0;
        if (!(a >= 0)) toast('Importe no válido');
        else {
          const L = { ...(S.catLim || {}) };
          if (a) L[c] = a;
          else delete L[c];
          S.catLim = L;
          ch();
          toast(a ? 'Límite guardado' : 'Sin límite');
        }
        catDetail(c, m);
      },
      dec(lim || '')
    );
  o.querySelectorAll('.hb').forEach(
    b =>
      (b.onclick = () => {
        if (b.dataset.m !== m) catDetail(c, b.dataset.m);
      })
  );
  o.querySelector('#ok').onclick = () => {
    const n = new Date();
    finOff = +m.slice(0, 4) * 12 + +m.slice(5, 7) - (n.getFullYear() * 12 + n.getMonth() + 1);
    txf = { ...txf, cat: c, t: 'g', q: '' };
    o.remove();
    view = 'fin';
    render();
    const e = $('#txcard');
    if (e) e.scrollIntoView({ behavior: 'smooth' });
  };
}

/* Desglose de una categoría en un año (desde «Resumen del año»): total, mes a mes, comparado con el año anterior
   (mismo periodo) y por concepto. «Ver movimientos» abre la lista con esa categoría y ese año. */
function catYear(c, Y) {
  const now = new Date(),
    cur = Y === now.getFullYear(),
    md = cur ? TD().slice(5) : '12-31',
    inY = (x, y) => x.date.slice(0, 4) === String(y) && x.date.slice(5) <= md,
    L = TXP().filter(x => ((x.t === 'g' && !x.enc) || isDev(x)) && x.cat === c && inY(x, Y) && !x.ex),
    sg = x => (x.t === 'g' ? x.amt : -x.amt),
    tot = L.reduce((a, x) => a + sg(x), 0),
    sumY = y =>
      TXP()
        .filter(x => x.cat === c && inY(x, y))
        .reduce((a, x) => a + gAmt(x), 0),
    prev = sumY(Y - 1),
    first = S.tx.reduce((a, x) => (x.date < a ? x.date : a), TD()),
    cmp = first <= Y - 1 + '-01-31' && prev > 0,
    all = [...Array(cur ? now.getMonth() + 1 : 12)].reduce(
      (a, _, i) => a + spent(Y + '-' + p2(i + 1), cur && i === now.getMonth() ? now.getDate() : 31),
      0
    );
  const mv = [...Array(12)].map((_, i) =>
      Math.max(
        0,
        TXP()
          .filter(x => x.cat === c && mon(x.date) === Y + '-' + p2(i + 1) && inY(x, Y))
          .reduce((a, x) => a + gAmt(x), 0)
      )
    ),
    hmax = Math.max(1, ...mv),
    nm = cur ? now.getMonth() + 1 : 12;
  const g = {};
  L.forEach(x => {
    const k = (x.t === 'i' ? 'i' : 'g') + nt(concept(x));
    const e = (g[k] = g[k] || { n: concept(x), dev: x.t === 'i', s: 0, c: 0, last: '', fx: false, L: [] });
    e.L.push(x);
    e.s += sg(x);
    e.c++;
    if (x.date > e.last) e.last = x.date;
    if (x.fid) e.fx = true;
  });
  const rows = Object.values(g).sort((a, b) => a.dev - b.dev || Math.abs(b.s) - Math.abs(a.s)),
    rowH = rows.map(r =>
      cdRow(
        r,
        `${r.c > 1 ? `<span class="mu">${r.c} veces</span>` : ''}<span class="mu">${r.c > 1 ? '· ' : ''}Último: ${fd(r.last)}</span>${r.fx ? `<span class="chip">${I('repeat', 'sm')} Fijo</span>` : ''}${r.dev ? `<span class="chip ok">${I('arrow-down-left', 'sm')} Te devuelven</span>` : ''}`
      )
    );
  const d = cmp ? Math.round(((tot - prev) / prev) * 100) : null;
  const o =
    modal(`<div class="cdw" style="--cc:${col(c)}"><h3 class="cdh">${tile(CI[c] || 'package', col(c))}<span>${esc(c)}<span class="mu">${cur ? 'En lo que va de ' + Y : 'Año ' + Y}</span></span></h3>
    <div class="cdk"><div><b>${eurR(tot)}</b><span>${eur(tot / nm)}/mes</span></div><div><b>${all ? Math.round((tot / all) * 100) : 0}%</b><span>De tu gasto</span></div><div><b>${L.length}</b><span>Movimientos</span></div></div>
    ${cmp ? `<div class="mu" style="margin:-4px 0 10px">${d > 0 ? `<span class="wa">${I('trending-up', 'sm')} ${d} % más</span>` : d < 0 ? `<span class="ok">${I('trending-down', 'sm')} ${-d} % menos</span>` : 'Lo mismo'} que ${cur ? 'en lo mismo de ' : 'en '}${Y - 1} (${eur(prev)})</div>` : ''}
    <div class="hist yrh">${mv.map((v, i) => `<button class="hb${i < nm && v ? '' : ' off'}" data-m="${Y}-${p2(i + 1)}" title="${cap(mLabel(Y + '-' + p2(i + 1)))}: ${eur(v)}" aria-label="Ver ${mLabel(Y + '-' + p2(i + 1))}" ${i < nm ? '' : 'disabled'}><i style="height:${i < nm ? Math.max(v ? 3 : 0, (v / hmax) * 100) : 0}%;background:${col(c)}"></i><span>${MS[i + 1].slice(0, 1).toUpperCase()}</span></button>`).join('')}</div>
    <div class="mu" style="font-size:12px;margin:-4px 0 6px">Toca un mes para ver su detalle</div>
    <h4>Por concepto</h4>${rowH.length ? fold('cyr', rowH, 10) : empty('Sin gastos este año.')}
    <div class="acts" style="margin-top:14px"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button><button class="btn" id="ok">${I('list-checks')} Ver movimientos</button></div></div>`);
  o.querySelectorAll('.hb:not([disabled])').forEach(
    b =>
      (b.onclick = () => {
        const n = new Date(),
          m = b.dataset.m;
        o.remove();
        finOff = +m.slice(0, 4) * 12 + +m.slice(5, 7) - (n.getFullYear() * 12 + n.getMonth() + 1);
        render();
        catDetail(c, m);
      })
  );
  o.querySelector('#ok').onclick = () => {
    const n = new Date();
    finOff = cur ? 0 : Y * 12 + 12 - (n.getFullYear() * 12 + n.getMonth() + 1);
    txf = { ...txf, cat: c, t: 'g', q: '', per: 'anio' };
    o.remove();
    view = 'fin';
    render();
    const e = $('#txcard');
    if (e) e.scrollIntoView({ behavior: 'smooth' });
  };
}

/* Más recientes primero. El banco solo da la fecha (sin hora), así que dentro del mismo día se usa el orden de llegada:
   - del .xls o el PDF, el orden del archivo (viene del más nuevo al más antiguo, igual que en el banco);
   - del robot del banco, el último que llegó primero (los guarda del más antiguo al más nuevo). */
const txNewest = () => {
  const pos = new Map(S.tx.map((x, i) => [x.id, i])),
    file = x => !!(x.xls || x.card);
  return (a, b) => b.date.localeCompare(a.date) || (file(a) && file(b) ? pos.get(a.id) - pos.get(b.id) : pos.get(b.id) - pos.get(a.id));
};
/* Lista de movimientos con filtros (texto, categoría, periodo y tipo) */
function txListHTML() {
  // Cada movimiento sale en el mes en que llega; la nómina que llega desde el día 25 sale también en el mes siguiente,
  // que es al que cuenta (como en Ingresos): en el total de ingresos solo suma en ese. Al buscar por texto se mira en todos los meses.
  const m = finMonth(),
    q = nt(txf.q).trim(),
    qa = /^\s*\d+([.,]\d{1,2})?\s*€?\s*$/.test(txf.q) ? pnum(txf.q) : null,
    per = q ? 'todo' : txf.per,
    from = { mes: m, '3m': mAdd(m, -2), anio: m.slice(0, 4) + '-01', todo: '' }[per],
    to = per === 'todo' ? '9999' : per === 'anio' ? m.slice(0, 4) + '-12' : m;
  const L = S.tx
    .filter(
      x =>
        ((incMon(x) >= from && incMon(x) <= to) || (mon(x.date) >= from && mon(x.date) <= to)) &&
        (!txf.cat || txp(x).some(p => p.cat === txf.cat)) &&
        (!txf.t || x.t === txf.t) &&
        (!q ||
          nt((x.desc || x.cat) + ' ' + txNote(x)).includes(q) ||
          (qa != null &&
            txp(x)
              .concat(x)
              .some(p => Math.abs(p.amt - qa) < 0.005)))
    )
    .sort(txNewest());
  // Posible duplicado (mismo importe y tipo): uno apuntado a mano y otro del banco con hasta 3 días de diferencia (el banco suele
  // tardar 1-2 días), o dos a mano el mismo día con el mismo concepto. Dos que vienen los dos del banco son filas distintas: no se avisan.
  const dupG = {};
  S.tx.forEach(x => {
    const k = x.amt + '|' + x.t;
    (dupG[k] = dupG[k] || []).push(x);
  });
  const isDup = x =>
    !x.notDup &&
    (dupG[x.amt + '|' + x.t] || []).some(
      y =>
        y !== x &&
        !y.notDup &&
        (fromBank(x) !== fromBank(y)
          ? !x.efe && !y.efe && Math.abs(dd(x.date, y.date)) <= DUPD
          : !fromBank(x) && y.date === x.date && nt(x.desc || '') === nt(y.desc || ''))
    );
  // Mismo criterio que «Gastos»: no cuentan traspasos, extraordinarios ni encargos, y las devoluciones restan.
  // Una devolución enlazada va dentro de su compra (aunque llegara otro mes) y cuenta en el mes de la compra.
  const inL = new Set(L),
    hijas = new Map(L.filter(x => x.t === 'g').map(x => [x, devsOf(x)])),
    enPer = d => mon(d) >= from && mon(d) <= to,
    todos = [...new Set([...L, ...[...hijas.values()].flat()])];
  const g = todos
      .filter(x => !devP(x) || enPer(devP(x).date))
      .flatMap(txpM)
      .filter(p => !txf.cat || p.cat === txf.cat)
      .reduce((a, x) => a + gAmt(x), 0),
    i = L.filter(x => x.t === 'i' && x.cat !== NOCNT && !isDev(x) && !x.pdev && incMon(x) >= from && incMon(x) <= to).reduce(
      (a, x) => a + x.amt,
      0
    );
  const on = txf.q || txf.cat || txf.t || txf.per !== 'mes';
  let lastD = '';
  const rows = L.filter(x => !inL.has(devP(x))).map(x => {
    const h = x.date !== lastD ? `<div class="dh">${x.date === TD() ? 'Hoy' : fdc(x.date)}</div>` : '';
    lastD = x.date;
    const sp = isSplit(x),
      dp = devP(x),
      H = hijas.get(x) || [],
      ds = devSum(x, H),
      xc = dp ? txp(x)[0].cat : x.cat;
    return (
      h +
      `<div class="row txrow${sp || ds.n ? ' has-parts' : ''}">${sp ? tile('split') : tile(CI[xc] || 'package', col(xc))}<button class="g link txg" data-a="etx" data-i="${x.id}" title="Editar: categoría, nota, Facturas o eliminar"><span class="tt">${esc(x.desc || x.cat)}</span><span class="meta"><span class="mu">${sp ? 'Dividido en ' + x.parts.length : esc(xc)}</span>${ds.n ? `<span class="mu">· ${ds.n} ${ds.n === 1 ? 'devolución' : 'devoluciones'}</span>` : ''}${x.card ? `<span class="mu">· ${I('credit-card', 'sm')} Prepago</span>` : ''}${x.efe ? `<span class="mu" title="Pagado en efectivo">· ${I('banknote', 'sm')} Efectivo</span>` : ''}${txNote(x) ? `<span class="mu">· ${I('file-text', 'sm')} ${esc(cap(txNote(x)))}</span>` : ''}</span></button><span class="txr"><span class="txc">${ds.falta ? `<button class="chip wa" data-a="devf" data-i="${x.id}" title="Lo que te falta por cobrar de esta compra">${I('clock', 'sm')} Faltan ${eur(ds.falta)}</button>` : ''}${dp ? `<span class="chip ok" title="Resta de esta compra y no cuenta como ingreso">${I('arrow-down-left', 'sm')} De ${esc(cap(concept(dp)))}${mon(dp.date) !== mon(x.date) ? ' · Cuenta en ' + MS[+dp.date.slice(5, 7)] : ''}</span>` : isDev(x) ? `<span class="chip ok" title="Te devuelven parte de un gasto: resta de «${esc(x.cat)}» y no cuenta como ingreso">${I('arrow-down-left', 'sm')} Devolución</span>` : ''}${incMon(x) !== mon(x.date) ? `<span class="chip" title="Llegó a final de mes: cuenta como ingreso del mes siguiente">Cuenta para ${MS[+incMon(x).slice(5)]}</span>` : ''}${x.billId ? '<span class="chip">Factura</span>' : x.fid ? `<span class="chip">${I('repeat', 'sm')} Fijo</span>` : ''}${x.t !== 'g' || (sp && !x.ex) ? '' : x.enc && !sp ? `<button class="chip ok" data-a="txen" data-i="${x.id}" title="Encargo para otra persona: no cuenta como gasto tuyo · Toca para que cuente">${I('hand-coins', 'sm')} Encargo</button>` : x.ex ? `<button class="chip wa" data-a="txex" data-i="${x.id}" title="Se ve, pero no cuenta en el gasto del mes ni en las comparaciones · Toca para que cuente">${I('sparkles', 'sm')} Extraordinario</button>` : x.amt >= EXMIN && x.cat !== NOCNT && !x.fid && !x.billId ? `<button class="chip" data-a="txex" data-i="${x.id}" title="Marcar como gasto extraordinario: se verá, pero no contará en el gasto del mes ni en las comparaciones">¿Extraordinario?</button>` : ''}${isDup(x) ? `<button class="chip wa" data-a="nodup" data-i="${x.id}" title="Toca si no es un duplicado para quitar el aviso">${I('triangle-alert', 'sm')} ¿Duplicado?</button>` : ''}</span><span class="txb"><span class="amt ${x.t === 'i' ? 'ok' : 'neg'}">${x.t === 'i' ? '+' : '−'}${eur(x.amt)}</span>${ds.n || (sp && x.parts.some(p => p.enc)) ? `<span class="txmine">${ds.mio < 0 ? 'De más: ' + eur(-ds.mio) : 'Tuyo: ' + eur(ds.mio)}</span>` : ''}</span></span></div>${
        sp || ds.n
          ? `<div class="txparts">${(sp ? txp(x) : [])
              .map(
                (p, i) =>
                  `<button class="txpart${txf.cat && !p.enc && p.cat === txf.cat ? ' on' : ''}" data-a="etx" data-i="${x.id}" title="Parte del movimiento · Toca para cambiar la división"><i style="background:${col(p.cat)}"></i><span>${esc(p.cat)}${p.enc ? ` <span class="chip ok">${I('hand-coins', 'sm')} Encargo</span>` : ''}${partFx(x.parts[i]) ? ` <span class="chip">${I('repeat', 'sm')} ${esc(partFx(x.parts[i]))}</span>` : ''}</span><span class="amt mu">${eur(p.amt)}</span></button>`
              )
              .join(
                ''
              )}${H.map(y => `<button class="txpart" data-a="etx" data-i="${y.id}" title="Devolución de esta compra · Toca para verla">${I('arrow-down-left', 'sm ok')}<span class="txdv">${esc(devName(y))}</span><span class="amt ok">+${eur(y.amt)}</span></button>`).join('')}${x.t === 'g' && x.mano > 0 ? `<button class="txpart" data-a="devf" data-i="${x.id}" title="Te lo pagaron en efectivo · Toca para cambiarlo">${I('banknote', 'sm ok')}<span class="txdv">Pagado en mano</span><span class="amt ok">+${eur(x.mano)}</span></button>` : ''}</div>`
          : ''
      }`
    );
  });
  // Compras de otros meses a las que aún falta que te devuelvan algo: se recuerdan arriba en el mes en curso.
  const debe = finOff || on ? [] : S.tx.filter(x => x.mia != null && x.t === 'g' && !inL.has(x) && devSum(x).falta).sort(txNewest()),
    drow = debe
      .map(
        x =>
          `<div class="row">${tile(CI[x.cat] || 'package', col(x.cat))}<button class="g link txg" data-a="devf" data-i="${x.id}"><span class="tt">${esc(x.desc || x.cat)}</span><span class="meta"><span class="mu">${fd(x.date)} · ${eur(x.amt)}</span></span></button><span class="chip wa">${I('clock', 'sm')} Faltan ${eur(devSum(x).falta)}</span></div>`
      )
      .join('');
  const pl = finOff || on ? [] : pendList();
  const prow = pl
    .map(
      p =>
        `<div class="row is-pend">${tile('clock', 'var(--mu)')}<span class="g">${esc(cleanDesc(p.description))}<span class="meta"><span class="mu">${p.since ? 'Retenido desde ' + +p.since.slice(8) + ' ' + MS[+p.since.slice(5, 7)] : fd(p.booking_date)}</span><span class="chip wa">${I('clock', 'sm')} Pendiente en el banco</span></span></span><span class="amt ${p.amount > 0 ? 'ok' : 'neg'}">${p.amount > 0 ? '+' : '−'}${eur(Math.abs(p.amount))}</span></div>`
    )
    .join('');
  return (
    `<div class="txsum"><span>${todos.length} movimiento${todos.length === 1 ? '' : 's'}${q && txf.per !== 'todo' ? ' <span class="mu">· En todos los meses</span>' : ''}</span>${g > 0 ? `<b class="neg">−${eur(g)}</b>` : g < 0 ? `<b class="ok" title="Devoluciones: te devuelven parte de un gasto y restan de su categoría">+${eur(-g)} devuelto</b>` : ''}${i ? `<b class="ok">+${eur(i)}</b>` : ''}${on ? `<a href="#" data-a="txr">Quitar filtros</a>` : ''}</div>` +
    (prow ? `<div class="dh">Pendientes de confirmar · Se añadirán solos cuando el banco los cierre</div>${prow}` : '') +
    (finOff || on ? '' : devSugHTML()) +
    (drow ? `<div class="dh">Por cobrar de otros meses</div>${drow}` : '') +
    (rows.length ? txMore(rows) : empty('No hay movimientos con estos filtros.'))
  );
}
/* Pendientes del banco que no estén ya apuntados a mano o como fijo (mismo importe, ±4 días).
   Al final, lo retenido por el banco sin detalle (HELD, ver heldUpd en nube.js).
   Lo retenido sin detalle no trae fecha: se enseña «Retenido desde» el día siguiente a la última sincronización en la
   que el saldo cuadraba (S.held.at), que es cuando apareció; nunca después de la última sincronización. */
const heldSince = () => {
  const last = BANK && BANK.last_sync ? new Date(BANK.last_sync) : new Date(),
    ok = S.held && S.held.at ? new Date(S.held.at) : null,
    l = iso(last);
  if (!ok) return l;
  const d = addD(iso(ok), 1);
  return d < l ? d : l;
};
const pendList = () =>
  [
    ...PEND.map(p => (p.description === 'Retenido por el banco (sin detalle)' ? { ...p, since: heldSince() } : p)),
    ...(HELD < 0 && !PEND.length
      ? [
          {
            id: 'held',
            booking_date: heldSince(),
            since: heldSince(),
            amount: HELD,
            description: 'Retenido por el banco (sin detalle)'
          }
        ]
      : [])
  ].filter(
    p =>
      !S.tx.some(
        x =>
          !fromBank(x) &&
          x.t === (p.amount < 0 ? 'g' : 'i') &&
          Math.abs(x.amt - Math.abs(p.amount)) < 0.01 &&
          Math.abs(dd(x.date, p.booking_date)) <= 4
      )
  );
const txRefresh = () => {
  const e = $('#txlist');
  if (e) e.innerHTML = txListHTML();
};

/* Bandeja «Sin clasificar»: gastos en «Otros» (de cualquier mes) para ponerles categoría de uno en uno.
   También las devoluciones a las que una regla no pudo poner categoría (x.pdev).
   «Dejar en Otros» (x.keep) y «Encargo» (x.enc) los sacan de la bandeja. Sin pendientes, la tarjeta no se muestra. */
const sincL = () =>
  S.tx.filter(x => (x.t === 'g' || (x.pdev && !devP(x))) && x.cat === 'Otros' && !x.keep && !x.enc && !isSplit(x)).sort(txNewest());
function sincCard() {
  const L = sincL();
  if (!L.length) return '';
  return panel(
    'fin',
    'sinc',
    `${I('inbox')} Sin clasificar <span class="cnt">· ${L.length}</span>`,
    `<div class="mu" style="margin-bottom:8px">Gastos en «Otros» y devoluciones sin categoría. Elige su categoría (en un gasto, te propondrá crear una regla) o déjalos en «Otros».</div>` +
      fold(
        'sinc',
        L.map(
          x =>
            `<div class="row">${tile(CI.Otros || 'package', col('Otros'))}<span class="g">${esc(x.desc || 'Sin concepto')}<span class="meta"><span class="mu">${fd(x.date)}</span><select class="sel" data-a="txc" data-i="${x.id}" aria-label="Categoría">${opts(
              GCATS,
              x.cat
            )}</select><button class="chip" data-a="txk" data-i="${x.id}" title="Está bien en «Otros»: quitar de esta bandeja">Dejar en Otros</button>${x.pdev ? `<span class="chip ok" title="Te devuelven parte de un gasto: elige de qué categoría">${I('arrow-down-left', 'sm')} Devolución</span>` : `<button class="chip" data-a="txen" data-i="${x.id}" title="Compra para otra persona que te paga en mano: no cuenta como gasto tuyo">${I('hand-coins', 'sm')} Encargo</button>`}</span></span>${x.pdev ? `<span class="amt ok">+${eur(x.amt)}</span>` : `<span class="amt neg">−${eur(x.amt)}</span>`}</div>`
        ),
        5
      )
  );
}

/* Saldo de la cuenta: S.acct = {bal, d, seen, t}. Se apunta solo al importar el extracto de la cuenta (PDF o .xls) o a mano con el lápiz
   (t = cuándo). Si la sincronización con el banco ha traído un saldo real más nuevo (BANK.balance), se enseña ese tal cual. */
/* Saldo de hoy de la cuenta: {v, bank, d}; v = null si aún no hay ninguno. Lo usan la tarjeta del saldo y las metas de ahorro. */
function acctBal() {
  // Al saldo apuntado se le suman los movimientos de la cuenta que han llegado al panel después (banco o importados), sin la prepago ni los apuntes a mano.
  // Solo los de fecha posterior al saldo: los de ese mismo día o antes ya están dentro de él aunque lleguen más tarde.
  const a = S.acct;
  if (BANK && BANK.balance != null && BANK.balance_at && (!a || !a.t || new Date(BANK.balance_at).getTime() > a.t))
    return { v: +BANK.balance, bank: true, d: BANK.balance_at };
  if (!a) return { v: null };
  const later = new Set(a.seen != null ? S.bankSeen.slice(a.seen) : []),
    nx = S.tx.filter(x => (x.bank || x.xls) && !x.card && later.has(x.bank || x.xls) && x.date > a.d);
  return {
    v: Math.round((a.bal + nx.reduce((s, x) => s + (x.t === 'i' ? x.amt : -x.amt), 0)) * 100) / 100,
    d: nx.reduce((m, x) => (x.date > m ? x.date : m), a.d)
  };
}
/* Dibujos de fondo de los saldos (Finanzas e Inversiones), muy suaves, como en la cabecera de Mascotas. */
const finDeco = () =>
  `<span class="fdeco" aria-hidden="true">${I('coins')}<i>€</i>${I('piggy-bank')}${I('trending-up')}<i>€</i>${I('banknote')}</span>`;
/* Debajo del saldo: lo que quedará en la cuenta cuando se cobren las facturas que faltan este mes (nada si no falta ninguna). */
function acctFx(v) {
  const o = fxMonth(),
    f = Math.round((o.tot - o.paid) * 100) / 100;
  if (v === null || !(f > 0)) return '';
  const q = Math.round((v - f) * 100) / 100;
  return `<div class="acfx">${I('calendar-check', 'sm')}<span>Cuando pagues las facturas<small>${o.n === 1 ? 'Falta 1' : 'Faltan ' + o.n} este mes · ${money(eur(f))}</small></span><strong class="${q < 0 ? 'er' : ''}">${money(eur(q))}</strong></div>`;
}
function acctHTML() {
  const b = acctBal(),
    fx = acctFx(b.v),
    eye = `<button class="ib" data-a="money" aria-label="${showMoney ? 'Ocultar saldo' : 'Mostrar saldo'}" title="${showMoney ? 'Ocultar saldo' : 'Mostrar saldo'}">${I(showMoney ? 'eye' : 'eye-off')}</button>`;
  return (
    `<div class="acct ${showMoney ? '' : 'priv'}${fx ? ' cfx' : ''}">${finDeco()}<div class="k">${I('landmark')} Saldo de la cuenta <span class="bk">(Openbank)</span>${eye}<button class="ib" data-a="accedit" aria-label="Cambiar saldo" title="Cambiar saldo a mano">${I('pencil')}</button>${
      user && BANK && BANK.session_id
        ? `<button class="ib${bnowOn() ? ' spin' : ''}" data-a="bnow" aria-label="Actualizar banco" title="Actualizar banco ahora (no gasta las sincronizaciones automáticas)">${I('refresh-cw')}</button>`
        : ''
    }</div>` +
    (b.v === null
      ? `<b>—</b>`
      : `<b>${money(eur(b.v))}</b><span class="d">${bnowOn() ? 'Pidiendo al banco… (1-2 min)' : b.bank ? 'Del banco · ' + cap(ago(b.d)) : 'Actualizado a ' + fd(b.d)}</span>`) +
    fx +
    `</div>`
  );
}

/* Metas de ahorro: el saldo de la cuenta se reparte en «huchas» con nombre (no se mueve dinero de verdad).
   S.goals = [{id, n (nombre), obj (objetivo €), amt (apartado €), d ('AAAA-MM', mes objetivo; '' sin fecha), c (color), c0 (creada, AAAA-MM-DD), a0 (apartado al crearla)}].
   Lo que no está en ninguna meta sale como «Sin asignar». Con fecha: cuánto apartar al mes y si vas bien
   (lo apartado desde que se creó frente a lo que tocaría a estas alturas, en línea recta hasta la fecha). */
const GCOL = ['#2f9bff', '#3ccf82', '#f2b13d', '#9b6dff', '#ee8fb6', '#22c3b4', '#ff7a59'];
const mDiff = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));
function goalSt(g) {
  const td = TD(),
    left = Math.max(0, g.obj - g.amt);
  if (g.amt >= g.obj) return { k: 'ok', t: 'Conseguida', left, mo: 0 };
  if (!g.d) return { k: 'mu', t: 'Sin fecha', left, mo: 0 };
  const months = mDiff(td, g.d);
  if (months < 0) return { k: 'er', t: 'Fecha pasada', left, mo: 0 };
  const mo = left / Math.max(1, months),
    tot = Math.max(1, mDiff(g.c0 || td, g.d)),
    gone = Math.min(tot, Math.max(0, mDiff(g.c0 || td, td))),
    a0 = g.a0 || 0,
    want = a0 + ((g.obj - a0) * gone) / tot;
  return g.amt + 0.5 >= want ? { k: 'ok', t: 'Vas bien', left, mo } : { k: 'wa', t: 'Te retrasas', left, mo };
}
/* Icono de cada meta según su nombre (si no encaja ninguno, la diana). */
const GOAL_IC = [
  [/\b(viaje|vuelo|escapada|turismo)/, 'plane'],
  [/\b(vacacion|playa|verano)/, 'tree-palm'],
  [/\b(coche|auto|carnet|itv|seguro del coche)/, 'car'],
  [/\b(moto|bici)/, 'bike'],
  [/\b(casa|piso|hipoteca|entrada|alquiler|fianza|mudanza|hogar)/, 'house'],
  [/\b(mueble|sofa|cocina|reforma|obra|decoracion)/, 'sofa'],
  [/\b(emergencia|imprevisto|colchon|seguridad|fondo)/, 'umbrella'],
  [/\b(regalo|navidad|reyes|cumple)/, 'gift'],
  [/\b(boda|anillo|joya|aniversario)/, 'gem'],
  [/\b(estudio|curso|master|universidad|formacion|oposicion|idioma)/, 'graduation-cap'],
  [/\b(ordenador|portatil|pc|tablet|ipad)/, 'laptop'],
  [/\b(movil|telefono|iphone)/, 'smartphone'],
  [/\b(bebe|hijo|nacimiento)/, 'baby'],
  [/\b(mascota|perro|gato|veterinario)/, 'paw-print'],
  [/\b(salud|dentista|medico|gafas|tratamiento)/, 'heart-pulse'],
  [/\b(gimnasio|deporte)/, 'dumbbell'],
  [/\b(ahorro|hucha|inversion)/, 'piggy-bank'],
  [/\b(deuda|prestamo|credito|tarjeta)/, 'credit-card']
];
function goalsCard() {
  const L = S.goals,
    b = acctBal(),
    asg = L.reduce((s, g) => s + (+g.amt || 0), 0),
    free = b.v === null ? null : Math.round((b.v - asg) * 100) / 100;
  const rows = L.map(g => {
    const st = goalSt(g),
      p = g.obj > 0 ? Math.min(100, (g.amt / g.obj) * 100) : 0,
      when = g.d ? cap(mLabel(g.d)) : '';
    return `<div class="goal${st.t === 'Conseguida' ? ' done' : ''}" style="--gc:${g.c || 'var(--ac)'}"><div class="gt">${tile(pickIco(GOAL_IC, g.n, [0, 'target'])[1], g.c || 'var(--ac)')}<button class="link g" data-a="goaled" data-i="${g.id}" title="Editar meta"><b>${esc(g.n)}</b></button><span class="chip ${st.k}">${st.t}</span><button class="ib" data-a="goalmv" data-i="${g.id}" aria-label="Apartar o sacar dinero de «${esc(g.n)}»" title="Apartar o sacar">${I('arrow-left-right')}</button></div><div class="gbar" role="img" aria-label="${Math.round(p)} % de la meta"><i style="width:${p.toFixed(1)}%"></i></div><div class="gd"><span>${eur(g.amt)} de ${eur(g.obj)} · ${Math.round(p)} %</span><span>${when}${st.mo ? ' · Aparta ' + eur(Math.ceil(st.mo)) + '/mes' : ''}</span></div></div>`;
  });
  return panel(
    'fin',
    'metas',
    `${I('target')} Metas de ahorro <span class="cnt">· ${L.length}</span>`,
    (L.length
      ? `<div class="goals">${rows.join('')}</div>`
      : empty('Aún no hay metas. Crea una y apártale dinero del saldo de la cuenta.')) +
      `<div class="gfoot">${free === null ? '<span class="mu">Sin saldo de la cuenta todavía</span>' : free < 0 ? `<span class="er">Has apartado ${eur(-free)} más de lo que hay en la cuenta</span>` : `<span class="mu">Sin asignar: <b>${eur(free)}</b> de ${eur(b.v)}</span>`}<button class="btn sm" data-a="goaladd">${I('plus', 'sm')} Meta</button></div>`
  );
}

/* ---------- Resumen del año ----------
   Lo gastado (con el mismo criterio que «Gastos»: sin traspasos, extraordinarios ni encargos, y las devoluciones restan),
   lo ingresado y lo ahorrado en el año, mes a mes y por categoría, comparado con el mismo periodo del año anterior
   (solo si de ese periodo hay movimientos desde el principio). */
let yrOff = 0; // 0 = este año, -1 = el anterior…
/* Euros sin céntimos (para las cifras grandes del resumen, que en el móvil no caben). */
const eurR = n =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: S.cur || 'EUR', maximumFractionDigits: 0, useGrouping: 'always' }).format(
    n || 0
  );
function yearCard() {
  const now = new Date(),
    Y = now.getFullYear() + yrOff,
    cur = yrOff === 0,
    first = S.tx.reduce((a, x) => (x.date < a ? x.date : a), TD()),
    fy = +first.slice(0, 4);
  if (!S.tx.length) return '';
  const lastM = cur ? now.getMonth() + 1 : 12,
    md = cur ? TD().slice(5) : '12-31', // hasta qué día del año se cuenta (para comparar el mismo periodo)
    ms = y => [...Array(lastM)].map((_, i) => y + '-' + p2(i + 1)),
    spM = (y, m, i) => spent(m, cur && i === lastM - 1 ? now.getDate() : 31),
    G = ms(Y).map((m, i) => spM(Y, m, i)),
    P = ms(Y - 1).map((m, i) => spM(Y - 1, m, i)),
    P12 = [...Array(12)].map((_, i) => spent(Y - 1 + '-' + p2(i + 1))),
    tot = G.reduce((a, v) => a + v, 0),
    ptot = P.reduce((a, v) => a + v, 0),
    // Comparar solo si hay movimientos desde el principio del periodo del año anterior.
    cmp = first <= Y - 1 + '-01-31' && ptot > 0,
    inc = ms(Y).reduce((a, m) => a + income(m).reduce((b, x) => b + x.amt, 0), 0),
    sav = inc - tot + ms(Y).reduce((a, m) => a + ahoM(m), 0); // lo apartado en «Ahorro» cuenta como gastado, pero también como ahorrado
  const inY = (x, y) => x.date >= y + '-01-01' && x.date.slice(0, 4) === String(y) && x.date.slice(5) <= md,
    catsOf = y => {
      const o = {};
      TXP()
        .filter(x => inY(x, y) && gAmt(x))
        .forEach(x => (o[x.cat] = (o[x.cat] || 0) + gAmt(x)));
      return o;
    },
    C = catsOf(Y),
    PC = catsOf(Y - 1),
    cats = Object.entries(C)
      .filter(([, v]) => v > 0.005)
      .sort((a, b) => b[1] - a[1]),
    cs = cats.reduce((a, c) => a + c[1], 0) || 1,
    mx = Math.max(1, ...cats.map(c => c[1]));
  // Meses con movimientos (el primer año puede empezar a mitad) para la media.
  const live = G.map((v, i) => [v, ms(Y)[i]]).filter(([, m]) => m >= first.slice(0, 7)),
    avg = live.length ? live.reduce((a, [v]) => a + v, 0) / live.length : 0,
    full = live.filter(([, m]) => !cur || m < MN(now)),
    hi = full.length ? full.reduce((a, b) => (b[0] > a[0] ? b : a)) : null,
    lo = full.length ? full.reduce((a, b) => (b[0] < a[0] ? b : a)) : null;
  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : 0),
    delta = (a, b, up = 'wa') => {
      const d = pct(a, b);
      return `<span class="yrd ${d > 0 ? up : d < 0 ? (up === 'wa' ? 'ok' : 'wa') : ''}">${I(d > 0 ? 'trending-up' : d < 0 ? 'trending-down' : 'minus', 'sm')} ${d > 0 ? '+' : ''}${d} %</span>`;
    };
  const per = cur ? `del 1 de enero al ${fd(TD())}` : 'todo el año';
  const ex = S.tx.filter(x => x.ex && x.t === 'g' && x.date.slice(0, 4) === String(Y) && x.date.slice(5) <= md);
  const bmx = Math.max(1, ...G, ...(cmp ? P12 : []));
  const bars = [...Array(12)]
    .map((_, i) => {
      const m = Y + '-' + p2(i + 1),
        v = i < lastM ? G[i] : null,
        pv = cmp ? P12[i] : 0,
        tip = `${cap(mLabel(m))}: ${v == null ? 'aún no ha llegado' : eur(v)}${cmp ? ` · ${Y - 1}: ${eur(pv)}` : ''}`;
      return `<div class="yrb${cur && i === lastM - 1 ? ' on' : ''}${hi && hi[1] === m ? ' hi' : ''}" title="${tip}" aria-label="${tip}"><div class="tr">${cmp ? `<i class="pv" style="height:${((pv / bmx) * 100).toFixed(1)}%"></i>` : ''}${v != null ? `<i style="height:${Math.max(v ? 2 : 0, (v / bmx) * 100).toFixed(1)}%"></i>` : ''}</div><em>${MS[i + 1].slice(0, 1).toUpperCase()}</em></div>`;
    })
    .join('');
  const rows = cats.map(([c, v]) => {
    const pv = PC[c] || 0;
    return `<button class="yrc" data-a="cy" data-i="${esc(c)}" data-y="${Y}" title="Ver el detalle de ${esc(c)} en ${Y}">${tile(CI[c] || 'package', col(c))}<span class="g"><span>${c}</span><span class="mu">${Math.round((v / cs) * 100)} % del gasto · ${eur(v / Math.max(1, live.length))}/mes</span></span><span class="yrv"><b>${eur(v)}</b>${cmp ? (pv ? delta(v, pv) : '<span class="yrd mu">Nuevo</span>') : ''}</span>${I('chevron-right', 'cr')}<div class="bar"><div style="width:${((v / mx) * 100).toFixed(1)}%;background:${col(c)}"></div></div></button>`;
  });
  const hdr = `<div class="calh"><button class="ib" data-a="yr" data-i="-1" aria-label="Año anterior" ${Y <= fy ? 'disabled style="opacity:.4"' : ''}>${I('chevron-left')}</button><b>${Y}</b><button class="ib" data-a="yr" data-i="1" aria-label="Año siguiente" ${cur ? 'disabled style="opacity:.4"' : ''}>${I('chevron-right')}</button></div>`;
  return panel(
    'fin',
    'anio',
    `${I('calendar-days')} Resumen del año`,
    hdr +
      `<div class="mu yrp">${cap(per)}${cmp ? ` · Comparado con lo mismo de ${Y - 1}` : Y - 1 >= fy ? ` · Sin datos completos de ${Y - 1} para comparar` : ''}</div>
    <div class="yrk"><div><span class="mu">Gastado</span><b>${eurR(tot)}</b>${cmp ? delta(tot, ptot) : ''}</div><div><span class="mu">Ingresado</span><b class="ok">${eurR(inc)}</b></div><div><span class="mu">Ahorrado</span><b class="${sav < 0 ? 'er' : 'ok'}">${eurR(sav)}</b>${inc > 0 ? `<span class="mu">${Math.round((sav / inc) * 100)} % de lo ingresado</span>` : ''}</div></div>
    <div class="yrbars" role="img" aria-label="Gasto de cada mes de ${Y}">${bars}</div>
    <div class="yrl"><span><i></i>${Y}</span>${cmp ? `<span><i class="pv"></i>${Y - 1}</span>` : ''}</div>
    <div class="yrs"><span>Media al mes <b>${eur(avg)}</b></span>${hi && full.length > 1 ? `<span>Mes más caro <b>${MS[+hi[1].slice(5)]} · ${eur(hi[0])}</b></span><span>Más barato <b>${MS[+lo[1].slice(5)]} · ${eur(lo[0])}</b></span>` : ''}</div>
    ${rows.length ? `<div class="yrcs">${fold('yrc', rows, 6)}</div>` : '<div class="mu">Sin gastos este año.</div>'}
    ${ex.length ? `<div class="mu yrx">${I('sparkles', 'sm')} No cuentan ${ex.length} gasto${ex.length === 1 ? '' : 's'} extraordinario${ex.length === 1 ? '' : 's'} (${eur(ex.reduce((a, x) => a + x.amt, 0))})</div>` : ''}`,
    'wide'
  );
}

/* ---------- Tu ahorro mes a mes ----------
   Cada mes: lo que entró, lo que se gastó (fijos + día a día; sin traspasos ni extraordinarios), lo ahorrado (la diferencia),
   lo apartado (movimientos con la categoría «Ahorro») y si se cumplió el tope de ese mes
   (S.topeH guarda el tope de cada mes al cambiarlo; un mes sin apunte usa el último anterior).
   Arriba: ahorrado en los últimos 12 meses cerrados (y en el año), apartado en «Ahorro» en esos 12 meses, saldo de la cuenta
   de ahorro con sus intereses y racha de meses dentro del tope.
   El ahorro que trae el banco de la cuenta de ahorro no se usa aquí: mezcla dinero movido entre cuentas de ahorro.
   Si el panel «Plan de ahorro» (Inversiones) está oculto, no se muestra nada del tope. */
/* Lo puesto en la categoría «Ahorro» un mes (menos lo que vuelva de ella): aquí cuenta como ahorrado, no como gasto. */
const ahoM = (m, soloDia) =>
  TXP()
    .filter(x => x.cat === AHO && mon(x.date) === m && !(soloDia && isFixTx(x)))
    .reduce((a, x) => a + gAmt(x), 0);
const topeOf = m => {
  const k = Object.keys(S.topeH || {})
    .filter(x => x <= m)
    .sort()
    .pop();
  return k ? S.topeH[k] : null;
};
function savHistCard() {
  if (!S.tx.length) return '';
  const now = new Date(),
    cm = MN(now),
    first = S.tx.reduce((a, x) => (x.date < a ? x.date : a), TD()).slice(0, 7),
    ms = [...Array(12)].map((_, i) => mAdd(cm, i - 11)).filter(m => m >= first),
    planOn = !((S.hidP || {}).inv || []).includes('plan'), // con «Plan de ahorro» (en Inversiones) oculto no se usa el tope
    allT = Object.values(SAVTS).flat(), // todas las cuentas de ahorro juntas
    R = ms.map(m => {
      const inc = income(m).reduce((a, x) => a + x.amt, 0),
        aho = ahoM(m),
        sp = Math.max(0, spent(m) - aho),
        tp = planOn ? topeOf(m) : null,
        sv = Math.max(0, spentVar(m) - ahoM(m, 1)),
        sent = aho;
      return { m, inc, sp, sav: inc - sp, tp, sv, ok: tp == null ? null : sv <= tp, sent, cur: m === cm };
    });
  const yr = String(now.getFullYear()),
    savY = R.filter(r => r.m.startsWith(yr) && !r.cur).reduce((a, r) => a + r.sav, 0),
    m12 = [...Array(12)].map((_, i) => mAdd(cm, i - 12)).filter(m => m >= first), // últimos 12 meses cerrados
    sav12 = m12.reduce((a, m) => a + income(m).reduce((b, x) => b + x.amt, 0) - Math.max(0, spent(m) - ahoM(m)), 0),
    aho12 = m12.reduce((a, m) => a + ahoM(m), 0),
    intT = allT.filter(t => t.kind === 'interes').reduce((a, t) => a + t.amt, 0),
    balL = SAV_ACCS.map(x => savNowOf(x.id)).filter(v => v != null),
    bal = balL.length ? balL.reduce((a, v) => a + v, 0) : null,
    T = R.filter(r => r.ok != null && !r.cur);
  let racha = 0;
  for (let i = T.length - 1; i >= 0 && T[i].ok; i--) racha++;
  const mx = Math.max(1, ...R.map(r => Math.abs(r.sav)));
  const bars = R.map(r => {
    const h = ((Math.abs(r.sav) / mx) * 100).toFixed(1),
      tip = `${cap(mLabel(r.m))}${r.cur ? ' (en curso)' : ''}: ahorrado ${eur(r.sav)}${r.sent ? ` · Apartado en «Ahorro» ${eur(r.sent)}` : ''}`;
    return `<div class="ahb${r.cur ? ' on' : ''}${r.sav < 0 ? ' neg' : ''}" title="${tip}" aria-label="${tip}"><div class="tr"><i style="height:${r.sav ? Math.max(3, h) : 0}%"></i></div><em>${MS[+r.m.slice(5)].slice(0, 1).toUpperCase()}</em></div>`;
  }).join('');
  const rows = [...R]
    .reverse()
    .map(
      r =>
        `<div class="ahr${r.cur ? ' cur' : ''}" title="Entró ${eur(r.inc)} · Gastado ${eur(r.sp)}"><span class="g"><b>${cap(new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date(r.m + '-01T00:00')))}${r.m.startsWith(yr) ? '' : ' ' + r.m.slice(0, 4)}</b>${r.cur ? '<span class="mu">En curso</span>' : ''}</span><span class="ahv"><b class="${r.sav < 0 ? 'er' : 'ok'}">${r.sav >= 0 ? '+' : ''}${eurR(r.sav)}</b>${r.sent ? `<span class="mu">${I('piggy-bank', 'sm')} ${r.sent >= 0 ? '' : '−'}${eurR(Math.abs(r.sent))}</span>` : ''}</span>${r.ok == null ? '<span></span>' : r.cur ? `<span class="chip" title="Tope de este mes">Tope ${eurR(r.tp)}</span>` : r.ok ? `<span class="chip ok" title="Gastaste ${eur(r.sv)} de ${eur(r.tp)} (sin fijos)">${I('check', 'sm')} Tope</span>` : `<span class="chip er" title="Gastaste ${eur(r.sv)} de ${eur(r.tp)} (sin fijos)">+${eur(r.sv - r.tp)}</span>`}</div>`
    );
  return panel(
    'fin',
    'ahist',
    `${I('piggy-bank')} Tu ahorro mes a mes`,
    `<div class="ahk"><div title="Lo que entró menos lo que gastaste en los últimos 12 meses cerrados"><span class="mu">Ahorrado en 12 meses</span><b class="${sav12 < 0 ? 'er' : 'ok'}">${eurR(sav12)}</b><small>En ${yr}: ${eurR(savY)}</small></div><div title="Movimientos con la categoría «Ahorro» en los últimos 12 meses cerrados"><span class="mu">Apartado en Ahorro</span><b>${eurR(aho12)}</b><small>En 12 meses</small></div>${bal != null ? `<div><span class="mu">${balL.length > 1 ? 'Cuentas de ahorro' : 'Cuenta de ahorro'}</span><b>${eurR(bal)}</b><small>${intT ? `+${eur(intT)} intereses` : ''}</small></div>` : ''}${!planOn ? '' : T.length ? `<div><span class="mu">Racha en el tope</span><b>${racha} ${racha === 1 ? 'mes' : 'meses'}</b><small>${T.filter(r => r.ok).length}/${T.length} cumplidos</small></div>` : `<div><span class="mu">Racha en el tope</span><b>—</b><small>Desde este mes</small></div>`}</div>
    <div class="ahbars" role="img" aria-label="Ahorrado cada mes" style="grid-template-columns:repeat(${R.length},minmax(0,1fr))">${bars}</div>
    <div class="ahrs">${fold('ahr', rows, 3)}</div>`,
    'wide'
  );
}
/* ---------- Plan de ahorro ----------
   Lo que entra en el mes se reparte en tres: pagos fijos (los de Facturas, calculados solos), el gasto del día a día
   («Para gastar», S.planTope, que pone ella; aparte del Tope mensual) y el ahorro (lo que sobra). Arriba, el reparto; debajo, cómo va el gasto del día a día
   frente al tope (lo que queda, cuánto se puede gastar al día y a qué ritmo va) y lo que se ahorrará de verdad a este ritmo. */
let planSim = null; // tope mientras se mueve la barra (aún sin guardar)
function planData() {
  const now = new Date(),
    m = MN(now),
    day = now.getDate(),
    dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate(),
    fx = fxMonth(),
    incReal = income(m).reduce((a, x) => a + x.amt, 0),
    // Ingresos previstos en Facturas (la nómina) por si aún no ha llegado; si no hay, lo que entró el mes pasado.
    incPrev = S.fixed
      .filter(f => f.t === 'i' && fxLive(f))
      .reduce((a, f) => a + (f.var ? f.amt : fxOcc(f, m + '-01', m + '-31').length * f.amt), 0),
    inc = Math.max(incReal, incPrev) || income(mAdd(m, -1)).reduce((a, x) => a + x.amt, 0),
    tope = planSim != null ? planSim : S.planTope || 0,
    sv = Math.max(0, spentVar(m) - ahoM(m, 1)),
    left = tope - sv,
    daysLeft = dim - day + 1,
    proj = day >= 5 ? (sv / day) * dim : null,
    sav = inc - fx.tot - tope,
    savReal = inc - fx.tot - Math.max(sv, proj != null ? proj : sv),
    sent = S.tx.filter(x => x.t === 'g' && (x.cat === NOCNT || x.cat === AHO) && mon(x.date) === m).reduce((a, x) => a + x.amt, 0);
  return { m, day, dim, fx, inc, incReal, tope, sv, left, daysLeft, proj, sav, savReal, sent };
}
function planBody() {
  const d = planData(),
    { inc, fx, tope, sv, left, daysLeft, proj, sav } = d,
    base = Math.max(inc, fx.tot + tope, 1),
    w = v => ((Math.max(0, v) / base) * 100).toFixed(2),
    pc = tope ? (sv / tope) * 100 : 0,
    st = pc >= 100 ? 'er' : pc >= 80 ? 'wa' : 'ok',
    ideal = tope ? Math.min(100, (d.day / d.dim) * 100) : 0;
  const ritmo =
    !tope || proj == null
      ? ''
      : proj > tope
        ? `<div class="plr wa">${I('trending-up', 'sm')} A este ritmo te pasarás <b>${eurR(proj - tope)}</b></div>`
        : `<div class="plr ok">${I('circle-check', 'sm')} Vas bien de ritmo</div>`;
  const top = `<div class="plbar" role="img" aria-label="Reparto: fijos ${eur(fx.tot)}, gasto ${eur(tope)}, ahorro ${eur(sav)}"><i class="fx" style="width:${w(fx.tot)}%"></i><i class="gv" style="width:${w(tope)}%"></i><i class="sv" style="width:${w(sav)}%"></i></div>
  <div class="plk">
    <div class="fx"><span><i></i>Fijos</span><b>${eur(fx.tot)}</b><small>${fx.pz > 0.005 ? `${eurR(fx.pz)} de plazos · ` : ''}${fx.tot - fx.paid > 0.005 ? `Faltan ${eurR(fx.tot - fx.paid)}` : 'Todo pagado'}</small></div>
    <div class="gv"><span><i></i>Para gastar</span><b>${eur(tope)}</b><small><a href="#" data-a="ptope">Cambiar ${I('pencil', 'sm')}</a></small></div>
    <div class="sv"><span><i></i>Ahorro</span><b class="${sav < 0 ? 'er' : ''}">${eur(sav)}</b><small>${inc ? `${Math.round((sav / inc) * 100)} % de lo que entra` : 'Sin ingresos'}</small></div>
  </div>
`;
  const rest = `${sav < 0 ? `<div class="plr er">${I('triangle-alert', 'sm')} Gastarías más de lo que entra</div>` : ''}
  <div class="plg">
    <div class="plgh"><span class="mu">Gastado del tope</span><span class="mu">${tope ? `${Math.round(pc)} %` : ''}</span></div>
    <div class="plgv"><b class="${st}">${eur(sv)}</b><span class="mu">de ${eur(tope)}</span></div>
    ${tope ? `<div class="plp ${st}" role="progressbar" aria-valuenow="${Math.round(pc)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.min(100, pc).toFixed(1)}%"></i><em style="left:${ideal.toFixed(1)}%" title="Donde deberías ir hoy para llegar justa a fin de mes"></em></div>` : ''}
    ${tope ? (left >= 0 ? `<div class="plq">Te quedan <b>${eur(left)}</b> · <b>${eur(left / daysLeft)}</b>/día</div>` : `<div class="plq er">Te has pasado <b>${eur(-left)}</b></div>`) : '<div class="mu">Pon cuánto quieres gastar este mes para empezar.</div>'}
    ${ritmo}
  </div>
  <div class="pls"><span>Ahorrarás a este ritmo <b class="${d.savReal < 0 ? 'er' : 'ok'}">${eur(d.savReal)}</b></span>${d.sent ? `<span>Ya enviado <b>${eur(d.sent)}</b></span>` : ''}</div>`;
  return { top, rest, tope };
}
/* Al mover la barra del tope: se repinta solo el plan (sin perder el dedo en la barra). */
function planRefresh() {
  const t = document.getElementById('pltop'),
    r = document.getElementById('plrest');
  if (!t || !r) return;
  const b = planBody();
  t.innerHTML = b.top;
  r.innerHTML = b.rest;
}
const planCard = () => {
  const b = planBody();
  return panel(
    'inv',
    'plan',
    `${I('target')} Plan de ahorro <span class="cnt">· ${cap(new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(new Date()))}</span>`,
    `<div id="pltop">${b.top}</div><label class="plsl"><span>Mueve para ver cuánto ahorras</span><input id="plr" type="range" min="0" max="${Math.max(1000, Math.ceil(b.tope / 50) * 50)}" step="25" value="${b.tope}" aria-label="Tope de gasto del mes"></label><div id="plrest">${b.rest}</div>`,
    'wide'
  );
};

function vFin() {
  const now = new Date(),
    m = MN(new Date(now.getFullYear(), now.getMonth() + finOff, 1)),
    inc = income(m).reduce((a, x) => a + x.amt, 0),
    sp = spent(m);
  const ml = mLabel(m);
  return `<div class="hdr finh"><div><h2>Finanzas</h2><div class="sub help">${user && BANK && BANK.session_id ? `${I('landmark', 'sm')} Conectado al banco · ${cap(ago(BANK.last_sync))}` : 'Movimientos manuales, fijos e importados'}</div></div><div class="hact"><button class="btn ghost sm ico" data-a="fm" data-i="-1" aria-label="Mes anterior">${I('chevron-left')}</button><b style="min-width:130px;text-align:center">${ml}</b><button class="btn ghost sm ico" data-a="fm" data-i="1" aria-label="Mes siguiente" ${finOff >= 0 ? 'disabled style="opacity:.4"' : ''}>${I('chevron-right')}</button></div></div>
  <div class="fintop">${acctHTML()}
  <div class="fin3">${[
    ['Ingresos', 'arrow-up-right', '--ok', inc, 'ok'],
    ['Gastos', 'arrow-down-left', '--er', sp, ''],
    ['Balance', 'scale', '--ac', inc - sp, inc - sp < 0 ? 'er' : 'ok']
  ]
    .map(
      ([k, ic, c, v, cl]) =>
        `<div style="--c:var(${c})"><span class="k"><span class="hico">${I(ic)}</span>${k}</span><span class="v ${cl}">${eur(v)}</span></div>`
    )
    .join('')}</div></div>
  ${(() => {
    const C = {
      gasto: panel(
        'fin',
        'gasto',
        `${I('wallet')} Gasto del mes <span class="cnt">· ${cap(MESES[+m.slice(5) - 1])}</span>`,
        gastoBody(m),
        'wide'
      ),
      mov: panel(
        'fin',
        'mov',
        `${I('list-checks')} Movimientos <button class="btn sm movadd" data-a="nx" aria-label="Añadir movimiento" title="Añadir movimiento">${I('plus', 'sm')} Añadir</button>${txSeg('txs1')}`,
        `<span id="txcard"></span>
    <div class="txf"><input id="txq" class="in" type="search" placeholder="Buscar concepto, nota o importe…" value="${esc(txf.q)}" aria-label="Buscar en movimientos"><select class="in" data-a="txfc" aria-label="Categoría"><option value="">Categorías</option>${CATS.map(c => `<option ${txf.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select><select class="in" data-a="txfp" aria-label="Periodo">${(() => {
      const ms = [...new Set([...Array(3)].map((_, j) => MN(new Date(now.getFullYear(), now.getMonth() - j, 1))).concat(m))]
        .sort()
        .reverse();
      return (
        ms.map(x => `<option value="m:${x}" ${txf.per === 'mes' && x === m ? 'selected' : ''}>${mCorto(x)}</option>`).join('') +
        [
          ['3m', 'Último trimestre'],
          ['anio', 'Año ' + m.slice(0, 4)],
          ['todo', 'Todo']
        ]
          .map(([k, n]) => `<option value="${k}" ${txf.per === k ? 'selected' : ''}>${n}</option>`)
          .join('')
      );
    })()}</select>${txSeg('txs2')}</div>
    <div id="txlist">${txListHTML()}</div>`,
        'wide'
      ),
      reglas: rulesCard(),
      sinc: sincCard(),
      metas: goalsCard()
    };
    // La tarjeta del banco (última sincronización…) solo está en Ajustes.
    VIS.fin = ord(
      'fin',
      FIN.filter(k => C[k])
    );
    return `<div class="grid">${VIS.fin.map(k => C[k]).join('')}</div>`;
  })()}`;
}

/* Pestaña «Resumen»: lo que se mira de vez en cuando (ahorro mes a mes y resumen del año). */
function vRes() {
  const C = { ahist: savHistCard(), anio: yearCard() };
  VIS.res = ord(
    'res',
    ['ahist', 'anio'].filter(k => C[k])
  );
  return `<div class="hdr"><div><h2>Resumen</h2><div class="sub help">Tu ahorro y el año, para mirarlo de vez en cuando</div></div></div>
  <div class="grid">${VIS.res.map(k => C[k]).join('') || empty('Aún no hay movimientos.')}</div>`;
}
