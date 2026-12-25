'use strict';
/* Sección «Facturas»: pagos e ingresos que se repiten. */
/* Una fila de Facturas: estado del último cobro y acciones. Etiquetas: pagado/cobrado (verde) · próximo (aún no toca; naranja si es de este mes, azul si es más adelante) ·
   pendiente (pasó la fecha hace ≤5 días: el banco suele tardar) · vencido (más de 5 días) · terminado (ya no hay más cobros). */
/* Pago con fecha de fin. Con mes de inicio: en qué plazo vas y cuándo es el último («Pago 2 de 3 · último el 28 nov»).
   Sin mes de inicio: hasta qué mes y cuántos cobros quedan desde el próximo. */
const fxEnd = (f, next) => {
  if (!f.until) return '';
  if (f.from && !f.once) {
    const all = fxOcc(f, f.from + '-01', f.until),
      k = all.filter(d => d <= TD()).length,
      n = all.length,
      ult = all[n - 1];
    if (n > 1)
      return k >= n
        ? ` · Último pago (${n} de ${n}) · ${fdc(ult)}`
        : k
          ? ` · Pago ${k} de ${n} · Último el ${fdc(ult)}`
          : ` · ${n} plazos · El primero el ${fdc(all[0])}`;
  }
  const n = next ? fxOcc(f, next, f.until).length : 0;
  return ` · Hasta ${MS[+f.until.slice(5, 7)]}${f.until.slice(0, 4) === TD().slice(0, 4) ? '' : ' ' + f.until.slice(0, 4)}${n ? ` · Quedan ${n} pago${n === 1 ? '' : 's'}` : ''}`;
};
/* Nota del pago bajo su nombre (sirve para distinguir dos pagos con el mismo nombre, p. ej. dos compras a plazos). */
const fxNoteL = f => (fxNote(f) ? `<span class="mu fxnl">${I('file-text', 'sm')}<span>${esc(cap(fxNote(f)))}</span></span>` : '');
/* Plazos de un pago con inicio y fin: en cuál vas (k de n) y la fecha del último. */
const fxPz = f => {
  if (!f.until || !f.from || f.once || f.var) return null;
  const all = fxOcc(f, f.from + '-01', f.until);
  return all.length > 1 ? { k: all.filter(d => d <= TD()).length, n: all.length, ult: all[all.length - 1] } : null;
};
/* Texto bajo el nombre, corto: a plazos, «Pago 2 de 3» destacado y el próximo (o el último) cobro; si no, la frecuencia y el fin.
   «Llegó del banco» no se dice (ya lo dice «Pagado»); solo se avisa si se marcó a mano y el banco aún no lo ha cobrado. */
const fxSub = (f, s) => {
  const pz = fxPz(f),
    man = s.paid && !fromBank(s.paid) ? ' · Sin cargo del banco aún' : '';
  if (pz)
    return `<b class="fxpzb" style="--c:${col(f.cat)}">${pz.k ? `Pago ${Math.min(pz.k, pz.n)} de ${pz.n}` : pz.n + ' plazos'}</b>${s.next ? (s.next === pz.ult ? ' · Último el ' : ' · Próximo ') + fdc(s.next) : ''}${man}`;
  return `${fxFreq(f)}${fxEnd(f, s.next)}${man}${s.paid && s.next && Math.abs(dd(s.paid.date, s.next)) > 10 ? ' · Próximo ' + fdc(s.next) : ''}`;
};
/* Fila de Facturas con la misma forma que un movimiento: a la izquierda nombre, nota y detalle (toca para ver la ficha,
   que tiene «Editar»); a la derecha la etiqueta arriba, alineada con el nombre, y el importe debajo. */
const fxRow = (f, sub, chip, amt, cls = '') =>
  `<div class="row txrow fxrow${cls}">${tile(CI[f.cat] || 'receipt', col(f.cat))}<button class="g link txg" data-a="fxinf" data-i="${f.id}" title="Ver la ficha: lo que cuesta, cargos y editar"><span class="tt">${esc(f.name)}</span>${fxNoteL(f)}<span class="meta mu">${sub}</span></button><span class="txr"><span class="txc">${chip}</span><span class="txb"><span class="amt">${amt}</span></span></span></div>`;
/* Estado de un pago tal como se enseña: late = atrasado (cobro pasado sin movimiento). */
function fxView(f) {
  const s0 = fxState(f),
    late = !!s0.due && s0.due === s0.prev,
    // Cobro de este mes que aún no ha llegado: no se enseña el pago del mes anterior.
    pm = !late && s0.next && mon(s0.next) === MN(new Date()) && !(s0.paid && Math.abs(dd(s0.paid.date, s0.next)) <= 10),
    s = pm ? { ...s0, paid: null } : s0;
  return { s, late };
}
/* Orden dentro de cada grupo: por la fecha que se enseña en cada pago (la del cobro atrasado, la del pagado o la del
   próximo); los variables y los terminados, al final. */
function fxSortKey(f) {
  if (f.var) return '9' + (fxState(f).next || '9999');
  const { s, late } = fxView(f);
  return late ? s.prev : s.paid ? s.paid.date : s.next || '9999';
}
const fxItem = f => {
  if (f.var) return fxVarItem(f);
  const { s, late } = fxView(f),
    ag = late ? dd(TD(), s.prev) : 0;
  const chip = late
    ? `<span class="chip ${ag > 5 ? 'er' : 'wa'}">${ag > 5 ? 'Vencido' : 'Pendiente'} ${fdc(s.prev)}</span>`
    : s.paid
      ? `<span class="chip ok">${f.t === 'i' ? 'Cobrado' : 'Pagado'} ${fdc(s.paid.date)}</span>`
      : s.next
        ? `<span class="chip ${s.next.slice(0, 7) === TD().slice(0, 7) ? 'wa' : 'ac'}">Próximo ${fdc(s.next)}</span>`
        : '<span class="chip">Terminado</span>';
  return fxRow(f, fxSub(f, s), chip, eur(f.amt));
};
/* Fila de un pago en pausa (p. ej. lo paga otra persona por ahora): no cuenta; botón para quitar la pausa. */
const fxPauseItem = f =>
  fxRow(
    f,
    `${fxFreq(f)} · No cuenta mientras esté en pausa`,
    `<button class="chip" data-a="fxp" data-i="${f.id}" title="Empezar a contarlo en tus pagos">Reanudar</button>`,
    eur(f.amt),
    ' fxpz'
  );
/* Ficha de un pago o ingreso (al tocar su nombre): cuánto supone al año y al mes, lo pagado este año y los últimos cargos. */
/* Ficha de un pago o ingreso (al tocar su nombre), con el color de su categoría: cuánto supone al año y al mes,
   lo pagado este año (barra frente a lo previsto) y los últimos cargos. */
function fxInfo(f) {
  const y = TD().slice(0, 4),
    G = f.t === 'g',
    c = col(f.cat),
    L = fxTx(f).sort((a, b) => b.date.localeCompare(a.date)),
    LY = L.filter(x => x.date.startsWith(y)),
    hy = LY.reduce((a, x) => a + x.amt, 0),
    // Con fecha de fin (p. ej. a plazos) no se habla de «al año»: lo que cuesta en total y lo que queda por pagar.
    lim = !!f.until && !f.var && !f.once,
    all = lim && f.from ? fxOcc(f, f.from + '-01', f.until) : [],
    rest = lim ? fxOcc(f, addD(TD(), 1), f.until) : [],
    tot = all.length * f.amt,
    hl = L.reduce((a, x) => a + x.amt, 0),
    an = f.var ? f.amt * 12 : yearly(f),
    p = all.length ? Math.min(100, (hl / tot) * 100) : an ? Math.min(100, (hy / an) * 100) : 0;
  const hero = f.once
    ? `<b>${eur(f.amt)}</b><small>Una sola vez</small>`
    : all.length
      ? `<span class="fxhk">${G ? 'Te cuesta en total' : 'Te entra en total'}</span><b>${eur(tot)}</b><small>${all.length} pagos de ${eur(f.amt)} · El último el ${fdc(all[all.length - 1])}</small>`
      : lim
        ? `<span class="fxhk">${G ? 'Te queda por pagar' : 'Te queda por cobrar'}</span><b>${eur(rest.length * f.amt)}</b><small>${rest.length} pago${rest.length === 1 ? '' : 's'} de ${eur(f.amt)} · Hasta ${MS[+f.until.slice(5, 7)]} ${f.until.slice(0, 4)}</small>`
        : `<span class="fxhk">${G ? 'Te cuesta al año' : 'Te entra al año'}</span><b>${eur(an)}</b><small>${f.var ? 'Previsto: ' : ''}${eur(an / 12)} al mes</small>`;
  const prog = all.length
    ? `<div class="fxprog"><div class="fxpt"><span>${G ? 'Pagado' : 'Cobrado'} hasta ahora</span><b>${eur(hl)}</b></div><div class="fxpb"><i style="width:${p.toFixed(0)}%"></i></div><div class="mu">${L.length} de ${all.length} pagos${rest.length ? ` · Quedan ${eur(rest.length * f.amt)}` : ' · Terminado'}</div></div>`
    : `<div class="fxprog"><div class="fxpt"><span>${G ? 'Pagado' : 'Cobrado'} en ${y}</span><b>${eur(hy)}</b></div>${f.once || lim ? '' : `<div class="fxpb"><i style="width:${p.toFixed(0)}%"></i></div>`}<div class="mu">${LY.length} cargo${LY.length === 1 ? '' : 's'}${an && !f.once && !lim ? ' · ' + Math.round(p) + ' % de lo previsto en el año' : ''}</div></div>`;
  const o = modal(
    `<div class="fxinf" style="--c:${c}"><div class="fxhero">${tile(CI[f.cat] || 'receipt', c)}<h3>${esc(f.name)}</h3><span class="mu">${esc(f.cat || '')} · ${fxWhen(f)}</span>${hero}</div>
    ${fxNote(f) ? `<div class="fxnote">${I('file-text', 'sm')} ${esc(cap(fxNote(f)))}</div>` : ''}
    ${prog}
    ${G && !f.once && !lim ? `<div class="mu" style="margin:10px 0 4px">¿Lo sigues usando? Darlo de baja te ahorra ${eur(an)} al año.</div>` : ''}
    ${
      L.length
        ? `<div class="dh" style="margin-top:12px">Últimos cargos</div>${L.slice(0, 6)
            .map(
              x =>
                `<div class="row"><span class="g">${fd(x.date)}${fromBank(x) ? '<span class="mu"> · Del banco</span>' : ''}</span><span class="amt">${eur(x.amt)}</span></div>`
            )
            .join('')}`
        : ''
    }</div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button><button class="btn" id="fxe">${I('pencil', 'sm')} Editar</button></div>`
  );
  o.querySelector('#fxe').onclick = () => {
    o.remove();
    fixedForm(f);
  };
}
/* Fila de un pago variable: lo que lleva este mes frente a lo previsto. */
const fxVarItem = f => {
  const v = fxVar(f, MN(new Date()));
  return fxRow(
    f,
    `${fxFreq(f)}${fxEnd(f)} · ${v.n} cargo${v.n === 1 ? '' : 's'} este mes`,
    `<span class="chip ${v.s >= f.amt ? 'ok' : ''}">Llevas ${eur(v.s)}</span>`,
    '≈ ' + eur(f.amt)
  );
};
/* Plazo: pago con fecha de fin (compra a plazos), frente a los fijos de siempre. */
const fxIsPz = f => !!fxPz(f);
/* Subidas de precio: pagos fijos cuyo último cargo del banco (de los últimos 35 días) es más caro que el anterior
   (más de un 2 % y de 0,50 €). No cuentan los variables, los de una vez ni los de plazos. Al darle a «Entendido»
   se guarda en el pago la fecha de ese cargo (upOk) y su importe pasa a ser el nuevo. */
const fxUp = () =>
  S.fixed
    .filter(f => f.t === 'g' && fxLive(f) && !f.var && !f.once && !fxIsPz(f))
    .map(f => {
      const [x, y] = fxTx(f).sort((a, b) => b.date.localeCompare(a.date));
      return x && y && fromBank(x) && dayDiff(x.date) >= -35 && f.upOk !== x.date && x.amt > y.amt * 1.02 + 0.5
        ? { f, x, old: y.amt }
        : null;
    })
    .filter(Boolean);
/* Pagos de Facturas de este mes: total previsto (lo real si ya llegó), lo pagado y la lista (incluye lo atrasado del mes anterior). */
function fxMonth() {
  const now = new Date(),
    m = MN(now),
    a = m + '-01',
    b = m + '-' + p2(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  let tot = 0,
    paid = 0,
    pz = 0,
    n = 0; // cuántos cobros faltan
  const cur = S.fixed
    .filter(f => f.t === 'g' && fxLive(f))
    .filter(f => {
      // Variable: cuenta lo previsto o lo cobrado si ya se ha pasado; falta lo que quede hasta lo previsto.
      if (f.var) {
        if (f.from && f.from > m) return false;
        const v = fxVar(f, m);
        tot += Math.max(f.amt, v.s);
        paid += v.s;
        if (f.amt - v.s > 0.005) n++;
        return true;
      }
      const oc = fxOcc(f, a, b),
        d = fxState(f).due;
      oc.forEach(d => {
        const x = fxTx(f).find(x => Math.abs(dd(x.date, d)) <= 10);
        tot += x ? x.amt : f.amt;
        if (x) paid += x.amt;
        else n++;
        if (fxIsPz(f)) pz += x ? x.amt : f.amt;
      });
      return oc.length || (d && d < a);
    });
  return { tot, paid, cur, pz, n };
}
/* Lo que aún falta por cobrarse de Facturas este mes: se descuenta del «Disponible». */
const fxLeft = () => {
  const o = fxMonth();
  return Math.max(0, o.tot - o.paid);
};
function vFact() {
  const act = S.fixed.filter(fxLive),
    now = new Date(),
    m = MN(now),
    a = m + '-01',
    b = m + '-' + p2(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  const by = L =>
    L.map(f => [fxSortKey(f), f])
      .sort((p, q) => p[0].localeCompare(q[0]))
      .map(x => fxItem(x[1]))
      .join('');
  const pays = act.filter(f => f.t === 'g'),
    ings = act.filter(f => f.t === 'i'),
    det = fxDetect().filter(o => !o.f);
  // Este mes: lo que se cobra en el mes (pagado o no) y lo atrasado del mes anterior que no llegó.
  const { tot, paid, cur, pz } = fxMonth();
  const curF = cur.filter(f => !fxIsPz(f)),
    curP = cur.filter(fxIsPz),
    ult =
      curP
        .map(f => f.until)
        .sort()
        .pop() || '',
    ultM = ult && MS[+ult.slice(5, 7)] + (ult.slice(0, 4) === TD().slice(0, 4) ? '' : ' ' + ult.slice(0, 4));
  const rest = pays.filter(f => !cur.includes(f));
  const paus = S.fixed.filter(f => f.pause);
  const mes = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(now),
    ingm = ings.reduce(
      (q, f) =>
        q +
        fxOcc(f, a, b).reduce((s, d) => {
          const x = fxTx(f).find(x => Math.abs(dd(x.date, d)) <= 10);
          return s + (x ? x.amt : f.amt);
        }, 0),
      0
    );
  const pag =
    (curP.length
      ? `<div class="fxsp"><div class="fx"><span><i></i>Fijos mensuales</span><b>${eur(tot - pz)}</b><small>Lo de siempre</small></div><div class="pz"><span><i></i>Plazos</span><b>${eur(pz)}</b><small>Acaban en ${ultM}</small></div></div>`
      : '') +
    `<div class="mu">Pagado ${eur(paid)} · Falta ${eur(tot - paid)}</div>${tot ? `<div class="bar fxbar" role="img" aria-label="Pagado el ${Math.round((paid / tot) * 100)} % de los pagos del mes"><div style="width:${Math.min(100, (paid / tot) * 100)}%;background:var(--ok)"></div></div>` : ''}` +
    (curP.length
      ? (curF.length ? `<div class="dh">Fijos mensuales</div>${by(curF)}` : '') +
        `<div class="dh">Plazos · Se acaban</div>${by(curP)}` +
        `<div class="fxfin">${I('trending-down', 'sm')}<span>Cuando acaben los plazos (el último en ${ultM}), pagarás ${eur(pz)} menos al mes</span></div>`
      : cur.length
        ? `<div class="dh">Este mes</div>${by(cur)}`
        : '') +
    (rest.length ? `<div class="dh">Próximos</div>${by(rest)}` : '');
  const up = fxUp();
  const C = {
    sub:
      up.length &&
      panel(
        'fact',
        'sub',
        `${I('trending-up')} Han subido de precio <span class="cnt">· ${up.length}</span>`,
        up
          .map(
            o =>
              `<div class="row fxup">${tile(CI[o.f.cat] || 'receipt', col(o.f.cat))}<span class="g"><span class="tt">${esc(o.f.name)}</span><span class="fxupp"><s>${eur(o.old)}</s><i class="fxar">→</i><b>${eur(o.x.amt)}</b></span><span class="mu fxupd">Cobrado el ${fdc(o.x.date)}</span></span><span class="fxupc">+${eur(o.x.amt - o.old)}</span><button class="ib fxupok" data-a="fxuok" data-i="${o.f.id}" aria-label="Visto: usar el precio nuevo" title="Visto: usar el precio nuevo">${I('check')}</button></div>`
          )
          .join('') + `<div class="mu fxupn">Toca ✓ cuando lo hayas visto: las previsiones usarán el precio nuevo.</div>`,
        'wide'
      ),
    det:
      det.length &&
      panel(
        'fact',
        'det',
        `${I('sparkles')} Detectados en el banco <span class="cnt">· Se repiten cada mes</span>`,
        det
          .map(
            o =>
              `<div class="row brow">${tile(CI[o.x.cat] || 'receipt', col(o.x.cat))}<span class="g"><span class="tt">${esc(concept(o.x))}</span><br><span class="mu">${o.pz ? `Pago a plazos · ${o.n} de ${o.pz}` : `${o.n} meses seguidos`} · Último ${fdc(o.x.date)} · ${esc(o.x.cat)}</span></span><span class="amt">${eur(o.x.amt)}</span><button class="btn sm" data-a="fxa" data-i="${esc(o.k)}">Añadir</button><button class="btn sm ghost" data-a="fxi" data-i="${esc(o.k)}">Ignorar</button></div>`
          )
          .join(''),
        'wide'
      ),
    ing:
      ings.length &&
      panel(
        'fact',
        'ing',
        `${I('wallet')} Ingresos`,
        by(ings) +
          `<div class="mu" style="margin-top:8px">En ${mes} quedan libres <b class="${ingm - tot < 0 ? 'er' : 'ok'}">${eur(ingm - tot)}</b> (ingresos ${eur(ingm)} − pagos ${eur(tot)})</div>`,
        'wide'
      ),
    pag: panel(
      'fact',
      'pag',
      `${I('receipt')} Pagos <span class="cnt">· ${cap(mes)}: <b class="neg">${eur(tot)}</b></span>`,
      pays.length ? pag : empty('Sin pagos todavía.'),
      'wide'
    ),
    pau:
      paus.length &&
      panel(
        'fact',
        'pau',
        `${I('circle-pause')} En pausa <span class="cnt">· ${paus.length}</span>`,
        paus.map(fxPauseItem).join(''),
        'wide'
      )
  };
  VIS.fact = ord(
    'fact',
    ['sub', 'det', 'ing', 'pag', 'pau'].filter(k => C[k])
  );
  return `<div class="hdr"><div><h2>Facturas</h2><div class="sub help">Pagos e ingresos que se repiten. Se marcan como pagados solos cuando llega el cargo del banco; la app ya no apunta gastos por su cuenta.</div></div><div class="hact"><button class="btn" data-a="fxn">${I('plus')} Añadir</button></div></div>
  <div class="grid">${VIS.fact.map(k => C[k]).join('')}</div>`;
}
