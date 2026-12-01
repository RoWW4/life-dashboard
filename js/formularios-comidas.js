'use strict';
/* Ventanas de la sección «Menú» (vistas/comidas.js): receta (ficha, crear y editar, cocinar), elegir plato, mover o copiar,
   pegar una receta, preferencias, rellenar huecos y menús guardados. */

/* Foto de una receta: recortada a 4:3 y reducida (como mucho 560 px) para que los datos pesen poco. */
const CK_PX = 560;
function ckPhoto(f, cb) {
  const u = URL.createObjectURL(f),
    im = new Image();
  im.onerror = () => {
    URL.revokeObjectURL(u);
    toast('No se pudo leer la imagen');
  };
  im.onload = () => {
    const W = im.width,
      H = im.height,
      r = 4 / 3,
      sw = W / H > r ? H * r : W,
      sh = W / H > r ? H : W / r,
      c = document.createElement('canvas');
    c.width = Math.min(CK_PX, Math.round(sw));
    c.height = Math.round(c.width / r);
    c.getContext('2d').drawImage(im, (W - sw) / 2, (H - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    cb(c.toDataURL('image/jpeg', 0.72));
  };
  im.src = u;
}

/* ---------- Crear y editar ---------- */
function ckRecForm(r, pre) {
  const n = !r;
  const x = r || {
    n: '',
    d: '',
    sv: CK().pref.sv,
    tp: '',
    tc: '',
    dif: 'f',
    cat: '',
    ml: [],
    ing: [],
    st: [],
    tags: [],
    src: '',
    ...(pre || {})
  };
  let photo = x.photo || '';
  const ml = new Set(x.ml || []);
  const o = modal(
    `<h3>${n ? 'Nueva receta' : 'Editar receta'}</h3><div class="fs">
    <label class="ckphin" title="Elegir foto"><span id="ckpv">${photo ? `<img src="${esc(photo)}" alt="">` : `${I('image-plus')}<span>Añadir foto</span>`}</span><input type="file" id="ckpf" accept="image/*" hidden></label>
    ${photo ? '<button class="link mu" id="ckpx" type="button" style="align-self:flex-start;margin-top:-8px">Quitar la foto</button>' : ''}
    <label>Nombre<input id="ck1" value="${esc(x.n)}" placeholder="Ej.: Lentejas con verduras"></label>
    <div class="two"><label>Raciones<input id="ck2" type="number" min="1" max="50" inputmode="numeric" value="${x.sv || ''}"></label><label>Dificultad<select id="ck3">${Object.entries(
      DIF
    )
      .map(([k, l]) => `<option value="${k}" ${x.dif === k ? 'selected' : ''}>${l}</option>`)
      .join('')}</select></label></div>
    <div class="two"><label>Preparación (min)<input id="ck4" type="number" min="0" inputmode="numeric" value="${x.tp || ''}" placeholder="0"></label><label>Cocción (min)<input id="ck5" type="number" min="0" inputmode="numeric" value="${x.tc || ''}" placeholder="0"></label></div>
    <label>Categoría<select id="ck6"><option value="">—</option>${CK_CAT.map(c => `<option ${x.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <div><div class="cklbl">Para</div><div class="ckchs" id="ckml">${ML.map(([k, l]) => `<button type="button" class="ckch${ml.has(k) ? ' on' : ''}" data-m="${k}" aria-pressed="${ml.has(k)}">${l}</button>`).join('')}</div></div>
    <label>Ingredientes <span class="mu">uno por línea, con su cantidad</span><textarea id="ck7" rows="6" placeholder="300 g de lentejas&#10;1 cebolla&#10;2 zanahorias&#10;1 cda de pimentón&#10;Sal">${esc((x.ing || []).map(i => ingTxt(i)).join('\n'))}</textarea></label>
    <label>Pasos <span class="mu">uno por línea</span><textarea id="ck8" rows="6" placeholder="Pica la cebolla y la zanahoria.&#10;Sofríe 10 min a fuego medio.&#10;Añade las lentejas y cubre de agua…">${esc((x.st || []).join('\n'))}</textarea></label>
    <details class="ckmore"${x.d || (x.tags || []).length || x.src ? ' open' : ''}><summary>Descripción, etiquetas y enlace</summary><div class="fs" style="margin:12px 0 0">
    <label>Descripción<textarea id="ck9" rows="2" placeholder="Una frase para recordarla">${esc(x.d || '')}</textarea></label>
    <label>Etiquetas <span class="mu">separadas por comas</span><input id="ck10" value="${esc((x.tags || []).join(', '))}" placeholder="Ej.: económica, sin gluten, táper"></label>
    <label>Enlace a la receta original<input id="ck11" type="url" value="${esc(x.src || '')}" placeholder="https://…"></label></div></details>
    </div><div class="acts">${n ? '' : '<button class="btn ghost danger" id="fdel">Eliminar</button>'}<span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Guardar receta' : 'Guardar'}</button></div>`
  );
  o.querySelector('.dlg').classList.add('ckdlgf');
  o.querySelector('#ckpf').onchange = e =>
    e.target.files[0] &&
    ckPhoto(e.target.files[0], src => {
      photo = src;
      o.querySelector('#ckpv').innerHTML = `<img src="${src}" alt="">`;
    });
  const px = o.querySelector('#ckpx');
  if (px)
    px.onclick = () => {
      photo = '';
      o.querySelector('#ckpv').innerHTML = `${I('image-plus')}<span>Añadir foto</span>`;
      px.remove();
    };
  o.querySelectorAll('#ckml button').forEach(
    b =>
      (b.onclick = () => {
        const k = b.dataset.m;
        ml.has(k) ? ml.delete(k) : ml.add(k);
        b.classList.toggle('on', ml.has(k));
        b.setAttribute('aria-pressed', ml.has(k));
      })
  );
  // Enter en un textarea es salto de línea, no «Guardar».
  o.querySelector('#ok').onclick = () => {
    const g = k => o.querySelector(k).value.trim(),
      y = {
        n: cap(g('#ck1')),
        sv: Math.max(1, Math.min(50, Math.round(+g('#ck2') || 0))) || 0,
        dif: g('#ck3'),
        tp: Math.max(0, Math.round(+g('#ck4') || 0)),
        tc: Math.max(0, Math.round(+g('#ck5') || 0)),
        cat: g('#ck6'),
        ml: ML.map(m => m[0]).filter(k => ml.has(k)),
        ing: g('#ck7').split('\n').map(parseIng).filter(Boolean),
        st: g('#ck8')
          .split('\n')
          .map(s => s.replace(/^\s*(\d+[.)-]|[-•*·])\s*/, '').trim())
          .filter(Boolean),
        d: g('#ck9'),
        tags: [
          ...new Set(
            g('#ck10')
              .split(',')
              .map(t => t.trim().toLowerCase())
              .filter(Boolean)
          )
        ],
        src: /^https?:\/\//i.test(g('#ck11')) ? g('#ck11') : '',
        photo
      };
    if (!y.n) return toast('Ponle un nombre');
    if (!y.sv) return toast('Indica para cuántas raciones es');
    Object.keys(y).forEach(k => {
      if (y[k] === '' || (Array.isArray(y[k]) && !y[k].length) || y[k] === 0) {
        delete y[k];
        if (!n) delete x[k];
      }
    });
    if (y.sv == null) y.sv = 1;
    o.remove();
    if (n) {
      const nr = { id: id(), ts: Date.now(), ...y };
      CK().rec.push(nr);
      ch();
      toast('Receta guardada');
      ckDetail(nr.id);
    } else {
      Object.assign(r, y);
      ch();
      toast('Receta guardada');
      ckDetail(r.id);
    }
  };
  const del = o.querySelector('#fdel');
  if (del)
    del.onclick = () => {
      o.remove();
      ckDel(r);
    };
  if (n) setTimeout(() => o.querySelector('#ck1').focus(), 50);
}
/* Borrar una receta: en el menú y en los menús guardados queda su nombre como nota (no se pierde lo planificado). */
function ckDel(r) {
  const used = Object.values(CK().plan).some(d => isObjC(d) && ML.some(([m]) => (d[m] || []).some(e => e.r === r.id)));
  CF(`¿Eliminar «${r.n}»?${used ? ' En el menú quedará su nombre, sin la receta.' : ''}`, () => {
    const c = CK(),
      fix = e => {
        if (e && e.r === r.id) {
          e.t = r.n;
          delete e.r;
          delete e.sv;
        }
      };
    Object.values(c.plan).forEach(d => isObjC(d) && ML.forEach(([m]) => (d[m] || []).forEach(fix)));
    c.tpl.forEach(t => (t.d || []).forEach(d => isObjC(d) && ML.forEach(([m]) => (d[m] || []).forEach(fix))));
    c.rec = c.rec.filter(x => x.id !== r.id);
    ch();
    toast('Receta eliminada');
  });
}
function ckDupRec(r) {
  const c = JSON.parse(JSON.stringify(r));
  c.id = id();
  c.ts = Date.now();
  c.n = r.n + ' (copia)';
  delete c.fav;
  CK().rec.push(c);
  ch();
  toast('Receta duplicada');
  ckRecForm(c);
}

/* ---------- Ficha de la receta ---------- */
/* Minutos que aparecen en un paso («10 min», «1 hora») para poner un temporizador. */
const ckStepMin = s => {
  const m = String(s).match(/(\d+(?:[.,]\d+)?)\s*(?:-\s*\d+\s*)?(min|minutos?|h|horas?)\b/i);
  if (!m) return 0;
  const n = parseFloat(m[1].replace(',', '.'));
  return Math.round(/^h/i.test(m[2]) ? n * 60 : n);
};
function ckDetail(i, sv0) {
  const r = ckRec(i);
  if (!r) return;
  let sv = sv0 || r.sv || 1;
  const done = new Set(),
    got = new Set();
  const no = ckNo(r),
    use = ckUse()[r.id],
    alt = CK()
      .rec.filter(x => x.id !== r.id)
      .map(x => {
        const K = new Set((x.ing || []).map(y => ingKey(y.n)));
        return [x, (x.cat && x.cat === r.cat ? 2 : 0) + (r.ing || []).filter(y => K.has(ingKey(y.n))).length];
      })
      .filter(x => x[1] > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(x => x[0]);
  const o = modal('');
  const dlg = o.querySelector('.dlg');
  dlg.classList.add('ckdlg');
  dlg.setAttribute('aria-label', r.n);
  const paint = () => {
    const k = sv / (r.sv || 1),
      t = ckTime(r);
    dlg.innerHTML = `<div class="ckhero">${ckPh(r, 'ckhimg')}<button class="ib ckclose" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="ckdb"><div class="ckdh2"><h3>${esc(r.n)}</h3><button class="ckfav big${r.fav ? ' on' : ''}" id="ckdf" aria-pressed="${!!r.fav}" aria-label="${r.fav ? 'Quitar de favoritas' : 'Añadir a favoritas'}">${I('heart')}</button></div>
    ${r.d ? `<p class="ckdd">${esc(r.d)}</p>` : ''}
    <div class="ckstat">${t ? `<div><b>${fmtMin(t)}</b><span>en total</span></div>` : ''}${r.tp ? `<div><b>${fmtMin(r.tp)}</b><span>preparación</span></div>` : ''}${r.tc ? `<div><b>${fmtMin(r.tc)}</b><span>cocción</span></div>` : ''}${r.dif ? `<div><b>${DIF[r.dif]}</b><span>dificultad</span></div>` : ''}</div>
    <div class="ckchs">${r.cat ? `<span class="chip">${esc(r.cat)}</span>` : ''}${(r.ml || []).map(m => `<span class="chip">${mlName(m)}</span>`).join('')}${(r.tags || []).map(t2 => `<span class="chip">#${esc(t2)}</span>`).join('')}${no.length ? `<span class="chip wa">Lleva ${esc(no.join(', ').toLowerCase())}</span>` : ''}${use && use.last ? `<span class="chip">La última vez: ${rel(use.last)}</span>` : ''}</div>
    <div class="ckacts"><button class="btn" id="ckdm">${I('calendar-range', 'sm')} Al menú</button><button class="btn ghost" id="ckds">${I('shopping-cart', 'sm')} A la compra</button>${(r.st || []).length ? `<button class="btn ghost" id="ckdc">${I('chef-hat', 'sm')} Cocinar</button>` : ''}</div>
    <div class="cksec"><div class="ckst"><h4>Ingredientes</h4><div class="ckstep" role="group" aria-label="Raciones"><button id="ckm" aria-label="Una ración menos" ${sv <= 1 ? 'disabled' : ''}>${I('minus', 'sm')}</button><b>${sv}</b><span>${sv === 1 ? 'ración' : 'raciones'}</span><button id="ckp" aria-label="Una ración más">${I('plus', 'sm')}</button></div></div>
    ${(r.ing || []).length ? `<ul class="ckings">${r.ing.map((x, j) => `<li class="${got.has(j) ? 'on' : ''}" data-g="${j}"><span class="ckq">${esc(fmtQ(x.q * k, x.u)) || '·'}</span><span>${esc(cap(x.n))}</span></li>`).join('')}</ul>${sv !== r.sv ? `<div class="mu cksm">Cantidades para ${sv} (la receta es para ${r.sv}).</div>` : ''}` : empty('Sin ingredientes apuntados.')}</div>
    <div class="cksec"><h4>Preparación</h4>${(r.st || []).length ? `<ol class="cksteps">${r.st.map((s, j) => `<li class="${done.has(j) ? 'on' : ''}" data-s="${j}"><span class="ckn2">${j + 1}</span><span>${esc(s)}${ckStepMin(s) ? ` <button class="ckt" data-t="${ckStepMin(s)}">${I('timer', 'sm')} ${ckStepMin(s)} min</button>` : ''}</span></li>`).join('')}</ol><div class="mu cksm">Toca un paso para tacharlo.</div>` : empty('Sin pasos apuntados.')}</div>
    ${r.src ? `<a class="link cksrc" href="${esc(r.src)}" target="_blank" rel="noopener noreferrer">${I('external-link', 'sm')} Ver la receta original</a>` : ''}
    ${alt.length ? `<div class="cksec"><h4>Parecidas</h4><div class="ckrow sm">${alt.map(x => `<button class="ckmini" data-r="${x.id}">${ckPh(x, 'xs')}<span>${esc(x.n)}</span></button>`).join('')}</div></div>` : ''}
    <div class="acts ckfoot"><button class="btn ghost sm" id="cke">${I('pencil', 'sm')} Editar</button><button class="btn ghost sm" id="ckdu">${I('copy', 'sm')} Duplicar</button><span class="sp"></span><button class="btn ghost sm danger" id="ckdx">${I('trash-2', 'sm')} Eliminar</button></div></div>`;
    const q = s => dlg.querySelector(s),
      on = (s, f) => q(s) && (q(s).onclick = f);
    on('#ckm', () => {
      sv = Math.max(1, sv - 1);
      paint();
    });
    on('#ckp', () => {
      sv = Math.min(50, sv + 1);
      paint();
    });
    on('#ckdf', () => {
      r.fav = !r.fav;
      if (!r.fav) delete r.fav;
      save();
      paint();
      renderKeep();
    });
    on('#ckdm', () => ckTarget(`Añadir «${r.n}» al menú`, (d, m) => ckAddTo(r, d, m, sv)));
    on('#ckds', () => ckToShop(r, sv));
    on('#ckdc', () => ckCook(r, sv));
    on('#cke', () => ckRecForm(r));
    on('#ckdu', () => ckDupRec(r));
    on('#ckdx', () => {
      o.remove();
      ckDel(r);
    });
    dlg.querySelectorAll('[data-g]').forEach(
      li =>
        (li.onclick = () => {
          const j = +li.dataset.g;
          got.has(j) ? got.delete(j) : got.add(j);
          li.classList.toggle('on', got.has(j));
        })
    );
    dlg.querySelectorAll('[data-s]').forEach(
      li =>
        (li.onclick = e => {
          if (e.target.closest('.ckt')) return;
          const j = +li.dataset.s;
          done.has(j) ? done.delete(j) : done.add(j);
          li.classList.toggle('on', done.has(j));
        })
    );
    dlg.querySelectorAll('.ckt').forEach(b => (b.onclick = () => ckTimer(+b.dataset.t, r.n)));
    dlg.querySelectorAll('[data-r]').forEach(b => (b.onclick = () => ckDetail(b.dataset.r)));
  };
  paint();
}
/* Repintar la sección sin moverse (después de cambiar algo desde una ventana que sigue abierta). */
const renderKeep = () => {
  const ov = [...document.querySelectorAll('.ov')];
  ov.forEach(x => x.remove());
  render();
  ov.forEach(x => document.body.appendChild(x));
};
function ckAddTo(r, d, m, sv) {
  ckSlotW(d, m).push({ id: id(), r: r.id, sv: sv || CK().pref.sv });
  ch();
  toast(`Añadida a ${mlName(m).toLowerCase()} del ${ckDayN(d).toLowerCase()} ${+d.slice(8)}`);
}
/* Ingredientes de una receta a la lista de Compra (los que ya están pendientes allí no se repiten). */
function ckToShop(r, sv) {
  const k = sv / (r.sv || 1),
    L = (r.ing || []).filter(x => x.n);
  if (!L.length) return toast('Esta receta no tiene ingredientes');
  const o = modal(
    `<h3>A la lista de la compra</h3><div class="mu" style="margin:-8px 0 10px">${esc(r.n)} · ${sv} ${sv === 1 ? 'ración' : 'raciones'}. Desmarca lo que ya tengas.</div><div class="ckpl">${L.map(
      (x, j) =>
        `<label class="chk ckpr"><input type="checkbox" data-j="${j}" ${ckInShop(x.n) ? '' : 'checked'}> <span>${esc(cap(x.n))}${fmtQ(x.q * k, x.u) ? ` <span class="mu">${esc(fmtQ(x.q * k, x.u))}</span>` : ''}${ckInShop(x.n) ? ' <span class="chip">Ya en la lista</span>' : ''}</span></label>`
    ).join(
      ''
    )}</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Añadir</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const sel = [...o.querySelectorAll('input[data-j]:checked')].map(c => L[+c.dataset.j]);
    o.remove();
    sel.forEach(x => ckShopAdd(x.n, fmtQ(x.q * k, x.u)));
    if (sel.length) {
      ch();
      toast(`${sel.length} añadido${sel.length === 1 ? '' : 's'} a la Compra`);
    }
  };
}
/* Producto pendiente en Compra con ese nombre (sin la cantidad entre paréntesis). */
const ckShopBase = n => ingKey(String(n).replace(/\s*\(.*\)\s*$/, ''));
const ckInShop = n => S.shop.find(s => !s.done && ckShopBase(s.name) === ingKey(n));
/* Añadir a Compra con la cantidad en el nombre: «Tomate (500 g)». Las «más usadas» aprenden solo el nombre. Devuelve su id. */
function ckShopAdd(n, amt) {
  const ya = ckInShop(n);
  if (ya) return ya.id;
  const name = cap(String(n).toLowerCase()),
    q = amt && /^\d+$/.test(amt) && +amt <= 20 ? +amt : 1;
  shopAdd(name, q);
  const s = S.shop[S.shop.length - 1];
  if (amt && q === 1 && !/^1$/.test(amt)) s.name = `${name} (${amt})`;
  return s.id;
}

/* ---------- Modo cocina: un paso cada vez, letra grande y la pantalla sin apagarse ---------- */
let ckWake = null;
function ckCook(r, sv) {
  const k = sv / (r.sv || 1);
  let i = 0;
  const o = document.createElement('div');
  o.className = 'ov ckcook';
  document.body.appendChild(o);
  try {
    if (navigator.wakeLock)
      navigator.wakeLock.request('screen').then(
        w => (ckWake = w),
        () => {}
      );
  } catch (e) {}
  const close = () => {
    o.remove();
    try {
      if (ckWake) ckWake.release();
    } catch (e) {}
    ckWake = null;
  };
  const paint = () => {
    const s = r.st[i],
      mn = ckStepMin(s);
    o.innerHTML = `<div class="ckcw" role="dialog" aria-modal="true" aria-label="Cocinar ${esc(r.n)}"><div class="ckch2"><button class="ib" data-x aria-label="Salir">${I('x')}</button><b>${esc(r.n)}</b><span class="mu">Paso ${i + 1} de ${r.st.length}</span></div>
    <div class="ckbar"><i style="width:${((i + 1) / r.st.length) * 100}%"></i></div>
    <div class="ckcs"><span class="ckcn2">${i + 1}</span><p>${esc(s)}</p>${mn ? `<button class="btn ghost" data-t="${mn}">${I('timer', 'sm')} Temporizador de ${mn} min</button>` : ''}</div>
    <details class="ckci"><summary>Ingredientes · ${sv} ${sv === 1 ? 'ración' : 'raciones'}</summary><ul class="ckings">${(r.ing || []).map(x => `<li><span class="ckq">${esc(fmtQ(x.q * k, x.u)) || '·'}</span><span>${esc(cap(x.n))}</span></li>`).join('')}</ul></details>
    <div class="ckcf"><button class="btn ghost" data-p ${i ? '' : 'disabled'}>${I('chevron-left', 'sm')} Anterior</button><button class="btn" data-n>${i < r.st.length - 1 ? `Siguiente ${I('chevron-right', 'sm')}` : `${I('check', 'sm')} Terminar`}</button></div></div>`;
    o.querySelector('[data-x]').onclick = close;
    o.querySelector('[data-p]').onclick = () => {
      i = Math.max(0, i - 1);
      paint();
    };
    o.querySelector('[data-n]').onclick = () => {
      if (i < r.st.length - 1) {
        i++;
        paint();
      } else {
        close();
        toast('¡Que aproveche!');
      }
    };
    const t = o.querySelector('[data-t]');
    if (t) t.onclick = () => ckTimer(+t.dataset.t, r.n);
  };
  o.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') o.querySelector('[data-n]').click();
    if (e.key === 'ArrowLeft' && i) o.querySelector('[data-p]').click();
  });
  paint();
  o.querySelector('[data-n]').focus();
}
/* Temporizador: una píldora abajo con la cuenta atrás (tocarla la quita). Al acabar, vibra y avisa. */
function ckTimer(min, n) {
  const fin = Date.now() + min * 6e4,
    p = document.createElement('button');
  p.className = 'cktimer';
  p.setAttribute('aria-label', 'Temporizador: toca para quitarlo');
  document.body.appendChild(p);
  const tick = () => {
    const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
    p.innerHTML = `${I('timer', 'sm')} ${Math.floor(s / 60)}:${p2(s % 60)}`;
    if (!s) {
      clearInterval(iv);
      p.classList.add('end');
      p.innerHTML = `${I('timer', 'sm')} ¡Tiempo! ${esc(n)}`;
      try {
        navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]);
      } catch (e) {}
      toast(`⏱ Ha terminado el temporizador de ${min} min`);
    }
  };
  const iv = setInterval(tick, 1000);
  p.onclick = () => {
    clearInterval(iv);
    p.remove();
  };
  tick();
  toast(`Temporizador de ${min} min en marcha`);
}

/* ---------- Elegir día y comida (añadir, mover, copiar) ---------- */
function ckTarget(title, cb, d0, m0, noMeal) {
  let w = ckMon(d0 || (ckTab === 'sem' || ckTab === 'lis' ? ckWk : TD())),
    d = d0 || (w === ckMon(TD()) ? TD() : w),
    m = m0 || ckNowMeal() || 'com';
  if (!CK().pref.ml.includes(m)) m = CK().pref.ml[0];
  const o = modal('');
  const paint = () => {
    const l = ckWkLabel(w);
    o.querySelector('.dlg').innerHTML =
      `<h3>${esc(title)}</h3><div class="ckwn sm"><button class="ib" data-w="-1" aria-label="Semana anterior">${I('chevron-left')}</button><div class="ckwt"><b>${l.t || l.r}</b>${l.t ? `<span class="mu">${l.r}</span>` : ''}</div><button class="ib" data-w="1" aria-label="Semana siguiente">${I('chevron-right')}</button></div>
    <div class="ckdpk">${ckWeek(w)
      .map(
        x =>
          `<button class="${x === d ? 'on' : ''}${x === TD() ? ' td' : ''}" data-d="${x}" aria-pressed="${x === d}"><span>${ckDayN(x).slice(0, 3)}</span><b>${+x.slice(8)}</b></button>`
      )
      .join('')}</div><div class="seg ckmpk"${noMeal ? ' hidden' : ''}>${ckML()
      .map(([k, lb]) => `<button class="${k === m ? 'on' : ''}" data-m="${k}" aria-pressed="${k === m}">${lb}</button>`)
      .join(
        ''
      )}</div><div class="mu cksm"${noMeal ? ' hidden' : ''}>${ckSlot(d, m).length ? 'Ya hay: ' + esc(ckSlot(d, m).map(ckEntName).join(', ')) + ' (se añade junto).' : 'Este hueco está libre.'}</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Hecho</button></div>`;
    o.querySelectorAll('[data-w]').forEach(
      b =>
        (b.onclick = () => {
          const di = dd(d, w);
          w = addD(w, 7 * +b.dataset.w);
          d = addD(w, di);
          paint();
        })
    );
    o.querySelectorAll('[data-d]').forEach(
      b =>
        (b.onclick = () => {
          d = b.dataset.d;
          paint();
        })
    );
    o.querySelectorAll('[data-m]').forEach(
      b =>
        (b.onclick = () => {
          m = b.dataset.m;
          paint();
        })
    );
    o.querySelector('#ok').onclick = () => {
      o.remove();
      cb(d, m);
    };
  };
  paint();
}

/* ---------- Elegir plato para un hueco (o cambiar uno por otro) ---------- */
function ckPick(d, m, rep) {
  const sug = ckSuggest(d, m, rep && rep.e),
    use = ckUse();
  let tab = sug.length ? 'sug' : 'all',
    q = '';
  const o = modal('');
  o.querySelector('.dlg').classList.add('ckdlgp');
  const row = r => {
    const last = ckLastBefore(use[r.id], d),
      no = ckNo(r);
    return `<button class="ckpi" data-r="${r.id}">${ckPh(r, 'sm')}<span class="g"><b>${esc(r.n)}</b><span class="mu">${[
      ckTime(r) ? fmtMin(ckTime(r)) : '',
      last ? 'La última vez ' + (dd(d, last) < 31 ? 'hace ' + dd(d, last) + ' d' : fdc(last)) : '',
      no.length ? 'Lleva ' + no.join(', ').toLowerCase() : ''
    ]
      .filter(Boolean)
      .join(' · ')}</span></span>${r.fav ? `<span class="ckfav on sm" aria-hidden="true">${I('heart', 'sm')}</span>` : ''}</button>`;
  };
  const list = () => {
    const k = nt(q).trim();
    let L = tab === 'sug' ? sug : tab === 'fav' ? CK().rec.filter(r => r.fav) : [...CK().rec].sort((a, b) => a.n.localeCompare(b.n, 'es'));
    if (k) L = CK().rec.filter(r => nt([r.n, r.cat, ...(r.tags || []), ...(r.ing || []).map(x => x.n)].join(' ')).includes(k));
    return (
      (L.length ? L.slice(0, 60).map(row).join('') : empty(CK().rec.length ? 'No hay recetas que encajen.' : 'Aún no tienes recetas.')) +
      (q.trim()
        ? `<button class="ckpi nt" data-t="${esc(cap(q.trim()))}"><span class="ckph sm np" style="--c:var(--mu)">${I('message-square')}</span><span class="g"><b>Apuntar «${esc(cap(q.trim()))}»</b><span class="mu">Como nota, sin receta</span></span></button>`
        : '')
    );
  };
  o.querySelector('.dlg').innerHTML =
    `<h3>${rep ? 'Cambiar ' + esc(ckEntName(rep.e)) : mlName(m) + ' · ' + ckDayN(d).toLowerCase() + ' ' + +d.slice(8)}</h3>
  <label class="cksrch">${I('search', 'sm')}<input id="ckpq" placeholder="Buscar o escribir algo (ej. sobras)" autocomplete="off"></label>
  <div class="ckchs ckpt">${[
    ['sug', `${I('sparkles', 'sm')} Sugeridas`],
    ['fav', `${I('heart', 'sm')} Favoritas`],
    ['all', 'Todas']
  ]
    .map(([k, l]) => `<button class="ckch${tab === k ? ' on' : ''}" data-tb="${k}">${l}</button>`)
    .join('')}<button class="ckch" data-rnd>${I('shuffle', 'sm')} Sorpréndeme</button></div>
  <div class="ckchs ckpn">${['Sobras', 'Comer fuera', 'Libre'].map(t => `<button class="ckch sm" data-t="${t}">${t}</button>`).join('')}</div>
  <div class="ckpl" id="ckpl">${list()}</div>
  <div class="acts"><button class="btn ghost sm" id="ckpn">${I('plus', 'sm')} Nueva receta</button><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`;
  const pl = o.querySelector('#ckpl'),
    inp = o.querySelector('#ckpq'),
    bind = () => {
      pl.querySelectorAll('[data-r]').forEach(b => (b.onclick = () => put({ r: b.dataset.r })));
      o.querySelectorAll('[data-t]').forEach(b => (b.onclick = () => put({ t: b.dataset.t })));
    },
    put = x => {
      o.remove();
      const L = ckSlotW(d, m),
        e = { id: id(), ...x, ...(x.r ? { sv: (rep && rep.e.sv) || CK().pref.sv } : {}) };
      if (rep) {
        const j = L.findIndex(y => y.id === rep.e.id);
        if (j >= 0) L.splice(j, 1, e);
        else L.push(e);
      } else L.push(e);
      ch();
      toast(`${ckEntName(e)} · ${mlName(m).toLowerCase()} del ${ckDayN(d).toLowerCase()}`);
    };
  inp.oninput = () => {
    q = inp.value;
    pl.innerHTML = list();
    bind();
  };
  inp.onkeydown = e => {
    if (e.key === 'Enter' && q.trim()) {
      e.preventDefault();
      const f = pl.querySelector('[data-r],[data-t]');
      if (f) f.click();
    }
  };
  o.querySelectorAll('[data-tb]').forEach(
    b =>
      (b.onclick = () => {
        tab = b.dataset.tb;
        o.querySelectorAll('[data-tb]').forEach(x => x.classList.toggle('on', x === b));
        pl.innerHTML = list();
        bind();
      })
  );
  o.querySelector('[data-rnd]').onclick = () => {
    const L = sug.slice(0, Math.max(3, Math.ceil(sug.length / 3)));
    if (!L.length) return toast('Aún no hay recetas para sugerir');
    put({ r: L[Math.floor(Math.random() * L.length)].id });
  };
  o.querySelector('#ckpn').onclick = () => ckRecForm(null, { ml: [m] });
  bind();
  if (matchMedia('(pointer: fine)').matches) setTimeout(() => inp.focus(), 50);
}

/* ---------- Opciones de un plato del menú ---------- */
function ckEntMenu(k) {
  const f = ckFind(k);
  if (!f) return;
  const { d, m, e } = f,
    r = e.r && ckRec(e.r);
  let sv = e.sv || CK().pref.sv;
  const o = modal(
    `<div class="ckem">${r ? ckPh(r, 'sm') : `<span class="ckph sm np" style="--c:var(--mu)">${I('message-square')}</span>`}<div><h3>${esc(ckEntName(e))}</h3><div class="mu">${mlName(m)} · ${ckDayN(d).toLowerCase()} ${+d.slice(8)} ${MS[+d.slice(5, 7)]}</div></div></div>
    ${r ? `<div class="ckemr"><span>Raciones</span><div class="ckstep"><button id="ckm" aria-label="Una menos">${I('minus', 'sm')}</button><b id="cksv">${sv}</b><button id="ckp" aria-label="Una más">${I('plus', 'sm')}</button></div></div>` : ''}
    <div class="dmn">${r ? `<button class="btn ghost" id="ckv">${I('book-open', 'sm')} Ver la receta</button>` : ''}<button class="btn ghost" id="ckc">${I('shuffle', 'sm')} Cambiar por otra</button><button class="btn ghost" id="ckmv">${I('arrow-left-right', 'sm')} Mover a otro día</button><button class="btn ghost" id="ckcp">${I('copy', 'sm')} Copiar a otro día</button><button class="btn ghost danger" id="ckx">${I('trash-2', 'sm')} Quitar del menú</button></div>
    <div class="acts"><span class="sp"></span><button class="btn" data-close>Hecho</button></div>`
  );
  const q = s => o.querySelector(s),
    on = (s, fn) => q(s) && (q(s).onclick = fn);
  const setSv = n => {
    sv = Math.max(1, Math.min(50, n));
    e.sv = sv;
    q('#cksv').textContent = sv;
    save();
    renderKeep();
  };
  on('#ckm', () => setSv(sv - 1));
  on('#ckp', () => setSv(sv + 1));
  on('#ckv', () => ckDetail(r.id, sv));
  on('#ckc', () => ckPick(d, m, f));
  on('#ckmv', () => ckTarget(`Mover «${ckEntName(e)}»`, (d2, m2) => ckMoveTo(k, d2, m2, false), d, m));
  on('#ckcp', () => ckTarget(`Copiar «${ckEntName(e)}»`, (d2, m2) => ckMoveTo(k, d2, m2, true), d, m));
  on('#ckx', () => {
    o.remove();
    const L = ckSlotW(d, m),
      j = L.indexOf(e);
    L.splice(j, 1);
    ckTidy();
    ch();
    toast('Quitado del menú', () => {
      ckSlotW(d, m).splice(j, 0, e);
      ch();
    });
  });
}
/* Opciones de un día: copiarlo entero a otro día o vaciarlo. */
function ckDayMenu(d) {
  const n = ML.reduce((a, [m]) => a + ckSlot(d, m).length, 0);
  const o = modal(
    `<h3>${ckDayN(d)} ${+d.slice(8)} ${MS[+d.slice(5, 7)]}</h3><div class="dmn"><button class="btn ghost" id="ckdc" ${n ? '' : 'disabled'}>${I('copy', 'sm')} Copiar el día a otro</button><button class="btn ghost danger" id="ckdx" ${n ? '' : 'disabled'}>${I('eraser', 'sm')} Vaciar el día</button></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`
  );
  o.querySelector('#ckdc').onclick = () => {
    o.remove();
    ckTarget(
      'Copiar el día entero a…',
      d2 => {
        ML.forEach(([m]) => ckSlot(d, m).forEach(e => ckSlotW(d2, m).push({ ...e, id: id() })));
        ch();
        toast(`Copiado al ${ckDayN(d2).toLowerCase()} ${+d2.slice(8)}`);
      },
      addD(d, 1),
      null,
      true
    ); // la comida no importa: se copian todas
  };
  o.querySelector('#ckdx').onclick = () => {
    o.remove();
    const old = JSON.parse(JSON.stringify(CK().plan[d] || {}));
    delete CK().plan[d];
    ch();
    toast('Día vaciado', () => {
      CK().plan[d] = old;
      ch();
    });
  };
}

/* ---------- Rellenar huecos ---------- */
function ckFillForm() {
  if (!CK().rec.length) return toast('Primero añade alguna receta');
  const act = ckML(),
    def = act.filter(([k]) => k === 'com' || k === 'cen').map(x => x[0]),
    sel = new Set(def.length ? def : act.map(x => x[0]));
  const o = modal(
    `<h3>Rellenar los huecos de la semana</h3><div class="mu" style="margin:-8px 0 14px">Propone recetas tuyas sin repetir platos de la semana ni de los últimos días, con tus favoritas primero, aprovechando ingredientes que ya vas a comprar y sin las que lleven lo que evitas. Lo que ya tienes planificado no se toca.</div>
    <div class="fs"><div><div class="cklbl">Qué comidas</div><div class="ckchs" id="ckfm2">${act.map(([k, l]) => `<button type="button" class="ckch${sel.has(k) ? ' on' : ''}" data-m="${k}">${l}</button>`).join('')}</div></div>
    <label class="chk"><input type="checkbox" id="ckfq" checked> Entre semana, mejor recetas rápidas (30 min o menos)</label>
    <label class="chk"><input type="checkbox" id="ckff2"> Solo favoritas</label></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${I('sparkles', 'sm')} Rellenar</button></div>`
  );
  o.querySelectorAll('#ckfm2 button').forEach(
    b =>
      (b.onclick = () => {
        sel.has(b.dataset.m) ? sel.delete(b.dataset.m) : sel.add(b.dataset.m);
        b.classList.toggle('on', sel.has(b.dataset.m));
      })
  );
  o.querySelector('#ok').onclick = () => {
    if (!sel.size) return toast('Elige al menos una comida');
    const w = ckTab === 'sem' || ckTab === 'lis' ? ckWk : ckMon(TD()),
      before = JSON.parse(JSON.stringify(CK().plan));
    const n = ckFill(w, { ml: [...sel], quick: o.querySelector('#ckfq').checked, fav: o.querySelector('#ckff2').checked });
    o.remove();
    if (!n) return toast('No hay recetas que encajen en los huecos (mira para qué comidas son tus recetas)');
    ckWk = w;
    ckTab = 'sem';
    ch();
    toast(`${n} plato${n === 1 ? '' : 's'} propuesto${n === 1 ? '' : 's'}`, () => {
      CK().plan = before;
      ch();
    });
  };
}

/* ---------- Copiar la semana ---------- */
function ckDupForm() {
  const n = ckWeek().reduce((a, d) => a + ML.reduce((b, [m]) => b + ckSlot(d, m).length, 0), 0);
  if (!n) return toast('Esta semana está vacía');
  const nx = addD(ckWk, 7);
  const o = modal(
    `<h3>Copiar la semana</h3><div class="fs"><label>A la semana del<input id="ckdw" type="date" value="${nx}"></label><label class="chk"><input type="checkbox" id="ckdr"> Sustituir lo que ya haya en esa semana</label><div class="mu">Si no, solo se rellenan sus huecos libres.</div></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Copiar</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const v = o.querySelector('#ckdw').value;
    if (!v) return toast('Elige la semana');
    const w = ckMon(v);
    if (w === ckWk) return toast('Es la misma semana');
    const rep = o.querySelector('#ckdr').checked;
    o.remove();
    ckApply(
      ckWeek().map(d => CK().plan[d] || {}),
      w,
      rep
    );
    ckWk = w;
    ch();
    toast('Semana copiada');
  };
}
/* Poner 7 días (lunes primero) en la semana w: sustituyendo lo que hubiera o solo en los huecos. */
function ckApply(days, w, rep) {
  ckWeek(w).forEach((d, i) => {
    const src = days[i] || {};
    ML.forEach(([m]) => {
      const L = (src[m] || []).filter(e => e && (e.t || (e.r && ckRec(e.r))));
      if (rep) {
        if (CK().plan[d]) delete CK().plan[d][m];
      } else if (ckSlot(d, m).length) return;
      if (L.length) L.forEach(e => ckSlotW(d, m).push({ ...e, id: id() }));
    });
  });
  ckTidy();
}

/* ---------- Menús guardados ---------- */
const CK_TPLN = ['Habitual', 'Saludable', 'Económico', 'Rápido', 'De invierno', 'De verano'];
function ckSaveForm() {
  const days = ckWeek().map(d => {
    const o = {};
    ML.forEach(([m]) => {
      const L = ckSlot(d, m).map(e => (e.r ? { id: id(), r: e.r, sv: e.sv } : { id: id(), t: e.t }));
      if (L.length) o[m] = L;
    });
    return o;
  });
  if (!days.some(d => Object.keys(d).length)) return toast('La semana está vacía: planifica algo antes de guardarla');
  const T = CK().tpl;
  const o = modal(
    `<h3>Guardar como menú</h3><div class="mu" style="margin:-8px 0 12px">${ckWkLabel(ckWk).r}</div><div class="fs"><label>Nombre<input id="ckn" placeholder="Ej.: Menú habitual"></label><div class="ckchs">${CK_TPLN.filter(
      n => !T.some(t => t.n === 'Menú ' + n.toLowerCase())
    )
      .map(n => `<button type="button" class="ckch sm" data-n="Menú ${n.toLowerCase()}">${n}</button>`)
      .join(
        ''
      )}</div>${T.length ? `<label>O sustituir uno guardado<select id="ckrp"><option value="">— No, guardar uno nuevo —</option>${T.map(t => `<option value="${t.id}">${esc(t.n)}</option>`).join('')}</select></label>` : ''}</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  const nm = o.querySelector('#ckn'),
    rp = o.querySelector('#ckrp');
  o.querySelectorAll('[data-n]').forEach(b => (b.onclick = () => (nm.value = b.dataset.n)));
  if (rp) rp.onchange = () => rp.value && (nm.value = (T.find(t => t.id === rp.value) || {}).n || nm.value);
  setTimeout(() => nm.focus(), 50);
  o.querySelector('#ok').onclick = () => {
    const n = nm.value.trim(),
      ex = rp && rp.value && T.find(t => t.id === rp.value);
    if (!n) return toast('Ponle un nombre');
    o.remove();
    if (ex) Object.assign(ex, { n, d: days });
    else T.push({ id: id(), n: cap(n), d: days });
    ch();
    toast(ex ? 'Menú actualizado' : 'Menú guardado');
  };
}
function ckUseForm(i) {
  const t = CK().tpl.find(x => x.id === i);
  if (!t) return;
  const o = modal(
    `<h3>Usar «${esc(t.n)}»</h3><div class="fs"><label>En la semana del<input id="ckuw" type="date" value="${ckWk}"></label><label class="chk"><input type="checkbox" id="ckur"> Sustituir lo que ya haya en esa semana</label><div class="mu">Si no, solo se rellenan los huecos libres. Las recetas que hayas borrado se saltan.</div></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Usar</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const v = o.querySelector('#ckuw').value;
    if (!v) return toast('Elige la semana');
    const w = ckMon(v),
      before = JSON.parse(JSON.stringify(CK().plan));
    ckApply(t.d, w, o.querySelector('#ckur').checked);
    o.remove();
    ckWk = w;
    ckTab = 'sem';
    ch();
    toast('Menú puesto en la semana', () => {
      CK().plan = before;
      ch();
    });
  };
}
function ckTplMenu(i) {
  const t = CK().tpl.find(x => x.id === i);
  if (!t) return;
  const o = modal(
    `<h3>${esc(t.n)}</h3><div class="dmn"><button class="btn ghost" id="cku">${I('calendar-range', 'sm')} Usar en una semana</button><button class="btn ghost" id="ckup">${I('refresh-cw', 'sm')} Sustituir por la semana que estás viendo</button><button class="btn ghost" id="ckrn">${I('pencil', 'sm')} Cambiar el nombre</button><button class="btn ghost danger" id="ckdl">${I('trash-2', 'sm')} Eliminar</button></div><div class="mu">Para cambiar un menú: úsalo en una semana, cámbiala y luego «Sustituir por la semana que estás viendo».</div><div class="acts" style="margin-top:12px"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button></div>`
  );
  o.querySelector('#cku').onclick = () => ckUseForm(i);
  o.querySelector('#ckup').onclick = () =>
    CF(`¿Sustituir «${t.n}» por la semana ${ckWkLabel(ckWk).r}?`, () => {
      const days = ckWeek().map(d => {
        const x = {};
        ML.forEach(([m]) => {
          const L = ckSlot(d, m).map(e => (e.r ? { id: id(), r: e.r, sv: e.sv } : { id: id(), t: e.t }));
          if (L.length) x[m] = L;
        });
        return x;
      });
      if (!days.some(d => Object.keys(d).length)) return toast('Esa semana está vacía');
      t.d = days;
      ch();
      toast('Menú actualizado');
    });
  o.querySelector('#ckrn').onclick = () =>
    CF(
      'Nuevo nombre',
      v => {
        if (!(v = (v || '').trim())) return toast('Indica un nombre');
        t.n = cap(v);
        ch();
      },
      t.n
    );
  o.querySelector('#ckdl').onclick = () =>
    CF(`¿Eliminar el menú «${t.n}»? Las recetas no se borran.`, () => {
      CK().tpl = CK().tpl.filter(x => x.id !== i);
      ch();
      toast('Menú eliminado');
    });
}

/* ---------- Preferencias ---------- */
function ckPrefForm() {
  const p = CK().pref,
    ml = new Set(p.ml);
  const o = modal(
    `<h3>Preferencias del menú</h3><div class="fs"><label>Comensales <span class="mu">raciones al añadir un plato al menú</span><input id="cks1" type="number" min="1" max="20" inputmode="numeric" value="${p.sv}"></label>
    <div><div class="cklbl">Comidas que planificas</div><div class="ckchs" id="cks2">${ML.map(([k, l]) => `<button type="button" class="ckch${ml.has(k) ? ' on' : ''}" data-m="${k}" aria-pressed="${ml.has(k)}">${l}</button>`).join('')}</div></div>
    <label>Alimentos que no te gustan o evitas <span class="mu">separados por comas</span><input id="cks3" value="${esc(p.no.join(', '))}" placeholder="Ej.: cilantro, setas"></label><div class="mu">Las recetas que los lleven no se sugieren y se avisan.</div></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Guardar</button></div>`
  );
  o.querySelectorAll('#cks2 button').forEach(
    b =>
      (b.onclick = () => {
        ml.has(b.dataset.m) ? ml.delete(b.dataset.m) : ml.add(b.dataset.m);
        b.classList.toggle('on', ml.has(b.dataset.m));
        b.setAttribute('aria-pressed', ml.has(b.dataset.m));
      })
  );
  o.querySelector('#ok').onclick = () => {
    const sv = Math.round(+o.querySelector('#cks1').value || 0);
    if (!(sv >= 1 && sv <= 20)) return toast('Comensales: de 1 a 20');
    if (!ml.size) return toast('Elige al menos una comida');
    p.sv = sv;
    p.ml = ML.map(m => m[0]).filter(k => ml.has(k));
    p.no = [
      ...new Set(
        o
          .querySelector('#cks3')
          .value.split(',')
          .map(x => x.trim().toLowerCase())
          .filter(Boolean)
      )
    ];
    o.remove();
    ch();
    toast('Preferencias guardadas');
  };
}

/* ---------- Pegar una receta (de una web, un mensaje o una nota) ----------
   Se reconocen el título (primera línea), las raciones, los tiempos y las partes «Ingredientes» y «Preparación».
   Leer directamente una dirección web no es posible desde el navegador: las webs de recetas no lo permiten (CORS). */
function ckParse(txt) {
  const L = String(txt)
    .replace(/\r/g, '')
    .split('\n')
    .map(s => s.trim());
  const out = { n: '', ing: [], st: [] };
  let mode = '',
    i0 = L.findIndex(Boolean);
  if (i0 < 0) return out;
  out.n = cap(L[i0].replace(/^#+\s*/, '').slice(0, 90));
  const all = L.join('\n'),
    sv = all.match(
      /(?:para|raciones?|porciones?|personas?|comensales?)\s*:?\s*(\d{1,2})|(\d{1,2})\s*(?:raciones|personas|porciones|comensales)/i
    ),
    tp = all.match(/preparaci[oó]n\s*:?\s*(\d+)\s*(min|h)/i),
    tc = all.match(/cocci[oó]n\s*:?\s*(\d+)\s*(min|h)/i),
    tt = all.match(/(?:tiempo(?: total)?|total)\s*:?\s*(\d+)\s*(min|h)/i),
    mins = m => (m ? (/^h/i.test(m[2]) ? +m[1] * 60 : +m[1]) : 0),
    url = all.match(/https?:\/\/\S+/);
  if (sv) out.sv = +(sv[1] || sv[2]);
  if (tp) out.tp = mins(tp);
  if (tc) out.tc = mins(tc);
  if (!tp && !tc && tt) out.tc = mins(tt);
  if (url) out.src = url[0];
  for (let i = i0 + 1; i < L.length; i++) {
    const s = L[i];
    if (!s) continue;
    if (/^#*\s*ingredientes\b/i.test(s)) {
      mode = 'i';
      continue;
    }
    if (/^#*\s*(preparaci[oó]n|elaboraci[oó]n|instrucciones|pasos|modo de preparaci[oó]n|c[oó]mo se hace)\b/i.test(s)) {
      mode = 's';
      continue;
    }
    if (/^(raciones|porciones|tiempo|dificultad|para \d)/i.test(s) || /^https?:\/\//.test(s)) continue;
    if (mode === 'i') {
      const x = parseIng(s);
      if (x) out.ing.push(x);
    } else if (mode === 's') out.st.push(s.replace(/^\s*(paso\s*)?\d+\s*[.):-]?\s*|^[-•*·]\s*/i, '').trim());
    else if (!out.d && s.length > 20 && !/^\d/.test(s)) out.d = s.slice(0, 200);
  }
  out.st = out.st.filter(Boolean);
  // Sin títulos: líneas con cantidad al principio = ingredientes; frases largas = pasos.
  if (!out.ing.length && !out.st.length)
    L.slice(i0 + 1)
      .filter(Boolean)
      .forEach(s => (/^(\d|[½¼¾]|[-•*·]\s*\d)/.test(s) && s.length < 70 ? out.ing.push(parseIng(s)) : s.length > 25 && out.st.push(s)));
  return out;
}
function ckImport() {
  const o = modal(
    `<h3>Pegar una receta</h3><div class="mu" style="margin:-8px 0 12px">Copia la receta de una web, un mensaje o una nota y pégala aquí. Se separan solos el título, los ingredientes y los pasos, y luego lo revisas antes de guardar.</div><div class="fs"><textarea id="ckit" rows="10" placeholder="Lentejas con verduras&#10;Para 4 personas&#10;&#10;Ingredientes&#10;300 g de lentejas&#10;1 cebolla&#10;&#10;Preparación&#10;1. Pica la cebolla…"></textarea></div><div class="acts"><button class="btn ghost sm" id="ckpst">${I('clipboard-list', 'sm')} Pegar</button><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Revisar</button></div>`
  );
  const ta = o.querySelector('#ckit'),
    pb = o.querySelector('#ckpst');
  if (!(navigator.clipboard && navigator.clipboard.readText)) pb.remove();
  else
    pb.onclick = () =>
      navigator.clipboard.readText().then(
        t => (ta.value = t),
        () => toast('No se pudo leer el portapapeles: pégalo con el teclado')
      );
  setTimeout(() => ta.focus(), 50);
  o.querySelector('#ok').onclick = () => {
    const p = ckParse(ta.value);
    if (!p.n) return toast('Pega primero el texto de la receta');
    o.remove();
    ckRecForm(null, p);
    if (!p.ing.length || !p.st.length) toast('Revisa los ingredientes y los pasos: no se reconocieron del todo');
  };
}
