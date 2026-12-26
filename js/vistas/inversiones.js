'use strict';
/* Sección «Inversiones»: las cuentas de ahorro (una pestaña por cuenta), lo que rinden y cuánto ganarías. */
/* Cuentas de ahorro, cada una en su panel (se pueden ocultar como los demás), con su conexión del banco (bank_connections).
   Los ajustes y apuntes a mano de Trade Republic siguen en S.sav (como antes) y los de las demás en S.savx[id].
   panel: clave del panel. def: ajustes de partida de esa cuenta (su interés y hasta cuándo está garantizado, fixTo),
   que se usan mientras no se cambien con el lápiz. */
const SAV_ACCS = [
  {
    id: 'bankinter',
    panel: 'bankinter',
    name: 'Bankinter',
    col: '#ff7a1a', // icono del panel en naranja
    pay: 11, // cobra los intereses cada mes el día en que se abrió (el 11), no el día 1
    def: { name: 'Bankinter', rate: 2.96, tax: SAV_TAX, fixTo: '2027-12-16', snaps: [] }
  },
  { id: 'trade-republic', panel: 'ahorro', name: 'Trade Republic' }
];
let savTab = 'trade-republic'; // cuenta con la que se está calculando (savUse)
const savAcc = k => SAV_ACCS.find(a => a.id === k) || SAV_ACCS[SAV_ACCS.length - 1];
const savGet = (k = savTab) =>
  (k === 'trade-republic' ? S.sav : (S.savx || {})[k]) || (savAcc(k).def ? JSON.parse(JSON.stringify(savAcc(k).def)) : null);
function savSet(v, k = savTab) {
  if (k === 'trade-republic') return (S.sav = v);
  const o = { ...(S.savx || {}) };
  if (v) o[k] = v;
  else delete o[k];
  S.savx = o;
}
/* Día del mes en que la cuenta cobra los intereses (1 si no se dice otro) y comienzo del periodo que incluye el día d. */
const savPay = (k = savTab) => savAcc(k).pay || 1;
const savPer = (d, P = savPay()) => {
  const s = d.slice(0, 8) + String(P).padStart(2, '0');
  return d >= s ? s : addM(s, -1);
};
/* Cuenta con la que se calcula: SAVC, SAVD y SAVT pasan a ser los de esa cuenta. */
function savUse(k) {
  savTab = k;
  SAVC = SAVCS[k] || null;
  SAVD = SAVDS[k] || [];
  SAVT = SAVTS[k] || [];
}
/* La cuenta principal (la de más saldo hoy): con ella se calcula «¿Cuánto ganarías?». */
function savMain() {
  const best = SAV_ACCS.map(a => [a.id, savNowOf(a.id)])
    .filter(([, b]) => b != null)
    .sort((x, y) => y[1] - x[1])[0];
  return best ? best[0] : SAV_ACCS[0].id;
}
/* Saldo de hoy de una cuenta (el estimado, como en su pestaña) o null si no tiene ajustes ni apuntes. */
function savNowOf(k) {
  const was = savTab;
  savUse(k);
  const st = savGet() && savStats(),
    v = st ? st.now : SAVD.length ? SAVD[SAVD.length - 1].bal : null; // conectada pero aún sin configurar: el del banco
  savUse(was);
  return v;
}
/* Cuenta de ahorro (p. ej. una cuenta remunerada): aparte de los gastos, solo para consultar.
   S.sav = {name, rate (% anual bruto), tax (% de impuestos sobre intereses), snaps:[{id, d, bal, dep}]}
   y, si el banco avisa de un cambio, rate2 (% nuevo) y from2 (fecha desde la que se aplica).
   Cada apunte es el saldo en una fecha; dep = dinero que metiste (+) o sacaste (−) ese día.
   Lo ganado es el saldo menos lo aportado, así que los intereses netos salen solos. */
/* Estimación como la calcula la cuenta: interés diario (saldo × % anual / 365) que se acumula durante el mes;
   el día de cobro (el 1, o el que diga la cuenta con «pay») se abona lo del mes anterior menos los impuestos (redondeados al céntimo). Se parte del último saldo real apuntado.
   El primer mes cuenta desde el día del primer apunte (apertura); los demás, desde el día de cobro. */
/* Apuntes con los que se calcula Inversiones: los manuales anteriores al primer saldo automático (savings_daily) y,
   desde ahí, el último saldo automático de cada mes (el del mes en curso es el más reciente). Las aportaciones y
   retiradas que trae el banco (savings_tx) se suman al apunte siguiente; los intereses no, porque son lo ganado.
   Si no hay apuntes a mano, se empieza por el primer saldo automático, que cuenta como aportado. Los automáticos llevan auto: true. */
function savSnaps(manual = (savGet() && savGet().snaps) || [], daily = SAVD, tx = SAVT) {
  const M = [...manual].sort((a, b) => a.d.localeCompare(b.d));
  if (!daily.length) return M;
  const D = [...daily].sort((a, b) => a.d.localeCompare(b.d)),
    a0 = D[0].d,
    out = M.filter(x => x.d < a0),
    last = {};
  D.forEach(x => (last[x.d.slice(0, 7)] = x));
  const moves = tx.filter(t => t.kind === 'aporte' || t.kind === 'retirada'),
    L = Object.values(last);
  // Sin apuntes a mano se empieza por el primer día automático (como si fuera la apertura).
  if (!out.length && L[0] !== D[0]) L.unshift(D[0]);
  let prev = out.length ? out[out.length - 1].d : null;
  L.forEach(x => {
    const mv = prev === null ? [] : moves.filter(t => t.d > prev && t.d <= x.d),
      dep = prev === null ? x.bal : mv.reduce((a, t) => a + t.amt, 0);
    out.push({ id: 'auto:' + x.d, d: x.d, bal: x.bal, dep: Math.round(dep * 100) / 100, auto: true, mv });
    prev = x.d;
  });
  return out;
}
/* Filas de «Apuntes», de la más reciente a la más antigua: cada aportación o retirada del banco va con su propia fecha,
   aparte del saldo (que lleva la del último día sincronizado). Con hoy = true no sale el último saldo del banco,
   porque es el mismo que ya se ve arriba en «Saldo hoy». */
const savRows = (L, hoy) =>
  [...L].reverse().flatMap(x => {
    const top = hoy && x.auto && L.length > 1 && x === L[L.length - 1];
    if (!top && !(x.mv || []).some(t => t.d !== x.d)) return [x];
    const mv = [...x.mv].sort((a, b) => b.d.localeCompare(a.d));
    return [...(top ? [] : [{ ...x, dep: 0 }]), ...mv.map(t => ({ id: t.id, d: t.d, dep: t.amt, auto: true, mov: true }))];
  });
/* % anual bruto que se aplica un día concreto (el nuevo desde from2, si lo hay). */
const savRate = (s, d) => (s.rate2 != null && s.from2 && d >= s.from2 ? s.rate2 : s.rate || 0) / 100;
/* Suma de los tipos diarios (rate/365) de n días seguidos desde d: interés bruto = saldo × esto. */
const savDays = (s, d, n) => {
  let t = 0;
  for (let i = 0; i < n; i++) t += savRate(s, addD(d, i)) / 365;
  return t;
};
function savStats() {
  const s = savGet(),
    L = savSnaps();
  if (!L.length) return null;
  const last = L[L.length - 1],
    dep = L.reduce((a, x) => a + (x.dep || 0), 0),
    td = TD();
  const rate = savRate(s, TD()),
    tx = (s.tax ?? SAV_TAX) / 100,
    net = rate * (1 - tx),
    m1 = d => savPer(d),
    r2 = v => Math.round(v * 100) / 100,
    st0 = last.d === L[0].d ? last.d : m1(last.d),
    // abonos de cada mes (el día de cobro de la cuenta) desde el último apunte: [{d, bal, int (neto)}]
    pay = [];
  {
    let bal = last.bal,
      from = st0;
    for (let k = 0; k < 400 && pay.length < 30; k++) {
      const nd = addM(m1(from), 1),
        days = dd(nd, from),
        g = r2(bal * savDays(s, from, days)),
        n = r2(g - r2(g * tx));
      bal = r2(bal + n);
      pay.push({ d: nd, bal, int: n });
      from = nd;
    }
  }
  const at = d => {
    let b = last.bal;
    for (const p of pay) if (p.d <= d) b = p.bal;
    return b;
  };
  const now = at(td),
    est = pay.some(p => p.d <= td),
    next = addM(m1(td), 1),
    days = dd(td, L[0].d);
  // Interés que se va generando este mes, como lo enseña el banco: bruto y por días ya terminados (hasta ayer).
  // accG = bruto; acc = neto (lo que se cobrará el próximo día de cobro, ya sin impuestos).
  const from = st0 >= m1(td) ? st0 : m1(td),
    accG = now * savDays(s, from, Math.max(0, dd(td, from))),
    acc = accG * (1 - tx);
  const proj = pay.filter(p => p.d > td).slice(0, 12);
  const y1 = at(addM(td, 12));
  return {
    L,
    last,
    dep,
    now,
    est,
    acc,
    accG,
    next,
    gain: now - dep,
    net,
    proj,
    y1,
    real: days >= 28 && dep > 0 ? ((((now - dep) / dep) * 365) / days) * 100 : null
  };
}
/* Barras de intereses netos por el mes en que se ganan (se cobran el día de cobro del mes siguiente):
   cobrado (según los saldos apuntados), generado este mes aún sin cobrar y previsto. */
function savChart(st) {
  const M = {},
    add = (m, k, v) => {
      (M[m] = M[m] || { r: 0, g: 0, p: 0 })[k] += v;
    },
    cm = MN(new Date());
  st.L.forEach((x, i) => {
    if (!i) return;
    const a = st.L[i - 1],
      ms = [];
    // la subida entre dos apuntes viene de los abonos entre ellos; cada uno es el interés del mes anterior
    for (let m = mAdd(mon(a.d), 1); m <= mon(x.d); m = mAdd(m, 1)) ms.push(mAdd(m, -1));
    const v = x.bal - a.bal - (x.dep || 0);
    ms.forEach(m => add(m, 'r', v / ms.length));
  });
  st.proj.forEach(p => {
    const m = mAdd(mon(p.d), -1);
    if (p.d === st.next) {
      add(m, 'g', Math.min(st.acc, p.int));
      add(m, 'p', Math.max(0, p.int - st.acc));
    } else add(m, 'p', p.int);
  });
  const keys = [];
  for (let m = mon(st.L[0].d), end = st.proj.length ? mAdd(mon(st.proj[st.proj.length - 1].d), -1) : cm; m <= end; m = mAdd(m, 1))
    keys.push(m);
  const K = keys.slice(-13),
    mx = Math.max(1, ...K.map(k => (M[k] ? M[k].r + M[k].g + M[k].p : 0)));
  return `<div class="savbars" role="img" aria-label="Intereses netos por mes">${K.map(k => {
    const v = M[k] || { r: 0, g: 0, p: 0 },
      t = Math.max(0, v.r + v.g + v.p),
      tip = [v.r && eur(v.r) + ' cobrado', v.g && eur(v.g) + ' generado hasta hoy', v.p && eur(v.p) + ' previsto']
        .filter(Boolean)
        .join(' + ');
    return `<div class="${k === cm ? 'now' : ''}" title="${mLabel(k)}: ${tip || eur(0)}"><em>${t ? t.toFixed(2).replace('.', ',') + ' €' : ''}</em><i style="height:${(t / mx) * 100}%">${v.g ? `<b class="g" style="height:${(v.g / t) * 100}%"></b>` : ''}<b style="height:${t ? (Math.max(0, v.r) / t) * 100 : 0}%"></b></i><span>${cap(MS[+k.slice(5)])}</span></div>`;
  }).join('')}</div>
    <div class="savlg"><span><i></i>Cobrado</span><span><i class="g"></i>Generado este mes</span><span><i class="p"></i>Previsto</span><span class="mu">Interés neto de cada mes; se cobra el día ${savPay()} del siguiente</span></div>`;
}
/* «¿Cuánto ganaría si lo mantengo?»: desde el saldo de hoy, mes a mes como la cuenta (interés diario con el tipo de
   cada día, abono neto cada mes que vuelve a generar intereses) más lo que se meta cada mes (simulación, no se guarda).
   Solo cuenta el interés desde hoy. Devuelve, por cada plazo en años, {g bruto, n neto, put metido, bal saldo final}. */
let savAp = 0,
  savSel = 5;
/* Si la cuenta tiene un tipo garantizado (fixTo), después se calcula con el tipo de hoy de Trade Republic,
   que es adonde volvería el dinero al acabar la oferta. */
function savProj(s) {
  if (!s || !s.fixTo || savTab === 'trade-republic' || !S.sav) return s;
  return { ...s, rate2: savRate(S.sav, TD()) * 100, from2: addD(s.fixTo, 1) };
}
function savPlazos(st, ap, P) {
  const s = savProj(savGet()),
    tx = (s.tax ?? SAV_TAX) / 100,
    r2 = v => Math.round(v * 100) / 100,
    td = TD(),
    end = P.map(y => addM(td, 12 * y)),
    out = {};
  let bal = st.now,
    from = td,
    g = 0,
    n = 0,
    put = 0;
  for (let k = 0; k <= 12 * Math.max(...P) + 1; k++) {
    const nd = addM(savPer(from), 1),
      days = dd(nd, from),
      gi = r2(bal * savDays(s, from, days)),
      ni = r2(gi - r2(gi * tx));
    P.forEach((y, i) => {
      if (!out[y] && nd > end[i]) out[y] = { g, n, put, bal };
    });
    g += gi;
    n += ni;
    bal = r2(bal + ni + ap);
    put += ap;
    from = nd;
  }
  return out;
}
function savPz(st) {
  const P = exp.savy20 ? [1, 3, 5, 10, 20] : [1, 3, 5, 10],
    R = savPlazos(st, savAp, P),
    tax = savGet().tax ?? SAV_TAX,
    // sin céntimos: son previsiones a años vista
    e0 = v =>
      new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: S.cur || 'EUR',
        maximumFractionDigits: 0,
        useGrouping: 'always'
      }).format(Math.round(v || 0));
  return `<div class="pzhd"><span>Plazo</span><span>Ganado neto</span><span>Saldo final</span></div><div class="pz">${P.map(y => {
    const r = R[y],
      on = y === savSel;
    return `<div class="pzr${on ? ' on' : ''}" role="button" tabindex="0" data-a="savsel" data-i="${y}" aria-expanded="${on}"><div class="pzh"><span>${y} año${y > 1 ? 's' : ''}</span><b>${money('+' + e0(r.n))}</b><i>${money(e0(r.bal))}</i></div>${
      on
        ? `<div class="pzd"><span>Intereses brutos</span><b>${money(e0(r.g))}</b><span>Impuestos (${tax} %)</span><b>${money('−' + e0(r.g - r.n))}</b><span>Intereses netos</span><b class="ok">${money('+' + e0(r.n))}</b>${r.put ? `<span>Lo que habrías metido (${e0(savAp)} al mes)</span><b>${money(e0(r.put))}</b>` : ''}<span>Saldo de hoy</span><b>${money(e0(st.now))}</b></div>`
        : ''
    }</div>`;
  }).join('')}</div><button class="chip pzmas" data-a="xp" data-i="savy20">${exp.savy20 ? 'Quitar 20 años' : '+ Ver 20 años'}</button>`;
}
/* Al escribir en la casilla solo se repinta la tabla, para no perder el cursor. */
function savPzRefresh() {
  const el = document.getElementById('savpz'),
    st = el && savStats();
  if (st) el.innerHTML = savPz(st);
}
function savCard(k) {
  savUse(k);
  const s = savGet(),
    acc = savAcc(k),
    dk = `data-k="${k}"`;
  if (!s)
    return panel(
      'inv',
      acc.panel,
      `${acc.col ? `<span style="color:${acc.col}">${I('piggy-bank')}</span>` : I('piggy-bank')} ${esc(acc.name)} <span class="cnt">· Ahorro</span>`,
      `${SAVC ? `<div class="mu" style="margin-bottom:10px">${I('landmark', 'sm')} Conectada con ${esc(SAVC.aspsp || acc.name)}: pon su interés para ver lo que rinde.</div>` : `<div class="mu" style="margin-bottom:10px">Sigue aquí tu cuenta de ${esc(acc.name)}: saldo, intereses y evolución, sin mezclarlo con tus gastos. Cuando la conectes con el banco, el saldo llegará solo.</div>`}<button class="btn" data-a="savcfg" ${dk}>${I('plus')} Configurar ${esc(acc.name)}</button>`,
      'wide'
    );
  const st = savStats(),
    tax = s.tax ?? SAV_TAX;
  const body = st
    ? `<div class="savk">
      <div class="bal${acc.col ? ' nar' : ''}">${finDeco()}<div class="k">${I('piggy-bank')} Saldo hoy${st.est ? ' (estimado)' : ''}<button class="ib" data-a="money" aria-label="${showMoney ? 'Ocultar importes' : 'Mostrar importes'}" title="${showMoney ? 'Ocultar importes' : 'Mostrar importes'}">${I(showMoney ? 'eye' : 'eye-off')}</button><button class="ib" data-a="savcfg" ${dk} aria-label="Editar cuenta" title="Editar cuenta">${I('pencil')}</button>${SAVC && user ? `<button class="ib${savNowOn() ? ' spin' : ''}" data-a="savnow" ${dk} aria-label="Actualizar ahorro" title="Actualizar ahora con el banco (no gasta la sincronización automática)">${I('refresh-cw')}</button>` : ''}</div><b>${money(eur(st.now))}</b><em>${savNowOn() ? 'Pidiendo al banco… (1-2 min)' : `${st.last.auto ? 'Saldo del banco del' : 'Último saldo real apuntado:'} ${fd(st.last.d)}`}</em></div>
      <div class="up"><span>Ganado este mes</span><b>${money('+' + eur(st.acc))}</b><em>Neto · Se cobra el ${fdc(st.next)}</em><em>${money(eur(st.accG))} brutos</em></div>
      <div class="hi"><span>Rentabilidad anual</span><b>${pct(st.net * 100)}</b><em>${pct(savRate(s, TD()) * 100)} bruto − ${tax} % impuestos</em>${s.fixTo && s.fixTo >= TD() && !(s.rate2 != null && s.from2) ? `<em>Garantizado hasta el ${fd(s.fixTo)}</em>` : ''}${s.rate2 != null && s.from2 > TD() ? `<em>Desde el ${fd(s.from2)}: ${pct(s.rate2)} bruto</em>` : ''}</div>
      <div class="up"><span>En 12 meses</span><b>${money('+' + eur(st.y1 - st.now))}</b><em class="fin">Saldo final ≈ ${money(eur(st.y1))}</em></div>
    </div>
    ${savChart(st)}
    <h4 class="savh">Previsión mes a mes</h4>
    ${fold(
      'savp',
      st.proj.map(
        p =>
          `<div class="row">${tile('calendar-clock', 'var(--ok)')}<span class="g">Abono ${fd(p.d)}</span><span class="amt ok">${money('+' + eur(p.int))}</span><b class="amt">${money(eur(p.bal))}</b></div>`
      ),
      3
    )}
    ${st.real !== null ? `<div class="mu" style="margin:8px 0">Rentabilidad real con lo apuntado hasta hoy: ≈ ${pct(st.real)} anual. La previsión se recalcula cada vez que apuntas el saldo real.</div>` : ''}
    <h4 class="savh">Apuntes</h4>
    ${fold(
      'sav',
      savRows(st.L, !st.est).map(
        x =>
          `<div class="row">${x.dep ? tile(x.dep > 0 ? 'arrow-down-left' : 'arrow-up-right', x.dep > 0 ? 'var(--ok)' : 'var(--wa)') : tile(x.auto ? 'landmark' : 'pencil', 'var(--ac)')}<span class="g">${fd(x.d)}${x.dep ? ` <span class="chip">${x.dep > 0 ? 'Aportación +' : 'Retirada −'}${money(eur(Math.abs(x.dep)))}</span>` : ''}</span>${x.mov ? '' : `<b class="amt">${money(eur(x.bal))}</b>`}${x.auto ? `<span class="ib" title="Del banco">${I('landmark', 'sm')}</span>` : `<button class="ib" data-a="savdel" ${dk} data-i="${x.id}" aria-label="Eliminar apunte">${I('x')}</button>`}</div>`
      ),
      2
    )}`
    : empty('Aún no hay apuntes.');
  const auto = !!(SAVC && SAVD.length),
    conn = SAVC
      ? `<div class="mu" style="margin-bottom:10px">${I('landmark', 'sm')} Conectada con ${esc(SAVC.aspsp || 'el banco')} · Última sincronización ${ago(SAVC.last_sync)}${SAVC.valid_until ? ` · Permiso hasta ${fd(SAVC.valid_until.slice(0, 10))}` : ''}${SAVC.last_error && (SAVC.fail_count || 0) >= FAILMAX ? errFold('La última sincronización dio error', SAVC.last_error) : ''}</div>`
      : '';
  return panel(
    'inv',
    acc.panel,
    // Los botones (ver importes, editar y actualizar) van dentro del cuadro del saldo, como en Movimientos.
    `${acc.col ? `<span style="color:${acc.col}">${I('piggy-bank')}</span>` : I('piggy-bank')} ${esc(s.name)} <span class="cnt">· Ahorro</span>${st ? '' : ` <button class="ib" data-a="savcfg" ${dk} aria-label="Editar cuenta">${I('pencil')}</button>`}`,
    conn +
      `<div class="${showMoney ? '' : 'priv'}">${body}</div>` +
      (auto
        ? `<div class="mu" style="margin-top:10px">El saldo y los movimientos llegan solos del banco una vez al día. Para traerlos ahora, el botón de actualizar del saldo.</div>`
        : `<div class="f" style="margin:10px 0 0"><input id="sv1-${k}" type="date" value="${TD()}" aria-label="Fecha"><input id="sv2-${k}" inputmode="decimal" placeholder="Saldo real (€)"><input id="sv3-${k}" inputmode="decimal" placeholder="Metido (+) o sacado (−)" title="Opcional: dinero que metiste o sacaste ese día"><button class="btn" data-a="savadd" ${dk}>Apuntar saldo real</button></div>`),
    'wide'
  );
}
/* «¿Cuánto ganarías?»: panel aparte (se puede ocultar; empieza oculto) con lo que daría el ahorro en 1, 2, 5… años. */
function ganarCard() {
  const s = savGet(),
    st = s && savStats();
  if (!st) return '';
  const tax = s.tax ?? SAV_TAX,
    s2 = savProj(s);
  return panel(
    'inv',
    'ganar',
    `${I('trending-up')} ¿Cuánto ganarías? <span class="cnt">· ${esc(s.name)}</span>`,
    `<div class="${showMoney ? '' : 'priv'}">
    <div class="pzap"><span>Si además meto</span><span class="pzin"><button class="ib" data-a="savap" data-i="-50" aria-label="50 € menos">${I('minus')}</button><input id="savap" inputmode="decimal" value="${dec(savAp || '')}" placeholder="0" aria-label="Euros que meto al mes"><button class="ib" data-a="savap" data-i="50" aria-label="50 € más">${I('plus')}</button></span><span>€ al mes</span></div>
    <div id="savpz">${savPz(st)}</div>
    <div class="mu pznota">${
      s2 !== s
        ? `Con ${pct(savRate(s, TD()) * 100)} bruto de ${esc(s.name)} hasta el ${fd(s.fixTo)} y después ${pct(s2.rate2)} (lo que da hoy Trade Republic)`
        : `Con ${pct(savRate(s, TD()) * 100)} bruto${s.rate2 != null && s.from2 > TD() ? ` hasta el ${fd(s.from2)} y ${pct(s.rate2)} desde ahí` : ''}`
    }, menos ${tax} % de impuestos. Los intereses se cobran cada mes y vuelven a generar intereses. Lo que pongas al mes es solo para el cálculo: no se guarda.</div>
    </div>`,
    'wide'
  );
}
function vInv() {
  const C = { ganar: '', plan: planCard() }; // «Plan de ahorro» (del mes en curso) está en finanzas.js
  SAV_ACCS.forEach(a => (C[a.panel] = savCard(a.id)));
  savUse(savMain()); // «¿Cuánto ganarías?» y sus botones usan la cuenta principal
  C.ganar = ganarCard();
  C.deseos = wishCard('inv'); // la lista de deseos (antes en Compra), en vistas/compra.js
  VIS.inv = ord('inv', [...SAV_ACCS.map(a => a.panel), 'ganar', 'plan', 'deseos']);
  return `<div class="hdr"><div><h2>Inversiones</h2><div class="sub help">Tus ahorros y lo que rinden · Los importes se muestran con el ojo</div></div></div>
  <div class="grid">${VIS.inv.map(k => C[k]).join('')}</div>`;
}
