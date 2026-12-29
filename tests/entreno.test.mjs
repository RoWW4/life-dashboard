// Pruebas del entreno (js/entreno-dibujo.js y js/entreno-datos.js): biblioteca, rutinas y plan semanal.
// Sin navegador ni conexión: se cargan los dos archivos en un contexto aparte con un S de mentira.
// Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const j = v => JSON.parse(JSON.stringify(v)); // los arrays del otro contexto no son «iguales» para deepEqual

function carga(S = {}, hoy = '2026-12-23') {
  const ctx = { S, TD: () => hoy, console };
  vm.createContext(ctx);
  for (const f of ['js/entreno-dibujo.js', 'js/entreno-datos.js', 'js/entreno-musculos.js']) vm.runInContext(readFileSync(f, 'utf8'), ctx, { filename: f });
  vm.runInContext(
    'globalThis.__m = { ENT_M, ENT_MUS, ENT_RAP, entMus, entRapida, entMusSeries }; globalThis.__x = { __ctx: globalThis, ENT_EJ, ENT_R, ENT_FOCO, entEj, entCfg, entSesion, entSemana, entToca, entRacha, entNumEj, entPlan, entDiasMov, edPose, edEn, edSvg };',
    ctx
  );
  return ctx.__x;
}

test('cada ejercicio tiene datos completos y posturas que se pueden dibujar', () => {
  const x = carga();
  const ids = new Set();
  for (const e of x.ENT_EJ) {
    assert.ok(!ids.has(e.id), 'id repetido: ' + e.id);
    ids.add(e.id);
    assert.ok(e.n && e.c && e.g.length && e.pat.length && e.fase.length, 'faltan datos en ' + e.id);
    assert.ok(/^[A-ZÁÉÍÓÚ]/.test(e.n) && /^[A-ZÁÉÍÓÚ¿]/.test(e.c), 'mayúscula al empezar en ' + e.id);
    assert.ok(['t', 'r', 'l', 'lt'].includes(e.f), 'formato raro en ' + e.id);
    assert.ok(Array.isArray(e.k) && e.k.length >= 2 && e.ms > 0, 'sin posturas en ' + e.id);
    if (e.alt) assert.ok(x.entEj(e.alt) && !x.entEj(e.alt).imp, 'alternativa sin saltos inexistente en ' + e.id);
    // Todas las posturas de un ejercicio tienen la misma forma (para poder pasar de una a otra).
    const forma = k => ['v', 'ln', 'lf', 'an', 'af'].map(n => (Array.isArray(k[n]) ? k[n].length : k[n])).join();
    e.k.forEach(k => assert.equal(forma(k), forma(e.k[0]), 'posturas distintas en ' + e.id));
    for (const ms of [0, e.ms / 3, e.ms / 2]) {
      const svg = x.edSvg(x.edEn(e, ms), e.op || {});
      assert.ok(svg.length > 500 && !/NaN|undefined/.test(svg), 'dibujo roto en ' + e.id);
    }
  }
  assert.ok(x.ENT_EJ.length >= 40, 'la biblioteca debería tener al menos 40 ejercicios');
});

test('de perfil, codos y rodillas se doblan hacia el lado posible', () => {
  const x = carga();
  for (const e of x.ENT_EJ)
    for (const P of e.k.filter(k => k.v === 's')) {
      const p = x.edPose(P);
      for (const [n, r, s] of [['an', p.sL, -1], ['af', p.sR, -1], ['ln', p.hL, 1], ['lf', p.hR, 1]]) {
        const [m, f] = p[n],
          u = [m[0] - r[0], m[1] - r[1]],
          v = [f[0] - m[0], f[1] - m[1]],
          a = (s * Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;
        // Doblado del todo (más de 160°) no se distingue el lado: manos detrás de la cabeza.
        assert.ok(a > -12 || a < -160, `${e.id}: ${n} doblado al revés (${Math.round(a)}°)`);
      }
    }
});

test('cada rutina se monta para todos los niveles y duraciones, y se ajusta al tiempo', () => {
  const x = carga();
  for (const tipo of Object.keys(x.ENT_R))
    for (const niv of [1, 2, 3])
      for (const dur of [15, 20, 30, 40]) {
        const cfg = { ...x.entCfg(), niv, dur },
          s = x.entSesion(tipo, { cfg, d: '2026-12-23' });
        const fases = s.pasos.map(p => p.k);
        assert.ok(fases.includes('pri') && !fases.includes('cal') && !fases.includes('est'), `${tipo} ${niv} ${dur}: fases raras`);
        assert.ok(s.nEj >= 4, `${tipo} ${niv} ${dur}: pocos ejercicios (${s.nEj})`);
        assert.ok(Math.abs(s.seg - dur * 60) <= dur * 60 * 0.25, `${tipo} niv ${niv} ${dur} min dura ${Math.round(s.seg / 60)} min`);
        for (const p of s.pasos) {
          if (p.k === 'des' || p.k === 'prep') continue;
          const e = x.entEj(p.e);
          assert.ok(e, 'ejercicio inexistente ' + p.e);
          assert.ok(e.niv <= niv, `${e.id} es de nivel ${e.niv} y la rutina de ${niv}`);
          assert.ok(!e.mat, `${e.id} necesita material y no se ha elegido`);
          assert.ok(p.s > 0 && p.v > 0, 'paso sin tiempo: ' + p.e);
        }
        // Nada de ejercicios repetidos dentro de una misma ronda.
        const r1 = s.pasos.filter(p => p.k === 'pri' && p.r === 1).map(p => p.e);
        assert.equal(new Set(r1).size, r1.length, `${tipo}: ejercicio repetido en la ronda`);
      }
});

test('sin saltos, quitando ejercicios y con material', () => {
  const x = carga();
  const base = x.entCfg();
  const todos = tipo =>
    x
      .entSesion(tipo, { cfg: { ...base, niv: 3, bajo: true, quitar: ['sentadilla', 'plancha'] }, d: '2026-12-23' })
      .pasos.filter(p => p.e)
      .map(p => x.entEj(p.e));
  for (const t of Object.keys(x.ENT_R))
    for (const e of todos(t)) {
      assert.ok(!e.imp, `${t}: ${e.id} tiene saltos`);
      assert.ok(!['sentadilla', 'plancha'].includes(e.id), `${t}: sale ${e.id}, que se ha quitado`);
    }
  const conM = Object.keys(x.ENT_R).flatMap(t =>
    [0, 1, 2, 3].flatMap(w =>
      x
        .entSesion(t, { cfg: { ...base, mat: { manc: true } }, d: '2026-12-' + (10 + w * 7) })
        .pasos.filter(p => p.e)
        .map(p => x.entEj(p.e))
    )
  );
  assert.ok(
    conM.some(e => e.mat === 'manc'),
    'con mancuernas no sale ningún ejercicio de mancuernas'
  );
});

test('la rutina varía de una semana a otra y no repite ejercicios dentro de la semana', () => {
  const x = carga({ entreno: { cfg: { desde: '2026-01-01' } } });
  const ids = (t, d, dur) =>
    x
      .entSesion(t, { d, dur })
      .pasos.filter(p => p.k === 'pri')
      .map(p => p.e);
  assert.equal(ids('FB', '2026-12-23').join(), ids('FB', '2026-12-23').join(), 'el mismo día debe salir lo mismo');
  const semanas = new Set(['2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21'].map(d => ids('FA', d, 30).join()));
  assert.ok(semanas.size >= 2, 'siempre los mismos ejercicios');
  // Plan de 3 días (L, X, V) de cuerpo entero: casi sin repetir en la semana.
  for (const lun of ['2026-12-07', '2026-12-14', '2026-12-21']) {
    const todos = x.entPlan(lun).flatMap(p => [...new Set(ids(p.tipo, p.d))]);
    assert.ok(new Set(todos).size >= todos.length - 2, `semana del ${lun}: ${todos.length - new Set(todos).size} repetidos`);
  }
});

test('plan semanal: días propuestos, entrenos hechos y atrasados', () => {
  const S = { entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', desde: '2026-12-01' }, hechos: [] } };
  let x = carga(S, '2026-12-23'); // miércoles
  let sem = x.entSemana('2026-12-21', '2026-12-23');
  assert.deepEqual(j(sem.plan.map(p => p.d + ':' + p.tipo)), ['2026-12-21:FA', '2026-12-23:FB', '2026-12-25:FC']);
  // No entrenó el lunes: hoy le toca el de hoy (FB); el del lunes queda atrasado.
  let t = x.entToca('2026-12-23');
  assert.equal(t.modo, 'hoy');
  assert.equal(t.p.tipo, 'FB');
  assert.equal(sem.plan[0].est, 'atras');
  // Hace hoy el del lunes (FA): cuenta para el lunes y hoy sigue tocando FB.
  S.entreno.hechos.push({ id: 'h1', d: '2026-12-23', tipo: 'FA', ok: true });
  t = x.entToca('2026-12-23');
  assert.equal(t.sem.plan[0].h.id, 'h1');
  assert.equal(t.p.tipo, 'FB');
  // Hace FB: hoy ya no toca nada, el siguiente es el viernes.
  S.entreno.hechos.push({ id: 'h2', d: '2026-12-23', tipo: 'FB', ok: true });
  t = x.entToca('2026-12-23');
  assert.equal(t.modo, 'descanso');
  assert.equal(t.p.d, '2026-12-25');
  // Un entreno a medias (ok: false) no cuenta.
  S.entreno.hechos.push({ id: 'h3', d: '2026-12-25', tipo: 'FC', ok: false });
  assert.equal(x.entSemana('2026-12-21', '2026-12-25').hechos, 2);
  S.entreno.hechos.push({ id: 'h4', d: '2026-12-25', tipo: 'FC', ok: true });
  assert.equal(x.entToca('2026-12-25').modo, 'hecha');
  assert.equal(x.entRacha('2026-12-25'), 1);
});

test('posponer un entreno: solo esa semana y a un día libre', () => {
  const S = { entreno: { cfg: { dsem: [1, 5], foco: 'full', desde: '2026-12-01' }, hechos: [] } };
  const x = carga(S, '2026-12-22'); // martes
  const dias = l => j(x.entPlan(l).map(p => p.d.slice(8) + p.tipo));
  const [a, b] = dias('2026-12-21').map(s => s.slice(2));
  assert.deepEqual(j(x.entDiasMov('2026-12-22')), ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-27']);
  assert.deepEqual(j(x.entDiasMov('2026-12-23')), [], 'ese día no hay entreno');
  S.entreno.mov = { '2026-12-22': '2026-12-24' };
  assert.deepEqual(dias('2026-12-21'), ['24' + a, '26' + b]);
  assert.deepEqual(dias('2026-12-28'), ['29' + a, '02' + b], 'la semana siguiente, sus días de siempre');
  assert.equal(x.entToca('2026-12-22').modo, 'descanso');
  assert.equal(x.entToca('2026-12-24').modo, 'hoy');
  assert.equal(x.entToca('2026-12-25').modo, 'atras');
  // Más allá del sábado: conserva su rutina. A un día ocupado o de otra semana, no se mueve.
  S.entreno.mov = { '2026-12-22': '2026-12-27' };
  assert.deepEqual(dias('2026-12-21'), ['26' + b, '27' + a]);
  for (const d of ['2026-12-26', '2026-12-30']) {
    S.entreno.mov = { '2026-12-22': d };
    assert.deepEqual(dias('2026-12-21'), ['22' + a, '26' + b]);
  }
  // Uno deja libre el día al que va el otro.
  S.entreno.mov = { '2026-12-22': '2026-12-26', '2026-12-26': '2026-12-27' };
  assert.deepEqual(dias('2026-12-21'), ['26' + a, '27' + b]);
  // Hecho en su nuevo día: cuenta y ya no se puede mover.
  S.entreno.mov = { '2026-12-22': '2026-12-24' };
  S.entreno.hechos.push({ id: 'h', d: '2026-12-24', tipo: a, ok: true });
  assert.equal(x.entSemana('2026-12-21', '2026-12-24').hechos, 1);
  assert.deepEqual(j(x.entDiasMov('2026-12-24', '2026-12-24')), []);
});

test('los días de antes de crear el plan no cuentan como pendientes', () => {
  const S = { entreno: { cfg: { dsem: [0, 2, 4], foco: 'full' }, hechos: [] } };
  const x = carga(S, '2026-12-24'); // jueves, plan recién creado
  const t = x.entToca('2026-12-24');
  assert.equal(x.entSemana('2026-12-21', '2026-12-24').plan.length, 1, 'solo el viernes');
  assert.equal(t.modo, 'descanso');
  assert.equal(t.p.d, '2026-12-25');
  // Creado en domingo: no queda nada esta semana y propone el lunes siguiente.
  const y = carga({ entreno: { cfg: { dsem: [0, 2, 4] }, hechos: [] } }, '2026-12-27');
  const u = y.entToca('2026-12-27');
  assert.equal(u.modo, 'descanso');
  assert.equal(u.p.d, '2026-12-28');
});

test('cambiar la rutina de un día y otros objetivos', () => {
  const S = { entreno: { cfg: { dsem: [1, 3], foco: 'pier' }, hechos: [], cam: { '2026-12-24': 'MO' } } };
  const x = carga(S, '2026-12-22');
  assert.deepEqual(j(x.entPlan('2026-12-21').map(p => p.tipo)), ['PG', 'MO']);
  for (const f of Object.keys(x.ENT_FOCO)) for (const n of [2, 3, 4, 5]) assert.equal(x.ENT_FOCO[f].q[n].length, n, `${f} con ${n} días`);
});

test('los ejercicios base no cambian en el bloque de 4 semanas y la 4.ª semana es más suave', () => {
  const S = { entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', niv: 2, dur: 30, ini: '2027-01-04' }, hechos: [], cam: {}, cej: {} } };
  const x = carga(S, '2027-01-04');
  const base = (tipo, d) => {
    const s = x.entSesion(tipo, { d });
    return { s, fijos: s.pasos.filter(p => p.k === 'pri' && p.r === 1 && p.fijo).map(p => p.e + '=' + p.v) };
  };
  const w = [0, 1, 2, 3].map(i => base('FA', ['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25'][i]));
  const ids = w.map(o => o.fijos.map(f => f.split('=')[0]).join());
  assert.equal(w[0].fijos.length, 5);
  assert.ok(
    ids.every(v => v === ids[0]),
    'los base cambian dentro del bloque'
  );
  assert.deepEqual(j(w.map(o => o.s.fase)), ['Adaptación', 'Progresión', 'Progresión', 'Semana suave']);
  assert.deepEqual(w[3].fijos, w[0].fijos, 'la semana suave vuelve a las cantidades de la primera');
  assert.notDeepEqual(w[2].fijos, w[0].fijos, 'la semana 3 tiene que subir');
  // Siguiente bloque: otros base.
  assert.notEqual(
    base('FA', '2027-02-01')
      .fijos.map(f => f.split('=')[0])
      .join(),
    ids[0]
  );
  // Ninguno de los base se repite en los huecos que varían de los otros días de la semana.
  const sem = ['FA', 'FB', 'FC'].map((t, i) => x.entSesion(t, { d: ['2027-01-04', '2027-01-06', '2027-01-08'][i] }));
  const fijos = new Set(sem.flatMap(s => s.pasos.filter(p => p.fijo).map(p => p.e)));
  for (const s of sem) for (const p of s.pasos) if (p.k === 'pri' && !p.fijo) assert.ok(!fijos.has(p.e), 'base repetido: ' + p.e);
});

test('el ajuste de intensidad solo se propone tras 3 respuestas iguales', () => {
  const h = (sen, n) => ({ id: 'h' + n, d: '2027-01-0' + n, fin: '2027-01-0' + n + 'T10:00:00.000Z', tipo: 'FA', ok: true, sen });
  const S = { entreno: { cfg: { niv: 1, dur: 15 }, hechos: [h('f', 1), h('f', 2)], cam: {}, cej: {} } };
  const x = carga(S, '2027-01-04');
  const sug = () => x.__ctx.entSugAj();
  assert.equal(sug(), 0);
  S.entreno.hechos.push(h('f', 3));
  assert.equal(sug(), 1);
  S.entreno.cfg.ajd = '2027-01-03T12:00:00.000Z';
  assert.equal(sug(), 0, 'después de responder, se vuelve a contar');
  S.entreno.hechos = [h('d', 4), h('d', 5), h('d', 6)];
  assert.equal(sug(), -1);
  S.entreno.cfg.aj = -2;
  assert.equal(sug(), 0, 'en principiante con el ajuste al mínimo no se puede bajar más');
  // El ajuste cambia las cantidades.
  const v = aj => {
    S.entreno.cfg.aj = aj;
    return x.entSesion('FA', { d: '2027-01-04', semB: 1 }).pasos.find(p => p.k === 'pri').v;
  };
  assert.ok(v(1) > v(0));
});

test('historial de un ejercicio a partir del detalle guardado', () => {
  const S = {
    entreno: {
      cfg: { dsem: [0, 2, 4], foco: 'full', niv: 1, dur: 15, ini: '2027-01-04' },
      hechos: [
        { id: 'b', d: '2027-01-06', at: '2027-01-06T10:00', tipo: 'FB', det: { sentadilla: ['r', 11, 1, 2] } },
        { id: 'a', d: '2027-01-04', at: '2027-01-04T10:00', tipo: 'FA', det: { sentadilla: ['r', 10, 2, 2] } },
        { id: 'c', d: '2027-01-05', tipo: 'FA' }
      ],
      cam: {},
      cej: {}
    }
  };
  const x = carga(S, '2027-01-08');
  const H = j(x.__ctx.entHistEj('sentadilla'));
  assert.deepEqual(
    H.map(h => [h.d, h.v, h.ok]),
    [
      ['2027-01-04', 10, true],
      ['2027-01-06', 11, false]
    ]
  );
  const B = j(x.__ctx.entBasesSemana('2027-01-08'));
  assert.equal(B.length, new Set(B).size);
  assert.ok(B.length >= 3);
});

test('el número de ejercicios no cuenta series ni ejercicios sin hacer', () => {
  const x = carga();
  assert.equal(x.entNumEj({ ej: 30, det: { a: ['r', 10, 3, 3], b: ['t', 30, 1, 3], c: ['r', 8, 0, 3] } }), 2);
  assert.equal(x.entNumEj({ ej: 12 }), 12);
});

test('entrenador: mensajes según cómo va, y entreno libre con los ejercicios elegidos', () => {
  const S = { entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', niv: 1, dur: 15, ini: '2027-01-04' }, hechos: [], cam: {}, cej: {} } };
  const x = carga(S, '2027-01-20');
  assert.match(x.__ctx.entCoach().t, /primer día/);
  S.entreno.hechos.push({ id: 'a', d: '2027-01-08', at: '2027-01-08T10:00', tipo: 'FC', ok: true, seg: 900 });
  assert.match(x.__ctx.entCoach().t, /Hace 12 días/);
  S.entreno.hechos.push({ id: 'b', d: '2027-01-19', at: '2027-01-19T10:00', tipo: 'FA', ok: true, seg: 900, mol: 1 });
  assert.match(x.__ctx.entCoach().t, /molestia/);
  const s = x.entSesion('LIB', { d: '2027-01-20', ids: ['sentadilla', 'flexrod', 'nopasa'], rondas: 3 });
  assert.equal(s.n, 'Entreno libre');
  assert.equal(s.rondas, 3);
  assert.deepEqual(j(s.pasos.filter(p => p.k === 'pri' && p.r === 1).map(p => p.e)), ['sentadilla', 'flexrod']);
});

test('músculos de cada ejercicio y sesiones rápidas', () => {
  const S = { entreno: { cfg: { desde: '2026-12-01' }, hechos: [], cam: {}, cej: {} } },
    x = carga(S, '2026-12-23'),
    ctx = x.__ctx;
  const m = ctx.__m;
  assert.deepEqual(x.ENT_EJ.map(e => e.id).sort().join(), Object.keys(m.ENT_MUS).sort().join());
  for (const e of x.ENT_EJ) {
    const [p, a] = m.entMus(e.id);
    assert.ok(p.length && [...p, ...a].every(k => m.ENT_M[k]) && new Set([...p, ...a]).size === p.length + a.length, 'músculos de ' + e.id);
  }
  for (const k of Object.keys(m.ENT_RAP)) {
    for (const id of m.ENT_RAP[k].ids.split(/[ /]/).filter(y => y !== '|')) assert.ok(x.entEj(id), `${k}: no existe ${id}`);
    for (const niv of [1, 2, 3])
      for (const bajo of [false, true]) {
        const quitar = ['plancha', 'puente', 'nino'],
          s = m.entRapida(k, { ...x.entCfg(), niv, bajo, quitar }),
          E = s.pasos.filter(p => p.k === 'pri').map(p => x.entEj(p.e));
        assert.equal(s.nEj, m.ENT_RAP[k].ids.split(' ').filter(y => y !== '|').length, `${k} ${niv}: faltan ejercicios`);
        assert.ok(E.every(e => e.niv <= niv && !e.mat && !(bajo && e.imp) && !quitar.includes(e.id)), `${k} ${niv}: ejercicio que no toca`);
        assert.ok(s.min >= 6 && s.min <= 16, `${k} ${niv}: ${s.min} min`);
      }
  }
  // Una sesión rápida es un extra: no cumple el entreno del plan ni cuenta en la evolución de los ejercicios.
  S.entreno.hechos.push({ id: 'r', d: '2026-12-21', tipo: 'RAP', rap: 'siete', ok: true, det: { sentadilla: ['t', 30, 1, 1] } });
  const sem = x.entSemana('2026-12-21', '2026-12-23');
  assert.equal(sem.hechos, 0);
  assert.equal(sem.extra.length, 1);
  assert.equal(ctx.entHistEj('sentadilla').length, 0);
  assert.equal(m.entMusSeries('2026-12-23').cua, 1);
});

test('los ejercicios nuevos no cambian los base de un bloque ya empezado', () => {
  const x = carga({ entreno: { cfg: { ini: '2026-12-21', desde: '2026-12-21', niv: 1 }, hechos: [] } }, '2026-12-28');
  for (const tipo of Object.keys(x.ENT_R))
    for (const p of x.entSesion(tipo, { d: '2026-12-28' }).pasos) if (p.fijo) assert.ok(!x.entEj(p.e).nv, `${tipo}: ${p.e}`);
});

test('con mancuernas, salen algunos ejercicios con ellas pero la mayoría son con el propio peso', () => {
  const vistos = new Set();
  for (const niv of [1, 2, 3])
    for (const lun of ['2026-12-07', '2026-12-14', '2026-12-21'])
      ['FA', 'FB', 'FC', 'FD', 'PG', 'AR'].forEach((t, i) => {
        const x = carga({ entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', niv, dur: 30, mat: { manc: true }, desde: '2026-12-01', ini: '2026-12-07' }, hechos: [] } }, lun),
          L = x.entSesion(t, { d: lun }).pasos.filter(p => p.k === 'pri' && p.r === 1 && x.entEj(p.e).mat).map(p => p.e);
        assert.ok(L.length <= (t === 'AR' ? 3 : 2), `${t} ${lun}: ${L}`);
        L.forEach(e => vistos.add(e));
      });
  assert.ok(vistos.size >= 6, [...vistos].join());
});

test('HIIT: trabajo y descanso de cada circuito, y aviso si se junta demasiado', () => {
  const S = { entreno: { cfg: { desde: '2026-12-01' }, hechos: [] } },
    x = carga(S, '2026-12-23'),
    m = x.__ctx.__m,
    ver = k => m.entRapida(k, { ...x.entCfg(), niv: 2 }).pasos;
  const n = k => ver(k).filter(p => p.k === 'pri').length;
  assert.deepEqual(['hiit1', 'hiit30', 'tabata', 'minuto'].map(n), [8, 15, 16, 12]);
  ver('minuto').forEach((p, i, L) => p.mto && assert.equal(p.s + L[i - 1].s, 60));
  assert.ok(ver('hiit1').some(p => p.k === 'cal'));
  const av = () => x.__ctx.entHiitAviso('2026-12-23');
  assert.equal(av(), '');
  S.entreno.hechos.push({ id: 'a', d: '2026-12-22', tipo: 'RAP', rap: 'tabata', ok: true });
  assert.match(av(), /Ayer/);
  S.entreno.hechos = ['2026-12-18', '2026-12-20'].map(d => ({ id: d, d, tipo: 'RAP', rap: 'hiit1', ok: true }));
  assert.match(av(), /2 días/);
});

test('pocos ejercicios y varias series, con espalda y bíceps cada semana', () => {
  for (const dur of [15, 20, 30, 40]) {
    const x = carga({ entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', niv: 1, dur, mat: { manc: true }, desde: '2026-12-01', ini: '2027-01-04' }, hechos: [] } }, '2027-01-04'),
      V = {};
    x.entPlan('2027-01-04').forEach(p => {
      const s = x.entSesion(p.tipo, { d: p.d });
      assert.ok(s.rondas >= 3 && s.nEj <= 9, `${p.tipo} ${dur}: ${s.nEj} x ${s.rondas}`);
      s.pasos.filter(q => q.k === 'pri').forEach(q => x.__ctx.__m.entMus(q.e)[0].forEach(m => (V[m] = (V[m] || 0) + 1)));
    });
    for (const m of ['cua', 'glu', 'abd', 'pec', 'del', 'dor', 'bic']) assert.ok(V[m] >= 3, `${dur} min: poco ${m} (${V[m] || 0})`);
  }
});

test('la versión más difícil es del mismo tipo y un nivel más', () => {
  const x = carga(),
    dif = x.__ctx.entMasDificil;
  let n = 0;
  for (const e of x.ENT_EJ) {
    const y = dif(e.id);
    if (!y) continue;
    n++;
    assert.ok(y.niv === e.niv + 1 && y.pat[0] === e.pat[0] && !y.mat, e.id + ' → ' + y.id);
  }
  assert.ok(n > 25, 'pocas: ' + n);
});

test('los ejercicios con mancuerna van rotando: no son base y hay hombro cada semana', () => {
  const vistos = new Set();
  for (const lun of ['2027-01-04', '2027-01-11', '2027-01-18']) {
    const x = carga({ entreno: { cfg: { dsem: [0, 2, 4], foco: 'full', niv: 1, dur: 20, mat: { manc: true }, desde: '2026-12-01', ini: '2027-01-04' }, hechos: [] } }, lun),
      L = x.entPlan(lun).flatMap(p => x.entSesion(p.tipo, { d: p.d }).pasos.filter(q => q.k === 'pri' && q.r === 1));
    assert.ok(L.every(q => !(q.fijo && x.entEj(q.e).mat)), 'un base lleva material');
    const M = L.map(q => q.e).filter(e => x.entEj(e).mat);
    assert.ok(M.some(e => x.entEj(e).pat.includes('hop')), lun + ': sin hombro con mancuerna');
    M.forEach(e => vistos.add(e));
  }
  assert.ok(vistos.size >= 7, [...vistos].join());
});
