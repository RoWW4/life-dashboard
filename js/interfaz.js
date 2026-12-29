'use strict';
/* Piezas comunes de la interfaz: avisos, ventanas, dictado, iconos, filas, gráfico de gasto, festivos y calendario. */
/* ---------- interfaz: piezas comunes ---------- */
/* Aviso abajo. undo: si se pasa, sale un botón «Deshacer» durante 6 s que lo ejecuta. */
function toast(t, undo) {
  const e = $('#toast');
  e.textContent = t;
  e.classList.toggle('undo', !!undo);
  if (undo) {
    const b = document.createElement('button');
    b.textContent = 'Deshacer';
    b.onclick = () => {
      e.classList.remove('on', 'undo');
      undo();
    };
    e.append(' ', b);
  }
  e.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove('on', 'undo'), undo ? 6000 : 2800);
}
/* Móvil: el teclado no sale solo al abrir una ventana (tapa lo que hay que ver o elegir). Los focus() y select() que se piden
   sobre una casilla de texto de una ventana (.ov) que aún no se ha tocado van a la ventana; el teclado sale al tocar la casilla.
   Vale para todas las ventanas, también las nuevas. En el ordenador, el cursor sigue poniéndose solo. */
const TACTIL = matchMedia('(hover:none) and (pointer:coarse)');
const ovTocada = new WeakSet();
document.addEventListener('pointerdown', e => ovTocada.add(e.target.closest('.ov') || document), true);
function sinTeclado(e) {
  const o = TACTIL.matches && e.closest('.ov');
  return (
    !!o &&
    !ovTocada.has(o) &&
    e.matches(
      'textarea,input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=file],[type=color],[type=date],[type=time],[type=month],[type=datetime-local])'
    )
  );
}
{
  const foco = HTMLElement.prototype.focus,
    sel = HTMLInputElement.prototype.select;
  HTMLElement.prototype.focus = function (op) {
    if (!sinTeclado(this)) return foco.call(this, op);
    const d = this.closest('.dlg') || this.closest('.ov');
    d.tabIndex = -1;
    foco.call(d, { preventScroll: true });
  };
  // select() también abre el teclado: se deja para el primer toque, así lo que se escriba sustituye lo que había.
  HTMLInputElement.prototype.select = function () {
    if (!sinTeclado(this)) return sel.call(this);
    this.addEventListener('click', () => sel.call(this), { once: true });
  };
}
/* Con el teclado abierto (body.kb), la ventana ocupa solo el hueco que queda libre encima, con sus botones a la vista. */
if (window.visualViewport) {
  const vv = window.visualViewport,
    mide = () => {
      const b = document.body,
        tapa = window.innerHeight - vv.height,
        kb = TACTIL.matches && Math.abs(vv.scale - 1) < 0.05 && tapa > 120,
        antes = b.classList.contains('kb');
      b.classList.toggle('kb', kb);
      if (!kb) return;
      b.style.setProperty('--vvt', vv.offsetTop + 'px');
      b.style.setProperty('--vvh', vv.height + 'px');
      const a = document.activeElement;
      if (!antes && a && a.closest('.dlg') && a !== a.closest('.dlg')) a.scrollIntoView({ block: 'center' });
    };
  vv.addEventListener('resize', mide);
  vv.addEventListener('scroll', mide);
}
function modal(html) {
  document.querySelectorAll('.ov').forEach(o => o.remove());
  const o = document.createElement('div');
  o.className = 'ov';
  o.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(o);
  // En móvil un toque puede generar un segundo click justo después: lo ignoramos para no cerrar el modal recién abierto.
  const t0 = Date.now();
  let downOnBg = false;
  o.addEventListener('pointerdown', e => {
    downOnBg = e.target === o;
  });
  o.addEventListener('click', e => {
    if (Date.now() - t0 < 400) return;
    if ((e.target === o && downOnBg) || e.target.closest('[data-close]')) o.remove();
  });
  o.addEventListener('keydown', e => {
    if (e.key === 'Escape') o.remove();
    if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
      const b = o.querySelector('#ok');
      if (b) {
        e.preventDefault();
        b.click();
      }
    }
  });
  return o;
}
/* Botón «atrás» del móvil: con una ventana abierta (.ov, o el escáner .scan) la cierra en vez de salir de la app.
   Al abrirse una ventana se añade un paso al historial; al cerrarse por su botón, se quita. */
let ovHist = false,
  ovBack = false;
const OVSEL = '.ov,.scan';
function ovSync() {
  const has = !!document.querySelector(OVSEL);
  if (ovBack) return;
  if (has && !ovHist) {
    history.pushState({ ov: 1 }, '');
    ovHist = true;
  } else if (!has && ovHist) {
    ovHist = false;
    ovBack = true;
    history.back();
  }
}
new MutationObserver(ovSync).observe(document.body, { childList: true });
addEventListener('popstate', () => {
  if (ovBack) {
    ovBack = false;
    ovSync(); // por si se abrió otra ventana mientras tanto
    return;
  }
  if (!ovHist) {
    // Móvil, dentro de un panel de Ajustes: vuelve a la lista.
    if (view === 'ajus' && ajSub) {
      ajSub = '';
      render();
      window.scrollTo(0, 0);
    }
    return;
  }
  ovHist = false;
  const all = document.querySelectorAll(OVSEL),
    o = all[all.length - 1];
  if (!o) return;
  // Se cierra como con su propio botón (para que pare la cámara, el temporizador, etc.).
  const b = ['[data-x="end"]', '[data-close]', '[data-x]'].map(q => o.querySelector(q)).find(Boolean);
  if (b) b.click();
  if (o.isConnected) o.remove();
  setTimeout(ovSync); // si queda otra ventana debajo, vuelve a guardar el paso
});
/* Confirmación / entrada propia (la versión artifact no podía usar confirm() ni prompt()). */
function CF(msg, fn, inp, info) {
  const o = modal(
    `<p style="color:var(--tx)">${esc(msg)}</p>${inp !== undefined ? `<input id="cfi" class="in" style="width:100%;margin-bottom:16px" value="${esc(inp)}">` : ''}<div class="acts"><span class="sp"></span>${info ? '' : '<button class="btn ghost" data-close>Cancelar</button>'}<button class="btn" id="ok">${info ? 'Entendido' : 'Aceptar'}</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const v = inp !== undefined ? o.querySelector('#cfi').value : null;
    o.remove();
    fn(v);
  };
  const i = o.querySelector('#cfi');
  (i || o.querySelector('#ok')).focus();
  if (i) i.select();
}
/* Ventana de dictado: escucha con el reconocimiento de voz del navegador mostrando el texto en vivo,
   y siempre deja corregirlo o escribirlo (o usar el micrófono del teclado) antes de añadir. */
const SRE = {
  'no-speech': 'No he oído nada. Toca el micrófono y habla justo después.',
  'audio-capture': 'No puedo usar el micrófono: puede que otra app lo esté usando.',
  'not-allowed': 'El micrófono está bloqueado para el panel. Actívalo en los permisos del sitio, o usa el micrófono del teclado.',
  'service-not-allowed': 'El dictado del navegador no está disponible aquí. Usa el micrófono del teclado.',
  'network': 'El dictado necesita conexión a internet. Usa el micrófono del teclado.',
  'language-not-supported': 'El dictado en español no está disponible. Usa el micrófono del teclado.'
};
SRE['app-permiso'] =
  'La app no tiene permiso para usar el micrófono. Actívalo en el móvil: Ajustes → Aplicaciones → Panel → Permisos → Micrófono.';
SRE['app-vieja'] = 'Esta versión de la app no puede usar el micrófono: instala la versión nueva. Mientras, usa el micrófono del teclado.';
/* En la app de Android el dictado del navegador no funciona: se usa el del móvil (complemento SpeechRecognition de
   Capacitor) con la misma forma que el del navegador. Sin texto en vivo: con él, el complemento no avisa de los errores. */
const DICT_ERR = [
  [/no match|no speech|didn't understand/i, 'no-speech'],
  [/permission/i, 'app-permiso'],
  [/network|server/i, 'network'],
  [/audio|busy/i, 'audio-capture'],
  [/not available/i, 'service-not-allowed']
];
class DictadoApp {
  start() {
    this.onstart();
    this.oir()
      .catch(e => {
        const c = DICT_ERR.find(([x]) => x.test(e.message));
        this.onerror({ error: c ? c[1] : this.fin ? 'aborted' : e.message });
      })
      .then(() => this.onend());
  }
  async oir() {
    if (!Capacitor.isPluginAvailable('SpeechRecognition')) return this.onerror({ error: 'app-vieja' });
    const P = Capacitor.Plugins.SpeechRecognition;
    let p = await P.checkPermissions();
    if (p.speechRecognition !== 'granted') p = await P.requestPermissions();
    if (p.speechRecognition !== 'granted') return this.onerror({ error: 'app-permiso' });
    if (this.fin) return; // se soltó el botón (p. ej. para aceptar el permiso)
    this.P = P;
    const { matches } = await P.start({ language: this.lang, maxResults: 1, partialResults: false, popup: false });
    if (matches && matches[0]) this.onresult({ results: [[{ transcript: matches[0] }]] });
  }
  stop() {
    this.fin = true;
    if (this.P) this.P.stop();
  }
}
function listen(cb, hint, pv) {
  const o = modal(
    `<h3>Dictar</h3><p>${hint}</p><div class="vz"><button class="vbtn" id="vb" aria-label="Mantén pulsado para hablar">${I('mic')}</button><div id="vs">Mantén pulsado el micrófono mientras hablas y suéltalo al acabar.</div></div><input id="vt" class="in" style="width:100%;margin-bottom:10px" placeholder="Aquí aparece lo que digas (puedes corregirlo)"><div class="vprev" id="vp" aria-live="polite"></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">Añadir</button></div>`
  );
  const vt = o.querySelector('#vt'),
    vs = o.querySelector('#vs'),
    vb = o.querySelector('#vb'),
    R = rutNativo() ? DictadoApp : window.SpeechRecognition || window.webkitSpeechRecognition;
  let r = null,
    on = false,
    want = false;
  const upd = () => {
    if (pv) o.querySelector('#vp').innerHTML = pv(vt.value);
  };
  vt.addEventListener('input', upd);
  // Solo escucha mientras se mantiene pulsado el botón. El móvil corta el dictado tras una pausa corta:
  // mientras siga pulsado, se vuelve a escuchar solo (como mucho 2 minutos).
  const MAXT = 120000;
  let t0 = 0;
  const stop = () => {
    want = false;
    if (r)
      try {
        r.stop();
      } catch (x) {}
  };
  const done = () => {
    on = false;
    vb.classList.remove('on');
    vs.className = '';
    vs.textContent = vt.value.trim()
      ? 'Revisa el texto y pulsa «Añadir» (o mantén pulsado el micrófono para seguir).'
      : 'No he oído nada. Mantén pulsado el micrófono mientras hablas.';
    if (vt.value.trim()) o.querySelector('#ok').focus();
  };
  const run = () => {
    r = new R();
    r.lang = 'es-ES';
    r.interimResults = true;
    r.continuous = false;
    r.maxAlternatives = 1;
    const base = vt.value.trim();
    r.onstart = () => {
      on = true;
      vb.classList.add('on');
      vs.className = '';
      vs.textContent = 'Escuchando… suelta el botón al acabar';
    };
    r.onresult = e => {
      vt.value = cap(
        fixText(
          (base ? base + ' ' : '') +
            [...e.results]
              .map(x => x[0].transcript)
              .join('')
              .trim()
        )
      );
      upd();
    };
    r.onerror = e => {
      if (e.error === 'no-speech' || e.error === 'aborted') return; // silencio: lo decide onend
      want = false;
      if (/network|service-not-allowed|language/.test(e.error)) vt.focus();
      // En el ordenador, el dictado de Windows (Win + H) escribe en la casilla aunque el del navegador no funcione.
      if (/network|service-not-allowed/.test(e.error) && /Windows/.test(navigator.userAgent) && !matchMedia('(hover:none)').matches) {
        vs.textContent =
          'El dictado del navegador no responde aquí. Pulsa Windows + H para dictar con Windows en la casilla y luego «Añadir».';
        vs.className = 'er';
        return;
      }
      vs.textContent = SRE[e.error] || 'No se pudo dictar (' + e.error + '). Mantén pulsado el micrófono para reintentar o escribe.';
      vs.className = 'er';
    };
    r.onend = () => {
      const t = Date.now();
      if (want && o.isConnected && t - t0 < MAXT) {
        try {
          run();
          return;
        } catch (x) {}
      }
      const er = vs.className === 'er';
      want = false;
      if (!er) done();
      else {
        on = false;
        vb.classList.remove('on');
      }
    };
    try {
      on = true; // desde ya: si se suelta y se vuelve a pulsar enseguida, no se arranca dos veces
      r.start();
    } catch (x) {
      want = false;
      on = false;
      vb.classList.remove('on');
      vs.textContent = 'No se pudo activar el micrófono. Escribe o usa el del teclado.';
    }
  };
  const start = () => {
    if (!R) {
      vb.hidden = true;
      vs.textContent = 'Este navegador no permite dictar aquí: toca la casilla y usa el micrófono del teclado.';
      vt.focus();
      return;
    }
    if (want) return;
    want = true;
    t0 = Date.now();
    vs.className = '';
    if (!on) run();
  };
  // Pulsar y mantener: escucha; soltar: para. Con el teclado (Enter o espacio) funciona como interruptor.
  vb.addEventListener('pointerdown', e => {
    e.preventDefault();
    try {
      vb.setPointerCapture(e.pointerId);
    } catch (x) {}
    start();
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => vb.addEventListener(ev, () => want && stop()));
  vb.addEventListener('contextmenu', e => e.preventDefault());
  vb.onclick = e => {
    if (e.detail) return; // ya lo llevan pointerdown/pointerup
    want ? stop() : start();
  };
  o.querySelector('#ok').onclick = () => {
    const t = vt.value.trim();
    if (!t) return toast('Di o escribe algo');
    stop();
    o.remove();
    cb(t);
  };
  // Si se cierra la ventana, se deja de escuchar
  new MutationObserver((_, mo) => {
    if (!o.isConnected) {
      stop();
      mo.disconnect();
    }
  }).observe(document.body, { childList: true });
  if (!R) start(); // sin dictado del navegador: avisa y deja escribir
}
const I = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ICONS.package}</svg>`;
const tile = (n, c) => `<span class="ic" style="--c:${c || 'var(--mu)'}">${I(n)}</span>`;
const ico = t => (KW.find(([r]) => r.test(t.title)) || [0, AI[t.area] || 'pin'])[1];
const empty = t => `<div class="empty">${t}</div>`;
const prChip = p => (p === 'Alta' ? '<span class="chip wa">Alta</span>' : '');
/* Gasto que cuenta en totales y comparaciones: fuera traspasos, gastos extraordinarios (x.ex, p. ej. cancelar un préstamo)
   y encargos (x.enc: compras para otra persona que devuelve el dinero en mano). */
const cntG = x => x.t === 'g' && x.cat !== NOCNT && !x.ex && !x.enc;
/* Devolución: ingreso con categoría de gasto (p. ej. Bizum de lo que te deben de una cena): resta del gasto de esa categoría.
   Con x.nodev («Es una devolución» desmarcada) cuenta como ingreso normal. */
const isDev = x => x.t === 'i' && (!!x.dv || !!devP(x) || (!ICAT3.includes(x.cat) && !x.nodev));
/* Devolución enlazada a su compra: el ingreso guarda en x.dev el id del gasto. Toma su categoría y su fecha (resta en el mes de la
   compra) sin cambiar lo guardado: si se quita el enlace o se borra la compra, vuelve a contar como antes.
   En la compra, x.mia (opcional) es tu parte: lo que falta por devolver sale como «Faltan»;
   x.mano (opcional) es lo que te han pagado en efectivo: no pasa por el banco, pero resta igual que un Bizum enlazado. */
const devP = x => (x.t === 'i' && x.dev && S.tx.find(y => y.id === x.dev && y.t === 'g')) || null;
const devsOf = x =>
  x.t === 'g' ? S.tx.filter(y => y.t === 'i' && y.dev === x.id).sort((a, b) => a.date.localeCompare(b.date) || (a.id < b.id ? -1 : 1)) : [];
const cents = n => Math.round(n * 100) / 100;
/* Cuentas de una compra con devoluciones: lo devuelto, lo tuyo (el encargo se cobra primero) y lo que falta por cobrar. */
const devSum = (x, L = devsOf(x), mia = x.mia, mano = x.mano) => {
  const dev = cents(L.reduce((a, y) => a + y.amt, +mano || 0)),
    enc = encOf(x);
  return {
    n: L.length + (mano > 0 ? 1 : 0),
    dev,
    mio: cents(x.amt - Math.max(dev, enc)),
    falta: mia == null ? 0 : Math.max(0, cents(x.amt - mia - dev))
  };
};
/* Lo que es encargo en un gasto: todo, las partes marcadas o nada. */
const encOf = x => (isSplit(x) ? cents(x.parts.reduce((a, p) => a + (p.enc ? +p.amt : 0), 0)) : x.enc ? x.amt : 0);
/* Una devolución enlazada, tal como cuenta: con la fecha y la categoría de la compra. Lo que cubre un encargo (o la devolución de un
   traspaso) no cuenta; si la compra está dividida, lo demás se reparte entre tus partes según su importe. */
function devParts(x, p) {
  const v = (cat, amt) => ({ ...x, cat, amt, date: p.date, ex: !!p.ex, dv: p });
  if (p.cat === NOCNT || (p.enc && !isSplit(p))) return [v(NOCNT, x.amt)];
  if (!isSplit(p)) return [v(p.cat, x.amt)];
  let antes = 0;
  for (const y of devsOf(p)) {
    if (y === x) break;
    antes += y.amt;
  }
  const mias = p.parts.filter(q => !q.enc),
    tot = mias.reduce((a, q) => a + +q.amt, 0),
    e = mias.length && tot > 0 ? cents(Math.min(x.amt, Math.max(0, encOf(p) - antes))) : x.amt,
    out = e > 0 ? [v(NOCNT, e)] : [];
  let r = cents(x.amt - e);
  if (r > 0)
    mias.forEach((q, i) => {
      const a = i === mias.length - 1 ? r : Math.min(r, cents(((x.amt - e) * +q.amt) / tot));
      r = cents(r - a);
      if (a > 0) out.push(v(q.cat, a));
    });
  return out;
}
/* Nombre corto de un Bizum recibido: «BIZUM DE ANA P CONCEPTO Cine» → «Ana P · Cine». */
const devName = x => {
  const m = /^bizum de\s+(.+?)(?:\s+concepto:?\s*(.*)|\s+·\s+(.*))?$/i.exec(x.desc || ''),
    c = m && (m[2] || m[3] || '');
  return m ? tcase(m[1]) + (c && !/^sin concepto$/i.test(c) ? ' · ' + cap(c) : '') : x.desc || x.cat;
};
/* Importe con signo para el gasto: + gasto que cuenta, − devolución, 0 lo demás. */
const gAmt = x => (cntG(x) ? x.amt : isDev(x) && !(x.dv && (x.ex || x.cat === NOCNT)) ? -x.amt : 0);
/* Gasto dividido (x.parts = [{cat, amt, enc}]): una compra con cosas de varias categorías o con parte de encargo.
   Sigue siendo un solo movimiento, pero en las sumas cada parte cuenta en su categoría (txp lo parte; TXP = todos partidos).
   Si las partes no suman el total (p. ej. tras juntar cambios de dos dispositivos), cuenta entero como antes. */
const isSplit = x =>
  x.t === 'g' && Array.isArray(x.parts) && x.parts.length > 1 && Math.abs(x.parts.reduce((a, p) => a + (+p.amt || 0), 0) - x.amt) < 0.01;
/* Nombre del pago (factura/suscripción) al que se asignó una parte de un gasto dividido, o ''. */
const partFx = p => (p && p.fid && (S.fixed.find(f => f.id === p.fid) || {}).name) || '';
const txp = x => {
  if (isSplit(x)) return x.parts.map(p => ({ ...x, cat: p.cat, amt: +p.amt, enc: !!p.enc, of: x }));
  const p = devP(x);
  return p ? devParts(x, p) : [x];
};
/* Lo pagado en mano de una compra, como una devolución más (cubre después de los Bizum enlazados). */
const manoP = x => (x.t === 'g' && x.mano > 0 ? devParts({ id: x.id, t: 'i', amt: +x.mano, desc: 'Pagado en mano', dev: x.id }, x) : []);
const txpM = x => [...txp(x), ...manoP(x)];
const TXP = () => S.tx.flatMap(txpM);
/* Gasto del mes m; con d, solo hasta ese día del mes (para comparar con el mes anterior a la misma altura). */
const spent = (m, d = 31) =>
  Math.max(
    0,
    TXP()
      .filter(x => mon(x.date) === m && +x.date.slice(8) <= d)
      .reduce((a, x) => a + gAmt(x), 0)
  );
/* Mes al que cuenta un ingreso: la nómina que llega a partir del día 25 es la del mes siguiente. */
const incMon = x =>
  x.cat === 'Nómina' && +x.date.slice(8) >= 25 ? MN(new Date(+x.date.slice(0, 4), +x.date.slice(5, 7), 1)) : mon(x.date);
// x.pdev: devolución que aún espera categoría (bandeja «Sin clasificar»): tampoco cuenta como ingreso.
/* Gasto de pagos fijos (enlazados a Facturas) y gasto del día a día (todo lo demás que cuenta) de un mes. */
const isFixTx = x => !!(x.fid || x.billId);
const spentFix = m =>
  Math.max(
    0,
    TXP()
      .filter(x => mon(x.date) === m && isFixTx(x))
      .reduce((a, x) => a + gAmt(x), 0)
  );
const spentVar = (m, d = 31) =>
  Math.max(
    0,
    TXP()
      .filter(x => mon(x.date) === m && +x.date.slice(8) <= d && !isFixTx(x))
      .reduce((a, x) => a + gAmt(x), 0)
  );
/* Fijos del mes: el mes en curso, lo previsto en Facturas (con el importe real de lo ya cobrado); otro mes, lo cobrado. */
const fixOf = m => (m === MN(new Date()) ? fxMonth().tot : spentFix(m));
const income = m => S.tx.filter(x => x.t === 'i' && x.cat !== NOCNT && !isDev(x) && !x.pdev && incMon(x) === m);
const byCat = m => {
  const o = {};
  TXP()
    .filter(x => gAmt(x) && mon(x.date) === m)
    .forEach(x => (o[x.cat] = (o[x.cat] || 0) + gAmt(x)));
  return Object.entries(o)
    .filter(e => e[1] > 0.005)
    .sort((a, b) => b[1] - a[1]);
};
const col = c => PAL[c] || '#94a3b8';
/* Siguiente fecha de una tarea repetitiva. day: día del mes original (las mensuales y anuales del 29, 30 o 31 vuelven a su día
   cuando el mes lo tiene, en vez de quedarse en el 28 tras pasar por febrero). */
/* Paso de una repetición: {n, m} = cada n días (m falso) o cada n meses (m verdadero). Entiende las de siempre
   (Diaria, Semanal, Mensual, Anual) y las «Cada N días/semanas/meses/años». */
const repPaso = r => {
  const x = /^Cada (\d+) (d|s|m|a)/i.exec(r || '');
  if (x) {
    const n = Math.max(1, +x[1]),
      u = x[2].toLowerCase();
    return u === 'd' ? { n, m: false } : u === 's' ? { n: n * 7, m: false } : { n: u === 'a' ? n * 12 : n, m: true };
  }
  return r === 'Anual' ? { n: 12, m: true } : r === 'Mensual' ? { n: 1, m: true } : { n: r === 'Semanal' ? 7 : 1, m: false };
};
const nextDue = (d, r, day) => {
  const p = repPaso(r);
  if (!p.m) return addD(d, p.n);
  const n = addM(d.slice(0, 8) + '01', p.n),
    last = new Date(+n.slice(0, 4), +n.slice(5, 7), 0).getDate();
  return n.slice(0, 8) + p2(Math.min(day || +d.slice(8), last));
};
/* Paneles de cada sección: ALLK[v] = todas sus claves (también las ocultas) y PT['v:k'] = su título, para la ventana
   «Mostrar u ocultar paneles». Los que se ocultan (S.hidP[v]) no se pintan. ord.last = la última sección ordenada. */
const ALLK = {},
  PT = {};
const ord = (v, keys) => {
  const o = S.order[v] || [],
    hid = (S.hidP && S.hidP[v]) || [];
  ALLK[v] = [...keys];
  if (v !== 'nav') ord.last = v; // el orden del menú no es una sección con paneles
  return [...keys]
    .filter(k => !hid.includes(k))
    .sort((a, b) => {
      const x = o.indexOf(a),
        y = o.indexOf(b);
      return (x < 0 ? 1e3 + keys.indexOf(a) : x) - (y < 0 ? 1e3 + keys.indexOf(b) : y);
    });
};
const pend = () => ({
  t: S.tasks.filter(t => !t.done && t.due && dayDiff(t.due) <= 0).length,
  s: S.shop.filter(s => !s.done).length,
  b: fxDue(7).length
});
/* Qué significa el número de cada sección (se ve al pasar el ratón o lo lee el lector de pantalla). */
const badgeTxt = (k, n) =>
  ({
    t: n === 1 ? '1 tarea para hoy o atrasada' : n + ' tareas para hoy o atrasadas',
    s: n === 1 ? '1 cosa por comprar' : n + ' cosas por comprar',
    b: n === 1 ? '1 recibo vence esta semana o está sin pagar' : n + ' recibos vencen esta semana o están sin pagar'
  })[k];

/* Fondo (se elige en cada dispositivo): ninguno, estrellas (hecho con CSS), el planeta (img/fondo-planeta.webp, el de serie) o una imagen propia.
   La imagen propia no se sube a ningún sitio.
   Se ve en la portada de Mi día o, si se elige, detrás de toda la app. La imagen se guarda reducida en este navegador. */
const BG = (() => {
  try {
    return JSON.parse(localStorage.getItem('ldb-bg')) || { k: 'cielo', all: false };
  } catch (e) {
    return { k: 'cielo', all: false };
  }
})();
const bgSave = () => {
  try {
    localStorage.setItem('ldb-bg', JSON.stringify(BG));
  } catch (e) {
    logErr('almacenamiento', e, 'fondo');
  }
};
const bgImg = () => {
  try {
    return localStorage.getItem('ldb-bgimg') || '';
  } catch (e) {
    return '';
  }
};
/* Fondos hechos con código (sin fotos): se dibujan en la portada con heroBg(); el color de fondo va en --hbg. */
const BGGEN = ['aurora', 'luna', 'cielo', 'ballena'];
/* «Cielo»: el color cambia con el sol del día (amanecer, día, tarde, atardecer y noche con la luna de hoy).
   La salida y la puesta del sol se calculan para la ubicación del tiempo (wxLoc) o, si no hay, para Madrid. */
function sunTimes(d = new Date()) {
  const W = typeof wxLoc === 'function' ? wxLoc() : S.wx,
    lat = (W && +W.lat) || 40.42,
    lon = (W && +W.lon) || -3.7,
    N = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5),
    g = ((2 * Math.PI) / 365) * (N - 1),
    eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g)),
    dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g),
    rl = (lat * Math.PI) / 180,
    ha = (Math.acos(Math.cos((90.833 * Math.PI) / 180) / (Math.cos(rl) * Math.cos(dec)) - Math.tan(rl) * Math.tan(dec)) * 180) / Math.PI,
    tz = -d.getTimezoneOffset();
  // En minutos desde las 0:00 de hoy (hora local)
  return { rise: 720 - 4 * (lon + ha) - eq + tz, set: 720 - 4 * (lon - ha) - eq + tz };
}
const skyNow = () => {
  const d = new Date(),
    m = d.getHours() * 60 + d.getMinutes(),
    { rise, set } = sunTimes(d);
  return m >= rise - 30 && m < rise + 75
    ? 'amanecer'
    : m >= rise + 75 && m < set - 150
      ? 'dia'
      : m >= set - 150 && m < set - 30
        ? 'tarde'
        : m >= set - 30 && m < set + 45
          ? 'atardecer'
          : 'noche';
};
const SKY = {
  amanecer: 'linear-gradient(180deg,#2b2f6b 0%,#8a4f8f 45%,#f08a6c 80%,#ffc58f 100%)',
  dia: 'linear-gradient(180deg,#1f63c9 0%,#3d8be0 55%,#8cc4f2 100%)',
  tarde: 'linear-gradient(180deg,#2457a8 0%,#4f86cf 45%,#9db8d8 75%,#f4c690 100%)',
  atardecer: 'linear-gradient(180deg,#1d1f4f 0%,#6b2f6f 40%,#d9566b 75%,#ff9f5a 100%)',
  noche: 'linear-gradient(180deg,#050a1f 0%,#0c1840 60%,#1a2a5e 100%)'
};
/* Fase de la luna de hoy (0 = nueva, 0,5 = llena), a partir de una luna nueva conocida (6/1/2000). */
const moonPhase = () => ((((Date.now() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853) % 1) + 1) % 1;
function moonSVG(p) {
  // Parte iluminada: medio círculo del lado de la luz y la línea de sombra como una elipse (más ancha cuanto más lejos de cuarto).
  const r = 40,
    c = 50,
    rx = Math.abs(Math.cos(2 * Math.PI * p)) * r,
    wax = p < 0.5,
    gib = p > 0.25 && p < 0.75,
    d = wax
      ? `M${c} ${c - r} A${r} ${r} 0 0 1 ${c} ${c + r} A${rx.toFixed(1)} ${r} 0 0 ${gib ? 1 : 0} ${c} ${c - r}Z`
      : `M${c} ${c - r} A${r} ${r} 0 0 0 ${c} ${c + r} A${rx.toFixed(1)} ${r} 0 0 ${gib ? 0 : 1} ${c} ${c - r}Z`;
  return `<svg class="hmoon" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="mg" cx="40%" cy="38%"><stop offset="0" stop-color="#fffbea"/><stop offset="1" stop-color="#dcd6c4"/></radialGradient></defs><circle cx="${c}" cy="${c}" r="${r}" fill="rgba(200,215,255,.13)"/><path d="${d}" fill="url(#mg)"/><circle cx="38" cy="40" r="5" fill="rgba(120,110,90,.18)"/><circle cx="58" cy="60" r="7" fill="rgba(120,110,90,.14)"/><circle cx="60" cy="34" r="3.5" fill="rgba(120,110,90,.16)"/></svg>`;
}
const twinkles = n =>
  Array.from({ length: n }, (_, i) => {
    const x = (i * 37.7) % 100,
      y = (i * 23.3 + (i % 3) * 11) % 70;
    return `<i style="left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;--d:${((i * 0.73) % 4).toFixed(2)}s;--s:${1 + (i % 3) * 0.6}px"></i>`;
  }).join('');
/* Lo que se dibuja dentro de la portada de Mi día según el fondo elegido. */
function heroBg() {
  const k = BG.k;
  if (!BGGEN.includes(k)) return '';
  if (k === 'aurora') return `<div class="hbg hbg-aurora" aria-hidden="true"><span></span><span></span><span></span></div>`;
  if (k === 'luna')
    return `<div class="hbg hbg-luna" aria-hidden="true"><div class="tw">${twinkles(26)}</div>${moonSVG(moonPhase())}<b class="fugaz"></b></div>`;
  if (k === 'ballena')
    return `<div class="hbg hbg-ballena" aria-hidden="true"><div class="tw">${twinkles(18)}</div><svg class="whale" viewBox="0 0 130 56"><path d="M8 30C8 15 30 8 56 10c22 2 37 9 46 15l11-11c3-3 7-1 5 3l-6 12 9 9c2 3-1 6-4 4l-13-7c-10 7-29 13-52 12C25 46 8 41 8 30Z" fill="rgba(170,205,255,.34)"/><path d="M14 34c14 6 40 8 64 2" stroke="rgba(200,225,255,.25)" stroke-width="1.5" fill="none" stroke-linecap="round"/><circle cx="26" cy="25" r="2" fill="rgba(230,242,255,.7)"/></svg><div class="bub"><i></i><i></i><i></i></div></div>`;
  const t = skyNow();
  return `<div class="hbg hbg-cielo sky-${t}" aria-hidden="true">${t === 'noche' ? `<div class="tw">${twinkles(22)}</div>${moonSVG(moonPhase())}` : `<b class="sol"></b>`}<svg class="mnt" viewBox="0 0 400 120" preserveAspectRatio="none"><path d="M0 80 L60 50 L110 72 L170 30 L230 68 L290 42 L350 70 L400 52 V120 H0Z" fill="rgba(10,16,40,.28)"/><path d="M0 98 L50 78 L120 94 L190 66 L260 92 L330 74 L400 90 V120 H0Z" fill="rgba(8,12,32,.45)"/></svg></div>`;
}
function bgApply() {
  const b = document.body,
    r = document.documentElement,
    img = BG.k === 'img' ? bgImg() : BG.k === 'planet' ? 'img/fondo-planeta.webp' : '',
    gen = BGGEN.includes(BG.k),
    on = BG.k === 'stars' || !!img || gen;
  b.classList.toggle('bg-on', on);
  b.classList.toggle('bg-all', on && !!BG.all);
  b.classList.toggle('bg-stars', on && BG.k === 'stars');
  b.classList.toggle('bg-gen', gen);
  [...b.classList].filter(c => c.startsWith('bgk-')).forEach(c => b.classList.remove(c));
  if (gen) b.classList.add('bgk-' + BG.k);
  if (BG.k === 'cielo') r.style.setProperty('--hbg', SKY[skyNow()]);
  else r.style.removeProperty('--hbg');
  if (img) r.style.setProperty('--bgimg', `url("${img}")`);
  else r.style.removeProperty('--bgimg');
}
/* Imagen propia: se reduce a 1920 px de ancho como mucho y se guarda en JPEG (unos cientos de KB) para que quepa en el navegador. */
function bgFile(f) {
  const u = URL.createObjectURL(f),
    im = new Image();
  im.onload = () => {
    const s = Math.min(1, 1920 / im.width),
      c = document.createElement('canvas');
    c.width = Math.round(im.width * s);
    c.height = Math.round(im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(u);
    try {
      localStorage.setItem('ldb-bgimg', c.toDataURL('image/jpeg', 0.82));
      BG.k = 'img';
      bgSave();
      render();
      toast('Fondo cambiado');
    } catch (e) {
      toast('La imagen es demasiado grande para guardarla aquí: prueba con otra');
    }
  };
  im.onerror = () => {
    URL.revokeObjectURL(u);
    toast('No se pudo abrir la imagen');
  };
  im.src = u;
}
/* Ancho de cada panel en el ordenador (1/3, 1/2, 2/3 o completo): se elige con el botón del título y se recuerda en este dispositivo.
   Sin elegir, cada sección usa su ancho por defecto (ver «Rejilla de paneles» en styles.css). En el móvil todos ocupan el ancho completo. */
const SZ = (() => {
  try {
    return JSON.parse(localStorage.getItem('ldb-size')) || {};
  } catch (e) {
    return {};
  }
})();
const SZN = { 4: '1/3', 6: '1/2', 8: '2/3', 12: 'completo' };
/* En pantallas táctiles el asa no es «draggable»: Chrome para Android empezaba su propio arrastre al dejarla pulsada
   y cortaba el del panel (eventos.js, mantener pulsado 1 s), así que las tarjetas no se encogían ni se podían mover. */
const NATIVE_DRAG = !matchMedia('(pointer: coarse)').matches;
/* Panel movible: título a la izquierda; a la derecha, el botón del ancho y el asa para arrastrarlo. */
const panel = (v, k, title, inner, cls = '', st = '') => {
  const z = SZ[v + ':' + k];
  PT[v + ':' + k] = String(title)
    .replace(/<button[\s\S]*$/, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s*·\s*\d+\s*$/, '')
    .trim();
  return `<div class="card ${cls}${z ? ' sz' + z : ''}" data-v="${v}" data-k="${esc(k)}"${st ? ` style="${st}"` : ''}><h3><span class="t">${title}</span><span class="pa"><button class="ib szb" data-a="sz" data-i="${esc(v + ':' + k)}" title="Ancho del panel${z ? ': ' + SZN[z] : ''} (toca para cambiarlo)" aria-label="Cambiar el ancho del panel">${I('move-horizontal')}</button><span class="hd" draggable="${NATIVE_DRAG}" title="Mantén pulsado y arrastra para mover">${I('grip-vertical')}</span></span></h3>${inner}</div>`;
};
/* Mensaje de error plegado: se ve que hay un error (t) y el texto entero solo al tocarlo. extra: algo más tras el texto (p. ej. un enlace). */
const errFold = (t, msg, extra = '') =>
  `<details class="errd"><summary>${I('triangle-alert', 'sm')} ${t}<span class="errv">Ver</span></summary><div>${esc(String(msg))}${extra}</div></details>`;
/* Muestra las n primeras filas y un botón para desplegar el resto (estado por panel, no se guarda). */
const fold = (k, rows, n) => {
  const open = exp[k],
    sh = open ? rows : rows.slice(0, n),
    more = rows.length - n;
  return (
    sh.join('') +
    (more > 0
      ? `<button class="morebtn" data-a="xp" data-i="${esc(k)}">${open ? I('chevron-up') + 'Ver menos' : I('chevron-down') + 'Ver ' + more + ' más'}</button>`
      : '')
  );
};

/* Texto de una nota con los enlaces convertidos en enlaces que se abren (se ve el dominio). */
const linkify = s =>
  esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"]/g, u => {
    let h = u;
    try {
      h = new URL(u.replace(/&amp;/g, '&')).hostname.replace(/^www\./, '');
    } catch (e) {}
    return `<a class="dl" href="${u}" target="_blank" rel="noopener noreferrer">${esc(h)}${I('external-link', 'sm')}</a>`;
  });
/* Fila de una tarea, con su icono. Para borrarla se abre (botón «Eliminar» de la ventana), así no se borra sin querer. */
const areaChip = a => `<span class="chip tarea" style="--c:${AC[a] || 'var(--mu)'}">${I(AI[a] || 'pin', 'sm')} ${esc(a)}</span>`;
/* Iconos pegados a la última palabra del título, para que al partirse la línea no se queden solos abajo. */
const glue = (tt, ex) => {
  if (!ex) return esc(tt);
  const i = tt.trimEnd().lastIndexOf(' ');
  return `${esc(tt.slice(0, i + 1))}<span class="nw">${esc(tt.slice(i + 1).trimEnd())}${ex}</span>`;
};
/* Cumpleaños: nombre sin «Cumpleaños de», años que cumple (si se sabe el año de nacimiento) e ideas de regalo sin regalar
   (las notas de un cumpleaños son sus ideas de regalo; gy = año en que se regaló). */
const bdName = t => cap(t.title.replace(/^cumplea(ñ|n)os\s+(de\s+)?/i, '').trim()) || t.title;
const bdAge = t => (t.by && t.due ? +t.due.slice(0, 4) - t.by : 0);
const bdIdeas = t => (t.notes || []).filter(x => !x.gy);
/* Icono de tarta con los años que cumple en una esquina (si se sabe el año de nacimiento). */
const bdTile = t => {
  const a = bdAge(t);
  return `<span class="ic bdt" style="--c:${AC['Cumpleaños']}"${a ? ` title="Cumple ${a}"` : ''}>${I('cake')}${a ? `<b aria-label="Cumple ${a}">${a}</b>` : ''}</span>`;
};
/* Pasos de una tarea (t.st = [{id, tx, ok}]): barra y «3 de 5». */
const stepBar = t => {
  const L = Array.isArray(t.st) ? t.st : [],
    h = L.filter(x => x.ok).length;
  return L.length
    ? `<span class="tst" title="${h} de ${L.length} pasos hechos"><u><i style="width:${Math.round((h / L.length) * 100)}%"></i></u>${h} de ${L.length}</span>`
    : '';
};
/* sa: con franja y nombre del área (lista «Por fecha» de Tareas); la fecha solo sale si no la dice ya el tramo (hoy, mañana, sin fecha). */
const taskRow = (t, sa) => {
  const n = t.due ? dayDiff(t.due) : null,
    late = !t.done && n !== null && n < 0;
  // Prioridad, repetición, aviso y notas: en la lista «Por fecha», junto a la etiqueta del área (en la misma línea).
  const ex = `${prChip(t.pr)}${t.rep ? `<span class="mu" title="Se repite ${t.rep.toLowerCase()}">${I('repeat', 'sm')}</span>` : ''}${t.rem && !t.done ? `<span class="mu" title="Aviso por Telegram: ${fdc(t.rem.slice(0, 10))} a las ${t.rem.slice(11, 16)}">${I('bell', 'sm')}</span>` : ''}${t.notes && t.notes.length ? `<span class="mu nc" title="${t.notes.length} nota${t.notes.length > 1 ? 's' : ''}">${I('message-square', 'sm')}${t.notes.length}</span>` : ''}${stepBar(t)}`,
    wh =
      sa && t.done && t.doneAt
        ? 'Hecha ' + rel(t.doneAt)
        : [sa && (n === null || n === 0 || n === 1) ? '' : cap(rel(t.due)), t.tm].filter(Boolean).join(' · ');
  // En el ordenador, una tarea pendiente se puede arrastrar a un día del calendario de Mi día (eventos.js).
  return `<div class="row ${t.done ? 'is-done' : ''}${sa ? ' tstripe" style="--c:' + (AC[t.area] || 'var(--mu)') : ''}"${NATIVE_DRAG && !t.done ? ` draggable="true" data-tid="${t.id}"` : ''}><input type="checkbox" class="ck" data-a="tt" data-i="${t.id}" ${t.done ? 'checked' : ''} aria-label="Completar «${esc(t.title)}»">${tile(ico(t), AC[t.area])}<button class="link" data-a="et" data-i="${t.id}">${sa ? `<span class="tt">${esc(t.title)}</span><span class="meta"><span class="tarea">${esc(t.area)}</span>${ex}</span>` : `<span class="tt">${glue(t.title, ex)}</span>`}</button><span class="when ${late ? 'er' : n === 0 && !t.done ? 'ac' : ''}">${wh}</span>${tppBtn(t)}</div>`;
};
/* Botón para aplazar una tarea pendiente de hoy o atrasada (abre taskWhen: mañana, el lunes, en una semana u otro día). */
const tppBtn = t =>
  !t.done && t.due && dayDiff(t.due) <= 0
    ? `<button class="ib tpp" data-a="tpp" data-i="${t.id}" aria-label="Aplazar «${esc(t.title)}»" title="Aplazar">${I('redo-2', 'sm')}</button>`
    : '';
/* Ventana «¿Para cuándo?» de una tarea. */
function taskWhen(i) {
  const t = S.tasks.find(x => x.id === i);
  if (!t) return;
  const hoy = TD(),
    lun = addD(hoy, 8 - (new Date(hoy + 'T12:00').getDay() || 7)),
    dia = d => cap(new Intl.DateTimeFormat('es-ES', { weekday: 'short' }).format(new Date(d + 'T12:00'))) + ' ' + fdc(d),
    // El lunes no sale si ya es «Mañana» o «En una semana».
    ops = [
      ['Mañana', addD(hoy, 1)],
      ['El lunes', lun],
      ['En una semana', addD(hoy, 7)]
    ].filter(([n, d]) => n !== 'El lunes' || (d !== addD(hoy, 1) && d !== addD(hoy, 7)));
  const o = modal(
    `<h3>¿Para cuándo?</h3><p class="mu">${esc(t.title)}</p><div class="dmn twhen">${ops
      .map(([n, d]) => `<button class="btn ghost" data-d="${d}">${n}<small>${dia(d)}</small></button>`)
      .join(
        ''
      )}</div><div class="fs"><label>Otro día<span class="nadd"><input id="twd" class="in" type="date" min="${hoy}"><button class="btn" id="ok">Mover</button></span></label></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button></div>`
  );
  const pon = d => (o.remove(), taskMove(i, d));
  o.querySelectorAll('[data-d]').forEach(b => (b.onclick = () => pon(b.dataset.d)));
  o.querySelector('#ok').onclick = () => {
    const d = o.querySelector('#twd').value;
    if (!d) return toast('Elige un día');
    if (d < hoy) return toast('Ese día ya ha pasado');
    pon(d);
  };
}
const expChip = d =>
  d.exp
    ? `<span class="chip ${dayDiff(d.exp) < 0 ? 'er' : dayDiff(d.exp) <= 30 ? 'wa' : ''}">${dayDiff(d.exp) < 0 ? 'Caducó' : 'Vence'} ${fdc(d.exp)}</span>`
    : '';
/* Fila de Documentos: el nombre (abre el archivo) y debajo la fecha de vencimiento y la nota. Sin icono (ya está en la cabecera de la carpeta).
   La fecha solo va como etiqueta de color si vence en 30 días o menos (o ya caducó); si falta más, en gris. Editar, Renovado y Quitar, en el menú «⋯». */
const docRow = d => {
  const n = d.exp ? dayDiff(d.exp) : null,
    soon = n !== null && n <= 30,
    sub = [d.exp && !soon ? 'Vence ' + fdc(d.exp) : '', d.notes ? cap(d.notes) : ''].filter(Boolean).join(' · ');
  return `<div class="row docr"><span class="g">${d.url ? `<a class="dl" href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">${esc(d.name)}${I('external-link', 'sm')}</a>` : `<span class="dl">${esc(d.name)}</span> <button class="btn sm ghost" data-a="ed" data-i="${d.id}">${I('link', 'sm')} Añadir enlace</button>`}${sub ? `<span class="dsub">${esc(sub)}</span>` : ''}</span>${soon ? expChip(d) : ''}<button class="ib" data-a="dmn" data-i="${d.id}" aria-label="Más opciones de «${esc(d.name)}»" title="Editar, renovar o quitar">${I('ellipsis')}</button></div>`;
};
/* Menú «⋯» de un documento. */
function docMenu(i) {
  const d = S.docs.find(x => x.id === i);
  if (!d) return;
  const o = modal(
    `<h3>${esc(d.name)}</h3><div class="dmn"><button class="btn ghost" data-x="ed">${I('pencil', 'sm')} Editar</button>${d.exp ? `<button class="btn ghost" data-x="dren">${I('calendar-check', 'sm')} Renovado: poner la nueva fecha</button>` : ''}<button class="btn ghost danger" data-x="dd">${I('trash-2', 'sm')} Quitar de la lista</button></div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button></div>`
  );
  o.querySelectorAll('[data-x]').forEach(b => (b.onclick = () => (o.remove(), A[b.dataset.x](i))));
}
function donut(cats, budget, sp, rem) {
  const R = 54,
    C = 2 * Math.PI * R,
    den = Math.max(budget, sp, 1);
  let off = 0;
  const segs = cats
    .map(([c, v]) => {
      const len = (v / den) * C,
        g = len > 4 ? 1.5 : 0;
      const s = `<circle r="${R}" cx="64" cy="64" fill="none" stroke="${col(c)}" stroke-width="11" stroke-dasharray="${Math.max(len - g, 0.5)} ${C}" stroke-dashoffset="${-off}"><title>${c}: ${eur(v)}</title></circle>`;
      off += len;
      return s;
    })
    .join('');
  return `<div class="donut"><svg viewBox="0 0 128 128" role="img" aria-label="Gasto del mes por categoría"><g transform="rotate(-90 64 64)"><circle r="${R}" cx="64" cy="64" fill="none" stroke="color-mix(in srgb,var(--ok) 30%,transparent)" stroke-width="11"/>${segs}</g></svg><div class="c"><b class="${rem < 0 ? 'er' : ''}" style="--fs:${Math.min(
    16,
    66 /
      (eur(Math.abs(rem))
        .replace(/<[^>]*>/g, '')
        .replace(/&[a-z]+;/g, ' ').length *
        0.56)
  ).toFixed(1)}cqw">${eur(Math.abs(rem))}</b><span>${rem >= 0 ? 'Disponible' : 'Por encima'}</span></div></div>`;
}
/* Límite al mes de una categoría (S.catLim = {categoría: €}); opcional: 0 si no se le ha puesto. */
const catLim = c => +(S.catLim || {})[c] || 0;
/* Gasto del mes (Finanzas): anillo con lo disponible (verde: tope − gastado; las facturas por pagar se ven debajo), total gastado con una sola línea de contexto
   y todas las categorías en barras (icono, % del gasto y total): a la derecha en el ordenador, debajo en el móvil. El mes se cambia arriba, en la cabecera. */
function gastoBody(m) {
  const now = new Date(),
    cur = m === MN(now),
    sp = spent(m),
    cats = byCat(m),
    B = S.budget || 0,
    fl = cur ? fxLeft() : 0,
    rem = B - sp,
    pc = B ? (sp / B) * 100 : 0,
    // Frente al mes anterior (en el mes en curso, hasta el mismo día).
    pm = mAdd(m, -1),
    dif = sp - spent(pm, cur ? now.getDate() : 31);
  const info = `${B ? `<b class="${pc >= 100 ? 'er' : pc >= 80 ? 'wa' : 'ok'}">${Math.round(pc)} %</b> de tu tope de ` : ''}<button class="link txl gxtp" data-a="eb2" title="Cambiar el tope mensual">${B ? eur(B) : 'Poner un tope al mes'} ${I('pencil', 'sm')}</button></div><div class="mu gxdf"><span class="${dif > 0 ? 'wa' : 'ok'}">${I(dif > 0 ? 'trending-up' : 'trending-down', 'sm')} ${eur(Math.abs(dif))} ${dif > 0 ? 'más' : 'menos'}</span> que en ${MS[+pm.slice(5)]}${cur ? ' a día ' + now.getDate() : ''}`;
  const gx = `<div class="gx">${B ? donut(cats, B, sp, rem) : ''}<div class="gxi"><div class="mu">Gastado ${cur ? 'este mes' : 'en ' + MS[+m.slice(5)]}</div><div class="big">${eur(sp)}</div><div class="mu">${info}</div>${fl ? `<div class="mu gxfl">Facturas por pagar: <b class="er">${eur(fl)}</b>${B ? ` · <span class="nw">Te quedarán <b class="${rem - fl < 0 ? 'er' : 'ok'}">${eur(rem - fl)}</b></span>` : ''}</div>` : ''}</div></div>`;
  const txm = TXP().filter(x => mon(x.date) === m),
    mx = Math.max(1, ...cats.map(c => c[1])),
    // % sobre la suma de las categorías que se ven (una devolución grande puede dejar el total en 0 y daría «Infinity%»)
    cs = cats.reduce((a, c) => a + c[1], 0);
  const bars = cats
    .map(([c, v]) => {
      const n = txm.filter(x => x.t === 'g' && x.cat === c).length,
        lim = catLim(c),
        r = Math.round((lim - v) * 100) / 100,
        // Con límite: lo que queda y la barra frente al límite (verde, naranja desde el 80 %, roja si se pasa). Sin él, como siempre.
        txt = !lim
          ? `${n} mov. · ${Math.round((v / cs) * 100)}% del gasto`
          : r < 0
            ? `<b class="er">${cur ? 'Te has pasado' : 'Te pasaste'} ${eur(-r)}</b>`
            : `${cur ? 'Quedan' : 'Sobraron'} ${eur(r)} de ${eur(lim)}`,
        w = lim ? Math.min(100, (v / lim) * 100) : (v / mx) * 100,
        bc = !lim ? col(c) : r < 0 ? 'var(--er)' : w >= 80 ? 'var(--wa)' : 'var(--ok)';
      return `<button class="catrow" data-a="cd" data-i="${esc(c)}">${tile(CI[c] || 'package', col(c))}<span>${c}<span class="mu" style="display:block;font-size:12px;line-height:1.2">${txt}</span></span><b class="amt">${eur(v)}</b>${I('chevron-right', 'cr')}<div class="bar"><div style="width:${w}%;background:${bc}"></div></div></button>`;
    })
    .join('');
  return `<div class="gxf">${gx}<div class="gxc">${bars || '<div class="mu">Aún sin gastos este mes.</div>'}${bars && !cats.some(([c]) => catLim(c)) ? `<div class="mu gxl">Toca una categoría si quieres ponerle un límite al mes.</div>` : ''}</div></div>`;
}
/* Festivos: nacionales y autonómicos de date.nager.at (se guardan en este dispositivo por año) + locales a mano. */
const REGIONS = [
  ['', 'Solo nacionales'],
  ['ES-AN', 'Andalucía'],
  ['ES-AR', 'Aragón'],
  ['ES-AS', 'Asturias'],
  ['ES-IB', 'Baleares'],
  ['ES-CN', 'Canarias'],
  ['ES-CB', 'Cantabria'],
  ['ES-CL', 'Castilla y León'],
  ['ES-CM', 'Castilla-La Mancha'],
  ['ES-CT', 'Cataluña'],
  ['ES-VC', 'C. Valenciana'],
  ['ES-EX', 'Extremadura'],
  ['ES-GA', 'Galicia'],
  ['ES-MD', 'Madrid'],
  ['ES-MC', 'Murcia'],
  ['ES-NC', 'Navarra'],
  ['ES-PV', 'País Vasco'],
  ['ES-RI', 'La Rioja'],
  ['ES-CE', 'Ceuta'],
  ['ES-ML', 'Melilla']
];
const HOL = {};
function holLoad(y) {
  if (HOL[y]) return;
  HOL[y] = [];
  try {
    const c = JSON.parse(localStorage.getItem('ldb-hol-' + y));
    if (Array.isArray(c) && c.length) {
      HOL[y] = c;
      return;
    }
  } catch (e) {}
  fetch('https://date.nager.at/api/v3/PublicHolidays/' + y + '/ES')
    .then(r => (r.ok ? r.json() : []))
    .then(a => {
      HOL[y] = a.filter(h => (h.types || []).includes('Public')).map(h => ({ d: h.date, n: h.localName, c: h.counties || null }));
      try {
        localStorage.setItem('ldb-hol-' + y, JSON.stringify(HOL[y]));
      } catch (e) {
        logErr('almacenamiento', e, 'festivos');
      }
      if ($('#nav').innerHTML) render(); // no repintar encima de la pantalla de inicio de sesión
    })
    .catch(e => logErr('festivos', e));
}
/* Festivos que la comunidad pasa al lunes por caer en domingo (date.nager.at no los trae). Sale del decreto de cada año:
   añadir aquí los del año nuevo cuando se publiquen. */
const TRAS = {
  'ES-AN': { '2026-11-01': '2026-11-02', '2026-12-06': '2026-12-07', '2027-02-28': '2027-03-01', '2027-08-15': '2027-08-16' } // BOJA 93/2025 y 84/2026
};
const holidays = y => {
  holLoad(y);
  const tr = TRAS[S.region] || {};
  return [
    ...HOL[y]
      .filter(h => !h.c || (S.region && h.c.includes(S.region)))
      .map(h => (tr[h.d] ? { d: tr[h.d], n: h.n + ' (trasladado)' } : { d: h.d, n: h.n })),
    ...S.localHol.filter(h => h.d.startsWith(y + '-')).map(h => ({ d: h.d, n: h.n }))
  ];
};
const holOn = d => holidays(+d.slice(0, 4)).filter(h => h.d === d);
const perOn = d => S.periods.filter(p => p.from <= d && d <= p.to);
const perRow = p =>
  `<div class="row">${tile('sun', '#2fcf7a')}<span class="g">${esc(p.name)}<span class="meta"><span class="mu">${p.from === p.to ? 'Solo el ' + fd(p.from) : `Del ${fd(p.from)} al ${fd(p.to)} · ${dd(p.to, p.from) + 1} días`}</span></span></span><span class="when ${dayDiff(p.from) <= 0 && dayDiff(p.to) >= 0 ? 'ok' : ''}">${dayDiff(p.from) > 0 ? cap(rel(p.from)) : dayDiff(p.to) >= 0 ? 'Ahora' : 'Pasadas'}</span><button class="ib" data-a="dpe" data-i="${p.id}" aria-label="Eliminar «${esc(p.name)}»" title="Eliminar">${I('x')}</button></div>`;
const holRow = h =>
  `<div class="row">${tile('sparkles', '#ff5d5d')}<span class="g">${esc(h.n)}<span class="meta"><span class="mu">${S.localHol.some(x => x.d === h.d && x.n === h.n) ? 'Festivo local' : 'Festivo'}</span></span></span><span class="when">${cap(rel(h.d))}</span>${S.localHol.some(x => x.d === h.d && x.n === h.n) ? `<button class="ib" data-a="dlhc" data-i="${h.d}" aria-label="Eliminar el festivo «${esc(h.n)}»" title="Eliminar">${I('x')}</button>` : ''}</div>`;

const xRow = (o, x) =>
  `<div class="row">${tile(o.ic, o.col)}<span class="g">${esc(x.n)}<span class="meta"><span class="mu">${esc(x.sub)}</span></span></span><button class="ib" data-a="go" data-i="${o.v}" aria-label="Ver «${esc(x.n)}» en ${o.v === 'coche' ? 'Coche' : 'Mascotas'}" title="Ver">${I('chevron-right')}</button></div>`;
function calHTML() {
  const y = cm.getFullYear(),
    mo = cm.getMonth(),
    off = (new Date(y, mo, 1).getDay() + 6) % 7,
    n = new Date(y, mo + 1, 0).getDate(),
    sd = selD || TD();
  const sm = salDays(),
    sTip = k => (sm.has(k) ? (sm.get(k) ? 'Salud (previsto)' : 'Salud') : ''),
    cd = carDays(),
    // Fechas de otras secciones (Coche, Mascotas): icono en el día y línea al tocarlo.
    XS = [
      ['coche', 'car', '#22c3b4', k => cd.get(k) || []],
      ['mascotas', 'paw-print', PETC, petDay]
    ],
    xOn = k => XS.map(([v, ic, col, f]) => ({ v, ic, col, L: f(k) })).filter(o => o.L.length);
  let xAny = new Set();
  let c = ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map(d => `<div class="wd">${d}</div>`).join('') + '<div></div>'.repeat(off);
  for (let d = 1; d <= n; d++) {
    const k = y + '-' + p2(mo + 1) + '-' + p2(d),
      dt = S.tasks.filter(t => !t.done && t.due === k),
      cb = dt.filter(t => t.area === 'Cumpleaños').length,
      q = dt.length - cb,
      h = holOn(k),
      v = perOn(k),
      xs = xOn(k);
    xs.forEach(o => xAny.add(o.v));
    const tip = [
      ...dt.filter(t => t.area === 'Cumpleaños').map(t => t.title),
      ...h.map(x => x.n),
      ...v.map(x => x.name),
      sTip(k),
      ...xs.flatMap(o => o.L.map(x => x.n))
    ]
      .filter(Boolean)
      .join(' · ');
    c += `<button class="${k === TD() ? 't' : ''} ${k === sd ? 'sel' : ''} ${h.length ? 'hol' : ''} ${v.length ? 'vac' : ''} ${cb ? 'bdy' : ''} ${sm.has(k) ? (sm.get(k) ? 'sal salp' : 'sal') : ''}" data-a="sd" data-i="${k}" aria-label="${fd(k)}${tip ? ' · ' + esc(tip) : ''}" ${tip ? `title="${esc(tip)}"` : ''}>${d}<span class="dots">${cb ? I('cake', 'bd') : ''}${xs.map(o => I(o.ic, 'cr" style="--c:' + o.col)).join('')}${'<i></i>'.repeat(Math.max(0, Math.min(q, 3 - (cb ? 1 : 0) - xs.length)))}</span></button>`;
  }
  const isT = sd === TD(),
    dl = isT ? [] : S.tasks.filter(t => t.due === sd && !oldDone(t)).sort((a, b) => (a.tm || '').localeCompare(b.tm || '')),
    hl = holOn(sd),
    vl = perOn(sd);
  const sl = sm.has(sd) ? `<div class="row">${tile('heart-pulse', 'var(--rose)')}<span class="g">${sTip(sd)}</span></div>` : '';
  const day =
    hl.map(holRow).join('') +
    sl +
    vl.map(perRow).join('') +
    xOn(sd)
      .flatMap(o => o.L.map(x => xRow(o, x)))
      .join('') +
    dl.map(t => taskRow(t)).join('');
  return `<div class="calh"><button class="ib" data-a="pm" data-i="-1" aria-label="Mes anterior">${I('chevron-left')}</button><b>${cap(new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' }).format(cm))}</b><button class="ib" data-a="pm" data-i="1" aria-label="Mes siguiente">${I('chevron-right')}</button></div><div class="cal">${c}</div><div class="calk"><span><i class="kh"></i>Festivo</span><span><i class="kv"></i>Vacaciones</span>${sm.size ? '<span><i class="ksp"></i>Salud</span>' : ''}<span><i class="kt"></i>Tareas</span><span><i class="kbd"></i>Cumpleaños</span>${XS.filter(
    ([v]) => xAny.has(v)
  )
    .map(([v, ic, col]) => `<span>${I(ic, 'cr" style="--c:' + col)}${v === 'coche' ? 'Coche' : 'Mascotas'}</span>`)
    .join(
      ''
    )}</div><div class="dh dhx"><span>${isT ? 'Hoy' : cap(rel(sd))} · ${fd(sd)}</span><button class="btn ghost sm" data-a="dm" data-i="${sd}">${I('plus', 'sm')} Añadir</button></div>${day || (isT ? '' : empty('Nada este día.'))}`;
}
function bankAlerts() {
  const a = [];
  if (BANK && BANK.valid_until) {
    const n = dayDiff(BANK.valid_until.slice(0, 10));
    if (n <= 14)
      a.push([
        BANK.valid_until.slice(0, 10),
        'landmark',
        `${n < 0 ? 'Ha caducado' : 'Caduca'} el permiso del banco: renuévalo (guía, paso 6)`,
        '#ff5d5d'
      ]);
  }
  // Permiso de cada cuenta de ahorro (Trade Republic da 90 días como máximo).
  Object.values(SAVCS).forEach(c => {
    if (!c.valid_until) return;
    const n = dayDiff(c.valid_until.slice(0, 10));
    if (n <= 14)
      a.push([
        c.valid_until.slice(0, 10),
        'piggy-bank',
        `${n < 0 ? 'Ha caducado' : 'Caduca'} el permiso de ${c.aspsp || 'la cuenta de ahorro'}: renuévalo con «Conectar banco» (conexión ${c.id})`,
        '#ff5d5d'
      ]);
  });
  // Un fallo suelto de Openbank no se avisa; solo si se repite (o si es un error real, que deja fail_count alto).
  // Incidentes del vigilante de Supabase (uno por pieza que no funciona). El del banco sustituye al aviso antiguo.
  const inc = (OPS && OPS.alerts) || [];
  if (BANK && BANK.last_error && (BANK.fail_count || 0) >= FAILMAX && !inc.some(x => x.key === 'banco'))
    a.push([TD(), 'landmark', 'La sincronización con el banco lleva varios fallos seguidos', '#ff5d5d']);
  // Los incidentes «permiso:…» ya salen arriba como aviso de caducidad.
  inc
    .filter(x => !String(x.key).startsWith('permiso:'))
    .forEach(x =>
      a.push([
        TD(),
        'triangle-alert',
        `${x.title} no funciona bien (desde ${ago(x.opened_at)}) · Ajustes → Estado de los robots`,
        '#ff5d5d'
      ])
    );
  // ¿Quién vigila al vigilante? Si lleva más de 3 h sin ejecutarse, se avisa aquí.
  const w = OPS && OPS.jobs.find(j => j.job === 'vigilante');
  if (w && Date.now() - new Date(w.last_ok || 0) > 3 * 36e5)
    a.push([TD(), 'triangle-alert', `El vigilante de errores no se ejecuta (último: ${ago(w.last_ok)})`, '#ff5d5d']);
  return a;
}

/* ---------- Ojo general: ocultar importes ----------
   Con los importes ocultos (body.priv), toda cifra en euros de la sección se envuelve en <span class="money"> y se difumina.
   Tocar una cifra difuminada la enseña solo a ella (el primer toque no hace nada más). Se recuerda en cada dispositivo.
   Por defecto los importes se ven (clave nueva «ldb-money2» para que todos los dispositivos empiecen así). */
let showMoney = (() => {
  try {
    return localStorage.getItem('ldb-money2') !== '0';
  } catch (e) {
    return false;
  }
})();
function togMoney() {
  showMoney = !showMoney;
  try {
    localStorage.setItem('ldb-money2', showMoney ? '1' : '0');
  } catch (e) {
    logErr('almacenamiento', e, 'ojo');
  }
  render();
  toast(showMoney ? 'Importes visibles' : 'Importes ocultos');
}
const eyeBtn = (c = 'ib') =>
  `<button class="${c}" data-a="money" aria-label="${showMoney ? 'Ocultar importes' : 'Mostrar importes'}" title="${showMoney ? 'Ocultar importes' : 'Mostrar importes'}" aria-pressed="${!showMoney}">${I(showMoney ? 'eye' : 'eye-off')}</button>`;
const MONEY_RE = /[−+-]?\s?\d[\d.  ]*(?:,\d+)?[\s  ]?€/g;
function wrapMoney(root) {
  if (!root) return;
  if (root.nodeType === 3) root = root.parentNode;
  if (!root || root.nodeType !== 1 || root.closest('.money, svg, .ov')) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n =>
        n.nodeValue.includes('€') && !n.parentElement.closest('.money, svg, script, style, textarea, option, .ov')
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT
    }),
    L = [];
  while (w.nextNode()) L.push(w.currentNode);
  L.forEach(n => {
    const s = n.nodeValue,
      f = document.createDocumentFragment();
    let i = 0;
    s.replace(MONEY_RE, (m, at) => {
      if (at > i) f.append(s.slice(i, at));
      const e = document.createElement('span');
      e.className = 'money';
      e.textContent = m;
      f.append(e);
      i = at + m.length;
    });
    if (!i) return;
    if (i < s.length) f.append(s.slice(i));
    n.replaceWith(f);
  });
}
// Todo lo que se pinta en la sección (también los trozos que cambian sin repintar, como la lista de movimientos) pasa por aquí.
new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(wrapMoney))).observe($('#m'), { childList: true, subtree: true });
document.addEventListener(
  'click',
  e => {
    if (showMoney) return;
    const m = e.target.closest && e.target.closest('.priv .money:not(.peek)');
    if (!m) return;
    e.preventDefault();
    e.stopPropagation();
    m.classList.add('peek');
  },
  true
);

/* ---------- Desplegables en el móvil ----------
   En pantallas táctiles, los <select> abren una lista pequeña justo debajo (o encima, si no cabe) en vez de la ventana
   a pantalla completa del sistema. Al elegir, se cambia el valor del select y se lanza «change», así todo lo demás funciona igual. */
const TOUCH = matchMedia('(pointer: coarse)').matches;
let ddEl = null;
function ddClose() {
  if (!ddEl) return;
  ddEl.remove();
  ddEl = null;
}
function ddOpen(sel) {
  ddClose();
  const r = sel.getBoundingClientRect(),
    opts = [...sel.options].filter(o => !o.hidden),
    d = document.createElement('div');
  d.className = 'dd';
  d.setAttribute('role', 'listbox');
  d.innerHTML = opts
    .map(
      o =>
        `<button type="button" role="option" data-v="${esc(o.value)}" aria-selected="${o.selected}"${o.disabled ? ' disabled' : ''}>${esc(o.textContent)}${o.selected ? I('check', 'sm') : ''}</button>`
    )
    .join('');
  document.body.appendChild(d);
  const w = Math.max(r.width, 200),
    left = Math.min(Math.max(8, r.left), innerWidth - w - 8),
    nv = $('#nav').getBoundingClientRect(),
    floor = nv.top > innerHeight / 2 ? nv.top : innerHeight, // en el móvil, sin tapar la barra de abajo
    below = floor - r.bottom - 12,
    above = r.top - 12,
    up = below < 220 && above > below,
    mh = Math.min(340, Math.max(140, up ? above : below));
  Object.assign(d.style, { left: left + 'px', width: w + 'px', maxHeight: mh + 'px' });
  if (up) d.style.bottom = innerHeight - r.top + 6 + 'px';
  else d.style.top = r.bottom + 6 + 'px';
  if (up) d.classList.add('up');
  const on = d.querySelector('[aria-selected=true]');
  if (on) d.scrollTop = on.offsetTop - mh / 2 + on.offsetHeight / 2;
  d.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    ddClose();
    if (sel.value !== b.dataset.v) {
      sel.value = b.dataset.v;
      sel.dispatchEvent(new Event('input', { bubbles: true }));
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  ddEl = d;
}
if (TOUCH) {
  // Se corta el toque en el select (sin él, el sistema abre su ventana) y se abre la lista propia al levantar el dedo.
  let ddT = null;
  document.addEventListener(
    'touchstart',
    e => {
      const s = e.target.closest && e.target.closest('select');
      if (ddEl && !ddEl.contains(e.target)) ddClose();
      if (!s || s.multiple || s.disabled) return (ddT = null);
      e.preventDefault();
      ddT = { s, x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: false, capture: true }
  );
  document.addEventListener(
    'touchend',
    e => {
      if (!ddT) return;
      const t = e.changedTouches[0],
        { s, x, y } = ddT;
      ddT = null;
      if (Math.abs(t.clientX - x) + Math.abs(t.clientY - y) < 12) ddOpen(s);
    },
    true
  );
  document.addEventListener('mousedown', e => e.target.closest && e.target.closest('select') && e.preventDefault(), true);
  document.addEventListener('scroll', e => ddEl && !ddEl.contains(e.target) && ddClose(), true);
  addEventListener('resize', ddClose);
  document.addEventListener('keydown', e => e.key === 'Escape' && ddClose());
}

/* ---------- Confeti ----------
   Al completar todas las tareas de hoy (y las atrasadas) o al conseguir una meta de ahorro. Un lienzo encima de todo
   que se quita solo; con «reducir movimiento» no sale. */
function confeti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'),
    x = cv.getContext('2d'),
    dpr = devicePixelRatio || 1,
    W = innerWidth,
    H = innerHeight,
    C = ['#2f9bff', '#3ccf82', '#f2b13d', '#ff6b8a', '#9b6dff', '#22c3b4', '#ff7a59'];
  cv.className = 'confeti';
  cv.width = W * dpr;
  cv.height = H * dpr;
  x.scale(dpr, dpr);
  document.body.appendChild(cv);
  const P = Array.from({ length: 140 }, (_, i) => ({
    x: W / 2 + (Math.random() - 0.5) * 80,
    y: H * 0.35,
    vx: (Math.random() - 0.5) * 13,
    vy: -Math.random() * 13 - 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.4,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 5,
    c: C[i % C.length]
  }));
  const t0 = performance.now();
  const step = t => {
    x.clearRect(0, 0, W, H);
    P.forEach(p => {
      p.vy += 0.32;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.r += p.vr;
      x.save();
      x.translate(p.x, p.y);
      x.rotate(p.r);
      x.fillStyle = p.c;
      x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      x.restore();
    });
    if (t - t0 < 2600) requestAnimationFrame(step);
    else cv.remove();
  };
  requestAnimationFrame(step);
}

/* ---------- Cifras que suben ----------
   Al abrir Finanzas o Inversiones, los importes grandes cuentan desde 0 hasta su valor (unas décimas de segundo). */
function countUp() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.querySelectorAll('#m :is(.fin3 .v, .acct b, .savk b, .gx .big) .money').forEach(el => {
    const tx = el.textContent,
      m = tx.match(/(\d[\d.]*)(?:,(\d+))?/);
    if (!m) return;
    const v = parseFloat(m[1].replace(/\./g, '') + '.' + (m[2] || '0')),
      dec = (m[2] || '').length,
      f = new Intl.NumberFormat('es-ES', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: 'always' }),
      t0 = performance.now(),
      D = 700;
    if (!(v > 0)) return;
    const step = t => {
      if (!el.isConnected) return;
      const k = Math.min(1, (t - t0) / D),
        e = 1 - Math.pow(1 - k, 3);
      el.textContent = k < 1 ? tx.replace(m[0], f.format(v * e)) : tx;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

/* ---------- Lista de la compra: «más usadas» ----------
   Cada producto que se añade (a mano, por voz o compartido) suma uno en S.shopN = {clave: {n, c (veces), t (última vez), p (precio)}}.
   La sección Compra enseña las más usadas como botones para añadirlas de un toque. */
const shopKey = n => String(n).trim().toLowerCase();
/* Tienda: la pestaña abierta en Compra; si no, la que se recuerda de ese producto; si no, guess (p. ej. la del escáner). */
function shopAdd(name, qty = 1, price = 0, guess = '') {
  name = cap(String(name).trim());
  const k = shopKey(name),
    o = S.shopN[k] || { c: 0 },
    p = price || o.p,
    st = [view === 'comidas' && ckTab === 'compra' && shopTab, o.st, guess].find(x => x && S.stores.includes(x));
  S.shop.push({ id: id(), name, qty, price, done: false, ...(st ? { st } : {}) });
  S.shopN[k] = { ...o, n: name, c: o.c + 1, t: TD(), ...(p ? { p } : {}) }; // conserva su tienda y su pasillo
}

/* Ventana para elegir qué paneles se ven en una sección (se guarda en S.hidP y sirve en todos los dispositivos). */
function panelsForm(v) {
  const K = (ALLK[v] || []).filter(k => PT[v + ':' + k]);
  if (!K.length) return;
  const hid = new Set((S.hidP && S.hidP[v]) || []);
  const o = modal(
    `<h3>Paneles de esta sección</h3><div class="mu" style="margin:-4px 0 10px">Los que apagues no se muestran hasta que los vuelvas a encender.</div><div class="pnls">${K.map(k => `<label class="pnlr"><span>${esc(PT[v + ':' + k])}</span><input type="checkbox" class="sw" data-k="${esc(k)}" ${hid.has(k) ? '' : 'checked'}></label>`).join('')}</div><div class="acts"><span class="sp"></span><button class="btn" id="ok">Hecho</button></div>`
  );
  o.querySelector('#ok').onclick = () => {
    const off = [...o.querySelectorAll('input[data-k]')].filter(x => !x.checked).map(x => x.dataset.k);
    S.hidP = S.hidP || {};
    if (off.length) S.hidP[v] = off;
    else delete S.hidP[v];
    o.remove();
    ch();
  };
}
