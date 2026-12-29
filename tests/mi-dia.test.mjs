// «Lo próximo» de Mi día: solo lo de las dos próximas semanas (documentos, un mes), lo atrasado y los mantenimientos pasados de km.
// Datos inventados. Necesita Playwright.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';

test('Lo próximo: solo las dos próximas semanas', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const L = await pg.evaluate(() => {
      const d = n => addD(TD(), n);
      S.pets = [{ id: 'p', n: 'Prueba', vac: [[-3, 'V atrasada'], [14, 'V 14'], [15, 'V 15']].map(([n, t]) => ({ id: t, n: t, d: d(-300), nx: d(n) })), med: [] }];
      S.docs = [[10, 'Doc 10'], [22, 'Doc 22'], [31, 'Doc 31']].map(([n, t]) => ({ id: t, name: t, cat: 'Otros', exp: d(n) }));
      carNext = () => [
        { k: 'mt', n: 'M 22', lvl: 'er', d: d(22), pill: '22 días', s: { kL: null } },
        { k: 'mt', n: 'M km', lvl: 'er', d: d(60), pill: 'Pasado 100 km', s: { kL: -100 } }
      ];
      S.car = S.car || {};
      document.body.insertAdjacentHTML('beforeend', '<div id="t"></div>');
      document.querySelector('#t').innerHTML = vDia();
      return [...document.querySelectorAll('#t .dimp .tt')].map(x => x.textContent);
    });
    assert.deepEqual(L.sort(), ['Doc 10', 'Doc 22', 'M km', 'V 14', 'V atrasada']);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('Mascotas: lo mismo en fechas cercanas sale en un solo aviso', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const L = await pg.evaluate(() => {
      const d = n => addD(TD(), n),
        m = (n, V) => ({ id: n, n, med: [], vac: V.map(([t, x]) => ({ id: n + t, n: t, d: d(-300), nx: d(x) })) });
      S.pets = [m('Uno', [['Rabia', 9], ['Interna', 5], ['Anual', -10]]), m('Dos', [['rabia', 7], ['Interna', 200], ['Anual', 10]])];
      return petWarn().map(o => [dayDiff(o.d), o.t]);
    });
    // Rabia, juntas con la fecha más próxima; Interna, solo la que falta; Anual, a 20 días una de otra, por separado.
    assert.deepEqual(L, [[-10, 'Anual · Uno'], [5, 'Interna · Uno'], [7, 'rabia · Uno y Dos'], [10, 'Anual · Dos']]);
  } finally {
    await app.close();
  }
});

test('Mascotas: al apuntar algo a una, pregunta por las demás de su pestaña', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => {
      const nueva = (i, sp) => ({ id: i, n: i, sp, vac: [{ id: 'v' + i, n: 'Rabia', d: addD(TD(), -360), nx: addD(TD(), 5) }], med: [] });
      S.pets = [nueva('Uno', 'gato'), nueva('Dos', 'gato'), nueva('Ave', 'ave')];
      petSel = 'Uno';
      view = 'mascotas';
      render();
      petVacForm(S.pets[0].vac[0]);
    });
    const vac = () => pg.evaluate(() => S.pets.map(p => p.vac.length)),
      med = () => pg.evaluate(() => S.pets.map(p => p.med.length));
    await pg.click('#fdone'); // «Ya está puesta la siguiente»
    await pg.click('.dlg #ok');
    assert.match(await pg.locator('.dlg').innerText(), /¿También a Dos\?/);
    assert.deepEqual(await vac(), [2, 1, 1]);
    await pg.click('.dlg #ok');
    assert.deepEqual(await vac(), [2, 2, 1]);
    assert.deepEqual(await pg.evaluate(() => petWarn().map(o => o.t)), ['Rabia · Ave']);
    const ig = await pg.evaluate(() => S.pets.slice(0, 2).map(p => [p.vac[1].n, p.vac[1].d, p.vac[1].nx, p.vac[1].id]));
    assert.deepEqual(ig[0].slice(0, 3), ig[1].slice(0, 3));
    assert.notEqual(ig[0][3], ig[1][3]);
    // En el historial, con «No» se queda solo en una; si la otra ya lo tiene, no pregunta.
    await pg.evaluate(() => petMedForm(null));
    await pg.fill('#pm1', 'Revisión');
    await pg.click('.dlg #ok');
    await pg.click('.dlg [data-close]');
    assert.deepEqual(await med(), [1, 0, 0]);
    await pg.evaluate(() => ((petSel = 'Dos'), petMedForm(null)));
    await pg.fill('#pm1', 'Revisión');
    await pg.click('.dlg #ok');
    assert.equal(await pg.locator('.ov').count(), 0);
    assert.deepEqual(await med(), [1, 1, 0]);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('Lo próximo: en grupos, con lo próximo recortado', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const ver = () =>
      pg.$$eval('.dimp .tsep, .dimp .row .tt', L => L.map(x => (x.classList.contains('tsep') ? '# ' + x.textContent.trim().split(' ·')[0] : x.textContent)));
    await pg.evaluate(() => {
      const T = (title, n, x) => ({ id: title, title, due: n === '' ? '' : addD(TD(), n), tm: '', pr: 'Normal', area: 'Hogar', rep: '', done: false, ...x });
      S.tasks = [T('Tarde', -2), T('Ahora', 0, { tm: '18:30' }), T('Mañana', 1), T('Dentista', 5, { tm: '17:00' }), T('Lunes', 3), ...[2, 3, 4, 5, 6].map(n => T('Cumple ' + n, n, { area: 'Cumpleaños' }))];
      view = 'dia';
      render();
    });
    assert.deepEqual(await ver(), ['# Atrasado', 'Tarde', '# Hoy', 'Ahora', '# Próximamente', 'Mañana', 'Cumple 2', 'Cumple 3', 'Cumple 4']);
    // En «Próximos 7 días» no se repite el día: solo la hora.
    assert.deepEqual(await pg.$$eval('.cup .when', L => L.map(x => x.textContent)), ['17:00']);
    await pg.click('.dimp [data-a="xp"]');
    assert.equal((await ver()).length, 11);
    await pg.click('.dimp [data-a="tahoy"]');
    assert.deepEqual((await ver()).slice(0, 3), ['# Hoy', 'Tarde', 'Ahora']);
    await pg.evaluate(() => ((S.tasks = []), render()));
    assert.match(await pg.locator('.dimp').innerText(), /Nada urgente en las próximas dos semanas/);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('Lo próximo: el entreno que toca hoy, hasta que se hace', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const ver = (dias, hechos = []) =>
      pg.evaluate(
        ([dias, hechos]) => {
          S.tasks = [];
          const w = entDow(TD());
          S.entreno = dias ? { cfg: { dsem: dias.map(n => (w + n) % 7), dur: 20, desde: TD() }, hechos: hechos.map(tipo => ({ id: 'h', tipo, d: TD(), at: TD(), seg: 1200, ok: true })) } : undefined;
          view = 'dia';
          render();
          return document.querySelector('.dimp').innerText.replace(/\s+/g, ' ');
        },
        [dias, hechos]
      );
    assert.match(await ver(null), /Nada urgente/); // sin plan no sale
    assert.match(await ver([0]), /Hoy · 1 .+ 20 min · Entreno de hoy Empezar/i);
    const tipo = (await pg.locator('.dimp [data-a="entgo"]').getAttribute('data-i')).split('|')[0];
    assert.doesNotMatch(await ver([0], [tipo]), /Entreno/); // ya hecho
    assert.doesNotMatch(await ver([1]), /Entreno/); // hoy no toca
    await ver([0]);
    await pg.click('.dimp [data-a="entgo"]');
    await pg.waitForFunction(() => !!entRunLeer(), null, { timeout: 5000 });
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('Lo próximo: posponer el entreno de hoy a otro día de la semana', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.waitForFunction(() => !pushT && !pushing && /Sincronizado/.test(syncTxt), null, { timeout: 20000 }); // que termine de abrir
    // Martes, con plan de martes y sábado.
    await pg.clock.setFixedTime(new Date('2026-12-29T10:00:00'));
    await pg.evaluate(() => {
      S.entreno = { cfg: { dsem: [1, 5], dur: 20, desde: '2026-12-01' }, hechos: [], cej: { '2026-12-29': { sentadilla: 'puente' } } };
      view = 'dia';
      render();
    });
    const n = () => pg.locator('.dimp [data-a="entgo"]').count();
    await pg.click('.dimp [data-a="entmov"]');
    assert.deepEqual(await pg.$$eval('.twhen .btn', L => L.map(b => b.firstChild.textContent)), ['Mañana', 'Jueves', 'Viernes', 'Domingo']);
    await pg.click('.twhen [data-d="2026-12-31"]');
    assert.equal(await n(), 0);
    assert.deepEqual(await pg.evaluate(() => [S.entreno.mov, S.entreno.cej, S.entreno.cfg.dsem]), [{ '2026-12-29': '2026-12-31' }, { '2026-12-31': { sentadilla: 'puente' } }, [1, 5]]);
    await pg.click('#toast button');
    assert.equal(await n(), 1);
    assert.deepEqual(await pg.evaluate(() => S.entreno.mov), {});
    // Movido al jueves, ese día vuelve a salir; y desde Entreno se puede mover otra vez.
    await pg.evaluate(() => entMover('2026-12-29', '2026-12-29', '2026-12-31'));
    await pg.evaluate(() => A.entirse());
    assert.equal(await pg.locator('.enthero [data-a="entmov"]').getAttribute('data-i'), '2026-12-31');
    await pg.clock.setFixedTime(new Date('2026-12-31T10:00:00'));
    await pg.evaluate(() => A.go('dia'));
    assert.equal(await n(), 1);
    // Cambiar la rutina de un entreno pospuesto se guarda en su día del plan.
    await pg.evaluate(() => A.entcam('2026-12-31', { value: 'FC' }));
    assert.deepEqual(await pg.evaluate(() => S.entreno.cam), { '2026-12-29': 'FC' });
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});

test('La pesada sale en Mi día cuando toca y se quita al apuntarla', { skip: !pw && 'Playwright no está instalado', timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    const ver = (dias, cada) =>
      pg.evaluate(
        ([n, c]) => {
          S.nutri = { peso: n === null ? [] : [{ id: 'a', d: addD(TD(), -n), kg: 60 }], pesoCada: c };
          view = 'dia';
          render();
          return document.querySelectorAll('.dimp [data-a="nupeso"]').length;
        },
        [dias, cada]
      );
    assert.equal(await ver(6, 7), 0); // toca mañana
    assert.equal(await ver(30, 0), 0); // sin fecha
    assert.equal(await ver(null, 7), 0); // sin pesadas
    assert.equal(await ver(9, 7), 1); // atrasada
    assert.equal(await ver(7, 7), 1); // toca hoy
    if (process.env.CAPTURA) await pg.screenshot({ path: process.env.CAPTURA });
    await pg.click('.dimp [data-a="nupesoir"]');
    assert.equal(await pg.evaluate(() => view + ckTab), 'comidaskcal');
    await pg.evaluate(() => A.go('dia'));
    await pg.click('.dimp [data-a="nupeso"]');
    await pg.fill('#pk', '61');
    await pg.click('.dlg #ok');
    assert.equal(await pg.locator('.dimp [data-a="nupeso"]').count(), 0);
    assert.deepEqual(app.errs, []);
  } finally {
    await app.close();
  }
});
