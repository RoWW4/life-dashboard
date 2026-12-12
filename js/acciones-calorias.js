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
  nuobj: () => nuObjForm(),
  /* Interruptor del ejercicio en Calorías: recuerda el modo para volver a él al encenderlo. */
  nuej: () => {
    const s = NU(),
      pf = s.obj && s.obj.perf;
    if (!pf) return nuObjForm();
    const m = nuEjMode(s.obj);
    if (m === 'no') pf.ej = pf.ej0 || 'real';
    else ((pf.ej0 = m), (pf.ej = 'no'));
    // Con el ejercicio aparte la base es «poca actividad»: recalcular si el objetivo salió de la fórmula.
    if (!pf.man && pf.edad && pf.alt && pf.peso) Object.assign(s.obj, nuGoal(pf));
    ch();
    toast(pf.ej === 'no' ? 'Ejercicio apagado: objetivo fijo' : '🔥 El ejercicio se suma a tu objetivo');
  },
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
