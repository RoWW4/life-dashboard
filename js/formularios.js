'use strict';
/* Ventanas para añadir y editar: tareas, movimientos, compra, Facturas, vacaciones y documentos. */
/* ---------- formularios en modal ---------- */
function taskForm(t, pre) {
  const n = !t;
  t = t || { title: '', due: '', tm: '', pr: 'Normal', area: 'Personal', rep: '', ...pre };
  const B = t.area === 'Cumpleaños',
    yr = new Date().getFullYear(); // en un cumpleaños, las notas son ideas de regalo
  const o = modal(
    `<h3>${n ? (B ? 'Nuevo cumpleaños' : 'Nueva tarea') : B ? 'Editar cumpleaños' : 'Editar tarea'}</h3><div class="fs"><label>Título<input id="ft1" value="${esc(t.title)}" placeholder="${t.area === 'Cumpleaños' ? 'Ej. Cumpleaños de …' : '¿Qué hay que hacer?'}"></label>${
      B
        ? // Cumpleaños: solo día y mes (el año va en «Año de nacimiento»); sin hora, prioridad ni repetir (siempre cada año).
          `<div class="two"><label>Día<select id="ftd"><option value="">—</option>${Array.from({ length: 31 }, (_, k) => `<option${t.due && +t.due.slice(8) === k + 1 ? ' selected' : ''}>${k + 1}</option>`).join('')}</select></label><label>Mes<select id="ftm"><option value="">—</option>${MESES.map((x, k) => `<option value="${k + 1}"${t.due && +t.due.slice(5, 7) === k + 1 ? ' selected' : ''}>${cap(x)}</option>`).join('')}</select></label></div><div class="two"><label title="Para saber cuántos cumple">Año de nacimiento<input id="ftb" type="number" inputmode="numeric" min="1900" max="${yr}" placeholder="Opcional" value="${t.by || ''}"></label><label>Área<select id="ft5">${opts(AREAS, t.area)}</select></label></div><input id="ft2" type="hidden" value="${t.due || ''}"><input id="ft3" type="hidden" value=""><input id="ft4" type="hidden" value="${esc(t.pr || 'Normal')}"><input id="ft6" type="hidden" value="Anual"><label>Aviso por Telegram<input id="ft7" type="datetime-local" value="${t.rem || ''}"></label>`
        : `<div class="two"><label>Fecha<input id="ft2" type="date" value="${t.due || ''}"><span class="qd">${[
            [0, 'Hoy'],
            [1, 'Mañana'],
            [7, '+1 semana']
          ]
            .map(([k, l]) => `<button type="button" class="chip" data-d="${k}">${l}</button>`)
            .join(
              ''
            )}</span></label><label>Hora<input id="ft3" type="time" value="${t.tm || ''}"></label></div><div class="two"><label>Prioridad<select id="ft4">${opts(PR, t.pr)}</select></label><label>Área<select id="ft5">${opts(AREAS, t.area)}</select></label></div><div class="two"><label>Repetir<select id="ft6"><option value="">No se repite</option>${opts(REP.includes(t.rep) || !t.rep ? REP : [...REP, t.rep], t.rep)}<option value="otra">Otra…</option></select><span class="frepo" hidden><input id="ft6n" type="number" inputmode="numeric" min="1" max="99" value="2" aria-label="Cada cuántos"><select id="ft6u" aria-label="Unidad">${opts(['Días', 'Semanas', 'Meses', 'Años'], 'Semanas')}</select></span></label><label>Aviso por Telegram<input id="ft7" type="datetime-local" value="${t.rem || ''}"></label></div>`
    }<div class="mu" style="margin-top:-4px">${B ? 'Vacío: te avisa dos semanas antes (con tus ideas de regalo) y el día antes, a las 9:00.' : 'Vacío: te avisa 1 día antes (a las 9:00 si la tarea no tiene hora). Puede llegar hasta unos 15 min tarde.'}</div>${B ? '' : `<div class="notes"><h4>${I('list-checks', 'sm')} Pasos</h4><div id="fsl"></div><div class="nadd"><input id="fs1" class="in" placeholder="Añade un paso (opcional)" aria-label="Nuevo paso"><button class="btn sm" id="fs2" aria-label="Añadir paso">${I('plus', 'sm')}</button></div></div>`}<div class="notes"><h4>${B ? I('gift', 'sm') + ' Ideas de regalo' : I('message-square', 'sm') + ' Notas y enlaces'}</h4><div id="fnl"></div><div class="nadd"><input id="fn1" class="in" placeholder="${B ? 'Apunta una idea de regalo (o pega un enlace)' : 'Escribe una nota o pega un enlace'}"><button class="btn sm" id="fn2" aria-label="Añadir nota">${I('plus', 'sm')}</button></div></div></div><div class="acts">${n ? '' : '<button class="btn ghost danger" id="fdel">Eliminar</button>'}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Añadir' : 'Guardar'}</button></div>`
  );
  const v = i => o.querySelector(i).value.trim();
  // Repetir «Otra…»: cada cuántos días, semanas, meses o años.
  const rs = o.querySelector('select#ft6');
  if (rs) rs.onchange = () => (o.querySelector('.frepo').hidden = rs.value !== 'otra');
  // Atajos de fecha: Hoy y Mañana desde hoy; «+1 semana», desde la fecha puesta (o desde hoy si no hay).
  o.querySelectorAll('.qd [data-d]').forEach(
    b =>
      (b.onclick = e => {
        e.preventDefault();
        const f = o.querySelector('#ft2'),
          k = +b.dataset.d;
        f.value = k === 7 ? addD(f.value || TD(), 7) : addD(TD(), k);
      })
  );
  /* Notas: en una tarea ya creada se guardan al momento; en una nueva, al pulsar «Añadir». */
  let nl = [...(t.notes || [])];
  const cur = () => S.tasks.find(x => x.id === t.id) || t; // por si la nube ha cambiado el objeto mientras la ventana estaba abierta
  const keep = () => {
    if (n) return;
    const c = cur();
    if (nl.length) c.notes = nl;
    else delete c.notes;
    ch();
  };
  // Cumpleaños: cada idea tiene «Regalado» (pasa a «Ya regalado» con el año, para no repetir; se puede deshacer).
  const noteH = x =>
    `<div class="note"><div class="g"><span class="nt">${linkify(x.tx)}</span><span class="nd">${x.gy ? 'Regalado en ' + x.gy : fd(x.at)}</span></div>${B ? (x.gy ? `<button class="ib" data-u="${x.id}" aria-label="No se regaló: volver a ideas" title="Volver a ideas">${I('undo-2', 'sm')}</button>` : `<button class="ib" data-g="${x.id}" aria-label="Marcar como regalado" title="Ya se lo has regalado">${I('gift', 'sm')}</button>`) : ''}<button class="ib" data-e="${x.id}" aria-label="Editar nota">${I('pencil', 'sm')}</button><button class="ib" data-n="${x.id}" aria-label="Borrar nota">${I('x', 'sm')}</button></div>`;
  const drawN = () => {
    const ya = B ? nl.filter(x => x.gy).sort((a, b) => b.gy - a.gy) : [],
      ids = nl.filter(x => !ya.includes(x));
    o.querySelector('#fnl').innerHTML =
      (ids.length ? ids.map(noteH).join('') : `<div class="mu nd">${B ? 'Aún no hay ideas.' : 'Aún no hay notas.'}</div>`) +
      (ya.length ? `<div class="dh">Ya regalado</div>${ya.map(noteH).join('')}` : '');
    o.querySelectorAll('#fnl [data-g], #fnl [data-u]').forEach(
      b =>
        (b.onclick = () => {
          const k = b.dataset.g || b.dataset.u;
          nl = nl.map(x => (x.id !== k ? x : b.dataset.g ? { ...x, gy: yr } : (({ gy, ...r }) => r)(x)));
          keep();
          drawN();
          toast(b.dataset.g ? '🎁 Apuntado como regalado' : 'De vuelta a ideas');
        })
    );
    o.querySelectorAll('#fnl [data-n]').forEach(
      b =>
        (b.onclick = () => {
          nl = nl.filter(x => x.id !== b.dataset.n);
          keep();
          drawN();
          toast('Nota borrada');
        })
    );
    o.querySelectorAll('#fnl [data-e]').forEach(b => (b.onclick = () => editN(b.closest('.note'), b.dataset.e)));
  };
  /* Pasos (lista para ir marcando): como las notas, en una tarea ya creada se guardan al momento. */
  let sl = (Array.isArray(t.st) ? t.st : []).map(x => ({ ...x }));
  const keepS = () => {
    if (!n) {
      const c = cur();
      if (sl.length) c.st = sl.map(x => ({ ...x }));
      else delete c.st;
      ch();
    }
    drawS();
  };
  const drawS = () => {
    const f = o.querySelector('#fsl');
    if (!f) return;
    f.innerHTML = sl
      .map(
        x =>
          `<div class="note stp${x.ok ? ' ok' : ''}"><input type="checkbox" class="ck" data-k="${x.id}"${x.ok ? ' checked' : ''} aria-label="Hecho: ${esc(x.tx)}"><input class="in g" data-t="${x.id}" value="${esc(x.tx)}" aria-label="Paso"><button type="button" class="ib" data-q="${x.id}" aria-label="Quitar paso">${I('x', 'sm')}</button></div>`
      )
      .join('');
    f.querySelectorAll('[data-k]').forEach(
      b =>
        (b.onchange = () => {
          sl = sl.map(x => (x.id !== b.dataset.k ? x : b.checked ? { ...x, ok: true } : { id: x.id, tx: x.tx }));
          keepS();
        })
    );
    f.querySelectorAll('[data-t]').forEach(
      b =>
        (b.onchange = () => {
          const tx = b.value.trim();
          sl = tx ? sl.map(x => (x.id === b.dataset.t ? { ...x, tx } : x)) : sl.filter(x => x.id !== b.dataset.t);
          keepS();
        })
    );
    f.querySelectorAll('[data-q]').forEach(
      b =>
        (b.onclick = () => {
          sl = sl.filter(x => x.id !== b.dataset.q);
          keepS();
        })
    );
  };
  const addS = () => {
    const e = o.querySelector('#fs1'),
      tx = e.value.trim();
    if (!tx) return;
    e.value = '';
    sl = [...sl, { id: id(), tx }];
    keepS();
    e.focus();
  };
  if (!B) {
    o.querySelector('#fs2').onclick = addS;
    o.querySelector('#fs1').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        addS();
      }
    });
    drawS();
  }
  /* Editar una nota en su sitio: Intro o ✓ guarda, Escape o ✕ cancela. */
  const editN = (row, k) => {
    const x = nl.find(y => y.id === k);
    if (!x) return;
    row.innerHTML = `<input class="in g" value="${esc(x.tx)}" aria-label="Editar nota"><button class="ib" data-s aria-label="Guardar nota">${I('check', 'sm')}</button><button class="ib" data-c aria-label="Cancelar">${I('x', 'sm')}</button>`;
    const e = row.querySelector('input'),
      ok = () => {
        const tx = e.value.trim();
        if (!tx) return toast('La nota está vacía');
        nl = nl.map(y => (y.id === k ? { ...y, tx } : y));
        keep();
        drawN();
        toast('Nota guardada');
      };
    row.querySelector('[data-s]').onclick = ok;
    row.querySelector('[data-c]').onclick = drawN;
    e.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        ev.stopPropagation();
        ok();
      } else if (ev.key === 'Escape') {
        ev.stopPropagation();
        drawN();
      }
    });
    e.focus();
    e.setSelectionRange(e.value.length, e.value.length);
  };
  const addN = () => {
    const e = o.querySelector('#fn1'),
      tx = e.value.trim();
    if (!tx) return;
    nl = [...nl, { id: id(), at: TD(), tx }];
    e.value = '';
    keep();
    drawN();
    e.focus();
  };
  o.querySelector('#fn2').onclick = addN;
  o.querySelector('#fn1').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      addN();
    }
  });
  drawN();
  o.querySelector('#ok').onclick = () => {
    if (B) {
      const dm = +v('#ftd'),
        mm = +v('#ftm');
      if (!dm || !mm) return toast('Elige el día y el mes');
      o.querySelector('#ft2').value = bdNext(mm, dm);
    }
    const d = { title: v('#ft1'), due: v('#ft2'), tm: v('#ft3'), pr: v('#ft4'), area: v('#ft5'), rep: v('#ft6') };
    if (!d.title) return toast('Escribe un título');
    if (d.rep === 'otra') {
      const k = Math.round(+v('#ft6n')),
        u = v('#ft6u');
      if (!(k >= 1 && k <= 99)) return toast('Pon cada cuántos (de 1 a 99)');
      d.rep = k === 1 ? { Días: 'Diaria', Semanas: 'Semanal', Meses: 'Mensual', Años: 'Anual' }[u] : `Cada ${k} ${u.toLowerCase()}`;
    }
    if (d.area === 'Cumpleaños' && !d.rep) d.rep = 'Anual'; // los cumpleaños se repiten cada año
    // Cumpleaños con la fecha de nacimiento puesta como fecha (año pasado): va al próximo cumpleaños y el año, a «Año de nacimiento».
    if (d.area === 'Cumpleaños' && /^\d{4}-/.test(d.due) && +d.due.slice(0, 4) < yr) {
      if (!B || !v('#ftb')) d.by = +d.due.slice(0, 4);
      d.due = bdNext(+d.due.slice(5, 7), +d.due.slice(8));
    }
    const by = B ? +v('#ftb') : d.by || 0;
    if (d.area === 'Cumpleaños' && by) {
      if (by < 1900 || by > yr) return toast('Revisa el año de nacimiento');
      d.by = by;
    } else if (!n) delete cur().by;
    // Aviso por Telegram a una fecha y hora concretas (t.rem = 'AAAA-MM-DDTHH:MM'); sustituye al aviso de 1 día antes.
    let rem = v('#ft7');
    const now = TD() + 'T' + new Date().toTimeString().slice(0, 5);
    if (rem && rem !== (t.rem || '') && rem < now) return toast('La hora del aviso ya ha pasado');
    // Si cambia la fecha y el aviso no se ha tocado, el aviso se mueve los mismos días (si queda en el pasado, se quita: avisa 1 día antes).
    if (!n && rem && rem === (t.rem || '') && t.due && d.due && d.due !== t.due) {
      rem = addD(rem.slice(0, 10), dd(d.due, t.due)) + rem.slice(10);
      if (rem < now) rem = '';
    }
    // Fecha cambiada a mano: el día del mes de las repetitivas pasa a ser el nuevo.
    if (!n && d.due !== t.due) delete cur().rd;
    if (rem) d.rem = rem;
    else if (!n) delete cur().rem;
    const pend = v('#fn1');
    if (pend) nl = [...nl, { id: id(), at: TD(), tx: pend }]; // nota escrita sin pulsar +
    if (nl.length) d.notes = nl;
    else if (!n) delete cur().notes;
    if (!B) {
      if (v('#fs1')) sl = [...sl, { id: id(), tx: v('#fs1') }]; // paso escrito sin pulsar +
      if (sl.length) d.st = sl;
      else if (!n) delete cur().st;
    }
    if (n) {
      if (S.tasks.some(x => !x.done && x.title.toLowerCase() === d.title.toLowerCase() && x.due === d.due))
        return toast('Ya existe esa tarea');
      S.tasks.push({ id: id(), ...d, done: false, ca: Date.now() }); // ca: cuándo se creó (el robot no avisa de lo recién añadido)
    } else Object.assign(cur(), d);
    o.remove();
    ch();
    toast(n ? '✅ Tarea añadida' : 'Guardado');
  };
  const del = o.querySelector('#fdel');
  if (del)
    del.onclick = () => {
      o.remove();
      A.dt(t.id);
    };
  o.querySelector('#ft1').focus();
}
function txForm() {
  const o = modal(
    `<h3>Nuevo movimiento</h3><div class="fs"><div class="seg" id="ftt"><button class="on" data-t="g">${I('arrow-down-left', 'sm')} Gasto</button><button data-t="i">${I('arrow-up-right', 'sm')} Ingreso</button></div><div class="two"><label>Importe (€)<input id="fx2" inputmode="decimal" placeholder="0,00"></label><label>Fecha<input id="fx4" type="date" value="${TD()}"></label></div><label>Descripción<input id="fx5" placeholder="Ej. Mercadona"></label><label>Categoría<select id="fx3">${opts(GCATS, 'Otros')}</select></label>${devChk('fx6', true)}<div class="mu" id="fxh" style="margin-top:-4px" hidden></div><label>Nota<input id="fx7" placeholder="Opcional"></label><label class="chk" id="fx8l"><input type="checkbox" id="fx8"> Gasto extraordinario <span class="mu">(no cuenta en el gasto del mes)</span></label><label class="chk" id="fx9l"><input type="checkbox" id="fx9"> Pagado en efectivo <span class="mu">(cuenta como gasto, pero no se junta con el banco)</span></label></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Añadir</button></div>`
  );
  let t = 'g',
    touched = false;
  // En un ingreso, la misma frase que al editarlo: devolución, ingreso o no cuenta.
  const h = o.querySelector('#fxh'),
    hUpd = () => {
      const c = o.querySelector('#fx3').value;
      h.hidden = t !== 'i';
      o.querySelector('#fx8l').hidden = t === 'i';
      o.querySelector('#fx9l').hidden = t === 'i';
      o.querySelector('#fx6l').hidden = t !== 'i' || ICAT3.includes(c);
      if (t === 'i')
        h.innerHTML = txHint(
          c,
          pnum(o.querySelector('#fx2').value) || 0,
          o.querySelector('#fx4').value || TD(),
          !o.querySelector('#fx6').checked
        );
    };
  o.querySelectorAll('#ftt button').forEach(
    b =>
      (b.onclick = () => {
        t = b.dataset.t;
        o.querySelectorAll('#ftt button').forEach(x => x.classList.toggle('on', x === b));
        const sc = o.querySelector('#fx3'),
          v = sc.value;
        sc.innerHTML = opts(t === 'i' ? CATS : GCATS, v); // en un gasto no sale Nómina
        if (!touched) sc.value = t === 'i' ? 'Nómina' : classify(o.querySelector('#fx5').value);
        hUpd();
      })
  );
  o.querySelector('#fx3').onchange = () => {
    touched = true;
    hUpd();
  };
  o.querySelector('#fx5').oninput = e => {
    if (!touched) o.querySelector('#fx3').value = classify(e.target.value, t);
    hUpd();
  };
  ['#fx2', '#fx4', '#fx6'].forEach(i => o.querySelector(i).addEventListener('input', hUpd));
  o.querySelector('#ok').onclick = () => {
    const a = pnum(o.querySelector('#fx2').value),
      dt = o.querySelector('#fx4').value;
    if (!(a > 0) || !dt) return toast('Introduce un importe válido y una fecha');
    const c = o.querySelector('#fx3').value,
      note = o.querySelector('#fx7').value.trim();
    S.tx.push({
      id: id(),
      t,
      amt: a,
      cat: c,
      date: dt,
      desc: o.querySelector('#fx5').value.trim(),
      ...(note ? { note } : {}),
      ...(t === 'g' && o.querySelector('#fx8').checked ? { ex: true } : {}),
      ...(t === 'g' && o.querySelector('#fx9').checked ? { efe: true } : {}),
      ...(t === 'i' && !ICAT3.includes(c) && !o.querySelector('#fx6').checked ? { nodev: true } : {})
    });
    o.remove();
    ch();
    toast('💶 Movimiento añadido');
  };
  o.querySelector('#fx2').focus();
}
/* Frase bajo la categoría de un ingreso: qué hará la categoría elegida (devolución, ingreso o no cuenta). */
const txHint = (c, a, date, nodev) => {
  const y = { t: 'i', cat: c, date, nodev };
  return c === NOCNT
    ? 'No cuenta: dinero entre tus cuentas o el pago de un encargo.'
    : isDev(y)
      ? `${I('arrow-down-left', 'sm')} Devolución: resta ${eur(a)} de «${esc(c)}» y no cuenta como ingreso.`
      : `Cuenta como ingreso${incMon(y) !== mon(date) ? ' del mes siguiente (llega a final de mes)' : ' del mes'}.${c === 'Otros' ? ' Si te devuelven parte de un gasto (p. ej. un Bizum de una cena), elige su categoría.' : ''}`;
};
/* Ficha de un movimiento: descripción, categoría, nota y «extraordinario». Los del banco no dejan cambiar importe, fecha ni tipo.
   dr: lo escrito antes de cambiar entre gasto e ingreso (la ventana se vuelve a abrir con el otro tipo). */
function txEdit(x) {
  const bk = fromBank(x),
    sp = isSplit(x),
    lk = devP(x),
    ds = devSum(x),
    d = { t: x.t, desc: x.desc || '', amt: (+x.amt).toFixed(2).replace('.', ','), date: x.date, cat: x.cat, note: txNote(x) },
    gi = d.t === 'g';
  const cats = gi ? GCATS : CATS;
  const o = modal(
    `<h3>Editar ${gi ? 'gasto' : 'ingreso'}</h3><div class="fs"><label>Descripción<input id="ex1" value="${esc(d.desc)}"></label><div class="two"><label>Importe (€)<input id="ex2" inputmode="decimal" value="${esc(dec(d.amt))}" ${bk ? 'disabled' : ''}></label><label>Fecha<input id="ex3" type="date" value="${d.date}" ${bk ? 'disabled' : ''}></label></div>${bk ? `<div class="mu" style="margin-top:-4px">${I('landmark', 'sm')} Viene del banco: el importe, la fecha y el tipo no se pueden cambiar.</div>` : ''}${
      sp
        ? `<div class="mu">${I('split', 'sm')} Dividido: ${txp(x)
            .map((p, i) => (p.enc ? 'Encargo' : esc(partFx(x.parts[i]) || p.cat)) + ' ' + eur(p.amt))
            .join(' · ')}</div>`
        : lk
          ? `<div class="mu">${I('arrow-down-left', 'sm')} Devolución de «${esc(lk.desc || lk.cat)}» (${fd(lk.date)}): resta de esa compra y no cuenta como ingreso.</div>`
          : `<label>Categoría<select id="ex4">${opts(cats, d.cat)}</select></label>${gi ? '' : devChk('ex8', !x.nodev) + '<div class="mu" id="exh" style="margin-top:-4px"></div>'}`
    }${ds.n || ds.falta ? `<div class="mu">${I('arrow-down-left', 'sm')} Te han devuelto ${eur(ds.dev)} · ${ds.mio < 0 ? 'De más: ' + eur(-ds.mio) : 'Tuyo: ' + eur(ds.mio)}${ds.falta ? ' · Faltan ' + eur(ds.falta) : ''}</div>` : ''}<label>Nota<input id="ex5" value="${esc(d.note)}" placeholder="Opcional"></label>${gi ? `<div class="chkr"><label class="chk"><input type="checkbox" id="ex6" ${x.ex ? 'checked' : ''}> Gasto extraordinario</label><button type="button" class="ib inf" aria-label="Qué es un gasto extraordinario" aria-expanded="false">${I('info', 'sm')}</button></div><div class="infx mu" hidden>Se ve en la lista, pero no cuenta en el gasto del mes ni en las comparaciones (p. ej. un pago grande y puntual).</div>${sp ? '' : `<div class="chkr"><label class="chk"><input type="checkbox" id="ex7" ${x.enc ? 'checked' : ''}> Encargo</label><button type="button" class="ib inf" aria-label="Qué es un encargo" aria-expanded="false">${I('info', 'sm')}</button></div><div class="infx mu" hidden>Compra para otra persona que te paga en mano: no cuenta como gasto tuyo. Si solo una parte es encargo, usa «Dividir».</div>`}${bk ? '' : `<div class="chkr"><label class="chk"><input type="checkbox" id="ex9" ${x.efe ? 'checked' : ''}> Pagado en efectivo</label><button type="button" class="ib inf" aria-label="Qué es pagado en efectivo" aria-expanded="false">${I('info', 'sm')}</button></div><div class="infx mu" hidden>Cuenta como gasto de su categoría, pero no resta del saldo de la cuenta y nunca se junta con un movimiento del banco del mismo importe.</div>`}` : ''}</div><div class="acts eq"><button class="btn ghost" id="fdev">${I('arrow-down-left', 'sm')} ${gi ? 'Me devuelven parte' : lk ? 'Cambiar compra' : 'Es la devolución de…'}</button></div><div class="acts eq">${gi ? `<button class="btn ghost" id="fspl" title="Repartir el importe en varias categorías o separar la parte que es encargo">${I('split', 'sm')} ${sp ? 'Cambiar división' : 'Dividir'}</button>` : ''}${bk || sp ? '' : `<button class="btn ghost" id="ftyp">${I('arrow-left-right', 'sm')} Es un ${gi ? 'ingreso' : 'gasto'}</button>`}${x.billId ? '' : `<button class="btn ghost" id="fmkf">${I('repeat', 'sm')} ${x.fid ? 'Quitar de Facturas' : 'Añadir a Facturas'}</button>`}</div><div class="acts"><button class="btn ghost danger" id="fdel">${I('trash-2', 'sm')} Eliminar</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  const v = i => o.querySelector(i).value.trim();
  // En un ingreso, una frase dice qué hará la categoría elegida: devolución (resta de ese gasto), ingreso o no cuenta.
  const hint = o.querySelector('#exh'),
    hintUpd = () => {
      o.querySelector('#ex8l').hidden = ICAT3.includes(v('#ex4'));
      hint.innerHTML = txHint(v('#ex4'), pnum(v('#ex2')) || 0, v('#ex3') || x.date, !o.querySelector('#ex8').checked);
    };
  if (hint) {
    ['#ex2', '#ex3', '#ex4', '#ex8'].forEach(i => o.querySelector(i).addEventListener(i === '#ex4' ? 'change' : 'input', hintUpd));
    hintUpd();
  }
  // Iconos «i»: muestran u ocultan la explicación de cada casilla.
  o.querySelectorAll('.inf').forEach(
    b =>
      (b.onclick = () => {
        const t = b.parentElement.nextElementSibling;
        t.hidden = !t.hidden;
        b.setAttribute('aria-expanded', !t.hidden);
      })
  );
  o.querySelector('#ok').onclick = () => {
    const a = pnum(v('#ex2')),
      dt = v('#ex3'),
      cat = sp || lk ? x.cat : v('#ex4');
    if (sp && !bk && Math.abs(a - x.amt) >= 0.01) return toast('Está dividido: quita la división antes de cambiar el importe');
    if (!bk && (!(a > 0) || !dt)) return toast('Introduce un importe válido y una fecha');
    x.desc = v('#ex1');
    if (!bk) {
      x.amt = a;
      x.date = dt;
    }
    const nt0 = v('#ex5'),
      fb = x.fid && S.fixed.find(f => f.id === x.fid);
    if (fb) {
      // Cargo de un pago fijo: la nota va al pago y la ven todos sus cargos (se quitan las copias iguales de cada cargo).
      S.tx.forEach(y => {
        if (y.fid === fb.id && (y === x || y.note === d.note)) delete y.note;
      });
      if (nt0) fb.note = nt0;
      else delete fb.note;
    } else if (nt0) x.note = nt0;
    else delete x.note;
    const ex = o.querySelector('#ex6');
    if (ex && ex.checked) x.ex = true;
    else delete x.ex;
    const dv = o.querySelector('#ex8');
    if (dv && !ICAT3.includes(cat) && !dv.checked) x.nodev = true;
    else if (!lk) delete x.nodev;
    if (cat !== 'Otros') delete x.pdev;
    const ef = o.querySelector('#ex9');
    if (ef) {
      if (ef.checked) x.efe = true;
      else delete x.efe;
    }
    const en = o.querySelector('#ex7');
    if (en) {
      if (en.checked) x.enc = true;
      else delete x.enc;
    }
    o.remove();
    if (cat !== x.cat) A.txc(x.id, { value: cat });
    else ch();
    toast('Guardado');
  };
  o.querySelector('#fdel').onclick = () => {
    o.remove();
    A.dx(x.id);
  };
  // Gasto ↔ ingreso (apuntado a mano con el tipo equivocado): se cambia y se vuelve a abrir la ficha con el otro tipo.
  // Un gasto pasa a ingreso en «Otros» (si no, contaría como devolución); un ingreso pasa a gasto con su categoría (Nómina → Otros).
  const ty = o.querySelector('#ftyp');
  if (ty)
    ty.onclick = () => {
      const a = pnum(v('#ex2')),
        dt = v('#ex3');
      if (!(a > 0) || !dt) return toast('Introduce un importe válido y una fecha');
      const w = {
        t: x.t,
        cat: x.cat,
        ex: x.ex,
        enc: x.enc,
        nodev: x.nodev,
        pdev: x.pdev,
        efe: x.efe,
        dev: x.dev,
        mia: x.mia,
        mano: x.mano,
        amt: x.amt,
        date: x.date,
        desc: x.desc
      };
      x.desc = v('#ex1');
      x.amt = a;
      x.date = dt;
      x.t = gi ? 'i' : 'g';
      x.cat = gi ? 'Otros' : GCATS.includes(x.cat) ? x.cat : 'Otros';
      ['ex', 'enc', 'nodev', 'pdev', 'efe', 'dev', 'mia', 'mano'].forEach(k => delete x[k]);
      o.remove();
      ch();
      txEdit(x);
      toast(gi ? 'Ahora es un ingreso: elige su categoría' : 'Ahora es un gasto', () => {
        document.querySelectorAll('.ov').forEach(z => z.remove());
        Object.entries(w).forEach(([k, val]) => (val === undefined ? delete x[k] : (x[k] = val)));
        ch();
      });
    };
  o.querySelector('#fdev').onclick = () => {
    o.remove();
    gi ? devForm(x) : devPick(x);
  };
  const spb = o.querySelector('#fspl');
  if (spb)
    spb.onclick = () => {
      o.remove();
      splitForm(x);
    };
  // Añadir a Facturas (se repite cada mes) o quitarlo: antes era un botón en cada fila de Movimientos.
  const mk = o.querySelector('#fmkf');
  if (mk)
    mk.onclick = () => {
      o.remove();
      A.mkf(x.id);
    };
  o.querySelector('#ex1').focus();
}
/* Dividir un gasto: cada parte con su importe y su categoría, o «Encargo» (para otra persona, no cuenta como gasto tuyo).
   La última parte es lo que falta hasta el total, así siempre cuadra. Se guarda en x.parts (ver isSplit en interfaz.js). */
function splitForm(x) {
  const ENC = '__enc',
    cats = GCATS,
    r2 = n => Math.round(n * 100) / 100;
  let P = isSplit(x)
    ? x.parts.map(p => ({ amt: (+p.amt).toFixed(2).replace('.', ','), cat: p.enc ? ENC : p.fid ? 'f:' + p.fid : p.cat }))
    : [
        { amt: '', cat: x.cat },
        { amt: '', cat: x.cat }
      ];
  const o = modal(
    `<h3>Dividir gasto</h3><div class="mu" style="margin:-4px 0 12px">${esc(x.desc || x.cat)} · ${eur(x.amt)}. Pon cuánto es de cada cosa; la última parte se calcula sola.${S.fixed.some(f => f.t === 'g' && !f.pause) ? ' Si una parte es una factura (p. ej. una suscripción dentro del pedido), elígela al final de la lista y saldrá como pagada.' : ''}</div><div class="fs" id="spl"></div><div class="acts">${isSplit(x) ? `<button class="btn ghost danger" id="sno">Quitar división</button>` : ''}<button class="btn ghost" id="sadd">${I('plus', 'sm')} Añadir parte</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  // Una parte también puede ser el pago de una factura (p. ej. una suscripción que viene dentro de un pedido):
  // se guarda con su fid y la categoría de ese pago, y la factura sale como pagada.
  const FX = S.fixed.filter(f => f.t === 'g' && !f.pause),
    fxOpts = p =>
      FX.length
        ? `<optgroup label="Pago de una factura">${FX.map(f => `<option value="f:${f.id}" ${p.cat === 'f:' + f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</optgroup>`
        : '';
  const box = o.querySelector('#spl'),
    last = () => P.length - 1;
  const rest = () => r2(x.amt - P.slice(0, -1).reduce((a, p) => a + (pnum(p.amt) || 0), 0));
  const read = () =>
    box.querySelectorAll('.spl').forEach((r, i) => {
      const a = r.querySelector('input');
      if (a) P[i].amt = a.value;
      P[i].cat = r.querySelector('select').value;
    });
  const showRest = () => {
    const e = box.querySelector('.rest'),
      v = rest();
    e.textContent = eur(v);
    e.style.color = v > 0.005 ? '' : 'var(--er)';
  };
  const draw = () => {
    box.innerHTML = P.map(
      (p, i) =>
        `<div class="spl">${i < last() ? `<input inputmode="decimal" placeholder="Importe" value="${esc(dec(p.amt))}" aria-label="Importe de la parte ${i + 1}">` : `<span class="rest" title="Lo que falta hasta el total"></span>`}<select aria-label="Categoría de la parte ${i + 1}"><option value="${ENC}" ${p.cat === ENC ? 'selected' : ''}>Encargo</option>${opts(cats, p.cat)}${fxOpts(p)}</select>${P.length > 2 ? `<button type="button" class="ib" data-k="${i}" aria-label="Quitar esta parte">${I('x', 'sm')}</button>` : '<span></span>'}</div>`
    ).join('');
    box.querySelectorAll('input').forEach(
      a =>
        (a.oninput = () => {
          read();
          showRest();
        })
    );
    box.querySelectorAll('[data-k]').forEach(
      b =>
        (b.onclick = () => {
          read();
          P.splice(+b.dataset.k, 1);
          draw();
        })
    );
    showRest();
  };
  draw();
  o.querySelector('#sadd').onclick = () => {
    read();
    P.splice(last(), 0, { amt: '', cat: x.cat });
    draw();
    const a = box.querySelectorAll('input');
    if (a[last() - 1]) a[last() - 1].focus();
  };
  const no = o.querySelector('#sno');
  if (no)
    no.onclick = () => {
      delete x.parts;
      o.remove();
      ch();
      toast('Ya no está dividido: cuenta entero en «' + x.cat + '»');
    };
  o.querySelector('#ok').onclick = () => {
    read();
    if (P.slice(0, -1).some(p => !(pnum(p.amt) > 0))) return toast('Pon un importe en cada parte');
    if (!(rest() > 0.005)) return toast('Las partes suman más que el total (' + eur(x.amt) + ')');
    x.parts = P.map((p, i) => {
      const f = String(p.cat).startsWith('f:') && S.fixed.find(y => 'f:' + y.id === p.cat);
      return {
        amt: i < last() ? r2(pnum(p.amt)) : rest(),
        cat: p.cat === ENC ? x.cat : f ? f.cat : p.cat,
        ...(p.cat === ENC ? { enc: true } : {}),
        ...(f ? { fid: f.id } : {})
      };
    });
    // Si el movimiento entero estaba enlazado a una de esas facturas, ahora lo está solo su parte.
    if (x.fid && x.parts.some(q => q.fid === x.fid)) delete x.fid;
    delete x.enc;
    o.remove();
    ch();
    toast('Gasto dividido en ' + P.length + ' partes');
  };
  const a0 = box.querySelector('input');
  if (a0) a0.focus();
}
function shopForm() {
  const o = modal(
    `<h3>Añadir a la compra</h3><div class="fs"><label>Productos (separa con comas)<input id="sh1" placeholder="leche, 2 pan, tomates"></label></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Añadir</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const n = addShop(o.querySelector('#sh1').value);
    o.remove();
    ch();
    toast('🛒 ' + n + ' producto(s) añadidos');
  };
  o.querySelector('#sh1').focus();
}
function shopEdit(s) {
  const o = modal(
    `<h3>Editar producto</h3><div class="fs"><label>Nombre<input id="se1" value="${esc(s.name)}"></label><div class="two"><label>Cantidad<input id="se2" type="number" min="1" value="${s.qty || 1}"></label><label>Precio/ud (€)<input id="se3" inputmode="decimal" value="${dec(s.price || '')}" placeholder="Opcional"></label></div>${S.stores.length ? `<label>Tienda</label><div class="stpick">${['', ...S.stores].map(n => `<button type="button" class="chip${(s.st || '') === n ? ' on' : ''}" data-st="${esc(n)}"${n ? ` style="${stVar(n)}"` : ''}>${n ? esc(n) : 'Cualquiera'}</button>`).join('')}</div>` : ''}<label>Pasillo<select id="se4">${aiOrder(
      ''
    )
      .filter(k => !aiHidden(k))
      .map(k => `<option value="${esc(k)}" ${aisleOf(s.name) === k ? 'selected' : ''}>${esc(aiName(k))}</option>`)
      .join(
        ''
      )}</select></label></div><div class="acts"><button class="btn ghost danger" id="fdel">Eliminar</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  let st = s.st || '';
  o.querySelectorAll('[data-st]').forEach(
    b =>
      (b.onclick = () => {
        st = b.dataset.st;
        o.querySelectorAll('[data-st]').forEach(x => x.classList.toggle('on', x === b));
      })
  );
  o.querySelector('#ok').onclick = () => {
    const n = o.querySelector('#se1').value.trim();
    if (!n) return toast('Escribe el nombre');
    Object.assign(s, {
      name: cap(n),
      qty: Math.max(1, +o.querySelector('#se2').value || 1),
      price: pnum(o.querySelector('#se3').value) || 0
    });
    if (s.bc) S.shopBC[s.bc] = s.name; // escaneado: la próxima vez sale con este nombre
    if (st) s.st = st;
    else delete s.st;
    const nk = (S.shopN[shopKey(s.name)] ||= { n: s.name, c: 1, t: TD() }); // la tienda se recuerda para la próxima vez que se añada
    if (st) nk.st = st;
    else delete nk.st;
    // Pasillo: solo se guarda si no es el que le toca por su icono.
    const ai = o.querySelector('#se4').value;
    if (ai && ai !== aisleBase(s.name)) nk.ai = ai;
    else delete nk.ai;
    o.remove();
    ch();
  };
  o.querySelector('#fdel').onclick = () =>
    CF(`¿Eliminar «${s.name}» de la lista?`, () => {
      o.remove();
      A.ds(s.id);
    });
  o.querySelector('#se1').focus();
}
/* Guarda una regla nueva (i = null) o cambia la i. Devuelve false si no vale. Se aplica también a lo que ya llegó del banco y sigue en «Otros». */
function ruleSave(i, k, fl, cat) {
  k = (k || '').trim();
  if (!k) return (toast('Escribe una palabra'), false);
  if (cat === DEVC && fl !== 'dev') return (toast('«' + DEVC + '» solo vale para devoluciones'), false);
  if (fl === 'dev' && ['Nómina', 'Otros', 'Traspasos'].includes(cat))
    return (toast('Elige la categoría del gasto que te devuelven'), false);
  const r = { k, cat, ...(fl ? { fl } : {}) };
  if (i === null) S.rules.push(r);
  else S.rules[i] = r;
  const kk = nt(k).trim();
  let c = 0;
  S.tx.forEach(y => {
    if (!fromBank(y) || y.cat !== 'Otros' || y.keep || !nt(y.desc).includes(kk)) return;
    if (fl === 'dev' ? y.t !== 'i' : y.t !== 'g') return;
    const x = classifyX(y.desc, y.t);
    if (x.cat === 'Otros' && !x.pdev) return;
    Object.assign(y, x);
    c++;
  });
  ch();
  toast('🏷️ Regla guardada' + (c ? ' · ' + c + ' movimientos clasificados' : ''));
  return true;
}
/* Editar una regla de clasificación: palabra, tipo y categoría. Los movimientos ya clasificados no cambian. */
function ruleForm(i) {
  const r = S.rules[i];
  const o = modal(
    `<h3>Editar regla</h3><div class="fs"><label>Palabra<input id="re1" value="${esc(r.k)}"></label><div class="two"><label>Tipo<select id="re3"><option value="">Normal</option>${Object.entries(
      RFL
    )
      .map(([k, [n]]) => `<option value="${k}" ${r.fl === k ? 'selected' : ''}>${n}</option>`)
      .join(
        ''
      )}</select></label><label>Categoría<select id="re2">${opts([...CATS, DEVC], r.cat)}</select></label></div><div class="mu" style="margin-top:-4px">Los movimientos ya clasificados no cambian; solo los que siguen en «Otros» y los que lleguen.</div></div><div class="acts"><button class="btn ghost danger" id="fdel">Eliminar</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    if (ruleSave(i, o.querySelector('#re1').value, o.querySelector('#re3').value, o.querySelector('#re2').value)) o.remove();
  };
  o.querySelector('#fdel').onclick = () => {
    o.remove();
    A.dr(i);
  };
}
function addPicker() {
  const o = modal(
    `<h3>¿Qué quieres añadir?</h3><div class="pick"><button data-k="t">${tile('list-checks', '#0099ff')}Tarea</button><button data-k="c">${tile('cake', 'var(--bday)')}Cumpleaños</button><button data-k="x">${tile('wallet', '#2fcf7a')}Movimiento</button><button data-k="s">${tile('shopping-cart', '#f5a524')}Compra</button><button data-k="d">${tile('file-text', '#a78bfa')}Documento</button><button data-k="v">${tile('sun', '#2fcf7a')}Vacaciones</button><button data-k="r">${tile('chef-hat', '#f97362')}¿Qué cocino?</button></div>`
  );
  o.querySelectorAll('.pick button').forEach(
    b =>
      (b.onclick = () =>
        ({ t: () => taskForm(), c: A.nc, x: txForm, s: shopForm, d: () => docForm(), v: vacForm, r: () => A.go('comidas') })[b.dataset.k]())
  );
}
/* Vacaciones o días libres: se ven con fondo verde en el calendario (S.periods). */
function addVac(name, from, to) {
  if (S.periods.some(p => p.from === from && p.to === to)) return toast('Ese periodo ya está apuntado');
  S.periods.push({ id: id(), name, from, to });
  ch();
  toast('🌴 ' + name + (from === to ? ' · ' + dlabel(from) : ' · ' + fd(from) + ' → ' + fd(to)));
}
function vacForm(d) {
  d = d || TD();
  const o = modal(
    `<h3>Vacaciones o días libres</h3><div class="fs"><label>Nombre<input id="fv1" value="Vacaciones"></label><div class="two"><label>Desde<input id="fv2" type="date" value="${d}"></label><label>Hasta<input id="fv3" type="date" value="${d}"></label></div><div class="mu">Para un solo día, pon la misma fecha en los dos. Se marcarán en verde en el calendario.</div></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Añadir</button></div>`
  );
  const v = i => o.querySelector(i).value.trim(),
    a = o.querySelector('#fv2'),
    b = o.querySelector('#fv3');
  a.onchange = () => {
    if (!b.value || b.value < a.value) b.value = a.value;
  };
  o.querySelector('#ok').onclick = () => {
    if (!v('#fv1') || !v('#fv2') || !v('#fv3')) return toast('Indica nombre, desde y hasta');
    if (v('#fv3') < v('#fv2')) return toast('La fecha final es anterior a la inicial');
    o.remove();
    addVac(v('#fv1'), v('#fv2'), v('#fv3'));
  };
}
/* Menú de un día del calendario (mantener pulsado, clic derecho o «Añadir» debajo del calendario). */
function dayMenu(d) {
  const ini = ((S.salud || {}).ini || []).includes(d),
    fut = d > TD(),
    o = (a, ic, c, t, sub, dis) =>
      `<button class="dmo" data-a="${a}" data-i="${d}"${dis ? ' disabled' : ''}>${tile(ic, c)}<span>${t}<small>${sub}</small></span></button>`;
  modal(
    `<h3>${cap(rel(d))} · ${fd(d)}</h3><div class="dmenu">` +
      o('dmt', 'list-checks', 'var(--ac)', 'Tarea', 'Algo que hacer ese día') +
      o('dmc', 'cake', 'var(--bday)', 'Cumpleaños', 'Se repite cada año') +
      (ini
        ? o('dms', 'heart-pulse', 'var(--rose)', 'Quitar inicio de salud', 'Deja de marcar este día y los siguientes')
        : o(
            'dms',
            'heart-pulse',
            'var(--rose)',
            'Inicio de salud',
            fut ? 'Solo hoy o días pasados' : `Marca este día y los ${salStats().dur - 1} siguientes`,
            fut
          )) +
      (() => {
        const i = !ini && !fut && salIni(d);
        if (!i) return '';
        const st = salStats(),
          f = st.fin[i] || addD(i, st.dur - 1);
        return f === d
          ? ''
          : o(
              'dmf',
              'heart-pulse',
              'var(--rose)',
              d < f ? 'Terminó este día' : 'Alargar hasta este día',
              `Esa vez: ${dd(d, i) + 1} días (cuenta para la media)`
            );
      })() +
      o('dmv', 'sun', '#2fcf7a', 'Vacaciones o día libre', 'Desde este día') +
      o('dmh', 'sparkles', '#ff5d5d', 'Festivo local', 'Solo este día') +
      `</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`
  );
}
function docForm(d, pre) {
  const n = !d;
  d = d || { name: '', cat: 'Otros', url: '', notes: '', exp: '', ...pre };
  const o = modal(
    `<h3>${n ? 'Nuevo documento' : 'Editar documento'}</h3><div class="fs"><label>Nombre<input id="fd1" value="${esc(d.name)}" placeholder="Ej. Póliza seguro coche"></label><div class="two"><label>Carpeta<select id="fd2">${opts(DC, d.cat && !DC.includes(d.cat) ? 'Otros' : d.cat)}</select></label><label>Vence<input id="fd4" type="date" value="${d.exp || ''}"></label></div><label>Enlace (Drive: Compartir → Copiar enlace)<input id="fd3" value="${esc(d.url)}" placeholder="https://drive.google.com/…" inputmode="url"></label><label>Notas<input id="fd5" value="${esc(d.notes)}" placeholder="Aseguradora, dónde está el original…"></label></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Añadir' : 'Guardar'}</button></div>`
  );
  const v = i => o.querySelector(i).value.trim();
  o.querySelector('#ok').onclick = () => {
    let u = v('#fd3');
    if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
    const x = { name: v('#fd1'), cat: v('#fd2'), url: u, notes: v('#fd5'), exp: v('#fd4') };
    if (!x.name) return toast('Indica el nombre');
    // Un enlace tiene que parecer una dirección web (dominio con punto y sin espacios).
    if (u && !/^https?:\/\/[^\s\/:]+\.[a-z]{2,}(?:[\/?#:]\S*)?$/i.test(u))
      return toast('Ese enlace no parece una dirección web: cópialo de Drive (Compartir → Copiar enlace)');
    if (n) S.docs.push({ id: id(), ...x });
    else Object.assign(d, x);
    o.remove();
    ch();
    toast(n ? 'Documento añadido' : 'Guardado');
  };
  o.querySelector(!n && !d.url ? '#fd3' : '#fd1').focus();
}
/* «Renovado»: nueva fecha de vencimiento (de serie, un año después de la anterior). */
function docRenew(d) {
  const o = modal(
    `<h3>${esc(d.name)} renovado</h3><div class="fs"><label>Nueva fecha de vencimiento<input id="fr1" type="date" value="${addM(d.exp, 12)}"></label><div class="mu">Si el documento ya no caduca, deja la fecha vacía.</div></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const nd = o.querySelector('#fr1').value;
    if (nd && nd <= TD()) return toast('La nueva fecha tiene que ser futura');
    const was = d.exp;
    d.exp = nd;
    o.remove();
    ch();
    toast(nd ? 'Vence el ' + fd(nd) : 'Ya no tiene fecha de vencimiento', () => {
      d.exp = was;
      ch();
    });
  };
  o.querySelector('#fr1').focus();
}

/* Meta de ahorro (ver goalsCard en vistas/finanzas.js): nombre, objetivo, lo apartado, mes y color. */
/* pre: datos para empezar una meta nueva (p. ej. desde la lista de deseos) · made(id): se llama al crearla. */
function goalForm(g, pre, made) {
  const n = !g;
  g = g || { n: '', obj: 0, amt: 0, d: '', c: GCOL[S.goals.length % GCOL.length], ...(pre || {}) };
  const num = v => (v ? String(v).replace('.', ',') : '');
  const o = modal(
    `<h3>${n ? 'Nueva meta de ahorro' : 'Editar meta'}</h3><div class="fs"><label>Nombre<input id="fg1" value="${esc(g.n)}" placeholder="Ej. Viaje, colchón, ordenador…"></label><div class="two"><label>Objetivo (€)<input id="fg2" inputmode="decimal" value="${num(g.obj)}" placeholder="0,00"></label><label>Ya apartado (€)<input id="fg3" inputmode="decimal" value="${num(g.amt)}" placeholder="0,00"></label></div><label>Para cuándo (opcional)<input id="fg4" type="month" value="${g.d || ''}"></label><div class="gcols" role="radiogroup" aria-label="Color">${GCOL.map(c => `<button type="button" role="radio" aria-checked="${c === g.c}" aria-label="Color ${c}" data-c="${c}" style="--gc:${c}"></button>`).join('')}</div><div class="mu">Es un reparto del saldo de la cuenta dentro del panel: no se mueve dinero en el banco.</div></div><div class="acts">${n ? '' : '<button class="btn ghost danger" id="fdel">Eliminar</button>'}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Crear' : 'Guardar'}</button></div>`
  );
  let c = g.c;
  o.querySelectorAll('.gcols button').forEach(b =>
    b.addEventListener('click', () => {
      c = b.dataset.c;
      o.querySelectorAll('.gcols button').forEach(x => x.setAttribute('aria-checked', x === b));
    })
  );
  o.querySelector('#ok').onclick = () => {
    const nm = o.querySelector('#fg1').value.trim(),
      obj = pnum(o.querySelector('#fg2').value),
      v3 = o.querySelector('#fg3').value.trim(),
      amt = v3 ? pnum(v3) : 0,
      d = o.querySelector('#fg4').value;
    if (!nm) return toast('Ponle un nombre');
    if (!(obj > 0)) return toast('Indica cuánto quieres juntar');
    if (!(amt >= 0)) return toast('Revisa lo apartado');
    const was = !n && g.amt >= g.obj;
    if (n) {
      const gid = id();
      S.goals.push({ id: gid, n: nm, obj, amt, d, c, c0: TD(), a0: amt });
      if (made) made(gid);
    } else Object.assign(g, { n: nm, obj, amt, d, c });
    if (!n && !was && amt >= obj) setTimeout(confeti, 150);
    o.remove();
    ch();
    toast(n ? '🎯 Meta creada' : 'Guardado');
  };
  const del = o.querySelector('#fdel');
  if (del)
    del.onclick = () => {
      o.remove();
      CF(`¿Eliminar la meta «${g.n}»? Lo apartado vuelve a «Sin asignar».`, () => {
        S.goals = S.goals.filter(x => x.id !== g.id);
        ch();
      });
    };
  o.querySelector('#fg1').focus();
}
/* Apartar (+) o sacar (−) dinero de una meta. */
function goalMove(g) {
  const o = modal(
    `<h3>${esc(g.n)}</h3><div class="mu" style="margin:-4px 0 12px">Apartado ${eur(g.amt)} de ${eur(g.obj)}</div><div class="fs"><div class="seg" id="fgt"><button class="on" data-s="1">${I('plus', 'sm')} Apartar</button><button data-s="-1">${I('minus', 'sm')} Sacar</button></div><label>Cantidad (€)<input id="fm1" inputmode="decimal" placeholder="0,00"></label></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  let sg = 1;
  o.querySelectorAll('#fgt button').forEach(b =>
    b.addEventListener('click', () => {
      sg = +b.dataset.s;
      o.querySelectorAll('#fgt button').forEach(x => x.classList.toggle('on', x === b));
    })
  );
  o.querySelector('#ok').onclick = () => {
    const v = pnum(o.querySelector('#fm1').value);
    if (!(v > 0)) return toast('Indica la cantidad');
    if (sg < 0 && v > g.amt + 0.005) return toast('Solo hay ' + eur(g.amt) + ' apartados en esta meta');
    const was = g.amt >= g.obj;
    g.amt = Math.max(0, Math.round((g.amt + sg * v) * 100) / 100);
    o.remove();
    ch();
    toast(!was && g.amt >= g.obj ? '🎉 ¡Meta conseguida!' : sg > 0 ? 'Apartado' : 'Sacado');
    if (!was && g.amt >= g.obj) setTimeout(confeti, 150);
  };
  o.querySelector('#fm1').focus();
}

/* ---------- Compartir al panel ----------
   El móvil (Android, con el panel instalado) manda lo compartido (título, texto y enlace) al service worker (sw.js), que lo guarda
   en la caché «ldb-share» y abre el panel con ?compartir=1. Aquí se lee y se pregunta qué es: tarea, compra, enlace o gasto.
   Las fotos y los PDF no: los documentos se guardan con el bot de Telegram. */
async function shareRead() {
  if (!('caches' in window)) return null;
  const c = await caches.open('ldb-share'),
    r = await c.match('share/meta');
  if (!r) return null;
  const m = await r.json();
  await Promise.all((await c.keys()).map(k => c.delete(k)));
  return m;
}
async function shareOpen() {
  let m;
  try {
    m = await shareRead();
  } catch (e) {
    logErr('compartir', e, 'leer');
  }
  if (!m) return toast('No ha llegado nada para compartir');
  const urlIn = (m.url || (m.text.match(/https?:\/\/\S+/) || [''])[0]).trim(),
    txt = [m.title, m.text.replace(urlIn, '')]
      .map(x => (x || '').trim())
      .filter((x, i, a) => x && a.indexOf(x) === i)
      .join('\n'),
    lines = txt
      .split(/\n+/)
      .map(x => x.replace(/^[\s•\-*·\d.)]+/, '').trim())
      .filter(Boolean),
    first = lines[0] || '';
  if (!txt && !urlIn) return toast('Solo se pueden compartir textos y enlaces; los documentos, por el bot de Telegram');
  const OPT = [
    ['tarea', 'list-checks', 'Tarea'],
    ['compra', 'shopping-cart', 'Compra'],
    ...(urlIn ? [['enlace', 'link', 'Enlace']] : []),
    ['gasto', 'wallet', 'Gasto'],
    ['receta', 'chef-hat', 'Receta']
  ];
  // Un vídeo de TikTok, Instagram o YouTube: lo normal es que sea una receta, así que sale elegida.
  if (/tiktok|instagram|youtu/i.test(urlIn))
    OPT.unshift(
      ...OPT.splice(
        OPT.findIndex(x => x[0] === 'receta'),
        1
      )
    );
  const o = modal(
    `<h3>${I('inbox')} Compartido con el panel</h3><div class="shtx">${esc(txt || urlIn).replace(/\n/g, '<br>')}${txt && urlIn ? `<br><span class="mu">${esc(urlIn)}</span>` : ''}</div><div class="mu" style="margin:12px 0 6px">¿Qué es?</div><div class="seg shseg">${OPT.map(([k, ic, n], i) => `<button class="${i ? '' : 'on'}" data-k="${k}">${I(ic, 'sm')} ${n}</button>`).join('')}</div><div id="shb" class="fs" style="margin-top:12px"></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Seguir</button></div>`
  );
  let k = OPT[0][0];
  const body = o.querySelector('#shb'),
    okb = o.querySelector('#ok');
  const draw = () => {
    okb.textContent = {
      gasto: 'Seguir con el gasto',
      tarea: 'Seguir con la tarea',
      compra: 'Añadir a la compra',
      enlace: 'Seguir con el enlace',
      receta: 'Seguir con la receta'
    }[k];
    body.innerHTML =
      k === 'compra'
        ? `<div class="mu">Una cosa por línea. Quita las que no quieras.</div>${(lines.length ? lines : [first || urlIn]).map((x, i) => `<label class="shck"><input type="checkbox" class="ck" data-l="${i}" checked> <span>${esc(x)}</span></label>`).join('')}`
        : k === 'receta'
          ? '<div class="mu">Se guarda en Menú → «Tus recetas» con el enlace; marcas sus ingredientes y te la propondrá cuando encaje.</div>'
          : `<div class="mu">${k === 'gasto' ? 'Se abre la ventana de nuevo movimiento con lo que se pueda rellenar.' : k === 'tarea' ? 'Se abre la ventana de nueva tarea' + (urlIn ? ', con el enlace en sus notas.' : '.') : 'Se guarda en Documentos con el enlace y queda fijado en Mi día.'}</div>`;
  };
  o.querySelectorAll('.shseg button').forEach(b =>
    b.addEventListener('click', () => {
      k = b.dataset.k;
      o.querySelectorAll('.shseg button').forEach(x => x.classList.toggle('on', x === b));
      draw();
    })
  );
  draw();
  okb.onclick = () => {
    if (k === 'gasto') {
      o.remove();
      txForm();
      const f = $('.ov'),
        amt = (txt.match(/(\d+(?:[.,]\d{1,2})?)\s*€/) || [])[1];
      if (f) {
        if (first && f.querySelector('#fx5')) f.querySelector('#fx5').value = first.slice(0, 60);
        if (amt && f.querySelector('#fx2')) f.querySelector('#fx2').value = amt;
      }
      return;
    }
    if (k === 'receta') {
      o.remove();
      return ckMineForm(null, {
        url: urlIn,
        n: (first || '')
          .replace(/#\S+|\p{Extended_Pictographic}|\uFE0F/gu, '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80),
        nota: txt.slice(0, 1500)
      });
    }
    if (k === 'tarea') {
      o.remove();
      return taskForm(null, { title: (first || urlIn).slice(0, 120), ...(urlIn ? { notes: [{ id: id(), at: TD(), tx: urlIn }] } : {}) });
    }
    if (k === 'enlace') {
      o.remove();
      let h = urlIn;
      try {
        h = new URL(urlIn).hostname.replace(/^www\./, '');
      } catch (e) {}
      return docForm(null, { name: (first || h).slice(0, 120), url: urlIn });
    }
    const L = (lines.length ? lines : [first || urlIn]).filter((_, i) => (o.querySelector(`[data-l="${i}"]`) || {}).checked);
    if (!L.length) return toast('No hay nada marcado');
    L.forEach(x => shopAdd(x.slice(0, 80)));
    o.remove();
    ch();
    toast(`🛒 ${L.length} cosa${L.length === 1 ? '' : 's'} en la compra`);
  };
}

/* Editar un deseo: nombre, precio, enlace a la tienda, nota, si lo necesitas y cuánto lo quieres. */
function wishForm(w) {
  const num = v => (v ? String(v).replace('.', ',') : '');
  const o = modal(
    `<h3>Editar deseo</h3><div class="fs"><label>Qué es<input id="fw1" value="${esc(w.n)}" maxlength="80"></label><label>Precio (€)<input id="fw2" inputmode="decimal" value="${num(w.p)}" placeholder="0,00"></label><label>Enlace a la tienda (opcional)<input id="fw3" type="url" inputmode="url" value="${esc(w.url || '')}" placeholder="https://…"></label><label>Nota (opcional)<input id="fw4" value="${esc(w.note || '')}" maxlength="120" placeholder="Talla, color, dónde lo viste…"></label><label class="chk"><input type="checkbox" id="fw5" ${w.need ? 'checked' : ''}> Lo necesito (no es solo un capricho)</label></div><div class="acts"><button class="btn ghost danger" id="fdel">${I('x', 'sm')} Ya no lo quiero</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const n = o.querySelector('#fw1').value.trim(),
      p = o.querySelector('#fw2').value.trim(),
      u = o.querySelector('#fw3').value.trim();
    if (!n) return toast('Ponle un nombre');
    if (p && !(pnum(p) >= 0)) return toast('Revisa el precio');
    if (u && !/^https?:\/\//i.test(u) && !/^[\w-]+(\.[\w-]+)+/.test(u)) return toast('Revisa el enlace');
    Object.assign(w, { n: n.slice(0, 80), p: p ? pnum(p) : 0, need: o.querySelector('#fw5').checked });
    // Su meta de ahorro sigue al deseo (nombre y precio); si no tenía y ahora tiene precio, se crea.
    const g = wGoal(w);
    if (g) Object.assign(g, { n: w.n, obj: w.p || g.obj });
    else wGoalNew(w);
    const url = u && !/^https?:\/\//i.test(u) ? 'https://' + u : u,
      note = o.querySelector('#fw4').value.trim();
    url ? (w.url = url) : delete w.url;
    note ? (w.note = note) : delete w.note;
    o.remove();
    ch();
    toast('Guardado');
  };
  o.querySelector('#fdel').onclick = () => {
    const k = S.wish.indexOf(w);
    if (k < 0) return;
    S.wish.splice(k, 1);
    const back = wGoalDrop(w);
    o.remove();
    ch();
    toast('Quitado de la lista', () => {
      S.wish.splice(k, 0, w);
      if (back) back();
      ch();
    });
  };
}
