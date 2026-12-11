// Utilidades compartidas: firma JWT para Enable Banking y llamadas REST a Supabase.
// Solo se ejecuta en GitHub Actions (Node 20, sin dependencias).
import crypto from 'node:crypto';
import fs from 'node:fs';

const API = process.env.EB_API || 'https://api.enablebanking.com'; // EB_API solo en las pruebas

export function env(k) {
  const v = process.env[k];
  if (!v) throw new Error(`Falta el secreto ${k} (GitHub → Settings → Secrets and variables → Actions)`);
  return v.trim();
}

const b64u = s => Buffer.from(s).toString('base64url');
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: env('EB_APP_ID') }));
  const body = b64u(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: now, exp: now + 3600 }));
  const key = env('EB_PRIVATE_KEY').replace(/\\n/g, '\n');
  const sig = crypto.sign('RSA-SHA256', Buffer.from(head + '.' + body), key).toString('base64url');
  return head + '.' + body + '.' + sig;
}

/* Fallos pasajeros seguidos antes de dar una sincronización por fallida. La app usa el mismo número (FAILMAX en js/base.js). */
export const FAILMAX = 3;

/* Errores del banco que suelen ser momentáneos: no merecen correo de GitHub a la primera. */
export const transient = e => e.status === 0 || e.status === 429 || e.status >= 500 || /ASPSP_(ERROR|TIMEOUT|RATE_LIMIT)/.test(e.body || '');

/* Datos de la usuaria cuando ella misma pide la sincronización desde el panel («Actualizar banco»): con ellos el banco
   sabe que está delante y no cuenta la consulta entre las 4 automáticas del día. Nunca se escriben en logs ni resúmenes. */
let PSU = {};
export const setPsu = ({ ip, ua } = {}) => (PSU = ip ? { 'Psu-Ip-Address': ip, ...(ua ? { 'Psu-User-Agent': ua } : {}) } : {});
export const psuOn = () => !!PSU['Psu-Ip-Address'];

export async function eb(path, { method = 'GET', body } = {}, tries = 2) {
  let r, t;
  try {
    r = await fetch(API + path, {
      method,
      headers: { Authorization: 'Bearer ' + jwt(), 'Content-Type': 'application/json', ...PSU },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000) // una llamada colgada no bloquea la sincronización: a los 30 s cuenta como fallo de red
    });
    t = await r.text();
  } catch (e) { r = { ok: false, status: 0, headers: new Headers() }; t = 'Fallo de red: ' + e.message; }
  if (!r.ok) {
    const err = new Error(`Enable Banking ${method} ${path.split('?')[0]} → ${r.status}: ${t.slice(0, 300)}`);
    // Identificador de la petición: es lo que pide el soporte de Enable Banking para buscarla.
    err.status = r.status; err.body = t; err.service = 'enable-banking';
    err.rid = ['x-request-id', 'request-id', 'x-correlation-id', 'traceparent'].map(h => r.headers.get(h)).find(Boolean) || '';
    if (tries > 1 && transient(err)) {
      await new Promise(res => setTimeout(res, 45000));
      return eb(path, { method, body }, tries - 1);
    }
    throw err;
  }
  return t ? JSON.parse(t) : {};
}

/* Supabase: 20 s como máximo por llamada y un reintento si es un fallo de red o del servidor (5xx).
   El error lleva status y service, para no confundir un fallo de Supabase con uno del banco. */
export async function sb(path, { method = 'GET', body, prefer } = {}, tries = 2) {
  const url = env('SUPABASE_URL').replace(/\/$/, ''), key = env('SUPABASE_SERVICE_KEY');
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key; // clave service_role clásica (JWT)
  if (prefer) headers.Prefer = prefer;
  let r, t;
  try {
    r = await fetch(url + '/rest/v1/' + path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(20000) });
    t = await r.text();
  } catch (e) { r = { ok: false, status: 0 }; t = 'Fallo de red: ' + e.message; }
  if (!r.ok) {
    if (tries > 1 && (r.status === 0 || r.status >= 500)) { await new Promise(res => setTimeout(res, 3000)); return sb(path, { method, body, prefer }, tries - 1); }
    throw Object.assign(new Error(`Supabase ${method} ${path.split('?')[0]} → ${r.status}: ${t.slice(0, 300)}`), { status: r.status, service: 'supabase' });
  }
  return t ? JSON.parse(t) : null;
}

export const uid = () => env('LDB_USER_ID');

/* Conexiones con bancos (tabla bank_connections, una fila por conexión). purpose: gastos → Finanzas; ahorro → Inversiones.
   Los movimientos de cada tipo van a tablas distintas (bank_tx / savings_tx), así que nunca se mezclan. */
export const CONNECTIONS = {
  'openbank': { aspsp: 'Openbank', country: 'ES', purpose: 'gastos' },
  // Trade Republic con el permiso de «todas las cuentas» deja la sesión sin ninguna cuenta: se pide para una cuenta
  // concreta con su IBAN, que está en el secreto TR_IBAN de GitHub (nunca en el código).
  'trade-republic': { aspsp: 'Trade Republic', country: 'ES', purpose: 'ahorro', ibanEnv: 'TR_IBAN' },
  // Segunda cuenta de ahorro (10/12/2026). Se pide para «todas las cuentas», como se vinculó en el Control Panel de
  // Enable Banking: pedido solo para su IBAN, Enable Banking daba el permiso por caducado al primer uso (11/12/2026),
  // y antes de vincularla la sesión llegaba sin cuentas. El secreto BK_IBAN queda guardado por si hace falta volver.
  'bankinter': { aspsp: 'Bankinter', country: 'ES', purpose: 'ahorro' }
};
function conn(id) {
  if (!CONNECTIONS[id]) throw new Error(`Conexión desconocida «${id}» (válidas: ${Object.keys(CONNECTIONS).join(', ')})`);
  return CONNECTIONS[id];
}

export async function getStatus(id = 'openbank') {
  conn(id);
  return (await sb(`bank_connections?user_id=eq.${uid()}&id=eq.${encodeURIComponent(id)}&select=*`))[0] || null;
}
export async function setStatus(fields, id = 'openbank') {
  const c = conn(id);
  await sb('bank_connections?on_conflict=user_id,id', {
    method: 'POST', body: { user_id: uid(), id, purpose: c.purpose, country: c.country, ...fields }, prefer: 'resolution=merge-duplicates,return=minimal'
  });
}

/* Saldo de una cuenta a partir de /balances: se prefiere el contable (el que enseña el banco) y, si no lo da, el disponible.
   Devuelve { amount, type } o null. */
export function pickBalance(balances = []) {
  const pref = ['ITBD', 'CLBD', 'ITAV', 'CLAV', 'XPCD'];
  const b = [...balances].sort((x, y) => (pref.indexOf(x.balance_type) + 1 || 99) - (pref.indexOf(y.balance_type) + 1 || 99))[0];
  const amt = b && +(b.balance_amount && b.balance_amount.amount) * (b.credit_debit_indicator === 'DBIT' ? -1 : 1);
  return b && Number.isFinite(amt) ? { amount: amt, type: b.balance_type || '' } : null;
}

/* Dinero retenido que el banco no da como movimiento (Openbank no manda las retenciones): diferencia entre el saldo
   disponible (ya les quita lo retenido) y el contable. Si el contable es el del cierre (CLBD) y el disponible es el de
   ahora (ITAV/XPCD), lo cobrado hoy está en uno y no en el otro: se descuenta (bookedToday, con signo).
   Devuelve { held (negativo = retenido; 0 si no hay o no se puede saber), types }. */
export function heldBalance(balances = [], bookedToday = 0) {
  const by = {};
  for (const b of balances) {
    const a = +(b.balance_amount && b.balance_amount.amount) * (b.credit_debit_indicator === 'DBIT' ? -1 : 1);
    if (b.balance_type && Number.isFinite(a) && !(b.balance_type in by)) by[b.balance_type] = a;
  }
  const types = Object.keys(by);
  const pairs = [['ITBD', 'ITAV', 0], ['ITBD', 'XPCD', 0], ['CLBD', 'CLAV', 0], ['CLBD', 'ITAV', 1], ['CLBD', 'XPCD', 1]];
  const p = pairs.find(([k, a]) => k in by && a in by);
  if (!p) return { held: 0, types };
  const d = Math.round((by[p[1]] - by[p[0]] - (p[2] ? bookedToday : 0)) * 100) / 100;
  return { held: d < 0 ? d : 0, types, pair: p[0] + '/' + p[1] };
}

/* Tipo de un movimiento de la cuenta de ahorro: los intereses (y la retención de impuestos sobre ellos) son «interes»;
   el resto, dinero que se mete («aporte») o se saca («retirada»).
   Si el banco no da ningún texto (Trade Republic solo da fecha e importe), se decide por fecha e importe: los intereses
   se abonan el día 1 y son poca cosa al lado del saldo. Una entrada en los días 1 o 2 de hasta el 0,6 % del saldo es
   interés (cubre hasta ~7 % anual) y una salida de hasta el 0,2 %, su retención. Una aportación o retirada muy pequeña
   justo esos días se tomaría por interés; se puede corregir con un apunte a mano. */
export function savKind(amount, desc = '', { date = '', balance = 0 } = {}) {
  if (!amount) return 'otro';
  if (amount > 0 && /inter[eé]s|interest|zins/i.test(desc)) return 'interes';
  if (amount < 0 && /impuesto|retenci[oó]n|\btax|steuer/i.test(desc)) return 'interes';
  if (!desc && balance > 0 && /^\d{4}-\d{2}-0[12]$/.test(date)) {
    const r = Math.abs(amount) / balance;
    if ((amount > 0 && r <= 0.006) || (amount < 0 && r <= 0.002)) return 'interes';
  }
  return amount > 0 ? 'aporte' : 'retirada';
}

/* Escribe en el resumen visible de la ejecución de GitHub Actions. */
export function summary(md) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  else console.log(md);
}
