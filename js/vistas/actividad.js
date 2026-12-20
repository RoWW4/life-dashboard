'use strict';
/* ---------- Grabar actividades con GPS (Salud → Actividad) ----------
   Se elige el tipo (bici, caminar, correr o senderismo), se pulsa «Iniciar» y el móvil va grabando la ruta:
   mapa en directo, tiempo en movimiento, distancia, velocidad (o ritmo al correr), media, máxima y desnivel.
   Pausa automática al pararse (se puede quitar). Al terminar se guarda en la tabla activity_track de Supabase
   (una fila por actividad: resumen y ruta simplificada «pts», que solo se trae al abrir su ficha) y se une
   con el entreno del reloj que coincida en la hora (rutUnir): la ruta y la velocidad salen del móvil y el pulso,
   las zonas y las kcal del reloj. Las que no tienen entreno del reloj se añaden a HLE como un entreno más, así que
   cuentan en la semana, el objetivo, el mes y la lista sin tocar nada de eso.
   GPS: en la app de Android (Capacitor) con el complemento de ubicación en segundo plano, que sigue con la pantalla
   apagada y deja una notificación fija; en el navegador, watchPosition (se para si se apaga la pantalla).
   Mientras se graba, todo se guarda en este dispositivo (localStorage «ldb-rec») para no perderlo si se cierra. */
const RUT_T = {
  bike: { n: 'Ciclismo', w: 'BIKING', ic: 'bike', c: '#38bdf8', vmax: 25, para: 1.2, met: 7.5, ritmo: false },
  walk: { n: 'Caminar', w: 'WALKING', ic: 'footprints', c: '#34d399', vmax: 4, para: 0.35, met: 3.5, ritmo: false },
  run: { n: 'Correr', w: 'RUNNING', ic: 'runner', c: '#fb923c', vmax: 9, para: 0.8, met: 9.8, ritmo: true },
  hike: { n: 'Senderismo', w: 'HIKING', ic: 'mountain', c: '#a3e635', vmax: 4, para: 0.3, met: 6, ritmo: false }
};
const RUT_K = 'ldb-rec',
  RUT_PREF = 'ldb-rec-pref',
  RUT_Q = 'ldb-rut-q', // actividades terminadas pendientes de subir (sin internet o sin sesión)
  RUT_ACC = 35, // puntos con más error que esto (metros) no cuentan
  RUT_RUMBO_V = 1.5, // por encima de esta velocidad (m/s) la dirección la da el GPS; por debajo, la brújula
  RUT_PARA_MS = 8000; // tantos ms por debajo de la velocidad «para» = pausa automática
let REC = null, // grabación en curso
  RUT = null, // actividades guardadas (sin «pts»), de la más reciente a la más antigua
  rutGps = null, // {web: id} o {cap: id}
  rutFix = null, // última posición recibida (aunque no cuente): {lat, lon, acc, t}
  rutVel = [], // últimas velocidades (m/s) para suavizar la actual
  rutMap = null, // mapa de la grabación (Leaflet)
  rutLine = null,
  rutMe = null,
  rutSigue = true, // el mapa sigue tu posición hasta que lo mueves con el dedo
  rutTick = null,
  rutWake = null,
  rutRumboGps = null, // rumbo que da el GPS al moverse: {h (grados, 0 = norte), t}
  rutBrjH = null, // rumbo de la brújula del móvil (suavizado)
  rutBrjOn = false,
  rutGiro = 0, // ángulo con que está girado el mapa (sin saltos de 359° a 0°)
  rutFlecha = 0; // ángulo de la flecha (igual, sin saltos)

/* ---------- Utilidades ---------- */
const rutHav = (a, b) => {
  const R = 6371000,
    r = Math.PI / 180,
    dLa = (b[0] - a[0]) * r,
    dLo = (b[1] - a[1]) * r,
    s = Math.sin(dLa / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
};
const rutF1 = v => (v == null || !isFinite(v) ? '—' : v.toFixed(1).replace('.', ','));
const rutKm = m => (m / 1000).toFixed(m < 10000 ? 2 : 1).replace('.', ',');
const rutReloj = s => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    x = s % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0');
};
// Ritmo en min/km a partir de m/s («—» si vas casi parado).
const rutRitmo = v => {
  if (!v || v < 0.5) return '—';
  const s = Math.round(1000 / v);
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const rutPref = () => {
  try {
    return { t: 'bike', auto: true, ...JSON.parse(localStorage.getItem(RUT_PREF) || '{}') };
  } catch (e) {
    return { t: 'bike', auto: true };
  }
};
const rutPrefSet = p => {
  try {
    localStorage.setItem(RUT_PREF, JSON.stringify({ ...rutPref(), ...p }));
  } catch (e) {}
};
// Dentro de la app de Android (android-app/, Capacitor): complementos nativos de ubicación y de avisos.
const rutNativo = () => !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
const rutPlug = n => {
  if (!rutNativo()) return null;
  rutPlug.c = rutPlug.c || {};
  return (rutPlug.c[n] =
    rutPlug.c[n] || (Capacitor.Plugins && Capacitor.Plugins[n]) || (Capacitor.registerPlugin && Capacitor.registerPlugin(n)) || null);
};
const rutBgGeo = () => rutPlug('BackgroundGeolocation');
// Peso para estimar kcal: la última pesada de Calorías o el del perfil; si no, 65 kg.
const rutPeso = () => {
  const n = S.nutri || {},
    P = Array.isArray(n.peso) ? [...n.peso].sort((a, b) => (a.d < b.d ? 1 : -1)) : [];
  return +(P[0] && P[0].kg) || +((n.obj || {}).perf || {}).peso || 65;
};
const rutKcal = (t, movS, vel) => {
  const T = RUT_T[t];
  // En bici, el esfuerzo depende mucho de la velocidad (MET de 4 a 12).
  const met = t === 'bike' && vel ? Math.max(4, Math.min(12, 2 + vel * 3.6 * 0.35)) : T.met;
  return Math.round((met * rutPeso() * movS) / 3600);
};

/* ---------- Grabación: estado y cálculos ---------- */
const rutGuardaLocal = () => {
  try {
    if (REC) localStorage.setItem(RUT_K, JSON.stringify(REC));
    else localStorage.removeItem(RUT_K);
  } catch (e) {}
};
// Segundos en movimiento: desde el inicio, sin las pausas (la que está abierta, hasta ahora).
const rutMov = (R = REC, ahora = Date.now()) => (!R ? 0 : (ahora - R.t0 - R.pau.reduce((a, [x, y]) => a + ((y || ahora) - x), 0)) / 1000);
const rutVelAct = () => {
  if (!rutFix || Date.now() - rutFix.t > 12000 || !rutVel.length) return null;
  return rutVel.reduce((a, v) => a + v, 0) / rutVel.length;
};
function rutNuevo(t, auto) {
  REC = {
    id: 'r' + Date.now().toString(36),
    t,
    auto,
    t0: Date.now(),
    st: 'rec', // rec | pau
    ap: false, // la pausa actual es automática
    pau: [], // [[inicio, fin]] en ms
    pts: [], // [lat, lon, alt|null, t(ms), hueco(1 si antes de este punto se perdió la señal)]
    dist: 0,
    gain: 0,
    loss: 0,
    vmax: 0,
    altS: null,
    altR: null,
    lento: null
  };
  rutVel = [];
  rutGuardaLocal();
}
function rutPausa(auto, desde = Date.now()) {
  if (!REC || REC.st === 'pau') return;
  REC.st = 'pau';
  REC.ap = !!auto;
  REC.pau.push([desde, null]);
  rutGuardaLocal();
}
function rutSigueRec() {
  if (!REC || REC.st !== 'pau') return;
  const p = REC.pau[REC.pau.length - 1];
  if (p && !p[1]) p[1] = Date.now();
  REC.st = 'rec';
  REC.ap = false;
  REC.lento = null;
  rutGuardaLocal();
}
/* Cada posición del GPS. Descarta las poco precisas y los saltos imposibles; lleva la pausa automática,
   la distancia, la velocidad máxima (suavizada) y el desnivel (altitud suavizada, cuenta a partir de 3 m). */
function rutPunto(lat, lon, alt, acc, spd, t = Date.now(), hd = null) {
  rutFix = { lat, lon, acc, t };
  if (hd != null && isFinite(hd) && spd != null && spd > RUT_RUMBO_V) rutRumboGps = { h: hd, t };
  if (!REC) return;
  const T = RUT_T[REC.t],
    ult = REC.pts[REC.pts.length - 1];
  if (acc != null && acc > RUT_ACC) return rutPinta();
  if (!ult) {
    if (REC.st === 'rec') REC.pts.push([lat, lon, alt, t, 0]);
    rutGuardaLocal();
    return rutPinta();
  }
  const d = rutHav(ult, [lat, lon]),
    dt = Math.max(0.5, (t - ult[3]) / 1000),
    v = spd != null && spd >= 0 ? spd : d / dt;
  if (v > T.vmax * 1.6 && dt < 30) return rutPinta(); // salto imposible
  rutVel.push(v);
  if (rutVel.length > 4) rutVel.shift();
  const vs = rutVelAct() || 0;
  // Pausa automática: parada más de 8 s → pausa (desde que empezó a ir lenta); al moverse, sigue sola.
  if (REC.auto) {
    if (vs < T.para) {
      REC.lento = REC.lento || t;
      if (REC.st === 'rec' && t - REC.lento > RUT_PARA_MS) rutPausa(true, REC.lento);
    } else {
      REC.lento = null;
      if (REC.st === 'pau' && REC.ap) rutSigueRec();
    }
  }
  if (REC.st !== 'rec' || d < 3) {
    rutGuardaLocal();
    return rutPinta();
  }
  const hueco = dt > 60 && d > 150 ? 1 : 0;
  REC.pts.push([lat, lon, alt, t, hueco]);
  REC.dist += d;
  if (!hueco && vs > REC.vmax && rutVel.length >= 3) REC.vmax = vs;
  if (alt != null) {
    REC.altS = REC.altS == null ? alt : REC.altS * 0.75 + alt * 0.25;
    if (REC.altR == null) REC.altR = REC.altS;
    if (REC.altS - REC.altR >= 3) ((REC.gain += REC.altS - REC.altR), (REC.altR = REC.altS));
    else if (REC.altR - REC.altS >= 3) ((REC.loss += REC.altR - REC.altS), (REC.altR = REC.altS));
  }
  rutGuardaLocal();
  rutPinta();
}

/* ---------- GPS ---------- */
async function rutGpsOn() {
  if (rutGps) return;
  const BG = rutBgGeo();
  if (BG) {
    rutGps = { cap: null }; // ya en marcha (para no añadir dos vigilantes mientras se piden permisos)
    // App de Android: sigue con la pantalla apagada y deja la notificación fija (en Android 13+ hace falta el
    // permiso de avisos para que se vea la notificación; se pide una vez).
    try {
      const N = rutPlug('LocalNotifications');
      if (N && (await N.checkPermissions()).display !== 'granted') await N.requestPermissions();
    } catch (e) {}
    const id = await BG.addWatcher(
      {
        backgroundTitle: 'Grabando ' + RUT_T[REC.t].n.toLowerCase(),
        backgroundMessage: 'Toca para volver al panel',
        requestPermissions: true,
        stale: false,
        distanceFilter: 2
      },
      (p, err) => {
        if (err) {
          if (err.code === 'NOT_AUTHORIZED') rutSinPermiso(true);
          return;
        }
        if (p) rutPunto(p.latitude, p.longitude, p.altitude, p.accuracy, p.speed, p.time || Date.now(), p.bearing);
      }
    );
    if (rutGps) rutGps.cap = id;
    else BG.removeWatcher({ id }); // se terminó mientras se pedían permisos
    return;
  }
  if (!navigator.geolocation) return toast('Este dispositivo no da la ubicación');
  const id = navigator.geolocation.watchPosition(
    p =>
      rutPunto(
        p.coords.latitude,
        p.coords.longitude,
        p.coords.altitude,
        p.coords.accuracy,
        p.coords.speed,
        p.timestamp || Date.now(),
        p.coords.heading
      ),
    e => {
      if (e.code === 1) rutSinPermiso(false);
    },
    { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 }
  );
  rutGps = { web: id };
  // En el navegador, con la pantalla apagada se para el GPS: se mantiene encendida mientras se graba.
  try {
    if (navigator.wakeLock && !rutWake)
      navigator.wakeLock.request('screen').then(
        w => (rutWake = w),
        () => {}
      );
  } catch (e) {}
}
function rutGpsOff() {
  if (!rutGps) return;
  const BG = rutBgGeo();
  if (rutGps.cap != null && BG) BG.removeWatcher({ id: rutGps.cap });
  if (rutGps.web != null) navigator.geolocation.clearWatch(rutGps.web);
  rutGps = null;
  try {
    if (rutWake) rutWake.release();
  } catch (e) {}
  rutWake = null;
}
function rutSinPermiso(app) {
  const o = modal(
    `<h3>${I('map-pin')} Falta el permiso de ubicación</h3><p>${
      app
        ? 'Para grabar la ruta, la app necesita permiso para usar la ubicación.'
        : 'El navegador no deja usar la ubicación. Actívala en los ajustes del sitio (el candado junto a la dirección).'
    }</p>${app ? '<ol class="rutpasos"><li>Toca <b>Abrir ajustes</b>.</li><li>Entra en <b>Permisos → Ubicación</b>.</li><li>Elige <b>Permitir mientras se usa la app</b> y marca <b>Usar ubicación precisa</b>.</li><li>Vuelve aquí y dale otra vez a Iniciar.</li></ol>' : ''}<div class="acts"><span class="sp"></span><button class="btn ghost" data-close>Cerrar</button>${app ? '<button class="btn" id="ok">Abrir ajustes</button>' : ''}</div>`
  );
  const b = o.querySelector('#ok');
  if (b) b.onclick = () => rutBgGeo() && rutBgGeo().openSettings();
}

/* Botón «Empezar actividad» arriba de Actividad, con el icono del último tipo usado (o «Volver a la actividad» si se graba). */
const rutBoton = () => {
  const T = RUT_T[REC ? REC.t : rutPref().t] || RUT_T.bike;
  return REC
    ? `<button class="rutbtn on" data-a="rcopen" style="--c:${T.c}"><span>${I(T.ic)}</span><b>Volver a la actividad<small>${REC.st === 'pau' ? 'En pausa' : 'Grabando'} · ${rutKm(REC.dist)} km</small></b>${I('chevron-right')}</button>`
    : `<button class="rutbtn" data-a="rcn" style="--c:${T.c}"><span>${I('play', 'fill')}</span><b>Empezar actividad<small>Bici, caminar, correr o senderismo con GPS</small></b>${I('chevron-right')}</button>`;
};
/* ---------- Pantalla 1: elegir actividad ---------- */
function rutElegir() {
  if (REC) return rutAbrir();
  const p = rutPref();
  let t = RUT_T[p.t] ? p.t : 'bike';
  const o = modal(`<div class="rutsel"><h3>Nueva actividad</h3>
    <div class="ruttiles" role="radiogroup" aria-label="Tipo de actividad">${Object.entries(RUT_T)
      .map(
        ([k, x]) =>
          `<button role="radio" aria-checked="${k === t}" class="ruttile${k === t ? ' on' : ''}" data-t="${k}" style="--c:${x.c}"><span>${I(x.ic)}</span><b>${x.n}</b></button>`
      )
      .join('')}</div>
    <label class="rutauto"><span><b>Pausa automática</b><small>Se para sola cuando te detienes y sigue al moverte</small></span><input type="checkbox" class="sw" id="rutap" ${p.auto ? 'checked' : ''}></label>
    <div class="rutgps" id="rutgps">${rutGpsTxt()}</div>
    ${rutBgGeo() ? '' : `<div class="rutweb mu">${I('info', 'sm')} En el navegador hay que llevar la pantalla encendida. Con la app del panel sigue grabando con el móvil en el bolsillo.</div>`}
    <button class="btn rutgo" id="ok">${I('play', 'fill')} Iniciar</button>
    <button class="btn ghost rutcan" data-close>Cancelar</button></div>`);
  o.querySelector('.dlg').classList.add('rutdlg');
  o.querySelectorAll('.ruttile').forEach(
    b =>
      (b.onclick = () => {
        t = b.dataset.t;
        o.querySelectorAll('.ruttile').forEach(x => {
          x.classList.toggle('on', x === b);
          x.setAttribute('aria-checked', x === b);
        });
      })
  );
  // Mientras se elige, se va buscando la señal (para que al iniciar ya esté).
  let w = null;
  if (navigator.geolocation)
    w = navigator.geolocation.watchPosition(
      x => {
        rutFix = { lat: x.coords.latitude, lon: x.coords.longitude, acc: x.coords.accuracy, t: Date.now() };
        const g = o.querySelector('#rutgps');
        if (g) g.innerHTML = rutGpsTxt();
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 0 }
    );
  const fin = () => w != null && navigator.geolocation.clearWatch(w);
  new MutationObserver((_, ob) => !o.isConnected && (fin(), ob.disconnect())).observe(document.body, { childList: true });
  o.querySelector('#ok').onclick = () => {
    const auto = o.querySelector('#rutap').checked;
    rutPrefSet({ t, auto });
    fin();
    o.remove();
    rutEmpezar(t, auto);
  };
}
const rutGpsTxt = () => {
  const f = rutFix && Date.now() - rutFix.t < 20000 ? rutFix : null,
    ok = f && f.acc <= RUT_ACC;
  return `<span class="rutdot ${ok ? 'ok' : 'bus'}"></span>${ok ? `<b>GPS listo</b><small>Precisión ±${Math.round(f.acc)} m</small>` : `<b>Buscando señal…</b><small>Puedes empezar igual: la ruta se dibuja al llegar la señal</small>`}`;
};
function rutEmpezar(t, auto) {
  rutNuevo(t, auto);
  rutGpsOn();
  rutAbrir();
  rutBarra();
}

/* ---------- Pantalla 2: grabando / en pausa ---------- */
function rutAbrir() {
  if (!REC) return;
  document.querySelectorAll('.ov.recov').forEach(x => x.remove());
  const o = document.createElement('div');
  o.className = 'ov recov';
  o.innerHTML = `<div class="recw" role="dialog" aria-modal="true" aria-label="Grabando actividad">
    <div class="recmap" id="recmap"><div class="cmload">${I('map-pin', 'sm')} Cargando mapa…</div></div>
    <button class="recmin" data-a="rcmin" aria-label="Volver al panel (sigue grabando)" title="Volver al panel (sigue grabando)">${I('chevron-down')}</button>
    <div class="recgps" id="recgps"></div>
    <button class="recloc" data-a="rcloc" aria-label="Centrar en mi posición" title="Centrar">${I('locate-fixed')}</button>
    <button class="recbrj" id="recbrj" data-a="rcnorte" aria-label="Poner el norte arriba" title="Norte arriba" hidden><span><b>N</b><i></i></span></button>
    <div class="recsh" id="recsh"></div></div>`;
  document.body.appendChild(o);
  if (typeof ovSync === 'function') ovSync();
  rutSigue = true;
  rutPinta();
  rutMapaVivo();
  clearInterval(rutTick);
  rutTick = setInterval(() => {
    if (!document.querySelector('.recov') && !document.getElementById('recbar')) return clearInterval(rutTick);
    rutPinta(true);
  }, 1000);
}
function rutDatos() {
  const T = RUT_T[REC.t],
    mov = rutMov(),
    va = REC.st === 'rec' ? rutVelAct() : 0,
    vm = mov > 5 ? REC.dist / mov : null;
  return { T, mov, va, vm };
}
// Contenido de la parte de abajo (datos y botones); solo se repinta esto cada segundo.
function rutHoja() {
  const { T, mov, va, vm } = rutDatos(),
    pau = REC.st === 'pau',
    vel = v => (T.ritmo ? rutRitmo(v) : rutF1(v == null ? null : v * 3.6)),
    uV = T.ritmo ? '/km' : 'km/h',
    est = pau ? (REC.ap ? 'Pausa automática' : 'En pausa') : 'Grabando';
  const celda = (k, v, u, ic) => `<div><small>${I(ic, 'sm')} ${k}</small><b>${v}<em>${u}</em></b></div>`;
  return `<div class="recst${pau ? ' pau' : ''}" style="--c:${T.c}"><span class="rectp">${I(T.ic, 'sm')} ${T.n}</span><span class="recest"><i></i>${est}</span></div>
    <div class="rechero${pau ? ' pau' : ''}"><b>${rutReloj(mov)}</b><small>Tiempo en movimiento</small></div>
    <div class="recgrid">
      ${celda('Distancia', rutKm(REC.dist), 'km', 'route')}
      ${celda(T.ritmo ? 'Ritmo' : 'Velocidad', vel(va), uV, 'gauge')}
      ${celda(T.ritmo ? 'Ritmo medio' : 'Media', vel(vm), uV, 'timer')}
      ${celda('Desnivel', '+' + Math.round(REC.gain), 'm', 'mountain')}
    </div>
    <div class="recmas"><span>${T.ritmo ? 'Mejor ritmo' : 'Máx.'} <b>${vel(REC.vmax || null)}</b> ${uV}</span><span>${I('flame', 'sm')} <b>${rutKcal(REC.t, mov, vm)}</b> kcal aprox.</span><span>${I('heart-pulse', 'sm')} Pulso: del reloj al terminar</span></div>
    <div class="recbt">${
      pau
        ? `<button class="recfin" id="recfin" aria-label="Terminar (mantén pulsado)"><span class="recfinr"></span>${I('square', 'fill')}<small>Mantén para terminar</small></button><button class="recgo2" data-a="rcres" aria-label="Reanudar">${I('play', 'fill')}<small>Reanudar</small></button>`
        : `<button class="recpau" data-a="rcpau" aria-label="Pausa">${I('pause', 'fill')}</button>`
    }</div>`;
}
let rutHojaSt = '';
function rutPinta(soloTick) {
  rutBarraPinta();
  const sh = document.getElementById('recsh');
  if (!sh || !REC) return;
  // Si cambia el estado (pausa/grabando) se repinta entero; si no, solo los números (para no cortar el «mantén pulsado»).
  const st = REC.st + REC.ap;
  if (st !== rutHojaSt || !sh.firstChild) {
    rutHojaSt = st;
    sh.innerHTML = rutHoja();
    rutFinBtn();
  } else {
    const tmp = document.createElement('div');
    tmp.innerHTML = rutHoja();
    ['.rechero', '.recgrid', '.recmas', '.recst'].forEach(s => {
      const a = sh.querySelector(s),
        b = tmp.querySelector(s);
      if (a && b && a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML;
    });
  }
  const g = document.getElementById('recgps');
  if (g) {
    const f = rutFix && Date.now() - rutFix.t < 20000 ? rutFix : null;
    g.className = 'recgps ' + (f && f.acc <= RUT_ACC ? 'ok' : 'bus');
    g.innerHTML = `<i></i>${f ? (f.acc <= RUT_ACC ? 'GPS ±' + Math.round(f.acc) + ' m' : 'Señal débil') : 'Buscando GPS…'}`;
  }
  if (!soloTick) rutMapaMueve();
}
// «Terminar» hay que mantenerlo pulsado 1 s (el anillo se va llenando), para no terminar sin querer.
function rutFinBtn() {
  const b = document.getElementById('recfin');
  if (!b) return;
  let tm = null;
  const on = e => {
      e.preventDefault();
      b.classList.add('on');
      tm = setTimeout(() => {
        b.classList.remove('on');
        rutTerminar();
      }, 1000);
    },
    off = () => {
      clearTimeout(tm);
      b.classList.remove('on');
    };
  b.addEventListener('pointerdown', on);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(x => b.addEventListener(x, off));
  b.addEventListener('keydown', e => (e.key === 'Enter' || e.key === ' ') && rutTerminar());
}
/* Mapa en directo: la ruta (con los huecos sin señal en discontinuo) y tu punto; sigue tu posición. */
function rutMapaVivo() {
  const el = document.getElementById('recmap');
  if (!el) return;
  carLeafLoad()
    .then(() => {
      if (!el.isConnected) return;
      // El mapa va en una capa cuadrada más grande que la pantalla (su diagonal), para poder girarla sin que se vean esquinas.
      el.innerHTML = '<div class="recrot" id="recrot"></div>';
      const rot = el.firstChild;
      rutRotTam(el, rot);
      rutMap = L.map(rot, {
        zoomControl: false,
        attributionControl: false,
        touchZoom: 'center',
        scrollWheelZoom: 'center',
        doubleClickZoom: 'center'
      });
      rutTiles(rutMap, el);
      rutLine = L.layerGroup().addTo(rutMap);
      // Al mover el mapa con el dedo deja de seguirte (y si estaba girado, se pone con el norte arriba para moverlo bien).
      rutMap.on('dragstart', () => {
        rutSigue = false;
        rutOrienta(true);
      });
      rutBrujula(true);
      const f = rutFix || (REC.pts.length && { lat: REC.pts[REC.pts.length - 1][0], lon: REC.pts[REC.pts.length - 1][1] });
      rutMap.setView(f ? [f.lat, f.lon] : [40.4168, -3.7038], f ? 16 : 6, { animate: false });
      rutMapaMueve(true);
    })
    .catch(() => (el.innerHTML = `<div class="cmload">${I('triangle-alert', 'sm')} Sin mapa (sin conexión). Se sigue grabando.</div>`));
}
/* Estilos del mapa (gratis y sin clave). «Exterior» (CyclOSM) es el más parecido a las apps de bici y montaña:
   caminos, carriles bici y relieve; «Clásico» es el de OpenStreetMap, que con tema oscuro se oscurece con un filtro. Se elige con el botón de capas y se recuerda en este dispositivo. */
const RUT_OSM = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>';
const RUT_ESRI = 'https://server.arcgisonline.com/ArcGIS/rest/services/';
const RUT_MAPAS = {
  exterior: {
    n: 'Exterior',
    u: () => 'https://a.tile-cyclosm.openstreetmap.fr/cyclosm/{z}/{x}/{y}.png',
    a: RUT_OSM + ' · <a href="https://www.cyclosm.org" target="_blank" rel="noopener">CyclOSM</a>',
    max: 19
  },
  relieve: {
    n: 'Relieve',
    u: () => 'https://tile.opentopomap.org/{z}/{x}/{y}.png',
    a: RUT_OSM + ' · SRTM · <a href="https://opentopomap.org" target="_blank" rel="noopener">© OpenTopoMap</a> (CC-BY-SA)',
    max: 17
  },
  calles: {
    n: 'Calles',
    u: () => RUT_ESRI + 'World_Street_Map/MapServer/tile/{z}/{y}/{x}',
    a: '© Esri, HERE, Garmin, © OpenStreetMap',
    max: 19
  },
  satelite: {
    n: 'Satélite',
    u: () => RUT_ESRI + 'World_Imagery/MapServer/tile/{z}/{y}/{x}',
    a: '© Esri, Maxar, Earthstar Geographics',
    max: 19
  },
  clasico: { n: 'Clásico', u: () => 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', a: RUT_OSM, max: 19, dk: 1 }
};
const rutEstilo = () => (RUT_MAPAS[rutPref().mapa] ? rutPref().mapa : 'exterior');
/* Pone el estilo elegido en el mapa «m» (montado en «el»). La atribución va escondida tras una «i» pequeña, como en
   Komoot: al tocarla se ve el texto. Junto a ella, el botón de capas para cambiar de estilo. */
function rutTiles(m, el) {
  const k = rutEstilo(),
    E = RUT_MAPAS[k];
  if (m._rutCapa) m.removeLayer(m._rutCapa);
  m._rutCapa = L.tileLayer(E.u(), { maxZoom: E.max, maxNativeZoom: E.max, detectRetina: false }).addTo(m);
  m.setMaxZoom(Math.max(E.max, 18));
  el.classList.toggle('dk', !!E.dk && S.theme !== 'light');
  let c = el.querySelector('.rutmc');
  if (!c) {
    c = document.createElement('div');
    c.className = 'rutmc';
    el.appendChild(c);
    L.DomEvent.disableClickPropagation(c);
  }
  c.innerHTML = `<button class="rutat" aria-label="Créditos del mapa" aria-expanded="false">i</button><span class="rutatx" hidden>${E.a}</span>`;
  const b = c.querySelector('.rutat'),
    t = c.querySelector('.rutatx');
  b.onclick = () => {
    t.hidden = !t.hidden;
    b.setAttribute('aria-expanded', !t.hidden);
  };
  let ly = el.querySelector('.rutly');
  if (!ly) {
    ly = document.createElement('div');
    ly.className = 'rutly';
    el.appendChild(ly);
    L.DomEvent.disableClickPropagation(ly);
  }
  ly.innerHTML = `<button class="rutlyb" aria-label="Estilo del mapa" title="Estilo del mapa">${I('layers')}</button><div class="rutlym" hidden>${Object.entries(
    RUT_MAPAS
  )
    .map(([x, y]) => `<button class="${x === k ? 'on' : ''}" data-m="${x}">${y.n}</button>`)
    .join('')}${
    el.id === 'recmap'
      ? `<small>Orientación</small><button class="${rutRotOn() ? '' : 'on'}" data-rot="norte">Norte arriba</button><button class="${rutRotOn() ? 'on' : ''}" data-rot="dir">Según mi dirección</button>`
      : ''
  }</div>`;
  const menu = ly.querySelector('.rutlym');
  ly.querySelector('.rutlyb').onclick = () => {
    menu.hidden = !menu.hidden;
    // En la grabación el menú se abre a la izquierda de los botones; que no pase de lo que se ve del mapa.
    if (!menu.hidden && el.id === 'recmap') menu.style.maxHeight = el.clientHeight - 24 + 'px';
  };
  menu.querySelectorAll('[data-rot]').forEach(x => (x.onclick = () => rutRotSet(x.dataset.rot)));
  menu.querySelectorAll('[data-m]').forEach(
    x =>
      (x.onclick = () => {
        rutPrefSet({ mapa: x.dataset.m });
        [
          [rutMap, document.getElementById('recmap')],
          [rutFMap, document.getElementById('rutfmap')]
        ].forEach(([mm, ee]) => mm && ee && ee.isConnected && rutTiles(mm, ee));
      })
  );
}
// Trozos de ruta: se corta donde hubo un hueco sin señal (y ese tramo va en discontinuo).
const rutTrozos = P => {
  const out = [];
  let cur = [];
  P.forEach((p, i) => {
    if (p[4] && cur.length) {
      out.push({ pts: cur });
      out.push({ pts: [cur[cur.length - 1], [p[0], p[1]]], hueco: 1 });
      cur = [];
    }
    cur.push([p[0], p[1]]);
  });
  if (cur.length) out.push({ pts: cur });
  return out;
};
function rutMapaMueve(fit) {
  if (!rutMap || !REC || !document.getElementById('recmap')) return;
  const c = RUT_T[REC.t].c;
  rutLine.clearLayers();
  rutTrozos(REC.pts).forEach(z =>
    L.polyline(z.pts, { color: c, weight: 6, opacity: z.hueco ? 0.6 : 0.95, dashArray: z.hueco ? '4 9' : null, lineCap: 'round' }).addTo(
      rutLine
    )
  );
  if (REC.pts.length)
    L.circleMarker([REC.pts[0][0], REC.pts[0][1]], { radius: 6, color: '#fff', weight: 3, fillColor: '#22c55e', fillOpacity: 1 }).addTo(
      rutLine
    );
  const f = rutFix ? [rutFix.lat, rutFix.lon] : REC.pts.length ? REC.pts[REC.pts.length - 1].slice(0, 2) : null;
  if (f) {
    if (!rutMe)
      rutMe = L.marker(f, {
        icon: L.divIcon({
          className: '',
          html: '<span class="recme"><i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 20 21l-8-4.6L4 21z"/></svg></span>',
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        })
      });
    rutMe.setLatLng(f);
    if (!rutMap.hasLayer(rutMe)) rutMe.addTo(rutMap);
    if (rutSigue) rutMap.setView(f, fit ? 16 : rutMap.getZoom(), { animate: !fit });
  }
  rutOrienta();
}

/* ---------- Dirección: flecha y mapa girado ----------
   Andando o parado, la dirección la da la brújula del móvil (hacia dónde apunta); en marcha (más de 5 km/h), la del GPS
   (hacia dónde vas), que es más fiable en bici. Con «Según mi dirección», el mapa gira para que lo de delante quede arriba. */
const rutRotOn = () => rutPref().rot === 'dir';
window.addEventListener('resize', () => {
  const el = document.getElementById('recmap'),
    rot = document.getElementById('recrot');
  if (el && rot && rutMap) (rutRotTam(el, rot), rutMap.invalidateSize());
});
function rutRotTam(el, rot) {
  const d = Math.ceil(Math.hypot(el.clientWidth || 400, el.clientHeight || 700)) + 4;
  rot.style.setProperty('--d', d + 'px');
}
// Ángulo «continuo»: de 350° a 10° gira 20° y no 340° hacia atrás.
const rutSinSalto = (prev, h) => prev + ((((h - prev) % 360) + 540) % 360) - 180;
function rutRumboAct() {
  const g = rutRumboGps && Date.now() - rutRumboGps.t < 6000 && (rutVelAct() || 0) > RUT_RUMBO_V ? rutRumboGps.h : null;
  return g != null ? g : rutBrjH;
}
function rutBrjEv(e) {
  let h = e.webkitCompassHeading != null ? e.webkitCompassHeading : e.absolute !== false && e.alpha != null ? 360 - e.alpha : null;
  if (h == null || !isFinite(h)) return;
  h = (h + ((screen.orientation && screen.orientation.angle) || 0) + 360) % 360;
  rutBrjH = rutBrjH == null ? h : (rutSinSalto(rutBrjH, h) * 0.2 + rutBrjH * 0.8 + 360) % 360; // suavizado
  if (!rutBrjEv.f) rutBrjEv.f = requestAnimationFrame(() => ((rutBrjEv.f = 0), rutOrienta()));
}
function rutBrujula(on) {
  if (on === rutBrjOn) return;
  rutBrjOn = on;
  const ev = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
  if (on) window.addEventListener(ev, rutBrjEv);
  else {
    window.removeEventListener(ev, rutBrjEv);
    rutBrjH = null;
  }
}
function rutOrienta(norte) {
  const rot = document.getElementById('recrot'),
    h = rutRumboAct();
  if (!rot) return;
  // Flecha (si se sabe la dirección) o punto. Va dentro del mapa girado, así que siempre se gira con el rumbo real.
  const me = rot.querySelector('.recme');
  if (me) {
    me.classList.toggle('dir', h != null);
    if (h != null) {
      rutFlecha = rutSinSalto(rutFlecha, h);
      me.style.setProperty('--r', rutFlecha + 'deg');
    }
  }
  const quiero = rutRotOn() && rutSigue && !norte && h != null ? -h : 0;
  if (norte) rot.classList.add('ya'); // al tocar el mapa, sin animación
  rutGiro = rutSinSalto(rutGiro, quiero);
  if (Math.abs(rutGiro) > 3600) rutGiro %= 360;
  rot.style.transform = rutGiro ? `rotate(${rutGiro}deg)` : '';
  if (norte) requestAnimationFrame(() => rot.classList.remove('ya'));
  const b = document.getElementById('recbrj');
  if (b) {
    b.hidden = !rutRotOn();
    b.querySelector('span').style.transform = `rotate(${rutGiro}deg)`;
  }
}
function rutRotSet(modo) {
  rutPrefSet({ rot: modo });
  document.querySelectorAll('.rutlym [data-rot]').forEach(x => x.classList.toggle('on', x.dataset.rot === modo));
  if (modo === 'dir') {
    rutSigue = true;
    rutMapaMueve();
    toast(rutRumboAct() == null ? 'El mapa girará según tu dirección cuando el móvil la sepa' : 'El mapa gira según tu dirección');
  } else rutOrienta();
}

/* ---------- Barra «Grabando» en todo el panel (abajo, encima del menú) ---------- */
function rutBarra() {
  if (!REC || document.getElementById('recbar')) return rutBarraPinta();
  const b = document.createElement('button');
  b.id = 'recbar';
  b.dataset.a = 'rcopen';
  b.setAttribute('aria-label', 'Volver a la actividad que se está grabando');
  document.body.appendChild(b);
  rutBarraPinta();
  clearInterval(rutTick);
  rutTick = setInterval(() => (REC ? rutPinta(true) : clearInterval(rutTick)), 1000);
}
function rutBarraPinta() {
  const b = document.getElementById('recbar');
  if (!b) return;
  if (!REC) return b.remove();
  const T = RUT_T[REC.t],
    pau = REC.st === 'pau';
  b.className = pau ? 'pau' : '';
  b.style.setProperty('--c', T.c);
  b.hidden = !!document.querySelector('.recov');
  b.innerHTML = `<i></i>${I(T.ic, 'sm')}<b>${pau ? 'En pausa' : 'Grabando'}</b><span>${rutReloj(rutMov())} · ${rutKm(REC.dist)} km</span>${I('chevron-up', 'sm')}`;
}

/* ---------- Terminar y guardar ---------- */
// Ruta más ligera (Douglas-Peucker, tolerancia en metros): se guardan los puntos que dan la forma.
function rutSimpl(P, tol) {
  if (P.length < 3) return P.slice();
  const k = Math.cos((P[0][0] * Math.PI) / 180) * 111320,
    xy = p => [p[1] * k, p[0] * 110540],
    keep = new Uint8Array(P.length);
  keep[0] = keep[P.length - 1] = 1;
  P.forEach((p, i) => p[4] && (keep[i] = keep[Math.max(0, i - 1)] = 1)); // los huecos se respetan
  const st = [[0, P.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(),
      A = xy(P[a]),
      B = xy(P[b]),
      dx = B[0] - A[0],
      dy = B[1] - A[1],
      L2 = dx * dx + dy * dy;
    let mx = 0,
      mi = -1;
    for (let i = a + 1; i < b; i++) {
      const C = xy(P[i]),
        u = L2 ? Math.max(0, Math.min(1, ((C[0] - A[0]) * dx + (C[1] - A[1]) * dy) / L2)) : 0,
        d = Math.hypot(C[0] - A[0] - u * dx, C[1] - A[1] - u * dy);
      if (d > mx) ((mx = d), (mi = i));
    }
    if (mx > tol && mi > 0) {
      keep[mi] = 1;
      st.push([a, mi], [mi, b]);
    }
  }
  return P.filter((_, i) => keep[i]);
}
/* Altitud de cada punto con Open-Meteo (modelo del terreno, mucho más fiable que el GPS del móvil).
   Hasta 100 puntos por petición; si falla, se queda la del GPS. */
async function rutAlturas(P) {
  const out = [];
  for (let i = 0; i < P.length; i += 100) {
    const c = P.slice(i, i + 100),
      r = await fetch(
        `https://api.open-meteo.com/v1/elevation?latitude=${c.map(p => p[0].toFixed(5)).join(',')}&longitude=${c.map(p => p[1].toFixed(5)).join(',')}`
      );
    if (!r.ok) throw new Error('altitud');
    const j = await r.json();
    if (!Array.isArray(j.elevation) || j.elevation.length !== c.length) throw new Error('altitud');
    out.push(...j.elevation);
  }
  return out;
}
const rutDesnivel = (E, umbral) => {
  let g = 0,
    l = 0,
    ref = null;
  E.forEach(e => {
    if (e == null) return;
    if (ref == null) ref = e;
    if (e - ref >= umbral) ((g += e - ref), (ref = e));
    else if (ref - e >= umbral) ((l += ref - e), (ref = e));
  });
  return [Math.round(g), Math.round(l)];
};
async function rutTerminar() {
  if (!REC) return;
  rutSigueRec(); // cierra la pausa abierta (no cuenta como movimiento: se cierra justo ahora)
  const R = REC,
    fin = Date.now(),
    mov = Math.round(rutMov(R, fin));
  rutGpsOff();
  REC = null;
  rutGuardaLocal();
  clearInterval(rutTick);
  document.querySelectorAll('.ov.recov').forEach(x => x.remove());
  rutBarraPinta();
  rutMap = rutLine = rutMe = null;
  rutBrujula(false);
  if (R.pts.length < 2 || R.dist < 50) {
    toast('Actividad muy corta: no se ha guardado');
    return;
  }
  let pts = rutSimpl(R.pts, 4);
  if (pts.length > 2500) pts = rutSimpl(R.pts, 10);
  let gain = Math.round(R.gain),
    loss = Math.round(R.loss);
  try {
    const muestra = pts.length > 1000 ? rutSimpl(pts, 25) : pts,
      E = await rutAlturas(muestra);
    const ix = new Map(muestra.map((p, i) => [p[3], E[i]]));
    pts = pts.map(p => (ix.has(p[3]) ? [p[0], p[1], ix.get(p[3]), p[3], p[4]] : p));
    [gain, loss] = rutDesnivel(E, 2);
  } catch (e) {}
  const r = {
    id: R.id,
    type: R.t,
    day: iso(new Date(R.t0)),
    start_at: new Date(R.t0).toISOString(),
    end_at: new Date(fin).toISOString(),
    mov_s: mov,
    tot_s: Math.round((fin - R.t0) / 1000),
    dist_m: Math.round(R.dist),
    gain_m: gain,
    loss_m: loss,
    vmax: +(R.vmax * 3.6).toFixed(1),
    kcal: rutKcal(R.t, mov, R.dist / Math.max(1, mov)),
    // [lat, lon, alt, segundos desde el inicio, hueco]
    pts: pts.map(p => [
      +p[0].toFixed(6),
      +p[1].toFixed(6),
      p[2] == null ? null : Math.round(p[2] * 10) / 10,
      Math.round((p[3] - R.t0) / 1000),
      p[4] ? 1 : 0
    ])
  };
  await rutSubir(r);
  rutUnir();
  render();
  rutFicha(r, true);
}
async function rutSubir(r) {
  RUT = [r, ...(RUT || []).filter(x => x.id !== r.id)];
  try {
    if (!sb || !user) throw new Error('sin sesión');
    const { error } = await sb.from('activity_track').upsert({ ...r, user_id: user.id }, { onConflict: 'user_id,id' });
    if (error) throw error;
  } catch (e) {
    // Sin internet o sin sesión: se guarda aquí y se sube la próxima vez que se pueda.
    try {
      const q = JSON.parse(localStorage.getItem(RUT_Q) || '[]').filter(x => x.id !== r.id);
      q.push(r);
      localStorage.setItem(RUT_Q, JSON.stringify(q));
    } catch (x) {}
    toast('Guardada en este móvil: se subirá al tener conexión');
  }
}
async function rutCola() {
  if (!sb || !user) return;
  let q = [];
  try {
    q = JSON.parse(localStorage.getItem(RUT_Q) || '[]');
  } catch (e) {}
  if (!q.length) return;
  const { error } = await sb.from('activity_track').upsert(
    q.map(r => ({ ...r, user_id: user.id })),
    { onConflict: 'user_id,id' }
  );
  if (!error) localStorage.removeItem(RUT_Q);
}

/* ---------- Cargar y unir con los entrenos del reloj ---------- */
async function rutLoad() {
  if (!sb || !user) return;
  await rutCola().catch(() => {});
  const { data, error } = await sb
    .from('activity_track')
    .select('id,type,day,start_at,end_at,mov_s,tot_s,dist_m,gain_m,loss_m,vmax,kcal')
    .gte('day', addD(TD(), -400))
    .order('start_at', { ascending: false });
  if (error) return;
  let q = [];
  try {
    q = JSON.parse(localStorage.getItem(RUT_Q) || '[]');
  } catch (e) {}
  RUT = [...q, ...(data || []).filter(x => !q.some(y => y.id === x.id))];
}
/* Une cada actividad del móvil con el entreno del reloj que más coincida en la hora (más de la mitad de la más
   corta). Ese entreno lleva la ruta (e._r) y la distancia del móvil; las que no coinciden entran en HLE como un
   entreno más (id «r:…»). Se puede llamar varias veces: primero quita lo que añadió la vez anterior. */
function rutUnir() {
  if (!HLE) return;
  if (!RUT) return typeof entUnir === 'function' && entUnir();
  HLE = HLE.filter(e => !e._solo);
  HLE.forEach(e => delete e._r);
  const ms = s => new Date(s).getTime();
  RUT.forEach(r => {
    const a = ms(r.start_at),
      b = ms(r.end_at);
    let mejor = null,
      mx = 0;
    HLE.forEach(e => {
      if (!e.start_at || e._r) return;
      const c = ms(e.start_at),
        d = e.end_at ? ms(e.end_at) : c + (e.dur_min || 0) * 60000,
        sol = Math.min(b, d) - Math.max(a, c),
        corta = Math.min(b - a, d - c) || 1;
      if (sol / corta > 0.5 && sol > mx) ((mx = sol), (mejor = e));
    });
    if (mejor) mejor._r = r;
    else
      HLE.push({
        id: 'r:' + r.id,
        _solo: 1,
        _r: r,
        day: r.day,
        start_at: r.start_at,
        end_at: r.end_at,
        type: RUT_T[r.type].w,
        name: null,
        dur_min: Math.round(r.mov_s / 60),
        kcal: r.kcal,
        dist_m: r.dist_m,
        avg_hr: null,
        steps: null,
        det: null
      });
  });
  HLE.sort((x, y) => (x.start_at < y.start_at ? 1 : -1));
  // Entrenos hechos con el entrenador del panel (vistas/entreno.js).
  if (typeof entUnir === 'function') entUnir();
}

/* ---------- Ficha (al terminar o al tocar una actividad con ruta) ----------
   Arriba el mapa con la ruta coloreada por velocidad; debajo, la ficha de entreno de siempre (fitFicha) con los
   datos del reloj si coincide uno, y el perfil de desnivel unido al mapa. */
async function rutFicha(r, recien) {
  const e = (HLE || []).find(x => x._r && x._r.id === r.id);
  if (!r.pts) {
    const { data } = await sb.from('activity_track').select('pts').eq('id', r.id).maybeSingle();
    r.pts = (data && data.pts) || [];
  }
  const o = modal(
    `${recien ? `<div class="rutok">${I('circle-check', 'sm')} Actividad guardada<button class="link" data-a="rutdel" data-i="${esc(r.id)}">Descartar</button></div>` : ''}<div class="rutfmap" id="rutfmap"><button class="rutfx" data-close aria-label="Cerrar">${I('x')}</button><div class="cmload">${I('map-pin', 'sm')} Cargando mapa…</div></div>` +
      (e ? fitFicha(e) : '')
  );
  o.querySelector('.dlg').classList.add('rutfdlg');
  rutFichaMapa(r);
}
// Colores por velocidad: de lenta (azul) a rápida (rojo), según tu reparto en esta actividad.
const RUT_VC = ['#38bdf8', '#4ade80', '#facc15', '#fb923c', '#f87171'];
function rutVelTramos(P) {
  const V = P.map((p, i) => (i ? rutHav(P[i - 1], p) / Math.max(1, p[3] - P[i - 1][3]) : 0)),
    S2 = V.slice(1)
      .filter(v => v > 0)
      .sort((a, b) => a - b),
    q = f => S2[Math.floor(f * (S2.length - 1))] || 0,
    lim = [q(0.2), q(0.4), q(0.6), q(0.8)];
  return V.map(v => lim.filter(l => v > l).length);
}
let rutFMap = null,
  rutFPt = null;
function rutFichaMapa(r) {
  const el = document.getElementById('rutfmap'),
    P = r.pts || [];
  if (!el || P.length < 2) return el && (el.hidden = true);
  carLeafLoad()
    .then(() => {
      if (!el.isConnected) return;
      el.querySelector('.cmload')?.remove();
      const m = (rutFMap = L.map(el, { zoomControl: false, attributionControl: false }));
      rutTiles(m, el);
      const C = rutVelTramos(P);
      for (let i = 1; i < P.length; i++)
        L.polyline([P[i - 1].slice(0, 2), P[i].slice(0, 2)], {
          color: P[i][4] ? '#9ca3af' : RUT_VC[C[i]],
          weight: 5,
          opacity: 0.95,
          dashArray: P[i][4] ? '4 9' : null,
          lineCap: 'round'
        }).addTo(m);
      const pin = (p, col) =>
        L.circleMarker(p.slice(0, 2), { radius: 7, color: '#fff', weight: 3, fillColor: col, fillOpacity: 1 }).addTo(m);
      pin(P[0], '#22c55e');
      pin(P[P.length - 1], '#ef4444');
      rutFPt = L.circleMarker(P[0].slice(0, 2), {
        radius: 8,
        color: '#fff',
        weight: 3,
        fillColor: '#111',
        opacity: 0,
        fillOpacity: 0
      }).addTo(m);
      m.fitBounds(L.latLngBounds(P.map(p => p.slice(0, 2))), { padding: [24, 24] });
    })
    .catch(() => (el.hidden = true));
}
/* Velocidad (o ritmo al correr): media en movimiento, máxima y tiempo total frente a tiempo en movimiento. */
function rutVelFs(r, t) {
  const T = RUT_T[r.type] || RUT_T.bike,
    vm = r.mov_s ? r.dist_m / r.mov_s : null,
    par = Math.max(0, (r.tot_s || 0) - (r.mov_s || 0)),
    v = x => (T.ritmo ? rutRitmo(x) + '<em>/km</em>' : rutF1(x == null ? null : x * 3.6) + '<em>km/h</em>');
  return `<div class="fitfs rutvf" style="--c:${t.c}"><b>${T.ritmo ? 'Ritmo' : 'Velocidad'}</b><div class="rutv3">
    <div><small>Media</small><b>${v(vm)}</b></div><div><small>${T.ritmo ? 'Mejor' : 'Máxima'}</small><b>${v(r.vmax ? r.vmax / 3.6 : null)}</b></div>
    <div><small>Parado</small><b>${par >= 60 ? fitMin(Math.round(par / 60)) : par + '<em>s</em>'}</b></div></div>
    <div class="mu rutvn">${rutReloj(r.tot_s || 0)} en total · ${rutReloj(r.mov_s || 0)} en movimiento</div></div>`;
}
/* Parciales de la ruta, como det.sp del reloj ([[metros, segundos]]): cada km (cada 5 km en bici si es larga). */
function rutParciales(r) {
  const P = r.pts || [],
    paso = r.type === 'bike' && r.dist_m > 20000 ? 5000 : 1000,
    out = [];
  let acc = 0,
    m0 = 0,
    t0 = P.length ? P[0][3] : 0;
  let L0 = 0;
  for (let i = 1; i < P.length; i++) L0 += rutHav(P[i - 1], P[i]);
  const fk = r.dist_m && L0 ? r.dist_m / L0 : 1; // la ruta simplificada es algo más corta
  for (let i = 1; i < P.length; i++) {
    acc += rutHav(P[i - 1], P[i]) * fk;
    if (acc - m0 >= paso) (out.push([paso, P[i][3] - t0]), (m0 += paso), (t0 = P[i][3]));
  }
  if (acc - m0 > 100 && P.length) out.push([Math.round(acc - m0), P[P.length - 1][3] - t0]);
  // Los segundos incluyen las paradas: se reparten para que el total sea el tiempo en movimiento.
  const tot = out.reduce((a, x) => a + x[1], 0) || 1,
    f = r.mov_s ? r.mov_s / tot : 1;
  return out.map(([m, x]) => [m, Math.max(1, Math.round(x * f))]);
}
/* Perfil de desnivel (dentro de la ficha): altitud frente a distancia; al tocar o arrastrar se ve la altitud,
   el km y la velocidad de ese punto, y se marca en el mapa. */
function rutPerfil(r, c) {
  const P = (r && r.pts) || [];
  if (P.length < 3 || P.every(p => p[2] == null)) return '';
  let acc = 0;
  const D = P.map((p, i) => (acc += i ? rutHav(P[i - 1], p) : 0)),
    E = P.map(p => (p[2] == null ? null : p[2])),
    Ev = E.filter(x => x != null),
    lo = Math.floor(Math.min(...Ev) / 10) * 10,
    hi = Math.max(lo + 30, Math.ceil(Math.max(...Ev) / 10) * 10),
    W = 320,
    H = 110,
    x = d => (d / (acc || 1)) * W,
    y = e => H - 6 - ((e - lo) / (hi - lo)) * (H - 16);
  const pts = P.map((p, i) => (E[i] == null ? null : [x(D[i]), y(E[i])])).filter(Boolean),
    linea = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('');
  // La ruta guardada está simplificada (algo más corta): se escala a la distancia medida al grabar.
  const fk = r.dist_m && acc ? r.dist_m / acc : 1;
  D.forEach((v, i) => (D[i] = v * fk));
  acc *= fk;
  rutPerfil.d = { P, D, E, W, acc, fk };
  return `<div class="fitfs rutpf"><b>Perfil de desnivel <span class="mu">· +${hlN(r.gain_m)} m / −${hlN(r.loss_m)} m</span></b>
    <div class="rutpfw" id="rutpf" data-r="${esc(r.id)}"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><linearGradient id="rutpg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
    <path d="${linea}L${W} ${H}L0 ${H}Z" fill="url(#rutpg)"/><path d="${linea}" fill="none" stroke="${c}" stroke-width="2" vector-effect="non-scaling-stroke"/><line id="rutpfl" x1="0" x2="0" y1="0" y2="${H}" stroke="var(--tx)" stroke-width="1" vector-effect="non-scaling-stroke" opacity="0"/></svg>
    <span class="rutpfy"><em>${hi} m</em><em>${lo} m</em></span><div class="rutpft" id="rutpft"></div></div>
    <div class="fitgx"><span>0 km</span><span class="mu">Toca el perfil para verlo en el mapa</span><span>${rutKm(acc)} km</span></div></div>`;
}
function rutPerfilToca(ev) {
  const w = ev.target.closest('#rutpf'),
    dt = rutPerfil.d;
  if (!w || !dt) return;
  const bx = w.getBoundingClientRect(),
    f = Math.max(0, Math.min(1, (ev.clientX - bx.left) / bx.width)),
    d = f * dt.acc;
  let i = dt.D.findIndex(v => v >= d);
  if (i < 0) i = dt.D.length - 1;
  const p = dt.P[i],
    v = i ? (rutHav(dt.P[i - 1], p) * dt.fk) / Math.max(1, p[3] - dt.P[i - 1][3]) : 0,
    l = document.getElementById('rutpfl'),
    t = document.getElementById('rutpft');
  if (l) (l.setAttribute('x1', f * dt.W), l.setAttribute('x2', f * dt.W), l.setAttribute('opacity', 0.7));
  if (t) {
    t.style.left = Math.min(78, Math.max(0, f * 100 - 11)) + '%';
    t.innerHTML = `<b>${p[2] == null ? '—' : Math.round(p[2]) + ' m'}</b> · ${rutKm(dt.D[i])} km · ${rutF1(v * 3.6)} km/h`;
  }
  if (rutFPt && document.getElementById('rutfmap')) rutFPt.setLatLng(p.slice(0, 2)).setStyle({ opacity: 1, fillOpacity: 1 });
}
document.addEventListener('pointerdown', rutPerfilToca);
document.addEventListener('pointermove', e => (e.buttons || e.pointerType === 'touch') && rutPerfilToca(e));

/* ---------- Al abrir el panel: si había una grabación a medias, se recupera ---------- */
function rutBoot() {
  try {
    REC = JSON.parse(localStorage.getItem(RUT_K) || 'null');
  } catch (e) {
    REC = null;
  }
  if (!REC || !RUT_T[REC.t]) return (REC = null);
  rutGpsOn();
  rutBarra();
  render();
  toast('Sigue la actividad que estabas grabando');
}
window.addEventListener('load', () => setTimeout(rutBoot, 300));
