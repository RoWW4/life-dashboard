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
/* Foto de una receta: la tuya (S.cocina.mias[].img) o la que pongas a una del recetario (S.cocina.fotos[id]). */
const ckImgOf = r => (r && (r.img || (CK().fotos || {})[r.id] || '')) || '';
function ckSetImg(r, src) {
  const c = CK();
  if (r.mine) {
    const it = c.mias.find(x => x.id === r.id);
    if (it) src ? (it.img = src) : delete it.img;
  } else {
    c.fotos = c.fotos && typeof c.fotos === 'object' ? c.fotos : {};
    if (src) c.fotos[r.id] = src;
    else delete c.fotos[r.id];
  }
  ch();
}
/* Reproductor oficial del vídeo (TikTok o YouTube) para verlo dentro de la receta. */
const ckVidSrc = r =>
  !r.mine || !/^[\w-]{6,25}$/.test(r.vid || '')
    ? ''
    : r.src === 'youtube'
      ? `https://www.youtube-nocookie.com/embed/${r.vid}?rel=0`
      : r.src === 'tiktok'
        ? `https://www.tiktok.com/player/v1/${r.vid}?music_info=0&description=0&rel=0`
        : '';
/* Reducir una foto (archivo o «data:…») a 520 px como mucho, en JPEG, para que pese poco en los datos del panel. */
function ckShrink(src, cb) {
  const u = typeof src === 'string' ? src : URL.createObjectURL(src),
    im = new Image();
  im.onload = () => {
    const k = Math.min(1, 960 / Math.max(im.width, im.height)),
      c = document.createElement('canvas');
    c.width = Math.round(im.width * k);
    c.height = Math.round(im.height * k);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    if (typeof src !== 'string') URL.revokeObjectURL(u);
    try {
      cb(c.toDataURL('image/jpeg', 0.72));
    } catch (e) {
      toast('No se pudo usar esa imagen');
    }
  };
  im.onerror = () => toast('No se pudo leer la imagen');
  im.src = u;
}
/* Una línea de ingrediente de tus recetas: su dibujo (si se reconoce), el nombre y la cantidad aparte. */
const CK_ICO2 = [
  // Condimentos, especias y hierbas: todos con el mismo dibujo.
  [
    /\bsal\b|pimienta|especia|piment[oó]n|or[eé]gano|comino|canela|romero|tomillo|laurel|albahaca|perejil|cilantro|hierba|menta|eneldo|cebollino|nuez moscada|curry|c[uú]rcuma|jengibre|guindilla|cayena|clavo|vainilla|ajo en polvo|cebolla en polvo|provenzal/,
    '🧂'
  ],
  [/aceite/, '🫒'],
  [/cald(o|ito)|fondo|pastilla|avecrem|consom[eé]/, '🍲'],
  [/\bagua\b/, '💧'],
  [/az[uú]car|miel|sirope/, '🍯'],
  [/vino|cerveza|brandy|co[ñn]ac/, '🍷'],
  [/guanciale|panceta|tocino|bacon/, '🥓'],
  [/yema|clara/, '🥚'],
  [/salsa|tomate frito|tomate triturado|ketchup|mostaza|mayonesa|soja/, '🥫'],
  [/levadura|bicarbonato|maicena|almid[oó]n/, '🌾'],
  [/chocolate|cacao/, '🍫'],
  [/nuez|nueces|almendra|pi[ñn]on|avellana|cacahuete|pistacho/, '🥜'],
  [/gamba|langostino|marisco|calamar|mejill[oó]n/, '🦐'],
  [/pescado|bacalao|at[uú]n fresco|lubina|dorada/, '🐟'],
  [/ternera|cerdo|cordero|carne/, '🥩']
];
function ckIngRow(line, k, j, on) {
  const x = ckIngParse(line),
    k2 = nt(line),
    ic = (CK_ICO2.find(([r]) => r.test(k2)) || [])[1] || (ckFindIng(line)[0] ? ckIng(ckFindIng(line)[0])[2] : '·');
  let qty = '',
    name = x.n || line;
  if (x.q) {
    // Cantidad («250 g», «1 cucharada», «½») y nombre aparte, ya multiplicada por las personas.
    const q = x.q * k,
      many = q > 1.01,
      UL = { cda: ['cucharada', 'cucharadas'], cdta: ['cucharadita', 'cucharaditas'] },
      num = ['g', 'ml'].includes(x.u) ? String(q >= 100 ? Math.round(q / 10) * 10 : Math.round(q)) : fmtNum(q, x.u),
      un = !x.u ? '' : UL[x.u] ? UL[x.u][many ? 1 : 0] : many && !['g', 'kg', 'ml', 'l'].includes(x.u) ? ckPl(x.u) : x.u;
    // Un rango («700–750 ml») se deja tal cual si no hay que recalcular.
    const rg = Math.abs(k - 1) < 0.01 && line.match(/^\s*(\d+(?:[.,]\d+)?\s*[–-]\s*\d+(?:[.,]\d+)?)/);
    qty = `${rg ? rg[1].replace(/\s*[–-]\s*/, '–') : num}${un ? ' ' + un : ''}`;
    name = (!x.u && many ? x.n.replace(/^([a-záéíóúñ]+)/i, w => ckPl(w)) : x.n).replace(/^de\s+/i, '');
  } else {
    const g = line.match(/\s+(al gusto|c\/n|cantidad necesaria|opcional)\.?$/i);
    if (g) {
      qty = g[1];
      name = line.slice(0, g.index);
    }
  }
  return `<li class="${on ? 'got' : ''}" data-g="${j}"><span class="ckie">${ic}</span><span class="ckin">${esc(cap(name))}</span>${qty ? `<span class="ckq">${esc(qty)}</span>` : ''}</li>`;
}
/* Elegir un fotograma del vídeo de TikTok como foto: el servicio descarga el vídeo (solo al pedirlo; unos 5-15 MB), se pasa con
   la barra hasta que se vea el plato y se encuadra. El vídeo no se guarda en ningún sitio. */
/* ¿Está en inglés? Se cuentan palabras muy comunes de cada idioma. */
const CK_EN = new Set(
    'the and with of to for in a cup cups tbsp tsp tablespoon teaspoon oz lb minutes until add mix stir bake cook salt pepper ingredients instructions directions method into then serve your this it is'.split(
      ' '
    )
  ),
  CK_ES = new Set(
    'el la los las de del y con en para un una al se cucharada cucharadita taza minutos hasta añade mezcla sal pimienta ingredientes preparación luego sirve tu esta es'.split(
      ' '
    )
  );
const ckIsEn = t => {
  let en = 0,
    es = 0;
  nt(t)
    .split(' ')
    .slice(0, 400)
    .forEach(w => {
      if (CK_EN.has(w)) en++;
      if (CK_ES.has(w)) es++;
    });
  return en >= 4 && en > es * 1.5;
};
/* Traducir del inglés al español con el servicio (gratuito, con un límite al día). */
async function ckTranslate(t) {
  if (!t || !t.trim()) return t;
  const { data, error } = await sb.functions.invoke('receta-enlace', { body: { translate: t } });
  if (error) {
    let m = '';
    try {
      m = (await error.context.json()).error;
    } catch (e) {}
    throw new Error(m || 'No se pudo traducir');
  }
  return (data && data.text) || t;
}
async function ckVideoBlob(url, prog, q = '') {
  if (!sb || !user) throw new Error('Inicia sesión en el panel para poder hacerlo');
  const { data } = await sb.auth.getSession(),
    tk = data && data.session && data.session.access_token;
  if (!tk) throw new Error('Inicia sesión en el panel para poder hacerlo');
  const r = await fetch(CFG.supabaseUrl + '/functions/v1/receta-enlace', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + tk, apikey: CFG.supabaseAnonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, video: true, q })
  });
  if (!r.ok || !/video/.test(r.headers.get('content-type') || '')) {
    let m = '';
    try {
      m = (await r.json()).error;
    } catch (e) {}
    throw new Error(m || 'No se pudo descargar el vídeo');
  }
  const len = +(r.headers.get('content-length') || 0),
    rd = r.body.getReader(),
    parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await rd.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    prog(len ? got / len : 0, got);
  }
  return new Blob(parts, { type: 'video/mp4' });
}
function ckFramePick(r, cb) {
  const o = modal(
    `<h3>Elegir la foto del vídeo</h3><div class="ckfrv"><div class="ckfrl" id="ckfrl"><div class="ckfrb"><i id="ckfrp"></i></div><span id="ckfrt">Descargando el vídeo…</span></div><video id="ckfrvid" playsinline muted preload="auto" hidden></video></div>
    <div id="ckfrc" hidden><input type="range" id="ckfrr" min="0" max="1" step="0.05" value="0" aria-label="Momento del vídeo"><div class="ckfrbt"><button class="btn ghost sm" data-d="-1">−1 s</button><span class="mu" id="ckfrs">0:00</span><button class="btn ghost sm" data-d="1">+1 s</button></div><div class="mu" style="text-align:center;margin:4px 0 12px">Mueve la barra hasta que se vea bien el plato.</div></div>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok" disabled>Usar este momento</button></div>`
  );
  const q = s => o.querySelector(s),
    v = q('#ckfrvid');
  let url = '';
  const fin = () => url && URL.revokeObjectURL(url);
  new MutationObserver((_, ob) => {
    if (!o.isConnected) {
      fin();
      ob.disconnect();
    }
  }).observe(document.body, { childList: true });
  // Alta calidad (1080p, en H.265) si este móvil la puede abrir; si no, o si falla, la normal (540p).
  const hd = !!document.createElement('video').canPlayType('video/mp4; codecs="hvc1"');
  const cargar = qq =>
    ckVideoBlob(
      r.url,
      (f, b) => {
        q('#ckfrp').style.width = Math.round(f * 100) + '%';
        q('#ckfrt').textContent =
          `Descargando el vídeo${qq === 'hd' ? ' en alta calidad' : ''}… ${f ? Math.round(f * 100) + ' %' : (b / 1e6).toFixed(1) + ' MB'}`;
      },
      qq
    )
      .then(bl => {
        if (url) URL.revokeObjectURL(url);
        url = URL.createObjectURL(bl);
        v.src = url;
        v.onloadedmetadata = () => {
          q('#ckfrl').hidden = true;
          v.hidden = false;
          q('#ckfrc').hidden = false;
          q('#ok').disabled = false;
          const rg = q('#ckfrr');
          rg.max = v.duration.toFixed(2);
          // Se empieza hacia el final, que es cuando suele verse el plato terminado.
          v.currentTime = rg.value = Math.max(0, v.duration * 0.85);
          const show = () => (q('#ckfrs').textContent = `${Math.floor(v.currentTime / 60)}:${p2(Math.floor(v.currentTime % 60))}`);
          v.onseeked = show;
          rg.oninput = () => (v.currentTime = +rg.value);
          o.querySelectorAll('[data-d]').forEach(
            b =>
              (b.onclick = () => {
                v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + +b.dataset.d));
                rg.value = v.currentTime;
              })
          );
          show();
        };
        v.onerror = () => {
          if (qq === 'hd') return cargar('sd'); // este móvil no abre la versión en alta calidad: la normal
          q('#ckfrt').textContent = 'Este móvil no puede abrir el vídeo';
        };
      })
      .catch(e => {
        if (qq === 'hd') return cargar('sd');
        q('#ckfrt').textContent = e.message || 'No se pudo descargar el vídeo';
        q('#ckfrl').classList.add('er');
        logErr('receta-video', e, ckHost(r.url));
      });
  cargar(hd ? 'hd' : 'sd');
  q('#ok').onclick = () => {
    const k = Math.min(1, 1600 / Math.max(v.videoWidth, v.videoHeight)),
      c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * k);
    c.height = Math.round(v.videoHeight * k);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const src = c.toDataURL('image/jpeg', 0.85);
    o.remove();
    ckCrop(src, cb);
  };
}
/* Encuadrar una foto (4:3): arrastrar para mover y la barra (o dos dedos) para acercar. Devuelve una foto nueva de 640×480. */
function ckCrop(src, cb) {
  const im = new Image();
  im.onload = () => {
    const o = document.createElement('div');
    o.className = 'ov';
    o.innerHTML = `<div class="dlg" role="dialog" aria-modal="true" aria-label="Encuadrar la foto"><h3>Encuadrar la foto</h3><div class="ckcropv"><img alt="" draggable="false"></div><label class="pcz">${I('minus', 'sm')}<input type="range" min="1" max="4" step="0.01" value="1" aria-label="Acercar">${I('plus', 'sm')}</label><div class="mu" style="text-align:center;margin:6px 0 14px">Arrastra para que se vea el plato y acerca con la barra.</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-x>Cancelar</button><button class="btn" data-ok>Usar</button></div></div>`;
    document.body.appendChild(o);
    const box = o.querySelector('.ckcropv'),
      img = o.querySelector('img'),
      rg = o.querySelector('input'),
      W = im.width,
      H = im.height,
      BW = box.clientWidth,
      BH = box.clientHeight,
      base = Math.max(BW / W, BH / H);
    img.src = src;
    let z = 1,
      x = (BW - W * base) / 2,
      y = (BH - H * base) / 2;
    const draw = () => {
      const s = base * z;
      x = Math.min(0, Math.max(BW - W * s, x));
      y = Math.min(0, Math.max(BH - H * s, y));
      img.style.width = W * s + 'px';
      img.style.transform = `translate(${x}px,${y}px)`;
    };
    const zoom = (nz, cx = BW / 2, cy = BH / 2) => {
      nz = Math.max(1, Math.min(4, nz));
      const k = nz / z;
      x = cx - (cx - x) * k;
      y = cy - (cy - y) * k;
      z = nz;
      rg.value = z;
      draw();
    };
    draw();
    const P = new Map();
    let pd = 0;
    box.addEventListener('pointerdown', e => {
      box.setPointerCapture(e.pointerId);
      P.set(e.pointerId, [e.clientX, e.clientY]);
    });
    box.addEventListener('pointermove', e => {
      if (!P.has(e.pointerId)) return;
      const [px, py] = P.get(e.pointerId);
      P.set(e.pointerId, [e.clientX, e.clientY]);
      if (P.size === 1) {
        x += e.clientX - px;
        y += e.clientY - py;
        draw();
      } else if (P.size === 2) {
        const [a, b] = [...P.values()],
          d = Math.hypot(a[0] - b[0], a[1] - b[1]),
          rc = box.getBoundingClientRect();
        if (pd) zoom((z * d) / pd, (a[0] + b[0]) / 2 - rc.left, (a[1] + b[1]) / 2 - rc.top);
        pd = d;
      }
    });
    const up = e => {
      P.delete(e.pointerId);
      pd = 0;
    };
    box.addEventListener('pointerup', up);
    box.addEventListener('pointercancel', up);
    rg.oninput = () => zoom(+rg.value);
    o.querySelector('[data-x]').onclick = () => o.remove();
    o.querySelector('[data-ok]').onclick = () => {
      const s = base * z,
        c = document.createElement('canvas');
      // 960×720: nítida en la cabecera de la ficha (el móvil la muestra a unos 390×290 puntos, con 2-3 píxeles por punto).
      c.width = 960;
      c.height = 720;
      const g2 = c.getContext('2d');
      g2.imageSmoothingQuality = 'high';
      g2.drawImage(im, -x / s, -y / s, BW / s, BH / s, 0, 0, 960, 720);
      o.remove();
      cb(c.toDataURL('image/jpeg', 0.82));
    };
  };
  im.onerror = () => toast('No se pudo abrir la foto');
  im.src = src;
}
/* Selector de personas de la ficha. */
const ckPersBox = p =>
  `<div class="ckpp"><span>personas</span><span class="ckstep"><button id="ckm" aria-label="Una persona menos" ${p <= 1 ? 'disabled' : ''}>${I('minus', 'sm')}</button><b>${p}</b><button id="ckp" aria-label="Una persona más" ${p >= 8 ? 'disabled' : ''}>${I('plus', 'sm')}</button></span></div>`;
function ckDetail(id) {
  const r = ckRec(id);
  if (!r) return;
  // Tus recetas se abren con sus propias raciones (las cantidades, tal como se escribieron); desde «¿Qué cocino hoy?»,
  // con las personas elegidas allí.
  let p = r.mine && r.sv && ckW.paso !== 3 ? r.sv : ckPers();
  const done = new Set(),
    got = new Set(); // ingredientes tachados (solo mientras está abierta)
  const o = modal('');
  const dlg = o.querySelector('.dlg');
  dlg.classList.add('ckdlg');
  dlg.setAttribute('aria-label', r.n);
  const paint = () => {
    const miss = r.i.filter(x => !ckSel.has(x[0])).map(x => x[0]);
    const ph = ckImgOf(r),
      vsrc = ckVidSrc(r);
    dlg.innerHTML = `<div class="ckhead${ph ? ' ph' : ''}" style="--c:${ckBg(r)}">${ckDish(r, 'xxl')}<button class="ib ckclose" data-close aria-label="Cerrar">${I('x')}</button><span class="ckphbs">${r.mine && r.src === 'tiktok' && r.url ? `<button class="ckphb" id="ckfrm">🎬 Del vídeo</button>` : ''}${ph ? `<button class="ckphb" id="ckcrop">${I('move-horizontal', 'sm')} Encuadrar</button>` : ''}<label class="ckphb" title="${ph ? 'Cambiar la foto' : 'Poner una foto'}">${I('upload', 'sm')} ${ph ? 'Cambiar' : 'Poner foto'}<input type="file" id="ckphf" accept="image/*" hidden></label></span></div>
    <div class="ckdb"><div class="ckdh2"><h3>${esc(r.n)}</h3><button class="ckfav${ckFav(r.id) ? ' on' : ''}" id="ckdf" aria-pressed="${ckFav(r.id)}" aria-label="${ckFav(r.id) ? 'Quitar de favoritas' : 'Guardar en favoritas'}">${I('heart')}</button></div>
    ${r.mine ? `${vsrc ? `<button class="btn ckvid" id="ckvv">▶ Ver el vídeo</button><div id="ckvbox"></div>` : ''}${r.url ? `<a class="link mu ckvl" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${I('external-link', 'sm')} Abrir en ${esc(ckHost(r.url) || 'la web')}</a>` : ''}${r.t || r.sv ? `<div class="ckstat ckst3">${r.t ? `<div><b>${r.t} min</b><span>en total</span></div>` : ''}${r.sv ? ckPersBox(p) : ''}</div>` : ''}` : `<div class="ckstat"><div><b>${r.t} min</b><span>en total</span></div><div><b>${r.d === 'm' ? 'Media' : 'Fácil'}</b><span>dificultad</span></div>${ckPersBox(p)}</div>`}
    <div class="cksec"><h4>Ingredientes</h4>${
      r.mine && r.ingL.length
        ? `<ul class="ckings">${r.ingL.map((l, j) => ckIngRow(l, r.sv ? p / r.sv : 1, j, got.has(j))).join('')}</ul>${r.sv && p !== r.sv ? `<div class="mu cksm">Cantidades para ${p} (la receta es para ${r.sv}).</div>` : ''}`
        : ''
    }<ul class="ckings"${r.mine && r.ingL.length ? ' hidden' : ''}>${r.i
      .map(
        x =>
          `<li class="${ckSel.has(x[0]) ? 'y' : 'n'}${got.has('c' + x[0]) ? ' got' : ''}" data-g="c${x[0]}"><span class="ckie">${ckIng(x[0])[2]}</span><span class="ckin">${esc(ckIng(x[0])[1])}</span><span class="ckq">${esc(ckAmt(x, p))}</span>${ckSel.size ? `<span class="ckst2">${ckSel.has(x[0]) ? I('check', 'sm') : 'Falta'}</span>` : ''}</li>`
      )
      .join(
        ''
      )}</ul>${r.b ? `<div class="mu cksm">Además: ${esc(r.b)}.</div>` : ''}<div class="mu cksm">Toca un ingrediente para tacharlo mientras cocinas.</div>
    ${miss.length ? `<button class="btn ghost ckbuy" id="ckds">${I('shopping-cart', 'sm')} ${ckSel.size ? `Añadir lo que falta a la Compra (${miss.length})` : 'Añadir los ingredientes a la Compra'}</button>` : ''}</div>
    ${
      r.mine && !r.s.length
        ? ''
        : `<div class="cksec"><h4>Preparación</h4><ol class="cksteps">${r.s
            .map(
              (s, j) =>
                `<li class="${done.has(j) ? 'on' : ''}" data-s="${j}"><span class="ckn2">${j + 1}</span><span>${esc(s)}${ckStepMin(s) ? ` <button class="ckt" data-t="${ckStepMin(s)}">${I('timer', 'sm')} ${ckStepMin(s)} min</button>` : ''}</span></li>`
            )
            .join('')}</ol><div class="mu cksm">Toca un paso para tacharlo.</div></div>`
    }
    ${
      r.mine && Array.isArray(r.tip) && r.tip.length
        ? `<div class="cksec"><h4>Consejos</h4><ul class="cktips">${r.tip
            .map(t => {
              const m = t.match(/^([^:]{3,60}):\s*(.+)$/);
              return `<li><span class="cktpi">💡</span><span>${m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : esc(t)}</span></li>`;
            })
            .join('')}</ul></div>`
        : ''
    }
    ${r.s.length > 1 ? `<button class="btn ckcookb" id="ckdc">${I('chef-hat', 'sm')} Cocinar paso a paso</button>` : ''}
    ${
      r.mine
        ? `<div class="acts ckfoot"><button class="btn ghost sm" id="cked">${I('pencil', 'sm')} Editar</button><span class="sp"></span><button class="btn ghost sm danger" id="ckdx">${I('trash-2', 'sm')} Eliminar</button></div>`
        : ''
    }</div>`;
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
    // Vídeo dentro de la receta: solo se carga al tocar el botón.
    on('#ckvv', () => {
      const b = q('#ckvbox');
      if (b.innerHTML) {
        b.innerHTML = '';
        q('#ckvv').textContent = '▶ Ver el vídeo';
        return;
      }
      b.innerHTML = `<div class="ckvfr ${r.src === 'youtube' ? 'yt' : 'tt'}"><iframe src="${esc(vsrc)}" title="Vídeo de la receta" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div>`;
      q('#ckvv').textContent = 'Ocultar el vídeo';
    });
    const pf = q('#ckphf');
    if (pf)
      pf.onchange = e =>
        e.target.files[0] &&
        ckShrink(e.target.files[0], src => {
          ckSetImg(r, src);
          paint();
          toast('Foto guardada');
        });
    on('#ckfrm', () =>
      ckFramePick(r, src => {
        ckSetImg(r, src);
        ckDetail(r.id); // la ventana del vídeo cerró la receta: se vuelve a abrir con la foto nueva
        toast('Foto guardada');
      })
    );
    on('#ckcrop', () =>
      ckCrop(ph, src => {
        ckSetImg(r, src);
        paint();
        toast('Foto encuadrada');
      })
    );
    dlg.querySelectorAll('[data-g]').forEach(
      li =>
        (li.onclick = () => {
          const k = isNaN(+li.dataset.g) ? li.dataset.g : +li.dataset.g;
          got.has(k) ? got.delete(k) : got.add(k);
          li.classList.toggle('got', got.has(k));
        })
    );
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
    <details class="ckci"><summary>${r.mine && !r.sv ? 'Ingredientes' : `Ingredientes para ${p} ${p === 1 ? 'persona' : 'personas'}`}</summary><ul class="ckings">${
      r.mine && r.ingL.length
        ? r.ingL.map((l, j) => ckIngRow(l, r.sv ? p / r.sv : 1, j, false)).join('')
        : r.i
            .map(
              x =>
                `<li><span class="ckie">${ckIng(x[0])[2]}</span><span class="ckin">${esc(ckIng(x[0])[1])}</span><span class="ckq">${esc(ckAmt(x, p))}</span></li>`
            )
            .join('')
    }</ul></details>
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

/* ---------- Tus recetas: sacar la receta de TikTok, Instagram, YouTube o una web ----------
   El servicio «receta-enlace» de Supabase lee la descripción del vídeo (o la receta de la web) y aquí se separa en ingredientes
   y pasos (ckParseRecipe, en vistas/comidas.js). Sin inteligencia artificial: si la receta solo se dice en el vídeo, no sale.
   pre: {url, n, nota} (de «Compartir»). Se guarda en S.cocina.mias: {id, n, e, url, ing: [líneas], st: [pasos], sv, t, i, k}. */
const CK_EMO = ['🍝', '🍛', '🍲', '🥘', '🍜', '🍕', '🍔', '🌯', '🥙', '🥗', '🍳', '🥔', '🍗', '🐟', '🥩', '🥞', '🍰', '🍪'];
/* Dibujo que encaja con el nombre o los ingredientes. */
const ckEmoGuess = (n, ids) => {
  const k = nt(n);
  const R2 = [
    [/pasta|espagueti|macarron|tallarin|lasana|fideo|carbonara|pesto/, '🍝'],
    [/curry/, '🍛'],
    [/ramen|wok|noodle/, '🍜'],
    [/paella|arroz/, '🥘'],
    [/pizza/, '🍕'],
    [/hamburguesa|burger/, '🍔'],
    [/burrito|fajita|wrap|tacos?/, '🌯'],
    [/kebab|pita/, '🥙'],
    [/ensalada|poke|bowl/, '🥗'],
    [/tortilla|huevo|revuelto/, '🍳'],
    [/patata/, '🥔'],
    [/sopa|crema|guiso|lentejas|garbanzos|estofado/, '🍲'],
    [/pollo/, '🍗'],
    [/salmon|merluza|pescado|bacalao|atun/, '🐟'],
    [/tortita|pancake|crepe/, '🥞'],
    [/tarta|bizcocho|pastel|postre|brownie|cake/, '🍰'],
    [/galleta|cookie/, '🍪'],
    [/carne|ternera|cerdo|filete/, '🥩']
  ];
  const m = R2.find(([r]) => r.test(k));
  return m ? m[1] : ids.includes('pasta') ? '🍝' : ids.includes('arroz') ? '🥘' : '🍲';
};
/* Pedir al servicio el texto del enlace. Devuelve {title, text, recipe, source} o lanza un error con un mensaje para Rocío. */
async function ckFetchLink(url) {
  if (!sb || !user) throw new Error('Inicia sesión en el panel para poder leer enlaces');
  const { data, error } = await sb.functions.invoke('receta-enlace', { body: { url } });
  if (error) {
    let m = '';
    try {
      m = (await error.context.json()).error;
    } catch (e) {}
    throw new Error(m || 'No se pudo leer el enlace');
  }
  return data || {};
}
function ckMineForm(x, pre) {
  const n = !x;
  x = x || { n: '', e: '', url: '', ing: [], st: [], sv: '', t: '', i: [], k: [], ...(pre || {}) };
  if (n && pre && pre.n) x.n = ckParseRecipe(pre.n).n || (pre.n.length <= 50 && !/\d/.test(pre.n) ? pre.n : ''); // nombre limpio (sin emojis ni «en 15 minutos»)
  if (!n && !(x.st || []).length && x.nota) x = { ...x, st: x.nota.split('\n').filter(Boolean) }; // recetas guardadas antes
  const sel = new Set(x.i || []),
    tags = new Set(x.k || []);
  // Foto (portada del vídeo o la que elijas), vídeo para verlo dentro de la receta y consejos (aparte de los pasos).
  const med = { img: x.img || '', vid: x.vid || '', src: x.src || '', tip: Array.isArray(x.tip) ? x.tip : [] };
  let emo = x.e || '',
    tocado = !n; // si se tocan a mano los ingredientes de las propuestas, ya no se recalculan solos
  const o = modal(
    `<h3>${n ? 'Añadir tu receta' : 'Editar tu receta'}</h3><div class="fs">
    <label>Enlace del vídeo o la web <span class="mu">TikTok, YouTube, una web de recetas…</span><span class="cklnk"><input id="cm1" type="url" inputmode="url" value="${esc(x.url)}" placeholder="Pega aquí el enlace"><button type="button" class="btn" id="cmx">${I('sparkles', 'sm')} Sacar receta</button></span></label>
    <div id="cmst" class="ckmsg" hidden></div>
    <div class="ckfph"><span id="cmimg" class="ckfpi">${med.img ? `<img src="${esc(med.img)}" alt="">` : I('upload')}</span><label class="btn ghost sm">${I('upload', 'sm')} <span id="cmimgl">${med.img ? 'Cambiar foto' : 'Poner foto'}</span><input type="file" id="cmimgf" accept="image/*" hidden></label><button type="button" class="link mu" id="cmimgx"${med.img ? '' : ' hidden'}>Quitar</button></div>
    <label>Nombre<input id="cm2" value="${esc(x.n)}" placeholder="Ej.: Pasta cremosa de pollo"></label>
    <div class="two"><label>Raciones <span class="mu">de la receta</span><input id="cm5" type="number" min="1" max="20" inputmode="numeric" value="${x.sv || ''}" placeholder="—"></label><label>Minutos <span class="mu">aprox.</span><input id="cm3" type="number" min="0" inputmode="numeric" value="${x.t || ''}" placeholder="—"></label></div>
    <label>Ingredientes <span class="mu">uno por línea, con su cantidad</span><textarea id="cm6" rows="6" placeholder="200 g de pasta&#10;1 pechuga de pollo&#10;200 ml de nata">${esc((x.ing || []).join('\n'))}</textarea></label>
    <label>Pasos <span class="mu">uno por línea</span><textarea id="cm4" rows="6" placeholder="Cuece la pasta.&#10;Dora el pollo…">${esc((x.st || []).join('\n'))}</textarea></label>
    <details class="ckmore2" id="cmrawd"><summary>Texto del vídeo <span class="mu">(lo leído, o pega tú la descripción)</span></summary><div class="fs" style="margin:10px 0 0">
    <textarea id="cmraw" rows="6" placeholder="Si no se puede leer el enlace, copia aquí la descripción de la receta y toca «Separar»."></textarea>
    <div class="ckchs"><button type="button" class="btn ghost sm" id="cmsep">${I('sparkles', 'sm')} Separar en ingredientes y pasos</button><button type="button" class="btn ghost sm" id="cmtr">🌐 Traducir al español</button></div></div></details>
    <details class="ckmore2" id="cmpropd"><summary>Para que te la proponga: <span id="cmsum"></span></summary><div class="fs" style="margin:10px 0 0">
    <div class="mu">Se marcan solos según los ingredientes; puedes cambiarlos.</div><div class="ckings2 sm">${CK_ING.map(([i, l, e]) => `<button type="button" class="${sel.has(i) ? 'on' : ''}" data-i="${i}" aria-pressed="${sel.has(i)}"><span class="cke2">${e}</span><span class="ckl2">${l}</span></button>`).join('')}</div>
    <div><div class="cklbl">Es…</div><div class="ckchs">${[
      ['lig', 'Ligera'],
      ['cuc', 'De cuchara'],
      ['dul', 'Dulce']
    ]
      .map(([k, l]) => `<button type="button" class="ckch${tags.has(k) ? ' on' : ''}" data-k="${k}">${l}</button>`)
      .join('')}</div></div>
    <div><div class="cklbl">Dibujo</div><div class="ckemo">${CK_EMO.map(e => `<button type="button" class="${e === emo ? 'on' : ''}" data-e="${e}">${e}</button>`).join('')}</div></div></div></details>
    </div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" id="ok">${n ? 'Guardar' : 'Guardar cambios'}</button></div>`
  );
  o.querySelector('.dlg').classList.add('ckdlgf');
  const q = s => o.querySelector(s),
    lines = id =>
      q(id)
        .value.split('\n')
        .map(l => l.replace(/^\s*[-•*·]\s*/, '').trim())
        .filter(Boolean);
  const sum = () => {
    q('#cmsum').textContent = sel.size ? [...sel].map(i => ckIng(i)[2]).join(' ') : 'ningún ingrediente marcado';
  };
  const paintSel = () => {
    o.querySelectorAll('.ckings2 button').forEach(b => {
      b.classList.toggle('on', sel.has(b.dataset.i));
      b.setAttribute('aria-pressed', sel.has(b.dataset.i));
    });
    sum();
  };
  const auto = () => {
    if (tocado) return;
    sel.clear();
    ckFindIng([q('#cm2').value, ...lines('#cm6')].join('\n')).forEach(i => sel.add(i));
    paintSel();
  };
  q('#cm6').addEventListener('input', auto);
  q('#cm2').addEventListener('input', auto);
  sum();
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
        tocado = true;
        const i = b.dataset.i;
        sel.has(i) ? sel.delete(i) : sel.add(i);
        paintSel();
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
  // Rellenar con lo que se saca de un texto (lo que no venga, se deja como estaba).
  const fill = (r, msgOk, extra = '') => {
    if (r.n && (!q('#cm2').value.trim() || /^Receta de /.test(q('#cm2').value))) q('#cm2').value = cap(r.n);
    if (r.sv && !q('#cm5').value) q('#cm5').value = r.sv;
    if (r.t && !q('#cm3').value) q('#cm3').value = r.t;
    if (r.ing && r.ing.length) q('#cm6').value = r.ing.join('\n');
    if (r.st && r.st.length) q('#cm4').value = r.st.join('\n');
    auto();
    const st = q('#cmst'),
      ni = (r.ing || []).length,
      ns = (r.st || []).length;
    st.hidden = false;
    st.className = 'ckmsg ' + (ni && ns ? 'ok' : 'wa');
    st.textContent =
      ni && ns
        ? `${msgOk}: ${ni} ingrediente${ni === 1 ? '' : 's'} y ${ns} paso${ns === 1 ? '' : 's'}. Revísalo antes de guardar.`
        : ni || ns
          ? `${msgOk}: ${ni ? ni + ' ingredientes' : ns + ' pasos'}, pero ${ni ? 'no los pasos' : 'no los ingredientes'}. Complétalo tú (o mira «Texto del vídeo»).`
          : 'No he encontrado la receta escrita. Mira «Texto del vídeo» por si está ahí y apúntala tú.';
    if (extra) st.textContent = st.textContent.replace(' Revísalo antes de guardar.', '') + ' ' + extra;
  };
  const sacar = async () => {
    const url = q('#cm1').value.trim();
    if (!/^https?:\/\//i.test(url)) return toast('Pega primero el enlace (empieza por https://)');
    const b = q('#cmx'),
      st = q('#cmst');
    b.disabled = true;
    st.hidden = false;
    st.className = 'ckmsg';
    st.textContent = `Leyendo ${ckHost(url) || 'el enlace'}…`;
    try {
      const d = await ckFetchLink(url);
      if (d.url) q('#cm1').value = d.url;
      if (d.vid) Object.assign(med, { vid: String(d.vid), src: d.source });
      if (d.img && !med.img) ckShrink(d.img, setImg);
      // En inglés: se traduce al español antes de separarlo (si falla, se sigue con el original).
      let trad = '';
      const tr = async t => {
        try {
          const x = await ckTranslate(t);
          trad = 'Traducida del inglés. ';
          return x;
        } catch (e) {
          trad = `No se pudo traducir (${e.message}). `;
          return t;
        }
      };
      if (d.recipe && (d.recipe.ing || []).length) {
        const r = d.recipe;
        if (ckIsEn([r.n, ...r.ing, ...r.st].join(' '))) {
          st.textContent = 'Traduciendo del inglés…';
          [r.n, r.ing, r.st] = await Promise.all([
            tr(r.n),
            tr(r.ing.join('\n')).then(x => x.split('\n')),
            tr(r.st.join('\n')).then(x => x.split('\n'))
          ]);
        }
        const p2 = ckParseRecipe(r.st.join('\n'));
        fill(
          { n: r.n, sv: r.sv, t: r.t, ing: r.ing.filter(Boolean), st: (r.st.length ? r.st : p2.st).filter(Boolean) },
          trad + 'Receta encontrada en la web'
        );
      } else {
        let txt = d.text || (pre && pre.nota) || '';
        if (ckIsEn(txt + ' ' + (d.subs || '').slice(0, 600))) {
          st.textContent = 'Traduciendo del inglés…';
          txt = await tr(txt.replace(/ {2,}/g, '\n')); // los «dos espacios» de TikTok son saltos de línea: que no se pierdan
          if (d.subs) d.subs = await tr(d.subs.slice(0, 4000));
        }
        const r = ckParseRecipe(txt);
        if (!r.n && d.subs) r.n = ckSpeechName(d.subs); // el nombre que se dice al principio del vídeo
        if (!r.n && d.title) r.n = ckParseRecipe(d.title).n || d.title;
        if (r.tip.length) med.tip = r.tip;
        // Sin pasos escritos: se sacan de lo que se dice en el vídeo (subtítulos automáticos de TikTok).
        let extra = '';
        if (!r.st.length && d.subs) {
          r.st = ckSpeechSteps(d.subs);
          if (r.st.length) extra = 'Los pasos salen de lo que se dice en el vídeo: revísalos.';
        }
        q('#cmraw').value = [txt, d.subs ? '— Lo que se dice en el vídeo —\n' + d.subs : ''].filter(Boolean).join('\n\n');
        if (r.tip.length) extra += ` Además, ${r.tip.length} consejo${r.tip.length === 1 ? '' : 's'} que verás aparte en la receta.`;
        fill(r, `${trad}He leído ${ckHost(url) || 'la web'}`, extra.trim());
      }
    } catch (e) {
      st.className = 'ckmsg er';
      st.textContent = e.message || 'No se pudo leer el enlace';
      logErr('receta-enlace', e, ckHost(url));
      q('#cmrawd').open = true;
      // Si se compartió con texto (la descripción), se usa ese texto.
      if (pre && pre.nota && pre.nota.length > 30) fill(ckParseRecipe(pre.nota), 'He leído el texto compartido');
    } finally {
      b.disabled = false;
    }
  };
  q('#cmx').onclick = sacar;
  const setImg = src => {
    med.img = src;
    q('#cmimg').innerHTML = src ? `<img src="${src}" alt="">` : I('upload');
    q('#cmimgl').textContent = src ? 'Cambiar foto' : 'Poner foto';
    q('#cmimgx').hidden = !src;
  };
  q('#cmimgf').onchange = e => e.target.files[0] && ckShrink(e.target.files[0], setImg);
  q('#cmimgx').onclick = () => setImg('');
  // Separar lo que haya en «Texto del vídeo» (lo leído, editado, o pegado a mano).
  q('#cmsep').onclick = () => {
    const [desc, subs = ''] = q('#cmraw').value.split('— Lo que se dice en el vídeo —');
    if (!desc.trim() && !subs.trim()) return toast('Pega primero el texto de la receta');
    const r = ckParseRecipe(desc);
    let extra = '';
    if (!r.st.length && subs.trim()) {
      r.st = ckSpeechSteps(subs);
      if (r.st.length) extra = 'Los pasos salen de lo que se dice en el vídeo: revísalos.';
    }
    q('#cm6').value = '';
    q('#cm4').value = '';
    fill(r, 'He separado el texto', extra);
  };
  q('#cmtr').onclick = async () => {
    const ta = q('#cmraw');
    if (!ta.value.trim()) return toast('No hay texto que traducir');
    const b = q('#cmtr');
    b.disabled = true;
    b.textContent = 'Traduciendo…';
    try {
      ta.value = await ckTranslate(ta.value.replace('— Lo que se dice en el vídeo —', 'LO QUE SE DICE EN EL VÍDEO:'));
      ta.value = ta.value.replace(/^.*(LO QUE SE DICE EN EL V[IÍ]DEO|WHAT IS SAID IN THE VIDEO).*$/im, '— Lo que se dice en el vídeo —');
      q('#cmsep').click();
    } catch (e) {
      toast(e.message || 'No se pudo traducir');
    } finally {
      b.disabled = false;
      b.textContent = '🌐 Traducir al español';
    }
  };
  q('#cm1').onchange = () => {
    if (!q('#cm2').value.trim() && ckHost(q('#cm1').value)) q('#cm2').value = 'Receta de ' + ckHost(q('#cm1').value);
  };
  q('#ok').onclick = () => {
    const g = k => q(k).value.trim(),
      url = g('#cm1'),
      ing = lines('#cm6'),
      st = lines('#cm4').map(l => l.replace(/^\d{1,2}\s*[.)-]\s*/, '')),
      y = {
        n: cap(g('#cm2')),
        url: /^https?:\/\//i.test(url) ? url : '',
        ing,
        st,
        sv: Math.max(0, Math.min(20, Math.round(+g('#cm5') || 0))),
        t: Math.max(0, Math.round(+g('#cm3') || 0)),
        i: CK_ING.map(z => z[0]).filter(i => sel.has(i)),
        k: ['lig', 'cuc', 'dul'].filter(k => tags.has(k))
      };
    if (!y.n) return toast('Ponle un nombre');
    if (url && !y.url) return toast('El enlace debe empezar por https://');
    if (!y.i.length) {
      q('#cmpropd').open = true;
      return toast('Marca al menos un ingrediente principal, para poder proponértela');
    }
    y.e = emo || ckEmoGuess(y.n, y.i);
    Object.assign(y, med);
    for (const k of ['url', 'sv', 't', 'img', 'vid', 'src']) if (!y[k]) delete y[k];
    if (!y.tip.length) delete y.tip;
    o.remove();
    if (n) {
      const z = { id: 'm-' + id(), ...y };
      CK().mias.push(z);
      ch();
      toast('Receta guardada en «Tus recetas»');
      ckDetail(z.id);
    } else {
      const it = CK().mias.find(z => z.id === x.id);
      if (it) {
        ['url', 'sv', 't', 'nota', 'img', 'vid', 'src', 'tip'].forEach(k => delete it[k]);
        Object.assign(it, y);
      }
      ch();
      toast('Receta guardada');
      ckDetail(x.id);
    }
  };
  // Llega un enlace (compartido): se saca la receta sin tener que tocar nada.
  if (n && pre && pre.url) setTimeout(sacar, 50);
  else if (n) setTimeout(() => q('#cm1').focus(), 50);
}
