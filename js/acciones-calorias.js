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
    nuSel = null;
    nuDay = d > TD() ? TD() : d;
    render();
  },
  // «Seleccionar» en una comida; si ya se está eligiendo, marca (o desmarca) todo lo de esa comida.
  nuselm: m => {
    if (nuSel)
      return nuSelToca(
        nuDayL(nuDay)
          .filter(x => x.m === m)
          .map(x => x.id)
      );
    nuSel = new Set();
    nuSelPinta();
  },
  nuselx: () => {
    nuSel = null;
    nuSelPinta();
  },
  nuseldel: () => {
    const d = nuDay,
      antes = nuDayL(d),
      fuera = antes.filter(x => nuSel && nuSel.has(x.id)),
      ids = new Set(fuera.map(x => x.id));
    if (!fuera.length) return;
    const D = NU().dia;
    D[d] = antes.filter(x => !ids.has(x.id));
    if (!D[d].length) delete D[d];
    nuSel = null;
    ch();
    toast(fuera.length === 1 ? `Quitado: ${fuera[0].n}` : `Quitados ${fuera.length} alimentos`, () => {
      // Vuelven a su sitio, sin tocar lo que se haya cambiado o añadido mientras tanto.
      const A1 = new Map(nuDayL(d).map(x => [x.id, x])),
        era = new Set(antes.map(x => x.id));
      NU().dia[d] = [
        ...antes.filter(x => ids.has(x.id) || A1.has(x.id)).map(x => A1.get(x.id) || x),
        ...[...A1.values()].filter(x => !era.has(x.id))
      ];
      ch();
    });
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
