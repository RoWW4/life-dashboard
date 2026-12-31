'use strict';
/* Botones (data-a) de Salud → Entreno (vistas/entreno.js) y el reproductor guiado. Se añaden a A (acciones.js).
   Reproductor: pantalla completa con el dibujo del ejercicio, el tiempo o las repeticiones, la barra de progreso y
   los botones Ant. / Pausa / Siguiente. El tiempo sale del reloj (no de contar segundos), así que sigue bien aunque se
   cambie de app o se bloquee el móvil un rato; mientras está abierto se mantiene la pantalla encendida.
   El entreno en curso se guarda en este dispositivo (localStorage «ldb-ent-run») para poder retomarlo si se cierra:
   al volver a abrir el panel queda en pausa donde se quedó. Al terminar se guarda en S.entreno.hechos. */
const ENT_RK = 'ldb-ent-run';
let ENR = null, // entreno en curso (en memoria)
  entTk = null,
  entWake = null,
  entAC = null, // sonido (Web Audio)
  entVerUlt = null; // última rutina abierta en «Ver los ejercicios» (para volver)

/* ---------- Guardado del entreno en curso ---------- */
function entRunLeer() {
  if (ENR) return ENR;
  try {
    const r = JSON.parse(localStorage.getItem(ENT_RK));
    if (!r || !Array.isArray(r.pasos) || !r.pasos.length || Date.now() - (r.hb || 0) > 12 * 3600e3) return null;
    // Si el panel se cerró sin pausar, se para donde se quedó (último latido) y no se cuenta el tiempo cerrado.
    if (!r.pau) r.pau = Math.max(r.ini, r.hb || r.ini);
    return r;
  } catch (e) {
    return null;
  }
}
function entRunGuardar() {
  if (!ENR) return;
  ENR.hb = Date.now();
  try {
    localStorage.setItem(ENT_RK, JSON.stringify(ENR));
  } catch (e) {}
}
function entRunBorrar() {
  ENR = null;
  try {
    localStorage.removeItem(ENT_RK);
  } catch (e) {}
}

/* ---------- Sonidos suaves (se pueden quitar en el plan) ---------- */
function entSonOn() {
  if (!entCfg().son) return null;
  try {
    entAC = entAC || new (window.AudioContext || window.webkitAudioContext)();
    if (entAC.state === 'suspended') entAC.resume();
  } catch (e) {
    entAC = null;
  }
  return entAC;
}
function entPip(f = 660, d = 0.12, cuando = 0, vol = 0.18) {
  const ac = entSonOn();
  if (!ac || document.hidden) return;
  const o = ac.createOscillator(),
    g = ac.createGain(),
    t = ac.currentTime + cuando;
  o.type = 'sine';
  o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + d + 0.05);
}
// Cada sonido significa una cosa, para no tener que mirar la pantalla: pitidos cortos iguales = quedan 3, 2, 1;
// campana larga = para (fin del ejercicio o de un lado); doble pitido que sube = empieza.
const entSonEmpieza = (cuando = 0) => (entPip(660, 0.14, cuando), entPip(880, 0.2, cuando + 0.15)),
  entSonPara = () => [523, 784, 1047].forEach(f => entPip(f, 1.3, 0, 0.26)),
  entSonDescanso = () => entPip(440, 0.25),
  entSonFin = () => [523, 659, 784, 1047].forEach((f, i) => entPip(f, 0.22, i * 0.13)),
  entVibra = p => {
    try {
      if (navigator.vibrate && !document.hidden) navigator.vibrate(p);
    } catch (e) {}
  };

/* ---------- Cálculos de un paso ---------- */
const entEsEj = p => p && p.e && p.k !== 'des' && p.k !== 'prep';
const entRt = e => e.ms / (e.rc || 1); // ms por repetición del dibujo
function entValTxt(p) {
  const v = p.v;
  if (p.f === 'r') return v + ' repeticiones';
  if (p.f === 'l') return v + ' por lado';
  const t = v >= 60 ? Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0') + ' min' : v + ' s';
  return p.f === 'lt' ? t + ' por lado' : t;
}
const entReloj = s => {
  s = Math.max(0, Math.ceil(s));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
// Estado del paso actual a «el» ms de empezar: lado, repeticiones y tiempo que queda.
function entClink(cuando = 0) {
  entPip(1320, 0.12, cuando, 0.12);
  entPip(1980, 0.09, cuando, 0.06);
}

function entFase(p, el) {
  const tot = p.s * 1000,
    queda = Math.max(0, tot - el);
  if (!entEsEj(p)) return { queda };
  const e = entEj(p.e);
  if (p.f === 'l' || p.f === 'lt') {
    const lado = p.f === 'l' ? p.v * entRt(e) : p.v * 1000,
      cam = ENT_CAMBIO * 1000;
    if (el < lado)
      return { queda, lado: 1, elL: el, ladoMs: lado, rep: p.f === 'l' ? Math.min(p.v, Math.floor(el / entRt(e)) + 1) : 0, qL: lado - el };
    if (el < lado + cam) return { queda, cambio: true, qL: lado + cam - el };
    const e2 = el - lado - cam;
    return { queda, lado: 2, elL: e2, ladoMs: lado, rep: p.f === 'l' ? Math.min(p.v, Math.floor(e2 / entRt(e)) + 1) : 0, qL: lado - e2 };
  }
  if (p.f === 'r') return { queda, elL: el, rep: Math.min(p.v, Math.floor(el / entRt(e)) + 1) };
  return { queda, elL: el };
}

/* ---------- Empezar, avanzar y terminar ---------- */
function entEmpezar(tipo, d, lib) {
  const c = entCfg(),
    s =
      lib && lib.fib
        ? entFibSesion(lib.fib, entDurV || c.dur, lib.lib)
        : lib && lib.rap
          ? entRapida(lib.rap, c, lib.bajo)
          : lib
            ? entSesion('LIB', { d: TD(), ids: lib.ids, rondas: lib.r })
            : entSesion(tipo, { dur: entDurV || c.dur, d: d && d >= entLun(TD()) ? d : TD() });
  const now = Date.now();
  ENR = {
    v: 1,
    tipo,
    n: s.n,
    d: d || TD(),
    dur: s.dur,
    niv: s.niv,
    foto: s.foto,
    ...(s.rap ? { rap: s.rap } : {}),
    ...(s.fib ? { fib: s.fib } : {}),
    pasos: s.pasos,
    i: 0,
    ini: now,
    pau: 0,
    t0: now,
    pz: 0,
    act: 0,
    hechos: [],
    sal: []
  };
  entSonOn();
  entRunGuardar();
  entAbrir();
  entSonEmpieza();
}
function entAbrir() {
  if (!ENR) return;
  document.querySelectorAll('.ov').forEach(x => x.remove());
  const o = document.createElement('div');
  o.className = 'ov entov';
  o.innerHTML = `<div class="entpw" role="dialog" aria-modal="true" aria-label="Entreno guiado"><div class="entpf" id="entpf"></div><div class="entpb" id="entpb"></div><button hidden data-x="end" data-a="entpsal"></button></div>`;
  document.body.appendChild(o);
  if (typeof ovSync === 'function') ovSync();
  entPinta();
  clearInterval(entTk);
  entTk = setInterval(entTick, 250);
  entDespierto(true);
}
function entCerrar() {
  clearInterval(entTk);
  entTk = null;
  entDespierto(false);
  document.querySelectorAll('.ov.entov').forEach(x => x.remove());
}
// Pantalla encendida mientras se entrena (si el navegador lo permite).
function entDespierto(on) {
  try {
    if (on && navigator.wakeLock && !entWake)
      navigator.wakeLock.request('screen').then(
        w => {
          entWake = w;
          w.addEventListener && w.addEventListener('release', () => (entWake = null));
        },
        () => {}
      );
    if (!on && entWake) {
      entWake.release();
      entWake = null;
    }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden || !ENR || !document.querySelector('.entov')) return;
  entDespierto(true);
  entTick();
});
// Pasa al paso siguiente. auto: se acabó el tiempo (cuenta como hecho); t: cuándo acabó (para no perder segundos).
function entAvanza(auto, t) {
  if (!ENR) return;
  const now = t || Date.now(),
    p = ENR.pasos[ENR.i],
    el = now - ENR.ini;
  if (entEsEj(p)) {
    ENR.act += Math.min(el, p.s * 1000) / 1000;
    // Por repeticiones, «Hecho» siempre cuenta como hecho (cada una va a su ritmo); por tiempo, si se ha hecho al menos la mitad.
    if (auto || p.f === 'r' || p.f === 'l' || el >= p.s * 500) ENR.hechos.push(ENR.i);
    else ENR.sal.push(ENR.i);
  }
  ENR.i++;
  ENR.ini = now;
  if (ENR.i >= ENR.pasos.length) return entCompleta();
  const q = ENR.pasos[ENR.i];
  // «Cada minuto»: el descanso es lo que queda del minuto en que empezó el ejercicio.
  if (q.mto) q.s = Math.max(5, Math.round(60 - el / 1000));
  ENR._pip = null;
  if (entEsEj(p)) {
    // Acaba un ejercicio: campana larga. Si el siguiente va seguido, después suena también el de empezar.
    entSonPara();
    if (entEsEj(q)) entSonEmpieza(1.1);
    entVibra(entEsEj(q) ? [500, 300, 60, 60, 60] : 500);
  } else if (entEsEj(q)) {
    entSonEmpieza();
    entVibra([60, 60, 60]);
  } else {
    entSonDescanso();
    entVibra(120);
  }
  entRunGuardar();
  entPinta();
}
function entTick() {
  if (!ENR) return clearInterval(entTk);
  const now = Date.now();
  let n = 0;
  while (ENR && !ENR.pau && ENR.i < ENR.pasos.length && now - ENR.ini >= ENR.pasos[ENR.i].s * 1000 && n++ < 300)
    entAvanza(true, ENR.ini + ENR.pasos[ENR.i].s * 1000);
  if (!ENR || ENR.fin) return;
  entVivo();
  if (now - (ENR.hb || 0) > 4000) entRunGuardar();
}
// Partes que cambian cada cuarto de segundo (sin repintar el dibujo).
function entVivo() {
  const p = ENR.pasos[ENR.i];
  if (!p) return;
  const now = ENR.pau || Date.now(),
    el = now - ENR.ini,
    F = entFase(p, el),
    $e = id => document.getElementById(id);
  if (!$e('entpbig')) return;
  const tr = (now - ENR.t0 - ENR.pz) / 1000;
  $e('entptr').textContent = entReloj(tr);
  let big,
    sub = '';
  if (F.cambio) {
    big = entReloj(F.qL / 1000);
    sub = 'Cambia de lado';
  } else if (entEsEj(p) && (p.f === 'r' || p.f === 'l')) {
    big = `${F.rep}<small>/${p.v}</small>`;
    sub =
      p.f === 'l'
        ? `Lado ${F.lado} de 2 · Todas con el mismo lado`
        : p.k === 'pri' && p.r > 1
          ? 'Acaba notando que solo podrías hacer 1-3 más'
          : 'Sigue el ritmo del dibujo';
  } else {
    big = entReloj((F.lado ? F.qL : F.queda) / 1000);
    sub = F.lado ? `Lado ${F.lado} de 2` : '';
  }
  if ($e('entpbig').innerHTML !== big) $e('entpbig').innerHTML = big;
  $e('entpsub').textContent = sub;
  $e('entpsub').classList.toggle('cam', !!F.cambio);
  const pr = $e('entppr');
  if (pr) pr.style.width = Math.min(100, (el / (p.s * 1000)) * 100) + '%';
  // Dibujo: quieto en el cambio de lado y en pausa; al empezar cada lado, las repeticiones van con la cuenta.
  const svg = document.querySelector('#entpf svg.edsvg');
  if (svg && svg._ej) {
    svg._pausa = !!ENR.pau || !!F.cambio;
    const fase = F.cambio ? 'c' : F.lado || 0;
    const t0 = performance.now() - (F.elL || 0);
    if (svg._fase !== fase || (F.elL != null && !svg._pausa && Math.abs(svg._t0 - t0) > 60)) {
      svg._fase = fase;
      svg._t0 = t0;
    }
  }
  // «Clink» justo al terminar cada repetición (cuando el dibujo vuelve a la postura del principio), para seguir
  // el ritmo sin mirar la pantalla. Se programa con el reloj del audio para que caiga en el momento exacto.
  if (!ENR.pau && entEsEj(p) && F.rep && F.rep < p.v && (p.f === 'r' || p.f === 'l')) {
    const rt = entRt(entEj(p.e)),
      falta = rt - (F.elL % rt),
      k = ENR.i + '-' + (F.lado || 0) + '-' + F.rep;
    if (falta <= 400 && ENR._rk !== k) {
      ENR._rk = k;
      entClink(falta / 1000);
    }
  }
  // Ejercicios por lados: campana al acabar el primero (toca cambiar) y doble pitido al empezar el segundo.
  const fs = ENR.i + '-' + fase0(F);
  if (!ENR.pau && ENR._fs !== fs) {
    if (ENR._fs === ENR.i + '-1' && F.cambio) {
      entSonPara();
      entVibra(500);
    } else if (F.lado === 2 && String(ENR._fs).startsWith(ENR.i + '-')) {
      entSonEmpieza();
      entVibra([60, 60, 60]);
    }
    ENR._fs = fs;
  }
  // Pitidos de los 3 últimos segundos (en los pasos por tiempo, en cada lado y en los descansos).
  const qs = Math.ceil((F.cambio || F.lado ? F.qL : F.queda) / 1000);
  if (!ENR.pau && qs <= 3 && qs >= 1 && ENR._pip !== qs + '' + fase0(F) && !(entEsEj(p) && (p.f === 'r' || (p.f === 'l' && !F.cambio)))) {
    ENR._pip = qs + '' + fase0(F);
    entPip(600, 0.09);
  }
}
const fase0 = F => (F.cambio ? 'c' : F.lado || 0);

/* ---------- Pintar el reproductor ---------- */
function entPinta() {
  const pf = document.getElementById('entpf'),
    pb = document.getElementById('entpb');
  if (!pf || !ENR) return;
  if (ENR.fin) return entPintaFin();
  const p = ENR.pasos[ENR.i],
    esEj = entEsEj(p),
    e = p.e ? entEj(p.e) : null,
    ejs = ENR.pasos.map((x, j) => [x, j]).filter(([x]) => entEsEj(x)),
    pos = ejs.findIndex(([, j]) => j >= ENR.i),
    quedan = ejs.filter(([, j]) => j > ENR.i || (j === ENR.i && esEj)).length,
    sig = ENR.pasos.slice(ENR.i + 1).find(entEsEj),
    se = sig ? entEj(sig.e) : null;
  const fases = { prep: 'Prepárate', cal: 'Calentamiento', est: 'Estiramientos', des: 'Descanso' },
    tag = p.k === 'pri' ? (p.rs > 1 ? `${ENR.fib ? 'Serie' : 'Ronda'} ${p.r} de ${p.rs}` : 'Entreno') : p.k === 'prep' ? '' : fases[p.k];
  const media =
    e && e.vid && esEj
      ? `<video class="entvid" src="${esc(e.vid)}" autoplay loop muted playsinline></video>`
      : edCaja(esEj ? '' : 'entdes', e ? ` data-e="${esc(e.id)}"` : '');
  pf.className = 'entpf' + (esEj ? '' : ' des');
  pf.parentNode.classList.toggle('entdesw', p.k === 'des');
  pf.innerHTML = `${media}<button class="entpx" data-a="entpx" aria-label="Salir del entreno">${I('x')}</button>${tag ? `<span class="entptag">${tag}${esEj ? ` · ${pos + 1} de ${ejs.length}` : ''}</span>` : ''}<button class="entpson${entCfg().son ? '' : ' off'}" data-a="entpson" aria-label="${entCfg().son ? 'Quitar los sonidos' : 'Poner los sonidos'}" aria-pressed="${!!entCfg().son}" title="${entCfg().son ? 'Sonidos puestos' : 'Sonidos quitados'}">${I('bell')}</button>`;
  const svg = pf.querySelector('svg.edsvg');
  if (svg && e) {
    edAnima(svg, e, { ...(e.op || {}) });
    svg._fase = null;
  }
  const barra = ejs
    .map(([, j]) => `<i class="${j < ENR.i ? (ENR.sal.includes(j) ? 'sal' : 'ok') : j === ENR.i ? 'on' : ''}"></i>`)
    .join('');
  const nom = p.k === 'prep' ? 'Prepárate' : p.k === 'des' ? p.txt || 'Descansa' : e.n,
    como =
      p.k === 'prep' || p.k === 'des'
        ? (e ? `A continuación: <b>${esc(e.n)}</b> · ${entValTxt(sig || p)}${e.fib && sig && sig.suave ? ' · Serie suave' : ''}` : '') +
          (p.k === 'prep' ? entMatHTML(entMaterial(ENR.pasos.filter(entEsEj).map(x => x.e))) : '')
        : esc(e.c),
    val = esEj ? `<div class="entpval">${entValTxt(p)}${p.suave ? ' · Serie suave para calentar' : ''}</div>` : '',
    // Con Fibra: cómo se monta (solo antes de cada ejercicio) y cuántas gomas; se pueden cambiar en el momento.
    suave = esEj ? p.suave : sig && sig.suave,
    ant = ENR.pasos.slice(0, ENR.i).reverse().find(entEsEj),
    gom =
      e && e.fib
        ? (!esEj && (!ant || ant.e !== e.id)
            ? `<div class="entpmon">${I('settings', 'sm')}<span><b>Montaje:</b> ${ENT_MON[e.mon]}. ${esc(e.ini)}</span></div>`
            : '') +
          (suave
            ? `<div class="entpmon"><span>${entGom(e.id) > 1 ? 'Pon solo la mitad' : 'Sin forzar'}: <b>${entGomTxt(e, Math.ceil(entGom(e.id) / 2))}</b></span></div>`
            : entGomHTML(e))
        : '';
  const bts = esEj
    ? `<button class="entpb1" data-a="entpant" ${pos <= 0 ? 'disabled' : ''}>ANT.</button><button class="entpb2" data-a="entppp" aria-label="${ENR.pau ? 'Seguir' : 'Pausa'}">${I(ENR.pau ? 'play' : 'pause', 'fill')}</button><button class="entpb3" data-a="entpsig">${p.f === 'r' || p.f === 'l' ? 'HECHO' : 'SIGUIENTE'}</button>`
    : `<button class="entpb1" data-a="entpmas">+20 s</button><button class="entpb2" data-a="entppp" aria-label="${ENR.pau ? 'Seguir' : 'Pausa'}">${I(ENR.pau ? 'play' : 'pause', 'fill')}</button><button class="entpb3" data-a="entpsig">SALTAR</button>`;
  pb.innerHTML = `<div class="entpbar">${barra}</div>
    <div class="entpn">${esc(nom)}</div>${esEj ? `<div class="entz">${e.g.map(entChipG).join('')}</div>` : ''}${val}<div class="entpc">${como}</div>${gom}
    <div class="entpt"><div><b id="entptr">0:00</b><small>Transcurrido</small></div><div class="entpbig" id="entpbig"></div><div class="r"><b>${quedan}</b><small>${quedan === 1 ? 'Queda' : 'Quedan'}</small></div></div>
    <div class="entpsub" id="entpsub"></div><div class="entpprog"><i id="entppr"></i></div>
    <div class="entpbt">${bts}</div>
    ${esEj ? `<button class="link mu entpdesc" data-a="entpdes">${I('timer', 'sm')} Necesito un descanso</button>` : ''}
    ${se && esEj ? `<div class="entpsig">${edCaja('mini', ` data-ej="${esc(se.id)}" data-quieto`)}<div><small>A continuación</small><b>${esc(se.n)}</b><small>${entValTxt(sig)}</small></div></div>` : ''}
    ${ENR.pau ? '<div class="entpp">En pausa</div>' : ''}
    <div class="entpmenu" id="entpmenu" hidden></div>`;
  edVivos(pb);
  entVivo();
}
function entPintaFin() {
  document.querySelector('.entpw')?.classList.remove('entdesw');
  const pf = document.getElementById('entpf'),
    pb = document.getElementById('entpb'),
    h = ENR.fin,
    sem = entSemana(entLun(TD()));
  pf.className = 'entpf fin';
  pf.innerHTML = `<div class="entfinc"><div class="entfinok">${I('check')}</div><b>${h.ok ? '¡Entreno completado!' : 'Entreno guardado'}</b><span>${esc(entNom(h))}</span></div>`;
  pb.innerHTML = `<div class="entsts fin"><div class="entst"><b>${entMin(h.seg)}</b><span>Minutos</span></div><div class="entst"><b>${entNumEj(h)}</b><span>${entNumEj(h) === 1 ? 'Ejercicio' : 'Ejercicios'}</span></div>${sem.plan.length ? `<div class="entst"><b>${sem.hechos}/${sem.plan.length}</b><span>Esta semana</span></div>` : ''}</div>
    <div class="entz">${(h.g || [])
      .filter(g => ENT_G[g])
      .map(entChipG)
      .join('')}</div>
    ${entQueTalHTML(h)}
    <p class="mu entfint">${h.ok && h.rap ? 'Ya está apuntado en tu calendario. Es un extra: tu plan de la semana sigue igual.' : h.ok ? 'Ya está apuntado en tu calendario y cuenta para tu objetivo de la semana.' : 'Se ha guardado y cuenta en Actividad con el tiempo que has entrenado, pero no para tu objetivo de la semana.'}</p>
    <button class="entgo" data-a="entpok">HECHO</button>`;
}
// «¿Qué tal?» al acabar: cómo le ha parecido y si ha tenido alguna molestia; y, si toca, la propuesta de ajustar.
function entQueTalHTML(h) {
  const b = (k, t) =>
      `<button class="${h.sen === k ? 'on' : ''}" data-a="entsen" data-i="${k}" aria-pressed="${h.sen === k}">${t}</button>`,
    sg = h.ok ? entSugAj() : 0,
    c = entCfg(),
    sube = c.aj < 2 ? 'Subir un poco' : 'Pasar a ' + ENT_NIV[c.niv].toLowerCase(),
    baja = c.aj > -2 ? 'Bajar un poco' : 'Pasar a ' + ENT_NIV[c.niv - 2].toLowerCase();
  return `<div class="entqt"><b>¿Qué tal?</b><div class="seg entqts" role="group" aria-label="¿Qué tal?">${Object.entries(ENT_SEN)
    .map(([k, t]) => b(k, t))
    .join('')}</div>
    <button class="entmol${h.mol ? ' on' : ''}" data-a="entmol" aria-pressed="${!!h.mol}">${I(h.mol ? 'check' : 'plus', 'sm')} He notado alguna molestia</button>
    ${h.mol ? '<div class="entnota">Si es un dolor fuerte o no se pasa, para ese ejercicio y consúltalo con un profesional. Puedes cambiarlo o quitarlo desde su ficha.</div>' : ''}
    ${
      sg
        ? `<div class="entsug"><span>${sg > 0 ? 'Los últimos 3 entrenos te han parecido fáciles. ¿Subimos un poco la intensidad?' : 'Los últimos 3 entrenos te han parecido duros. ¿Bajamos un poco la intensidad?'}</span><div><button class="entsugb" data-a="entaj" data-i="0">Así está bien</button><button class="entsugb pri" data-a="entaj" data-i="${sg}">${sg > 0 ? sube : baja}</button></div></div>`
        : ''
    }</div>`;
}
// El entreno recién guardado (para apuntar cómo ha ido).
const entFinH = () => ENR && ENR.fin && entHechos().find(h => h.id === ENR.fin.id);
// Detalle por ejercicio para poder ver la evolución: {id: [forma, cantidad por serie, series hechas, series previstas]}
// (forma: r repeticiones, l repeticiones por lado, t segundos, lt segundos por lado).
function entDetalle() {
  const det = {};
  ENR.pasos.forEach((p, j) => {
    if (!entEsEj(p) || p.k !== 'pri') return;
    const x = (det[p.e] = det[p.e] || [p.f, p.v, 0, 0]);
    x[3]++;
    if (ENR.hechos.includes(j)) x[2]++;
  });
  return det;
}
// Guarda el entreno (ok = completo) y enseña la pantalla final.
function entGuardar(ok) {
  if (!ENR) return;
  const done = [...new Set(ENR.hechos)].map(j => ENR.pasos[j]).filter(entEsEj),
    g = [...new Set(done.filter(p => !ENR.fib || p.k === 'pri').flatMap(p => (entEj(p.e) || {}).g || []))],
    fin = ENR.pau || Date.now(),
    h = {
      id: id(),
      d: TD(),
      at: new Date(ENR.t0).toISOString(),
      fin: new Date(fin).toISOString(),
      tipo: ENR.tipo,
      n: ENR.n,
      seg: Math.round((fin - ENR.t0 - ENR.pz) / 1000),
      ej: done.length,
      g,
      niv: ENR.niv,
      dur: ENR.dur,
      ok: !!ok,
      ...(ENR.rap ? { rap: ENR.rap } : {}),
      ...(ENR.fib
        ? { fib: ENR.fib, gom: Object.fromEntries(done.filter(p => p.k === 'pri' && entEj(p.e).fib).map(p => [p.e, entGom(p.e)])) }
        : {}),
      det: entDetalle()
    };
  entDatos().hechos.push(h);
  save();
  try {
    localStorage.removeItem(ENT_RK);
  } catch (e) {}
  ENR.fin = h;
  if (typeof HLE !== 'undefined' && HLE) entUnir();
  entPinta();
}
// Cuenta como entreno completo si se ha hecho al menos el 60 % del bloque principal (sin saltarlo).
const entBastante = () =>
  ENR.pasos.filter((p, j) => p.k === 'pri' && ENR.hechos.includes(j)).length >= ENR.pasos.filter(p => p.k === 'pri').length * 0.6;
function entCompleta() {
  ENR.i = ENR.pasos.length - 1;
  if (!ENR.hechos.length) {
    // Todo saltado: no se guarda nada.
    entRunBorrar();
    entCerrar();
    render();
    return toast('No se ha guardado: no has hecho ningún ejercicio');
  }
  entSonFin();
  entVibra([100, 60, 100, 60, 200]);
  entGuardar(entBastante());
}

/* ---------- Ventanas ---------- */
// Lista de ejercicios de una rutina (al tocar «Ver los ejercicios» o un día de la semana).
function entVer(tipo, d) {
  entVerUlt = tipo + '|' + d;
  const c = entCfg(),
    s = entSesion(tipo, { dur: entDurV || c.dur, d }),
    R = ENT_R[tipo],
    lun = entLun(TD()),
    plan = d >= lun ? entPlan(entLun(d)).find(p => p.d === d) : null;
  const fila = p =>
    `<li class="entejr" data-a="entej" data-i="${p.e}|${tipo}|${d}|l" role="button" tabindex="0">${entThumb(p.e)}<div><b>${esc(entEj(p.e).n)}${p.fijo ? ' <span class="chip" title="Se repite las 4 semanas del bloque para ver cómo progresas">Base</span>' : ''}</b>${entQueHTML(p.e)}<small>${entValTxt(p)}</small></div>${I('chevron-right', 'sm')}</li>`;
  const grupo = (t, L) => (L.length ? `<div class="entsec">${t}</div><ul class="entejs">${L.map(fila).join('')}</ul>` : '');
  const cal = s.pasos.filter(p => p.k === 'cal'),
    pri = s.pasos.filter(p => p.k === 'pri' && p.r === 1),
    est = s.pasos.filter(p => p.k === 'est');
  const cambiar = plan
    ? `<label class="entcam">Cambiar la rutina de este día<select data-a="entcam" data-i="${d}">${Object.entries(ENT_R)
        .map(([k, r]) => `<option value="${k}"${k === tipo ? ' selected' : ''}>${r.n}</option>`)
        .join('')}</select></label>`
    : '';
  const o =
    modal(`<div class="entverh"><h3>${I(R.ic)} ${esc(R.n)}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="mu">${plan ? cap(entCuando(d)) + ' · ' : ''}${s.min} min · ${s.nEj} ejercicios${s.rondas > 1 ? ' × ' + s.rondas + ' rondas' : ''} · ${ENT_NIV[c.niv - 1]}</div>
    <div class="entz">${s.g.map(entChipG).join('')}</div>${entMatHTML(s.mat)}
    ${grupo('Calentamiento', cal)}${grupo('Ejercicios' + (s.rondas > 1 ? ' · ' + s.rondas + ' rondas' : ''), pri)}${grupo('Estiramientos', est)}
    <div class="mu entnota">Descansos de ${ENT_SERIE[c.niv - 1].d} s entre ejercicios${s.rondas > 1 ? ' y de ' + ENT_SERIE[c.niv - 1].dr + ' s entre rondas' : ''}. Toca un ejercicio para ver cómo se hace.</div>${R.suave ? '' : `<div class="enttips"><b>El esfuerzo es lo que más cuenta</b><p>Acaba cada serie notando que solo podrías hacer 1-3 repeticiones más. Si te sobran muchas, cambia a una versión más difícil desde la ficha del ejercicio o, si llevas mancuerna, sube el peso.</p></div>`}
    ${cambiar}<div class="acts">${plan ? entMovBtn(d, 'btn ghost', 'Mover') : ''}<span class="sp"></span><button class="btn ghost" data-close>Cerrar</button><button class="btn" data-a="entgo" data-i="${tipo}|${d}">${I('play', 'fill')} Empezar</button></div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Lista de sesiones de un grupo (HIIT y cardio, o rápidas).
function entRapLista(g) {
  const G = ENT_RAPG[g];
  if (!G) return;
  const o = modal(`<div class="entverh"><h3>${I(G.ic)} ${G.n}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="mu">${G.s}</div><ul class="entejs">${Object.keys(ENT_RAP).filter(G.f).map(entRapFila).join('')}</ul>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Sesión rápida: qué ejercicios trae y empezar.
let entRapBajo = null; // sin saltos en las sesiones rápidas (null: lo del plan)
function entRapVer(k) {
  const c = entCfg(),
    bajo = entRapBajo ?? !!c.bajo,
    s = entRapida(k, c, bajo);
  if (!s) return;
  const R = ENT_RAP[k],
    salta = entRapida(k, c, false).pasos.some(p => p.e && entEj(p.e).imp),
    av = R.hi === 1 ? entHiitAviso() : '',
    L = s.pasos.filter(p => p.k === 'pri' && p.r === 1),
    des = s.pasos.find(p => p.k === 'des');
  const o =
    modal(`<div class="entverh"><h3>${I(ENT_RAP[k].ic)} ${esc(s.n)}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="mu">${esc(s.sub)} · ${s.min} min · ${s.nEj} ejercicios${s.rondas > 1 ? ' × ' + s.rondas + ' rondas' : ''}${des && !R.hi ? ` · Descansos de ${des.s} s` : ''}</div>
    ${R.como ? `<p class="entcomo">${esc(R.como)}${s.pasos.some(p => p.k === 'cal') ? ' Incluye un calentamiento corto.' : ''}</p>` : ''}${av ? `<div class="entnota">${av}</div>` : ''}
    ${
      salta
        ? `<div class="seg entseg entsalt" role="group" aria-label="Saltos">${[
            ['', 'Con saltos'],
            ['1', 'Sin saltos']
          ]
            .map(
              ([v, t]) =>
                `<button class="${!!v === bajo ? 'on' : ''}" data-a="entrapb" data-i="${k}|${v}" aria-pressed="${!!v === bajo}">${t}</button>`
            )
            .join('')}</div>`
        : ''
    }
    <div class="entz">${s.g.map(entChipG).join('')}</div>${entMatHTML(s.mat)}
    <ul class="entejs">${L.map(p => `<li class="entejr" data-a="entej" data-i="${p.e}|||r${k}" role="button" tabindex="0">${entThumb(p.e)}<div><b>${esc(entEj(p.e).n)}</b>${entQueHTML(p.e)}<small>${entValTxt(p)}</small></div>${I('chevron-right', 'sm')}</li>`).join('')}</ul>
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-a="entrapl" data-i="${R.hi ? 'hi' : 'ra'}">${I('chevron-left', 'sm')} Volver</button><button class="btn" data-a="entrapgo" data-i="${k}">${I('play', 'fill')} Empezar</button></div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Ficha de un ejercicio: dibujo en movimiento, cómo se hace, zonas, «Cambiar» (solo en ese entreno) y «Quitar siempre».
// «x» es el entreno del que viene ({tipo, d, lista}), si lo hay.
let entFichaX = null;
function entFicha(idE, x = entFichaX) {
  const e = entEj(idE),
    c = entCfg(),
    q = c.quitar.includes(idE);
  if (!e) return;
  if (e.fib) return entFibFicha(e);
  entFichaX = x;
  const alt = e.alt ? entEj(e.alt) : null,
    dif = entMasDificil(idE, c),
    ctx = x ? `${idE}|${x.tipo}|${x.d}|${x.lista ? 'l' : ''}` : '';
  const o =
    modal(`<div class="entfig entfigm">${edCaja('', ` data-ej="${e.id}"`)}<button class="entfx" data-close aria-label="Cerrar" title="Cerrar">${I('x')}</button></div>
    <h3>${esc(e.n)}</h3><p>${esc(e.c)}</p>
    <div class="entz">${e.g.map(entChipG).join('')}<span class="chip">${ENT_NIV[e.niv - 1]}</span>${e.mat ? `<span class="chip">${e.mat === 'manc' ? 'Mancuernas' : 'Banda elástica'}</span>` : ''}${e.imp ? '<span class="chip">Con saltos</span>' : ''}</div>
    ${entMusHTML(e.id)}
    ${e.f === 'l' || e.f === 'lt' ? `<p class="mu">${I('repeat', 'sm')} Primero ${e.f === 'l' ? 'todas las repeticiones' : 'todo el tiempo'} con un lado y luego con el otro: el entreno te avisa cuando toca cambiar.</p>` : ''}
    ${alt ? `<p class="mu">Sin saltos, se cambia por <b>${esc(alt.n)}</b>.</p>` : ''}
    ${
      entTips(e).length
        ? `<div class="enttips"><b>Fíjate en</b><ul>${entTips(e)
            .map(t => `<li>${esc(t)}</li>`)
            .join('')}</ul></div>`
        : ''
    }
    ${dif && !q ? `<div class="entdif2"><span>¿Se te queda corto? Prueba <b>${esc(dif.n.toLowerCase())}</b>.</span>${x && x.tipo ? `<button class="btn ghost" data-a="entpon" data-i="${idE}|${dif.id}|${x.tipo}|${x.d}|${x.lista ? 'l' : ''}">Usar hoy</button>` : `<button class="btn ghost" data-a="entej" data-i="${dif.id}|||${x && x.bib ? 'b' : ''}">Ver</button>`}</div>` : ''}
    ${entUltimasHTML(idE)}
    <p class="mu entnota">${x && x.tipo && !q ? '«Cambiar» lo sustituye solo en este entreno; «Quitar siempre» hace que no vuelva a salir. ' : ''}Si notas dolor o molestias, para. Si tienes alguna lesión o duda, consulta antes con un profesional.</p>
    <div class="acts">${x && x.lista ? `<button class="btn ghost" data-a="entver" data-i="${x.tipo}|${x.d}">${I('chevron-left', 'sm')} Volver</button>` : x && x.rap ? `<button class="btn ghost" data-a="entrap" data-i="${x.rap}">${I('chevron-left', 'sm')} Volver</button>` : x && x.bib ? `<button class="btn ghost" data-a="entbib">${I('chevron-left', 'sm')} Volver</button>` : ''}<span class="sp"></span><button class="btn ghost" data-a="entquita" data-i="${e.id}">${q ? 'Volver a incluirlo' : 'Quitar siempre'}</button>${x && x.tipo && !q ? `<button class="btn" data-a="entotros" data-i="${ctx}">${I('shuffle', 'sm')} Cambiar</button>` : ''}</div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Ficha de un ejercicio con Fibra: cómo se monta, cómo se hace, gomas (se guardan) y las últimas veces.
function entFibFicha(e) {
  const H = entHechos()
    .filter(h => h.gom && h.gom[e.id] && h.det && h.det[e.id])
    .sort((a, b) => (a.at || a.d).localeCompare(b.at || b.d))
    .slice(-3)
    .reverse();
  const o =
    modal(`<div class="entfig entfigm">${edCaja('', ` data-ej="${e.id}"`)}<button class="entfx" data-close aria-label="Cerrar" title="Cerrar">${I('x')}</button></div>
    <h3>${esc(e.n)}</h3><p>${esc(e.c)}</p>
    <div class="entz">${e.g.map(entChipG).join('')}<span class="chip">Con Fibra</span>${e.niv === 3 ? '<span class="chip">Avanzado</span>' : ''}</div>
    <div class="entsec">Gomas</div>${entGomHTML(e)}
    <p class="mu entnota">Las adecuadas son con las que acabas la serie notando que podrías hacer 2 o 3 más. Los kg son aproximados, con la goma estirada del todo.</p>
    ${H.length ? `<p class="mu entult">${I('trending-up', 'sm')} ${H.map(h => `${fdc(h.d)}: ${h.det[e.id][2]} × ${h.det[e.id][1]} con ${entGomTxt(e, h.gom[e.id])}`).join(' · ')}</p>` : ''}
    ${entMusHTML(e.id)}
    <div class="enttips"><b>Cómo se monta</b><p>${ENT_MON[e.mon]}. ${esc(e.ini)}</p></div>
    <div class="enttips"><b>Fíjate en</b><p>${esc(e.ojo)}</p>${e.mon[0] === 'P' ? '<p>Antes de empezar, revisa que la puerta esté bien cerrada y prueba la correa con tirones suaves.</p>' : ''}${e.sv ? '<p>Es compatible con el equipo, pero no se ve en los vídeos de la marca.</p>' : ''}</div>
    ${e.f === 'l' ? `<p class="mu">${I('repeat', 'sm')} Primero todas las repeticiones con un lado y luego con el otro: el entreno te avisa cuando toca cambiar.</p>` : ''}
    <p class="mu entnota">Si notas dolor o molestias, para. Si tienes alguna lesión o duda, consulta antes con un profesional.</p>
    <div class="acts"><span class="sp"></span><button class="btn" data-close>Listo</button></div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Todos los ejercicios con Fibra: primero los de la plataforma y después los que necesitan una puerta.
function entFibLista() {
  const fila = e =>
      `<li class="entejr" data-a="entej" data-i="${e.id}" role="button" tabindex="0">${entThumb(e.id)}<div><b>${esc(e.n)}${e.niv === 3 ? ' <span class="chip">Avanzado</span>' : ''}</b>${entQueHTML(e.id)}</div>${I('chevron-right', 'sm')}</li>`,
    grupo = (t, L) =>
      `<div class="entsec">${t} · ${L.length}</div><ul class="entejs">${L.sort((a, b) => a.n.localeCompare(b.n, 'es'))
        .map(fila)
        .join('')}</ul>`,
    puerta = e => e.mon[0] === 'P';
  const o =
    modal(`<div class="entverh"><h3>${I('book-open')} Ejercicios con Fibra</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    ${grupo(
      'Con la plataforma',
      ENT_FIB.filter(e => !puerta(e))
    )}${grupo('Con una puerta', ENT_FIB.filter(puerta))}`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Las últimas veces que se hizo un ejercicio (para ver si se va a más).
function entUltimasHTML(idE) {
  const H = entHistEj(idE).slice(-5);
  if (!H.length) return '';
  return `<p class="mu entult">${I('trending-up', 'sm')} Tus últimas veces: ${H.map(
    x =>
      `<span title="${+x.d.slice(8)}/${+x.d.slice(5, 7)}${x.ok ? '' : ' · Sin completar todas las series'}">${x.v}${x.ok ? '' : '*'}</span>`
  ).join(' · ')}${entUd(H[H.length - 1].f)}${H.some(x => !x.ok) ? ' <small>(* sin completar todas las series)</small>' : ''}</p>`;
}
// Biblioteca: todos los ejercicios, con filtros por zona, nivel y material. Al tocar uno se abre su ficha.
let entBibF = { g: '', n: 0, sm: false };
function entBibLista() {
  const c = entCfg(),
    L = ENT_EJ.filter(
      e =>
        (!entBibF.g || e.g.includes(entBibF.g)) &&
        (!entBibF.n || e.niv === entBibF.n) &&
        (!entBibF.sm || !e.mat) &&
        !(e.fase.includes('est') && !e.fase.includes('pri') && entBibF.g !== 'mov')
    ).sort((a, b) => a.niv - b.niv || a.n.localeCompare(b.n, 'es'));
  const fila = x =>
    `<li class="entejr" data-a="entej" data-i="${x.id}|||b" role="button" tabindex="0">${entThumb(x.id)}<div><b>${esc(x.n)}${c.quitar.includes(x.id) ? ' <span class="chip">Quitado</span>' : ''}</b>${entQueHTML(x.id)}<small>${ENT_NIV[x.niv - 1]}${x.mat ? ' · ' + (x.mat === 'manc' ? 'Mancuernas' : 'Banda') : ''}</small></div>${I('chevron-right', 'sm')}</li>`;
  return L.length
    ? `<p class="mu entbibn">${L.length} ${L.length === 1 ? 'ejercicio' : 'ejercicios'}</p><ul class="entejs">${L.map(fila).join('')}</ul>`
    : '<p class="mu">No hay ejercicios con estos filtros.</p>';
}
function entBiblioteca() {
  const ch = (a, i, on, t) => `<button class="chip${on ? ' on' : ''}" data-a="${a}" data-i="${i}" aria-pressed="${on}">${t}</button>`;
  const o =
    modal(`<div class="entverh"><h3>${I('book-open')} Ejercicios</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="entbibf">${ch('entbibg', '', !entBibF.g, 'Todas las zonas')}${Object.keys(ENT_G)
      .map(g => ch('entbibg', g, entBibF.g === g, ENT_G[g][0]))
      .join('')}</div>
    <div class="entbibf">${ch('entbibn', 0, !entBibF.n, 'Todos los niveles')}${ENT_NIV.map((n, i) => ch('entbibn', i + 1, entBibF.n === i + 1, n)).join('')}${ch('entbibm', '', entBibF.sm, 'Sin material')}</div>
    <div id="entbibl">${entBibLista()}</div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Entreno libre: elige ella los ejercicios (en el orden en que los toca) y las rondas.
// Con Fibra (entLibF) es la misma ventana con sus ejercicios y series en vez de rondas; cada una recuerda lo suyo.
let entLib = null,
  entLibF = false,
  entLibG = '';
const entLibClave = () => (entLibF ? 'fibl' : 'lib');
function entLibre() {
  if (!entLib) {
    const u = (S.entreno || {})[entLibClave()];
    entLib = {
      ids: (u && Array.isArray(u.ids) ? u.ids : []).filter(x => entEj(x) && !!entEj(x).fib === entLibF),
      r: (u && +u.r) || (entLibF ? 3 : 2)
    };
  }
  const c = entCfg(),
    sel = entLib.ids,
    puerta = e => (entLibF && e.mon[0] === 'P' ? 1 : 0),
    L = (
      entLibF
        ? ENT_FIB.filter(e => !entLibG || e.g.includes(entLibG))
        : ENT_EJ.filter(
            e => e.fase.includes('pri') && (!entLibG || e.g.includes(entLibG)) && (!e.mat || c.mat[e.mat]) && !(c.bajo && e.imp)
          )
    ).sort((a, b) => puerta(a) - puerta(b) || a.niv - b.niv || a.n.localeCompare(b.n, 'es')),
    s = !sel.length ? null : entLibF ? entFibSesion('LIB', 0, entLib) : entSesion('LIB', { ids: sel, rondas: entLib.r }),
    ch = (a, i, on, t) => `<button class="chip${on ? ' on' : ''}" data-a="${a}" data-i="${i}" aria-pressed="${on}">${t}</button>`;
  const fila = x => {
    const k = sel.indexOf(x.id);
    return `<li class="entejr entlibr${k >= 0 ? ' on' : ''}" data-a="entlibt" data-i="${x.id}" role="button" tabindex="0" aria-pressed="${k >= 0}">${entThumb(x.id)}<div><b>${esc(x.n)}</b>${entQueHTML(x.id)}<small>${entLibF ? (puerta(x) ? 'Con puerta' : entGomTxt(x)) : ENT_NIV[x.niv - 1]}</small></div><span class="entlibk">${k >= 0 ? k + 1 : I('plus', 'sm')}</span></li>`;
  };
  const o =
    modal(`<div class="entverh"><h3>${I('list-checks')} Entreno libre${entLibF ? ' con Fibra' : ''}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <p class="mu">Toca los ejercicios en el orden en que quieras hacerlos. ${entLibF ? 'Si juntas los que se montan igual, cambiarás menos el equipo.' : 'Las cantidades van según tu nivel.'}</p>
    <div class="entbibf">${ch('entlibg', '', !entLibG, 'Todas las zonas')}${Object.keys(ENT_G)
      .filter(g => g !== 'mov')
      .map(g => ch('entlibg', g, entLibG === g, ENT_G[g][0]))
      .join('')}</div>
    <ul class="entejs entlibl">${L.map(fila).join('')}</ul>
    <div class="entlibb">${entVistazoHTML(sel)}<div class="entlibn"><div class="entfl">${entLibF ? 'Series' : 'Rondas'}</div><div class="seg entseg">${(entLibF
      ? [2, 3, 4]
      : [1, 2, 3]
    )
      .map(r => `<button type="button" class="${entLib.r === r ? 'on' : ''}" data-a="entlibr" data-i="${r}">${r}</button>`)
      .join('')}</div></div>
      <div class="mu entlibres">${s ? `${sel.length} ${sel.length === 1 ? 'ejercicio' : 'ejercicios'} · Unos ${s.min} min${s.mat.length ? ' · Necesitas: ' + esc(s.mat.join(', ').toLowerCase()) : ''}` : 'Elige al menos un ejercicio'}</div>
      <div class="acts">${sel.length ? `<button class="btn ghost" data-a="entlibx">Vaciar</button>` : ''}<span class="sp"></span><button class="btn" data-a="entlibgo"${sel.length ? '' : ' disabled'}>${I('play', 'sm')} Empezar</button></div></div>`);
  o.querySelector('.dlg').classList.add('entdlg', 'entlibd');
  edVivos(o);
}
// Lista para elegir el ejercicio que sustituye a otro en un entreno.
function entOtrosVentana(i) {
  const [idE, tipo, d, l] = i.split('|'),
    e = entEj(idE),
    L = entOtros(idE, tipo, d, entDurV || entCfg().dur);
  const fila = x =>
    `<li class="entejr" data-a="entpon" data-i="${idE}|${x.id}|${tipo}|${d}|${l}" role="button" tabindex="0">${entThumb(x.id)}<div><b>${esc(x.n)}</b>${entQueHTML(x.id)}</div>${I('chevron-right', 'sm')}</li>`;
  const o =
    modal(`<div class="entverh"><h3>Cambiar ${esc(e.n.toLowerCase())}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <p class="mu">Ejercicios del mismo tipo que no están ya en este entreno. El cambio es solo para este día.</p>
    ${L.length ? `<ul class="entejs">${L.map(fila).join('')}</ul>` : '<p class="mu">No hay otros ejercicios de este tipo con tu nivel y tu material.</p>'}
    <div class="acts"><button class="btn ghost" data-a="entej" data-i="${idE}|${tipo}|${d}|${l}">${I('chevron-left', 'sm')} Volver</button><span class="sp"></span></div>`);
  o.querySelector('.dlg').classList.add('entdlg');
  edVivos(o);
}
// Plan: días, objetivo, nivel, duración, material, saltos, sonidos y ejercicios quitados.
function entPlanVentana() {
  const c = entCfg(),
    v = { ...c, mat: { ...c.mat }, quitar: [...c.quitar], dsem: [...c.dsem] };
  const o = modal('<div id="entcf"></div>');
  o.querySelector('.dlg').classList.add('entdlg');
  const pinta = lista => {
    const box = o.querySelector('#entcf');
    if (lista) {
      const porZona = Object.keys(ENT_G)
        .map(g => [g, ENT_EJ.filter(e => e.g[0] === g && e.fase.includes('pri'))])
        .filter(([, L]) => L.length);
      box.innerHTML = `<h3>Ejercicios que no quiero hacer</h3><p class="mu">Los marcados no saldrán en tus rutinas: se cambian por otros del mismo tipo.</p>
        ${porZona.map(([g, L]) => `<div class="entsec">${ENT_G[g][0]}</div><div class="entqs">${L.map(e => `<label class="entq">${edCaja('mini', ` data-ej="${e.id}" data-quieto`)}<span>${esc(e.n)}</span><input type="checkbox" data-q="${e.id}"${v.quitar.includes(e.id) ? ' checked' : ''}></label>`).join('')}</div>`).join('')}
        <div class="acts"><span class="sp"></span><button class="btn" data-k="volver">Listo</button></div>`;
      edVivos(box);
      return;
    }
    const seg = (k, ops) =>
      `<div class="seg entseg" data-k="${k}">${ops.map(([x, l]) => `<button type="button" data-v="${x}" class="${String(v[k]) === String(x) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    box.innerHTML = `<h3>${I('settings')} Tu plan de entreno</h3>
      <div class="entfl">¿Cuántos días a la semana?</div>${seg(
        'n',
        [2, 3, 4, 5].map(n => [n, n + ' días'])
      )}
      <div class="entfl">¿Qué días?</div><div class="entdias">${ENT_DL.map((l, i) => `<button type="button" data-d="${i}" class="${v.dsem.includes(i) ? 'on' : ''}" aria-pressed="${v.dsem.includes(i)}" aria-label="${ENT_DN[i]}">${l}</button>`).join('')}</div>
      <div class="mu entmini">Te propongo días con descanso entre medias. Puedes cambiarlos.</div>
      <div class="entfl">¿Qué quieres trabajar?</div><div class="entfocos">${Object.entries(ENT_FOCO)
        .map(
          ([k, f]) =>
            `<button type="button" data-f="${k}" class="${v.foco === k ? 'on' : ''}"><b>${f.n}${k === 'full' ? ' <span class="chip">Recomendado</span>' : ''}</b><small>${f.d}</small></button>`
        )
        .join('')}</div>
      <div class="entfl">Nivel</div>${seg(
        'niv',
        ENT_NIV.map((n, i) => [i + 1, n])
      )}
      <div class="entfl">Duración habitual</div>${seg(
        'dur',
        [15, 20, 30, 40].map(m => [m, m + ' min'])
      )}
      <div class="entfl">Material</div><div class="entchk"><label><input type="checkbox" checked disabled> Sin material</label><label><input type="checkbox" data-m="manc"${v.mat.manc ? ' checked' : ''}> Mancuernas</label><label><input type="checkbox" data-m="banda"${v.mat.banda ? ' checked' : ''}> Banda elástica</label><label><input type="checkbox" data-m="fib"${v.mat.fib !== false ? ' checked' : ''}> Fibra (poder elegir «Con Fibra»)</label></div>
      <div class="entchk"><label><input type="checkbox" data-b="bajo"${v.bajo ? ' checked' : ''}> Sin saltos (menos impacto)</label><label><input type="checkbox" data-b="son"${v.son ? ' checked' : ''}> Sonidos durante el entreno</label></div>
      <div class="mu entmini">Pitidos cortos: quedan 3, 2, 1. Campana larga: para. Doble pitido que sube: empieza.</div>
      <button type="button" class="btn ghost entqb" data-k="lista">${I('eye-off', 'sm')} Ejercicios que no quiero hacer${v.quitar.length ? ` (${v.quitar.length})` : ''}</button>
      <div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button><button class="btn" data-k="ok">Guardar</button></div>`;
  };
  v.n = v.dsem.length;
  pinta();
  o.addEventListener('click', ev => {
    const b = ev.target.closest('button,input');
    if (!b || !o.contains(b)) return;
    const sg = b.closest('.entseg');
    if (sg && b.dataset.v) {
      const k = sg.dataset.k,
        x = +b.dataset.v;
      v[k] = x;
      if (k === 'n') v.dsem = [...ENT_DSUG[x]];
      return pinta();
    }
    if (b.dataset.d) {
      const d = +b.dataset.d;
      v.dsem = v.dsem.includes(d) ? v.dsem.filter(x => x !== d) : [...v.dsem, d].sort();
      if (!v.dsem.length) v.dsem = [d];
      v.n = v.dsem.length;
      return pinta();
    }
    if (b.dataset.f) {
      v.foco = b.dataset.f;
      return pinta();
    }
    if (b.dataset.m) v.mat[b.dataset.m] = b.checked;
    if (b.dataset.b) v[b.dataset.b] = b.checked;
    if (b.dataset.q) v.quitar = b.checked ? [...new Set([...v.quitar, b.dataset.q])] : v.quitar.filter(x => x !== b.dataset.q);
    if (b.dataset.k === 'lista') return pinta(true);
    if (b.dataset.k === 'volver') return pinta();
    if (b.dataset.k === 'ok') {
      const e = entDatos(),
        nuevoBloque = !e.cfg.ini || v.niv !== c.niv || v.foco !== c.foco;
      e.cfg = {
        dsem: v.dsem,
        foco: v.foco,
        niv: v.niv,
        dur: v.dur,
        mat: v.mat,
        bajo: !!v.bajo,
        quitar: v.quitar,
        son: !!v.son,
        aj: v.niv !== c.niv ? 0 : c.aj,
        ajd: e.cfg.ajd,
        ini: nuevoBloque ? entLun(TD()) : e.cfg.ini,
        desde: e.cfg.desde || entDesde()
      };
      entDurV = null;
      o.remove();
      ch();
      toast('Plan guardado');
    }
  });
}

// «¿Cuándo lo haces?»: mueve un entreno a otro día de esa semana, sin cambiar los días fijos del plan.
function entMovVentana(d) {
  const p = entPlan(entLun(d)).find(x => x.d === d),
    L = entDiasMov(d);
  if (!p || !L.length) return toast('No quedan días libres esta semana');
  const n = x => (dd(x, TD()) === 0 ? 'Hoy' : dd(x, TD()) === 1 ? 'Mañana' : cap(entDiaN(x)));
  const o = modal(
    `<h3>¿Cuándo lo haces?</h3><p class="mu">${esc(ENT_R[p.tipo].n)} · Solo cambia esta vez: tus días fijos siguen igual.</p><div class="dmn twhen">${L.map(
      x => `<button class="btn ghost" data-d="${x}">${n(x)}<small>${fdc(x)}</small></button>`
    ).join('')}</div><div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cancelar</button></div>`
  );
  o.querySelectorAll('[data-d]').forEach(
    b =>
      (b.onclick = () => {
        document.querySelectorAll('.ov').forEach(x => x.remove());
        entMover(p.o, d, b.dataset.d);
        toast('Entreno movido · ' + entCuando(b.dataset.d), () => entMover(p.o, b.dataset.d, d));
      })
  );
}
// Pasa el entreno del día «o» del plan del día «de» al día «a», con los ejercicios que tuviera cambiados.
function entMover(o, de, a) {
  const e = entDatos();
  if (a === o) delete e.mov[o];
  else e.mov[o] = a;
  const m = e.cej[de];
  delete e.cej[de];
  delete e.cej[a];
  if (m) e.cej[a] = m;
  ch();
}

// Ficha de un entreno hecho (al tocarlo en Actividad).
function entFichaHecho(h) {
  const hora = h.at ? new Date(h.at).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : '';
  const o =
    modal(`<div class="entverh"><h3>${I('dumbbell')} ${esc(entNom(h))}</h3><button class="ib" data-close aria-label="Cerrar">${I('x')}</button></div>
    <div class="mu">${cap(entCuando(h.d))}${hora ? ' · ' + hora : ''} · ${ENT_NIV[(h.niv || 1) - 1]}${h.ok === false ? ' · A medias' : ''}${h.sen ? ' · ' + ENT_SEN[h.sen] : ''}${h.mol ? ' · Con alguna molestia' : ''}</div>
    <div class="entsts fin"><div class="entst"><b>${entMin(h.seg)}</b><span>Minutos</span></div><div class="entst"><b>${entNumEj(h)}</b><span>${entNumEj(h) === 1 ? 'Ejercicio' : 'Ejercicios'}</span></div></div>
    ${entZonasHTML(h)}${
      h.gom
        ? `<ul class="entfibh">${Object.entries(h.gom)
            .filter(([k]) => entEj(k) && (h.det || {})[k])
            .map(([k, n]) => `<li><b>${esc(entEj(k).n)}</b><span>${h.det[k][2]} × ${h.det[k][1]} · ${entGomTxt(entEj(k), n)}</span></li>`)
            .join('')}</ul>`
        : ''
    }${h.d === TD() ? `<p class="mu entnota">${I('watch', 'sm')} Si llevabas el reloj, el pulso y las kcal se añaden solos al sincronizar.</p>` : ''}
    <div class="acts"><span class="sp"></span><button class="btn ghost" data-a="entirse">Ir a Entreno</button><button class="btn" data-close>Cerrar</button></div>`);
  o.querySelector('.dlg').classList.add('entdlg');
}

/* ---------- Botones ---------- */
Object.assign(A, {
  entdur: m => {
    entDurV = +m;
    entRepintaHoy();
  },
  /* Con Fibra */
  entmodo: v => {
    if (!!v === entFibModo()) return;
    entDatos().fibu = { ...entFibu(), m: v ? 1 : 0 };
    save();
    // La pastilla se desliza y después cambia el resto.
    const sw = document.querySelector('.entsw');
    if (!sw || matchMedia('(prefers-reduced-motion:reduce)').matches) return entRepintaHoy();
    sw.classList.toggle('fib', !!v);
    sw.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.i === v));
    setTimeout(entRepintaHoy, 200);
  },
  entfibr: k => {
    if (!ENT_FR[k]) return;
    entDatos().fibu = { ...entFibu(), r: k };
    save();
    entRepintaHoy();
  },
  entzona: g => {
    entZona = entZona === g ? '' : g;
    const el = document.getElementById('entrut');
    if (!el) return;
    el.innerHTML = entRutHTML();
    edVivos(el);
    el.querySelector(`.entrz[data-i="${g}"]`)?.focus({ preventScroll: true });
  },
  // Miniatura: se mueve ahí mismo; al tocarla otra vez se para.
  entplay: (idE, b) => {
    const s = b.querySelector('svg'),
      e = entEj(idE),
      on = !b.classList.contains('on');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    if (on) return edAnima(s, e, { mini: true });
    ED_ANIM.delete(s);
    edPinta(s, e.k[e.kq || 0], { mini: true, ...(e.op || {}) });
  },
  entfibl: () => entFibLista(),
  entfibgo: () => {
    const go = () => entEmpezar('FIB', TD(), { fib: entFibSesion(entFibu().r, 15).fib });
    if (entRunLeer()) return CF('Tienes otro entreno a medias. ¿Lo descartas y empiezas este?', () => (entRunBorrar(), go()));
    go();
  },
  entgom: i => {
    const [k, m] = String(i).split('|'),
      e = entEj(k),
      d = entDatos();
    if (!e || !e.fib) return;
    d.gom = { ...d.gom, [k]: Math.min(ENT_GMAX, Math.max(1, entGom(k) + +m)) };
    save();
    document.querySelectorAll(`[data-gom="${k}"]`).forEach(x => (x.outerHTML = entGomSpan(e)));
  },
  entext: k => {
    entExtra = ENT_R[k] ? k : 'FA';
    entRepintaHoy();
  },
  entgo: i => {
    const [t, d] = String(i).split('|');
    if (entRunLeer()) return CF('Tienes otro entreno a medias. ¿Lo descartas y empiezas este?', () => (entRunBorrar(), entEmpezar(t, d)));
    entEmpezar(t, d);
  },
  entver: i => {
    const [t, d] = String(i).split('|');
    entVer(ENT_R[t] ? t : 'FA', d || TD());
  },
  entnada: () => toast('Día de descanso'),
  entirse: () => {
    document.querySelectorAll('.ov').forEach(x => x.remove());
    if (view !== 'salud') A.go('salud'); // también se abre desde Mi día
    A.sls('ent');
  },
  entej: i => {
    const [idE, tipo, d, l] = String(i).split('|');
    entFicha(idE, tipo ? { tipo, d, lista: !!l } : l === 'b' ? { bib: 1 } : l && l[0] === 'r' ? { rap: l.slice(1) } : null);
  },
  entotros: i => entOtrosVentana(i),
  entbib: () => entBiblioteca(),
  entrapl: g => entRapLista(g),
  entrap: k => entRapVer(k),
  entrapb: i => {
    const [k, v] = i.split('|');
    entRapBajo = !!v;
    entRapVer(k);
  },
  entrapgo: k => {
    const go = () => entEmpezar('RAP', TD(), { rap: k, bajo: entRapBajo ?? !!entCfg().bajo });
    if (entRunLeer()) return CF('Tienes otro entreno a medias. ¿Lo descartas y empiezas este?', () => (entRunBorrar(), go()));
    go();
  },
  entlib: f => {
    if (entLibF !== !!f) entLib = null;
    entLibF = !!f;
    entLibG = '';
    entLibre();
  },
  entlibg: g => {
    entLibG = ENT_G[g] ? g : '';
    entLibre();
  },
  entlibt: id => {
    const L = entLib.ids;
    entLib.ids = L.includes(id) ? L.filter(x => x !== id) : [...L, id];
    const sc = document.querySelector('.ov .dlg'),
      y = sc ? sc.scrollTop : 0;
    entLibre();
    const sc2 = document.querySelector('.ov .dlg');
    if (sc2) sc2.scrollTop = y;
  },
  entlibr: r => {
    entLib.r = +r || entLib.r;
    const sc = document.querySelector('.ov .dlg'),
      y = sc ? sc.scrollTop : 0;
    entLibre();
    const sc2 = document.querySelector('.ov .dlg');
    if (sc2) sc2.scrollTop = y;
  },
  entlibx: () => {
    entLib.ids = [];
    entLibre();
  },
  entlibgo: () => {
    if (!entLib || !entLib.ids.length) return;
    const go = () => {
      entDatos()[entLibClave()] = { ids: [...entLib.ids], r: entLib.r };
      save();
      entLibF ? entEmpezar('FIB', TD(), { fib: 'LIB', lib: entLib }) : entEmpezar('LIB', TD(), entLib);
    };
    if (entRunLeer()) return CF('Tienes otro entreno a medias. ¿Lo descartas y empiezas este?', () => (entRunBorrar(), go()));
    go();
  },
  entbibg: g => {
    entBibF.g = ENT_G[g] ? g : '';
    entBiblioteca();
  },
  entbibn: n => {
    entBibF.n = +n || 0;
    entBiblioteca();
  },
  entbibm: () => {
    entBibF.sm = !entBibF.sm;
    entBiblioteca();
  },
  entpon: i => {
    const [viejo, nuevo, tipo, d, l] = i.split('|'),
      e = entDatos(),
      m = { ...(e.cej[d] || {}) };
    // Si el que se cambia ya era un cambio, se cambia el de la rutina; si se vuelve al de la rutina, se quita el cambio.
    const orig = Object.keys(m).find(k => m[k] === viejo) || viejo;
    if (nuevo === orig) delete m[orig];
    else m[orig] = nuevo;
    e.cej[d] = m;
    if (!Object.keys(m).length) delete e.cej[d];
    const lim = entMas(TD(), -14);
    Object.keys(e.cej).forEach(k => k < lim && delete e.cej[k]);
    ch();
    toast('Cambiado en este entreno');
    if (l) entVer(tipo, d);
    else document.querySelectorAll('.ov').forEach(x => x.remove());
  },
  entquita: i => {
    const e = entDatos();
    e.cfg = { ...entCfg(), ...e.cfg };
    const q = new Set(e.cfg.quitar || []);
    q.has(i) ? q.delete(i) : q.add(i);
    e.cfg.quitar = [...q];
    save();
    render();
    toast(q.has(i) ? 'No saldrá en tus rutinas' : 'Vuelve a estar en tus rutinas');
    if (q.has(i) && entFichaX && entFichaX.lista) entVer(entFichaX.tipo, entFichaX.d);
    else entFicha(i);
  },
  entcam: (d, el) => {
    const e = entDatos(),
      t = el && el.value;
    if (!ENT_R[t]) return;
    // Si se vuelve a la que tocaba, se quita el cambio.
    // Si está pospuesto, el cambio se guarda en su día del plan.
    const deDia = () => entPlan(entLun(d)).find(p => p.d === d) || {},
      o = deDia().o || d;
    delete e.cam[o];
    if (deDia().tipo !== t) e.cam[o] = t;
    ch();
    entVer(t, d);
  },
  entmov: d => entMovVentana(d),
  entcfg: () => entPlanVentana(),
  entmes: k => {
    const [y, m] = (entMesV || TD().slice(0, 7)).split('-').map(Number),
      x = new Date(y, m - 1 + +k, 1);
    entMesV = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
    entDiaV = null;
    entRepintaHis();
  },
  entdia: d => {
    entDiaV = entDiaV === d ? null : d;
    entRepintaHis();
  },
  entborra: i =>
    CF('¿Borrar este entreno del historial?', () => {
      const e = entDatos();
      e.hechos = e.hechos.filter(h => h.id !== i);
      if (typeof HLE !== 'undefined' && HLE) entUnir();
      ch();
    }),
  entsigue: () => {
    ENR = entRunLeer();
    if (!ENR) return render();
    entAbrir();
  },
  entdesc: () =>
    CF('¿Descartar el entreno a medias? No se guardará.', () => {
      entRunBorrar();
      render();
    }),
  /* Reproductor */
  entppp: () => {
    if (!ENR) return;
    const now = Date.now();
    if (ENR.pau) {
      const d = now - ENR.pau;
      ENR.ini += d;
      ENR.pz += d;
      ENR.pau = 0;
      const svg = document.querySelector('#entpf svg.edsvg');
      if (svg) svg._t0 += d;
      entSonOn();
    } else ENR.pau = now;
    entRunGuardar();
    entPinta();
  },
  entpsig: () => {
    if (!ENR) return;
    // En los ejercicios por lado, «Hecho» en el primer lado pasa al cambio de lado y, en el cambio, al segundo lado
    // (no se salta el segundo lado).
    const p = ENR.pasos[ENR.i],
      now = ENR.pau || Date.now(),
      F = entEsEj(p) ? entFase(p, now - ENR.ini) : {};
    if (F.lado === 1 || F.cambio) {
      const lado = p.f === 'l' ? p.v * entRt(entEj(p.e)) : p.v * 1000;
      ENR.ini = now - lado - (F.cambio ? ENT_CAMBIO * 1000 : 0);
      ENR._rk = null;
      entRunGuardar();
      return entVivo();
    }
    entAvanza(false);
  },
  entpant: () => {
    if (!ENR) return;
    let j = ENR.i - 1;
    while (j >= 0 && !entEsEj(ENR.pasos[j])) j--;
    if (j < 0) return;
    ENR.hechos = ENR.hechos.filter(x => x < j);
    ENR.sal = ENR.sal.filter(x => x < j);
    ENR.i = j;
    ENR.ini = ENR.pau || Date.now();
    entRunGuardar();
    entPinta();
  },
  entpmas: () => {
    if (!ENR) return;
    const p = ENR.pasos[ENR.i];
    if (entEsEj(p)) return;
    ENR.pasos[ENR.i] = { ...p, s: Math.min(p.s + 20, Math.ceil(((ENR.pau || Date.now()) - ENR.ini) / 1000) + 180) };
    entRunGuardar();
    entVivo();
  },
  entpdes: () => {
    // Descanso a mano: 30 s ahora y después se repite el ejercicio desde el principio.
    if (!ENR) return;
    const p = ENR.pasos[ENR.i];
    ENR.pasos.splice(ENR.i, 0, { k: 'des', s: 30, e: p.e, txt: 'Descanso' });
    ENR.hechos = ENR.hechos.map(x => (x >= ENR.i ? x + 1 : x));
    ENR.sal = ENR.sal.map(x => (x >= ENR.i ? x + 1 : x));
    ENR.ini = Date.now();
    ENR.pau = 0;
    entSonDescanso();
    entRunGuardar();
    entPinta();
  },
  entpson: () => {
    const e = entDatos();
    e.cfg = { ...entCfg(), ...e.cfg, son: !entCfg().son };
    save();
    if (e.cfg.son) entPip(660, 0.1);
    entPinta();
  },
  entpx: () => {
    const m = document.getElementById('entpmenu');
    if (!m || !ENR) return;
    if (!ENR.pau) A.entppp();
    const mm = document.getElementById('entpmenu');
    const ya = ENR.hechos.length;
    mm.innerHTML = `<div><b>¿Qué quieres hacer?</b><button class="btn" data-a="entppp">${I('play', 'fill')} Seguir entrenando</button><button class="btn ghost" data-a="entpsal">Salir y seguir luego</button>${ya ? `<button class="btn ghost" data-a="entpgu">Terminar y guardar lo hecho</button>` : ''}<button class="btn ghost danger" data-a="entpdel">Descartar el entreno</button></div>`;
    mm.hidden = false;
  },
  entpsal: () => {
    if (ENR && !ENR.fin && !ENR.pau) ENR.pau = Date.now();
    if (ENR && !ENR.fin) entRunGuardar();
    const fin = ENR && ENR.fin;
    ENR = null;
    entCerrar();
    render();
    if (!fin) toast('Entreno en pausa: puedes seguir desde Salud → Entreno');
  },
  entpgu: () => {
    if (!ENR) return;
    entGuardar(entBastante());
  },
  entpdel: () => {
    entRunBorrar();
    entCerrar();
    render();
    toast('Entreno descartado');
  },
  entsen: k => {
    const h = entFinH();
    if (!h || !ENT_SEN[k]) return;
    if (h.sen === k) delete h.sen;
    else h.sen = k;
    ENR.fin = h;
    save();
    entPintaFin();
  },
  entmol: () => {
    const h = entFinH();
    if (!h) return;
    if (h.mol) delete h.mol;
    else h.mol = 1;
    ENR.fin = h;
    save();
    entPintaFin();
  },
  // Ajustar la intensidad (solo si ella lo acepta): dentro del nivel y, al llegar al tope, el nivel siguiente.
  entaj: v => {
    const e = entDatos(),
      c = entCfg(),
      d = +v;
    let { aj, niv } = c;
    if (d > 0) aj < 2 ? aj++ : niv < 3 && ((niv += 1), (aj = 0));
    if (d < 0) aj > -2 ? aj-- : niv > 1 && ((niv -= 1), (aj = 0));
    e.cfg = { ...e.cfg, aj, niv, ajd: new Date().toISOString(), ...(niv !== c.niv ? { ini: entLun(TD()) } : {}) };
    save();
    if (d)
      toast(
        niv !== c.niv
          ? 'Ahora estás en ' + ENT_NIV[niv - 1].toLowerCase()
          : d > 0
            ? 'Intensidad un poco más alta'
            : 'Intensidad un poco más baja'
      );
    entPintaFin();
  },
  entpok: () => {
    ENR = null;
    entCerrar();
    render();
  }
});
function entRepintaHoy() {
  const e = document.getElementById('entho');
  if (e) {
    const x = e.querySelector('.entruts')?.scrollLeft || 0;
    e.innerHTML = entHeroHTML();
    const R = e.querySelector('.entruts');
    if (R) R.scrollLeft = x;
    edVivos(e);
  }
}
function entRepintaHis() {
  const e = document.getElementById('enthis');
  if (e) e.innerHTML = entHistHTML();
}
