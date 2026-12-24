'use strict';
/* Compras en grupo: enlazar los Bizum que te devuelven parte de una compra (x.dev en el ingreso, x.mia y x.mano en el gasto; cuentas en js/interfaz.js). */
/* Desde la compra: se marcan las devoluciones y, si se quiere, se pone tu parte para ver lo que falta por cobrar. */
function devForm(x) {
  const mias = devsOf(x),
    // Ingresos de una semana antes a 60 días después de la compra que no sean ya de otra, y los que ya estén marcados.
    C = S.tx
      .filter(
        y =>
          y.t === 'i' && (mias.includes(y) || (!devP(y) && y.cat !== 'Nómina' && y.date >= addD(x.date, -7) && y.date <= addD(x.date, 60)))
      )
      .sort((a, b) => mias.includes(b) - mias.includes(a) || a.date.localeCompare(b.date));
  const o = modal(
    `<h3>Me devuelven parte</h3><div class="mu" style="margin:-4px 0 12px">${esc(x.desc || x.cat)} · ${fd(x.date)} · ${eur(x.amt)}</div>
    <div class="fs">${C.length ? `<div class="mu">Marca lo que te han devuelto de esta compra:</div><div class="dvl">${C.map(y => `<label class="dvr"><input type="checkbox" value="${y.id}" ${mias.includes(y) ? 'checked' : ''}><span class="g"><span class="tt">${esc(devName(y))}</span><span class="mu">${fd(y.date)}</span></span><b class="amt ok">+${eur(y.amt)}</b></label>`).join('')}</div>` : `<div class="mu">Aún no ha llegado ningún ingreso en esas fechas. Puedes poner tu parte y marcarlos cuando lleguen.</div>`}
    <label>Me han pagado en mano (€)<input id="dvh" inputmode="decimal" placeholder="Opcional: el total en efectivo" value="${x.mano > 0 ? esc(dec((+x.mano).toFixed(2).replace('.', ','))) : ''}"></label>
    <label>Mi parte (€)<input id="dvm" inputmode="decimal" placeholder="Opcional: para ver lo que falta por cobrar" value="${x.mia == null ? '' : esc(dec((+x.mia).toFixed(2).replace('.', ',')))}"></label>
    <div class="dvs" id="dvs" aria-live="polite"></div></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  const mk = () => [...o.querySelectorAll('.dvr input:checked')].map(e => e.value),
    // null: vacío · undefined: no vale
    num = i => {
      const t = o.querySelector(i).value.trim();
      if (!t) return null;
      const n = pnum(t);
      return n >= 0 && n <= x.amt ? cents(n) : undefined;
    },
    mia = () => num('#dvm'),
    mano = () => num('#dvh');
  const upd = () => {
    const ids = mk(),
      d = devSum(
        x,
        C.filter(y => ids.includes(y.id)),
        mia(),
        mano()
      );
    o.querySelector('#dvs').innerHTML =
      `<span>${eur(x.amt)} − ${eur(d.dev)}</span><b>${d.mio < 0 ? 'De más: ' + eur(-d.mio) : 'Tuyo: ' + eur(d.mio)}</b>${d.falta ? `<span class="chip wa">${I('clock', 'sm')} Faltan ${eur(d.falta)}</span>` : ''}`;
  };
  o.querySelectorAll('input').forEach(e => e.addEventListener('input', upd));
  upd();
  o.querySelector('#ok').onclick = () => {
    const m = mia(),
      h = mano(),
      ids = mk();
    if (h === undefined) return toast('Lo pagado en mano tiene que ser un importe entre 0 y ' + eur(x.amt));
    if (m === undefined) return toast('Tu parte tiene que ser un importe entre 0 y ' + eur(x.amt));
    C.forEach(c => {
      const y = S.tx.find(z => z.id === c.id);
      if (!y) return;
      if (ids.includes(y.id)) y.dev = x.id;
      else if (y.dev === x.id) delete y.dev;
    });
    const g = S.tx.find(z => z.id === x.id);
    if (g) {
      if (m == null) delete g.mia;
      else g.mia = m;
      if (h > 0) g.mano = h;
      else delete g.mano;
    }
    o.remove();
    ch();
    toast('Guardado');
  };
}
/* La nota de una compra, en su propia línea (en Amazon y similares, el concepto no dice qué se compró). */
const devNota = y => (txNote(y) ? `<span class="dvn">${I('file-text', 'sm')} ${esc(cap(txNote(y)))}</span>` : '');
/* Desde el ingreso: elegir de qué compra es la devolución (de 60 días antes a una semana después). fin (opcional): qué hacer tras elegirla. */
function devPick(x, fin) {
  const p = devP(x),
    C = S.tx
      .filter(y => y === p || (y.t === 'g' && y.date >= addD(x.date, -60) && y.date <= addD(x.date, 7)))
      .map(y => ({ y, f: devSum(y).falta, ig: Math.abs(y.amt - x.amt) <= DEVRED }))
      // También las que costaron menos que el Bizum (te lo pueden redondear hacia arriba).
      // Primero la elegida, las que tienen algo por cobrar y las de importe casi igual; después, de la más reciente a la más antigua.
      .sort((a, b) => (b.y === p) - (a.y === p) || !!b.f - !!a.f || b.ig - a.ig || b.y.date.localeCompare(a.y.date));
  const o = modal(
    `<h3>¿De qué compra es?</h3><div class="mu" style="margin:-4px 0 12px">${esc(devName(x))} · ${fd(x.date)} · +${eur(x.amt)}</div>
    <div class="fs"><input id="dvq" placeholder="Buscar compra, nota o importe" aria-label="Buscar compra, nota o importe"><div class="dvl" id="dvl"></div></div>
    <div class="acts">${p ? `<button class="btn ghost danger" id="dvno">Quitar enlace</button>` : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button></div>`
  );
  const box = o.querySelector('#dvl'),
    set = v => {
      const y = S.tx.find(z => z.id === x.id);
      if (!y) return;
      if (v) y.dev = v;
      else delete y.dev;
      o.remove();
      ch();
      toast(v ? 'Enlazado con su compra' : 'Enlace quitado');
      if (fin) fin();
    },
    draw = () => {
      const q = nt(o.querySelector('#dvq').value).trim(),
        T = C.filter(({ y }) => !q || nt((y.desc || '') + ' ' + txNote(y) + ' ' + y.cat + ' ' + eur(y.amt)).includes(q)),
        L = T.slice(0, 40);
      box.innerHTML = L.length
        ? L.map(
            ({ y, f }) =>
              `<button type="button" class="dvr${y === p ? ' on' : ''}" data-k="${y.id}">${tile(CI[y.cat] || 'package', col(y.cat))}<span class="g"><span class="tt">${esc(y.desc || y.cat)}</span>${devNota(y)}<span class="mu">${fd(y.date)}${f ? ' · Faltan ' + eur(f) : ''}</span></span><b class="amt neg">−${eur(y.amt)}</b></button>`
          ).join('') +
          (T.length > L.length
            ? `<div class="mu" style="padding:9px 4px">Hay ${T.length - L.length} más: búscala arriba por nombre, nota o importe.</div>`
            : '')
        : `<div class="mu">No hay compras así en los 60 días anteriores.</div>`;
      box.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => set(b.dataset.k)));
    };
  o.querySelector('#dvq').oninput = draw;
  draw();
  const no = o.querySelector('#dvno');
  if (no) no.onclick = () => set('');
}
/* Sugerencias de Movimientos: Bizum recibidos hace poco que aún no son de ninguna compra, con la compra que más encaja (o ninguna).
   Nunca se enlazan solos: hay que confirmarlo. x.ndv = «No es devolución»: no se vuelve a preguntar. */
const SUGD = 30,
  DEVRED = 1; // Diferencia (€) que se da por redondeo entre un Bizum y lo que costó la compra.
const devPend = () => {
  const min = addD(TD(), -SUGD);
  return S.tx
    .filter(
      x =>
        x.t === 'i' &&
        x.date >= min &&
        !devP(x) &&
        !x.ndv &&
        !x.nodev &&
        !x.keep &&
        !['Nómina', NOCNT].includes(x.cat) &&
        /^bizum de\s/i.test(x.desc || '')
    )
    .sort(txNewest());
};
/* Lo que escribió quien hizo el Bizum («Cine»), o '' si no puso nada. */
const devTxt = x => {
  const m = /(?:\s+concepto:?\s+|\s·\s)(.*)$/i.exec(x.desc || ''),
    c = m ? m[1].trim() : '';
  return /^(sin concepto|bizum de\s.*)$/i.test(c) ? '' : c;
};
/* [{x, y}]: cada Bizum pendiente con su compra propuesta (y = null si no hay pistas). */
function devSugs() {
  const P = devPend();
  if (!P.length) return [];
  const min = addD(
      P.reduce((a, x) => (x.date < a ? x.date : a), P[0].date),
      -SUGD
    ),
    // Lo que queda por devolver de cada compra y los Bizum que ya son suyos (o se le proponen).
    C = S.tx
      .filter(
        y => y.t === 'g' && y.date >= min && y.cat !== NOCNT && y.cat !== 'Préstamos' && !isFixTx(y) && !/^bizum /i.test(y.desc || '')
      )
      .map(y => {
        const H = devsOf(y),
          s = devSum(y, H);
        return {
          y,
          H,
          nota: nt(txNote(y)).trim().split(' '),
          w: nt((y.desc || '') + ' ' + txNote(y))
            .trim()
            .split(' '),
          falta: s.falta,
          cab: y.mia == null ? cents(y.amt - s.dev) : s.falta
        };
      }),
    out = new Map();
  const best = (x, vecinos) => {
    const c = devTxt(x),
      cat = c ? devCat('concepto ' + c) : '',
      W = nt(c)
        .trim()
        .split(' ')
        .filter(w => w.length > 3),
      N = nt(devName(x).split(' · ')[0])
        .trim()
        .split(' ')
        .filter(w => w.length > 2);
    let top = null;
    for (const e of C) {
      const d = dd(x.date, e.y.date);
      // Mismo importe que la compra entera (o casi, si es un encargo): se admite que pagaran antes o con redondeo.
      const dif = e.H.length ? 99 : Math.abs(e.y.amt - x.amt),
        ig = dif < 0.005 || (dif <= DEVRED && encOf(e.y) > 0);
      if (d < (ig ? -7 : -1) || d > SUGD || (!ig && e.cab < x.amt - 0.005)) continue;
      // Pistas: el importe, quien lo manda está en la nota («Encargo Ana»), la misma palabra («Cine» → «Cines…»), la categoría que dice el concepto, que falte algo por cobrar
      // u otros Bizum de esa compra llegados en los mismos días.
      const pal = W.some(w => e.w.some(v => v.length > 3 && (v.startsWith(w) || w.startsWith(v)))),
        mc = !!cat && (cat === e.y.cat || (isSplit(e.y) && e.y.parts.some(p => p.cat === cat))),
        nom = N.some(w => e.nota.includes(w)),
        ve = vecinos && e.H.some(h => Math.abs(dd(h.date, x.date)) <= 2),
        p = (ig ? 4 : 0) + (nom ? 5 : 0) + (pal ? 6 : 0) + (mc ? 4 : 0) + (e.falta > 0 ? 3 : 0) + (ve ? 3 : 0);
      if (!p || (cat && !mc && !pal && !ig && !nom)) continue;
      const r = e.y.amt / x.amt,
        n = p + (Math.abs(r - Math.round(r)) < 0.02 && r > 1.5 && r < 12.5 ? 1 : 0) + (d <= 4 ? 2 : d <= 10 ? 1 : 0) - Math.abs(d) / 100;
      if (!top || n > top.n) top = { e, n };
    }
    if (!top) return;
    out.set(x, top.e.y);
    top.e.H.push(x);
    top.e.cab = cents(top.e.cab - x.amt);
  };
  // Primero los que tienen pistas propias; los demás, después, por lo que llegó a la vez.
  P.forEach(x => best(x, false));
  P.filter(x => !out.has(x)).forEach(x => best(x, true));
  return P.map(x => ({ x, y: out.get(x) || null }));
}
/* Aviso arriba en Movimientos; al tocarlo se abre devAsk. */
const devSugHTML = () => {
  const n = devPend().length;
  return n
    ? `<button class="dvav" data-a="dvas">${I('arrow-down-left')}<span class="g"><b>${n} Bizum sin enlazar</b><span class="mu">Toca para decir de qué ${n === 1 ? 'compra es' : 'compras son'}</span></span>${I('chevron-right')}</button>`
    : '';
};
/* Pregunta de uno en uno de qué compra es cada Bizum. luego = los que se dejan para otro momento; k y tot = «Bizum k de tot». */
function devAsk(luego = [], k = 1, tot = 0) {
  const L = devSugs().filter(({ x }) => !luego.includes(x.id));
  if (!L.length) return;
  const { x, y } = L[0],
    n = Math.max(tot, k + L.length - 1);
  const o = modal(
    `<h3>¿De qué compra es?</h3><div class="mu" style="margin:-4px 0 6px">Bizum ${k} de ${n}</div>
    <div class="dvas"><div>${esc(devName(x))}</div><div class="big ok">+${eur(x.amt)}</div><div class="mu">${fd(x.date)}</div></div>
    <div class="dvac">${y ? `${tile(CI[y.cat] || 'package', col(y.cat))}<span class="g"><b class="tt">${esc(y.desc || y.cat)}</b>${devNota(y)}<span class="mu">${fd(y.date)}</span></span><b>${eur(y.amt)}</b>` : '<span class="mu">No sé de qué compra es: elígela tú.</span>'}</div>
    <div class="dvab">${y ? `<button class="btn" id="dvsi">Sí, es de esta</button>` : ''}<button class="btn${y ? ' ghost' : ''}" id="dvot">${y ? 'Otra compra' : 'Elegir compra'}</button><button class="btn ghost" id="dvnd" title="Es dinero tuyo (un regalo, algo que vendiste…): no volver a preguntar">No es devolución</button></div>
    <div class="acts"><button class="btn ghost" data-close>Cerrar</button><span class="sp"></span>${L.length > 1 ? `<button class="btn ghost" id="dvlu">Siguiente</button>` : ''}</div>`
  );
  const sig = mas => {
      o.remove();
      devAsk(mas ? [...luego, x.id] : luego, k + 1, n);
    },
    // Guarda clave = valor en el Bizum, con «Deshacer», y pasa al siguiente.
    pon = (c, v, t) => {
      const z = S.tx.find(q => q.id === x.id);
      if (z) {
        z[c] = v;
        ch();
        toast(t, () => {
          const w = S.tx.find(q => q.id === x.id);
          if (w) delete w[c];
          ch();
        });
      }
      sig();
    };
  if (y) o.querySelector('#dvsi').onclick = () => pon('dev', y.id, 'Enlazado con ' + (y.desc || y.cat));
  o.querySelector('#dvnd').onclick = () => pon('ndv', true, 'No se volverá a preguntar por este Bizum');
  o.querySelector('#dvot').onclick = () => {
    const z = S.tx.find(q => q.id === x.id);
    o.remove();
    if (z) devPick(z, () => devAsk(luego, k + 1, n));
  };
  const lu = o.querySelector('#dvlu');
  if (lu) lu.onclick = () => sig(true);
}
