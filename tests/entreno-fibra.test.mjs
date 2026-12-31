// Pruebas de los entrenos con Fibra (js/entreno-fibra.js). Sin navegador ni conexión, con datos inventados.
// Ejecutar: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function carga(S = {}, hoy = '2026-12-23') {
  const ctx = { S, TD: () => hoy, console, I: () => '' };
  vm.createContext(ctx);
  for (const f of ['dibujo', 'datos', 'musculos', 'fibra']) vm.runInContext(readFileSync(`js/entreno-${f}.js`, 'utf8'), ctx, { filename: f });
  vm.runInContext('globalThis.__x = { ENT_EJ, ENT_FIB, ENT_FR, ENT_R, ENT_MON, ENT_M, entMus, entEj, entGom, entGomTxt, entKgTxt, entFibOn, entFibSesion, entSemana, entSesion, entMaterial, entZonasDe, ENT_MOVI, ENT_MZ, entRutHTML, edEncuadre, edPose, edEn, edSvg };', ctx);
  return ctx.__x;
}

test('cada ejercicio con Fibra tiene sus datos y un dibujo con gomas', () => {
  const x = carga();
  assert.equal(new Set(x.ENT_FIB.map(e => e.id)).size, x.ENT_FIB.length);
  for (const e of x.ENT_FIB) {
    assert.ok(e.id.startsWith('fb-') && e.n && e.c && e.ini && e.ojo && e.g.length && x.ENT_MON[e.mon] && e.gom >= 1 && e.br >= 1, e.id);
    const mus = x.entMus(e.id).flat();
    assert.ok(mus.length && mus.every(m => x.ENT_M[m]), 'músculos de ' + e.id);
    assert.ok(!/filamento/i.test(JSON.stringify(e)), e.id);
    for (const ms of [0, e.ms / 4, e.ms / 2])
      for (const mini of [false, true]) {
        const svg = x.edSvg(x.edEn(e, ms), { ...e.op, mini });
        assert.ok(svg.includes('#e8590c') && !/NaN|undefined/.test(svg), 'dibujo de ' + e.id);
      }
    for (const P of e.k.filter(k => k.v === 's')) {
      const p = x.edPose(P);
      for (const [n, r, s] of [['an', p.sL, -1], ['af', p.sR, -1], ['ln', p.hL, 1], ['lf', p.hR, 1]]) {
        const [m, f] = p[n],
          u = [m[0] - r[0], m[1] - r[1]],
          v = [f[0] - m[0], f[1] - m[1]],
          a = (s * Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180) / Math.PI;
        assert.ok(a > -12 || a < -160, `${e.id}: ${n} doblado al revés (${Math.round(a)}°)`);
      }
    }
  }
});

test('los ejercicios con Fibra no entran en las rutinas de siempre', () => {
  const x = carga();
  assert.ok(!x.ENT_EJ.some(e => e.fib));
  for (const t of ['FA', 'FB', 'PG']) assert.ok(x.entSesion(t, { d: '2026-12-23' }).pasos.every(p => !p.e || !x.entEj(p.e).fib));
});

test('cada rutina con Fibra se ajusta al tiempo, con las series seguidas', () => {
  const x = carga();
  for (const k of Object.keys(x.ENT_FR))
    for (const dur of [15, 20, 30, 40]) {
      const s = x.entFibSesion(k, dur),
        pri = s.pasos.filter(p => p.k === 'pri');
      assert.ok(Math.abs(s.min - dur) <= 4, `${k} ${dur} min dura ${s.min}`);
      assert.equal(pri.length, s.ns);
      const orden = pri.map(p => p.e).filter((e, i, L) => e !== L[i - 1]);
      assert.equal(orden.length, s.nEj);
      assert.ok(s.pasos.every(p => x.entEj(p.e) && p.s > 0));
    }
});

test('las rutinas usan solo la plataforma, menos la de puerta, y las full body son completas', () => {
  const x = carga(),
    zonas = L => new Set(L.flatMap(y => y.e.g));
  for (const k of Object.keys(x.ENT_FR)) assert.equal(x.entFibSesion(k, 40).L.some(y => y.e.mon[0] === 'P'), k === 'FPU', k);
  for (const k of ['FFA', 'FFB', 'FFC']) {
    for (const [dur, G] of [[15, ['pier', 'glu', 'esp', 'pecho', 'bra']], [20, ['pier', 'glu', 'esp', 'pecho', 'bra', 'core']], [30, ['pier', 'glu', 'esp', 'pecho', 'hom', 'bra', 'core']]]) {
      const z = zonas(x.entFibSesion(k, dur).L);
      for (const g of G) assert.ok(z.has(g), `${k} ${dur} min: falta ${g}`);
    }
    const mus = new Set(x.entFibSesion(k, 40).L.flatMap(y => x.entMus(y.e.id).flat()));
    for (const m of ['cua', 'glu', 'isq', 'dor', 'tra', 'pec', 'del', 'bic', 'tri', 'abd']) assert.ok(mus.has(m), `${k}: falta ${m}`);
  }
});

test('gomas: las de inicio, las guardadas y su equivalente en kilos', () => {
  const x = carga({ entreno: { gom: { 'fb-muerto': 5, 'fb-curl': 99 } } }),
    e = x.entEj('fb-muerto');
  assert.equal(x.entGom('fb-muerto'), 5);
  assert.equal(x.entGomTxt(e) + ' ' + x.entKgTxt(e), '5 gomas por brazo ≈ 50 kg');
  assert.equal(x.entGom('fb-curl'), 24);
  const l = x.entEj('fb-lateral');
  assert.equal(x.entGomTxt(l) + ' ' + x.entKgTxt(l), '1 goma por mano ≈ 5 kg');
});

test('un entreno con Fibra cuenta para el previsto de ese día, y se puede ocultar', () => {
  const S = { entreno: { cfg: { dsem: [0, 2, 4], desde: '2026-12-21' }, hechos: [{ id: 'a', d: '2026-12-23', tipo: 'FIB', fib: 'FFA', ok: true }] } };
  const x = carga(S);
  assert.equal(JSON.stringify(x.entSemana('2026-12-21').plan.map(p => p.est)), '["atras","ok","luego"]');
  assert.ok(x.entFibOn());
  S.entreno.cfg.mat = { fib: false };
  assert.ok(!x.entFibOn());
});

test('entreno libre con Fibra: ejercicios elegidos en su orden y zonas que faltan', () => {
  const x = carga(),
    ids = ['fb-curlrod', 'fb-sentadilla', 'fb-rumano1'],
    s = x.entFibSesion('LIB', 0, { ids, r: 2 });
  assert.equal(s.fib + s.nEj + s.ns, 'LIB36');
  assert.equal(s.mat.length, 0);
  assert.equal(x.entFibSesion('FPU', 30).mat.join(), 'Una puerta cerrada');
  assert.equal(JSON.stringify(s.L.map(y => y.e.id)), JSON.stringify(ids));
  assert.equal(x.entZonasDe(ids).falta.join(), 'esp,pecho,hom,core');
  assert.equal(x.entZonasDe(x.entFibSesion('FFA', 40).L.map(y => y.e.id)).falta.length, 0);
  assert.equal(x.entZonasDe(['sentadilla']).si.join(), 'pier,glu');
});

test('cada ejercicio dice qué movimiento es y su miniatura enseña el cuerpo entero', () => {
  const x = carga();
  for (const m of Object.keys(x.ENT_M)) assert.ok(x.ENT_MZ[m], 'zona de ' + m);
  for (const e of [...x.ENT_EJ.filter(e => e.fase.includes('pri')), ...x.ENT_FIB]) {
    assert.ok(x.ENT_MOVI[e.id], 'movimiento de ' + e.id);
    const [x0, y0, w, h] = x.edEncuadre(e, 1.13).split(' ').map(Number);
    assert.ok(Math.abs(w / h - 1.13) < 0.05, e.id);
    for (const P of e.k) {
      const p = x.edPose(P);
      for (const [a, b] of [p.sh, p.hip, ...p.ln, ...p.lf, ...p.an, ...p.af]) assert.ok(a > x0 && a < x0 + w && b > y0, e.id);
    }
  }
});

test('mapa de la rutina: series por zona y todos sus ejercicios', () => {
  const x = carga(),
    s = x.entFibSesion('FFA', 30),
    h = x.entRutHTML(s.L.map(y => ({ e: y.e.id, n: y.ns, t: '', i: y.e.id })));
  assert.equal(h.split('class="entejr"').length - 1, s.nEj);
  assert.ok(!/undefined|NaN/.test(h));
  assert.equal(h.split('data-a="entzona"').length - 1, 7);
});

test('ni las rutinas con Fibra ni las del plan llevan calentamiento o estiramientos', () => {
  const x = carga(),
    sin = s => assert.ok(!s.pasos.some(p => p.k === 'cal' || p.k === 'est'), s.n);
  for (const dur of [15, 20, 30, 40]) {
    for (const k of Object.keys(x.ENT_FR)) sin(x.entFibSesion(k, dur));
    for (const k of Object.keys(x.ENT_R)) sin(x.entSesion(k, { dur, d: '2026-12-23' }));
  }
});
