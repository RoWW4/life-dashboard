'use strict';
/* ---------- Entreno: biblioteca de ejercicios, rutinas y plan semanal (Salud → Entreno) ----------
   Cada ejercicio: id, n (nombre), c (cómo hacerlo), g (zonas), pat (tipo de movimiento, para montar las rutinas),
   fase ('cal' calentamiento, 'pri' bloque principal, 'est' estiramiento), f (formato: 't' por tiempo, 'r' repeticiones,
   'l' repeticiones por lado, 'lt' tiempo por lado), niv (1 principiante, 2 intermedio, 3 avanzado), mat ('' sin material,
   'manc' mancuernas, 'banda' banda elástica), imp (1 = con saltos; alt = el que lo sustituye sin saltos),
   ms (una vuelta del dibujo), rc (repeticiones por vuelta), rm/tm (multiplica las repeticiones o el tiempo de serie),
   k (posturas del dibujo, ver entreno-dibujo.js), op (accesorios del dibujo) y vid (vídeo, si algún día se pone).
   Todo es de este archivo: no se guarda en la nube. Lo que se guarda es S.entreno (ver más abajo). */
const edS = o => ({ v: 's', t: 180, h: 0, cv: 0, pd: 0, ...o }),
  edFr = o => ({ v: 'f', t: 180, h: 0, cv: 0, pd: 0, ...o });
/* Cuerpo recto desde el tobillo (fx, fy) hacia la derecha, inclinado «a» grados sobre el suelo.
   Devuelve la cadera (x, y), el ángulo del tronco (t) y el de las piernas (lp). Con «rod», desde la rodilla (lp = muslo). */
function edRecto(fx, fy, a, rod) {
  const r = (a * Math.PI) / 180,
    u = [Math.cos(r), -Math.sin(r)],
    l = rod ? EL.th : EL.th + EL.sh;
  return { x: fx + u[0] * l, y: fy + u[1] * l, t: edAng(u[0], u[1]), lp: edAng(-u[0], -u[1]) };
}
// Altura de la cadera para que los hombros queden a la altura «ys» con el tronco recto en el ángulo de edRecto.
const edPie = (shx, shy, a, rod) => {
  const r = (a * Math.PI) / 180,
    l = (rod ? EL.th : EL.th + EL.sh) + EL.tor - 3;
  return [shx - Math.cos(r) * l, shy + Math.sin(r) * l];
};

/* Posturas que se repiten */
const ED_DE_PIE = { x: 150, y: EP - 89, t: 180, h: 0, ln: [152, EP, -1], lf: [146, EP, -1] };
const ED_CUATRO = (() => {
  // A cuatro patas: rodillas bajo la cadera, manos bajo los hombros.
  const hip = [118, EG - 52],
    sh = [hip[0] + 54, EM - EL.ua - EL.fa + 3];
  return edS({
    x: hip[0],
    y: hip[1],
    t: edAng(sh[0] - hip[0], sh[1] - hip[1]),
    h: -5,
    ln: [0, -90],
    lf: [2, -90],
    an: [0, 0],
    af: [-2, 0]
  });
})();
const ED_BOCARRIBA = { x: 150, y: EG - 14, t: 274, h: -4 };
const ED_BOCABAJO = { x: 118, y: EG - 13, t: 90, h: 0 };
const ED_CINT = { an: [-22, 62], af: [-16, 62] }; // manos en la cintura (de perfil)
const ED_PECHO_F = (y, x = 150) => ({ an: [x - 2, y, 1], af: [x + 2, y, -1] }); // manos juntas delante del pecho (de frente)

const ENT_EJ = [
  /* ---- Calentamiento y movilidad ---- */
  {
    id: 'marcha',
    n: 'Marcha en el sitio',
    c: 'Sube las rodillas por turnos y mueve los brazos como al andar. Ritmo cómodo y espalda recta.',
    g: ['pier', 'mov'],
    pat: ['cal', 'card'],
    fase: ['cal', 'pri'],
    f: 't',
    niv: 1,
    ms: 1300,
    rc: 2,
    k: [
      edS({ x: 150, y: EP - 90, ln: [82, 4], lf: [0, 0], an: [-28, 25], af: [32, 105] }),
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [82, 4], an: [32, 105], af: [-28, 25] })
    ]
  },
  {
    id: 'jacks',
    n: 'Saltos de tijera',
    c: 'Salta abriendo las piernas y subiendo los brazos por encima de la cabeza. Vuelve a cerrar. Aterriza suave.',
    g: ['pier', 'hom'],
    pat: ['cal', 'card'],
    fase: ['cal', 'pri'],
    f: 't',
    niv: 1,
    imp: 1,
    alt: 'jackp',
    ms: 1000,
    k: [
      edFr({ x: 150, y: EP - 89, ln: [141, EP, -1], lf: [159, EP, 1], an: [-12, -6], af: [12, 6] }),
      edFr({ x: 150, y: EP - 96, ln: [116, EP - 8, -1], lf: [184, EP - 8, 1], an: [-158, -170], af: [158, 170] })
    ]
  },
  {
    id: 'jackp',
    n: 'Tijeras sin salto',
    c: 'Saca una pierna al lado mientras subes los brazos. Vuelve al centro y cambia de pierna. Sin saltar.',
    g: ['pier', 'hom'],
    pat: ['cal', 'card'],
    fase: ['cal', 'pri'],
    f: 't',
    niv: 1,
    ms: 2600,
    rc: 2,
    k: [
      edFr({ x: 150, y: EP - 89, ln: [141, EP, -1], lf: [159, EP, 1], an: [-12, -6], af: [12, 6] }),
      edFr({ x: 154, y: EP - 88, ln: [112, EP, -1], lf: [160, EP, 1], an: [-158, -170], af: [158, 170] }),
      edFr({ x: 150, y: EP - 89, ln: [141, EP, -1], lf: [159, EP, 1], an: [-12, -6], af: [12, 6] }),
      edFr({ x: 146, y: EP - 88, ln: [140, EP, -1], lf: [188, EP, 1], an: [-158, -170], af: [158, 170] })
    ]
  },
  {
    id: 'brazos',
    n: 'Círculos de brazos',
    c: 'Dibuja círculos grandes con los brazos: cruzan por delante abajo y se abren hacia arriba. Hombros relajados.',
    g: ['hom', 'mov'],
    pat: ['cal', 'mov'],
    fase: ['cal'],
    f: 't',
    niv: 1,
    ms: 2600,
    k: [
      edFr({ x: 150, ...ED_DE_PIE, ln: [140, EP, -1], lf: [160, EP, 1], an: [24, 40], af: [-24, -40] }),
      edFr({ x: 150, ...ED_DE_PIE, ln: [140, EP, -1], lf: [160, EP, 1], an: [-160, -166], af: [160, 166] })
    ]
  },
  {
    id: 'incl',
    n: 'Inclinaciones laterales',
    c: 'Piernas un poco abiertas. Inclínate hacia un lado estirando el brazo contrario por encima de la cabeza y cambia.',
    g: ['core', 'mov'],
    pat: ['cal', 'mov'],
    fase: ['cal', 'est'],
    f: 't',
    niv: 1,
    ms: 4400,
    rc: 2,
    k: [
      edFr({ ...ED_DE_PIE, t: 196, h: 4, ln: [134, EP, -1], lf: [166, EP, 1], an: [-8, -4], af: [206, 196] }),
      edFr({ ...ED_DE_PIE, t: 164, h: -4, ln: [134, EP, -1], lf: [166, EP, 1], an: [-206, -196], af: [8, 4] })
    ]
  },
  {
    id: 'cadera',
    n: 'Círculos de cadera',
    c: 'Manos en la cintura y rodillas un poco flexionadas. Dibuja círculos amplios con la cadera, despacio.',
    g: ['mov', 'core'],
    pat: ['cal', 'mov'],
    fase: ['cal'],
    f: 't',
    niv: 1,
    ms: 3600,
    k: [
      edFr({ x: 141, y: EP - 87, t: 185, ln: [136, EP, -1], lf: [164, EP, 1], an: [-40, 28], af: [40, -28] }),
      edFr({ x: 150, y: EP - 84, t: 180, ln: [136, EP, -1], lf: [164, EP, 1], an: [-40, 28], af: [40, -28] }),
      edFr({ x: 159, y: EP - 87, t: 175, ln: [136, EP, -1], lf: [164, EP, 1], an: [-40, 28], af: [40, -28] }),
      edFr({ x: 150, y: EP - 89, t: 180, ln: [136, EP, -1], lf: [164, EP, 1], an: [-40, 28], af: [40, -28] })
    ]
  },
  {
    id: 'rodpecho',
    n: 'Rodilla al pecho',
    c: 'De pie, sube una rodilla y abrázala hacia el pecho un momento. Bájala y cambia de pierna.',
    g: ['glu', 'mov'],
    pat: ['cal', 'mov'],
    fase: ['cal'],
    f: 't',
    niv: 1,
    ms: 3600,
    rc: 2,
    k: [
      edS({ x: 150, y: EP - 90, ln: [128, 14], lf: [0, 0], an: [190, 104, 1], af: [186, 104, 1] }),
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [0, 0], an: [160, 150, 1], af: [156, 150, 1] }),
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [128, 14], an: [190, 104, 1], af: [186, 104, 1] }),
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [0, 0], an: [160, 150, 1], af: [156, 150, 1] })
    ]
  },
  {
    id: 'gatovaca',
    n: 'Gato-vaca',
    c: 'A cuatro patas. Redondea la espalda mirando al ombligo y después húndela mirando al frente. Despacio, respirando.',
    g: ['esp', 'mov'],
    pat: ['cal', 'mov'],
    fase: ['cal', 'est', 'pri'],
    f: 't',
    niv: 1,
    ms: 5000,
    k: [
      { ...ED_CUATRO, cv: 8, h: -52, y: ED_CUATRO.y - 2 },
      { ...ED_CUATRO, cv: -7, h: 28, y: ED_CUATRO.y + 2 }
    ]
  },

  /* ---- Piernas y glúteos ---- */
  {
    id: 'sentadilla',
    n: 'Sentadilla',
    c: 'Pies al ancho de los hombros. Baja la cadera hacia atrás como si fueras a sentarte y sube empujando con los talones.',
    g: ['pier', 'glu'],
    pat: ['sent'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 3200,
    k: [
      edS({ x: 146, y: EP - 88, t: 182, h: -4, ln: [150, EP, -1], lf: [144, EP, -1], an: [8, 4], af: [4, 0] }),
      edS({ x: 114, y: EP - 50, t: 140, h: 28, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] })
    ]
  },
  {
    id: 'sumo',
    n: 'Sentadilla sumo',
    c: 'Piernas muy abiertas y puntas hacia fuera. Baja con la espalda recta y las rodillas mirando a los pies.',
    g: ['pier', 'glu'],
    pat: ['sent'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 3200,
    k: [
      edFr({ x: 150, y: EP - 86, ln: [120, EP, -1], lf: [180, EP, 1], ...ED_PECHO_F(EP - 86 - 40) }),
      edFr({ x: 150, y: EP - 50, ln: [120, EP, -1], lf: [180, EP, 1], ...ED_PECHO_F(EP - 50 - 40) })
    ]
  },
  {
    id: 'pared',
    n: 'Sentadilla isométrica en la pared',
    c: 'Espalda apoyada en la pared y rodillas dobladas como en una silla. Aguanta sin moverte y respira.',
    g: ['pier', 'glu'],
    pat: ['sent'],
    fase: ['pri'],
    f: 't',
    niv: 1,
    tm: 0.9,
    ms: 4000,
    op: { pared: { x: 99, d: 'i' } },
    k: [
      edS({ x: 113, y: EP - 44, ln: [90, 0], lf: [88, 2], an: [6, 12], af: [2, 10] }),
      edS({ x: 113, y: EP - 45, ln: [90, 0], lf: [88, 2], an: [6, 14], af: [2, 12] })
    ]
  },
  {
    id: 'saltosent',
    n: 'Sentadilla con salto',
    c: 'Baja a sentadilla y salta hacia arriba estirando los brazos. Aterriza suave con las rodillas flexionadas.',
    g: ['pier', 'glu'],
    pat: ['sent', 'card'],
    fase: ['pri'],
    f: 'r',
    niv: 2,
    imp: 1,
    alt: 'sentadilla',
    rm: 0.8,
    ms: 2200,
    k: [
      edS({ x: 146, y: EP - 88, t: 182, h: -4, ln: [150, EP, -1], lf: [144, EP, -1], an: [8, 4], af: [4, 0] }),
      edS({ x: 114, y: EP - 50, t: 140, h: 28, ln: [150, EP, -1], lf: [144, EP, -1], an: [20, 30], af: [16, 26] }),
      edS({ x: 148, y: EP - 100, t: 182, h: -4, ln: [150, EP - 12, -1], lf: [145, EP - 12, -1], an: [150, 160], af: [146, 156] })
    ]
  },
  {
    id: 'zancada',
    n: 'Zancada atrás',
    c: 'Da un paso largo hacia atrás y baja hasta que las dos rodillas formen un ángulo recto. Vuelve y repite.',
    g: ['pier', 'glu'],
    pat: ['zanc'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    ms: 3000,
    k: [
      edS({ x: 148, y: EP - 88, ln: [150, EP, -1], lf: [144, EP, -1], ...ED_CINT }),
      edS({ x: 108, y: EP - 46, h: 2, ln: [152, EP, -1], lf: [74, EP - 1, -1], ...ED_CINT })
    ]
  },
  {
    id: 'zanlat',
    n: 'Zancada lateral',
    c: 'Piernas abiertas. Lleva el peso a una pierna doblando la rodilla y deja la otra estirada. Vuelve al centro.',
    g: ['pier', 'glu'],
    pat: ['zanc'],
    fase: ['pri'],
    f: 'l',
    niv: 2,
    ms: 3000,
    k: [
      edFr({ x: 150, y: EP - 84, ln: [110, EP, -1], lf: [190, EP, 1], ...ED_PECHO_F(EP - 84 - 40) }),
      edFr({ x: 120, y: EP - 46, ln: [110, EP, -1], lf: [190, EP, 1], ...ED_PECHO_F(EP - 46 - 40, 120) })
    ]
  },
  {
    id: 'puente',
    n: 'Puente de glúteos',
    c: 'Boca arriba, rodillas dobladas y pies apoyados. Sube la cadera apretando los glúteos y baja despacio.',
    g: ['glu', 'core'],
    pat: ['cad', 'glu'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 3200,
    k: [
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] })
    ]
  },
  {
    id: 'puente1',
    n: 'Puente a una pierna',
    c: 'Como el puente, pero con una pierna estirada en el aire. Sube la cadera sin que se tuerza y baja despacio.',
    g: ['glu', 'core'],
    pat: ['cad', 'glu'],
    fase: ['pri'],
    f: 'l',
    niv: 2,
    ms: 2800,
    k: [
      edS({ ...ED_BOCARRIBA, ln: [128, 128], lf: [186, EP, -1], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [112, 112], lf: [186, EP, -1], an: [66, 92], af: [64, 90] })
    ]
  },
  {
    id: 'patada',
    n: 'Patada de glúteo',
    c: 'A cuatro patas. Sube una pierna con la rodilla doblada, como si empujaras el techo con el talón, y baja.',
    g: ['glu'],
    pat: ['glu'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    ms: 2400,
    k: [
      { ...ED_CUATRO, ln: [8, -80] },
      { ...ED_CUATRO, ln: [-96, -182] }
    ]
  },
  {
    id: 'latpierna',
    n: 'Elevación lateral de pierna',
    c: 'Tumbada de lado, con la cabeza apoyada en el brazo. Sube la pierna de arriba estirada y bájala despacio.',
    g: ['glu', 'pier'],
    pat: ['glu'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    ms: 2400,
    k: [
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [91, 90], lf: [93, 92], an: [-92, -96], af: [128, EM, 1] }),
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [91, 90], lf: [128, 128], an: [-92, -96], af: [128, EM, 1] })
    ]
  },
  {
    id: 'talones',
    n: 'Elevación de talones',
    c: 'De pie, sube a la punta de los pies lo más alto que puedas, aguanta un segundo y baja despacio.',
    g: ['pier'],
    pat: ['gemelo'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    rm: 1.4,
    ms: 2000,
    k: [
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [-1, -1], ...ED_CINT }),
      edS({ x: 150, y: EP - 99, pd: 50, ln: [0, 0], lf: [-1, -1], ...ED_CINT })
    ]
  },

  /* ---- Abdomen y core ---- */
  (() => {
    const b = edRecto(56, EP, 12);
    return {
      id: 'plancha',
      n: 'Plancha',
      c: 'Antebrazos en el suelo y codos bajo los hombros. Cuerpo recto de la cabeza a los pies, sin subir ni hundir la cadera.',
      g: ['core', 'hom'],
      pat: ['core'],
      fase: ['pri'],
      f: 't',
      niv: 1,
      tm: 0.8,
      ms: 4000,
      k: [
        edS({ ...b, h: 0, ln: [b.lp, b.lp], lf: [b.lp - 1, b.lp - 1], an: [2, 92], af: [0, 90] }),
        edS({ ...b, y: b.y + 1.5, h: 0, ln: [b.lp, b.lp], lf: [b.lp - 1, b.lp - 1], an: [2, 92], af: [0, 90] })
      ]
    };
  })(),
  (() => {
    const b = edRecto(60, EP, 17);
    return {
      id: 'planlat',
      n: 'Plancha lateral',
      c: 'De lado, apoyada en un antebrazo y los pies. Sube la cadera hasta dejar el cuerpo recto y aguanta.',
      g: ['core'],
      pat: ['corel'],
      fase: ['pri'],
      f: 'lt',
      niv: 2,
      tm: 0.7,
      ms: 4000,
      k: [
        edFr({ ...b, h: -10, ln: [b.lp, b.lp], lf: [b.lp, b.lp], an: [178, 178], af: [0, 70] }),
        edFr({ ...b, y: b.y - 1, h: -10, ln: [b.lp, b.lp], lf: [b.lp, b.lp], an: [178, 178], af: [0, 70] })
      ]
    };
  })(),
  (() => {
    const b = edRecto(108, EP - 1, 24, 1);
    return {
      id: 'planlatr',
      n: 'Plancha lateral con rodillas',
      c: 'De lado, apoyada en un antebrazo y las rodillas dobladas. Sube la cadera hasta dejar el cuerpo recto y aguanta.',
      g: ['core'],
      pat: ['corel'],
      fase: ['pri'],
      f: 'lt',
      niv: 1,
      tm: 0.7,
      ms: 4000,
      k: [
        edFr({ ...b, h: -10, ln: [b.lp, -96], lf: [b.lp, -92], an: [178, 178], af: [0, 70] }),
        edFr({ ...b, y: b.y - 1, h: -10, ln: [b.lp, -96], lf: [b.lp, -92], an: [178, 178], af: [0, 70] })
      ]
    };
  })(),
  {
    id: 'crunch',
    n: 'Crunch abdominal',
    c: 'Boca arriba con las rodillas dobladas. Despega los hombros del suelo llevando las manos hacia las rodillas y baja.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2400,
    k: [
      edS({ ...ED_BOCARRIBA, ln: [194, EP, -1], lf: [188, EP, -1], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, t: 244, h: -16, ln: [194, EP, -1], lf: [188, EP, -1], an: [112, 106], af: [110, 104] })
    ]
  },
  {
    id: 'deadbug',
    n: 'Dead bug',
    c: 'Boca arriba, brazos al techo y piernas en mesa. Estira a la vez un brazo atrás y la pierna contraria, sin arquear la espalda.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 4400,
    rc: 2,
    k: [
      edS({ ...ED_BOCARRIBA, an: [252, 258], af: [180, 180], ln: [178, 92], lf: [97, 97] }),
      edS({ ...ED_BOCARRIBA, an: [180, 180], af: [180, 180], ln: [178, 92], lf: [178, 92] }),
      edS({ ...ED_BOCARRIBA, an: [180, 180], af: [252, 258], ln: [97, 97], lf: [178, 92] }),
      edS({ ...ED_BOCARRIBA, an: [180, 180], af: [180, 180], ln: [178, 92], lf: [178, 92] })
    ]
  },
  (() => {
    const [fx, fy] = edPie(194, EM - EL.ua - EL.fa, 22),
      b = edRecto(fx, fy, 22);
    const k1 = { ...b, h: 0, an: [2, 0], af: [0, 0] };
    return {
      id: 'escalador',
      n: 'Escaladores',
      c: 'En plancha con los brazos estirados. Lleva las rodillas al pecho por turnos, rápido y sin subir la cadera.',
      g: ['core', 'pier', 'hom'],
      pat: ['card', 'core'],
      fase: ['pri'],
      f: 't',
      niv: 2,
      ms: 900,
      rc: 2,
      k: [edS({ ...k1, ln: [72, -55], lf: [b.lp, b.lp] }), edS({ ...k1, ln: [b.lp, b.lp], lf: [72, -55] })]
    };
  })(),
  {
    id: 'escaladorl',
    n: 'Escaladores lentos',
    c: 'En plancha con los brazos estirados. Lleva una rodilla hacia el pecho, vuelve y cambia. Despacio y con control.',
    g: ['core', 'pier', 'hom'],
    pat: ['card', 'core'],
    fase: ['pri'],
    f: 't',
    niv: 1,
    ms: 2400,
    rc: 2,
    k: null // mismas posturas que «escalador» (se copian abajo)
  },
  {
    id: 'elevpiernas',
    n: 'Elevaciones de piernas',
    c: 'Boca arriba con las piernas estiradas. Súbelas juntas hasta apuntar al techo y bájalas sin tocar el suelo.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 'r',
    niv: 2,
    rm: 0.8,
    ms: 3200,
    k: [
      edS({ ...ED_BOCARRIBA, ln: [100, 100], lf: [99, 99], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, ln: [172, 172], lf: [171, 171], an: [92, 90], af: [90, 88] })
    ]
  },
  {
    id: 'superman',
    n: 'Superman',
    c: 'Boca abajo con los brazos estirados delante. Despega a la vez brazos, pecho y piernas un poco del suelo y baja.',
    g: ['esp', 'glu'],
    pat: ['tir'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 3000,
    k: [
      edS({ ...ED_BOCABAJO, ln: [-90, -90], lf: [-89, -90], an: [91, 90], af: [92, 90] }),
      edS({ ...ED_BOCABAJO, t: 98, h: 6, ln: [-100, -101], lf: [-99, -100], an: [101, 100], af: [102, 101] })
    ]
  },
  {
    id: 'birddog',
    n: 'Bird dog',
    c: 'A cuatro patas. Estira a la vez un brazo hacia delante y la pierna contraria hacia atrás. Vuelve y cambia de lado.',
    g: ['core', 'esp', 'glu'],
    pat: ['core', 'tir'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 6000,
    rc: 2,
    k: [ED_CUATRO, { ...ED_CUATRO, an: [96, 94], lf: [-94, -94] }, ED_CUATRO, { ...ED_CUATRO, af: [96, 94], ln: [-94, -94] }]
  },

  /* ---- Pecho, hombros y brazos ---- */
  (() => {
    const [fx] = edPie(190, EM - EL.ua - EL.fa, 22),
      A = edRecto(fx, EP, 22),
      B = edRecto(fx, EP, 7);
    return {
      id: 'flexion',
      n: 'Flexión',
      c: 'Manos bajo los hombros y cuerpo recto. Baja el pecho hacia el suelo y empuja para subir.',
      g: ['pecho', 'bra', 'hom', 'core'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 2,
      rm: 0.7,
      ms: 3000,
      k: [
        edS({ ...A, h: -8, ln: [A.lp, A.lp], lf: [A.lp - 1, A.lp - 1], an: [194, EM, 1], af: [189, EM, 1] }),
        edS({ ...B, h: -8, ln: [B.lp, B.lp], lf: [B.lp - 1, B.lp - 1], an: [194, EM, 1], af: [189, EM, 1] })
      ]
    };
  })(),
  (() => {
    const A = edRecto(102, EP - 1, 35, 1),
      B = edRecto(102, EP - 1, 13, 1);
    return {
      id: 'flexrod',
      n: 'Flexión con rodillas',
      c: 'Manos bajo los hombros y rodillas en el suelo. Baja el pecho con el cuerpo recto y empuja para subir.',
      g: ['pecho', 'bra', 'hom'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 1,
      rm: 0.8,
      ms: 3000,
      k: [
        edS({ ...A, h: -10, pd: 60, ln: [A.lp, -118], lf: [A.lp - 1, -122], an: [194, EM, 1], af: [190, EM, 1] }),
        edS({ ...B, h: -10, pd: 60, ln: [B.lp, -128], lf: [B.lp - 1, -132], an: [194, EM, 1], af: [190, EM, 1] })
      ]
    };
  })(),
  (() => {
    const pose = a => {
      const r = (a * Math.PI) / 180,
        u = [Math.sin(r), -Math.cos(r)],
        x = 124 + u[0] * 90,
        y = EP + u[1] * 90;
      return edS({ x, y, t: edAng(u[0], u[1]), h: -4, ln: [-a, -a], lf: [-a - 1, -a - 1], an: [234, 74, 1], af: [232, 78, 1] });
    };
    return {
      id: 'flexpared',
      n: 'Flexión en la pared',
      c: 'De pie frente a la pared con las manos apoyadas a la altura del pecho. Dobla los codos acercando el pecho y empuja.',
      g: ['pecho', 'bra', 'hom'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 1,
      ms: 3000,
      op: { pared: { x: 238, d: 'd' } },
      k: [pose(19), pose(31)]
    };
  })(),
  {
    id: 'fondos',
    n: 'Fondos de tríceps en silla',
    c: 'Manos en el borde de una silla firme, detrás de ti. Dobla los codos bajando la cadera y sube estirando los brazos.',
    g: ['bra', 'hom'],
    pat: ['bra'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2600,
    op: { caja: [36, 106, 150] },
    k: [
      edS({ x: 124, y: 142, t: 177, h: 0, ln: [190, EP, -1], lf: [184, EP, -1], an: [106, 150, 1], af: [102, 150, 1] }),
      edS({ x: 126, y: 176, t: 174, h: 0, ln: [190, EP, -1], lf: [184, EP, -1], an: [106, 150, 1], af: [102, 150, 1] })
    ]
  },
  {
    id: 'elevbrazos',
    n: 'Elevaciones laterales de brazos',
    c: 'De pie, sube los brazos estirados hacia los lados hasta la altura de los hombros y bájalos despacio.',
    g: ['hom'],
    pat: ['hom'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    rm: 1.3,
    ms: 2400,
    k: [
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-12, -6], af: [12, 6] }),
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-88, -90], af: [88, 90] })
    ]
  },
  {
    id: 'pike',
    n: 'Flexión de hombros',
    c: 'Cadera arriba formando una V invertida. Dobla los codos bajando la cabeza hacia el suelo entre las manos y empuja.',
    g: ['hom', 'bra'],
    pat: ['hom', 'emp'],
    fase: ['pri'],
    f: 'r',
    niv: 3,
    rm: 0.6,
    ms: 2800,
    k: [
      edS({ x: 136, y: 128, t: 41, h: 0, ln: [92, EP, -1], lf: [88, EP, -1], an: [204, EM, 1], af: [198, EM, 1] }),
      edS({ x: 140, y: 136, t: 54, h: 0, ln: [92, EP, -1], lf: [88, EP, -1], an: [204, EM, 1], af: [198, EM, 1] })
    ]
  },

  /* ---- Estiramientos ---- */
  {
    id: 'cobra',
    n: 'Estiramiento de cobra',
    c: 'Boca abajo con las manos bajo los hombros. Estira los brazos despacio levantando el pecho, con la cadera en el suelo.',
    g: ['core', 'esp', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 't',
    niv: 1,
    ms: 5000,
    k: [
      edS({ ...ED_BOCABAJO, t: 116, h: 22, ln: [-90, -90], lf: [-89, -90], an: [174, EM, 1], af: [170, EM, 1] }),
      edS({ ...ED_BOCABAJO, t: 122, h: 30, ln: [-90, -90], lf: [-89, -90], an: [174, EM, 1], af: [170, EM, 1] })
    ]
  },
  {
    id: 'nino',
    n: 'Postura del niño',
    c: 'De rodillas, siéntate sobre los talones y estira los brazos hacia delante con la frente cerca del suelo. Respira.',
    g: ['esp', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 't',
    niv: 1,
    ms: 5000,
    k: [
      edS({ x: 112, y: EG - 24, t: 80, h: -8, pd: 90, ln: [64, -90], lf: [63, -90], an: [86, 90], af: [88, 92] }),
      edS({ x: 112, y: EG - 23, t: 82, h: -8, pd: 90, ln: [64, -90], lf: [63, -90], an: [86, 90], af: [88, 92] })
    ]
  },
  {
    id: 'isquios',
    n: 'Estiramiento de isquiotibiales',
    c: 'Sentada con las piernas estiradas. Inclínate hacia delante desde la cadera llevando las manos hacia los pies.',
    g: ['pier', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 't',
    niv: 1,
    ms: 5000,
    k: [
      edS({ x: 100, y: EG - 12, t: 146, h: 14, ln: [90, 90], lf: [91, 91], an: [178, 182, 1], af: [174, 184, 1] }),
      edS({ x: 100, y: EG - 12, t: 134, h: 16, ln: [90, 90], lf: [91, 91], an: [186, 192, 1], af: [182, 194, 1] })
    ]
  },
  {
    id: 'cuadri',
    n: 'Estiramiento de cuádriceps',
    c: 'De pie, dobla una rodilla y coge el pie por detrás acercándolo al glúteo. Rodillas juntas. Apóyate si lo necesitas.',
    g: ['pier', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 'lt',
    niv: 1,
    ms: 5000,
    k: [
      edS({ x: 150, y: EP - 90, ln: [-16, -166], lf: [0, 0], an: [128, 122, 1], af: [84, 92] }),
      edS({ x: 150, y: EP - 90, ln: [-18, -168], lf: [0, 0], an: [126, 121, 1], af: [86, 94] })
    ]
  },
  {
    id: 'hombro',
    n: 'Estiramiento cruzado de hombros',
    c: 'Cruza un brazo estirado por delante del pecho y acércalo con la otra mano. Hombros abajo.',
    g: ['hom', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 'lt',
    niv: 1,
    ms: 5000,
    k: [
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [84, 90], af: [170, 84, 1] }),
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [86, 92], af: [168, 83, 1] })
    ]
  },
  {
    id: 'zancest',
    n: 'Estiramiento de cadera en zancada',
    c: 'Rodilla de atrás apoyada en el suelo y pie de delante bajo la rodilla. Lleva la cadera hacia delante y sube los brazos.',
    g: ['pier', 'mov'],
    pat: ['mov'],
    fase: ['est'],
    f: 'lt',
    niv: 1,
    ms: 5000,
    k: [
      edS({ x: 134, y: EG - 34, h: 0, ln: [192, EP, -1], lf: [-52, -90], an: [48, 96], af: [44, 92] }),
      edS({ x: 138, y: EG - 32, t: 176, h: 6, ln: [192, EP, -1], lf: [-56, -90], an: [176, 176], af: [172, 172] })
    ]
  },

  /* ---- Con material ---- */
  {
    id: 'pesomuerto',
    n: 'Peso muerto rumano',
    c: 'Con una mancuerna en cada mano. Lleva la cadera atrás con la espalda recta y las rodillas un poco dobladas, y sube.',
    g: ['glu', 'pier', 'esp'],
    pat: ['cad'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 3000,
    op: { manc: 1 },
    k: [
      edS({ x: 147, y: EP - 89, t: 181, h: -2, ln: [150, EP, -1], lf: [144, EP, -1], an: [2, 0], af: [0, -2] }),
      edS({ x: 128, y: EP - 82, t: 108, h: -12, ln: [150, EP, -1], lf: [144, EP, -1], an: [2, 0], af: [0, -2] })
    ]
  },
  {
    id: 'remo',
    n: 'Remo con mancuernas',
    c: 'Inclinada hacia delante con la espalda recta. Lleva las mancuernas hacia la cadera juntando las escápulas y baja.',
    g: ['esp', 'bra'],
    pat: ['tir', 'rem'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2600,
    op: { manc: 1 },
    k: [
      edS({ x: 128, y: EP - 82, t: 116, h: -14, ln: [150, EP, -1], lf: [144, EP, -1], an: [180, 154, 1], af: [176, 154, 1] }),
      edS({ x: 128, y: EP - 82, t: 116, h: -14, ln: [150, EP, -1], lf: [144, EP, -1], an: [150, 122, 1], af: [146, 122, 1] })
    ]
  },
  {
    id: 'press',
    n: 'Press de hombros',
    c: 'De pie, mancuernas a la altura de los hombros. Súbelas por encima de la cabeza estirando los brazos y baja.',
    g: ['hom', 'bra'],
    pat: ['hom', 'hop'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2600,
    op: { manc: 1 },
    k: [
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-82, 180], af: [82, 180] }),
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-166, 190], af: [166, 170] })
    ]
  },
  {
    id: 'curl',
    n: 'Curl de bíceps',
    c: 'De pie con los codos pegados al cuerpo. Sube las mancuernas doblando los codos y baja despacio.',
    g: ['bra'],
    pat: ['bra', 'bic'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2400,
    op: { manc: 1 },
    k: [
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [4, 4], af: [0, 0] }),
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [4, 160], af: [0, 156] })
    ]
  },
  {
    id: 'pasoband',
    n: 'Pasos laterales con banda',
    c: 'Banda alrededor de los tobillos y rodillas un poco dobladas. Da pasos cortos hacia un lado y vuelve, sin juntar los pies.',
    g: ['glu', 'pier'],
    pat: ['glu'],
    fase: ['pri'],
    f: 't',
    niv: 1,
    mat: 'banda',
    ms: 3000,
    rc: 2,
    op: { banda: 'p' },
    k: [
      edFr({ x: 150, y: EP - 82, ln: [134, EP, -1], lf: [166, EP, 1], ...ED_PECHO_F(EP - 122) }),
      edFr({ x: 142, y: EP - 82, ln: [112, EP - 6, -1], lf: [166, EP, 1], ...ED_PECHO_F(EP - 122) }),
      edFr({ x: 150, y: EP - 82, ln: [134, EP, -1], lf: [166, EP, 1], ...ED_PECHO_F(EP - 122) }),
      edFr({ x: 158, y: EP - 82, ln: [134, EP, -1], lf: [188, EP - 6, 1], ...ED_PECHO_F(EP - 122) })
    ]
  },
  {
    id: 'remoband',
    n: 'Remo con banda',
    c: 'Sentada con las piernas estiradas y la banda en los pies. Tira hacia ti llevando los codos atrás y vuelve despacio.',
    g: ['esp', 'bra'],
    pat: ['tir', 'rem'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'banda',
    ms: 2600,
    op: { banda: 'mp' },
    k: [
      edS({ x: 100, y: EG - 12, t: 172, h: 4, ln: [90, 90], lf: [91, 91], an: [156, 168, 1], af: [152, 170, 1] }),
      edS({ x: 100, y: EG - 12, t: 176, h: 4, ln: [90, 90], lf: [91, 91], an: [124, 168, 1], af: [120, 170, 1] })
    ]
  },
  /* ---- Más ejercicios por zonas ---- */
  (() => {
    // Plancha con los brazos estirados (base de varios)
    const [fx, fy] = edPie(194, EM - EL.ua - EL.fa, 22),
      b = edRecto(fx, fy, 22),
      k1 = edS({ ...b, h: 0, ln: [b.lp, b.lp], lf: [b.lp - 1, b.lp - 1], an: [2, 0], af: [0, 0] });
    return {
      id: 'planalta',
      n: 'Plancha alta',
      c: 'Manos bajo los hombros y brazos estirados. Cuerpo recto de la cabeza a los pies, abdomen apretado. Aguanta.',
      g: ['core', 'hom', 'bra'],
      pat: ['core', 'hom'],
      fase: ['pri'],
      f: 't',
      niv: 1,
      tm: 0.8,
      ms: 4000,
      k: [k1, { ...k1, y: k1.y + 1.5 }]
    };
  })(),
  (() => {
    const [fx, fy] = edPie(194, EM - EL.ua - EL.fa, 22),
      b = edRecto(fx, fy, 22),
      k1 = edS({ ...b, h: 0, ln: [b.lp, b.lp], lf: [b.lp - 1, b.lp - 1], an: [2, 0], af: [0, 0] });
    return {
      id: 'tocahombro',
      n: 'Toques de hombro en plancha',
      c: 'En plancha con los brazos estirados y los pies un poco abiertos. Toca el hombro contrario con una mano, sin mover la cadera, y cambia.',
      g: ['core', 'hom', 'bra'],
      pat: ['hom', 'core'],
      fase: ['pri'],
      f: 'r',
      niv: 1,
      ms: 3000,
      rc: 2,
      k: [k1, { ...k1, an: [40, 200] }, k1, { ...k1, af: [40, 200] }]
    };
  })(),
  (() => {
    const b = edRecto(56, EP, 12),
      [fx, fy] = edPie(194, EM - EL.ua - EL.fa, 22),
      a = edRecto(fx, fy, 22);
    return {
      id: 'planflex',
      n: 'Plancha arriba y abajo',
      c: 'Desde plancha con antebrazos, apoya una mano y luego la otra hasta estirar los brazos. Baja igual, un brazo y después el otro.',
      g: ['core', 'bra', 'hom'],
      pat: ['bra', 'core'],
      fase: ['pri'],
      f: 'r',
      niv: 2,
      rm: 0.7,
      ms: 3200,
      k: [
        edS({ ...b, h: 0, ln: [b.lp, b.lp], lf: [b.lp - 1, b.lp - 1], an: [2, 92], af: [0, 90] }),
        edS({ ...a, h: 0, ln: [a.lp, a.lp], lf: [a.lp - 1, a.lp - 1], an: [2, 0], af: [0, 0] })
      ]
    };
  })(),
  (() => {
    const sh = [204, 96],
      [fx] = edPie(sh[0], sh[1], 36),
      A = edRecto(fx, EP, 36),
      B = edRecto(fx, EP, 26);
    return {
      id: 'flexinc',
      n: 'Flexión inclinada',
      c: 'Manos en el borde de una silla firme o del sofá y cuerpo recto. Baja el pecho hacia el borde y empuja para subir.',
      g: ['pecho', 'bra', 'hom'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 1,
      ms: 3000,
      op: { caja: [216, 272, 176] },
      k: [
        edS({ ...A, h: -6, ln: [A.lp, A.lp], lf: [A.lp - 1, A.lp - 1], an: [228, 176, 1], af: [223, 176, 1] }),
        edS({ ...B, h: -6, ln: [B.lp, B.lp], lf: [B.lp - 1, B.lp - 1], an: [228, 176, 1], af: [223, 176, 1] })
      ]
    };
  })(),
  (() => {
    const A = edRecto(102, EP - 1, 35, 1),
      B = edRecto(102, EP - 1, 11, 1);
    return {
      id: 'flexdiam',
      n: 'Flexión cerrada con rodillas',
      c: 'Rodillas en el suelo y manos juntas bajo el pecho. Baja con los codos pegados al cuerpo y empuja. Trabaja mucho los tríceps.',
      g: ['bra', 'pecho'],
      pat: ['bra', 'emp'],
      fase: ['pri'],
      f: 'r',
      niv: 2,
      rm: 0.8,
      ms: 3000,
      k: [
        edS({ ...A, h: -10, pd: 60, ln: [A.lp, -118], lf: [A.lp - 1, -122], an: [194, EM, 1], af: [191, EM, 1] }),
        edS({ ...B, h: -10, pd: 60, ln: [B.lp, -128], lf: [B.lp - 1, -132], an: [194, EM, 1], af: [191, EM, 1] })
      ]
    };
  })(),
  {
    id: 'latmanc',
    n: 'Elevaciones laterales con mancuernas',
    c: 'De pie con una mancuerna en cada mano. Sube los brazos hacia los lados hasta la altura de los hombros y baja despacio.',
    g: ['hom'],
    pat: ['hom', 'hop'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2600,
    op: { manc: 1 },
    k: [
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-10, -6], af: [10, 6] }),
      edFr({ ...ED_DE_PIE, ln: [141, EP, -1], lf: [159, EP, 1], an: [-84, -88], af: [84, 88] })
    ]
  },
  {
    id: 'frontal',
    n: 'Elevación frontal con mancuernas',
    c: 'De pie, mancuernas delante de los muslos. Sube los brazos estirados por delante hasta la altura de los hombros y baja.',
    g: ['hom'],
    pat: ['hom', 'hop'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2600,
    op: { manc: 1 },
    k: [
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [8, 8], af: [4, 4] }),
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [88, 90], af: [84, 86] })
    ]
  },
  {
    id: 'tricext',
    n: 'Extensión de tríceps con mancuerna',
    c: 'De pie, sujeta una mancuerna con las dos manos por encima de la cabeza. Bájala detrás de la nuca doblando los codos y sube.',
    g: ['bra'],
    pat: ['bra'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'manc',
    ms: 2600,
    op: { manc: 1 },
    k: [
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [176, 180], af: [174, 178] }),
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [170, 338], af: [168, 336] })
    ]
  },
  {
    id: 'curlband',
    n: 'Curl de bíceps con banda',
    c: 'Pisa la banda con los pies y sujeta los extremos. Con los codos pegados al cuerpo, sube las manos doblando los codos y baja despacio.',
    g: ['bra'],
    pat: ['bra', 'bic'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    mat: 'banda',
    ms: 2400,
    op: { banda: 'mp' },
    k: [
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [4, 4], af: [0, 0] }),
      edS({ x: 150, y: EP - 89, ln: [152, EP, -1], lf: [146, EP, -1], an: [4, 160], af: [0, 156] })
    ]
  },
  {
    id: 'nadador',
    n: 'Nadador',
    c: 'Boca abajo con los brazos estirados delante. Despega del suelo un brazo y la pierna contraria a la vez, y alterna como si nadaras.',
    g: ['esp', 'glu'],
    pat: ['tir'],
    fase: ['pri'],
    f: 't',
    niv: 1,
    ms: 1600,
    rc: 2,
    k: [
      edS({ ...ED_BOCABAJO, t: 95, h: 4, ln: [-90, -90], lf: [-100, -100], an: [102, 100], af: [92, 91] }),
      edS({ ...ED_BOCABAJO, t: 95, h: 4, ln: [-100, -100], lf: [-90, -90], an: [92, 91], af: [102, 100] })
    ]
  },
  {
    id: 'extesp',
    n: 'Extensión de espalda',
    c: 'Boca abajo con los brazos pegados al cuerpo. Despega el pecho del suelo mirando al suelo, aguanta un segundo y baja despacio.',
    g: ['esp'],
    pat: ['tir'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2800,
    k: [
      edS({ ...ED_BOCABAJO, ln: [-90, -90], lf: [-89, -90], an: [-88, -88], af: [-87, -87] }),
      edS({ ...ED_BOCABAJO, t: 106, h: 8, ln: [-90, -90], lf: [-89, -90], an: [-78, -78], af: [-77, -77] })
    ]
  },
  {
    id: 'buenosdias',
    n: 'Buenos días',
    c: 'De pie con los brazos cruzados sobre el pecho. Inclina el tronco hacia delante llevando la cadera atrás, con la espalda recta, y sube.',
    g: ['esp', 'glu', 'pier'],
    pat: ['tir', 'cad'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 3000,
    k: [
      edS({ x: 147, y: EP - 89, t: 181, h: -2, ln: [150, EP, -1], lf: [144, EP, -1], an: [24, 150], af: [20, 146] }),
      edS({ x: 130, y: EP - 84, t: 112, h: -10, ln: [150, EP, -1], lf: [144, EP, -1], an: [-45, 81], af: [-49, 77] })
    ]
  },
  {
    id: 'patadapie',
    n: 'Patada atrás de pie',
    c: 'De pie con las manos en la cintura. Lleva una pierna estirada hacia atrás apretando el glúteo, sin arquear la espalda, y vuelve.',
    g: ['glu'],
    pat: ['glu'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    rm: 1.2,
    ms: 2200,
    k: [
      edS({ x: 150, y: EP - 89, ln: [0, 0], lf: [-1, -1], ...ED_CINT }),
      edS({ x: 152, y: EP - 89, t: 172, h: 4, ln: [-38, -34], lf: [-1, -1], ...ED_CINT })
    ]
  },
  {
    id: 'puentemarcha',
    n: 'Puente con marcha',
    c: 'Sube la cadera en puente y, sin bajarla, levanta una rodilla y luego la otra, como si marcharas.',
    g: ['glu', 'core'],
    pat: ['cad', 'glu'],
    fase: ['pri'],
    f: 'r',
    niv: 2,
    ms: 3200,
    rc: 2,
    k: [
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] }),
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [180, 136, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] }),
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] }),
      edS({ ...ED_BOCARRIBA, y: EG - 44, t: 300, h: -22, ln: [192, EP, -1], lf: [176, 134, -1], an: [66, 92], af: [64, 90] })
    ]
  },
  {
    id: 'pmuerto1',
    n: 'Peso muerto a una pierna',
    c: 'De pie sobre una pierna. Inclina el tronco hacia delante mientras la otra pierna sube estirada hacia atrás, y vuelve. Despacio, con equilibrio.',
    g: ['glu', 'pier', 'esp'],
    pat: ['cad'],
    fase: ['pri'],
    f: 'l',
    niv: 2,
    ms: 3400,
    k: [
      edS({ x: 147, y: EP - 89, t: 181, h: -2, ln: [148, EP - 2, -1], lf: [144, EP, -1], an: [2, 0], af: [0, -2] }),
      edS({ x: 136, y: EP - 84, t: 100, h: -8, ln: [44, EP - 78, -1], lf: [144, EP, -1], an: [2, 0], af: [0, -2] })
    ]
  },
  {
    id: 'bulgara',
    n: 'Sentadilla búlgara',
    c: 'De espaldas a una silla, apoya el empeine de un pie en ella. Baja doblando la rodilla de delante y sube empujando con el talón.',
    g: ['pier', 'glu'],
    pat: ['zanc', 'sent'],
    fase: ['pri'],
    f: 'l',
    niv: 2,
    rm: 0.9,
    ms: 3000,
    op: { caja: [30, 92, 160] },
    k: [
      edS({ x: 140, y: EP - 84, h: 0, pd: 80, ln: [160, EP, -1], lf: [86, 156, -1], ...ED_CINT }),
      edS({ x: 128, y: EP - 50, h: 2, pd: 80, ln: [162, EP, -1], lf: [86, 156, -1], ...ED_CINT })
    ]
  },
  {
    id: 'zanadel',
    n: 'Zancada adelante',
    c: 'Da un paso largo hacia delante y baja hasta que las dos rodillas formen un ángulo recto. Empuja con el pie de delante para volver.',
    g: ['pier', 'glu'],
    pat: ['zanc'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    ms: 3000,
    k: [
      edS({ x: 122, y: EP - 88, ln: [124, EP, -1], lf: [118, EP, -1], ...ED_CINT }),
      edS({ x: 146, y: EP - 46, h: 2, ln: [190, EP, -1], lf: [112, EP - 1, -1], ...ED_CINT })
    ]
  },
  {
    id: 'subida',
    n: 'Subida al escalón',
    c: 'Delante de un escalón o un cajón firme. Sube un pie y empuja con él hasta quedar de pie arriba. Baja con control y repite.',
    g: ['pier', 'glu'],
    pat: ['sent', 'zanc'],
    fase: ['pri'],
    f: 'l',
    niv: 1,
    ms: 3200,
    op: { caja: [172, 252, 184] },
    k: [
      edS({ x: 140, y: EP - 86, ln: [194, 182, -1], lf: [136, EP, -1], ...ED_CINT }),
      edS({ x: 190, y: 182 - 89, ln: [196, 182, -1], lf: [172, 172, -1], ...ED_CINT })
    ]
  },
  {
    id: 'sentpulso',
    n: 'Sentadilla con rebote',
    c: 'Baja a sentadilla y, sin subir del todo, haz pequeños rebotes arriba y abajo. Peso en los talones y pecho arriba.',
    g: ['pier', 'glu'],
    pat: ['sent'],
    fase: ['pri'],
    f: 't',
    niv: 2,
    tm: 0.8,
    ms: 900,
    k: [
      edS({ x: 116, y: EP - 52, t: 142, h: 26, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] }),
      edS({ x: 112, y: EP - 46, t: 138, h: 28, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] })
    ]
  },
  {
    id: 'tijeras',
    n: 'Tijeras',
    c: 'Boca arriba con las manos bajo los glúteos. Sube un poco las piernas estiradas y crúzalas arriba y abajo sin tocar el suelo.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 't',
    niv: 2,
    tm: 0.8,
    ms: 1000,
    rc: 2,
    k: [
      edS({ ...ED_BOCARRIBA, h: -6, ln: [104, 104], lf: [120, 120], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, h: -6, ln: [120, 120], lf: [104, 104], an: [92, 90], af: [90, 88] })
    ]
  },
  {
    id: 'bici',
    n: 'Bicicleta',
    c: 'Boca arriba con las manos detrás de la cabeza. Lleva un codo hacia la rodilla contraria mientras estiras la otra pierna, y alterna.',
    g: ['core'],
    pat: ['corel', 'core'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2800,
    rc: 2,
    k: [
      edS({ ...ED_BOCARRIBA, t: 248, h: -18, ln: [200, 96], lf: [104, 104], an: [272, 98], af: [262, 92] }),
      edS({ ...ED_BOCARRIBA, t: 248, h: -18, ln: [104, 104], lf: [200, 96], an: [262, 92], af: [272, 98] })
    ]
  },
  {
    id: 'talonesab',
    n: 'Toques de talón',
    c: 'Boca arriba con las rodillas dobladas y los hombros despegados. Inclínate a un lado para tocar el talón con la mano y luego al otro.',
    g: ['core'],
    pat: ['corel'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2000,
    rc: 2,
    k: [
      edS({ ...ED_BOCARRIBA, t: 250, h: -16, ln: [194, EP, -1], lf: [188, EP, -1], an: [96, 92], af: [118, 112] }),
      edS({ ...ED_BOCARRIBA, t: 250, h: -16, ln: [194, EP, -1], lf: [188, EP, -1], an: [118, 112], af: [96, 92] })
    ]
  },
  {
    id: 'barca',
    n: 'Barca',
    c: 'Sentada, inclínate hacia atrás con la espalda recta y sube las piernas dobladas. Brazos estirados delante. Aguanta en equilibrio.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 't',
    niv: 2,
    tm: 0.7,
    ms: 4000,
    k: [
      edS({ x: 140, y: EG - 12, t: 220, h: -6, ln: [146, 98], lf: [144, 96], an: [116, 108], af: [112, 104] }),
      edS({ x: 140, y: EG - 12, t: 223, h: -6, ln: [148, 100], lf: [146, 98], an: [118, 110], af: [114, 106] })
    ]
  },
  {
    id: 'giros',
    n: 'Giros rusos',
    c: 'Sentada con las rodillas dobladas y el tronco un poco hacia atrás. Gira el tronco llevando las manos juntas a un lado y al otro.',
    g: ['core'],
    pat: ['corel'],
    fase: ['pri'],
    f: 'r',
    niv: 1,
    ms: 2400,
    rc: 2,
    k: [
      edFr({ x: 150, y: EG - 14, t: 186, h: 4, ln: [134, EG - 2, -1], lf: [166, EG - 2, 1], an: [-30, -80], af: [10, -64] }),
      edFr({ x: 150, y: EG - 14, t: 174, h: -4, ln: [134, EG - 2, -1], lf: [166, EG - 2, 1], an: [-10, 64], af: [30, 80] })
    ]
  },
  // ---- Más difíciles (nivel avanzado) ----
  (() => {
    // Pies sobre un cajón: el peso carga más en el pecho y los hombros.
    const [fx, fy] = edPie(194, EM - EL.ua - EL.fa, -5),
      A = edRecto(fx, fy, -5),
      B = edRecto(fx, fy, -15);
    return {
      id: 'flexdecl',
      n: 'Flexión con pies en alto',
      c: 'Pies sobre un cajón o un sofá y manos en el suelo bajo los hombros. Baja el pecho con el cuerpo recto y empuja.',
      g: ['pecho', 'hom', 'bra', 'core'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 3,
      rm: 0.6,
      ms: 3000,
      op: { caja: [Math.round(fx) - 30, Math.round(fx) + 16, Math.round(fy) + 4] },
      k: [
        edS({ ...A, h: -8, ln: [A.lp, A.lp], lf: [A.lp - 1, A.lp - 1], an: [196, EM, 1], af: [191, EM, 1] }),
        edS({ ...B, h: -8, ln: [B.lp, B.lp], lf: [B.lp - 1, B.lp - 1], an: [196, EM, 1], af: [191, EM, 1] })
      ]
    };
  })(),
  (() => {
    const A = edRecto(fxL(), EP, 22),
      B = edRecto(fxL(), EP, 7);
    function fxL() {
      return edPie(190, EM - EL.ua - EL.fa, 22)[0];
    }
    const k = (P, d) => edS({ ...P, h: -8, ln: [P.lp, P.lp], lf: [P.lp - 1, P.lp - 1], an: [194, EM, 1], af: [189, EM, 1] });
    return {
      id: 'flexlenta',
      n: 'Flexión lenta con pausa',
      c: 'Como una flexión, pero baja despacio, aguanta un momento abajo sin apoyar el pecho y sube con fuerza.',
      g: ['pecho', 'bra', 'hom', 'core'],
      pat: ['emp'],
      fase: ['pri'],
      f: 'r',
      niv: 3,
      rm: 0.5,
      ms: 4500,
      k: [k(A), k(B), k(B)]
    };
  })(),
  {
    id: 'sentlenta',
    n: 'Sentadilla con pausa',
    c: 'Baja despacio a la sentadilla, aguanta un momento abajo con la espalda recta y sube empujando con los talones.',
    g: ['pier', 'glu'],
    pat: ['sent'],
    fase: ['pri'],
    f: 'r',
    niv: 2,
    rm: 0.7,
    ms: 4500,
    k: [
      edS({ x: 146, y: EP - 88, t: 182, h: -4, ln: [150, EP, -1], lf: [144, EP, -1], an: [80, 78], af: [76, 74] }),
      edS({ x: 112, y: EP - 46, t: 140, h: 28, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] }),
      edS({ x: 112, y: EP - 46, t: 140, h: 28, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] })
    ]
  },
  {
    id: 'pistolcaja',
    n: 'Sentadilla a una pierna',
    c: 'De espaldas a una silla o cajón, con una pierna estirada delante. Baja con la otra hasta rozar el asiento y sube sin impulsarte.',
    g: ['pier', 'glu', 'core'],
    pat: ['sent'],
    fase: ['pri'],
    f: 'l',
    niv: 3,
    rm: 0.6,
    ms: 3600,
    op: { caja: [66, 116, 166] },
    k: [
      edS({ x: 140, y: EP - 88, t: 178, h: -4, ln: [146, EP, -1], lf: [210, EP - 44, -1], an: [80, 78], af: [76, 74] }),
      edS({ x: 112, y: 160, t: 150, h: 18, ln: [146, EP, -1], lf: [198, EP - 30, -1], an: [95, 92], af: [90, 88] })
    ]
  },
  {
    id: 'vup',
    n: 'Navaja',
    c: 'Boca arriba con brazos y piernas estirados. Sube a la vez el tronco y las piernas hasta tocar o acercar las manos a los pies, y baja despacio.',
    g: ['core'],
    pat: ['core'],
    fase: ['pri'],
    f: 'r',
    niv: 3,
    rm: 0.6,
    ms: 3200,
    k: [
      edS({ ...ED_BOCARRIBA, ln: [100, 100], lf: [99, 99], an: [252, 254], af: [250, 252] }),
      edS({ ...ED_BOCARRIBA, y: EG - 12, t: 220, h: 10, ln: [138, 138], lf: [137, 137], an: [140, 140], af: [138, 138] })
    ]
  },
  (() => {
    // Arriba, como la plancha lateral; abajo, el hombro se queda donde está y baja la cadera.
    const b = edRecto(60, EP, 17),
      hy = b.y + 14,
      sh = [b.x + Math.sin((b.t * Math.PI) / 180) * EL.tor, b.y + Math.cos((b.t * Math.PI) / 180) * EL.tor],
      a = { x: b.x + 1, y: hy, t: edAng(sh[0] - b.x - 1, sh[1] - hy), lp: edAng(60 - b.x - 1, EP - hy) };
    return {
      id: 'planlatcad',
      n: 'Plancha lateral con elevación de cadera',
      c: 'En plancha lateral sobre el antebrazo. Baja la cadera casi hasta el suelo y súbela hasta dejar el cuerpo recto.',
      g: ['core', 'glu'],
      pat: ['corel'],
      fase: ['pri'],
      f: 'l',
      niv: 3,
      rm: 0.7,
      ms: 2800,
      k: [
        edFr({ ...a, h: -10, ln: [a.lp, a.lp], lf: [a.lp, a.lp], an: [-70, -70], af: [0, 70] }),
        edFr({ ...b, h: -10, ln: [b.lp, b.lp], lf: [b.lp, b.lp], an: [-70, -70], af: [0, 70] })
      ]
    };
  })()
];
/* ---- Añadidos el 27/12/2026: casi todos sin material (espalda, gemelos, cardio, Pilates) ----
   Llevan «nv»: no entran como ejercicios base hasta el siguiente bloque de 4 semanas, para no cambiar los de uno empezado. */
const ENT_NV = '2026-12-27';
const EN = (id, n, c, g, pat, fase, f, niv, ms, k, o = {}) => ({ id, n, c, g, pat, fase, f, niv, ms, k, nv: ENT_NV, ...o });
const ED_PIES_F = { ln: [141, EP, -1], lf: [159, EP, 1] },
  ED_CINT_F = { an: [-40, 28], af: [40, -28] },
  ED_OREJA_F = { an: [-112, 142], af: [112, -142] }; // manos junto a la cabeza (de frente)
const ED_ZANC = { ln: [152, EP, -1], lf: [74, EP - 1, -1] };
// Cuerpo recto boca arriba (plancha inversa): pies a la derecha y hombros a la izquierda.
const ED_REV = (fx, a) => {
  const r = (a * Math.PI) / 180,
    u = [-Math.cos(r), -Math.sin(r)];
  return {
    x: fx + u[0] * 90,
    y: EP + u[1] * 90,
    t: edAng(u[0], u[1]) + 360,
    ln: [edAng(-u[0], -u[1]), edAng(-u[0], -u[1])],
    lf: [edAng(-u[0], -u[1]) - 1, edAng(-u[0], -u[1]) - 1]
  };
};
const ED_PLANALTA = (() => {
  const [fx] = edPie(190, EM - EL.ua - EL.fa, 22);
  return edRecto(fx, EP, 22);
})();
ENT_EJ.push(
  /* Piernas */
  EN(
    'zanest',
    'Zancada estática',
    'Un pie delante y otro detrás, sin moverlos. Baja en vertical hasta doblar las dos rodillas y sube.',
    ['pier', 'glu'],
    ['zanc'],
    ['pri'],
    'l',
    1,
    2800,
    [edS({ x: 112, y: EP - 79, ...ED_ZANC, ...ED_CINT }), edS({ x: 110, y: EP - 47, h: 2, ...ED_ZANC, ...ED_CINT })]
  ),
  EN(
    'reverencia',
    'Zancada cruzada atrás',
    'Lleva una pierna atrás cruzándola por detrás de la otra, como en una reverencia. Baja y vuelve al centro.',
    ['glu', 'pier'],
    ['zanc', 'glu'],
    ['pri'],
    'l',
    2,
    3000,
    [
      edFr({ x: 150, y: EP - 88, ln: [141, EP, -1], lf: [159, EP, 1], ...ED_PECHO_F(EP - 128) }),
      edFr({ x: 152, y: EP - 56, ln: [192, EP - 2, -1], lf: [160, EP, 1], ...ED_PECHO_F(EP - 96, 152) })
    ]
  ),
  EN(
    'zancsalto',
    'Zancada con salto',
    'Desde la zancada, salta y cambia de pierna en el aire. Cae suave y baja directamente a la siguiente.',
    ['pier', 'glu'],
    ['zanc', 'card'],
    ['pri'],
    'r',
    3,
    2600,
    [
      edS({ x: 112, y: EP - 47, ln: [154, EP, -1], lf: [76, EP - 1, -1], an: [-28, 40], af: [32, 105] }),
      edS({ x: 112, y: EP - 96, ln: [122, EP - 14, -1], lf: [104, EP - 14, -1], an: [0, 70], af: [0, 70] }),
      edS({ x: 112, y: EP - 47, ln: [76, EP - 1, -1], lf: [154, EP, -1], an: [32, 105], af: [-28, 40] }),
      edS({ x: 112, y: EP - 96, ln: [104, EP - 14, -1], lf: [122, EP - 14, -1], an: [0, 70], af: [0, 70] })
    ],
    { imp: 1, alt: 'zancada', rc: 2, rm: 0.8 }
  ),
  EN(
    'senttalon',
    'Sentadilla con talones',
    'Haz una sentadilla y, al subir, ponte de puntillas un momento. Baja los talones y repite.',
    ['pier', 'glu'],
    ['sent', 'gemelo'],
    ['pri'],
    'r',
    1,
    3600,
    [
      edS({ x: 146, y: EP - 88, t: 181, h: -2, ln: [150, EP, -1], lf: [144, EP, -1], an: [8, 4], af: [4, 0] }),
      edS({ x: 116, y: EP - 52, t: 142, h: 26, ln: [150, EP, -1], lf: [144, EP, -1], an: [95, 92], af: [90, 88] }),
      edS({ x: 149, y: EP - 98, t: 180, h: 0, pd: 48, ln: [150, EP - 9, -1], lf: [144, EP - 9, -1], an: [40, 40], af: [36, 36] })
    ]
  ),
  EN(
    'sentpasos',
    'Pasos laterales en sentadilla',
    'En media sentadilla, da pasos hacia un lado y hacia el otro sin levantarte.',
    ['pier', 'glu'],
    ['glu', 'card'],
    ['pri'],
    't',
    1,
    3200,
    [
      edFr({ x: 138, y: EP - 62, ln: [118, EP, -1], lf: [158, EP, 1], ...ED_PECHO_F(EP - 102, 138) }),
      edFr({ x: 150, y: EP - 60, ln: [118, EP, -1], lf: [184, EP, 1], ...ED_PECHO_F(EP - 100, 150) }),
      edFr({ x: 164, y: EP - 62, ln: [144, EP, -1], lf: [184, EP, 1], ...ED_PECHO_F(EP - 102, 164) }),
      edFr({ x: 150, y: EP - 60, ln: [118, EP, -1], lf: [184, EP, 1], ...ED_PECHO_F(EP - 100, 150) })
    ],
    { rc: 2 }
  ),
  EN(
    'talon1',
    'Elevación de talón a una pierna',
    'De pie sobre una pierna, sube hasta la punta del pie y baja despacio. Apóyate en una pared si lo necesitas.',
    ['pier'],
    ['gemelo'],
    ['pri'],
    'l',
    2,
    2200,
    [
      edS({ x: 150, y: EP - 90, ln: [0, 0], lf: [8, -72], ...ED_CINT }),
      edS({ x: 150, y: EP - 99, pd: 48, ln: [0, 0], lf: [8, -72], ...ED_CINT })
    ]
  ),
  EN(
    'puntas',
    'Elevación de puntas',
    'Con la espalda en la pared y los pies un poco delante, sube las puntas de los pies y baja despacio.',
    ['pier'],
    ['gemelo'],
    ['pri'],
    'r',
    1,
    2000,
    [
      edS({ x: 118, y: EP - 87, ln: [138, EP, -1], lf: [134, EP, -1], an: [4, 10], af: [0, 6] }),
      edS({ x: 118, y: EP - 87, pd: -28, ln: [138, EP, -1], lf: [134, EP, -1], an: [4, 10], af: [0, 6] })
    ],
    { op: { pared: { x: 102, d: 'i' } }, rm: 1.3 }
  ),
  EN(
    'intpierna',
    'Elevación interior de pierna',
    'Tumbada de lado, con el pie de arriba apoyado delante. Sube la pierna de abajo estirada y bájala despacio.',
    ['pier'],
    ['gemelo'],
    ['pri'],
    'l',
    1,
    2400,
    [
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [91, 90], lf: [128, 14], an: [-92, -96], af: [128, EM, 1] }),
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [108, 108], lf: [128, 14], an: [-92, -96], af: [128, EM, 1] })
    ]
  ),
  EN(
    'equilibrio',
    'Equilibrio a una pierna',
    'De pie, sube una rodilla y aguanta sin moverte mirando a un punto fijo. Cerca de una pared por si acaso.',
    ['pier', 'core'],
    ['gemelo', 'mov'],
    ['pri', 'cal'],
    'lt',
    1,
    4000,
    [
      edFr({ x: 150, y: EP - 90, ln: [-3, 0], lf: [58, -20], an: [-78, -84], af: [78, 84] }),
      edFr({ x: 151, y: EP - 90, t: 178, ln: [-3, 0], lf: [60, -18], an: [-84, -90], af: [72, 78] })
    ]
  ),
  /* Glúteos y cadera */
  EN(
    'almeja',
    'Almeja',
    'Tumbada de lado con las rodillas dobladas y los pies juntos. Abre la rodilla de arriba sin separar los pies y ciérrala.',
    ['glu'],
    ['glu'],
    ['pri'],
    'l',
    1,
    2400,
    [
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [96, 74], lf: [102, 72], an: [-92, -96], af: [128, EM, 1] }),
      edFr({ x: 170, y: EG - 16, t: 270, h: 6, ln: [96, 74], lf: [134, 42], an: [-92, -96], af: [128, EM, 1] })
    ]
  ),
  EN(
    'patadarec',
    'Elevación de pierna a cuatro patas',
    'A cuatro patas, estira una pierna atrás y súbela hasta la altura de la cadera. Baja casi hasta el suelo.',
    ['glu', 'esp'],
    ['glu'],
    ['pri'],
    'l',
    1,
    2400,
    [
      { ...ED_CUATRO, ln: [-58, -64] },
      { ...ED_CUATRO, ln: [-94, -96] }
    ]
  ),
  EN(
    'latpie',
    'Elevación lateral de pie',
    'De pie, sube una pierna estirada hacia el lado sin inclinar el cuerpo y bájala despacio.',
    ['glu'],
    ['glu'],
    ['pri'],
    'l',
    1,
    2400,
    [
      edFr({ x: 150, y: EP - 90, ln: [-2, 0], lf: [5, 3], ...ED_CINT_F }),
      edFr({ x: 149, y: EP - 90, t: 182, ln: [-2, 0], lf: [44, 44], ...ED_CINT_F })
    ]
  ),
  EN(
    'rana',
    'Puente con pies juntos',
    'Boca arriba, junta las plantas de los pies y abre las rodillas. Sube la cadera apretando los glúteos, corto y seguido.',
    ['glu'],
    ['glu', 'cad'],
    ['pri'],
    'r',
    1,
    2200,
    [
      edS({ ...ED_BOCARRIBA, ln: [184, EP, -1], lf: [180, EP, -1], an: [92, 90], af: [90, 88] }),
      edS({ ...ED_BOCARRIBA, y: EG - 38, t: 296, h: -20, ln: [184, EP, -1], lf: [180, EP, -1], an: [70, 92], af: [68, 90] })
    ],
    { rm: 1.4 }
  ),
  EN(
    'puenteiso',
    'Puente mantenido',
    'Sube la cadera como en el puente y aguanta arriba apretando los glúteos. Respira con normalidad.',
    ['glu', 'core'],
    ['cad', 'glu'],
    ['pri'],
    't',
    1,
    4000,
    [
      edS({ ...ED_BOCARRIBA, y: EG - 43, t: 300, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] }),
      edS({ ...ED_BOCARRIBA, y: EG - 45, t: 301, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [66, 92], af: [64, 90] })
    ]
  ),
  EN(
    'mesainv',
    'Mesa inversa',
    'Sentada, con las manos detrás y los pies apoyados. Sube la cadera hasta quedar como una mesa y baja despacio.',
    ['glu', 'hom', 'esp'],
    ['cad', 'tir'],
    ['pri'],
    'r',
    1,
    3200,
    [
      edS({ x: 128, y: EG - 14, t: 214, h: -6, ln: [176, EP, -1], lf: [171, EP, -1], an: [4, -2], af: [2, -4] }),
      edS({ x: 146, y: EG - 53, t: 265, h: 0, ln: [176, EP, -1], lf: [171, EP, -1], an: [4, -2], af: [2, -4] })
    ]
  ),
  /* Pecho, hombros y brazos */
  EN(
    'flexneg',
    'Bajada lenta de flexión',
    'De rodillas, baja contando tres hasta casi tocar el suelo y sube como puedas. Es la mejor forma de llegar a la flexión.',
    ['pecho', 'bra', 'hom'],
    ['emp'],
    ['pri'],
    'r',
    1,
    4800,
    [0],
    { rm: 0.6 }
  ),
  EN(
    'flextoque',
    'Flexión con toque de hombro',
    'Haz una flexión y, arriba, toca un hombro con la mano contraria. Cambia de mano en cada repetición, con la cadera quieta.',
    ['pecho', 'bra', 'core', 'hom'],
    ['emp'],
    ['pri'],
    'r',
    3,
    4200,
    [0],
    { rm: 0.6 }
  ),
  EN(
    'tripared',
    'Extensión de tríceps en la pared',
    'Manos en la pared a la altura de la frente y cuerpo inclinado. Dobla los codos acercando la cabeza y empuja hasta estirarlos.',
    ['bra', 'pecho'],
    ['bra'],
    ['pri'],
    'r',
    1,
    2800,
    [0],
    { op: { pared: { x: 238, d: 'd' } } }
  ),
  EN(
    'circpeq',
    'Círculos pequeños de brazos',
    'Brazos en cruz a la altura de los hombros. Haz círculos pequeños y rápidos sin bajarlos; a la mitad, cambia de sentido.',
    ['hom'],
    ['hom'],
    ['pri', 'cal'],
    't',
    1,
    900,
    [edFr({ ...ED_DE_PIE, ...ED_PIES_F, an: [-84, -84], af: [84, 84] }), edFr({ ...ED_DE_PIE, ...ED_PIES_F, an: [-97, -97], af: [97, 97] })]
  ),
  /* Espalda */
  EN(
    'angelpared',
    'Ángeles en la pared',
    'Espalda, cabeza y brazos contra la pared, codos doblados. Sube los brazos deslizándolos por la pared y bájalos juntando los omóplatos.',
    ['esp', 'hom', 'mov'],
    ['tir', 'mov'],
    ['pri', 'cal'],
    'r',
    1,
    3600,
    [
      edFr({ ...ED_DE_PIE, ...ED_PIES_F, an: [-62, -176], af: [62, 176] }),
      edFr({ ...ED_DE_PIE, ...ED_PIES_F, an: [-150, -172], af: [150, 172] })
    ]
  ),
  EN(
    'cobraesp',
    'Cobra con brazos atrás',
    'Boca abajo, brazos junto al cuerpo. Levanta el pecho y las manos juntando los omóplatos, y aguanta mirando al suelo.',
    ['esp'],
    ['tir'],
    ['pri'],
    't',
    1,
    3600,
    [
      edS({ ...ED_BOCABAJO, t: 101, h: -6, ln: [-90, -90], lf: [-89, -90], an: [-84, -86], af: [-82, -84] }),
      edS({ ...ED_BOCABAJO, t: 105, h: -8, ln: [-90, -90], lf: [-89, -90], an: [-88, -90], af: [-86, -88] })
    ]
  ),
  EN(
    'elevy',
    'Elevación en Y boca abajo',
    'Boca abajo, brazos estirados hacia delante formando una Y y pulgares arriba. Sube los brazos sin levantar la cabeza y baja.',
    ['esp', 'hom'],
    ['tir'],
    ['pri'],
    'r',
    1,
    2600,
    [
      edS({ ...ED_BOCABAJO, t: 93, h: -4, ln: [-90, -90], lf: [-89, -90], an: [91, 90], af: [92, 90] }),
      edS({ ...ED_BOCABAJO, t: 96, h: -6, ln: [-90, -90], lf: [-89, -90], an: [113, 113], af: [115, 115] })
    ]
  ),
  EN(
    'planinv',
    'Plancha inversa',
    'Boca arriba, apoyada en las manos y los talones. Sube la cadera hasta que el cuerpo quede recto y aguanta.',
    ['esp', 'glu', 'hom', 'core'],
    ['tir', 'core'],
    ['pri'],
    't',
    2,
    4000,
    [edS({ ...ED_REV(232, 23), h: 0, an: [0, -4], af: [-2, -6] }), edS({ ...ED_REV(232, 22), h: 0, an: [0, -4], af: [-2, -6] })],
    { tm: 0.8 }
  ),
  /* Abdomen */
  EN(
    'hueca',
    'Posición hueca',
    'Boca arriba, zona lumbar pegada al suelo. Levanta un poco los hombros, los brazos y las piernas, y aguanta.',
    ['core'],
    ['core'],
    ['pri'],
    't',
    3,
    3600,
    [
      edS({ ...ED_BOCARRIBA, t: 254, h: -4, ln: [106, 106], lf: [105, 105], an: [232, 234], af: [230, 232] }),
      edS({ ...ED_BOCARRIBA, t: 252, h: -4, ln: [108, 108], lf: [107, 107], an: [230, 232], af: [228, 230] })
    ],
    { tm: 0.7 }
  ),
  EN(
    'cien',
    'El cien (Pilates)',
    'Boca arriba, hombros y piernas levantados. Mueve los brazos arriba y abajo, corto y rápido, mientras respiras.',
    ['core'],
    ['core'],
    ['pri'],
    't',
    2,
    700,
    [
      edS({ ...ED_BOCARRIBA, t: 244, h: -14, ln: [122, 122], lf: [121, 121], an: [84, 84], af: [82, 82] }),
      edS({ ...ED_BOCARRIBA, t: 244, h: -14, ln: [122, 122], lf: [121, 121], an: [100, 100], af: [98, 98] })
    ]
  ),
  EN(
    'estunapierna',
    'Piernas alternas (Pilates)',
    'Boca arriba con los hombros levantados. Lleva una rodilla al pecho mientras estiras la otra pierna, y cambia.',
    ['core'],
    ['core'],
    ['pri'],
    'r',
    2,
    3000,
    [
      edS({ ...ED_BOCARRIBA, t: 242, h: -14, ln: [158, 94], lf: [110, 110], an: [118, 112], af: [116, 110] }),
      edS({ ...ED_BOCARRIBA, t: 242, h: -14, ln: [110, 110], lf: [158, 94], an: [118, 112], af: [116, 110] })
    ],
    { rc: 2, rm: 1.3 }
  ),
  EN(
    'oso',
    'Plancha del oso',
    'A cuatro patas, levanta las rodillas unos centímetros del suelo y aguanta con la espalda plana.',
    ['core', 'hom', 'pier'],
    ['core'],
    ['pri'],
    't',
    2,
    3600,
    [
      { ...ED_CUATRO, y: ED_CUATRO.y - 6, t: ED_CUATRO.t - 6, pd: 62, ln: [12, -80], lf: [14, -80] },
      { ...ED_CUATRO, y: ED_CUATRO.y - 7, t: ED_CUATRO.t - 7, pd: 62, ln: [12, -79], lf: [14, -79] }
    ],
    { tm: 0.8 }
  ),
  EN(
    'planpierna',
    'Plancha con elevación de pierna',
    'En plancha con los brazos estirados, sube una pierna sin mover la cadera, bájala y cambia.',
    ['core', 'glu', 'hom'],
    ['core', 'glu'],
    ['pri'],
    'r',
    2,
    3600,
    [
      edS({ ...ED_PLANALTA, h: -6, an: [2, 0], af: [0, 0], ln: [ED_PLANALTA.lp, ED_PLANALTA.lp], lf: [ED_PLANALTA.lp, ED_PLANALTA.lp] }),
      edS({ ...ED_PLANALTA, h: -6, an: [2, 0], af: [0, 0], ln: [-92, -93], lf: [ED_PLANALTA.lp, ED_PLANALTA.lp] }),
      edS({ ...ED_PLANALTA, h: -6, an: [2, 0], af: [0, 0], ln: [ED_PLANALTA.lp, ED_PLANALTA.lp], lf: [ED_PLANALTA.lp, ED_PLANALTA.lp] }),
      edS({ ...ED_PLANALTA, h: -6, an: [2, 0], af: [0, 0], ln: [ED_PLANALTA.lp, ED_PLANALTA.lp], lf: [-92, -93] })
    ],
    { rc: 2 }
  ),
  EN(
    'oblipie',
    'Rodilla al codo de pie',
    'De pie, manos junto a la cabeza. Sube una rodilla por el lado hacia el codo del mismo lado y cambia.',
    ['core', 'pier'],
    ['corel', 'card'],
    ['pri', 'cal'],
    't',
    1,
    2600,
    [
      edFr({ ...ED_DE_PIE, ln: [-3, -2], lf: [3, 2], ...ED_OREJA_F }),
      edFr({ ...ED_DE_PIE, x: 147, t: 166, h: -4, ln: [-1, -1], lf: [112, 14], an: [-125, 150], af: [96, -170] }),
      edFr({ ...ED_DE_PIE, ln: [-3, -2], lf: [3, 2], ...ED_OREJA_F }),
      edFr({ ...ED_DE_PIE, x: 153, t: 194, h: 4, ln: [-112, -14], lf: [1, 1], an: [-96, 170], af: [125, -150] })
    ],
    { rc: 2 }
  ),
  /* Cardio */
  EN(
    'boxeo',
    'Boxeo al aire',
    'Rodillas un poco dobladas y puños delante de la cara. Lanza puñetazos al frente por turnos, girando un poco el cuerpo.',
    ['hom', 'bra', 'core'],
    ['card', 'hom'],
    ['pri', 'cal'],
    't',
    1,
    1100,
    [
      edS({ x: 140, y: EP - 84, t: 174, h: 4, ln: [160, EP, -1], lf: [122, EP, -1], an: [88, 92], af: [26, 146] }),
      edS({ x: 140, y: EP - 84, t: 176, h: 2, ln: [160, EP, -1], lf: [122, EP, -1], an: [26, 146], af: [88, 92] })
    ],
    { rc: 2 }
  ),
  EN(
    'rodaltas',
    'Rodillas arriba',
    'Corre en el sitio subiendo las rodillas a la altura de la cadera. Aterriza con la punta del pie.',
    ['pier', 'core'],
    ['card'],
    ['pri', 'cal'],
    't',
    2,
    760,
    [
      edS({ x: 150, y: EP - 94, pd: 20, ln: [88, 2], lf: [0, -3], an: [-32, 45], af: [36, 118] }),
      edS({ x: 150, y: EP - 94, pd: 20, ln: [0, -3], lf: [88, 2], an: [36, 118], af: [-32, 45] })
    ],
    { imp: 1, alt: 'marcha', rc: 2 }
  ),
  EN(
    'talonglu',
    'Talones al glúteo',
    'De pie, lleva un talón hacia el glúteo y cambia, a ritmo ligero. Mueve los brazos a la vez.',
    ['pier', 'mov'],
    ['cal', 'card'],
    ['cal', 'pri'],
    't',
    1,
    1100,
    [
      edS({ x: 150, y: EP - 90, t: 178, ln: [4, -118], lf: [0, 0], an: [-28, 50], af: [30, 108] }),
      edS({ x: 150, y: EP - 90, t: 178, ln: [0, 0], lf: [4, -118], an: [30, 108], af: [-28, 50] })
    ],
    { rc: 2 }
  ),
  EN(
    'pasotoque',
    'Paso lateral con toque',
    'Da un paso al lado, junta el otro pie y vuelve hacia el otro lado, abriendo y cerrando los brazos.',
    ['pier', 'hom'],
    ['cal', 'card'],
    ['cal', 'pri'],
    't',
    1,
    2600,
    [
      edFr({ x: 134, y: EP - 86, ln: [126, EP, -1], lf: [144, EP, 1], an: [-20, 60], af: [20, -60] }),
      edFr({ x: 150, y: EP - 82, ln: [126, EP, -1], lf: [174, EP, 1], an: [-84, -90], af: [84, 90] }),
      edFr({ x: 166, y: EP - 86, ln: [156, EP, -1], lf: [174, EP, 1], an: [-20, 60], af: [20, -60] }),
      edFr({ x: 150, y: EP - 82, ln: [126, EP, -1], lf: [174, EP, 1], an: [-84, -90], af: [84, 90] })
    ],
    { rc: 2 }
  ),
  EN(
    'patinador',
    'Patinador',
    'Salta de lado a lado como si patinaras, cayendo sobre una pierna con la rodilla doblada.',
    ['pier', 'glu', 'core'],
    ['card'],
    ['pri'],
    't',
    2,
    1900,
    [
      edFr({ x: 120, y: EP - 68, t: 168, h: -6, ln: [110, EP, -1], lf: [160, EP - 20, 1], an: [-50, -30], af: [-30, -60] }),
      edFr({ x: 180, y: EP - 68, t: 192, h: 6, ln: [140, EP - 20, -1], lf: [190, EP, 1], an: [30, 60], af: [50, 30] })
    ],
    { imp: 1, alt: 'pasotoque', rc: 2 }
  ),
  EN(
    'burpees',
    'Burpee sin salto',
    'Agáchate y apoya las manos, lleva los pies atrás de uno en uno hasta la plancha, vuelve y levántate estirando los brazos.',
    ['pier', 'core', 'hom', 'pecho'],
    ['card'],
    ['pri'],
    'r',
    2,
    5600,
    [0],
    { rm: 0.6 }
  ),
  EN(
    'burpee',
    'Burpee',
    'Agáchate, salta con los pies hacia atrás hasta la plancha, vuelve de un salto y salta hacia arriba con los brazos estirados.',
    ['pier', 'core', 'hom', 'pecho'],
    ['card'],
    ['pri'],
    'r',
    3,
    3600,
    [0],
    { imp: 1, alt: 'burpees', rm: 0.6 }
  ),
  EN(
    'andamanos',
    'Caminata de manos',
    'De pie, baja las manos al suelo y camina con ellas hasta la plancha. Vuelve igual y súbete despacio.',
    ['core', 'hom', 'pier'],
    ['cal', 'hom', 'card'],
    ['cal', 'pri'],
    'r',
    2,
    7000,
    [0],
    { rm: 0.5 }
  ),
  /* Con mancuernas: para hacer más difíciles algunos de los del propio peso */
  EN(
    'sentcopa',
    'Sentadilla con mancuerna',
    'Sujeta una mancuerna en vertical pegada al pecho con las dos manos. Baja como si te sentaras y sube empujando con los talones.',
    ['pier', 'glu'],
    ['sent'],
    ['pri'],
    'r',
    1,
    3000,
    [
      edS({ x: 146, y: EP - 88, t: 180, h: 0, ln: [150, EP, -1], lf: [144, EP, -1], an: [14, 142], af: [12, 140] }),
      edS({ x: 118, y: EP - 50, t: 150, h: 18, ln: [150, EP, -1], lf: [144, EP, -1], an: [24, 138], af: [22, 136] })
    ],
    { mat: 'manc', op: { manc: 1 } }
  ),
  EN(
    'zancmanc',
    'Zancada con mancuernas',
    'Con una mancuerna en cada mano y los brazos estirados, da un paso largo, dobla las dos rodillas y vuelve.',
    ['pier', 'glu'],
    ['zanc'],
    ['pri'],
    'l',
    1,
    3000,
    [
      edS({ x: 148, y: EP - 88, ln: [150, EP, -1], lf: [144, EP, -1], an: [3, 2], af: [-2, -3] }),
      edS({ x: 108, y: EP - 46, h: 2, ln: [152, EP, -1], lf: [74, EP - 1, -1], an: [3, 2], af: [-2, -3] })
    ],
    { mat: 'manc', op: { manc: 1 } }
  ),
  EN(
    'puentemanc',
    'Puente con mancuerna',
    'Boca arriba con una mancuerna apoyada en la cadera, sujeta con las manos. Sube la cadera apretando los glúteos y baja despacio.',
    ['glu', 'pier'],
    ['cad', 'glu'],
    ['pri'],
    'r',
    1,
    2600,
    [
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [104, 100], af: [102, 98] }),
      edS({ ...ED_BOCARRIBA, y: EG - 43, t: 300, h: -22, ln: [192, EP, -1], lf: [186, EP, -1], an: [132, 128], af: [130, 126] })
    ],
    { mat: 'manc', op: { manc: 1 } }
  ),
  EN(
    'pressuelo',
    'Press de pecho en el suelo',
    'Boca arriba, con una mancuerna en cada mano y los codos en el suelo. Sube las mancuernas hasta estirar los brazos y baja despacio.',
    ['pecho', 'bra'],
    ['emp'],
    ['pri'],
    'r',
    1,
    2800,
    [
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [92, 180], af: [90, 178] }),
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [176, 180], af: [174, 178] })
    ],
    { mat: 'manc', op: { manc: 1 } }
  ),
  EN(
    'sentpress',
    'Sentadilla y press',
    'Mancuernas a la altura de los hombros. Haz una sentadilla y, al subir, empújalas por encima de la cabeza. Baja y repite.',
    ['pier', 'hom', 'glu'],
    ['sent', 'hom'],
    ['pri'],
    'r',
    2,
    3600,
    [
      edS({ x: 146, y: EP - 88, t: 180, h: 0, ln: [150, EP, -1], lf: [144, EP, -1], an: [172, 180], af: [170, 178] }),
      edS({ x: 118, y: EP - 50, t: 150, h: 18, ln: [150, EP, -1], lf: [144, EP, -1], an: [30, 176], af: [28, 174] })
    ],
    { mat: 'manc', op: { manc: 1 }, rm: 0.8 }
  ),

  EN(
    'martillo',
    'Curl martillo',
    'De pie, mancuernas con las palmas mirándose. Dobla los codos sin moverlos del cuerpo hasta subir las manos y baja despacio.',
    ['bra'],
    ['bra', 'bic'],
    ['pri'],
    'r',
    1,
    2600,
    [0],
    { mat: 'manc', op: { manc: 1 } }
  ),
  EN(
    'pullover',
    'Pullover con mancuerna',
    'Boca arriba, sujeta una mancuerna con las dos manos encima del pecho. Llévala hacia atrás por encima de la cabeza con los brazos casi estirados y vuelve.',
    ['esp', 'pecho'],
    ['tir', 'rem'],
    ['pri'],
    'r',
    1,
    3200,
    [
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [178, 180], af: [176, 178] }),
      edS({ ...ED_BOCARRIBA, ln: [192, EP, -1], lf: [186, EP, -1], an: [246, 250], af: [244, 248] })
    ],
    { mat: 'manc', op: { manc: 1 } }
  )
);
/* Los que se dibujan a partir de otros */
{
  const E = id => ENT_EJ.find(e => e.id === id),
    fr = E('flexrod').k,
    fl = E('flexion').k,
    PA = ED_PLANALTA,
    dePie = edS({ x: 146, y: EP - 88, t: 180, h: 0, ln: [150, EP, -1], lf: [144, EP, -1], an: [170, 174], af: [166, 170] });
  E('martillo').k = E('curl').k;
  E('flexneg').k = [fr[0], fr[1]];
  E('flextoque').k = [fl[0], fl[1], fl[0], { ...fl[0], an: [fl[0].x + 62, 158, 1] }];
  const pose = a => {
    const r = (a * Math.PI) / 180,
      u = [Math.sin(r), -Math.cos(r)];
    return edS({
      x: 160 + u[0] * 90,
      y: EP + u[1] * 90,
      t: edAng(u[0], u[1]),
      h: -4,
      ln: [-a, -a],
      lf: [-a - 1, -a - 1],
      an: [234, 62, 1],
      af: [232, 66, 1]
    });
  };
  E('tripared').k = [pose(8), pose(19)];
  // Agachada con las manos en el suelo y plancha (burpees); mismos huecos para poder pasar de una a otra.
  const agach = edS({ x: 122, y: EP - 34, t: 116, h: 10, ln: [146, EP, -1], lf: [141, EP, -1], an: [10, 2], af: [8, 0] }),
    plan = edS({ x: PA.x, y: PA.y, t: PA.t, h: -4, ln: [PA.x - 83, EP, -1], lf: [PA.x - 85, EP, -1], an: [2, 0], af: [0, 0] });
  E('burpees').k = [dePie, agach, plan, agach];
  E('burpee').k = [{ ...dePie, y: EP - 101, ln: [150, EP - 14, -1], lf: [144, EP - 14, -1], pd: 30 }, agach, plan, agach];
  E('andamanos').k = [
    edS({ x: 100, y: EP - 88, t: 180, h: 0, ln: [104, EP, -1], lf: [99, EP, -1], an: [6, 4], af: [2, 0] }),
    edS({ x: 96, y: EP - 82, t: 62, h: -10, ln: [104, EP, -1], lf: [99, EP, -1], an: [8, 4], af: [4, 0] }),
    edS({ x: PA.x, y: PA.y, t: PA.t, h: -4, ln: [PA.x - 83, EP, -1], lf: [PA.x - 85, EP, -1], an: [2, 0], af: [0, 0] }),
    edS({ x: 96, y: EP - 82, t: 62, h: -10, ln: [104, EP, -1], lf: [99, EP, -1], an: [8, 4], af: [4, 0] })
  ];
}
ENT_EJ.find(e => e.id === 'escaladorl').k = ENT_EJ.find(e => e.id === 'escalador').k;
const ENT_POR_ID = Object.fromEntries(ENT_EJ.map(e => [e.id, e]));
const entEj = id => ENT_POR_ID[id] || null;

/* ---------- Zonas, rutinas y objetivos ---------- */
const ENT_G = {
  pier: ['Piernas', '#f59e0b'],
  glu: ['Glúteos', '#f472b6'],
  core: ['Abdomen', '#34d399'],
  esp: ['Espalda', '#60a5fa'],
  pecho: ['Pecho', '#a78bfa'],
  hom: ['Hombros', '#fb923c'],
  bra: ['Brazos', '#38bdf8'],
  mov: ['Movilidad', '#a3e635']
};
/* Rutinas de un día: huecos por tipo de movimiento (sent sentadilla, zanc zancada, cad cadera/puente, glu glúteo,
   gemelo, emp empujar, tir espalda, rem remo con peso, hom hombros, bra brazos, bic bíceps, hop hombro con peso, core abdomen, corel abdomen lateral, card cardio suave, mov movilidad). */
const ENT_R = {
  FA: {
    n: 'Full body A',
    s: 'Más piernas y espalda',
    ic: 'dumbbell',
    sl: ['sent', 'emp', 'rem', 'cad', 'core', 'bic', 'hom', 'corel', 'tir', 'zanc', 'bra', 'card']
  },
  FB: {
    n: 'Full body B',
    s: 'Más espalda y hombros',
    ic: 'dumbbell',
    sl: ['zanc', 'rem', 'hop', 'cad', 'corel', 'emp', 'tir', 'core', 'sent', 'bra', 'glu', 'card']
  },
  FC: {
    n: 'Full body C',
    s: 'Más brazos y abdomen',
    ic: 'dumbbell',
    sl: ['sent', 'bic', 'emp', 'tir', 'core', 'zanc', 'hom', 'corel', 'cad', 'bra', 'tir', 'card']
  },
  FD: {
    n: 'Full body D',
    s: 'Más hombros y piernas',
    ic: 'dumbbell',
    sl: ['zanc', 'hop', 'rem', 'emp', 'core', 'bra', 'cad', 'corel', 'sent', 'tir', 'bra', 'card']
  },
  PG: {
    n: 'Piernas y glúteos',
    s: 'Piernas y glúteos',
    ic: 'footprints',
    sl: ['sent', 'cad', 'zanc', 'glu', 'sent', 'cad', 'zanc', 'glu', 'sent', 'cad', 'glu', 'card']
  },
  AB: {
    n: 'Abdomen y core',
    s: 'Abdomen y espalda',
    ic: 'target',
    sl: ['core', 'corel', 'core', 'tir', 'core', 'corel', 'core', 'tir', 'core', 'card', 'corel', 'core']
  },
  AR: {
    n: 'Parte de arriba',
    s: 'Brazos, hombros, pecho y espalda',
    ic: 'dumbbell',
    sl: ['emp', 'rem', 'hop', 'bic', 'tir', 'emp', 'core', 'bra', 'tir', 'hom', 'emp', 'bra']
  },
  MO: {
    n: 'Movilidad suave',
    s: 'Movilidad y estiramientos',
    ic: 'sparkles',
    sl: ['mov', 'mov', 'tir', 'mov', 'core', 'mov', 'mov', 'mov', 'mov', 'mov'],
    suave: 1
  }
};
/* Objetivo de la semana: qué rutina toca cada día según cuántos días se entrena. */
const ENT_FOCO = {
  full: {
    n: 'Full body',
    d: 'Todo el cuerpo cada día, con cuatro rutinas que se van turnando.',
    q: { 2: ['FA', 'FB'], 3: ['FA', 'FB', 'FC'], 4: ['FA', 'FB', 'FC', 'FD'], 5: ['FA', 'FB', 'FC', 'FD', 'AB'] }
  },
  pier: {
    n: 'Piernas y glúteos',
    d: 'Más días de piernas y glúteos, y alguno de full body para no descuidar el resto.',
    q: { 2: ['PG', 'FB'], 3: ['PG', 'FC', 'PG'], 4: ['PG', 'AR', 'PG', 'AB'], 5: ['PG', 'AR', 'PG', 'AB', 'FB'] }
  },
  core: {
    n: 'Abdomen',
    d: 'Más días de abdomen y espalda, con piernas y brazos entre medias.',
    q: { 2: ['AB', 'FA'], 3: ['AB', 'FA', 'AB'], 4: ['AB', 'PG', 'AB', 'AR'], 5: ['AB', 'PG', 'AB', 'AR', 'FC'] }
  },
  arr: {
    n: 'Parte de arriba',
    d: 'Más días de brazos, hombros, pecho y espalda, con piernas entre medias.',
    q: { 2: ['AR', 'FA'], 3: ['AR', 'PG', 'AR'], 4: ['AR', 'PG', 'AR', 'AB'], 5: ['AR', 'PG', 'AR', 'AB', 'FD'] }
  },
  mov: {
    n: 'Movilidad suave',
    d: 'Semana tranquila de movilidad, para recuperar.',
    q: { 2: ['MO', 'MO'], 3: ['MO', 'AB', 'MO'], 4: ['MO', 'AB', 'MO', 'MO'], 5: ['MO', 'AB', 'MO', 'MO', 'MO'] }
  }
};
// Días propuestos (0 = lunes … 6 = domingo): sin días seguidos cuando se puede.
const ENT_DSUG = { 1: [2], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5], 7: [0, 1, 2, 3, 4, 5, 6] };
const ENT_NIV = ['Principiante', 'Intermedio', 'Avanzado'];
/* Serie según el nivel: trabajo en segundos (t), repeticiones (r), por lado (l) y tiempo por lado (lt); descanso (d) y entre rondas (dr). */
const ENT_SERIE = [
  { t: 30, r: 10, l: 8, lt: 25, d: 25, dr: 45 },
  { t: 40, r: 12, l: 10, lt: 30, d: 20, dr: 40 },
  { t: 45, r: 15, l: 12, lt: 35, d: 15, dr: 30 }
];
const ENT_CAMBIO = 5; // segundos para cambiar de lado

/* Consejos de técnica por tipo de movimiento (se enseñan en la ficha de cada ejercicio). */
const ENT_TIPS = {
  sent: [
    'Rodillas en la dirección de las puntas de los pies, sin que se vayan hacia dentro.',
    'Peso en todo el pie: los talones no se levantan.',
    'Espalda recta y pecho abierto al bajar.'
  ],
  zanc: [
    'La rodilla de delante no se va hacia dentro.',
    'Tronco recto: baja en vertical, sin echarte hacia delante.',
    'Empuja con el talón de la pierna de delante para volver.'
  ],
  cad: [
    'Aprieta los glúteos arriba y aguanta un momento.',
    'Sin arquear la zona lumbar: el movimiento sale de la cadera.',
    'Baja despacio, con control.'
  ],
  glu: [
    'Movimiento lento y controlado, sin balancear el cuerpo.',
    'Abdomen firme para que la espalda no se mueva.',
    'Nota el trabajo en el glúteo, no en la zona lumbar.'
  ],
  gemelo: ['Sube hasta la punta de los pies y baja despacio.', 'Si hace falta, apóyate en una pared o una silla.'],
  emp: [
    'Cuerpo en línea recta, de la cabeza a los pies (o a las rodillas).',
    'Codos hacia atrás, unos 45 grados del cuerpo, no abiertos en cruz.',
    'Baja despacio y empuja con fuerza.'
  ],
  tir: [
    'Junta los omóplatos atrás, sin subir los hombros a las orejas.',
    'Cuello largo: la mirada al suelo, sin levantar la cabeza.',
    'Movimiento lento, sin tirones.'
  ],
  hom: ['Hombros lejos de las orejas.', 'Abdomen firme para no arquear la espalda.', 'Sube y baja con control, sin impulso.'],
  bra: ['Codos quietos, cerca del cuerpo.', 'Sin balancear el cuerpo para ayudarte.', 'Baja despacio: la bajada también cuenta.'],
  core: [
    'Ombligo hacia dentro y espalda sin arquear.',
    'Respira con normalidad, sin aguantar el aire.',
    'Si la zona lumbar se queja, haz menos recorrido o descansa.'
  ],
  corel: [
    'Cadera alta y cuerpo en línea recta.',
    'Gira desde el tronco, no solo con los brazos.',
    'Respira con normalidad, sin aguantar el aire.'
  ],
  card: ['Ve a tu ritmo: mejor constante que rápido y descontrolado.', 'Aterriza suave, con las rodillas un poco flexionadas.'],
  cal: ['Movimientos amplios y suaves, sin forzar.', 'Ve subiendo el ritmo poco a poco.'],
  mov: ['Estira hasta notar tensión, nunca dolor.', 'Respira lento y profundo y suelta el aire al estirar.']
};
// Ejercicios a los que les van mejor los consejos de otro tipo que el primero de su lista.
const ENT_TIPS_EJ = { escalador: 'core', escaladorl: 'core', buenosdias: 'cad', tocahombro: 'core', planflex: 'emp', marcha: 'cal' };
const entTips = e => (e && ENT_TIPS[ENT_TIPS_EJ[e.id] || e.pat.find(p => p !== 'cal' && ENT_TIPS[p]) || e.pat[0]]) || [];

/* ---------- Lo guardado: S.entreno ----------
   cfg: {dsem: [días 0-6], foco, niv (1-3), dur (min), mat: {manc, banda}, bajo (sin saltos), quitar: [ids], son (sonidos), ini (lunes en que empezó el bloque de 4 semanas), desde (día en que se creó el plan), aj (ajuste de intensidad -2 a 2), ajd (cuándo se ajustó o se respondió a la propuesta)}
   hechos: [{id, d (día), at, fin, tipo, n, seg (segundos entrenando), ej (ejercicios hechos), g: [zonas], niv, dur, ok (completo), det: {ejercicio: [forma, cantidad, series hechas, series previstas]} (desde 12/2026), sen (cómo le pareció: f fácil, b bien, d duro), mol (tuvo alguna molestia)}]
   cam: {día del plan: tipo} (rutina cambiada para ese día), mov: {día del plan: día al que se ha pospuesto} (solo esa semana), cej: {día: {ejercicio: el que lo sustituye}} (cambios de un día),
   lib: {ids, r} (último entreno libre: ejercicios elegidos y rondas; sus hechos llevan tipo «LIB»).
   Las sesiones rápidas (entreno-musculos.js) llevan tipo «RAP» y rap: su clave.
   Lo de Fibra (gom, fibu y los entrenos de tipo «FIB»), en entreno-fibra.js; cfg.mat.fib en false la oculta. */
const ENT_CFG0 = { dsem: [0, 2, 4], foco: 'full', niv: 1, dur: 15, mat: {}, bajo: false, quitar: [], son: true, ini: null };
function entDatos() {
  const e = (S.entreno = S.entreno && typeof S.entreno === 'object' && !Array.isArray(S.entreno) ? S.entreno : {});
  if (!e.cfg || typeof e.cfg !== 'object') e.cfg = {};
  if (!Array.isArray(e.hechos)) e.hechos = [];
  if (!e.cam || typeof e.cam !== 'object' || Array.isArray(e.cam)) e.cam = {};
  if (!e.mov || typeof e.mov !== 'object' || Array.isArray(e.mov)) e.mov = {};
  if (!e.cej || typeof e.cej !== 'object' || Array.isArray(e.cej)) e.cej = {};
  return e;
}
const entCfg = () => {
  const c = { ...ENT_CFG0, ...((S.entreno || {}).cfg || {}) };
  if (!Array.isArray(c.dsem) || !c.dsem.length) c.dsem = ENT_CFG0.dsem;
  c.dsem = [...new Set(c.dsem.map(Number).filter(n => n >= 0 && n <= 6))].sort();
  if (!ENT_FOCO[c.foco]) c.foco = 'full';
  c.niv = Math.min(3, Math.max(1, +c.niv || 1));
  if (![15, 20, 30, 40].includes(+c.dur)) c.dur = 15;
  c.mat = c.mat && typeof c.mat === 'object' ? c.mat : {};
  c.quitar = Array.isArray(c.quitar) ? c.quitar : [];
  c.aj = Math.min(2, Math.max(-2, Math.round(+c.aj || 0))); // ajuste de intensidad dentro del nivel (lo acepta ella)
  return c;
};
// Propuesta de ajuste según cómo le han parecido los últimos entrenos (nunca se aplica sola):
// 1 subir, -1 bajar, 0 nada. Solo cuentan los entrenos desde el último ajuste o respuesta a la propuesta.
const ENT_SEN = { f: 'Fácil', b: 'Bien', d: 'Duro' };
function entSugAj(c = entCfg()) {
  const U = ((S.entreno || {}).hechos || [])
    .filter(h => h && h.sen && !h.rap && !h.fib && h.ok !== false && (!c.ajd || (h.fin || h.at || '') > c.ajd))
    .slice(-3);
  if (U.length < 3) return 0;
  if (U.every(h => h.sen === 'f') && (c.aj < 2 || c.niv < 3)) return 1;
  if (U.every(h => h.sen === 'd') && (c.aj > -2 || c.niv > 1)) return -1;
  return 0;
}
// Nombre de un entreno hecho: el actual de su rutina (por si se ha renombrado) o el guardado.
const entNom = h => (h && ENT_R[h.tipo] ? ENT_R[h.tipo].n : (h && h.n) || 'Entreno');
// Ejercicios distintos hechos en la parte principal (sin contar series, calentamiento ni estiramientos).
// Los entrenos antiguos sin detalle usan el número guardado.
const entNumEj = h => Object.values((h && h.det) || {}).filter(x => x[2] > 0).length || (h && h.ej) || 0;
const entHechos = () => ((S.entreno || {}).hechos || []).filter(h => h && h.d);

/* ---------- Fechas ---------- */
const entD = s => new Date(s + 'T12:00'),
  entIso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'),
  entMas = (s, n) => {
    const d = entD(s);
    d.setDate(d.getDate() + n);
    return entIso(d);
  },
  entLun = s => entMas(s, -((entD(s).getDay() + 6) % 7)),
  entDow = s => (entD(s).getDay() + 6) % 7,
  entNSem = s => Math.round((entD(entLun(s)) - entD('2024-01-01')) / 6048e5); // número de semana (para ir variando)
// Semanas que han pasado desde que empezó el plan (el bloque de 4 semanas empieza cuando se crea el plan).
const entBloqueN = (lun, c = entCfg()) => {
  let ini = c.ini && /^\d{4}-\d\d-\d\d$/.test(c.ini) ? entLun(c.ini) : lun;
  // Si en la semana en que se creó el plan ya no quedaba ningún entreno, el bloque empieza la siguiente.
  if (!entPlan(ini, c).length) ini = entMas(ini, 7);
  return Math.max(0, Math.round((entD(lun) - entD(ini)) / 6048e5));
};
// Semana del bloque de 4 (1 a 4) en que está «lun», y número de bloque (0, 1, 2…).
const entSemBloque = (lun, c = entCfg()) => (entBloqueN(lun, c) % 4) + 1,
  entNBloque = (lun, c = entCfg()) => Math.floor(entBloqueN(lun, c) / 4);
// Lunes en que empezó el bloque de 4 semanas en que está «lun».
const entIniBloque = (lun, c = entCfg()) => entMas(lun, -7 * (entBloqueN(lun, c) % 4));
// Qué toca cada semana del bloque: adaptarse, subir dos semanas y una semana más suave para recuperar.
const ENT_FASE = ['Adaptación', 'Progresión', 'Progresión', 'Semana suave'],
  ENT_FASE_PLUS = [0, 1, 2, 0];

/* ---------- Plan de una semana ----------
   Lista de entrenos previstos [{d, o, tipo, i}] (d: día en que toca; o: su día según el plan, distinto si se ha pospuesto) y su estado: hecho (con qué entreno), pendiente o perdido.
   Un entreno hecho cuenta para el previsto de la misma rutina de esa semana (aunque sea otro día); si no hay, para el primero pendiente. */
// Día desde el que cuenta el plan (los anteriores no salen como pendientes): el guardado al crear el plan o, si no, el
// primer entreno hecho; sin ninguno de los dos, hoy.
const entDesde = (c = entCfg()) => {
  if (c.desde && /^\d{4}-\d\d-\d\d$/.test(c.desde)) return c.desde;
  const H = entHechos();
  return H.length ? H.reduce((m, h) => (h.d < m ? h.d : m), H[0].d) : TD();
};
function entPlan(lun, c = entCfg()) {
  const q = ENT_FOCO[c.foco].q,
    n = c.dsem.length,
    seq = q[Math.min(5, Math.max(2, n))] || q[3],
    cam = (S.entreno || {}).cam || {},
    mov = (S.entreno || {}).mov || {},
    desde = entDesde(c);
  const L = c.dsem
    .map((w, i) => {
      const d = entMas(lun, w),
        tipo = ENT_R[cam[d]] ? cam[d] : seq[i % seq.length];
      return { d, o: d, tipo, i };
    })
    .filter(p => p.d >= desde);
  // Los pospuestos, a su nuevo día: solo dentro de la misma semana y si ese día no tiene ya otro entreno.
  // Se repite mientras cambie algo, por si uno deja libre el día al que va otro.
  for (let k = true; k;) {
    k = false;
    L.forEach(p => {
      const a = mov[p.o];
      if (p.d === p.o && a && a !== p.o && entLun(a) === lun && !L.some(x => x.d === a)) {
        p.d = a;
        k = true;
      }
    });
  }
  return L.sort((a, b) => (a.d < b.d ? -1 : 1));
}
// Días a los que se puede mover el entreno previsto el día «d»: de hoy al domingo de su semana, sin otro entreno.
// Vacío si ese día no hay entreno previsto, ya está hecho o no quedan días.
function entDiasMov(d, hoy = TD()) {
  const lun = entLun(d),
    plan = entSemana(lun, hoy).plan;
  if (!plan.some(p => p.d === d && !p.h)) return [];
  return [0, 1, 2, 3, 4, 5, 6].map(n => entMas(lun, n)).filter(x => x >= hoy && !plan.some(p => p.d === x));
}
function entSemana(lun, hoy = TD()) {
  const plan = entPlan(lun),
    fin = entMas(lun, 6),
    hs = entHechos()
      .filter(h => h.d >= lun && h.d <= fin && h.ok !== false)
      .sort((a, b) => ((a.at || a.d) < (b.at || b.d) ? -1 : 1)),
    usados = new Set();
  plan.forEach(p => (p.h = null));
  // 1) mismo día y misma rutina; 2) misma rutina otro día; 3) el primer previsto pendiente
  const casa = (h, ok) => {
    const p = plan.find(x => !x.h && ok(x));
    if (p) {
      p.h = h;
      usados.add(h.id);
    }
  };
  hs.forEach(h => casa(h, p => p.d === h.d && p.tipo === h.tipo));
  hs.filter(h => !usados.has(h.id)).forEach(h => casa(h, p => p.tipo === h.tipo));
  hs.filter(h => !usados.has(h.id) && h.fib).forEach(h => casa(h, p => p.d === h.d)); // con Fibra: el previsto de ese día
  hs.filter(h => !usados.has(h.id) && !h.rap).forEach(h => casa(h, () => true)); // las sesiones rápidas son un extra
  plan.forEach(p => (p.est = p.h ? 'ok' : p.d < hoy ? 'atras' : p.d === hoy ? 'hoy' : 'luego'));
  return { lun, plan, extra: hs.filter(h => !usados.has(h.id)), hechos: plan.filter(p => p.h).length };
}
/* Qué entreno toca ahora: el de hoy si no está hecho; si no, uno atrasado de esta semana; si no, el siguiente. */
function entToca(hoy = TD()) {
  const sem = entSemana(entLun(hoy), hoy),
    hoyP = sem.plan.find(p => p.d === hoy && !p.h),
    atras = sem.plan.find(p => p.est === 'atras'),
    sig = sem.plan.find(p => p.est === 'luego');
  // Plan recién creado y sin días que queden esta semana: el primero de la semana que viene.
  if (!sem.plan.length) return { sem, p: entPlan(entMas(entLun(hoy), 7))[0], modo: 'descanso' };
  if (hoyP) return { sem, p: hoyP, modo: 'hoy' };
  if (atras) return { sem, p: atras, modo: 'atras' };
  if (sig) return { sem, p: sig, modo: 'descanso' };
  return { sem, p: null, modo: 'hecha' };
}
// Racha: semanas seguidas cumpliendo el plan (la actual cuenta si ya está cumplida).
function entRacha(hoy = TD()) {
  let l = entLun(hoy),
    r = 0;
  const ok = lun => {
    const s = entSemana(lun, hoy);
    return s.plan.length && s.hechos >= s.plan.length;
  };
  if (ok(l)) r++;
  for (l = entMas(l, -7); r < 200 && ok(l); l = entMas(l, -7)) r++;
  return r;
}

/* ---------- Montar un entreno ----------
   Solo el bloque principal, en rondas (ejercicio, descanso, ejercicio…), con 10 s para prepararse al empezar.
   Los ejercicios salen de la biblioteca según el nivel, el material, los saltos y los quitados. Dentro de una semana
   no se repiten: cada entreno del plan evita los que ya salen en los días anteriores (mientras queden otros de ese tipo).
   Cambian de una semana a otra y son siempre los mismos para el mismo día. */
const entHash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function entVale(e, c) {
  if (c.quitar.includes(e.id)) return false;
  if (e.mat && !c.mat[e.mat]) return false;
  if (e.imp && c.bajo) return false;
  return true;
}
const ENT_NMAT = 2; // ejercicios con material por entreno, como mucho: el resto, con el propio peso
// Quita los que llevan material si ya se ha llegado al tope (los huecos de remo, bíceps y hombro con peso tienen su sitio reservado).
function entSinMat(L, pat, R, ids) {
  if (ENT_PATALT[pat] || !L.some(e => !e.mat)) return L;
  const res = R.sl.filter(p => ENT_PATALT[p]).length,
    otros = [...ids].map(entEj).filter(e => e.mat && !e.pat.some(p => ENT_PATALT[p])).length;
  // Esos, solo en su hueco (si lo hay), para no gastarlos en otro.
  L = L.filter(e => !res || !e.mat || !e.pat.some(p => ENT_PATALT[p]));
  return otros >= ENT_NMAT - res ? L.filter(e => !e.mat) : L;
}
// Ejercicios posibles para un hueco: los del nivel (y uno por debajo); si un ejercicio con saltos no vale, su alternativa.
// Tipos que necesitan material y por cuál se cambian si no lo hay.
const ENT_PATALT = { rem: 'tir', bic: 'bra', hop: 'hom' };
function entCands(pat, fase, c, suave) {
  // En la rutina suave, los de movilidad pueden ser también de calentamiento o estiramiento.
  const fOk = e => e.fase.includes(fase) || (suave && pat === 'mov');
  let L = ENT_EJ.filter(e => e.pat.includes(pat) && fOk(e) && entVale(e, c) && e.niv <= c.niv && (!suave || !e.imp));
  const cerca = L.filter(e => e.niv >= c.niv - 1);
  if (cerca.length) L = cerca;
  if (!L.length && ENT_PATALT[pat]) return entCands(ENT_PATALT[pat], fase, c, suave);
  // Con material, primero los ejercicios con ese material (para que se note), sin quitar los demás.
  return L.sort((a, b) => (b.mat ? 1 : 0) - (a.mat ? 1 : 0) || a.id.localeCompare(b.id));
}
// Duración de un ejercicio (segundos) y lo que se ve: segundos o repeticiones.
function entCuanto(e, c, semB, suave) {
  const S0 = ENT_SERIE[c.niv - 1],
    plus = (ENT_FASE_PLUS[semB - 1] || 0) + (c.aj || 0),
    seg = e.ms / (e.rc || 1) / 1000;
  if (suave || (e.fase.includes('est') && !e.fase.includes('pri'))) {
    const s = e.f === 'lt' || e.f === 'l' ? 25 : 40;
    return e.f === 'lt' || e.f === 'l' ? { f: 'lt', v: s, s: 2 * s + ENT_CAMBIO } : { f: 't', v: s, s };
  }
  if (e.f === 't') {
    const v = Math.round(((S0.t + plus * 5) * (e.tm || 1)) / 5) * 5;
    return { f: 't', v, s: v };
  }
  if (e.f === 'lt') {
    const v = Math.round(((S0.lt + plus * 5) * (e.tm || 1)) / 5) * 5;
    return { f: 'lt', v, s: 2 * v + ENT_CAMBIO };
  }
  const base = e.f === 'l' ? S0.l : S0.r,
    v = Math.max(4, Math.round((base + plus * (c.niv === 1 ? 1 : 2)) * (e.rm || 1)));
  return e.f === 'l' ? { f: 'l', v, s: Math.round(2 * v * seg + ENT_CAMBIO) } : { f: 'r', v, s: Math.round(v * seg) };
}
// Ejercicios que ya salen esta semana antes del día «d» (en los entrenos del plan); si «d» no está en el plan, los de toda la semana.
const ENT_USC = new Map();
function entSemUsados(d, c, dur) {
  const lun = entLun(d),
    plan = entPlan(lun, c),
    k = [
      lun,
      d,
      dur,
      JSON.stringify(c),
      JSON.stringify((S.entreno || {}).cam || {}),
      JSON.stringify((S.entreno || {}).mov || {}),
      JSON.stringify((S.entreno || {}).cej || {})
    ].join('|');
  if (ENT_USC.has(k)) return ENT_USC.get(k);
  const enPlan = plan.some(p => p.d === d),
    usados = new Set();
  for (const p of plan) {
    if (enPlan && p.d >= d) break;
    if (p.d === d) continue;
    entSesion(p.tipo, { cfg: c, dur, d: p.d, prev: new Set(usados) }).pasos.forEach(x => x.k === 'pri' && usados.add(x.e));
  }
  if (ENT_USC.size > 200) ENT_USC.clear();
  ENT_USC.set(k, usados);
  return usados;
}
// Ejercicios que pueden sustituir a «idE» en la sesión de ese día: del mismo tipo de movimiento, que no estén ya
// en la sesión; primero los que trabajan más zonas en común.
function entOtros(idE, tipo, d, dur) {
  const e = entEj(idE),
    c = entCfg();
  if (!e) return [];
  const ya = new Set(
      entSesion(tipo, { dur, d })
        .pasos.filter(p => p.k === 'pri')
        .map(p => p.e)
    ),
    L = [...new Map(e.pat.flatMap(pat => entCands(pat, 'pri', c, false)).map(x => [x.id, x])).values()];
  const comun = x => x.g.filter(g => e.g.includes(g)).length;
  return L.filter(x => x.id !== idE && !ya.has(x.id)).sort((a, b) => comun(b) - comun(a) || a.n.localeCompare(b.n));
}
// Material que hace falta para unos ejercicios (para avisar antes de empezar).
function entMaterial(ids) {
  const L = new Set();
  ids.forEach(id => {
    const e = entEj(id);
    if (!e) return;
    if (e.fib) {
      L.add('Fibra');
      if (e.mon[0] === 'P') L.add('Una puerta cerrada');
    }
    if (e.mat === 'manc') L.add('Mancuernas');
    if (e.mat === 'banda') L.add('Banda elástica');
    if (e.op && e.op.caja) L.add('Una silla o un cajón firme');
  });
  return [...L];
}
// Ejercicios fijos («base») de cada rutina durante un bloque de 4 semanas: los primeros huecos de cada rutina no
// cambian en todo el bloque, para poder ver si se progresa en ellos; el resto va variando cada semana.
const ENT_NFIJOS = 5,
  ENT_ANC = new Map();
function entAnclas(c, blq) {
  const k = blq + '|' + c.niv + '|' + (c.ini || '') + '|' + JSON.stringify(c.mat || null),
    // Los ejercicios añadidos con el bloque ya empezado esperan al siguiente (así los base no cambian a medias).
    ini = c.ini ? entMas(entLun(c.ini), 28 * blq) : '',
    esta = e => !e.nv || !ini || ini > e.nv;
  if (ENT_ANC.has(k)) return ENT_ANC.get(k);
  const todos = new Set(),
    res = {};
  Object.keys(ENT_R).forEach(tipo => {
    const R = ENT_R[tipo];
    if (R.suave) return (res[tipo] = []);
    const mios = new Set();
    res[tipo] = R.sl.slice(0, ENT_NFIJOS).map((pat, j) => {
      let L = entCands(pat, 'pri', c, false).filter(esta);
      // Los que llevan material no son base: van cambiando cada semana.
      if (L.some(e => e.mat) && ENT_PATALT[pat]) return null;
      L = L.filter(e => !e.mat);
      if (!L.length) return null;
      const orden = L.map((_, i) => L[(entHash(tipo) + blq * 13 + j * 5 + i) % L.length]),
        // Mejor uno que no sea fijo en otra rutina (para no repetirlo en la semana); si no queda, uno que no esté ya en esta.
        e = orden.find(x => !todos.has(x.id) && !mios.has(x.id)) || orden.find(x => !mios.has(x.id));
      if (!e) return null;
      mios.add(e.id);
      todos.add(e.id);
      return e.id;
    });
  });
  ENT_ANC.set(k, res);
  return res;
}
// Ejercicios base de las rutinas de la semana de «hoy» (sin repetir, en el orden del plan).
function entBasesSemana(hoy = TD(), c = entCfg()) {
  const lun = entLun(hoy),
    AN = entAnclas(c, entNBloque(lun, c));
  return [...new Set(entPlan(lun, c).flatMap(p => (ENT_R[p.tipo] && !ENT_R[p.tipo].suave && AN[p.tipo]) || []))].filter(Boolean);
}
// Veces que se ha hecho un ejercicio (de «det» de cada entreno), de la más antigua a la más reciente:
// [{d, f, v, hs (series hechas), ps (series previstas), ok (todas hechas)}].
function entHistEj(idE) {
  return entHechos()
    .filter(h => !h.rap && h.det && Array.isArray(h.det[idE]))
    .sort((a, b) => (a.d + (a.at || '')).localeCompare(b.d + (b.at || '')))
    .map(h => {
      const [f, v, hs, ps] = h.det[idE];
      return { d: h.d, f, v: +v || 0, hs: +hs || 0, ps: +ps || 0, ok: hs >= ps && ps > 0 };
    });
}
/* Entrenador: un mensaje corto según cómo va (lo más importante primero). Solo informa: no cambia el plan
   ni da consejos médicos. Devuelve {ic, t} o null. */
function entCoach(hoy = TD(), c = entCfg()) {
  const H = entHechos()
      .filter(h => h.d <= hoy)
      .sort((a, b) => (a.d + (a.at || '')).localeCompare(b.d + (b.at || ''))),
    u = H[H.length - 1],
    dias = u ? Math.round((entD(hoy) - entD(u.d)) / 864e5) : 0,
    lun = entLun(hoy);
  if (!H.length)
    return {
      ic: 'sparkles',
      t: 'Empieza con calma: el primer día es para aprender los ejercicios. Mira la ficha de cada uno antes de empezar.'
    };
  if (u.mol && dias <= 3)
    return {
      ic: 'heart-pulse',
      t: 'La última vez notaste alguna molestia. Si sigue, cambia ese ejercicio desde su ficha o elige hoy un entreno más corto.'
    };
  if (dias >= 8) return { ic: 'sparkles', t: `Hace ${dias} días que no entrenas. Vuelve con uno de 15 minutos: lo importante es retomar.` };
  const S2 = H.filter(h => h.sen).slice(-2);
  if (S2.length === 2 && S2.every(h => h.sen === 'd') && !entSugAj(c))
    return { ic: 'sparkles', t: 'Los últimos entrenos te han costado. Hoy puedes elegir 15 o 20 minutos: también cuenta.' };
  // Ejercicio base en el que más ha subido en este bloque (solo si lo hizo en su último entreno).
  const ini = entIniBloque(lun, c);
  let mejor = null;
  entBasesSemana(hoy, c).forEach(id => {
    const OK = entHistEj(id).filter(x => x.d >= ini && x.ok);
    if (OK.length < 2) return;
    const p = OK[0],
      q = OK[OK.length - 1],
      r = q.f === p.f && p.v ? (q.v - p.v) / p.v : 0;
    if (r > 0 && q.d === u.d && (!mejor || r > mejor.r)) mejor = { id, p, q, r };
  });
  if (mejor) {
    const e = entEj(mejor.id),
      ud = { r: ' repeticiones', l: ' por lado', t: ' segundos', lt: ' segundos por lado' }[mejor.q.f] || '';
    return { ic: 'trending-up', t: `¡Vas a más! En ${e.n.toLowerCase()} has pasado de ${mejor.p.v} a ${mejor.q.v}${ud} en este bloque.` };
  }
  const sem = entSemana(lun, hoy),
    falta = sem.plan.filter(p => !p.h).length,
    quedan = 7 - entDow(hoy);
  if (falta && entDow(hoy) >= 4 && falta <= quedan)
    return {
      ic: 'calendar-check',
      t: `Te ${falta === 1 ? 'queda 1 entreno' : `quedan ${falta} entrenos`} para cumplir la semana. ¡Aún llegas!`
    };
  const r = entRacha(hoy);
  if (r >= 2) return { ic: 'flame', t: `Llevas ${r} semanas seguidas cumpliendo. ¡Sigue así!` };
  return null;
}
function entSesion(tipo, o = {}) {
  const c = o.cfg || entCfg(),
    dur = o.dur || c.dur,
    R = ENT_R[tipo] || ENT_R.FA,
    hoy = o.d || TD(),
    lun = entLun(hoy),
    semB = o.semB || entSemBloque(lun, c),
    blq = o.blq != null ? o.blq : entNBloque(lun, c),
    sem = entNSem(hoy),
    suave = !!R.suave,
    S0 = ENT_SERIE[c.niv - 1],
    libre = Array.isArray(o.ids), // entreno libre: los ejercicios los elige ella
    prev = o.prev || (libre ? new Set() : entSemUsados(hoy, c, dur)),
    semilla = entHash(tipo) + sem * 7 + (o.vez || 0) * 3;
  const usados = new Set(),
    AN = suave ? {} : entAnclas(c, blq),
    fijos = AN[tipo] || [],
    // Los fijos de las rutinas de esta semana no salen en los huecos que van variando.
    fijSem = new Set(
      (o.plan || entPlan(lun, c))
        .flatMap(x => AN[x.tipo] || [])
        .concat(fijos)
        .filter(Boolean)
    );
  // Para cada hueco, el primero libre de su lista (que va rotando con la semana): mejor uno que no haya salido esta semana.
  const elegir = (pat, j) => {
    let L = entCands(pat, 'pri', c, suave);
    L = entSinMat(L, pat, R, usados);
    if (!L.length) return null;
    const orden = L.map((_, k) => L[(semilla + j * 5 + k) % L.length]),
      libre = e => !usados.has(e.id);
    return (
      orden.find(e => libre(e) && !prev.has(e.id) && !fijSem.has(e.id)) ||
      orden.find(e => libre(e) && !fijSem.has(e.id)) ||
      orden.find(libre) ||
      null
    );
  };
  const pri = [],
    cej = ((S.entreno || {}).cej || {})[hoy] || {};
  if (libre)
    o.ids.forEach(id => {
      const e = entEj(id);
      if (e && !usados.has(id)) {
        usados.add(id);
        pri.push({ k: 'pri', e: id, ...entCuanto(e, c, semB, false) });
      }
    });
  (libre ? [] : R.sl).forEach((pat, j) => {
    const f = j < ENT_NFIJOS && fijos[j] && entEj(fijos[j]);
    let e = f && entVale(f, c) && !usados.has(f.id) ? f : elegir(pat, j);
    // Ejercicio cambiado a mano para este día.
    const n = e && cej[e.id] && entEj(cej[e.id]);
    if (n && entVale(n, c) && !usados.has(n.id)) e = n;
    if (e) {
      usados.add(e.id);
      pri.push({ k: 'pri', e: e.id, ...entCuanto(e, c, semB, suave), ...(e === f ? { fijo: 1 } : {}) });
    }
  });
  // En la semana suave del bloque, algo más de descanso.
  const d = suave ? 10 : S0.d + (semB === 4 ? 5 : 0),
    dr = suave ? 20 : S0.dr,
    M = dur * 60 - 10;
  // Se elige cuántos ejercicios (k) y cuántas rondas (r) llenan mejor el tiempo y trabajan todas las zonas.
  const tDe = (r, k) => r * pri.slice(0, k).reduce((a, p) => a + p.s + d, 0) - d + (r - 1) * (dr - d);
  const zonas = k => new Set(pri.slice(0, k).flatMap(p => entEj(p.e).g)).size;
  let mejor = { r: 1, k: Math.min(4, pri.length), p: -1e9 };
  for (let r = 1; r <= (dur >= 40 ? 5 : dur >= 30 ? 4 : 3); r++)
    for (let k = Math.min(4, pri.length); k <= pri.length; k++) {
      const t = tDe(r, k),
        // Para ganar músculo: pocos ejercicios (hasta 8) y al menos 3 series de cada uno.
        gusto = suave ? k * 30 : (r >= 3 ? 700 : r === 2 ? 300 : 0) - Math.max(0, k - 8) * 200,
        p = t <= M * 1.08 ? -Math.abs(M - t) + gusto + zonas(k) * 60 : -1e6 - t;
      if (p > mejor.p) mejor = { r, k, p };
    }
  if (libre) mejor = { r: Math.min(5, Math.max(1, +o.rondas || 2)), k: pri.length };
  const ronda = pri.slice(0, mejor.k),
    mat = entMaterial(ronda.map(p => p.e)),
    // Si hace falta material, un poco más de tiempo para prepararlo antes de empezar.
    pasos = [{ k: 'prep', s: mat.length ? 20 : 10, e: ronda[0] && ronda[0].e }];
  for (let r = 1; r <= mejor.r; r++) {
    ronda.forEach((p, j) => {
      pasos.push({ ...p, r, rs: mejor.r });
      const ult = j === ronda.length - 1;
      if (!ult) pasos.push({ k: 'des', s: d, e: ronda[j + 1].e });
      else if (r < mejor.r) pasos.push({ k: 'des', s: dr, e: ronda[0].e, txt: 'Fin de la ronda ' + r });
    });
  }
  const seg = pasos.reduce((a, p) => a + p.s, 0),
    g = [...new Set(ronda.flatMap(p => entEj(p.e).g))].filter(x => x !== 'mov' || suave);
  return {
    tipo,
    n: libre ? 'Entreno libre' : R.n,
    sub: libre ? 'Elegido por ti' : R.s,
    dur,
    niv: c.niv,
    semB,
    fase: suave || libre ? '' : ENT_FASE[semB - 1],
    pasos,
    seg,
    min: Math.round(seg / 60),
    nEj: ronda.length,
    rondas: mejor.r,
    g,
    mat,
    foto: ronda[0] && ronda[0].e
  };
}

// Versión más difícil de un ejercicio: del mismo tipo, un nivel más y con algún músculo principal en común.
function entMasDificil(idE, c = entCfg()) {
  const e = entEj(idE);
  if (!e || !e.fase.includes('pri') || e.pat[0] === 'mov') return null;
  return (
    ENT_EJ.filter(
      x => x.id !== idE && x.pat[0] === e.pat[0] && x.niv === e.niv + 1 && x.g[0] === e.g[0] && x.fase.includes('pri') && entVale(x, c)
    )[0] || null
  );
}
