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
      S.shop[S.shop.length - 1].name = `${name} (${ckAmt(x, p)})`;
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
    <div class="ckstat"><div><b>${r.t} min</b><span>en total</span></div><div><b>${r.d === 'm' ? 'Media' : 'Fácil'}</b><span>dificultad</span></div><div class="ckpp"><span>personas</span><span class="ckstep"><button id="ckm" aria-label="Una persona menos" ${p <= 1 ? 'disabled' : ''}>${I('minus', 'sm')}</button><b>${p}</b><button id="ckp" aria-label="Una persona más" ${p >= 8 ? 'disabled' : ''}>${I('plus', 'sm')}</button></span></div></div>
    <div class="cksec"><h4>Ingredientes</h4><ul class="ckings">${r.i
      .map(
        x =>
          `<li class="${ckSel.has(x[0]) ? 'y' : 'n'}"><span class="ckie">${ckIng(x[0])[2]}</span><span class="ckin">${esc(ckIng(x[0])[1])}</span><span class="ckq">${esc(ckAmt(x, p))}</span>${ckSel.size ? `<span class="ckst2">${ckSel.has(x[0]) ? I('check', 'sm') : 'Falta'}</span>` : ''}</li>`
      )
      .join('')}</ul>${r.b ? `<div class="mu cksm">Además: ${esc(r.b)}.</div>` : ''}
    ${miss.length ? `<button class="btn ghost ckbuy" id="ckds">${I('shopping-cart', 'sm')} ${ckSel.size ? `Añadir lo que falta a la Compra (${miss.length})` : 'Añadir los ingredientes a la Compra'}</button>` : ''}</div>
    <div class="cksec"><h4>Preparación</h4><ol class="cksteps">${r.s
      .map(
        (s, j) =>
          `<li class="${done.has(j) ? 'on' : ''}" data-s="${j}"><span class="ckn2">${j + 1}</span><span>${esc(s)}${ckStepMin(s) ? ` <button class="ckt" data-t="${ckStepMin(s)}">${I('timer', 'sm')} ${ckStepMin(s)} min</button>` : ''}</span></li>`
      )
      .join('')}</ol><div class="mu cksm">Toca un paso para tacharlo.</div></div>
    <button class="btn ckcookb" id="ckdc">${I('chef-hat', 'sm')} Cocinar paso a paso</button></div>`;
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
