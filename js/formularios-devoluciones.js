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
/* Desde el ingreso: elegir de qué compra es la devolución (de 60 días antes a una semana después). */
function devPick(x) {
  const p = devP(x),
    C = S.tx
      .filter(y => y === p || (y.t === 'g' && y.amt >= x.amt - 0.005 && y.date >= addD(x.date, -60) && y.date <= addD(x.date, 7)))
      .map(y => ({ y, f: devSum(y).falta }))
      // Primero la elegida y las que tienen algo por cobrar; después, de la más reciente a la más antigua.
      .sort((a, b) => (b.y === p) - (a.y === p) || !!b.f - !!a.f || b.y.date.localeCompare(a.y.date));
  const o = modal(
    `<h3>¿De qué compra es?</h3><div class="mu" style="margin:-4px 0 12px">${esc(devName(x))} · ${fd(x.date)} · +${eur(x.amt)}</div>
    <div class="fs"><input id="dvq" placeholder="Buscar compra o importe" aria-label="Buscar compra o importe"><div class="dvl" id="dvl"></div></div>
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
    },
    draw = () => {
      const q = nt(o.querySelector('#dvq').value).trim(),
        L = C.filter(({ y }) => !q || nt((y.desc || '') + ' ' + y.cat + ' ' + eur(y.amt)).includes(q)).slice(0, 40);
      box.innerHTML = L.length
        ? L.map(
            ({ y, f }) =>
              `<button type="button" class="dvr${y === p ? ' on' : ''}" data-k="${y.id}">${tile(CI[y.cat] || 'package', col(y.cat))}<span class="g"><span class="tt">${esc(y.desc || y.cat)}</span><span class="mu">${fd(y.date)}${f ? ' · Faltan ' + eur(f) : ''}</span></span><b class="amt neg">−${eur(y.amt)}</b></button>`
          ).join('')
        : `<div class="mu">No hay compras así en los 60 días anteriores.</div>`;
      box.querySelectorAll('[data-k]').forEach(b => (b.onclick = () => set(b.dataset.k)));
    };
  o.querySelector('#dvq').oninput = draw;
  draw();
  const no = o.querySelector('#dvno');
  if (no) no.onclick = () => set('');
}
