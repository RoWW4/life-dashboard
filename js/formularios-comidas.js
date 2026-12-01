'use strict';
/* Ventanas de la sección «Menú» (vistas/comidas.js): la receta, el modo cocina paso a paso y su temporizador. */

/* Minutos que aparecen en un paso («10 min», «1 hora») para poner un temporizador. */
const ckStepMin = s => {
  const m = String(s).match(/(\d+)\s*(?:-\s*\d+\s*)?(min|minutos?|h|horas?)\b/i);
  return m ? (/^h/i.test(m[2]) ? +m[1] * 60 : +m[1]) : 0;
};
/* Lo que falta, a la lista de Compra (con la cantidad en el nombre: «Patatas (3)»); lo que ya está pendiente allí no se repite. */
const ckInShop = n => S.shop.find(s => !s.done && nt(String(s.name).replace(/\s*\(.*\)\s*$/, '')) === nt(n));
function ckToShop(r, p, ids) {
  let n = 0;
  r.i
    .filter(x => ids.includes(x[0]))
    .forEach(x => {
      const name = ckIng(x[0])[1];
      if (ckInShop(name)) return;
      shopAdd(name, 1);
      if (ckAmt(x, p)) S.shop[S.shop.length - 1].name = `${name} (${ckAmt(x, p)})`;
      n++;
    });
  if (n) ch();
  toast(n ? `${n} añadido${n === 1 ? '' : 's'} a la Compra` : 'Ya estaba todo en la lista de Compra');
}

/* ---------- Ficha de la receta ---------- */
function ckDetail(id) {
  const r = ckRec(id);
  if (!r) return;
  let p = ckPers();
  const done = new Set();
  const o = modal('');
  const dlg = o.querySelector('.dlg');
  dlg.classList.add('ckdlg');
  dlg.setAttribute('aria-label', r.n);
  const paint = () => {
    const miss = r.i.filter(x => !ckSel.has(x[0])).map(x => x[0]);
    dlg.innerHTML = `<div class="ckhead" style="--c:${ckBg(r)}">${ckDish(r, 'xxl')}<button class="ib ckclose" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="ckdb"><div class="ckdh2"><h3>${esc(r.n)}</h3><button class="ckfav${ckFav(r.id) ? ' on' : ''}" id="ckdf" aria-pressed="${ckFav(r.id)}" aria-label="${ckFav(r.id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${I('heart')}</button></div>
    ${r.mine ? `${r.url ? `<a class="btn ckvid" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${I('external-link', 'sm')} Ver en ${esc(ckHost(r.url) || 'la web')}</a>` : ''}${r.t ? `<div class="mu cksm">${I('clock', 'sm')} ${r.t} min</div>` : ''}` : `<div class="ckstat"><div><b>${r.t} min</b><span>en total</span></div><div><b>${r.d === 'm' ? 'Media' : 'Fácil'}</b><span>dificultad</span></div><div class="ckpp"><span>personas</span><span class="ckstep"><button id="ckm" aria-label="Una persona menos" ${p <= 1 ? 'disabled' : ''}>${I('minus', 'sm')}</button><b>${p}</b><button id="ckp" aria-label="Una persona más" ${p >= 8 ? 'disabled' : ''}>${I('plus', 'sm')}</button></span></div></div>`}
    <div class="cksec"><h4>Ingredientes</h4><ul class="ckings">${r.i
      .map(
        x =>
          `<li class="${ckSel.has(x[0]) ? 'y' : 'n'}"><span class="ckie">${ckIng(x[0])[2]}</span><span class="ckin">${esc(ckIng(x[0])[1])}</span><span class="ckq">${esc(ckAmt(x, p))}</span>${ckSel.size ? `<span class="ckst2">${ckSel.has(x[0]) ? I('check', 'sm') : 'Falta'}</span>` : ''}</li>`
      )
      .join('')}</ul>${r.b ? `<div class="mu cksm">Además: ${esc(r.b)}.</div>` : ''}
    ${miss.length ? `<button class="btn ghost ckbuy" id="ckds">${I('shopping-cart', 'sm')} ${ckSel.size ? `Añadir lo que falta a la Compra (${miss.length})` : 'Añadir los ingredientes a la Compra'}</button>` : ''}</div>
    ${
      r.mine && !r.s.length
        ? ''
        : `<div class="cksec"><h4>${r.mine ? 'Notas y pasos' : 'Preparación'}</h4><ol class="cksteps">${r.s
            .map(
              (s, j) =>
                `<li class="${done.has(j) ? 'on' : ''}" data-s="${j}"><span class="ckn2">${j + 1}</span><span>${esc(s)}${ckStepMin(s) ? ` <button class="ckt" data-t="${ckStepMin(s)}">${I('timer', 'sm')} ${ckStepMin(s)} min</button>` : ''}</span></li>`
            )
            .join('')}</ol><div class="mu cksm">Toca un paso para tacharlo.</div></div>`
    }
    ${r.s.length > 1 ? `<button class="btn ckcookb" id="ckdc">${I('chef-hat', 'sm')} Cocinar paso a paso</button>` : ''}
    ${r.mine ? `<div class="acts ckfoot"><button class="btn ghost sm" id="cked">${I('pencil', 'sm')} Editar</button><span class="sp"></span><button class="btn ghost sm danger" id="ckdx">${I('trash-2', 'sm')} Eliminar</button></div>` : ''}</div>`;
    const q = s => dlg.querySelector(s),
      on = (s, f) => q(s) && (q(s).onclick = f);
    on('#ckm', () => {
      p = Math.max(1, p - 1);
      paint();
    });
    on('#ckp', () => {
      p = Math.min(8, p + 1);
      paint();
    });
    on('#ckdf', () => {
      const c = CK();
      c.fav = ckFav(r.id) ? c.fav.filter(x => x !== r.id) : [...c.fav, r.id];
      save();
      paint();
      toast(ckFav(r.id) ? 'Guardada en favoritas' : 'Quitada de favoritas');
    });
    on('#ckds', () => ckToShop(r, p, miss));
    on('#ckdc', () => ckCook(r, p));
    on('#cked', () => ckMineForm(CK().mias.find(x => x.id === r.id)));
    on('#ckdx', () =>
      CF(`¿Eliminar «${r.n}» de tus recetas?`, () => {
        const c = CK();
        c.mias = c.mias.filter(x => x.id !== r.id);
        c.fav = c.fav.filter(x => x !== r.id);
        ch();
        toast('Receta eliminada');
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
  };
  paint();
}

/* ---------- Modo cocina: un paso cada vez, letra grande y la pantalla sin apagarse ---------- */
let ckWake = null;
function ckCook(r, p) {
  let i = 0;
  const o = document.createElement('div');
  o.className = 'ov ckcook';
  o.tabIndex = -1;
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
    const s = r.s[i],
      mn = ckStepMin(s);
    o.innerHTML = `<div class="ckcw" role="dialog" aria-modal="true" aria-label="Cocinar ${esc(r.n)}"><div class="ckch2"><button class="ib" data-x aria-label="Salir">${I('x')}</button><b>${r.e} ${esc(r.n)}</b><span class="mu">Paso ${i + 1} de ${r.s.length}</span></div>
    <div class="ckbar"><i style="width:${((i + 1) / r.s.length) * 100}%"></i></div>
    <div class="ckcs"><span class="ckcn2">${i + 1}</span><p>${esc(s)}</p>${mn ? `<button class="btn ghost" data-t="${mn}">${I('timer', 'sm')} Temporizador de ${mn} min</button>` : ''}</div>
    <details class="ckci"><summary>Ingredientes para ${p} ${p === 1 ? 'persona' : 'personas'}</summary><ul class="ckings">${r.i.map(x => `<li><span class="ckie">${ckIng(x[0])[2]}</span><span class="ckin">${esc(ckIng(x[0])[1])}</span><span class="ckq">${esc(ckAmt(x, p))}</span></li>`).join('')}</ul></details>
    <div class="ckcf"><button class="btn ghost" data-p ${i ? '' : 'disabled'}>${I('chevron-left', 'sm')} Anterior</button><button class="btn" data-n>${i < r.s.length - 1 ? `Siguiente ${I('chevron-right', 'sm')}` : `${I('check', 'sm')} Terminar`}</button></div></div>`;
    o.querySelector('[data-x]').onclick = close;
    o.querySelector('[data-p]').onclick = () => {
      i = Math.max(0, i - 1);
      paint();
    };
    o.querySelector('[data-n]').onclick = () => {
      if (i < r.s.length - 1) {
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
  o.focus();
}
/* Temporizador: una píldora abajo con la cuenta atrás (tocarla la quita). Al acabar, vibra y avisa. */
function ckTimer(min, n) {
  const fin = Date.now() + min * 6e4,
    b = document.createElement('button');
  b.className = 'cktimer';
  b.setAttribute('aria-label', 'Temporizador: toca para quitarlo');
  document.body.appendChild(b);
  const tick = () => {
    const s = Math.max(0, Math.round((fin - Date.now()) / 1000));
    b.innerHTML = `${I('timer', 'sm')} ${Math.floor(s / 60)}:${p2(s % 60)}`;
    if (!s) {
      clearInterval(iv);
      b.classList.add('end');
      b.innerHTML = `${I('timer', 'sm')} ¡Tiempo! ${esc(n)}`;
      try {
        navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]);
      } catch (e) {}
      toast(`⏱ Ha terminado el temporizador de ${min} min`);
    }
  };
  const iv = setInterval(tick, 1000);
  b.onclick = () => {
    clearInterval(iv);
    b.remove();
  };
  tick();
  toast(`Temporizador de ${min} min en marcha`);
}

/* ---------- Tus recetas: guardar una de TikTok, Instagram, YouTube o una web ----------
   Desde el panel no se pueden leer esos vídeos, así que se guarda el enlace con su nombre y sus ingredientes (los que salgan
   en el texto compartido se marcan solos). Así entra en las propuestas como las demás. pre: {url, n, nota} (de «Compartir»). */
const CK_EMO = ['🍝', '🍛', '🍲', '🥘', '🍜', '🍕', '🍔', '🌯', '🥙', '🥗', '🍳', '🥔', '🍗', '🐟', '🥩', '🥞', '🍰', '🍪'];
function ckMineForm(x, pre) {
  const n = !x;
  x = x || { n: '', e: '🍝', url: '', i: [], t: (pre && ckStepMin([pre.n, pre.nota].join(' '))) || '', k: [], nota: '', ...(pre || {}) };
  const sel = new Set(n && pre ? ckFindIng([pre.n, pre.nota].join(' ')) : x.i || []),
    tags = new Set(x.k || []);
  let emo = x.e || '🍝';
  const o = modal(
    `<h3>${n ? 'Añadir tu receta' : 'Editar tu receta'}</h3><div class="fs">
    <label>Enlace al vídeo o la web <span class="mu">TikTok, Instagram, YouTube…</span><input id="cm1" type="url" inputmode="url" value="${esc(x.url)}" placeholder="Pega aquí el enlace"></label>
    <label>Nombre<input id="cm2" value="${esc(x.n)}" placeholder="Ej.: Pasta cremosa de TikTok"></label>
    <div><div class="cklbl">Dibujo</div><div class="ckemo">${CK_EMO.map(e => `<button type="button" class="${e === emo ? 'on' : ''}" data-e="${e}">${e}</button>`).join('')}</div></div>
    <div><div class="cklbl">Ingredientes principales <span class="mu">${n && pre && sel.size ? '(he marcado los que salen en la descripción)' : ''}</span></div><div class="ckings2 sm">${CK_ING.map(([i, l, e]) => `<button type="button" class="${sel.has(i) ? 'on' : ''}" data-i="${i}" aria-pressed="${sel.has(i)}"><span class="cke2">${e}</span><span class="ckl2">${l}</span></button>`).join('')}</div></div>
    <div class="two"><label>Minutos <span class="mu">aprox.</span><input id="cm3" type="number" min="0" inputmode="numeric" value="${x.t || ''}" placeholder="—"></label><div><div class="cklbl">Es…</div><div class="ckchs">${[
      ['lig', 'Ligera'],
      ['cuc', 'De cuchara'],
      ['dul', 'Dulce']
    ]
      .map(([k, l]) => `<button type="button" class="ckch${tags.has(k) ? ' on' : ''}" data-k="${k}">${l}</button>`)
      .join('')}</div></div></div>
    <label>Notas o pasos <span class="mu">opcional, uno por línea</span><textarea id="cm4" rows="4" placeholder="Lo que quieras recordar: cantidades, trucos…">${esc(x.nota || '')}</textarea></label>
    </div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Guardar' : 'Guardar cambios'}</button></div>`
  );
  o.querySelector('.dlg').classList.add('ckdlgf');
  o.querySelectorAll('.ckemo button').forEach(
    b =>
      (b.onclick = () => {
        emo = b.dataset.e;
        o.querySelectorAll('.ckemo button').forEach(y => y.classList.toggle('on', y === b));
      })
  );
  o.querySelectorAll('.ckings2 button').forEach(
    b =>
      (b.onclick = () => {
        const i = b.dataset.i;
        sel.has(i) ? sel.delete(i) : sel.add(i);
        b.classList.toggle('on', sel.has(i));
        b.setAttribute('aria-pressed', sel.has(i));
      })
  );
  o.querySelectorAll('.ckchs .ckch').forEach(
    b =>
      (b.onclick = () => {
        const k = b.dataset.k;
        tags.has(k) ? tags.delete(k) : tags.add(k);
        b.classList.toggle('on', tags.has(k));
      })
  );
  // Al pegar un enlace sin nombre, se propone uno.
  const u = o.querySelector('#cm1'),
    nm = o.querySelector('#cm2');
  u.onchange = () => {
    if (!nm.value.trim() && ckHost(u.value)) nm.value = 'Receta de ' + ckHost(u.value);
  };
  o.querySelector('#ok').onclick = () => {
    const g = k => o.querySelector(k).value.trim(),
      url = g('#cm1'),
      y = {
        n: cap(g('#cm2')),
        e: emo,
        url: /^https?:\/\//i.test(url) ? url : '',
        i: CK_ING.map(z => z[0]).filter(i => sel.has(i)),
        t: Math.max(0, Math.round(+g('#cm3') || 0)),
        k: ['lig', 'cuc', 'dul'].filter(k => tags.has(k)),
        nota: g('#cm4')
      };
    if (!y.n) return toast('Ponle un nombre');
    if (url && !y.url) return toast('El enlace debe empezar por https://');
    if (!y.i.length) return toast('Marca al menos un ingrediente, para poder proponértela');
    if (!y.t) delete y.t;
    if (!y.nota) delete y.nota;
    if (!y.url) delete y.url;
    o.remove();
    if (n) {
      const z = { id: 'm-' + id(), ...y };
      CK().mias.push(z);
      ch();
      toast('Receta guardada en «Tus recetas»');
      ckDetail(z.id);
    } else {
      ['t', 'nota', 'url'].forEach(k => delete x[k]);
      Object.assign(x, y);
      ch();
      toast('Receta guardada');
      ckDetail(x.id);
    }
  };
  if (n && !(pre && pre.url)) setTimeout(() => u.focus(), 50);
}
