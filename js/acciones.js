'use strict';
/* Acciones de los botones (data-a) de toda la app. */
/* ---------- acciones ---------- */
const V = i => {
  const e = document.getElementById(i);
  return e ? e.value.trim() : '';
};
/* Cambiar de día una tarea (pasar a mañana o soltarla en un día del calendario). El aviso de Telegram se mueve con ella
   (si quedara en el pasado, se quita y avisa 1 día antes) y las repetitivas mensuales toman el nuevo día del mes. */
function taskMv(t, nd) {
  const was = { due: t.due, rem: t.rem, rd: t.rd };
  if (t.rem && t.due) {
    const r = addD(t.rem.slice(0, 10), dd(nd, t.due)) + t.rem.slice(10);
    if (r < TD() + 'T' + new Date().toTimeString().slice(0, 5)) delete t.rem;
    else t.rem = r;
  }
  delete t.rd;
  t.due = nd;
  return [t.id, was];
}
// Deshacer: devuelve a cada tarea su fecha y su aviso de antes.
const taskUndo = L => () => {
  L.forEach(([i, was]) => {
    const x = S.tasks.find(y => y.id === i);
    if (x) Object.entries(was).forEach(([k, v]) => (v === undefined ? delete x[k] : (x[k] = v)));
  });
  ch();
};
function taskMove(i, nd) {
  const t = S.tasks.find(x => x.id === i);
  if (!t || t.due === nd) return;
  const L = [taskMv(t, nd)];
  ch();
  toast(nd === addD(TD(), 1) ? 'Pasada a mañana' : 'Movida al ' + fd(nd), taskUndo(L));
}
const A = {
  go: i => {
    // Ajustes se abre en su lista (móvil) o, con «ajus:panel», directamente en ese panel.
    if (/^ajus/.test(i)) {
      ajSub = i.split(':')[1] || '';
      i = 'ajus';
      if (view === i) window.scrollTo(0, 0);
    }
    // Al entrar en Finanzas desde el menú, vuelve a la última pestaña abierta.
    view = i === 'fin' && secOf(view) !== 'fin' ? dinLast : i;
    if (i === 'comidas' && typeof ckW === 'object') ckW.paso = -1; // Menú abre siempre su entrada (recetas), no el asistente
    render();
  },
  sd: i => {
    selD = i;
    render();
  },
  dm: i => dayMenu(i),
  dmt: i => taskForm(null, { due: i }),
  dmc: i => taskForm(null, { area: 'Cumpleaños', rep: 'Anual', due: i }),
  dmv: i => vacForm(i),
  dmh: i =>
    CF(
      'Nombre del festivo',
      n => {
        if (!(n = (n || '').trim())) return toast('Indica el nombre');
        S.localHol = S.localHol.filter(h => h.d !== i);
        S.localHol.push({ d: i, n });
        ch();
        toast('Festivo apuntado');
      },
      'Fiesta local'
    ),
  dms: i => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    const s = (S.salud = S.salud || { ini: [], len: SAL_LEN });
    if (s.ini.includes(i)) {
      s.ini = s.ini.filter(d => d !== i);
      ch();
      return toast('Quitado');
    }
    if (i > TD()) return toast('La fecha no puede ser futura');
    s.ini.push(i);
    s.ini.sort();
    selD = i;
    ch();
    toast('Apuntado: se marcan ' + salStats().dur + ' días');
  },
  pm: i => {
    cm = new Date(cm.getFullYear(), cm.getMonth() + +i, 1);
    render();
  },
  fm: i => {
    finOff = Math.min(0, finOff + +i);
    render();
  },
  cy: (i, el) => catYear(i, +el.dataset.y),
  yr: i => {
    yrOff = Math.min(0, yrOff + +i);
    render();
  },
  gm: i => {
    gOff = Math.min(0, gOff + +i);
    render();
  },
  mv: i => {
    const [v, k, d] = i.split('|'),
      keys = [...(VIS[v] || [])],
      j = keys.indexOf(k),
      n = j + +d;
    if (j < 0 || n < 0 || n >= keys.length) return;
    keys.splice(j, 1);
    keys.splice(n, 0, k);
    S.order[v] = keys;
    ch();
  },
  ttab: i => {
    tTab = i;
    render();
    window.scrollTo(0, 0);
  },
  gp: i => {
    grp = i;
    render();
  },
  tfa: i => {
    tfa = i;
    render();
    const b = $('.tfil .on');
    if (b) b.scrollIntoView({ block: 'nearest', inline: 'center' });
  },
  fl: i => {
    flt = i;
    render();
  },
  xp: i => {
    exp[i] = !exp[i];
    if (i === 'carmap') carMapV = null; // el mapa del coche vuelve a centrarse al abrirlo
    if (i === 'vivmap') vivMapV = null; // y el de vivienda, a enseñarlas todas
    if (i === 'tx') txRefresh();
    else render();
  },
  // Ancho del panel: pasa al siguiente (1/3 → 1/2 → 2/3 → completo → 1/3) partiendo del que tiene ahora en pantalla.
  sz: (i, b) => {
    const c = b.closest('.card'),
      now = +(getComputedStyle(c).gridColumnStart.match(/\d+/) || [12])[0],
      W = [4, 6, 8, 12],
      n = W.find(w => w > now) || 4;
    SZ[i] = n;
    try {
      localStorage.setItem('ldb-size', JSON.stringify(SZ));
    } catch (e) {
      logErr('almacenamiento', e, 'ancho');
    }
    render();
    toast('Ancho del panel: ' + SZN[n]);
  },
  txm: () => {
    txN += matchMedia('(max-width:760px)').matches ? 10 : 40;
    txRefresh();
  },
  cd: i => {
    if (view !== 'fin') {
      view = 'fin';
      finOff = 0;
      render();
    }
    catDetail(i);
  },
  // Desglose de una categoría: desplegar los movimientos de un concepto que sale varias veces.
  cdx: (i, b) => {
    const l = b.nextElementSibling;
    l.hidden = !l.hidden;
    b.setAttribute('aria-expanded', !l.hidden);
  },
  txfc: (i, el) => {
    txf.cat = el.value;
    txRefresh();
  },
  // Un mes concreto («m:AAAA-MM») mueve toda la sección a ese mes; el resto son periodos alrededor del mes que se ve.
  txfp: (i, el) => {
    const v = el.value;
    if (v.startsWith('m:')) {
      const n = new Date();
      finOff = +v.slice(2, 6) * 12 + +v.slice(7, 9) - (n.getFullYear() * 12 + n.getMonth() + 1);
      txf.per = 'mes';
      render();
    } else {
      txf.per = v;
      txRefresh();
    }
  },
  txft: i => {
    txf.t = i;
    render();
  },
  txr: () => {
    txf = { q: '', cat: '', per: 'mes', t: '' };
    render();
  },
  add: () => addPicker(),
  nt: () => taskForm(),
  nc: () => taskForm(null, { area: 'Cumpleaños', rep: 'Anual' }),
  nx: () => txForm(),
  et: i => taskForm(S.tasks.find(x => x.id === i)),
  tt: i => {
    const t = S.tasks.find(x => x.id === i);
    if (!t) return;
    t.done = !t.done;
    // Confeti si con esta ya no queda nada para hoy (ni atrasado).
    const td = TD();
    if (t.done && t.due && t.due <= td && !S.tasks.some(x => !x.done && x.due && x.due <= td)) setTimeout(confeti, 150);
    if (t.done) t.doneAt = TD();
    else delete t.doneAt;
    // Desmarcada por error: se quita la siguiente que se creó al marcarla (si sigue pendiente).
    if (!t.done && t.nx) {
      S.tasks = S.tasks.filter(
        x =>
          !(
            x.id === t.nx &&
            !x.done &&
            !(x.st || []).some(p => p.ok) &&
            (!x.notes || (t.area === 'Cumpleaños' && JSON.stringify(x.notes) === JSON.stringify(t.notes)))
          )
      );
      delete t.nx;
    }
    let msg = t.done ? 'Completada' : '';
    if (t.done && t.rep) {
      // La siguiente nunca queda atrasada: si la tarea iba con retraso, se salta hasta después de hoy (manteniendo su ritmo).
      // Sin fecha, se cuenta desde hoy.
      const base = t.due || td,
        day = t.rd || +base.slice(8);
      let nd = nextDue(base, t.rep, day);
      for (let k = 0; nd <= td && k < 1000; k++) nd = nextDue(nd, t.rep, day);
      if (!S.tasks.some(x => !x.done && x.title === t.title && x.due === nd)) {
        const nid = id();
        S.tasks.push({
          id: nid,
          title: t.title,
          due: nd,
          pr: t.pr,
          area: t.area,
          rep: t.rep,
          tm: t.tm || '',
          done: false,
          ca: Date.now(),
          ...(repPaso(t.rep).m ? { rd: day } : {}),
          ...(t.rem && t.due ? { rem: addD(nd, dd(t.rem.slice(0, 10), t.due)) + t.rem.slice(10) } : {}),
          // Los pasos se repiten, sin marcar.
          ...(t.st && t.st.length ? { st: t.st.map(x => ({ id: x.id, tx: x.tx })) } : {}),
          // Un cumpleaños se lleva al año siguiente su año de nacimiento y sus ideas de regalo (y lo ya regalado).
          ...(t.area === 'Cumpleaños' && t.by ? { by: t.by } : {}),
          ...(t.area === 'Cumpleaños' && t.notes && t.notes.length ? { notes: t.notes.map(x => ({ ...x })) } : {})
        });
        t.nx = nid;
        msg = '🔁 Próxima: ' + fd(nd);
      }
    }
    ch();
    // Al completar, unos segundos para deshacerlo (también quita la siguiente que se haya creado).
    if (msg) toast(msg, () => A.tt(i));
  },
  // Aplazar una tarea de hoy o atrasada; el aviso de Telegram se mueve con ella.
  tpp: i => taskWhen(i),
  // «?» de Reglas de clasificación: enseña u oculta la explicación (no se guarda).
  rhelp: () => {
    exp.rhelp = !exp.rhelp;
    render();
  },
  // Pasar a hoy todas las tareas atrasadas de una vez (con deshacer).
  tahoy: () => {
    const T = S.tasks.filter(t => !t.done && t.due && t.due < TD());
    if (!T.length) return;
    const L = T.map(t => taskMv(t, TD()));
    ch();
    toast(T.length === 1 ? '1 tarea pasada a hoy' : T.length + ' tareas pasadas a hoy', taskUndo(L));
  },
  dt: i =>
    CF('¿Eliminar esta tarea definitivamente?', () => {
      const k = S.tasks.findIndex(x => x.id === i),
        t = S.tasks[k];
      if (!t) return;
      S.tasks.splice(k, 1);
      ch();
      toast('Tarea eliminada', () => {
        if (!S.tasks.some(x => x.id === i)) S.tasks.splice(Math.min(k, S.tasks.length), 0, t);
        ch();
      });
    }),
  // Plan de ahorro: lo que te permites gastar en el día a día (sin fijos). Es solo para calcular el ahorro;
  // no cambia el «Tope mensual» (S.budget) que usan «Gasto del mes» y la tarjeta de arriba.
  ptope: () =>
    CF(
      'Para gastar este mes, sin contar los fijos (€)',
      v => {
        const a = pnum(v);
        if (!(a >= 0)) return toast('Importe no válido');
        S.planTope = a;
        S.topeH[MN(new Date())] = a;
        planSim = null;
        ch();
      },
      String(S.planTope || '')
    ),
  pnl: i => panelsForm(i),
  wa: () => {
    const n = V('w1');
    if (!n) return toast('Escribe qué te gustaría');
    const p = pnum(V('w2')) || 0;
    const w = { id: id(), n: n.slice(0, 80), p, need: false, cu: 'pronto', at: TD() };
    S.wish.push(w);
    wGoalNew(w);
    ch();
    $('#w1') && $('#w1').focus();
    toast(`💭 Apuntado · Se piensa ${wWait(p)} días`);
  },
  we: i => {
    const w = S.wish.find(x => x.id === i);
    if (w) wishForm(w);
  },
  wn: i => {
    const w = S.wish.find(x => x.id === i);
    if (!w) return;
    w.need = !w.need;
    ch();
  },
  wl: i => {
    const w = S.wish.find(x => x.id === i);
    if (!w) return;
    w.cu = WCU[(wCuI(w) + 1) % WCU.length][0];
    delete w.lv;
    ch();
  },
  wd: i => {
    const w = S.wish.find(x => x.id === i);
    if (!w) return;
    w.done = TD();
    const back = wGoalDrop(w);
    ch();
    toast('🎉 ¡Disfrútalo!', () => {
      delete w.done;
      if (back) back();
      ch();
    });
  },
  wu: i => {
    const w = S.wish.find(x => x.id === i);
    if (!w) return;
    delete w.done;
    ch();
  },
  wg: i => {
    const w = S.wish.find(x => x.id === i);
    if (!w) return;
    if (+w.p > 0) {
      wGoalNew(w);
      ch();
      toast('🐷 Meta de ahorro creada');
    } else goalForm(null, { n: w.n, obj: 0 }, gid => (w.goal = gid));
  },
  wsrt: i => {
    wSort = i;
    render();
  },
  as: () => {
    if (!V('s1')) return toast('Escribe un producto');
    A.ssg(shopKey(V('s1')), V('s1'));
  },
  // Añade un producto de las sugerencias (o el escrito, n) y deja la casilla lista para el siguiente.
  ssg: (k, n) => {
    const o = S.shopN[k],
      ya = S.shop.some(x => !x.done && shopKey(x.name) === k);
    n = o ? o.n : typeof n === 'string' ? n : '';
    if (!n) return;
    shAdd = '';
    if (ya) render();
    else {
      shopAdd(n, 1, (o && o.p) || 0);
      ch();
    }
    toast(ya ? 'Ya está en la lista' : '🛒 ' + cap(n) + ' añadido');
    // En el móvil, solo si ya se estaba escribiendo: al elegir sugerencias no sale el teclado.
    const e = $('#s1');
    if (e && (!TACTIL.matches || document.body.classList.contains('kb'))) e.focus();
  },
  sq: i => {
    const o = S.shopN[i];
    if (!o) return;
    if (shopQEdit) {
      delete S.shopN[i];
      return ch();
    }
    if (S.shop.some(x => !x.done && shopKey(x.name) === i)) return toast('Ya está en la lista');
    shopAdd(o.n, 1, o.p || 0);
    ch();
    toast('🛒 ' + o.n + ' añadido');
  },
  scan: () => scanOpen(),
  stt: i => {
    shopTab = i || '';
    render();
  },
  stm: () => storesEdit(),
  sqe: () => {
    shopQEdit = !shopQEdit;
    render();
  },
  ts: i => {
    const s = S.shop.find(x => x.id === i);
    s.done = !s.done;
    ch();
  },
  // Compra: cambiar entre lista y cuadrados (se recuerda).
  shv: () => {
    S.shopView = S.shopView === 'mos' ? '' : 'mos';
    ch();
  },
  // Toque en un cuadrado de la compra: comprado, con «Deshacer».
  tsm: i => {
    const s = S.shop.find(x => x.id === i);
    if (!s) return;
    s.done = true;
    ch();
    toast('✓ ' + s.name, () => {
      s.done = false;
      ch();
    });
  },
  es: i => shopEdit(S.shop.find(x => x.id === i)),
  ds: i => {
    S.shop = S.shop.filter(x => x.id !== i);
    ch();
  },
  // − y + de las unidades; con 1, el − borra (con «Deshacer» por si acaso).
  sqp: i => {
    const s = S.shop.find(x => x.id === i);
    if (!s) return;
    s.qty = (s.qty || 1) + 1;
    ch();
  },
  sqm: i => {
    const k = S.shop.findIndex(x => x.id === i),
      s = S.shop[k];
    if (!s) return;
    if (s.qty > 1) {
      s.qty--;
      return ch();
    }
    S.shop.splice(k, 1);
    ch();
    toast('🗑️ ' + s.name + ' quitado', () => {
      S.shop.splice(Math.min(k, S.shop.length), 0, s);
      ch();
    });
  },
  cs: () =>
    CF('¿Quitar los productos comprados?', () => {
      S.shop = S.shop.filter(x => !x.done);
      ch();
    }),
  hs: () => {
    const n = addShop(V('hs'));
    if (!n) return toast('Escribe un producto nuevo');
    ch();
    $('#hs') && $('#hs').focus();
  },
  vs: () =>
    listen(t => {
      const n = addShop(t.replace(/^(?:a la compra|compra)[:,]?\s*/i, ''));
      ch();
      toast('🛒 ' + n + ' producto(s) añadidos');
    }, 'Di los productos, por ejemplo: «leche, dos de pan y tomates».'),
  vm: () =>
    listen(
      voice,
      'Por ejemplo: «compra leche y pan», «gasto 12 en farmacia», «recuérdame llamar al taller el viernes a las 10 en la categoría coche» o «vacaciones del 22 al 26 de diciembre».',
      preview
    ),
  dx: i => {
    CF('¿Eliminar este movimiento?', () => {
      const k = S.tx.findIndex(y => y.id === i),
        x = S.tx[k];
      if (!x) return;
      S.tx.splice(k, 1);
      ch();
      toast('Movimiento eliminado', () => {
        if (!S.tx.some(y => y.id === i)) S.tx.splice(Math.min(k, S.tx.length), 0, x);
        ch();
      });
    });
  },
  txc: (i, el) => {
    const x = S.tx.find(y => y.id === i);
    x.cat = el.value;
    delete x.pdev;
    ch();
    if (fromBank(x) && x.t === 'g') {
      const w =
        nt(x.desc)
          .trim()
          .split(' ')
          .filter(s => s.length >= 3 && !/^(compra|pago|tarjeta|recibo|transferencia|bizum|con|del|las|los)$/.test(s))[0] || '';
      CF(
        `¿Clasificar siempre como «${x.cat}» los movimientos que contengan esta palabra?`,
        k => {
          k = (k || '').trim();
          if (!k) return;
          S.rules = S.rules.filter(r => nt(r.k) !== nt(k));
          S.rules.push({ k, cat: x.cat });
          let c = 0;
          S.tx.forEach(y => {
            if (fromBank(y) && y.cat === 'Otros' && y.t === x.t && nt(y.desc).includes(nt(k).trim())) {
              y.cat = x.cat;
              c++;
            }
          });
          ch();
          toast('🏷️ Regla guardada' + (c ? ' · ' + c + ' movimientos reclasificados' : ''));
        },
        w
      );
    }
  },
  ar: () => {
    const k = V('r1');
    if (!k) return toast('Escribe una palabra');
    ruleSave(null, k, V('r3'), V('r2'));
  },
  er: i => S.rules[+i] && ruleForm(+i),
  dr: i =>
    CF('¿Quitar esta regla? Los movimientos ya clasificados no cambian.', () => {
      S.rules.splice(+i, 1);
      ch();
    }),
  afx: () => {
    const a = V('fx_a'),
      b = V('fx_b');
    if (!a || !b) return toast('Escribe la palabra mal entendida y la correcta');
    S.fixes = S.fixes.filter(f => nt(f.from) !== nt(a));
    S.fixes.push({ from: a, to: b });
    ch();
    toast('Corrección guardada');
  },
  dfx: i =>
    CF('¿Quitar esta corrección de nombre?', () => {
      S.fixes.splice(+i, 1);
      ch();
    }),
  rg: (i, el) => {
    S.region = el.value;
    ch();
  },
  dpe: i =>
    CF('¿Eliminar este periodo?', () => {
      S.periods = S.periods.filter(p => p.id !== i);
      ch();
    }),
  eb2: () =>
    CF(
      'Tope de gasto mensual (€)',
      v => {
        const a = pnum(v);
        if (!(a >= 0)) return toast('Importe no válido');
        S.budget = a;
        ch();
      },
      String(S.budget || '')
    ),
  ef: i => fixedForm(S.fixed.find(x => x.id === i)),
  fxinf: i => fxInfo(S.fixed.find(x => x.id === i)),
  fxp: i => {
    const f = S.fixed.find(x => x.id === i);
    if (!f) return;
    delete f.pause;
    ch();
    toast(`«${f.name}» ya cuenta en tus pagos`);
  },
  goaladd: () => goalForm(),
  goaled: i => {
    const g = S.goals.find(x => x.id === i);
    if (g) goalForm(g);
  },
  goalmv: i => {
    const g = S.goals.find(x => x.id === i);
    if (g) goalMove(g);
  },
  // Botones de cada cuenta de ahorro: data-k = la cuenta (SAV_ACCS en inversiones.js).
  savcfg: (i, b) => {
    const k = (b && b.dataset.k) || savTab;
    savUse(k);
    const a = savAcc(k),
      cur = k === 'trade-republic' ? S.sav : (S.savx || {})[k],
      s = savGet(k) || { name: a.name || 'Cuenta de ahorro', rate: 3, tax: SAV_TAX, snaps: [] };
    const o = modal(
      `<h3>Cuenta de ahorro</h3><div class="fs"><label>Nombre<input id="sc1" value="${esc(s.name)}"></label><div class="two"><label>Interés anual (%)<input id="sc2" inputmode="decimal" value="${String(s.rate).replace('.', ',')}"></label><label>Impuestos sobre intereses (%)<input id="sc3" inputmode="decimal" value="${dec(s.tax ?? SAV_TAX)}"></label></div><div class="mu">En España los intereses tributan al 19 % (hasta 6.000 € al año).</div><div class="two"><label>Nuevo interés (%)<input id="sc4" inputmode="decimal" placeholder="Si el banco lo cambia" value="${s.rate2 != null ? String(s.rate2).replace('.', ',') : ''}"></label><label>A partir del<input id="sc5" type="date" value="${s.from2 || ''}"></label></div></div><div class="acts">${cur && !a.def ? '<button class="btn ghost danger" id="fdel">Quitar</button>' : ''}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
    );
    o.querySelector('#ok').onclick = () => {
      const n = o.querySelector('#sc1').value.trim(),
        r = pnum(o.querySelector('#sc2').value),
        t = pnum(o.querySelector('#sc3').value),
        v2 = o.querySelector('#sc4').value.trim(),
        r2 = v2 ? pnum(v2) : null,
        f2 = o.querySelector('#sc5').value;
      if (!n || !(r >= 0) || !(t >= 0)) return toast('Revisa nombre, interés e impuestos');
      if (v2 && (!(r2 >= 0) || !f2)) return toast('Pon el nuevo interés y la fecha desde la que se aplica');
      const v = { ...s, name: n, rate: r, tax: t };
      if (v2) Object.assign(v, { rate2: r2, from2: f2 });
      else (delete v.rate2, delete v.from2);
      savSet(v, k);
      o.remove();
      ch();
    };
    const del = o.querySelector('#fdel');
    if (del)
      del.onclick = () => {
        o.remove();
        CF(`¿Quitar ${s.name} y sus apuntes a mano?`, () => {
          savSet(null, k);
          ch();
        });
      };
  },
  savsel: i => {
    savSel = savSel === +i ? 0 : +i;
    savPzRefresh();
  },
  savap: i => {
    savAp = Math.max(0, savAp + +i);
    const el = document.getElementById('savap');
    if (el) el.value = savAp || '';
    savPzRefresh();
  },
  savadd: (i, b) => {
    const k = (b && b.dataset.k) || savTab,
      d = V('sv1-' + k),
      bl = pnum(V('sv2-' + k)),
      dep = V('sv3-' + k) ? pnum(V('sv3-' + k)) : 0;
    if (!d || !(bl >= 0) || isNaN(dep)) return toast('Indica la fecha y el saldo');
    const s = savGet(k);
    s.snaps = (s.snaps || []).filter(x => x.d !== d);
    s.snaps.push({ id: id(), d, bal: bl, dep });
    savSet(s, k);
    ch();
    toast('🐷 Saldo actualizado');
  },
  money: togMoney,
  accedit: () =>
    CF(
      'Saldo actual de la cuenta (€)',
      v => {
        const b = pnum(v);
        if (isNaN(b)) return toast('Escribe un importe');
        S.acct = { bal: b, d: TD(), seen: S.bankSeen.length, t: Date.now() };
        ch();
        toast('Saldo actualizado');
      },
      S.acct ? String(S.acct.bal).replace('.', ',') : ''
    ),
  savdel: (i, b) =>
    CF('¿Eliminar este apunte?', () => {
      const k = (b && b.dataset.k) || savTab,
        s = savGet(k);
      s.snaps = (s.snaps || []).filter(x => x.id !== i);
      savSet(s, k);
      ch();
    }),
  mkf: i => {
    const x = S.tx.find(y => y.id === i);
    const f = x.fid && S.fixed.find(y => y.id === x.fid);
    if (!f) {
      delete x.fid;
      return makeFixed(x);
    }
    CF(`«${f.name}» está en Facturas. ¿Quitarlo de la lista? Los movimientos se conservan.`, () => {
      fxDrop(f);
      ch();
    });
  },
  df: i => {
    const f = S.fixed.find(x => x.id === i);
    CF(`¿Quitar «${f.name}» de Facturas? Los movimientos se conservan.`, () => {
      fxDrop(f);
      ch();
    });
  },
  fxn: () => fixedForm({ id: 'fx-' + id(), name: '', t: 'g', amt: 0, cat: 'Otros', day: +TD().slice(8) }, true),
  fxa: k => {
    const o = fxDetect().find(y => y.k === k);
    if (!o) return;
    const x = o.x;
    const f = o.pz
      ? fxPzNew(o, 'fx-pz-' + o.L.reduce((p, y) => (y.date < p.date ? y : p)).id)
      : {
          id: 'fx-' + id(),
          name: concept(x),
          t: 'g',
          amt: x.amt,
          cat: x.cat,
          day: +x.date.slice(8),
          k,
          from: o.L.reduce((m, y) => (mon(y.date) < m ? mon(y.date) : m), mon(x.date))
        };
    o.L.forEach(y => (y.fid = f.id));
    S.fixed.push(f);
    ch();
    toast('Añadido a Facturas');
  },
  // «Actualizar banco»: lo pide Supabase con la IP y el navegador de quien pulsa (así el banco no lo cuenta entre las 4
  // sincronizaciones automáticas del día) y se recoge lo nuevo al rato, sin tener que hacer nada.
  // auto = lo pide el panel solo al entrar en Movimientos (bankAuto, abajo): sin avisos y sin repintar mientras se escribe
  // o hay una ventana abierta. Los movimientos nuevos los anuncia pullBank().
  bnow: async (i, b, auto) => {
    auto = auto === true;
    if (bnowOn()) return auto ? null : toast('Ya se está actualizando: tarda 1-2 minutos');
    let r;
    try {
      r = await sb.rpc('bank_sync_now');
    } catch (e) {
      r = { error: e };
    }
    const M = {
      espera: 'Lo acabas de pedir: espera unos minutos',
      'sin-ip': 'No se pudo leer tu conexión; prueba otra vez',
      'sin-banco': 'El banco no está conectado'
    };
    // Si se acaba de pedir (p. ej. desde el otro dispositivo), basta con recoger lo que ya haya llegado.
    if (auto && (r.error || M[r.data])) {
      if (r.error) logErr('nube/banco', r.error, 'actualizar al entrar');
      if (r.data === 'espera' && !ocupado() && (await pull())) render();
      return;
    }
    if (r.error || M[r.data]) return toast(r.error ? 'No se pudo pedir al banco: ' + (r.error.message || r.error) : M[r.data]);
    bnowAt = Date.now();
    if (!auto || !ocupado()) render();
    if (!auto) toast('🏦 Pedido al banco: tarda unos segundos');
    // Se mira cada 2 s si ya ha terminado (suele tardar unos 20 s) leyendo solo el estado; los datos se traen una vez, al final. Como mucho 3 minutos.
    const t0 = BANK && BANK.last_sync,
      e0 = BANK && BANK.last_error,
      n0 = S.tx.filter(fromBank).length,
      at = bnowAt;
    const mira = async () => {
      if (bnowAt !== at) return;
      if (auto && ocupado()) return setTimeout(mira, 2000);
      const fin = Date.now() - at > 180e3,
        q = await sb
          .from('bank_connections')
          .select('last_sync,last_error')
          .eq('user_id', user.id)
          .eq('id', 'openbank')
          .maybeSingle()
          .then(
            r => r.data,
            () => null
          ),
        // Las horas se comparan como fecha: según la consulta, la misma puede venir escrita de otra forma.
        ok = !!q && +new Date(q.last_sync || 0) !== +new Date(t0 || 0),
        mal = !!q && !!q.last_error && q.last_error !== e0;
      if (!ok && !mal && !fin) return setTimeout(mira, 2000);
      if (bnowAt !== at) return;
      await pull();
      bnowAt = 0;
      if (auto && !ok) bautoT = Date.now() + 15 * 60e3; // el banco no contesta: no insistir en cada entrada
      if (!auto || !ocupado()) render();
      if (auto) return;
      const n = S.tx.filter(fromBank).length - n0;
      toast(
        ok
          ? `✅ Banco actualizado · ${n > 0 ? n + (n === 1 ? ' movimiento nuevo' : ' movimientos nuevos') : 'sin movimientos nuevos'}`
          : mal
            ? '⚠️ El banco no ha respondido; se volverá a intentar en la próxima sincronización'
            : 'El banco está tardando más de lo normal; lo nuevo aparecerá al volver a abrir el panel'
      );
    };
    setTimeout(mira, 6000);
  },
  // Subida de precio vista: el pago se queda con el importe nuevo y deja de avisar por ese cargo.
  fxuok: i => {
    const o = fxUp().find(y => y.f.id === i);
    if (!o) return;
    o.f.upOk = o.x.date;
    o.f.amt = o.x.amt;
    ch();
    toast('Apuntado: ' + o.f.name + ' cuesta ahora ' + eur(o.x.amt));
  },
  // «Actualizar ahorro»: igual que «Actualizar banco», para la cuenta de ahorro (Inversiones).
  savnow: async (i, b) => {
    const k = (b && b.dataset.k) || savTab,
      C = () => SAVCS[k] || null;
    if (savNowOn()) return toast('Ya se está actualizando: tarda 1-2 minutos');
    let r;
    try {
      r = await sb.rpc('savings_sync_now');
    } catch (e) {
      r = { error: e };
    }
    const M = {
      espera: 'Lo acabas de pedir: espera unos minutos',
      'sin-ip': 'No se pudo leer tu conexión; prueba otra vez',
      'sin-banco': 'La cuenta de ahorro no está conectada'
    };
    if (r.error || M[r.data]) return toast(r.error ? 'No se pudo pedir al banco: ' + (r.error.message || r.error) : M[r.data]);
    savNowAt = Date.now();
    render();
    toast('🏦 Pedido al banco: tarda unos segundos');
    const t0 = C() && C().last_sync,
      e0 = C() && C().last_error,
      at = savNowAt;
    const mira = async () => {
      if (savNowAt !== at) return;
      await pull();
      const ok = C() && C().last_sync !== t0,
        mal = C() && C().last_error && C().last_error !== e0,
        fin = Date.now() - at > 180e3;
      if (!ok && !mal && !fin) return setTimeout(mira, 6000);
      savNowAt = 0;
      render();
      toast(
        ok
          ? '✅ Ahorro actualizado'
          : mal
            ? '⚠️ El banco no ha respondido; se volverá a intentar en la próxima sincronización'
            : 'El banco está tardando más de lo normal; lo nuevo aparecerá al volver a abrir el panel'
      );
    };
    setTimeout(mira, 12000);
  },
  fxi: k => {
    S.fxIgn.push(k);
    ch();
  },
  // Ajustes en el móvil: abrir un panel de la lista (con su paso en el historial, para el botón «atrás») y volver.
  ajs: i => {
    ajSub = i;
    if (!(history.state && history.state.aj)) history.pushState({ aj: 1 }, '');
    render();
    window.scrollTo(0, 0);
  },
  ajback: () => {
    if (history.state && history.state.aj) return history.back();
    ajSub = '';
    render();
    window.scrollTo(0, 0);
  },
  dcf: i => {
    docF = i || '';
    render();
    const b = $('.dcf .on');
    if (b) b.scrollIntoView({ inline: 'center', block: 'nearest' }); // que la elegida siga a la vista
  },
  nd: () => docForm(null, docF ? { cat: docF } : undefined),
  ed: i => docForm(S.docs.find(x => x.id === i)),
  dd: i =>
    CF('¿Quitar este documento de la lista? (No se borra ningún archivo)', () => {
      const k = S.docs.findIndex(x => x.id === i),
        d = S.docs[k];
      if (!d) return;
      S.docs.splice(k, 1);
      ch();
      toast('Documento quitado', () => {
        if (!S.docs.some(x => x.id === i)) S.docs.splice(Math.min(k, S.docs.length), 0, d);
        ch();
      });
    }),
  dmn: i => docMenu(i),
  dren: i => {
    const d = S.docs.find(x => x.id === i);
    if (d) docRenew(d);
  },
  th: i => {
    S.theme = i;
    ch();
  },
  wxd: i => wxOpen(i), // ficha del tiempo por horas (tiempo.js)
  wxk: i => {
    wxK = +i;
    wxPaint();
  },
  wxm: i => {
    wxM = i;
    wxPaint();
  },
  // Ajustes → Menú: b = en la barra del móvil, m = en «Más», o = oculta; s = se ve (con la barra de todos los iconos).
  nvo: i => {
    if (!S.navOffPc) S.navOffPc = navOffL().slice(); // el ordenador se queda como estaba
    const [k, v] = i.split(':'),
      o = navOffL().filter(x => x !== k);
    if (S.navAll) {
      if (v === 'o') o.push(k);
      S.navOff = o;
      return ch();
    }
    const b = barKeys().filter(x => x !== k);
    if (v === 'b') {
      if (b.length >= 3) return toast('En la barra caben 3 además de Mi día: pasa antes una a «Más»');
      b.push(k);
    }
    if (v === 'o') o.push(k);
    S.navOff = o;
    S.navBar = b;
    ch();
  },
  // Ajustes → Menú, columna Ordenador: s = se ve, o = oculta.
  nvp: i => {
    const [k, v] = i.split(':'),
      o = navOffPcL().filter(x => x !== k);
    if (v === 'o') o.push(k);
    S.navOffPc = o;
    ch();
  },
  // Móvil: hoja con las secciones que no están en la barra.
  // Subir o bajar una sección en el orden del menú (Ajustes → Menú). Mi día y Ajustes no se mueven.
  navmv: i => {
    const [k, d] = i.split(':'),
      keys = secs().map(x => x[0]),
      mov = keys.filter(x => x !== 'dia' && x !== 'ajus'),
      j = mov.indexOf(k),
      t = mov[j + +d];
    if (j < 0 || !t) return;
    const a = keys.indexOf(k),
      b = keys.indexOf(t);
    [keys[a], keys[b]] = [keys[b], keys[a]];
    S.order.nav = keys;
    ch();
  },
  nmas: () => {
    const bar = ['dia', ...barKeys()],
      L = secs().filter(([k]) => !bar.includes(k) && (k === 'ajus' || !navOff(k)));
    modal(
      `<h3>Más secciones</h3><div class="msecs">${L.map(([k, e, l]) => `<button class="${secOf(view) === k ? 'on' : ''}" data-a="gom" data-i="${k}"><span class="ic">${I(e)}</span>${l}</button>`).join('')}</div>`
    );
  },
  gom: i => {
    document.querySelectorAll('.ov').forEach(o => o.remove());
    A.go(i);
  },
  nva: i => {
    if (i === '1') S.navAll = true;
    else delete S.navAll;
    ch();
  },
  wxo: i => {
    if (i === '1') S.wxOff = true;
    else delete S.wxOff;
    ch();
  },
  wxa: i => {
    if (i === '1') {
      S.wxAuto = true;
      ch();
      wxGeo(true);
    } else {
      delete S.wxAuto;
      ch();
      wxLoad();
    }
  },
  wxc: () =>
    CF(
      '¿De qué ciudad quieres ver el tiempo? (déjalo vacío para quitarlo)',
      v => {
        v = (v || '').trim();
        if (!v) {
          delete S.wx;
          ch();
          return;
        }
        fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=es&name=' + encodeURIComponent(v))
          .then(r => r.json())
          .then(j => {
            const r = j.results && j.results[0];
            if (!r) return toast('No encuentro esa ciudad: prueba a escribirla de otra forma');
            S.wx = { n: r.name, lat: +r.latitude.toFixed(3), lon: +r.longitude.toFixed(3) };
            ch();
            toast('Tiempo de ' + r.name + (r.admin1 ? ' (' + r.admin1 + ')' : ''));
          })
          .catch(() => toast('Sin conexión: inténtalo más tarde'));
      },
      S.wx ? S.wx.n : ''
    ),
  bg: i => {
    BG.k = i;
    bgSave();
    render();
  },
  bga: i => {
    BG.all = i === '1';
    bgSave();
    render();
  },
  nm: () =>
    CF(
      '¿Cómo quieres que te salude el panel?',
      v => {
        S.name = (v || '').trim().slice(0, 30);
        ch();
      },
      S.name || ''
    ),
  cu: (i, el) => {
    S.cur = el.value;
    ch();
  },
  // «No es duplicado»: quita el aviso a todo el grupo (mismo importe y tipo, con hasta DUPD días de diferencia).
  etx: i => {
    const x = S.tx.find(y => y.id === i);
    if (x) txEdit(x);
  },
  // «Me devuelven parte»: marcar las devoluciones de una compra (js/formularios-devoluciones.js).
  devf: i => {
    const x = S.tx.find(y => y.id === i);
    if (x) devForm(x);
  },
  // Bizum sin enlazar: pregunta de uno en uno de qué compra es cada uno.
  dvas: () => devAsk(),
  txk: i => {
    const x = S.tx.find(y => y.id === i);
    if (!x) return;
    x.keep = true;
    delete x.pdev;
    ch();
    toast('Se queda en «Otros»');
  },
  txen: i => {
    const x = S.tx.find(y => y.id === i);
    if (!x) return;
    x.enc = !x.enc;
    if (!x.enc) delete x.enc;
    ch();
    toast(x.enc ? 'Marcado como encargo: no cuenta como gasto tuyo' : 'Vuelve a contar en el gasto del mes');
  },
  txex: i => {
    const x = S.tx.find(y => y.id === i);
    if (!x) return;
    x.ex = !x.ex;
    if (!x.ex) delete x.ex;
    ch();
    toast(x.ex ? 'Marcado como extraordinario: ya no cuenta en el gasto del mes' : 'Vuelve a contar en el gasto del mes');
  },
  nodup: i => {
    const x = S.tx.find(y => y.id === i);
    if (!x) return;
    S.tx.forEach(y => {
      if (y.amt === x.amt && y.t === x.t && Math.abs(dd(y.date, x.date)) <= DUPD) y.notDup = true;
    });
    ch();
    toast('Aviso quitado: no es un duplicado');
  },
  ex: () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }));
    a.download = 'life-dashboard-' + TD() + '.json';
    a.click();
  },
  rs: () =>
    CF('¿Borrar TODOS los datos? No se puede deshacer.', () => {
      S = def();
      ch();
    }),
  bsync: async () => {
    setSync('Comprobando…');
    const c = await pull();
    render();
    toast(c ? 'Actualizado' : 'No hay movimientos nuevos');
  },
  login: async () => {
    const email = V('le'),
      password = $('#lp').value;
    if (!email || !password) return toast('Escribe email y contraseña');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) return toast('Email o contraseña incorrectos');
    user = data.user;
    $('#m').innerHTML = '<div class="loading">Sincronizando…</div>';
    // Al entrar con la cuenta manda siempre la nube: lo que hubiera en este navegador (p. ej. datos de prueba) no se sube.
    S._ts = 0;
    setBase(null);
    await pull();
    afterLoad();
  },
  // Registro de errores de este dispositivo (Ajustes → Estado de los robots)
  errcp: () => {
    const t = JSON.stringify(errLog(), null, 1);
    navigator.clipboard
      .writeText(t)
      .then(() => toast('Errores copiados: pégalos en el chat con Claude'))
      .catch(() => toast('No se pudo copiar'));
  },
  errdel: () => {
    try {
      localStorage.removeItem(KERR);
    } catch (e) {}
    render();
    toast('Lista de errores borrada');
  },
  local: () => {
    try {
      localStorage.setItem('ldb-local', '1');
    } catch (e) {
      logErr('almacenamiento', e, 'modo local');
    }
    setSync('📱 Solo este dispositivo');
    afterLoad();
  },
  cloud: () => {
    try {
      localStorage.removeItem('ldb-local');
      localStorage.removeItem(K);
    } catch (e) {}
    location.reload();
  },
  // Al cerrar sesión se borra la copia de este dispositivo (los datos siguen en la nube), para que no quede nada tuyo
  // en un ordenador ajeno. Antes se sube lo pendiente; si no se puede, no se borra nada y se avisa.
  logout: () =>
    CF('¿Cerrar sesión? Tus datos siguen en la nube y se borran de este dispositivo.', async () => {
      setSync('Subiendo lo pendiente…');
      for (let i = 0; i < 6 && cloudOK && (dirty() || pushT || pushing); i++) {
        if (!pushing) {
          clearTimeout(pushT);
          pushT = 0;
          await push();
        }
        if (dirty() || pushT || pushing) await new Promise(r => setTimeout(r, 700));
      }
      if (!cloudOK || dirty())
        return CF(
          'Hay cambios que aún no están en la nube. Para no perderlos, no se ha cerrado la sesión: vuelve a intentarlo cuando haya conexión.',
          () => {},
          undefined,
          true
        );
      await sb.auth.signOut();
      try {
        Object.keys(localStorage)
          .filter(k => k.startsWith('ldb-'))
          .forEach(k => localStorage.removeItem(k));
        sessionStorage.clear();
      } catch (e) {
        logErr('almacenamiento', e, 'cerrar sesión');
      }
      location.reload();
    })
};
/* Al entrar en Movimientos (o volver a la app con esa pestaña abierta) se pide al banco lo nuevo, como con el botón
   «Actualizar banco», si la última vez fue hace más de 3 minutos (lo mínimo que deja bank_sync_now en Supabase).
   bautoPend: se ha entrado y aún no se ha mirado (al abrir la app, BANK tarda un poco en llegar). */
let bautoPend = false,
  bautoT = 0; // antes de esta hora no se vuelve a pedir solo
function bankAuto(entra) {
  if (entra) bautoPend = true;
  if (!bautoPend || view !== 'fin' || !sb || !user || !cloudOK || !BANK) return;
  bautoPend = false;
  const n = Date.now(),
    hace = BANK.last_sync ? n - new Date(BANK.last_sync) : Infinity;
  if (!BANK.session_id || bnowOn() || n < bautoT || hace < 180e3) return;
  if (BANK.valid_until && new Date(BANK.valid_until) < n) return; // permiso caducado: hay que renovarlo a mano
  bautoT = n + 180e3;
  A.bnow(null, null, true);
}
