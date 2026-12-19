'use strict';
/* Cálculos de Facturas: fechas de cobro, estado de cada pago y enlace con los movimientos del banco. */
/* ---------- Facturas: pagos e ingresos que se repiten (S.fixed) ----------
   {id, name, t:'g'|'i', amt, cat, day|days, month (anual), every (cada N meses desde from), once (fecha única),
    from 'AAAA-MM' (desde cuándo), until, k (concepto con el que llega al banco)}.
   car: id de un mantenimiento de Coche (p. ej. 'itv') = las fechas salen de ese mantenimiento (carFxOcc, en vistas/coche.js):
   la ITV, cada 2 años y desde los 10 años del coche cada año, con la cita si la hay.
   pause: true = en pausa (de momento lo paga otra persona): no cuenta en ningún sitio hasta quitar la pausa.
   var: true = pago variable sin día fijo (amt es lo previsto al mes; se enlazan todos los cargos con su concepto k).
   La app no apunta gastos sola: un pago está hecho cuando hay un movimiento con su fid (del banco o marcado a mano). */
/* Nota de un pago fijo (p. ej. de qué es un pago a plazos): se guarda en el pago y la comparten todos sus cargos.
   Si aún no tiene, vale la de cualquiera de sus cargos (notas puestas antes en un solo movimiento). */
const fxNote = f =>
  !f ? '' : f.note || (S.tx.filter(x => x.fid === f.id && x.note).sort((a, b) => b.date.localeCompare(a.date))[0] || {}).note || '';
/* Quitar un pago de la lista: sus cargos se conservan, sin enlace, y cada uno se queda con la nota del pago. */
const fxDrop = f => {
  const n = fxNote(f);
  S.fixed = S.fixed.filter(y => y.id !== f.id);
  S.tx.forEach(y => {
    if (y.fid !== f.id) return;
    delete y.fid;
    if (n && !y.note) y.note = n;
  });
};
/* Nota que se ve en un movimiento: la suya o, si es de un pago fijo, la del pago. */
const txNote = x => x.note || (x.fid ? fxNote(S.fixed.find(f => f.id === x.fid)) : '');
/* Cargos de un pago: los movimientos enlazados (x.fid) y las partes de un gasto dividido que se marcaron como pago
   suyo (parte.fid; p. ej. una suscripción que viene dentro de un pedido). Cada parte cuenta como un cargo con su
   importe (of = el movimiento entero). */
const fxTx = f => {
  const L = [];
  S.tx.forEach(x => {
    if (x.fid === f.id) L.push(x);
    if (x.parts)
      x.parts.forEach((p, i) => {
        if (p.fid === f.id) L.push({ ...x, id: x.id + '#' + i, amt: +p.amt, fid: f.id, parts: undefined, of: x });
      });
  });
  return L;
};
const mIdx = m => +m.slice(0, 4) * 12 + +m.slice(5, 7);
const fxFq = f =>
  f.car
    ? 'Con la ITV'
    : f.var
      ? 'Variable'
      : f.once
        ? 'Única'
        : f.every === 3
          ? 'Trimestral'
          : f.every === 6
            ? 'Semestral'
            : f.month
              ? 'Anual'
              : 'Mensual';
/* Solo la frecuencia, sin día ni categoría (para las filas de Facturas). */
const fxFreq = f =>
  f.car
    ? 'Con la ITV del coche'
    : f.var
      ? 'Sin día fijo'
      : f.once
        ? 'Una vez'
        : f.month
          ? 'Anual'
          : f.every
            ? 'Cada ' + f.every + ' meses'
            : 'Mensual';
const fxWhen = f => {
  if (f.car) return 'Con la ITV del coche · Cada 2 años (cada año desde los 10 años del coche)';
  if (f.var) return 'Sin día fijo · Cada mes';
  const d = f.days ? 'Días ' + f.days.join(', ') : 'Día ' + (f.day || 1);
  return f.once
    ? 'Una vez · ' + fd(f.once)
    : f.month
      ? 'Anual · ' + (f.day || 1) + ' de ' + MS[f.month]
      : f.every
        ? 'Cada ' + f.every + ' meses · ' + d
        : 'Mensual · ' + d;
};
/* Fechas de cobro previstas entre a y b (AAAA-MM-DD). */
function fxOcc(f, a, b) {
  if (f.car) return carFxOcc(f, a, b); // fechas de un mantenimiento del coche (la ITV)
  if (f.var) return []; // variable: varios cargos al mes sin día fijo (ver fxVar)
  if (f.once) return f.once >= a && f.once <= b ? [f.once] : [];
  const out = [],
    st = f.from || '2000-01';
  for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = mAdd(m, 1)) {
    if (m < st || (f.month && +m.slice(5) !== f.month) || (f.every && (mIdx(m) - mIdx(st)) % f.every)) continue;
    const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
    (f.days || [f.day || 1]).forEach(d => {
      const dt = m + '-' + p2(Math.min(d, last));
      if (dt >= a && dt <= b && (!f.until || dt <= f.until)) out.push(dt);
    });
  }
  return out;
}
/* prev: último cobro previsto (hasta hoy) · paid: su movimiento, si llegó · next: el siguiente · due: la fecha que importa ahora. */
function fxState(f) {
  const td = TD(),
    near = d => (d ? fxTx(f).find(x => Math.abs(dd(x.date, d)) <= 10) : null);
  const prev = fxOcc(f, addD(td, f.month || f.every || f.once || f.car ? -800 : -40), td).pop() || '',
    next = fxOcc(f, addD(td, 1), addD(td, 800))[0] || '';
  // Un pago adelantado (p. ej. marcado a mano unos días antes) cuenta para el siguiente cobro.
  const pp = near(prev),
    pn = next && dayDiff(next) <= 10 ? near(next) : null,
    early = pn && pn !== pp;
  return { prev, next, paid: early ? pn : pp, due: prev && !pp && dd(td, prev) <= 31 ? prev : early ? '' : next };
}
/* Pago variable (f.var: p. ej. gasolina, varios cargos al mes sin día fijo): lo cobrado en el mes m y cuántos cargos. */
const fxVar = (f, m) => {
  const L = fxTx(f).filter(x => mon(x.date) === m);
  return { n: L.length, s: L.reduce((a, x) => a + x.amt, 0) };
};
const fxLive = f => !f.pause && (!f.until || f.until >= TD());
/* Pagos en pausa que el banco ha cobrado en los últimos 10 días (¿se ha vuelto a pagar o es un cobro que no toca?). */
const fxPausedHit = () =>
  S.fixed
    .filter(f => f.pause)
    .map(f => ({
      f,
      x: fxTx(f)
        .filter(x => fromBank(x) && dayDiff(x.date) >= -10)
        .sort((a, b) => b.date.localeCompare(a.date))[0]
    }))
    .filter(o => o.x);
/* Pagos que piden atención en los próximos n días (o atrasados en el último mes). */
const fxDue = n =>
  S.fixed
    .filter(f => f.t === 'g' && fxLive(f))
    .map(f => ({ f, d: fxState(f).due }))
    .filter(o => o.d && dayDiff(o.d) <= n)
    .sort((a, b) => a.d.localeCompare(b.d));
/* Nombre de un pago a plazos para el cobro del día d: «PayPal · Pago en 3 plazos» → «PayPal · Pago 2 de 3».
   Sin plazos (sin inicio o sin fin), el nombre tal cual. */
const fxPzName = (f, d) => {
  if (!f.until || !f.from || f.once || f.var) return f.name;
  const all = fxOcc(f, f.from + '-01', f.until),
    i = all.indexOf(d);
  if (all.length < 2) return f.name;
  const k = i >= 0 ? i + 1 : all.filter(x => x <= d).length,
    base = String(f.name)
      .replace(/\s*[·\-–]?\s*pago\s+(en\s+)?\d+\s+plazos\s*$/i, '')
      .trim();
  return `${base || f.name} · Pago ${Math.max(1, k)} de ${all.length}`;
};
/* Palabras con las que un pago reconoce sus cargos: la principal (f.k) y, en los variables, las extra (f.kx). */
const fxWords = f => [f.k, ...(f.kx || [])].filter(Boolean);
/* Parte fija de un concepto del banco: las palabras antes del primer número (los recibos suelen llevar detrás números de
   recibo o referencias que cambian cada mes), sin letras sueltas. Si solo quedan palabras genéricas («recibo», «compra»…),
   no sirve para reconocer el pago y se usa el concepto entero. */
const FXGEN = new Set(
  'recibo compra pago cargo tarjeta transferencia bizum de a en el la del con por concepto ref favor sl sa slu'.split(' ')
);
const fxKeyW = c => {
  const w = String(c || '')
    .trim()
    .split(/\s+/);
  const i = w.findIndex(t => /\d/.test(t)),
    pre = (i < 0 ? w : w.slice(0, i)).filter(t => t.length > 1),
    ws = pre.some(t => !FXGEN.has(t)) ? pre : w.filter(t => t.length > 1 && !/\d/.test(t));
  return ws.some(t => !FXGEN.has(t)) ? ws : null;
};
const fxKey = c => (fxKeyW(c) || [String(c || '').trim()]).join(' ');
/* Un cargo es de este pago si su concepto tiene todas las palabras fijas de alguna de sus palabras clave. */
const fxHas = (f, c) =>
  fxWords(f).some(w => {
    const ws = fxKeyW(w);
    return ws ? ws.every(t => c.includes(' ' + t + ' ')) : c.includes(' ' + w.trim() + ' ');
  });
/* Un movimiento nuevo del banco: si es un pago de la lista, se enlaza con él (y aprende su concepto). */
/* ¿Puede ser x un cargo de f? No, si cae fuera de sus fechas (antes de empezar o pasado el último plazo) o si f tiene fin
   (a plazos: cuota fija) y no le toca un plazo cerca o el importe no se parece. Así dos compras a plazos con el mismo concepto del banco no se mezclan. */
const fxFits = (f, x) =>
  !(f.until && x.date > addD(f.until, 10)) &&
  !(f.until && !f.var && !f.once && !fxOcc(f, addD(x.date, -10), addD(x.date, 10)).length) &&
  !(f.from && x.date < addD(f.from.slice(0, 7) + '-01', -10)) &&
  !(f.until && !f.var && Math.abs(f.amt - x.amt) > f.amt * 0.1);
/* Pago de la lista al que corresponde x por su concepto: si hay varios, el que tiene un cobro previsto cerca y el importe más parecido. */
const fxByKey = (x, c) => {
  const near = f => (f.var || fxOcc(f, addD(x.date, -10), addD(x.date, 10)).length ? 0 : 1),
    L = S.fixed.filter(
      f => f.t === x.t && f.k && fxHas(f, c) && fxFits(f, x) && (f.var || !fxTx(f).some(y => y !== x && Math.abs(dd(y.date, x.date)) <= 10))
    );
  return L.sort((a, b) => near(a) - near(b) || Math.abs(a.amt - x.amt) - Math.abs(b.amt - x.amt))[0];
};
function fxMatch(x) {
  if (x.fid || x.cat === NOCNT) return;
  const c = nt(concept(x)),
    cd = nt(x.desc);
  const f =
    fxByKey(x, c) ||
    // La palabra clave puede venir detrás de « · » (p. ej. «Tienda · Servicio»), que concept() quita: se busca en el
    // concepto entero, pero solo si el importe se parece y le toca un cobro cerca (para no enlazar compras sueltas).
    (cd !== c
      ? S.fixed.find(
          f =>
            f.t === x.t &&
            f.k &&
            !f.var &&
            fxHas(f, cd) &&
            fxFits(f, x) &&
            Math.abs(f.amt - x.amt) <= f.amt * 0.1 &&
            fxOcc(f, addD(x.date, -6), addD(x.date, 6)).length
        )
      : null) ||
    S.fixed.find(
      f =>
        f.t === x.t &&
        !f.k &&
        f.cat === x.cat &&
        Math.abs(f.amt - x.amt) <= f.amt * 0.1 &&
        fxOcc(f, addD(x.date, -6), addD(x.date, 6)).length
    ) ||
    S.fixed.find(f => f.t === x.t && !f.k && Math.abs(f.amt - x.amt) < 0.01 && fxOcc(f, addD(x.date, -3), addD(x.date, 3)).length); // mismo importe exacto aunque el banco le ponga otra categoría
  if (!f || (!f.var && fxTx(f).some(y => y !== x && Math.abs(dd(y.date, x.date)) <= 10))) return;
  x.fid = f.id;
  if (!f.k) f.k = fxKey(c);
}
/* Cargos del banco que se repiten (mismo concepto en 3 meses o más, importe parecido) y aún no están en la lista. */
function fxDetect() {
  const from = mAdd(MN(new Date()), -5) + '-01',
    g = {};
  S.tx
    .filter(x => fromBank(x) && x.t === 'g' && !x.fid && x.cat !== NOCNT && x.cat !== 'Traspasos' && x.date >= from)
    .forEach(x => {
      const k = fxKey(nt(concept(x)));
      if (k) (g[k] = g[k] || []).push(x);
    });
  return Object.entries(g)
    .flatMap(([k, L]) => {
      // Pago a plazos («Paypal · Pago 3 plazos»): se sabe desde el primer cargo, sin esperar a que se repita.
      const pz = +((concept(L[0]).match(/(\d+)\s*plazos/i) || [])[1] || 0);
      if (pz > 1) {
        const x = L.reduce((p, x) => (x.date > p.date ? x : p)),
          P = L.filter(y => Math.abs(y.amt - x.amt) <= x.amt * 0.1);
        if (
          S.fxIgn.some(w => w === k || fxKey(w) === k) ||
          S.fixed.some(f => f.k && fxKey(f.k) === k && !f.pause && P.some(y => fxOcc(f, addD(y.date, -10), addD(y.date, 10)).length))
        )
          return [];
        return [{ k, L: P, f: null, x, n: new Set(P.map(y => mon(y.date))).size, pz }];
      }
      const ms = new Set(L.map(x => mon(x.date))),
        a = L.map(x => x.amt).sort((p, q) => p - q),
        med = a[a.length >> 1];
      if (
        ms.size < 3 ||
        L.length > ms.size * 1.2 ||
        S.fxIgn.some(w => w === k || fxKey(w) === k) ||
        S.fixed.some(f => f.k && fxKey(f.k) === k) ||
        a.some(v => Math.abs(v - med) > med * 0.2)
      )
        return [];
      // ¿Es un pago que ya está en la lista con otro nombre? (mismo importe ±10 % y cobrado en sus días)
      const f = S.fixed.find(
        f =>
          f.t === 'g' &&
          fxLive(f) &&
          Math.abs(f.amt - med) <= f.amt * 0.1 &&
          L.filter(y => fxOcc(f, addD(y.date, -6), addD(y.date, 6)).length).length >= L.length * 0.7
      );
      return [{ k, L, f, x: L.reduce((p, x) => (x.date > p.date ? x : p)), n: ms.size }];
    })
    .sort((a, b) => b.x.amt - a.x.amt);
}
/* Cargos repetidos que son un pago de la lista: se enlazan con él y se aprende el nombre con el que llegan del banco
   (si solo tenía el suyo propio, de cuando la app apuntaba el gasto sola). */
function fxLearn() {
  let n = 0;
  fxDetect()
    .filter(o => o.f)
    .forEach(({ k, L, f }) => {
      L.forEach(y => {
        if (!fxTx(f).some(z => z !== y && Math.abs(dd(z.date, y.date)) <= 10)) {
          y.fid = f.id;
          n++;
        }
      });
      if (!f.k || f.k === nt(f.name).trim()) {
        f.k = k;
        n++;
      }
    });
  // Compras a plazos nuevas: se añaden solas a Facturas con su inicio y su fin (id fijo para que dos dispositivos no la dupliquen).
  fxDetect()
    .filter(o => o.pz)
    .forEach(o => {
      const id = 'fx-pz-' + o.L.reduce((p, y) => (y.date < p.date ? y : p)).id;
      if (S.fixed.some(f => f.id === id)) return;
      const f = fxPzNew(o, id);
      o.L.forEach(y => (y.fid = f.id));
      S.fixed.push(f);
      n++;
    });
  return n;
}
/* Pago de Facturas para una compra a plazos detectada: empieza en el mes del primer cargo y acaba el último día del mes del último plazo. */
function fxPzNew(o, id) {
  const x = o.x,
    from = o.L.reduce((m, y) => (mon(y.date) < m ? mon(y.date) : m), mon(x.date)),
    last = mAdd(from, o.pz - 1);
  return {
    id,
    name: concept(x),
    t: 'g',
    amt: x.amt,
    cat: x.cat,
    day: +x.date.slice(8),
    k: o.k,
    from,
    until: last + '-' + p2(new Date(+last.slice(0, 4), +last.slice(5, 7), 0).getDate())
  };
}
