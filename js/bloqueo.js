'use strict';
/* Bloqueo con huella (o cara, Windows Hello o el PIN del dispositivo), solo en el dispositivo donde se activa.
   Usa WebAuthn: el dispositivo comprueba la huella y el panel solo recibe «sí» o «no» (nunca ve la huella).
   Tapa la pantalla al abrir el panel y al volver a él tras un rato fuera. Es un cierre de pantalla: los datos siguen
   guardados igual en el dispositivo, y en la nube los protege la sesión. Se guarda en localStorage (no en S), porque
   cada dispositivo tiene su propia huella. */
const LK = 'ldb-lock',
  LKM = 'ldb-lock-min';
let lockOn = false,
  lockBusy = false,
  lockHid = 0,
  lockQuiet = 0,
  lockAv = false;
const lsGet = k => {
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
};
const lockId = () => lsGet(LK) || '';
// Minutos fuera del panel tras los que vuelve a pedir la huella (-1: solo al abrirlo).
const lockMin = () => {
  const m = lsGet(LKM);
  return m === null || !isFinite(+m) ? 5 : +m;
};
const b64u = buf =>
  btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
const ub64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
(async () => {
  try {
    lockAv = !!(window.PublicKeyCredential && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch (e) {
    lockAv = false;
  }
})();

function lockShow() {
  if (lockOn || !lockId()) return;
  lockOn = true;
  const d = document.createElement('div');
  d.id = 'lock';
  d.setAttribute('role', 'dialog');
  d.setAttribute('aria-modal', 'true');
  d.setAttribute('aria-label', 'Panel bloqueado');
  d.innerHTML = `<div class="lockb"><div class="logo"><i><b></b><b></b><b></b><b></b></i></div><h2>${APP}</h2><div class="sub">${I('lock', 'sm')} Bloqueado</div>
  <button class="lockfp" data-a="unlock" aria-label="Desbloquear con huella">${I('fingerprint')}</button><div class="lockt">Toca para desbloquear</div>
  <div class="lockmsg" id="lockmsg" role="status"></div><div id="lockpw"></div>
  ${cloudCfg() && lsGet('ldb-local') !== '1' ? `<button class="lnk" data-a="lockpw">¿No funciona la huella? Entrar con la contraseña</button>` : ''}</div>`;
  document.body.append(d);
  document.body.classList.add('locked');
}
function lockHide() {
  lockOn = false;
  lockQuiet = Date.now();
  document.body.classList.remove('locked');
  $('#lock')?.remove();
}
/* Pide la huella. auto: al abrir (algunos móviles solo la piden tras tocar un botón; entonces no se muestra error). */
async function unlock(auto) {
  if (lockBusy || !lockOn) return;
  lockBusy = true;
  const msg = $('#lockmsg');
  if (msg) msg.textContent = '';
  try {
    const c = await navigator.credentials.get({
      publicKey: {
        challenge: rnd(32),
        allowCredentials: [{ type: 'public-key', id: ub64(lockId()), transports: ['internal'] }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    // Byte 32 de authenticatorData: la bandera 4 dice que el dispositivo comprobó la huella, la cara o el PIN.
    if (!c || !(new Uint8Array(c.response.authenticatorData)[32] & 4)) throw new Error('sin comprobar');
    lockHide();
  } catch (e) {
    if (!auto && $('#lockmsg'))
      $('#lockmsg').textContent =
        e && e.name === 'NotAllowedError'
          ? 'No se ha comprobado. Toca la huella para intentarlo otra vez.'
          : 'No se pudo comprobar la huella. Inténtalo otra vez.';
  } finally {
    lockBusy = false;
  }
}
/* Al abrir el panel (lo llama arranque.js antes de nada). */
function lockInit() {
  if (!lockId()) return;
  lockShow();
  unlock(true);
}
// Al volver al panel tras un rato fuera, se bloquea otra vez. Mientras se pide la huella (o justo después) el panel
// también se oculta un momento: eso no cuenta.
document.addEventListener('visibilitychange', () => {
  if (!lockId() || lockBusy || Date.now() - lockQuiet < 3000) return;
  if (document.visibilityState === 'hidden') {
    if (!lockOn) lockHid = Date.now();
    return;
  }
  const m = lockMin();
  if (!lockOn && lockHid && m >= 0 && Date.now() - lockHid >= m * 6e4) {
    lockShow();
    unlock(true);
  }
  lockHid = 0;
});

/* Fila de Ajustes (en «Cuenta y sincronización»). */
function lockRows() {
  const on = !!lockId();
  if (!on && !lockAv)
    return `<div class="row"><span class="g">Bloqueo con huella<em class="mu">Este dispositivo o navegador no permite usar la huella.</em></span></div>`;
  return `<div class="row"><span class="g">Bloqueo con huella<em class="mu">Pide la huella (o la cara o el PIN del móvil) para abrir el panel. Solo en este dispositivo.</em></span><div class="seg">${[
    [1, 'Sí'],
    [0, 'No']
  ]
    .map(([k, n]) => `<button class="${+on === k ? 'on' : ''}" data-a="lockset" data-i="${k}">${n}</button>`)
    .join('')}</div></div>${
    on
      ? `<div class="row lkr"><span class="g">Volver a pedirla<em class="mu">Si sales del panel y vuelves pasado este tiempo.</em></span><div class="seg">${[
          [1, '1 min'],
          [5, '5 min'],
          [30, '30 min'],
          [-1, 'Al abrir']
        ]
          .map(([k, n]) => `<button class="${lockMin() === k ? 'on' : ''}" data-a="lockmin" data-i="${k}">${n}</button>`)
          .join('')}</div></div>`
      : ''
  }`;
}

Object.assign(A, {
  unlock: () => unlock(false),
  lockset: async k => {
    if (+k === 0) {
      if (!lockId()) return;
      return CF('¿Quitar el bloqueo con huella en este dispositivo?', () => {
        localStorage.removeItem(LK);
        render();
        toast('Bloqueo con huella quitado');
      });
    }
    if (lockId()) return;
    try {
      const c = await navigator.credentials.create({
        publicKey: {
          rp: { name: APP },
          user: { id: rnd(16), name: 'Bloqueo del panel', displayName: 'Bloqueo del panel' },
          challenge: rnd(32),
          pubKeyCredParams: [
            { type: 'public-key', alg: -7 },
            { type: 'public-key', alg: -257 }
          ],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
          attestation: 'none',
          timeout: 60000
        }
      });
      localStorage.setItem(LK, b64u(c.rawId));
      lockQuiet = Date.now();
      render();
      toast('🔒 Listo: el panel pedirá tu huella al abrirlo');
    } catch (e) {
      if (e && e.name !== 'NotAllowedError') logErr('bloqueo', e, 'activar huella');
      toast(e && e.name === 'NotAllowedError' ? 'No se ha activado (cancelado)' : 'No se pudo activar la huella en este dispositivo');
    }
  },
  lockmin: k => {
    localStorage.setItem(LKM, String(+k));
    render();
  },
  // Plan B si la huella deja de funcionar (por ejemplo, tras cambiar las huellas del móvil): la contraseña de la cuenta.
  lockpw: () => {
    const b = $('#lockpw');
    if (!b) return;
    b.innerHTML = `<div class="fs"><label>Email<input id="lke" type="email" autocomplete="username" inputmode="email" value="${esc((user && user.email) || '')}"></label><label>Contraseña<input id="lkp" type="password" autocomplete="current-password"></label></div><button class="btn" style="width:100%" data-a="lockpwok">Entrar</button>`;
    b.querySelector('#lkp').onkeydown = e => e.key === 'Enter' && A.lockpwok();
    (user ? $('#lkp') : $('#lke')).focus();
    document.querySelector('#lock [data-a=lockpw]')?.remove();
  },
  lockpwok: async () => {
    const email = ($('#lke')?.value || '').trim(),
      password = $('#lkp')?.value || '';
    if (!email || !password) return toast('Escribe email y contraseña');
    try {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error || !data.user || (user && data.user.id !== user.id)) return toast('Email o contraseña incorrectos');
    } catch (e) {
      return toast('Sin conexión: no se puede comprobar la contraseña');
    }
    lockHide();
    toast('Desbloqueado. Si la huella falla, quita y vuelve a activar el bloqueo en Ajustes.');
  }
});
