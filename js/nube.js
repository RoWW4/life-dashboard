'use strict';
/* Sincronización con Supabase (estado del panel y movimientos que deja el robot del banco). */
/* ---------- nube (Supabase) ---------- */
/* «Actualizar banco»: cuándo se pidió (0 = nada en marcha). Se da por terminado al llegar la sincronización o a los 5 min. */
let bnowAt = 0;
const bnowOn = () => !!bnowAt && Date.now() - bnowAt < 5 * 60e3;
/* «Actualizar ahorro»: lo mismo para la cuenta de ahorro. */
let savNowAt = 0;
const savNowOn = () => !!savNowAt && Date.now() - savNowAt < 5 * 60e3;
let sb = null,
  user = null,
  cloudOK = false,
  pushT = 0,
  BANK = null,
  PEND = [],
  RET = [], // retenciones e ingresos que el banco aún no ha detallado (ver heldUpd)
  syncTxt = '',
  cloudN = 0;
/* Cuentas de ahorro sincronizadas, por conexión (trade-republic, bankinter…): conexión (bank_connections, purpose
   «ahorro»), saldos por día (savings_daily) y movimientos (savings_tx). Solo se leen; los ajustes y los apuntes a mano
   están en S.sav (Trade Republic) y S.savx (las demás). SAVC, SAVD y SAVT son los de la pestaña elegida en Inversiones
   (los cambia savUse). */
let SAVCS = {},
  SAVDS = {},
  SAVTS = {},
  SAVC = null,
  SAVD = [],
  SAVT = [];
/* Estado de los robots (job_health) e incidentes abiertos del vigilante de Supabase (ops_alerts). err = no se pudo leer. */
let OPS = null,
  BANKERR = '';
/* Fallos de sincronización: se reintenta solo, cada vez más espaciado (5 s, 15 s, 30 s, 1 min, 2 min y luego cada 5 min). */
let syncErr = '',
  syncErrAt = '',
  retryN = 0,
  retryT = 0,
  pushing = false; // pushing: hay una subida en marcha
const RETRY = [5, 15, 30, 60, 120, 300];
function syncOK() {
  retryN = 0;
  syncErr = '';
  clearTimeout(retryT);
  retryT = 0;
  setSync('☁️ Sincronizado');
}
function syncFail(where, e) {
  syncErr = String((e && e.message) || e || 'error desconocido').slice(0, 200);
  syncErrAt = new Date().toISOString();
  logErr('nube/' + where, e);
  const s = RETRY[Math.min(retryN++, RETRY.length - 1)];
  setSync(`⚠️ ${dirty() ? 'Cambios sin subir' : 'Sin sincronizar'} · Se reintenta en ${s < 60 ? s + ' s' : s / 60 + ' min'}`);
  if (retryN === 3 && dirty())
    toast('⚠️ No se pueden subir tus cambios a la nube. Están guardados en este dispositivo y se reintenta solo.');
  clearTimeout(retryT);
  // Si falló la subida, se reintenta la subida (pushT marca que hay una pendiente, así pull no la pisa); si no, se vuelve a traer.
  if (where === 'push' && cloudOK) {
    clearTimeout(pushT);
    pushT = setTimeout(push, s * 1000);
  } else
    retryT = setTimeout(async () => {
      retryT = 0;
      if (await pull()) render();
    }, s * 1000);
}
const cloudCfg = () => !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
const localMode = () => {
  try {
    return localStorage.getItem('ldb-local') === '1';
  } catch (e) {
    return false;
  }
};
// El estado sale en el menú y en Ajustes (los dos con id syncst): se actualizan ambos.
function setSync(t) {
  syncTxt = t;
  document.querySelectorAll('[id=syncst]').forEach(e => {
    e.textContent = t;
  });
}

/* Protección: no se sube a la nube una versión con menos de la mitad de elementos que la de la nube (p. ej. un
   navegador con datos de prueba o vacío), salvo que se confirme. cloudN = elementos de la última versión vista en la nube. */
const nItems = d => ['tasks', 'tx', 'fixed', 'docs', 'shop'].reduce((a, k) => a + (Array.isArray(d && d[k]) ? d[k].length : 0), 0);
/* Además, ninguna sección con datos en la nube puede quedarse vacía sin confirmar (Inversiones, festivos, vacaciones, salud, reglas…). La compra no cuenta: se vacía a menudo. */
const SECS = {
  tasks: 'Tareas',
  tx: 'Movimientos',
  fixed: 'Facturas',
  docs: 'Documentos',
  rules: 'Reglas',
  periods: 'Vacaciones',
  localHol: 'Festivos',
  sav: 'Inversiones',
  salud: 'Salud'
};
const secOn = (d, k) => {
  const v = d && d[k];
  return k === 'sav' ? !!(v && (v.snaps || []).length) : k === 'salud' ? !!(v && (v.ini || []).length) : Array.isArray(v) && v.length > 0;
};
let cloudSec = [];
const lostSecs = () => cloudSec.filter(k => !secOn(S, k)).map(k => SECS[k]);
const tooSmall = () => (cloudN >= 10 && nItems(S) < cloudN / 2) || lostSecs().length > 0;

function save() {
  S._ts = Date.now();
  try {
    localStorage.setItem(K, JSON.stringify(S));
  } catch (e) {
    toast('No se pudo guardar en este dispositivo');
  }
  if (cloudOK) {
    clearTimeout(pushT);
    setSync('Guardando…');
    pushT = setTimeout(push, 900);
  }
}
/* Para no pisar cambios hechos en otro dispositivo (o directamente en Supabase):
   BASE = última versión de la nube con la que este dispositivo estaba al día (se guarda en el dispositivo).
   Antes de subir se mira la nube: si cambió desde BASE, se juntan los cambios de los dos lados (merge3) en vez de sustituir. */
const KB = 'ldb-base';
let BASE = (() => {
  try {
    return JSON.parse(localStorage.getItem(KB));
  } catch (e) {
    return null;
  }
})();
/* BASE se guarda como copia aparte: si compartiera listas con S (p. ej. tras S = normalize(remote)), al añadir algo a S
   también «aparecería» en BASE, y al juntar con la nube se tomaría por borrado en el otro dispositivo y se perdería. */
const setBase = d => {
  BASE = d ? JSON.parse(JSON.stringify(d)) : d;
  try {
    localStorage.setItem(KB, JSON.stringify(d));
  } catch (e) {
    logErr('almacenamiento', e, 'versión base');
  }
};
const dirty = () => !BASE || (S._ts || 0) !== (BASE._ts || 0);
/* JSON con las claves ordenadas: Supabase (jsonb) devuelve las claves en otro orden. */
const cj = v =>
  JSON.stringify(v, (k, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.keys(x)
          .sort()
          .reduce((o, y) => ((o[y] = x[y]), o), {})
      : x
  );
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
/* Junta tres versiones: b (la común), m (este dispositivo) y t (la nube). Lo que solo cambió un lado se queda;
   en las listas se compara elemento a elemento (por id, o por contenido si no tienen id); si los dos cambiaron lo mismo, gana este dispositivo. */
function merge3(b, m, t) {
  if (cj(m) === cj(b)) return t;
  if (cj(t) === cj(b) || cj(t) === cj(m)) return m;
  if (Array.isArray(m) && Array.isArray(t)) return mergeArr(Array.isArray(b) ? b : [], m, t);
  if (isObj(m) && isObj(t)) {
    const bb = isObj(b) ? b : {},
      o = {};
    new Set([...Object.keys(t), ...Object.keys(m)]).forEach(k => {
      const v =
        k in m
          ? k in t
            ? merge3(bb[k], m[k], t[k])
            : k in bb && cj(m[k]) === cj(bb[k])
              ? undefined
              : m[k]
          : k in bb && cj(t[k]) === cj(bb[k])
            ? undefined
            : t[k];
      if (v !== undefined) o[k] = v;
    });
    return o;
  }
  return m;
}
function mergeArr(b, m, t) {
  const all = [...b, ...m, ...t],
    byId = all.length > 0 && all.every(x => isObj(x) && x.id != null),
    key = x => (byId ? 'i:' + x.id : cj(x)),
    map = a => new Map(a.map(x => [key(x), x])),
    B = map(b),
    M = map(m),
    T = map(t),
    out = [];
  t.forEach(x => {
    const k = key(x);
    if (M.has(k)) out.push(B.has(k) ? merge3(B.get(k), M.get(k), x) : M.get(k));
    else if (!(B.has(k) && cj(B.get(k)) === cj(x))) out.push(x);
  }); // borrado aquí y sin tocar en la nube → fuera
  m.forEach(x => {
    const k = key(x);
    if (T.has(k)) return;
    if (!(B.has(k) && cj(B.get(k)) === cj(x))) out.push(x);
  }); // nuevo aquí, o cambiado aquí aunque la nube lo borrara
  return out;
}
/* Junta lo de este dispositivo con la versión de la nube y lo deja guardado en el dispositivo. */
function mergeInto(remote) {
  const before = cj(S);
  S = normalize(merge3(BASE || {}, S, remote));
  S._ts = Math.max(Date.now(), (remote._ts || 0) + 1);
  try {
    localStorage.setItem(K, JSON.stringify(S));
  } catch (e) {
    logErr('almacenamiento', e, 'datos juntados');
  }
  return cj(S) !== before;
}
/* Lee la nube gastando poco: primero solo su versión (_ts); si es la misma que BASE (la última que vio este dispositivo),
   no hace falta bajar todos los datos y se usa BASE. Si cambió (o no hay BASE), se baja entera.
   Devuelve { remote, same } (same = la nube sigue igual que BASE). */
async function cloudGet() {
  if (BASE && BASE._ts) {
    const v = await sb.from('ldb_state').select('ts:data->_ts').eq('user_id', user.id).maybeSingle();
    if (v.error) throw v.error;
    if (v.data && +v.data.ts === BASE._ts) return { remote: BASE, same: true };
  }
  const cur = await sb.from('ldb_state').select('data').eq('user_id', user.id).maybeSingle();
  if (cur.error) throw cur.error;
  return { remote: cur.data && cur.data.data, same: false };
}
async function push(force) {
  pushT = 0;
  if (!sb || !user || !cloudOK) return;
  pushing = true;
  try {
    // 1) ¿Ha cambiado la nube desde la última vez? Entonces se juntan los cambios antes de subir.
    const { remote, same } = await cloudGet();
    if (remote) {
      cloudN = nItems(remote);
      cloudSec = Object.keys(SECS).filter(k => secOn(remote, k));
      if ((remote._ts || 0) === (S._ts || 0)) {
        if (!same) setBase(remote);
        syncOK();
        return;
      }
      if (!BASE || (remote._ts || 0) !== (BASE._ts || 0)) {
        mergeInto(remote);
        render();
        toast('Había cambios de otro dispositivo: se han juntado con los tuyos');
      }
    }
    // 2) Protección: no vaciar secciones ni perder muchos datos sin confirmar.
    if (!force && tooSmall()) {
      setSync('⚠️ Sin subir');
      const ls = lostSecs();
      return CF(
        ls.length
          ? `En este dispositivo está vacío lo que en la nube tiene datos: ${ls.join(', ')}. ¿Subirlo y borrar eso de la nube?`
          : `Este dispositivo tiene muchos menos datos que la nube (${nItems(S)} frente a ${cloudN} elementos). ¿Subirlos y sustituir los de la nube?`,
        () => push(true)
      );
    }
    // 3) Se sube una copia fija (si se edita mientras sube, ese cambio se subirá en la siguiente vuelta).
    const snap = JSON.parse(JSON.stringify(S)),
      data = force ? { ...snap, _force: true } : snap;
    // 4) Solo se guarda si la nube sigue en la versión que se acaba de leer (ldb_save). Si otro dispositivo guardó justo
    //    entre medias, se vuelve a leer y juntar (paso 1) en vez de pisar su cambio.
    let { data: res, error } = await sb.rpc('ldb_save', { p_data: data, p_base: remote ? remote._ts || 0 : null });
    if (error && (error.code === 'PGRST202' || (/ldb_save/.test(error.message || '') && /find|exist/i.test(error.message || '')))) {
      logErr('nube/push', error, 'sin ldb_save: se guarda como antes'); // por si la función no está en la base de datos
      ({ error } = await sb.from('ldb_state').upsert({ user_id: user.id, data, updated_at: new Date().toISOString() }));
      res = { ok: !error };
    }
    if (error && /ldb_guard/.test(error.message || '')) {
      setSync('⚠️ Sin subir');
      return CF('La nube no ha aceptado el cambio porque vaciaría una sección o borraría muchos datos. ¿Seguro que quieres hacerlo?', () =>
        push(true)
      );
    }
    if (error) throw error;
    if (!res || !res.ok) {
      // Otro dispositivo guardó entre medias. Nueva marca de hora para este: si los dos guardaron en el mismo
      // milisegundo, al reintentar parecería que ya está al día y se perdería este cambio.
      S._ts = Math.max(Date.now(), (S._ts || 0) + 1);
      try {
        localStorage.setItem(K, JSON.stringify(S));
      } catch (e) {
        logErr('almacenamiento', e, 'reintento');
      }
      if ((push.cf = (push.cf || 0) + 1) <= 5) {
        setSync('Guardando…');
        clearTimeout(pushT);
        pushT = setTimeout(push, 150 + Math.random() * 350);
        return;
      }
      push.cf = 0;
      throw new Error('La nube cambió varias veces seguidas mientras se guardaba');
    }
    push.cf = 0;
    setBase(snap);
    cloudN = nItems(snap);
    cloudSec = Object.keys(SECS).filter(k => secOn(snap, k));
    if (dirty() && cloudOK && !pushT) pushT = setTimeout(push, 900);
    syncOK();
  } catch (e) {
    syncFail('push', e);
  } finally {
    pushing = false;
  }
}
async function cloudInit() {
  if (!cloudCfg() || localMode()) {
    setSync('📱 Solo este dispositivo');
    return 'local';
  }
  if (!window.supabase) {
    setSync('⚠️ Sin conexión');
    return 'offline';
  }
  // Cada llamada a Supabase se corta a los 20 s: con mala cobertura podía quedarse esperando para siempre.
  const fetchT = (u, o = {}) => (o.signal || !AbortSignal.timeout ? fetch(u, o) : fetch(u, { ...o, signal: AbortSignal.timeout(20000) }));
  sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseAnonKey, { global: { fetch: fetchT } });
  const { data } = await sb.auth.getSession();
  if (!data.session) return 'login';
  user = data.session.user;
  await pull();
  return 'ok';
}
/* Aviso al momento entre dispositivos: se escucha la tabla ldb_ping (una fila diminuta con la versión _ts de la nube,
   ver supabase/schema.sql). Si la versión no es la de este dispositivo, se traen los cambios y se repinta.
   Para no perder nada, espera mientras hay una ventana abierta (sus botones guardan sobre los datos de ahora), se está
   escribiendo en un campo del panel o hay una subida pendiente. Si el aviso no funciona, queda lo de siempre:
   se trae lo nuevo al volver a la app. */
let rtCh = null,
  rtT = 0;
function rtStart() {
  if (rtCh || !sb || !user || typeof sb.channel !== 'function') return;
  try {
    rtCh = sb
      .channel('ldb-ping')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ldb_ping', filter: 'user_id=eq.' + user.id }, p =>
        rtPing(p && p.new && p.new.ts)
      )
      .subscribe();
  } catch (e) {
    rtCh = null;
    logErr('nube/aviso', e);
  }
}
/* Mal momento para traer datos y repintar: subida pendiente, ventana abierta o escribiendo en un campo del panel. */
function ocupado() {
  const a = document.activeElement;
  return !!(
    pushT ||
    pushing ||
    document.querySelector('.ov') ||
    (a && a.closest && a.closest('#m') && a.matches('input,textarea,select,[contenteditable]'))
  );
}
const rtNuevo = ts => ts != null && +ts !== (S._ts || 0) && !(BASE && +ts === BASE._ts);
function rtPing(ts) {
  if (!rtNuevo(ts)) return;
  clearTimeout(rtT);
  const go = async () => {
    rtT = 0;
    if (!rtNuevo(ts)) return;
    if (ocupado()) return (rtT = setTimeout(go, 2000));
    if (await pull()) render();
  };
  rtT = setTimeout(go, 300);
}
/* Trae el estado de la nube. Si este dispositivo no tiene cambios sin subir, se queda con la nube;
   si los tiene, push() los junta con lo de la nube y sube el resultado. */
async function pull() {
  if (!sb || !user || pushT) return false;
  try {
    const { remote, same } = await cloudGet();
    let changed = false;
    if (remote) {
      cloudN = nItems(remote);
      cloudSec = Object.keys(SECS).filter(k => secOn(remote, k));
    }
    const wasOK = cloudOK;
    cloudOK = true;
    if (!remote) await push();
    else if ((remote._ts || 0) === (S._ts || 0)) {
      if (!same) setBase(remote);
    } else if (!dirty() || (!BASE && (remote._ts || 0) > (S._ts || 0))) {
      S = normalize(remote);
      localStorage.setItem(K, JSON.stringify(S));
      setBase(remote);
      changed = true;
    } else {
      await push();
      changed = true;
    }
    if (await pullBank()) changed = true;
    if (!pushT && !pushing) syncOK(); // si hay una subida pendiente o en marcha, su estado manda
    rtStart();
    return changed || !wasOK;
  } catch (e) {
    cloudOK = false;
    syncFail('pull', e);
    return false;
  }
}
/* Movimientos que el robot diario ha dejado en bank_tx y aún no hemos incorporado. */
async function pullBank() {
  // Cada consulta puede fallar por separado: se guarda el motivo (BANKERR) y se mantiene lo último que se sabía.
  const errs = [];
  // Una fila por conexión: la de gastos (openbank) es BANK y las de ahorro, SAVCS.
  const st = await sb
    .from('bank_connections')
    .select('id,purpose,aspsp,valid_until,last_sync,last_error,session_id,fail_count,balance,balance_at')
    .eq('user_id', user.id);
  let sc = false;
  if (st.error) errs.push('estado: ' + st.error.message);
  else {
    const cs = st.data || [];
    BANK = cs.find(c => c.id === 'openbank') || null;
    const nc = {};
    cs.filter(c => c.purpose === 'ahorro' && c.session_id).forEach(c => (nc[c.id] = c));
    sc = JSON.stringify(nc) !== JSON.stringify(SAVCS);
    SAVCS = nc;
  }
  const ids = Object.keys(SAVCS);
  if (ids.length) {
    const [sd, stx] = await Promise.all([
      sb.from('savings_daily').select('conn,day,balance').in('conn', ids).order('day', { ascending: true }),
      sb.from('savings_tx').select('conn,id,booking_date,amount,kind').in('conn', ids).order('booking_date', { ascending: true })
    ]);
    if (sd.error || stx.error) errs.push('ahorro: ' + (sd.error || stx.error).message);
    else {
      const nd = {},
        nt = {};
      ids.forEach(k => ((nd[k] = []), (nt[k] = [])));
      (sd.data || []).forEach(x => nd[x.conn] && nd[x.conn].push({ d: x.day, bal: +x.balance }));
      (stx.data || []).forEach(x => nt[x.conn] && nt[x.conn].push({ id: x.id, d: x.booking_date, amt: +x.amount, kind: x.kind }));
      if (JSON.stringify(nd) !== JSON.stringify(SAVDS) || JSON.stringify(nt) !== JSON.stringify(SAVTS)) sc = true;
      SAVDS = nd;
      SAVTS = nt;
    }
  }
  savUse(savTab);
  const [jh, oa] = await Promise.all([
    sb.from('job_health').select('job,last_start,last_ok,last_error,last_error_at,fail_count,run_url'),
    sb.from('ops_alerts').select('key,title,detail,opened_at').eq('open', true)
  ]);
  OPS = {
    jobs: jh.data || (OPS && OPS.jobs) || [],
    alerts: oa.data || (OPS && OPS.alerts) || [],
    err: (jh.error || oa.error || {}).message || ''
  };
  // Retenciones y bizums que el banco aún no ha confirmado: se muestran aparte y no se guardan en S.tx.
  const pd = await sb.from('bank_pending').select('id,booking_date,amount,description').order('booking_date', { ascending: false });
  if (pd.error) errs.push('pendientes: ' + pd.error.message);
  const np = pd.error ? PEND : (pd.data || []).map(p => ({ ...p, amount: +p.amount })),
    pc = JSON.stringify(np) !== JSON.stringify(PEND);
  PEND = np;
  // Movimientos que el robot ha dejado en bank_tx y aún no hemos incorporado, de 1000 en 1000. Los de una misma
  // sincronización comparten la hora de creación, así que se desempata por id para no saltarse ni repetir ninguno.
  const rows = [];
  let after = S.bankLast || '',
    afterId = S.bankLastId || '';
  for (let i = 0; i < 20; i++) {
    let q = sb
      .from('bank_tx')
      .select('id,booking_date,amount,description,created_at')
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .limit(1000);
    if (after) q = afterId ? q.or(`created_at.gt."${after}",and(created_at.eq."${after}",id.gt."${afterId}")`) : q.gt('created_at', after);
    const { data, error } = await q;
    // Red de seguridad: si la consulta con desempate fallara, se vuelve a la de antes (solo por hora) y queda apuntado.
    if (error && afterId) {
      logErr('nube/banco', error, 'consulta con desempate');
      afterId = '';
      i--;
      continue;
    }
    if (error) {
      errs.push('movimientos: ' + error.message);
      break;
    }
    rows.push(...(data || []));
    if (!data || data.length < 1000) break;
    after = data[data.length - 1].created_at;
    afterId = data[data.length - 1].id;
  }
  const be = errs.join(' · '),
    bc = be !== BANKERR;
  BANKERR = be;
  if (be) logErr('nube/banco', new Error(be));
  const hc = await heldUpd();
  if (!rows.length) return pc || bc || sc || hc;
  const r = ingest(
    rows.map(d => ({ id: d.id, date: d.booking_date, amt: +d.amount, desc: d.description || '' })),
    'bank'
  );
  if (r.add) fxLearn(); // una compra a plazos nueva pasa a Facturas en cuanto llega su primer cargo
  S.bankLast = rows[rows.length - 1].created_at;
  S.bankLastId = rows[rows.length - 1].id;
  save();
  if (r.add || r.link) toast(`🏦 Banco: ${r.add} nuevos · ${r.link} enlazados con fijos o facturas`);
  return true;
}
/* Dinero que el saldo del banco ya cuenta pero cuyo movimiento aún no ha mandado: compras retenidas (−) e ingresos (+).
   Openbank no los manda como pendientes, así que se deducen de cómo cambia el saldo entre dos sincronizaciones.
   S.ret (texto JSON, para que al juntar dos dispositivos nunca se mezclen a medias) = {b, at, l}: saldo b de la
   sincronización at, y l = lo que falta por llegar, cada cosa por separado: [{a importe, d día en que se vio, t concepto opcional}].
   Si entre dos sincronizaciones hay a la vez un gasto y un ingreso, solo se ve la diferencia; se corrige al llegar el ingreso. */
const retLee = () => {
  try {
    const r = JSON.parse(S.ret);
    return r && r.at && Array.isArray(r.l) ? r : null;
  } catch (e) {
    return null;
  }
};
// Nueva lista a partir de la anterior (h), el saldo de ahora y los importes que han llegado desde entonces.
function retCalc(h, bal, at, llegan) {
  const c = x => Math.round(x * 100),
    d = iso(new Date(at)),
    l = h.l.map(x => ({ ...x, a: c(x.a) })),
    resto = llegan.map(c).filter(a => {
      const i = l.findIndex(x => x.a === a);
      if (i >= 0) l.splice(i, 1);
      return i < 0;
    }),
    suma = L => L.reduce((s, x) => s + x, 0);
  // Lo que falta por explicar (r): primero se descuenta de lo pendiente si ha llegado algo de ese signo; lo demás es nuevo.
  let r = suma(h.l.map(x => c(x.a))) + c(bal) - c(h.b) - suma(llegan.map(c)) - suma(l.map(x => x.a));
  const sg = r > 0 ? -1 : 1;
  let tope = Math.min(Math.abs(r), Math.abs(suma(resto.filter(a => a * sg > 0))));
  for (const x of l) {
    if (x.a * sg <= 0 || !tope) continue;
    const q = Math.min(tope, Math.abs(x.a));
    x.a -= sg * q;
    r += sg * q;
    tope -= q;
  }
  if (r) l.push({ a: r, d });
  // Una retención anulada deja un − y un + iguales que nunca llegarán: a los 7 días se quitan los dos.
  const viejo = addD(d, -7);
  l.forEach(x => {
    const y = x.a && x.d <= viejo && l.find(z => z.a === -x.a && z.d <= viejo);
    if (y) x.a = y.a = 0;
  });
  return { b: bal, at, l: l.filter(x => x.a).map(x => ({ ...x, a: x.a / 100 })) };
}
async function heldUpd() {
  if (!BANK || BANK.balance == null || !BANK.last_sync) return false;
  const bal = +BANK.balance,
    at = BANK.last_sync,
    h = retLee(),
    antes = JSON.stringify(RET);
  RET = h ? h.l : [];
  const cambia = () => JSON.stringify(RET) !== antes;
  if (!h) {
    S.ret = JSON.stringify({ b: bal, at, l: [] });
    save();
    return cambia();
  }
  // Sin sincronización nueva, o si en la última el banco no dio el saldo (se quedó el viejo), no se toca nada.
  if (new Date(at) <= new Date(h.at) || (BANK.balance_at && new Date(at) - new Date(BANK.balance_at) > 5 * 60e3)) return cambia();
  const r = await sb.from('bank_tx').select('amount').eq('conn', 'openbank').gt('created_at', h.at).lte('created_at', at);
  if (r.error) return cambia();
  const llegan = (r.data || []).map(x => +x.amount);
  if (bal === h.b && !llegan.length) return cambia();
  const n = retCalc(h, bal, at, llegan);
  RET = n.l;
  S.ret = JSON.stringify(n);
  save();
  return cambia();
}
