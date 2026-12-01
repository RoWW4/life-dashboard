'use strict';
/* Botones (data-a) de la sección «Menú» (vistas/comidas.js). Se añaden a A, que está en acciones.js. */
Object.assign(A, {
  cktab: i => {
    ckTab = i;
    try {
      localStorage.setItem('ldb-cktab', i);
    } catch (e) {}
    if (view !== 'comidas') view = 'comidas';
    render();
    window.scrollTo(0, 0);
  },
  ckwk: i => {
    ckWk = +i ? addD(ckWk, 7 * +i) : ckMon(TD());
    render();
  },
  ckpref: () => ckPrefForm(),
  ckrn: () => ckRecForm(),
  ckimp: () => ckImport(),
  ckr: i => ckDetail(i),
  ckfav: i => {
    const r = ckRec(i);
    if (!r) return;
    r.fav = !r.fav;
    if (!r.fav) delete r.fav;
    ch();
    toast(r.fav ? 'Añadida a favoritas' : 'Quitada de favoritas');
  },
  ckpick: i => {
    const [d, m] = i.split('|');
    ckPick(d, m);
  },
  cke: i => ckEntMenu(i),
  ckday: i => ckDayMenu(i),
  ckfill: () => ckFillForm(),
  ckdup: () => ckDupForm(),
  // Más opciones de la semana
  ckwm: () => {
    const o = modal(
      `<h3>Semana ${ckWkLabel(ckWk).r}</h3><div class="dmn"><button class="btn ghost" data-k="dup">${I('copy-plus', 'sm')} Copiar a otra semana</button><button class="btn ghost" data-k="save">${I('save', 'sm')} Guardar como menú</button><button class="btn ghost" data-k="pref">${I('users', 'sm')} Preferencias (comensales, comidas, alimentos que evitas)</button><button class="btn ghost danger" data-k="clr">${I('eraser', 'sm')} Vaciar la semana</button></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`
    );
    o.querySelectorAll('[data-k]').forEach(
      b => (b.onclick = () => (o.remove(), { dup: A.ckdup, save: A.cksave, pref: A.ckpref, clr: A.ckclr }[b.dataset.k]()))
    );
  },
  cksave: () => ckSaveForm(),
  ckclr: () => {
    const W = ckWeek(),
      n = W.reduce((a, d) => a + ML.reduce((b, [m]) => b + ckSlot(d, m).length, 0), 0);
    if (!n) return toast('Esta semana ya está vacía');
    CF(`¿Vaciar la semana ${ckWkLabel(ckWk).r}? (${n} plato${n === 1 ? '' : 's'})`, () => {
      const old = {};
      W.forEach(d => {
        if (CK().plan[d]) old[d] = CK().plan[d];
        delete CK().plan[d];
      });
      ch();
      toast('Semana vaciada', () => {
        Object.assign(CK().plan, old);
        ch();
      });
    });
  },
  ckuse: i => ckUseForm(i),
  cktpm: i => ckTplMenu(i),
  // Filtros de Recetas
  ckff: () => {
    ckF.fav = !ckF.fav;
    render();
  },
  ckft: i => {
    ckF.t = ckF.t === +i ? 0 : +i;
    render();
  },
  ckfh: () => {
    ckF.hv = !(ckF.hv || ckF.have);
    if (!ckF.hv) ckF.have = '';
    render();
  },
  ckfx: () => {
    Object.assign(ckF, { fav: false, t: 0, cat: '', ml: '' });
    render();
  },
  // Lista de la compra de la semana
  cklt: k => {
    const lr = ckL(),
      sid = lr.sh[k],
      s = sid && S.shop.find(x => x.id === sid);
    if (s) s.done = !s.done;
    else if (lr.ok[k]) delete lr.ok[k];
    else lr.ok[k] = 1;
    ch();
  },
  cklq: k => {
    const it = ckNeeds().find(x => x.k === k);
    if (!it) return;
    CF(
      `Cantidad de ${it.n.toLowerCase()}`,
      v => {
        v = (v || '').trim();
        const lr = ckL();
        if (it.man) {
          const x = lr.x.find(y => y.id === it.man);
          if (x) x.q = v;
        } else lr.q[k] = v;
        ch();
      },
      it.amt || ''
    );
  },
  cklx: k => {
    const lr = ckL();
    if (k.startsWith('x:')) lr.x = lr.x.filter(x => 'x:' + x.id !== k);
    else lr.no[k] = 1;
    ch();
    toast('Quitado de la lista', () => {
      delete ckL().no[k];
      ch();
    });
  },
  cklx2: () => {
    const e = $('#ckx'),
      v = (e && e.value.trim()) || '';
    if (!v) return toast('Escribe qué quieres añadir');
    const p = parseIng(v);
    ckL().x.push({ id: id(), n: p.n, q: fmtQ(p.q, p.u) });
    ch();
    setTimeout(() => $('#ckx') && $('#ckx').focus(), 30);
  },
  cklr: () =>
    CF('¿Volver a poner lo que quitaste y las cantidades de las recetas?', () => {
      const lr = ckL();
      lr.no = {};
      lr.q = {};
      ch();
    }),
  // Pasar lo pendiente a la lista de Compra (con la cantidad en el nombre) y recordar el enlace para marcarlo aquí también.
  cksend: () => {
    const lr = ckL(),
      P = ckNeeds().filter(x => x.st === '');
    if (!P.length) return;
    P.forEach(it => (lr.sh[it.k] = ckShopAdd(it.n, it.amt)));
    ch();
    toast(`${P.length} pasado${P.length === 1 ? '' : 's'} a la lista de Compra`);
  }
});
