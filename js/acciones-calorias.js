'use strict';
/* Botones (data-a) de la pestaña «Calorías» de Menú (vistas/calorias.js). Se añaden a A, que está en acciones.js. */
Object.assign(A, {
  cktab: i => {
    ckTab = i === 'kcal' || i === 'compra' ? i : 'rec';
    try {
      localStorage.setItem('ldb-cktab', ckTab);
    } catch (e) {}
    render();
  },
  nuday: d => {
    nuDay = d > TD() ? TD() : d;
    render();
  },
  nuadd: m => nuAdd(m || undefined),
  nugsave: m => nuGrupoForm(m),
  nugedit: i => nuGrupoForm(null, i),
  nugrupos: () => nuGrLista(),
  nugput: i => nuPutGrupo(i),
  // Quita del día que se está viendo los alimentos de un grupo apuntado en una comida; el grupo guardado no se toca.
  nugquit: i => {
    const [m, k] = i.split('|'),
      s = NU(),
      d = nuDay,
      gi = nuGrsIn(
        m,
        nuDayL(d).filter(x => x.m === m)
      ).G[k];
    if (!gi) return;
    const ids = new Set(gi.en.map(x => x.id));
    s.dia[d] = s.dia[d].filter(x => !ids.has(x.id));
    if (!s.dia[d].length) delete s.dia[d];
    ch();
    toast(`Quitado: ${gi.g.n}`, () => {
      (s.dia[d] = s.dia[d] || []).push(...gi.en);
      ch();
    });
  },
  nuobj: () => nuObjForm(),
  nupesos: () => nuPesoLista(),
  // Desde «Mi día»: abre Menú en la pestaña Calorías.
  nupesoir: () => {
    A.go('comidas');
    A.cktab('kcal');
  },
  nupesoc: () => nuPesoCadaForm(),
  nupeso: i => nuPesoForm(i ? (NU().peso || []).find(x => x.id === i) : null),
  nued: i => {
    const x = nuDayL(nuDay).find(y => y.id === i);
    if (!x) return;
    x.b ? nuQtyForm({ un: x.un, uw: x.uw, ...(nuFood(x.fid) || {}), id: x.id, n: x.n, e: x.e, b: x.b }, x.m, x) : nuQuick(x.m, x);
  },
  nucopy: m => {
    const L = nuDayL(addD(nuDay, -1)).filter(x => x.m === m);
    if (!L.length) return;
    const s = NU(),
      nuevos = L.map(x => ({ ...x, id: id() }));
    (s.dia[nuDay] = s.dia[nuDay] || []).push(...nuevos);
    ch();
    const ids = new Set(nuevos.map(x => x.id)),
      d = nuDay;
    toast(`Copiado lo de ayer · ${nuSum(nuevos).kcal} kcal`, () => {
      s.dia[d] = (s.dia[d] || []).filter(x => !ids.has(x.id));
      if (!s.dia[d].length) delete s.dia[d];
      ch();
    });
  }
});
