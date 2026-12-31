'use strict';
/* ---------- Entreno: dibujo animado de cada ejercicio (Salud → Entreno) ----------
   Una mujer en estilo ilustración plana, de perfil (v 's', mirando a la derecha) o de frente (v 'f'), dibujada en SVG:
   no pesa nada, funciona sin internet y no tiene derechos de terceros.
   Una postura: cadera (x, y), ángulo del tronco t (0 = abajo, 90 = derecha, 180 = arriba, 270 = izquierda), giro de la
   cabeza h, curva de la espalda cv (+ = arqueada hacia arriba), inclinación de los pies pd (+ = de puntillas) y cada
   brazo o pierna como dos ángulos absolutos [a1, a2] o como el punto al que llega [x, y, b] (b = hacia qué lado se dobla).
   De frente, ln/an son la pierna y el brazo de la izquierda de la pantalla. De perfil, ln/an son los de delante.
   Un ejercicio tiene varias posturas (k) y el dibujo pasa de una a otra en bucle (ms = una vuelta entera).
   Si un ejercicio tiene vídeo (vid), el reproductor lo enseña en lugar del dibujo. */
const EG = 212, // suelo
  EP = EG - 4, // altura del tobillo con el pie apoyado
  EM = EG - 3, // altura de la muñeca con la mano apoyada
  EL = { tor: 55, th: 46, sh: 44, ua: 31, fa: 27 };
const edV = (a, l) => [Math.sin((a * Math.PI) / 180) * l, Math.cos((a * Math.PI) / 180) * l],
  edAdd = (p, q) => [p[0] + q[0], p[1] + q[1]],
  edMul = (p, k) => [p[0] * k, p[1] * k],
  edNor = p => {
    const l = Math.hypot(p[0], p[1]) || 1;
    return [p[0] / l, p[1] / l];
  },
  edRot = (p, a) => {
    const r = (a * Math.PI) / 180,
      c = Math.cos(r),
      s = Math.sin(r);
    return [p[0] * c - p[1] * s, p[0] * s + p[1] * c];
  },
  edAng = (dx, dy) => (Math.atan2(dx, dy) * 180) / Math.PI;
// Dos huesos que llegan a un punto (rodilla o codo).
function edIk(r, t, l1, l2, b) {
  const dx = t[0] - r[0],
    dy = t[1] - r[1],
    d = Math.max(1, Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01)),
    a = Math.atan2(dy, dx),
    c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)))),
    k = a + b * c;
  return [r[0] + Math.cos(k) * l1, r[1] + Math.sin(k) * l1];
}
function edLimb(root, s, l1, l2) {
  if (s.length === 3) {
    const j = edIk(root, s, l1, l2, s[2] < 0 ? -1 : 1);
    return [j, edAdd(j, edMul(edNor([s[0] - j[0], s[1] - j[1]]), l2))];
  }
  const j = edAdd(root, edV(s[0], l1));
  return [j, edAdd(j, edV(s[1], l2))];
}
function edPose(P) {
  const f = P.v === 'f',
    d = edV(P.t, 1),
    n = [-d[1], d[0]],
    hip = [P.x, P.y],
    sh = edAdd(hip, edMul(d, EL.tor)),
    hd = edV(P.t + (P.h || 0), 1),
    s0 = edAdd(sh, edMul(d, -3)),
    hL = edAdd(hip, edMul(n, f ? -7.5 : 0)),
    hR = edAdd(hip, edMul(n, f ? 7.5 : 0)),
    sL = edAdd(s0, edMul(n, f ? -12.5 : 0)),
    sR = edAdd(s0, edMul(n, f ? 12.5 : 0));
  return {
    f,
    P,
    hip,
    sh,
    d,
    n,
    hd,
    hL,
    hR,
    sL,
    sR,
    // De frente, b de las piernas: -1 en la izquierda y 1 en la derecha = rodillas hacia fuera.
    ln: edLimb(hL, f && P.ln.length === 3 ? [P.ln[0], P.ln[1], -P.ln[2]] : P.ln, EL.th, EL.sh),
    lf: edLimb(hR, f && P.lf.length === 3 ? [P.lf[0], P.lf[1], -P.lf[2]] : P.lf, EL.th, EL.sh),
    an: edLimb(sL, P.an, EL.ua, EL.fa),
    af: edLimb(sR, P.af, EL.ua, EL.fa)
  };
}
// Postura intermedia entre A y B (k de 0 a 1).
function edMix(A, B, k) {
  const o = {};
  for (const n in A) {
    const a = A[n],
      b = B[n];
    o[n] = Array.isArray(a) ? a.map((x, i) => (i === 2 ? x : x + (b[i] - x) * k)) : typeof a === 'number' ? a + ((b ?? a) - a) * k : a;
  }
  return o;
}
// Postura del ejercicio a los «ms» milisegundos de empezar (va y viene por sus posturas suavizando).
function edEn(ej, ms) {
  const K = ej.k;
  if (K.length < 2) return K[0];
  const ph = ((((ms % ej.ms) + ej.ms) % ej.ms) / ej.ms) * K.length,
    i = Math.floor(ph),
    x = ph - i;
  return edMix(K[i], K[(i + 1) % K.length], (1 - Math.cos(Math.PI * x)) / 2);
}

/* ---------- Piezas del dibujo ---------- */
const edF = n => n.toFixed(1),
  edPt = p => edF(p[0]) + ',' + edF(p[1]);
const EDC = {
  piel: '#c98a68',
  piel2: '#a96c4f',
  ropa: '#2f2b31',
  ropa2: '#48424d',
  pelo: '#2a1d18',
  manc: '#3d3b40',
  banda: '#e3788d'
};
// Pieza redondeada que se estrecha de a (radio r1) a b (radio r2).
function edCap(a, b, r1, r2, c) {
  const [nx, ny] = edNor([a[1] - b[1], b[0] - a[0]]);
  return `<path d="M${edPt([a[0] + nx * r1, a[1] + ny * r1])}L${edPt([b[0] + nx * r2, b[1] + ny * r2])}L${edPt([b[0] - nx * r2, b[1] - ny * r2])}L${edPt([a[0] - nx * r1, a[1] - ny * r1])}Z" fill="${c}"/><circle cx="${edF(a[0])}" cy="${edF(a[1])}" r="${r1}" fill="${c}"/><circle cx="${edF(b[0])}" cy="${edF(b[1])}" r="${r2}" fill="${c}"/>`;
}
// Curva suave y cerrada que pasa por los puntos.
function edSuave(P) {
  const n = P.length;
  let d = `M${edPt(P[0])}`;
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n],
      p1 = P[i],
      p2 = P[(i + 1) % n],
      p3 = P[(i + 2) % n];
    d += `C${edPt([p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6])} ${edPt([p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6])} ${edPt(p2)}`;
  }
  return d + 'Z';
}
/* Silueta del tronco entre s0 y s1 (0 = cadera, 1 = hombro). De perfil: ancho por delante y por detrás; de frente, igual a los dos lados. */
const ED_TS = [
  [-0.14, 8, 11],
  [0, 11, 14.5],
  [0.22, 10, 12],
  [0.46, 8.5, 8.5],
  [0.62, 10, 8.8],
  [0.74, 12.5, 9.2],
  [0.88, 10, 9.4],
  [1, 7.5, 8.5],
  [1.08, 4.5, 6]
];
const ED_TF = [
  [-0.12, 12],
  [0, 15],
  [0.22, 13.5],
  [0.46, 10.5],
  [0.64, 11.8],
  [0.8, 13],
  [0.93, 14],
  [1.03, 11],
  [1.08, 6]
];
function edTronco(p, s0, s1, c) {
  const at = x => edAdd(p.hip, edMul(p.d, x * EL.tor)),
    cv = p.P.cv || 0;
  if (p.f) {
    const A = ED_TF.filter(x => x[0] >= s0 && x[0] <= s1);
    const fr = A.map(([x, w]) => edAdd(at(x), edMul(p.n, w))),
      bk = A.map(([x, w]) => edAdd(at(x), edMul(p.n, -w))).reverse();
    return `<path d="${edSuave([...fr, ...bk])}" fill="${c}"/>`;
  }
  const A = ED_TS.filter(x => x[0] >= s0 && x[0] <= s1),
    o = x => edMul(p.n, -cv * Math.sin(Math.PI * Math.max(0, Math.min(1, x))));
  const fr = A.map(([x, f]) => edAdd(edAdd(at(x), edMul(p.n, f)), o(x))),
    bk = A.map(([x, , b]) => edAdd(edAdd(at(x), edMul(p.n, -b)), o(x))).reverse();
  return `<path d="${edSuave([...fr, ...bk])}" fill="${c}"/>`;
}
function edPierna(p, hip, [k, a], cerca) {
  const r = cerca ? EDC.ropa : EDC.ropa2,
    pi = cerca ? EDC.piel : EDC.piel2,
    s = edNor([a[0] - k[0], a[1] - k[1]]);
  // Pie: de perfil, talón detrás del tobillo y punta hacia delante (girado si va de puntillas);
  // de frente, ancho y apoyado, con la punta un poco hacia fuera.
  const pie = p.f
    ? (() => {
        const o = edMul(p.n, hip === p.hL ? -1 : 1);
        return edCap(edAdd(edAdd(a, edMul(s, 2)), edMul(o, -2.5)), edAdd(edAdd(a, edMul(s, 3)), edMul(o, 5.5)), 3.6, 3.3, pi);
      })()
    : (() => {
        const f = edRot([s[1], -s[0]], p.P.pd || 0),
          b = edAdd(a, edMul(s, 1.5));
        return edCap(edAdd(b, edMul(f, -4)), edAdd(b, edMul(f, 13)), 4, 2.4, pi);
      })();
  return edCap(hip, k, p.f ? 9 : 10, 6.5, r) + edCap(k, a, 6.3, 3.8, pi) + edCap(k, edAdd(k, edMul(s, EL.sh * 0.8)), 6.5, 4.6, r) + pie;
}
function edBrazo(sh, [e, w], cerca) {
  const c = cerca ? EDC.piel : EDC.piel2,
    s = edNor([w[0] - e[0], w[1] - e[1]]);
  return edCap(sh, e, 5.6, 4, c) + edCap(e, w, 4, 3.2, c) + edCap(w, edAdd(w, edMul(s, 6)), 3.8, 3, c);
}
function edCabeza(p) {
  const nh = [-p.hd[1], p.hd[0]],
    c = edAdd(p.sh, edMul(p.hd, 20)),
    rot = edF(edAng(p.hd[0], -p.hd[1])),
    cuello = edCap(p.sh, edAdd(p.sh, edMul(p.hd, 11)), 4.8, 4.2, EDC.piel);
  const elip = (q, rx, ry) =>
    `<ellipse cx="${edF(q[0])}" cy="${edF(q[1])}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${edF(q[0])} ${edF(q[1])})" fill="${EDC.piel}"/>`;
  const circ = (q, r, col) => `<circle cx="${edF(q[0])}" cy="${edF(q[1])}" r="${r}" fill="${col}"/>`;
  if (p.f) {
    const ojos = [-3.3, 3.3].map(k => circ(edAdd(edAdd(c, edMul(p.n, k)), edMul(p.hd, -0.5)), 0.95, EDC.pelo)).join('');
    return (
      cuello +
      circ(edAdd(c, edMul(p.hd, 11)), 6, EDC.pelo) +
      circ(edAdd(c, edMul(p.hd, 1.2)), 11, EDC.pelo) +
      elip(edAdd(c, edMul(p.hd, -1.6)), 8.3, 9.4) +
      ojos
    );
  }
  return (
    cuello +
    circ(edAdd(c, edAdd(edMul(p.hd, 7), edMul(nh, -8))), 5.8, EDC.pelo) +
    circ(edAdd(c, edAdd(edMul(p.hd, 2.2), edMul(nh, -2.4))), 10.4, EDC.pelo) +
    elip(edAdd(c, edAdd(edMul(nh, 2.6), edMul(p.hd, -1.8))), 8, 8.8) +
    circ(edAdd(c, edAdd(edMul(nh, 6.5), edMul(p.hd, 1))), 0.9, EDC.pelo)
  );
}
/* Habitación: pared, suelo de madera, planta, cuadro y esterilla. Se dibuja más grande que el encuadre para que
   llene el hueco aunque el recuadro sea más ancho o más alto. */
function edEscena() {
  return `<rect x="-400" y="-400" width="1100" height="${EG + 406}" fill="url(#edpared)"/><rect x="-400" y="${EG + 6}" width="1100" height="400" fill="#cf9f7b"/>
 ${[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(i => `<path d="M${i * 50 - 30},${EG + 80}L${i * 50 + 10},${EG + 6}" stroke="#bf8d69" stroke-width="2"/>`).join('')}
 <rect x="236" y="34" width="40" height="52" rx="3" fill="#f1e3d6" stroke="#d9bca4" stroke-width="4"/><path d="M246,74l8-12 6 8 4-5 6 9z" fill="#e2c7b0"/>
 <path d="M30,${EG + 6}V${EG - 44}Q30,${EG - 62} 46,${EG - 70}" stroke="#a7b59a" stroke-width="3" fill="none"/><ellipse cx="40" cy="${EG - 66}" rx="10" ry="5" fill="#a7b59a" transform="rotate(-30 40 ${EG - 66})"/><ellipse cx="52" cy="${EG - 74}" rx="9" ry="4.5" fill="#b8c4aa" transform="rotate(20 52 ${EG - 74})"/><ellipse cx="22" cy="${EG - 40}" rx="9" ry="4" fill="#b8c4aa" transform="rotate(35 22 ${EG - 40})"/><rect x="21" y="${EG - 20}" width="19" height="26" rx="3" fill="#d6b79c"/>`;
}
const edMat = () => `<rect x="20" y="${EG + 1}" width="260" height="9" rx="4.5" fill="#5a524c"/>`;
// Accesorios: pared, cajón o silla, mancuernas y banda elástica.
function edProps(p, op) {
  let ant = '',
    des = '';
  if (op.pared) {
    const { x, d } = op.pared;
    ant += `<rect x="${d === 'i' ? -400 : x}" y="-400" width="${d === 'i' ? x + 400 : 700}" height="${EG + 406}" fill="#e2cab5"/><rect x="${d === 'i' ? x - 4 : x}" y="-400" width="4" height="${EG + 406}" fill="#d4b89f"/>`;
  }
  if (op.caja) {
    const [x1, x2, y] = op.caja;
    ant += `<rect x="${x1}" y="${y}" width="${x2 - x1}" height="${EG + 6 - y}" rx="4" fill="#a97a58"/><rect x="${x1 - 3}" y="${y - 2}" width="${x2 - x1 + 6}" height="9" rx="4" fill="#c49470"/>`;
  }
  if (op.manc)
    [p.an, p.af].forEach(([e, w], i) => {
      const s = edNor([w[0] - e[0], w[1] - e[1]]),
        c = edAdd(w, edMul(s, 4));
      des += p.f
        ? `<g transform="rotate(${edF(-edAng(s[0], s[1]))} ${edF(c[0])} ${edF(c[1])})"><rect x="${edF(c[0] - 9)}" y="${edF(c[1] - 2)}" width="18" height="4" rx="2" fill="${EDC.manc}"/><rect x="${edF(c[0] - 11)}" y="${edF(c[1] - 5)}" width="5" height="10" rx="2" fill="${EDC.manc}"/><rect x="${edF(c[0] + 6)}" y="${edF(c[1] - 5)}" width="5" height="10" rx="2" fill="${EDC.manc}"/></g>`
        : `<circle cx="${edF(c[0])}" cy="${edF(c[1])}" r="${i ? 5.2 : 6}" fill="${i ? '#57545a' : EDC.manc}"/><circle cx="${edF(c[0])}" cy="${edF(c[1])}" r="2.2" fill="#77747a"/>`;
    });
  if (op.banda) {
    const P = {
      r: [p.ln[0], p.lf[0]],
      p: [p.ln[1], p.lf[1]],
      m: [p.an[1], p.af[1]],
      mp: [p.an[1], p.ln[1]]
    }[op.banda];
    if (P) des += `<path d="M${edPt(P[0])}L${edPt(P[1])}" stroke="${EDC.banda}" stroke-width="3" stroke-linecap="round"/>`;
  }
  return [ant, des];
}
/* Dibujo completo de una postura. op: {mini (sin habitación), pared, caja, manc, banda, fib}. */
function edSvg(P, op = {}) {
  if (op.fib) return edFibSvg(P, op); // con Fibra (entreno-fibra.js)
  const p = edPose(P),
    [ant, des] = edProps(p, op);
  const cuerpo = p.f
    ? edPierna(p, p.hL, p.ln, 1) +
      edPierna(p, p.hR, p.lf, 1) +
      edTronco(p, -1, 2, EDC.piel) +
      edTronco(p, 0.6, 2, EDC.ropa) +
      edTronco(p, -1, 0.32, EDC.ropa) +
      edCabeza(p) +
      edBrazo(p.sL, p.an, 1) +
      edBrazo(p.sR, p.af, 1)
    : edBrazo(p.sR, p.af, 0) +
      edPierna(p, p.hR, p.lf, 0) +
      edTronco(p, -1, 2, EDC.piel) +
      edTronco(p, 0.55, 2, EDC.ropa) +
      edTronco(p, -1, 0.34, EDC.ropa) +
      edPierna(p, p.hL, p.ln, 1) +
      edCabeza(p) +
      edBrazo(p.sL, p.an, 1);
  return (op.mini ? '' : edEscena()) + ant + edMat() + cuerpo + des;
}
// <svg> vacío listo para pintar (el degradado de la pared va dentro de cada uno).
const edCaja = (cls = '', extra = '') =>
  `<svg class="edsvg ${cls}" viewBox="0 0 300 250" preserveAspectRatio="xMidYMax meet" aria-hidden="true"${extra}><defs><linearGradient id="edpared" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3e4d6"/><stop offset="1" stop-color="#e8cfbb"/></linearGradient></defs><g></g></svg>`;
function edPinta(svg, P, op) {
  const g = svg && svg.querySelector('g');
  if (g) g.innerHTML = edSvg(P, op);
}

/* ---------- Animación ----------
   Cada <svg> con ejercicio se apunta aquí y se repinta unas 30 veces por segundo mientras esté en la página.
   svg._t0 marca el principio (el reproductor lo ajusta para que las repeticiones del dibujo vayan con la cuenta)
   y svg._pausa lo deja quieto. */
const ED_ANIM = new Set();
let edRaf = 0;
function edAnima(svg, ej, op = {}, t0) {
  if (!svg || !ej) return;
  svg._ej = ej;
  svg._op = { ...(ej.op || {}), ...op };
  svg._t0 = t0 ?? performance.now();
  svg._pausa = false;
  edPinta(svg, edEn(ej, 0), svg._op);
  ED_ANIM.add(svg);
  if (!edRaf) edRaf = requestAnimationFrame(edLoop);
}
function edLoop(now) {
  edRaf = 0;
  ED_ANIM.forEach(s => {
    if (!s.isConnected) return ED_ANIM.delete(s);
    if (s._pausa || now - (s._ult || 0) < 33) return;
    s._ult = now;
    edPinta(s, edEn(s._ej, now - s._t0), s._op);
  });
  if (ED_ANIM.size) edRaf = requestAnimationFrame(edLoop);
}
// Encuadre ajustado al cuerpo (cabeza incluida) en todas las posturas del ejercicio, con la proporción r (ancho/alto).
function edEncuadre(ej, r = 1.13) {
  const L = [];
  ej.k.forEach(P => {
    const p = edPose(P),
      c = edAdd(p.sh, edMul(p.hd, 20));
    L.push(p.hip, p.sh, ...p.ln, ...p.lf, ...p.an, ...p.af, [c[0] - 14, c[1]], [c[0] + 14, c[1]], [c[0], c[1] - 17]);
  });
  const X = L.map(a => a[0]),
    y1 = EG + 20;
  let x0 = Math.min(...X) - 10,
    y0 = Math.min(...L.map(a => a[1])) - 9,
    w = Math.max(...X) + 10 - x0,
    h = y1 - y0;
  if (w / h < r) {
    x0 -= (h * r - w) / 2;
    w = h * r;
  } else {
    h = w / r;
    y0 = y1 - h;
  }
  return [x0, y0, w, h].map(n => Math.round(n)).join(' ');
}
// Pone en marcha los dibujos que haya en la página (data-ej = id del ejercicio; data-quieto = solo la primera postura).
// Los pequeños (mini) y los de fondo liso (data-plano) se acercan al cuerpo.
function edVivos(root = document) {
  // Primero se miden todos y luego se pintan (mezclarlo obliga al navegador a recolocar la página en cada uno).
  const L = [...root.querySelectorAll('svg.edsvg[data-ej]')].map(s => [s, s.clientWidth / s.clientHeight]);
  L.forEach(([s, r]) => {
    if (s._ej && s._ej.id === s.dataset.ej) return;
    const ej = typeof entEj === 'function' ? entEj(s.dataset.ej) : null;
    if (!ej) return;
    const op = { mini: s.classList.contains('mini') || s.dataset.plano != null, ...(ej.op || {}) };
    if (op.mini) {
      s.setAttribute('viewBox', edEncuadre(ej, r > 0 && isFinite(r) ? r : undefined));
      s.setAttribute('preserveAspectRatio', 'xMidYMax slice');
    }
    if (s.dataset.quieto != null) {
      s._ej = ej;
      edPinta(s, ej.k[ej.kq || 0], op);
    } else edAnima(s, ej, op);
  });
}
