'use strict';
/* ---------- Entreno con Fibra Performance: plataforma, brazos, barra y gomas (Salud → Entreno → «Con Fibra») ----------
   Va aparte del plan de siempre: estos ejercicios (ENT_FIB) no salen en sus rutinas, sesiones rápidas ni biblioteca.
   Se apuntan gomas, no kilos: los kg son una orientación (unos ENT_KG por goma, con la goma estirada del todo).
   S.entreno.gom: {ejercicio: gomas} (las que usa en cada uno) S.entreno.fibu: {m: 1 si lo último elegido fue Fibra, r: rutina}
   y S.entreno.fibl: {ids, r} (último entreno libre con Fibra: ejercicios y series).
   Sus entrenos hechos llevan tipo «FIB», fib: clave de la rutina («LIB» si es libre) y gom: {ejercicio: gomas con las que se hizo}. */
const ENT_KG = 5,
  ENT_GMAX = 24; // gomas que caben en cada brazo

/* ---------- Dibujo del equipo ----------
   op.fib: {m, x, y, sep, pies, una, atras, d, asa, mat, rod}
   m: «suelo» (un brazo a cada lado de la plataforma), «delante» (un solo brazo delante), «centro» (un solo brazo cruzado en el centro), «ancla» (correa en una puerta) o «alto» (en lo alto);
   x: centro de la plataforma o sitio de la puerta; y: altura de la correa; sep: una goma en cada mano (sin barra); pies: las gomas van a los pies; una: solo a la mano o pierna de delante;
   atras: las gomas salen solo del final de la plataforma (1 izquierda, 2 derecha); d «i»: la puerta queda detrás (a la izquierda);
   asa: gomas cogidas directamente; mat: con esterilla; rod: de rodillas y de frente. */
const FC = {
  goma: '#e8590c',
  goma2: '#b8430a',
  acero: '#2b2a2e',
  acero2: '#5b585f',
  plat: '#46434a',
  plat2: '#5f5b64',
  correa: '#6b5f58',
  barra: '#1f1e22'
};
const edLin = (a, b, w, c) => `<path d="M${edPt(a)}L${edPt(b)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`,
  edPto = (a, r, c) => `<circle cx="${edF(a[0])}" cy="${edF(a[1])}" r="${r}" fill="${c}"/>`,
  // Dos gomas de a hasta b, abiertas en a y juntas en b.
  edGomas = (a, b, c) => {
    const q = edNor([a[1] - b[1], b[0] - a[0]]);
    return [-0.5, 0.5].map(o => edLin(edAdd(a, edMul(q, o * 1.15)), edAdd(b, edMul(q, o * 0.55)), 1.1, c)).join('');
  },
  edMano = ([e, w]) => edAdd(w, edMul(edNor([w[0] - e[0], w[1] - e[1]]), 4));
function edPlataforma(x) {
  const y = EG + 3;
  return `<path d="M${edPt([x - 33, y + 1])}L${edPt([x + 33, y + 1])}L${edPt([x + 40, y - 6])}L${edPt([x - 26, y - 6])}Z" fill="${FC.plat2}"/><rect x="${x - 33}" y="${y + 1}" width="66" height="5" fill="${FC.plat}"/>`;
}
// Capas del equipo, de atrás hacia delante.
function edFibCapas(p, f) {
  const N = f.pies ? p.ln[1] : edMano(p.an),
    F = f.pies ? p.lf[1] : edMano(p.af),
    barra = (a, b) => edLin(a, b, 5, FC.barra) + edPto(a, 3.4, FC.barra);
  if (p.f) {
    // De frente: los brazos del aparato se ven de punta, uno a cada lado.
    const y = EG + 3,
      a = [f.x - 37, y],
      b = [f.x + 37, y];
    return {
      suelo: `<path d="M${edPt([f.x - 33, y + 1])}L${edPt([f.x + 33, y + 1])}L${edPt([f.x + 27, y - 7])}L${edPt([f.x - 27, y - 7])}Z" fill="${FC.plat2}"/><rect x="${f.x - 33}" y="${y + 1}" width="66" height="5" fill="${FC.plat}"/>`,
      medio: '',
      delante:
        edGomas(a, N, FC.goma) +
        edGomas(b, F, FC.goma) +
        edPto(a, 5, FC.acero) +
        edPto(b, 5, FC.acero) +
        (f.sep ? '' : edLin([Math.min(N[0], F[0]) - 14, N[1]], [Math.max(N[0], F[0]) + 14, F[1]], 5, FC.barra))
    };
  }
  if (f.m === 'suelo') {
    const { x } = f,
      y = EG + 3,
      a = [x - 36, y],
      b = [x + 36, y],
      a2 = [x - 29, y - 8],
      b2 = [x + 43, y - 8],
      suelto = f.sep || f.pies,
      cer = suelto ? N : [N[0] - 5, N[1] + 3],
      lej = suelto ? F : [N[0] + 7, N[1] - 6];
    return {
      suelo:
        edPlataforma(x) +
        edLin(a2, b2, 3.6, FC.acero2) +
        edPto(a2, 3, FC.acero2) +
        edPto(b2, 3, FC.acero2) +
        (f.atras === 2 || f.una ? '' : edGomas(a2, lej, FC.goma2)) +
        (f.atras === 1 || f.una ? '' : edGomas(b2, lej, FC.goma2)),
      medio: '',
      delante:
        (f.atras === 2 ? '' : edGomas(a, cer, FC.goma)) +
        (f.atras === 1 ? '' : edGomas(b, cer, FC.goma)) +
        edLin(a, b, 4.6, FC.acero) +
        edPto(a, 3.6, FC.acero) +
        edPto(b, 3.6, FC.acero) +
        (suelto ? '' : barra(cer, lej))
    };
  }
  if (f.m === 'centro') {
    // El brazo cruza la plataforma de lado a lado: de perfil se ve de punta.
    const c1 = [f.x - 4, EG - 1],
      c2 = [f.x + 4, EG - 8];
    return {
      suelo: edPlataforma(f.x) + edGomas(c2, F, FC.goma2) + edLin(c1, c2, 5, FC.acero) + edPto(c2, 3.6, FC.acero2),
      medio: '',
      delante: edGomas(c1, N, FC.goma) + edPto(c1, 4.6, FC.acero)
    };
  }
  if (f.m === 'delante') {
    const y = EG + 3,
      c1 = [f.x + 41, y],
      c2 = [f.x + 49, y - 9],
      cer = [N[0] - 5, N[1] + 3],
      lej = [N[0] + 7, N[1] - 6];
    return {
      suelo: edPlataforma(f.x) + edGomas(c2, lej, FC.goma2),
      medio: '',
      delante:
        edGomas(c1, cer, FC.goma) + edLin(c1, c2, 5, FC.acero) + edPto(c1, 3.6, FC.acero) + edPto(c2, 3.6, FC.acero) + barra(cer, lej)
    };
  }
  // Correa en una puerta cerrada: el brazo del aparato cuelga de ella.
  const s = f.d === 'i' ? -1 : 1,
    { x: X, y } = f,
    A = [X - s * 17, y],
    c1 = [A[0] - 4, y + 8],
    c2 = [A[0] + 4, y - 8],
    cer = f.asa ? N : [N[0] - 4, N[1] + 4],
    lej = f.asa ? N : [N[0] + 5, N[1] - 5],
    eq =
      edGomas(c2, lej, FC.goma2) +
      edGomas(c1, cer, FC.goma) +
      edLin(c1, c2, 5, FC.acero) +
      edPto(c1, 3.6, FC.acero) +
      edPto(c2, 3.6, FC.acero);
  return {
    suelo:
      `<rect x="${s > 0 ? X : -400}" y="-400" width="${s > 0 ? 700 : X + 400}" height="${EG + 406}" fill="#f4ede4"/><rect x="${s > 0 ? X : X - 4}" y="-400" width="4" height="${EG + 406}" fill="#cdb9a6"/>` +
      edLin([X, 116], [X - s * 9, 116], 3.4, '#8a8488') +
      edLin([X - s * 9, 116], [X - s * 9, 122], 3.4, '#8a8488') +
      edLin([X, y], A, 5, FC.correa) +
      (f.mat ? edMat() : ''),
    medio: s < 0 ? eq : '',
    delante:
      (s < 0 ? '' : eq) +
      (f.asa
        ? edLin([N[0] - 2, N[1] - 6], [N[0] - 2, N[1] + 6], 4.4, FC.barra)
        : edLin(cer, lej, 5.4, FC.barra) + edPto(cer, 3.6, FC.barra))
  };
}
// Dibujo completo con el equipo (lo llama edSvg cuando el ejercicio lleva op.fib).
function edFibSvg(P, op) {
  const p = edPose(P),
    f = op.fib,
    c = edFibCapas(p, f),
    fondo =
      (op.mini
        ? `<rect x="-400" y="-400" width="1100" height="1100" fill="#f3e6d8"/><rect x="-400" y="${EG + 6}" width="1100" height="400" fill="#cf9f7b"/>`
        : edEscena()) + edProps(p, op)[0],
    tronco = edTronco(p, -1, 2, EDC.piel) + edTronco(p, p.f ? 0.6 : 0.55, 2, EDC.ropa) + edTronco(p, -1, p.f ? 0.32 : 0.34, EDC.ropa);
  if (p.f) {
    // De rodillas y de frente, las pantorrillas quedan detrás: solo se ven los muslos.
    const muslo = (h, [k]) => edCap(h, k, 9.5, 7.5, EDC.ropa);
    return (
      fondo +
      c.suelo +
      (f.rod ? muslo(p.hL, p.ln) + muslo(p.hR, p.lf) : edPierna(p, p.hL, p.ln, 1) + edPierna(p, p.hR, p.lf, 1)) +
      tronco +
      edCabeza(p) +
      c.delante +
      edBrazo(p.sL, p.an, 1) +
      edBrazo(p.sR, p.af, 1)
    );
  }
  return (
    fondo +
    c.suelo +
    edBrazo(p.sR, p.af, 0) +
    edPierna(p, p.hR, p.lf, 0) +
    tronco +
    edPierna(p, p.hL, p.ln, 1) +
    edCabeza(p) +
    c.medio +
    c.delante +
    edBrazo(p.sL, p.an, 1)
  );
}

/* ---------- Ejercicios ----------
   mon: montaje (ENT_MON); gom: gomas por brazo para empezar (orientación); br: brazos del aparato que tiran a la vez;
   en: dónde va cada goma cuando no hay barra («mano» o «pierna»); ini: cómo colocarse; ojo: en qué fijarse; mus: «principales|de ayuda»;
   sv: 1 si no se ha visto en los vídeos de la marca (compatible con el equipo). */
const ENT_MON = {
  S1: 'Plataforma, un brazo a cada lado y la barra',
  S2: 'Plataforma y un brazo a cada lado, sin barra',
  S3: 'Plataforma con un solo brazo cruzado en el centro, sin barra',
  S4: 'Plataforma con un solo brazo delante y la barra',
  P1: 'Correa en la parte baja de una puerta cerrada, un brazo y la barra',
  P2: 'Correa a la altura del pecho en una puerta cerrada, un brazo y la barra',
  P3: 'Correa en lo alto de una puerta cerrada, un brazo y la barra',
  P3G: 'Correa en lo alto de una puerta cerrada y un brazo, sin barra'
};
const ED_PLR = { ln: [0, -90], lf: [-1, -91], pd: 90 }, // de rodillas, de perfil
  ED_PLRF = { v: 'f', x: 150, y: EG - 55, ln: [-3, -3], lf: [3, 3] }; // de rodillas, de frente
const ENT_FIB = [
  {
    id: 'fb-muerto',
    n: 'Peso muerto con barra',
    g: ['pier', 'glu', 'esp'],
    mus: 'glu cua lum|isq dor tra',
    mon: 'S1',
    gom: 4,
    br: 2,
    ms: 3400,
    ini: 'Pies sobre la plataforma, barra cerca de las espinillas, espalda recta y brazos estirados.',
    c: 'Empieza abajo, con las rodillas dobladas y la cadera baja. Empuja el suelo con las piernas hasta quedar de pie.',
    ojo: 'No redondees la espalda ni tires con los brazos. Lo más duro es el final, no el principio.',
    op: { fib: { m: 'suelo', x: 144 } },
    k: [
      edS({ x: 110, y: EP - 50, t: 134, h: -18, ln: [138, EP, -1], lf: [133, EP, -1], an: [8, 6], af: [6, 4] }),
      edS({ x: 137, y: EP - 89, t: 181, h: -2, ln: [138, EP, -1], lf: [133, EP, -1], an: [6, 4], af: [4, 2] })
    ]
  },
  {
    id: 'fb-remoincl',
    n: 'Remo inclinado con barra',
    g: ['esp', 'bra'],
    mus: 'dor tra|dep bic lum',
    mon: 'S1',
    gom: 2,
    br: 2,
    ms: 2600,
    ini: 'De pie sobre la plataforma, rodillas algo dobladas, tronco inclinado y espalda recta.',
    c: 'Lleva la barra hacia el ombligo juntando las escápulas y baja despacio.',
    ojo: 'La espalda se queda quieta: solo se mueven los brazos. Si se te cansa la zona lumbar, haz el remo sentada.',
    op: { fib: { m: 'suelo', x: 150 } },
    k: [
      edS({ x: 126, y: EP - 82, t: 122, h: -14, ln: [150, EP, -1], lf: [144, EP, -1], an: [166, 152, 1], af: [163, 150, 1] }),
      edS({ x: 126, y: EP - 82, t: 122, h: -14, ln: [150, EP, -1], lf: [144, EP, -1], an: [150, 124, 1], af: [147, 122, 1] })
    ]
  },
  {
    id: 'fb-presssuelo',
    n: 'Press de pecho tumbada',
    g: ['pecho', 'bra'],
    mus: 'pec|tri del',
    mon: 'S1',
    gom: 2,
    br: 2,
    ms: 2800,
    ini: 'Boca arriba, con la parte alta de la espalda sobre la plataforma, las rodillas dobladas y la barra a la altura del pecho.',
    c: 'Empuja la barra hacia el techo y baja con control hasta que los codos rocen el suelo.',
    ojo: 'Tu espalda sujeta la plataforma: no la despegues. La primera vez, con pocas gomas y comprobando que no se mueve.',
    op: { fib: { m: 'suelo', x: 100 } },
    k: [
      edS({ x: 150, y: EG - 18, t: 274, h: -4, ln: [192, EP, -1], lf: [186, EP, -1], an: [106, 166, 1], af: [104, 165, 1] }),
      edS({ x: 150, y: EG - 18, t: 274, h: -4, ln: [192, EP, -1], lf: [186, EP, -1], an: [102, 135, 1], af: [100, 134, 1] })
    ]
  },
  {
    id: 'fb-lateral',
    n: 'Elevación lateral de rodillas',
    g: ['hom'],
    mus: 'del|tra',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'mano',
    ms: 2600,
    ini: 'De rodillas sobre la plataforma, con una goma en cada mano.',
    c: 'Abre los brazos hacia los lados hasta la altura de los hombros y baja despacio.',
    ojo: 'No encojas los hombros ni te balancees. Si te molesta, sube menos.',
    op: { fib: { m: 'suelo', x: 150, sep: 1, rod: 1 } },
    k: [
      { t: 180, h: 0, cv: 0, pd: 0, ...ED_PLRF, an: [-10, -6], af: [10, 6] },
      { t: 180, h: 0, cv: 0, pd: 0, ...ED_PLRF, an: [-84, -80], af: [84, 80] }
    ]
  },
  {
    id: 'fb-piernas',
    n: 'Elevación alterna de piernas',
    g: ['core'],
    mus: 'abd fle|obl cua',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'pierna',
    f: 'l',
    ms: 2600,
    ini: 'Sentada en la plataforma, manos apoyadas detrás y una goma en cada pie.',
    c: 'Sube una pierna contra la goma y bájala despacio, sin que llegue a apoyar.',
    ojo: 'No hundas la espalda ni vayas deprisa. Para si notas la zona lumbar. Es más fácil con las rodillas dobladas.',
    op: { fib: { m: 'suelo', x: 112, pies: 1, atras: 2 } },
    k: [
      edS({ x: 122, y: EG - 13, t: 206, h: -14, ln: [92, 88], lf: [94, 90], an: [84, EM, -1], af: [80, EM, -1] }),
      edS({ x: 122, y: EG - 13, t: 206, h: -14, ln: [124, 118], lf: [94, 90], an: [84, EM, -1], af: [80, EM, -1] })
    ]
  },
  {
    id: 'fb-curlrod',
    n: 'Curl con barra de rodillas',
    g: ['bra'],
    mus: 'bic|',
    mon: 'S4',
    gom: 2,
    br: 1,
    ms: 2600,
    ini: 'De rodillas sobre la plataforma, el brazo del aparato delante y la barra a la altura de los muslos.',
    c: 'Dobla los codos llevando la barra hacia el pecho, sin mover los brazos, y baja despacio.',
    ojo: 'Todo tu peso, sobre la plataforma. No te sientes en los talones ni eches los hombros atrás.',
    op: { fib: { m: 'delante', x: 122 } },
    k: [
      edS({ x: 138, y: EG - 55, ...ED_PLR, an: [6, 18], af: [4, 16] }),
      edS({ x: 138, y: EG - 55, ...ED_PLR, an: [10, 142], af: [8, 140] })
    ]
  },
  {
    id: 'fb-sentadilla',
    n: 'Sentadilla con agarre a los lados',
    g: ['pier', 'glu'],
    mus: 'cua glu|add',
    mon: 'S2',
    gom: 3,
    br: 2,
    en: 'mano',
    ms: 3200,
    ini: 'De pie sobre la plataforma, con las gomas en cada mano y los brazos estirados a los lados.',
    c: 'Baja todo lo que puedas con el pecho alto y vuelve a subir empujando con los talones.',
    ojo: 'No levantes los talones ni inclines mucho el tronco.',
    op: { fib: { m: 'suelo', x: 146, sep: 1 } },
    k: [
      edS({ x: 143, y: EP - 88, t: 181, h: -2, ln: [147, EP, -1], lf: [141, EP, -1], an: [6, 4], af: [2, 0] }),
      edS({ x: 111, y: EP - 52, t: 143, h: 22, ln: [147, EP, -1], lf: [141, EP, -1], an: [2, 4], af: [-2, 0] })
    ]
  },
  {
    id: 'fb-rumano',
    n: 'Peso muerto rumano',
    g: ['pier', 'glu', 'esp'],
    mus: 'isq glu|lum dor',
    mon: 'S1',
    gom: 3,
    br: 2,
    ms: 3800,
    ini: 'De pie sobre la plataforma, con la barra en los muslos y las rodillas algo dobladas.',
    c: 'Con las piernas casi rectas, lleva la cadera hacia atrás e inclina el tronco. Para justo debajo de las rodillas y sube.',
    ojo: 'Las rodillas casi no se mueven: lo que se dobla es la cadera, y lo notas detrás del muslo. Baja sin que las gomas queden sueltas.',
    op: { fib: { m: 'suelo', x: 150 } },
    k: [
      edS({ x: 147, y: EP - 89, t: 181, h: -2, ln: [148, EP, -1], lf: [143, EP, -1], an: [6, 4], af: [4, 2] }),
      edS({ x: 115, y: EP - 82, t: 106, h: -8, ln: [148, EP, -1], lf: [143, EP, -1], an: [-20, -21], af: [-22, -23] })
    ],
    kq: 1
  },
  {
    id: 'fb-presspie',
    n: 'Press de pecho de pie',
    g: ['pecho', 'hom', 'bra'],
    mus: 'pec|del tri abd',
    mon: 'P2',
    gom: 3,
    br: 1,
    ms: 2600,
    ini: 'De espaldas a la puerta, un pie adelantado, la barra delante del pecho y las gomas por debajo de las axilas.',
    c: 'Empuja la barra al frente sin arquear la espalda y vuelve despacio.',
    ojo: 'Las gomas no deben rozarte el cuello ni los brazos. No encojas los hombros.',
    op: { fib: { m: 'ancla', x: 38, y: 88, d: 'i' } },
    k: [
      edS({ x: 140, y: EP - 84, t: 172, ln: [168, EP, -1], lf: [116, EP, -1], an: [170, 86, 1], af: [168, 84, 1] }),
      edS({ x: 140, y: EP - 84, t: 172, ln: [168, EP, -1], lf: [116, EP, -1], an: [203, 80, 1], af: [201, 78, 1] })
    ]
  },
  {
    id: 'fb-jalon',
    n: 'Jalón al pecho con barra',
    g: ['esp', 'bra'],
    mus: 'dor tra|dep bic',
    mon: 'P3',
    gom: 4,
    br: 1,
    ms: 2800,
    ini: 'De rodillas o sentada en el suelo frente a la puerta, con los brazos estirados hacia arriba.',
    c: 'Lleva la barra hacia la parte alta del pecho bajando los codos y vuelve despacio.',
    ojo: 'Nunca por detrás de la nuca, y sin echarte hacia atrás.',
    op: { fib: { m: 'ancla', x: 246, y: 14, mat: 1 } },
    k: [
      edS({ x: 122, y: EG - 53, t: 174, h: 8, ...ED_PLR, an: [157, 57, 1], af: [155, 55, 1] }),
      edS({ x: 122, y: EG - 53, t: 184, h: 4, ...ED_PLR, an: [142, 106, 1], af: [140, 104, 1] })
    ]
  },
  {
    id: 'fb-triceps',
    n: 'Extensión de tríceps con barra',
    g: ['bra'],
    mus: 'tri|',
    mon: 'P3',
    gom: 2,
    br: 1,
    ms: 2400,
    ini: 'De pie frente a la puerta, con los codos pegados al cuerpo y los antebrazos algo por encima de la horizontal.',
    c: 'Estira los codos llevando la barra hacia los muslos y vuelve despacio.',
    ojo: 'No abras los codos ni cargues el cuerpo encima.',
    op: { fib: { m: 'ancla', x: 246, y: 14 } },
    k: [
      edS({ x: 150, y: EP - 89, t: 176, ln: [154, EP, -1], lf: [146, EP, -1], an: [4, 112], af: [2, 110] }),
      edS({ x: 150, y: EP - 89, t: 176, ln: [154, EP, -1], lf: [146, EP, -1], an: [2, 24], af: [0, 22] })
    ]
  },
  {
    id: 'fb-crunch',
    n: 'Crunch de rodillas',
    g: ['core'],
    mus: 'abd|obl',
    mon: 'P3G',
    gom: 2,
    br: 1,
    ms: 2800,
    ini: 'De rodillas frente a la puerta, con las gomas por detrás de la cabeza y sujetas con las manos.',
    c: 'Acerca las costillas a la cadera redondeando la espalda y vuelve despacio.',
    ojo: 'No tires con los brazos ni dobles solo la cadera. Evítalo si tienes molestias de espalda o cuello.',
    op: { fib: { m: 'ancla', x: 246, y: 14, asa: 1, mat: 1 } },
    k: [
      edS({ x: 118, y: EG - 53, t: 164, h: -4, cv: 1, ...ED_PLR, an: [150, 92, 1], af: [148, 90, 1] }),
      edS({ x: 112, y: EG - 51, t: 104, h: -30, cv: 9, ...ED_PLR, ln: [8, -90], lf: [7, -91], an: [186, 162, 1], af: [184, 160, 1] })
    ]
  },
  {
    id: 'fb-zancada',
    n: 'Zancada con un pie en la plataforma',
    g: ['pier', 'glu'],
    mus: 'cua glu|add glm',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'mano',
    f: 'l',
    ms: 3000,
    ini: 'El pie de delante centrado en la plataforma, el otro detrás en el suelo y una goma en cada mano.',
    c: 'Baja la rodilla de atrás hacia el suelo y sube empujando con el pie de delante.',
    ojo: 'Un solo pie sujeta la plataforma: bien centrado y con pocas gomas. Que la rodilla no se vaya hacia dentro.',
    op: { fib: { m: 'suelo', x: 148, sep: 1 } },
    k: [
      edS({ x: 114, y: EP - 78, ln: [150, EP, -1], lf: [76, EP - 1, -1], an: [16, 12], af: [20, 16] }),
      edS({ x: 110, y: EP - 47, h: 2, ln: [150, EP, -1], lf: [76, EP - 1, -1], an: [16, 24], af: [20, 28] })
    ]
  },
  {
    id: 'fb-femoral',
    n: 'Curl femoral tumbada',
    g: ['pier'],
    mus: 'isq|gem',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'pierna',
    ms: 2800,
    ini: 'Boca abajo, con las gomas alrededor de los pies.',
    c: 'Dobla las rodillas llevando los talones hacia los glúteos y baja despacio.',
    ojo: 'No levantes la cadera ni sueltes de golpe. Sujeta bien las gomas en el empeine para que no resbalen.',
    op: { fib: { m: 'suelo', x: 118, pies: 1, atras: 1 } },
    k: [
      edS({ x: 166, y: EG - 14, t: 92, h: 6, pd: 80, ln: [-90, -92], lf: [-91, -93], an: [98, 128], af: [96, 126] }),
      edS({ x: 166, y: EG - 14, t: 92, h: 6, pd: 20, ln: [-90, -178], lf: [-91, -174], an: [98, 128], af: [96, 126] })
    ],
    kq: 1
  },
  {
    id: 'fb-puente',
    n: 'Puente de glúteos tumbada',
    g: ['glu', 'pier'],
    mus: 'glu|isq',
    mon: 'S1',
    gom: 3,
    br: 2,
    ms: 3000,
    ini: 'Boca arriba en el suelo, los pies en la plataforma y la barra en la cadera, con una toalla debajo.',
    c: 'Sube la cadera apretando los glúteos y baja despacio.',
    ojo: 'No arquees la espalda ni separes los pies de la plataforma.',
    op: { fib: { m: 'suelo', x: 196 } },
    k: [
      edS({ x: 150, y: EG - 14, t: 272, h: -8, ln: [196, EP - 2, -1], lf: [190, EP - 2, -1], an: [84, 98], af: [82, 96] }),
      edS({ x: 150, y: EG - 44, t: 300, h: -22, ln: [196, EP - 2, -1], lf: [190, EP - 2, -1], an: [98, 122], af: [96, 120] })
    ]
  },
  {
    id: 'fb-talones',
    n: 'Elevación de talones con barra',
    g: ['pier'],
    mus: 'gem|',
    mon: 'S1',
    gom: 4,
    br: 2,
    sv: 1,
    ms: 2200,
    ini: 'De pie sobre la plataforma, con la barra en las manos y las rodillas estiradas.',
    c: 'Sube a la punta de los pies, aguanta un segundo y baja despacio.',
    ojo: 'Pies en el centro de la plataforma, nunca en el borde: se puede volcar.',
    op: { fib: { m: 'suelo', x: 156 } },
    k: [
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [-1, -1], an: [6, 4], af: [4, 2] }),
      edS({ x: 150, y: EP - 99, pd: 50, ln: [0, 0], lf: [-1, -1], an: [6, 4], af: [4, 2] })
    ]
  },
  {
    id: 'fb-remosent',
    n: 'Remo sentada en el suelo',
    g: ['esp', 'bra'],
    mus: 'dor tra|dep bic',
    mon: 'P1',
    gom: 4,
    br: 1,
    ms: 2600,
    ini: 'Sentada frente a la puerta, con las piernas algo dobladas y la espalda larga.',
    c: 'Tira hacia el ombligo con el tronco quieto y vuelve despacio.',
    ojo: 'No te balancees. Si la espalda se te redondea, siéntate sobre un cojín.',
    op: { fib: { m: 'ancla', x: 262, y: 172, mat: 1 } },
    k: [
      edS({ x: 92, y: EG - 12, t: 174, h: 4, ln: [166, EP, -1], lf: [160, EP, -1], an: [150, 164, 1], af: [148, 162, 1] }),
      edS({ x: 92, y: EG - 12, t: 180, h: 4, ln: [166, EP, -1], lf: [160, EP, -1], an: [116, 172, 1], af: [114, 170, 1] })
    ]
  },
  {
    id: 'fb-curl',
    n: 'Curl de bíceps con barra',
    g: ['bra'],
    mus: 'bic|',
    mon: 'P1',
    gom: 2,
    br: 1,
    ms: 2600,
    ini: 'De pie frente a la puerta y cerca, con los codos pegados al cuerpo.',
    c: 'Dobla los codos llevando la barra hacia los hombros y baja despacio.',
    ojo: 'No adelantes los codos ni te balancees. Cuanto más lejos te pongas, más se estira la goma.',
    op: { fib: { m: 'ancla', x: 262, y: 186 } },
    k: [
      edS({ x: 158, y: EP - 89, ln: [162, EP, -1], lf: [154, EP, -1], an: [6, 16], af: [4, 14] }),
      edS({ x: 158, y: EP - 89, ln: [162, EP, -1], lf: [154, EP, -1], an: [8, 142], af: [6, 140] })
    ]
  },
  {
    id: 'fb-brazosrectos',
    n: 'Jalón con brazos rectos',
    g: ['esp', 'core'],
    mus: 'dor|tri abd',
    mon: 'P3',
    gom: 2,
    br: 1,
    ms: 2800,
    ini: 'De pie frente a la puerta, con el tronco algo inclinado y los brazos estirados a la altura de la cara.',
    c: 'Baja la barra en arco hasta los muslos con los codos casi fijos y vuelve despacio.',
    ojo: 'No dobles los codos ni muevas el tronco. Pocas gomas: con los brazos estirados pesa mucho más.',
    op: { fib: { m: 'ancla', x: 262, y: 14 } },
    k: [
      edS({ x: 128, y: EP - 86, t: 162, h: 8, ln: [136, EP, -1], lf: [128, EP, -1], an: [104, 110], af: [102, 108] }),
      edS({ x: 128, y: EP - 86, t: 162, h: 8, ln: [136, EP, -1], lf: [128, EP, -1], an: [12, 20], af: [10, 18] })
    ]
  },
  {
    id: 'fb-menton',
    n: 'Remo al mentón de rodillas',
    g: ['hom', 'esp'],
    mus: 'del tra|bic',
    mon: 'S1',
    gom: 1,
    br: 2,
    ms: 2600,
    ini: 'De rodillas sobre la plataforma, con la barra a la altura de los muslos.',
    c: 'Sube la barra pegada al cuerpo hasta el pecho, con los codos por encima de las manos, y baja despacio.',
    ojo: 'No pases del pecho. Si te molesta el hombro, sube menos o déjalo.',
    op: { fib: { m: 'suelo', x: 150, rod: 1 } },
    k: [
      { t: 180, h: 0, cv: 0, pd: 0, ...ED_PLRF, an: [-4, 6], af: [4, -6] },
      { t: 180, h: 0, cv: 0, pd: 0, ...ED_PLRF, an: [-98, 68], af: [98, -68] }
    ]
  },
  {
    id: 'fb-tricabeza',
    n: 'Tríceps por encima de la cabeza',
    g: ['bra'],
    mus: 'tri|',
    mon: 'P2',
    gom: 2,
    br: 1,
    ms: 2600,
    ini: 'De espaldas a la puerta, con la correa a la altura del pecho y la barra detrás de la cabeza.',
    c: 'Estira los codos hasta el final, aprieta y baja despacio.',
    ojo: 'Las gomas pasan cerca de la cabeza: pon pocas. No abras los codos ni arquees la espalda.',
    op: { fib: { m: 'ancla', x: 38, y: 88, d: 'i' } },
    k: [
      edS({ x: 146, y: EP - 84, t: 176, ln: [172, EP, -1], lf: [122, EP, -1], an: [164, 284], af: [162, 282] }),
      edS({ x: 146, y: EP - 84, t: 176, ln: [172, EP, -1], lf: [122, EP, -1], an: [168, 180], af: [166, 178] })
    ]
  },
  {
    id: 'fb-estrecho',
    n: 'Remo inclinado con agarre estrecho',
    g: ['esp', 'bra'],
    mus: 'dor tra|dep bic lum',
    mon: 'S3',
    gom: 4,
    br: 1,
    ms: 2600,
    ini: 'De pie sobre la plataforma, con las rodillas algo dobladas, el tronco inclinado y las gomas en las manos.',
    c: 'Tira de las gomas hacia la cintura, aprieta la espalda arriba y baja despacio.',
    ojo: 'No redondees la espalda ni subas el tronco para ayudarte.',
    op: { fib: { m: 'centro', x: 150 } },
    k: [
      edS({ x: 126, y: EP - 82, t: 122, h: -14, ln: [150, EP, -1], lf: [142, EP, -1], an: [162, 154, 1], af: [159, 152, 1] }),
      edS({ x: 126, y: EP - 82, t: 122, h: -14, ln: [150, EP, -1], lf: [142, EP, -1], an: [146, 128, 1], af: [143, 126, 1] })
    ]
  },
  {
    id: 'fb-remo1',
    n: 'Remo a una mano',
    g: ['esp', 'bra'],
    mus: 'dor tra|dep bic obl',
    mon: 'S2',
    gom: 2,
    br: 2,
    en: 'mano',
    f: 'l',
    ms: 2400,
    ini: 'Un pie sobre la plataforma y el otro detrás, con el tronco inclinado, la goma en una mano y la otra apoyada en el muslo.',
    c: 'Lleva el codo hacia la cadera sin girar el tronco y baja despacio.',
    ojo: 'No gires los hombros ni tires hacia el pecho. Carga bien el peso en el pie de la plataforma.',
    op: { fib: { m: 'suelo', x: 156, sep: 1, una: 1 } },
    k: [
      edS({ x: 122, y: EP - 76, t: 120, h: -12, ln: [156, EP, -1], lf: [84, EP - 1, -1], an: [166, 158, 1], af: [150, 146, 1] }),
      edS({ x: 122, y: EP - 76, t: 120, h: -12, ln: [156, EP, -1], lf: [84, EP - 1, -1], an: [142, 128, 1], af: [150, 146, 1] })
    ]
  },
  {
    id: 'fb-cerrado',
    n: 'Press cerrado tumbada',
    g: ['bra', 'pecho'],
    mus: 'tri|pec del',
    mon: 'S1',
    gom: 2,
    br: 2,
    ms: 2800,
    ini: 'Como el press de pecho: la parte alta de la espalda sobre la plataforma, pero con las manos al ancho de los hombros.',
    c: 'Empuja la barra hacia el techo con los codos cerca del cuerpo y baja despacio.',
    ojo: 'No juntes demasiado las manos ni dobles las muñecas. No despegues la espalda de la plataforma.',
    op: { fib: { m: 'suelo', x: 100 } },
    k: [
      edS({ x: 150, y: EG - 18, t: 274, h: -4, ln: [192, EP, -1], lf: [186, EP, -1], an: [112, 168, 1], af: [110, 167, 1] }),
      edS({ x: 150, y: EG - 18, t: 274, h: -4, ln: [192, EP, -1], lf: [186, EP, -1], an: [104, 135, 1], af: [102, 134, 1] })
    ]
  },
  {
    id: 'fb-curlconc',
    n: 'Curl concentrado',
    g: ['bra'],
    mus: 'bic|',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'mano',
    f: 'l',
    ms: 2400,
    ini: 'Con una rodilla en el suelo, el pie de delante en la plataforma y el codo apoyado contra la rodilla.',
    c: 'Sube la mano apretando el bíceps y baja despacio hasta casi estirar el brazo.',
    ojo: 'El codo no se mueve de la rodilla. Si se adelanta, quita gomas.',
    op: { fib: { m: 'suelo', x: 146, sep: 1, una: 1 } },
    k: [
      edS({ x: 108, y: EP - 47, t: 142, h: -8, ln: [148, EP, -1], lf: [76, EP - 1, -1], an: [14, 24], af: [146, 158, 1] }),
      edS({ x: 108, y: EP - 47, t: 142, h: -8, ln: [148, EP, -1], lf: [76, EP - 1, -1], an: [14, 138], af: [146, 158, 1] })
    ]
  },
  {
    id: 'fb-juntas',
    n: 'Elevación de piernas juntas',
    g: ['core'],
    mus: 'abd fle|obl cua',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'pierna',
    niv: 3,
    ms: 3000,
    ini: 'Recostada sobre los codos en la plataforma, con una goma en cada pie.',
    c: 'Sube las dos piernas juntas hacia el techo y bájalas sin dejarlas caer.',
    ojo: 'No arquees la zona lumbar. Domina antes la versión alterna; con las rodillas dobladas es más fácil.',
    op: { fib: { m: 'suelo', x: 112, pies: 1, atras: 2 } },
    k: [
      edS({ x: 130, y: EG - 13, t: 238, h: -20, ln: [94, 92], lf: [93, 91], an: [-6, 84], af: [-9, 82] }),
      edS({ x: 130, y: EG - 13, t: 238, h: -20, ln: [142, 138], lf: [141, 137], an: [-6, 84], af: [-9, 82] })
    ]
  },
  {
    id: 'fb-rumano1',
    n: 'Peso muerto rumano a una pierna',
    g: ['pier', 'glu'],
    mus: 'isq glu|glm lum',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'mano',
    f: 'l',
    niv: 3,
    ms: 3400,
    ini: 'De pie sobre una pierna en la plataforma, con una goma en cada mano y cerca de una pared por si pierdes el equilibrio.',
    c: 'Inclina el tronco llevando la otra pierna atrás y vuelve apretando el glúteo.',
    ojo: 'No abras la cadera ni redondees la espalda. Si te cuesta, deja apoyada la punta del otro pie.',
    op: { fib: { m: 'suelo', x: 150, sep: 1 } },
    k: [
      edS({ x: 147, y: EP - 89, t: 181, h: -2, ln: [148, EP, -1], lf: [-4, -14], an: [6, 4], af: [4, 2] }),
      edS({ x: 134, y: EP - 85, t: 108, h: -8, ln: [148, EP, -1], lf: [-66, -72], an: [-10, -12], af: [-13, -15] })
    ],
    kq: 1
  },
  {
    id: 'fb-patadapie',
    n: 'Patada de glúteo de pie',
    g: ['glu'],
    mus: 'glu|isq glm',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'pierna',
    f: 'l',
    ms: 2200,
    ini: 'De pie sobre la plataforma, con la goma alrededor de un pie y las manos en la pared.',
    c: 'Lleva la pierna atrás apretando el glúteo, sin arquear la espalda, y vuelve despacio.',
    ojo: 'El recorrido es corto. No te balancees.',
    op: { pared: { x: 196 }, fib: { m: 'suelo', x: 140, pies: 1, una: 1 } },
    k: [
      edS({ x: 138, y: EP - 88, t: 172, h: 2, ln: [140, EP, -1], lf: [136, EP, -1], an: [192, 88, 1], af: [192, 84, 1] }),
      edS({ x: 140, y: EP - 88, t: 164, h: 4, ln: [-34, -36], lf: [136, EP, -1], an: [192, 88, 1], af: [192, 84, 1] })
    ],
    kq: 1
  },
  {
    id: 'fb-patada4',
    n: 'Patada de glúteo a cuatro patas',
    g: ['glu'],
    mus: 'glu|glm',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'pierna',
    f: 'l',
    ms: 2400,
    ini: 'A cuatro patas, con las rodillas sobre la plataforma y la goma alrededor de una pierna.',
    c: 'Lleva la pierna atrás y un poco hacia fuera, sin mover la espalda, y vuelve despacio.',
    ojo: 'No gires la cadera ni arquees la espalda. Pocas gomas y recorrido corto.',
    op: { fib: { m: 'suelo', x: 112, pies: 1, una: 1 } },
    k: [
      { ...ED_CUATRO, ln: [8, -80] },
      { ...ED_CUATRO, ln: [-72, -100] }
    ],
    kq: 1
  },
  {
    id: 'fb-sentlateral',
    n: 'Sentadilla lateral',
    g: ['pier', 'glu'],
    mus: 'cua glu|add glm',
    mon: 'S2',
    gom: 1,
    br: 2,
    en: 'mano',
    f: 'l',
    niv: 3,
    ms: 3200,
    ini: 'Un pie en la plataforma, la otra pierna estirada al lado y las gomas en las manos.',
    c: 'Baja sobre la pierna de la plataforma con la otra estirada y vuelve a subir.',
    ojo: 'No levantes el talón ni redondees la espalda. Baja solo lo que controles.',
    op: { fib: { m: 'suelo', x: 110, sep: 1 } },
    k: [
      edFr({ x: 146, y: EP - 82, ln: [110, EP, -1], lf: [190, EP, 1], an: [-10, 10], af: [-6, -24] }),
      edFr({ x: 118, y: EP - 48, ln: [110, EP, -1], lf: [190, EP, 1], an: [-14, 12], af: [-2, -26] })
    ],
    kq: 1
  },
  {
    id: 'fb-frontal',
    n: 'Sentadilla frontal con barra',
    g: ['pier', 'glu'],
    mus: 'cua glu|add abd lum',
    mon: 'S1',
    gom: 2,
    br: 2,
    niv: 3,
    ms: 3200,
    ini: 'De pie en la plataforma, con la barra apoyada en los antebrazos a la altura del pecho y los brazos cruzados.',
    c: 'Baja con el tronco erguido y sube empujando con todo el pie.',
    ojo: 'No dejes caer los codos. Aprende antes a soltar la barra con muy pocas gomas.',
    op: { fib: { m: 'suelo', x: 148 } },
    k: [
      edS({ x: 145, y: EP - 88, t: 181, h: -2, ln: [149, EP, -1], lf: [143, EP, -1], an: [92, 236], af: [90, 234] }),
      edS({ x: 113, y: EP - 52, t: 152, h: 20, ln: [149, EP, -1], lf: [143, EP, -1], an: [92, 236], af: [90, 234] })
    ]
  },
  {
    id: 'fb-cadera',
    n: 'Empuje de cadera con silla',
    g: ['glu', 'pier'],
    mus: 'glu|isq',
    mon: 'S1',
    gom: 4,
    br: 2,
    ms: 3000,
    ini: 'La espalda en un asiento firme pegado a la pared, los pies en la plataforma y la barra en la cadera, con una toalla debajo.',
    c: 'Sube la cadera hasta dejar el tronco recto, aprieta los glúteos y baja despacio.',
    ojo: 'No arquees la zona lumbar ni empujes con la punta de los pies. Los pies tienen que sujetar bien la plataforma.',
    op: { caja: [48, 104, 172], fib: { m: 'suelo', x: 200 } },
    k: [
      edS({ x: 144, y: EG - 24, t: 241, h: 14, ln: [200, EP - 2, -1], lf: [194, EP - 2, -1], an: [62, 70], af: [60, 68] }),
      edS({ x: 152, y: EG - 52, t: 268, h: 0, ln: [200, EP - 2, -1], lf: [194, EP - 2, -1], an: [84, 98], af: [82, 96] })
    ],
    kq: 1
  }
];
// Se dan de alta para dibujarlos y buscarlos por su id, pero no entran en la biblioteca del plan (ENT_EJ).
ENT_FIB.forEach(e => {
  Object.assign(e, { fib: 1, f: e.f || 'r', niv: e.niv || 1, pat: ['fib'], fase: ['pri'] });
  ENT_POR_ID[e.id] = e;
  ENT_MUS[e.id] = e.mus;
});

/* ---------- Rutinas ----------
   ej: [ejercicio, repeticiones (por lado si va por lados), series con 15, 20, 30 y 40 minutos (0: no entra)].
   Todas usan solo la plataforma, menos «Torso con puerta». Las series van seguidas y los ejercicios, agrupados por montaje para cambiar el equipo lo menos posible. */
const ENT_FR = {
  FFA: {
    n: 'Full body A',
    ej: [
      ['fb-muerto', 8, [2, 2, 3, 3]],
      ['fb-remoincl', 10, [2, 2, 2, 3]],
      ['fb-presssuelo', 10, [2, 2, 3, 3]],
      ['fb-lateral', 12, [0, 0, 2, 2]],
      ['fb-zancada', 8, [0, 0, 0, 2]],
      ['fb-piernas', 10, [0, 2, 2, 2]],
      ['fb-curlrod', 12, [0, 0, 0, 2]]
    ]
  },
  FFB: {
    n: 'Full body B',
    ej: [
      ['fb-sentadilla', 10, [2, 2, 2, 3]],
      ['fb-piernas', 10, [0, 2, 2, 2]],
      ['fb-estrecho', 10, [2, 2, 3, 3]],
      ['fb-rumano', 10, [0, 0, 2, 3]],
      ['fb-cerrado', 10, [2, 2, 2, 3]],
      ['fb-menton', 12, [0, 0, 2, 2]],
      ['fb-curlrod', 12, [0, 0, 0, 2]]
    ]
  },
  FFC: {
    n: 'Full body C',
    ej: [
      ['fb-zancada', 8, [2, 2, 2, 2]],
      ['fb-remo1', 10, [2, 2, 2, 3]],
      ['fb-lateral', 12, [0, 0, 2, 2]],
      ['fb-piernas', 10, [0, 2, 2, 2]],
      ['fb-puente', 12, [0, 0, 2, 3]],
      ['fb-presssuelo', 10, [2, 2, 2, 3]],
      ['fb-curlrod', 12, [0, 0, 0, 2]]
    ]
  },
  FIN: {
    n: 'Parte inferior',
    ej: [
      ['fb-sentadilla', 10, [2, 3, 3, 3]],
      ['fb-zancada', 8, [0, 0, 2, 3]],
      ['fb-femoral', 12, [0, 0, 0, 2]],
      ['fb-rumano', 10, [2, 3, 3, 3]],
      ['fb-puente', 12, [2, 2, 3, 3]],
      ['fb-talones', 15, [0, 0, 2, 3]]
    ]
  },
  FSU: {
    n: 'Parte superior',
    ej: [
      ['fb-presssuelo', 10, [2, 3, 3, 3]],
      ['fb-remoincl', 10, [2, 3, 3, 3]],
      ['fb-cerrado', 10, [0, 0, 2, 3]],
      ['fb-lateral', 12, [2, 2, 3, 3]],
      ['fb-estrecho', 10, [0, 0, 0, 3]],
      ['fb-curlrod', 12, [0, 0, 2, 3]]
    ]
  },
  FEB: {
    n: 'Espalda y bíceps',
    ej: [
      ['fb-remoincl', 10, [2, 3, 3, 3]],
      ['fb-remo1', 10, [2, 2, 2, 3]],
      ['fb-curlconc', 10, [0, 0, 2, 2]],
      ['fb-estrecho', 10, [0, 0, 2, 4]],
      ['fb-curlrod', 12, [2, 3, 3, 4]]
    ]
  },
  FPH: {
    n: 'Pecho, hombro y tríceps',
    ej: [
      ['fb-presssuelo', 10, [2, 3, 4, 5]],
      ['fb-cerrado', 10, [2, 2, 3, 4]],
      ['fb-menton', 12, [0, 0, 3, 4]],
      ['fb-lateral', 12, [2, 3, 3, 4]]
    ]
  },
  FPU: {
    n: 'Torso con puerta',
    ej: [
      ['fb-remosent', 12, [2, 2, 3, 3]],
      ['fb-curl', 12, [0, 0, 2, 3]],
      ['fb-presspie', 10, [2, 3, 3, 3]],
      ['fb-jalon', 10, [2, 3, 3, 3]],
      ['fb-triceps', 12, [0, 0, 2, 3]],
      ['fb-crunch', 12, [0, 0, 0, 2]]
    ]
  }
};
const ENT_FCAL = ['marcha', 'brazos', 'gatovaca', 'sentadilla', 'buenosdias'], // calentamiento, sin material
  ENT_FDES = 90; // descanso entre series (segundos)

/* ---------- Gomas y kilos ---------- */
const entFibOn = (c = entCfg()) => c.mat.fib !== false; // se puede quitar en «Mi plan» → Material
const entGom = idE => {
  const e = entEj(idE),
    n = Math.round(+((S.entreno || {}).gom || {})[idE]);
  return n >= 1 ? Math.min(ENT_GMAX, n) : (e && e.gom) || 1;
};
const entGomTxt = (e, n = entGom(e.id)) => `${n} ${n === 1 ? 'goma' : 'gomas'}${e.en ? ' por ' + e.en : e.br === 2 ? ' por brazo' : ''}`;
// Con una goma en cada mano o pierna, los kg son los de cada una; con barra, los de todo el equipo.
const entKgTxt = (e, n = entGom(e.id)) => `≈ ${n * ENT_KG * (e.en ? 1 : e.br)} kg`;
const entFibSub = L => (L.some(e => e.mon[0] === 'P') ? 'Necesitas una puerta' : 'Solo plataforma');

/* ---------- Montar el entreno ---------- */
// Repeticiones de un ejercicio en el entreno libre: las de las rutinas o, si no sale en ninguna, 10.
const entFibRep = idE =>
  (Object.values(ENT_FR)
    .flatMap(R => R.ej)
    .find(x => x[0] === idE) || [0, 10])[1];
// lib: {ids, r} para el entreno libre (ejercicios elegidos, en su orden, y series de cada uno).
function entFibSesion(k, dur, lib) {
  const R = lib ? { n: 'Entreno libre' } : ENT_FR[k] || ENT_FR.FFA,
    i = Math.max(0, [15, 20, 30, 40].indexOf(+dur)),
    L = lib
      ? lib.ids.map(idE => ({ e: entEj(idE), v: entFibRep(idE), ns: Math.min(4, Math.max(1, +lib.r || 3)) }))
      : R.ej.filter(x => x[2][i]).map(([idE, v, s]) => ({ e: entEj(idE), v, ns: s[i] })),
    pasos = [{ k: 'prep', s: 10, e: ENT_FCAL[0] }];
  ENT_FCAL.forEach(idE => pasos.push({ k: 'cal', e: idE, f: 't', v: 30, s: 30 }));
  L.forEach(({ e, v, ns }, j) => {
    const ant = L[j - 1];
    pasos.push(
      ant
        ? { k: 'des', s: ant.e.mon === e.mon ? 60 : 90, e: e.id, txt: ant.e.mon === e.mon ? 'Prepara las gomas' : 'Cambia el montaje' }
        : { k: 'des', s: 60, e: e.id, txt: 'Prepara el equipo' }
    );
    const seg = e.ms / 1000,
      p = { k: 'pri', e: e.id, f: e.f, v, s: Math.round(e.f === 'l' ? 2 * v * seg + ENT_CAMBIO : v * seg), rs: ns };
    // Una serie suave con la mitad de las gomas en el primer ejercicio (con 30 minutos o más, en los tres primeros).
    if (j < (i > 1 && !lib ? 3 : 1) && e.gom > 1)
      pasos.push({ ...p, k: 'cal', suave: 1, rs: 1, r: 1 }, { k: 'des', s: 60, e: e.id, txt: 'Pon todas las gomas' });
    for (let r = 1; r <= ns; r++) {
      pasos.push({ ...p, r });
      if (r < ns) pasos.push({ k: 'des', s: ENT_FDES, e: e.id, txt: `Serie ${r} de ${ns} hecha` });
    }
  });
  const seg = pasos.reduce((a, p) => a + p.s, 0);
  return {
    tipo: 'FIB',
    fib: lib ? 'LIB' : ENT_FR[k] ? k : 'FFA',
    n: R.n + ' · Fibra',
    t: R.n,
    sub: entFibSub(L.map(x => x.e)),
    dur: lib ? Math.round(seg / 60) : +dur || 15,
    niv: entCfg().niv,
    pasos,
    seg,
    min: Math.round(seg / 60),
    nEj: L.length,
    ns: L.reduce((a, x) => a + x.ns, 0),
    L,
    g: [...new Set(L.flatMap(x => x.e.g))],
    mat: entMaterial(L.map(x => x.e.id)).filter(m => m !== 'Fibra'),
    foto: L[0].e.id
  };
}
