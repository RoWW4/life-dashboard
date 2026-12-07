'use strict';
/* Botones (data-a) de Salud (vistas/salud.js). Se añaden a A, que está en acciones.js. */
Object.assign(A, {
  sls: i => {
    salSec = i === 'salud' || i === 'sue' ? i : 'act';
    try {
      localStorage.setItem('ldb-salsec', salSec);
    } catch (e) {}
    render();
    scrollTo(0, 0);
  },
  alh: () => {
    const n = V('lh1'),
      d = V('lh2');
    if (!n || !d) return toast('Indica el nombre y la fecha');
    S.localHol = S.localHol.filter(h => h.d !== d);
    S.localHol.push({ d, n });
    ch();
  },
  dlhc: i =>
    CF('¿Eliminar este festivo?', () => {
      S.localHol = S.localHol.filter(h => h.d !== i);
      ch();
    }),
  dlh: i => {
    S.localHol = S.localHol.filter(h => h.d !== i);
    ch();
  },
  ape: () => {
    const n = V('pe1'),
      a = V('pe2'),
      b = V('pe3');
    if (!n || !a || !b) return toast('Indica nombre, desde y hasta');
    if (b < a) return toast('La fecha final es anterior a la inicial');
    S.periods.push({ id: id(), name: n, from: a, to: b });
    ch();
  },
  sai: () => {
    const d = V('sa1') || TD();
    if (d > TD()) return toast('La fecha no puede ser futura');
    const s = (S.salud = S.salud || { ini: [], len: SAL_LEN });
    if (s.ini.includes(d)) return toast('Ese día ya está apuntado');
    s.ini.push(d);
    s.ini.sort();
    ch();
    toast('Apuntado');
  },
  /* Recordatorio «¿Ya terminó?»: cambiar los días, guardarlo o dejarlo para otra vez. */
  safd: k => {
    const e = document.getElementById('safn');
    if (e) e.textContent = Math.min(12, Math.max(1, +e.textContent + +k));
  },
  saf: i => {
    const e = document.getElementById('safn'),
      n = e ? +e.textContent : 0;
    if (!(n >= 1)) return;
    S.salud.fin = { ...(S.salud.fin || {}), [i]: addD(i, n - 1) };
    ch();
    toast('Guardado: ' + n + ' días');
  },
  safno: i => {
    S.salud.finNo = i;
    ch();
  },
  /* Calendario: último día de esa vez, en un día de los marcados o poco después. */
  dmf: d => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const i = salIni(d);
    if (!i) return;
    S.salud.fin = { ...(S.salud.fin || {}), [i]: d };
    ch();
    toast('Ajustado: ' + (dd(d, i) + 1) + ' días');
  },
  sad: i =>
    CF('¿Quitar esta fecha?', () => {
      S.salud.ini = S.salud.ini.filter(d => d !== i);
      if (S.salud.fin && S.salud.fin[i]) {
        const f = { ...S.salud.fin };
        delete f[i];
        S.salud.fin = f;
      }
      ch();
    }),
  sah: () => {
    const R = salStats().L.slice().reverse();
    modal(
      `<h3>Histórico · ${R.length}</h3><div class="shist">${R.map((d, i) => {
        const f = (S.salud.fin || {})[d];
        return `<span>${fd(d)}${f ? ` <i>duró ${dd(f, d) + 1} d</i>` : ''}${R[i + 1] ? ` <i>${dd(d, R[i + 1])} d</i>` : ''}</span>`;
      }).join('')}</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`
    );
  },
  hls: () => hlSync(true),
  hlx: () => hlxOpen(),
  fitw: k => {
    fitW = Math.min(0, fitW + +k);
    const e = document.getElementById('hlbox');
    if (e) e.innerHTML = hlHTML();
  },
  fitmas: () => {
    fitN += 5;
    const e = document.getElementById('hlbox');
    if (e) e.innerHTML = hlHTML();
  },
  fitm: () => fitMOpen(),
  fitver: id => {
    const e = (HLE || []).find(x => x.id === id);
    if (e) modal(fitFicha(e));
  },
  fitmm: k => {
    const [y, m] = fitM.m.split('-').map(Number),
      x = new Date(y, m - 1 + +k, 1);
    fitM = { m: x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0'), d: null };
    const e = document.getElementById('fitm');
    if (e) e.innerHTML = fitMHTML();
  },
  fitmd: k => {
    fitM.d = fitM.d === k ? null : k;
    const e = document.getElementById('fitm');
    if (e) e.innerHTML = fitMHTML();
  },
  hlt: k => {
    hlTr = hlTr === +k ? null : +k;
    const e = document.getElementById('hlbox');
    if (e) e.innerHTML = hlHTML();
  },
  hlb: k => {
    hlSel = k;
    const e = document.getElementById('hlbox');
    if (e) e.innerHTML = hlHTML();
  },
  // Tocar una tarjeta (pasos, calorías, sueño, pulso): abre el histórico de ese dato.
  hlxo: k => {
    hlx.m = k;
    hlx.s = null;
    hlx.o = 0;
    hlxOpen();
  },
  hlxm: k => {
    hlx.m = k;
    hlx.s = null;
    const e = document.getElementById('hlx');
    if (e) e.innerHTML = hlxHTML();
  },
  hlxd: k => {
    hlx.p = k;
    hlx.o = 0;
    hlx.s = null;
    const e = document.getElementById('hlx');
    if (e) e.innerHTML = hlxHTML();
  },
  // Flechas del histórico: periodo anterior o siguiente.
  hlxn: k => {
    hlx.o = Math.min(0, hlx.o + +k);
    hlx.s = null;
    const e = document.getElementById('hlx');
    if (e) e.innerHTML = hlxHTML();
  },
  // Flechas de los 7 días: 7 días antes o después (trae de la nube los que falten).
  hlwk: async k => {
    hlWk = Math.min(0, hlWk + +k);
    hlSel = null;
    const e = document.getElementById('hlbox');
    await hlMas(addD(TD(), 7 * hlWk - 13)).catch(err => logErr('salud', err));
    if (e) e.innerHTML = hlHTML();
  },
  hlxs: k => {
    hlx.s = hlx.s === +k ? null : +k;
    const e = document.getElementById('hlx');
    if (e) e.innerHTML = hlxHTML();
  },
  // Objetivo de la semana: días con entreno (de 1 a 7).
  fobj: () =>
    CF(
      'Días con entreno a la semana (de 1 a 7)',
      v => {
        const n = pnum(v);
        if (!(n >= 1 && n <= 7) || n % 1) return toast('Pon un número de días entre 1 y 7');
        S.salud = { ini: [], len: SAL_LEN, ...(S.salud || {}) };
        S.salud.obj = { ...(S.salud.obj || {}), dias: n };
        ch();
        toast('Objetivo guardado');
      },
      String(fobjMeta())
    ),
  hlm: k => {
    const M = hlMeta(),
      P = k === 'pasos';
    CF(
      P ? 'Objetivo de pasos al día' : 'Objetivo de sueño (horas, por ejemplo 7,5)',
      v => {
        const n = pnum(v);
        if (!(n > 0)) return toast('Número no válido');
        if (P ? !(n >= 1000 && n <= 50000) : !(n >= 4 && n <= 12))
          return toast(P ? 'Pon entre 1.000 y 50.000 pasos' : 'Pon entre 4 y 12 horas');
        S.salud = { ini: [], len: SAL_LEN, ...(S.salud || {}), [k]: P ? Math.round(n) : Math.round(n * 60) };
        ch();
        toast('Objetivo guardado');
      },
      P ? String(M.pasos) : String(M.sueno / 60).replace('.', ',')
    );
  },
  sal: () => {
    const n = Math.round(+V('sa2')),
      m = Math.round(+V('sa3'));
    if (!(n >= 15 && n <= 60)) return toast('Pon un número de días entre 15 y 60');
    if (!(m >= 1 && m <= 10)) return toast('Los días marcados van de 1 a 10');
    S.salud = { ini: [], ...(S.salud || {}), len: n, dur: m };
    ch();
    toast('Guardado');
  }
});
