// Pruebas de la sección Tareas: filas, aplazar, pasos y buscador. Con datos inventados y un Supabase de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pw, cloud, startApp } from './harness.mjs';
const skip = !pw && 'Playwright no está instalado';

test('Tareas: la fecha no repite el tramo, se aplaza al día elegido y se puede deshacer', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => {
      const T = (id, k, tm = '') => ({ id, title: 'Tarea ' + id, due: k === null ? '' : addD(TD(), k), tm, pr: 'Normal', area: 'Hogar', rep: '', done: false });
      S.tasks = [T('at', -3), T('ho', 0, '18:30'), T('ma', 1), T('se', 4), T('no', null)];
      view = 'tareas'; flt = 'pend'; grp = 'fecha'; render();
    });
    const wh = id => pg.locator(`.row:has([data-a="tt"][data-i="${id}"]) .when`).innerText();
    assert.equal(await wh('at'), 'Hace 3 d');
    assert.equal(await wh('ho'), '18:30');
    assert.equal(await wh('ma'), '');
    assert.equal(await wh('no'), '');
    assert.notEqual(await wh('se'), '');
    const due = () => pg.evaluate(() => dayDiff(S.tasks.find(t => t.id === 'ho').due));
    const abre = async () => { await pg.click('[data-a="tpp"][data-i="ho"]'); await pg.waitForSelector('.twhen'); };
    await abre(); await pg.click('.twhen [data-d]:last-child');
    assert.equal(await due(), 7);
    await pg.click('#toast button');
    assert.equal(await due(), 0);
    await abre();
    await pg.fill('#twd', await pg.evaluate(() => addD(TD(), 12))); await pg.click('.ov #ok');
    assert.equal(await due(), 12);
    // El lunes es siempre un lunes próximo y no repite otra opción.
    const D = await pg.evaluate(() => { taskWhen('at'); return [...document.querySelectorAll('.twhen [data-d]')].map(b => b.dataset.d); });
    assert.equal(new Set(D).size, D.length);
    assert.ok(D.every(d => d > new Date().toISOString().slice(0, 4)));
    if (D.length === 3) assert.equal(new Date(D[1] + 'T12:00').getDay(), 1);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('Tareas: pasos (añadir, marcar, avance) y al repetirse salen sin marcar', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => { S.tasks = [{ id: 'r', title: 'Repetida', due: TD(), pr: 'Normal', area: 'Hogar', rep: 'Semanal', done: false }]; view = 'tareas'; flt = 'pend'; grp = 'fecha'; render(); A.et('r'); });
    for (const x of ['uno', 'dos']) { await pg.fill('#fs1', x); await pg.press('#fs1', 'Enter'); }
    await pg.check('#fsl .stp:first-child .ck');
    await pg.fill('#fs1', 'tres'); await pg.click('.ov #ok'); // escrito sin pulsar +
    assert.deepEqual(await pg.evaluate(() => S.tasks[0].st.map(x => x.tx + (x.ok ? '✓' : ''))), ['uno✓', 'dos', 'tres']);
    assert.match(await pg.innerText('.tst'), /1 de 3/);
    await pg.evaluate(() => A.tt('r'));
    assert.deepEqual(await pg.evaluate(() => S.tasks[1].st.map(x => x.tx + (x.ok ? '✓' : ''))), ['uno', 'dos', 'tres']);
    await pg.evaluate(() => A.tt('r')); // desmarcada: la siguiente se quita y los pasos siguen
    assert.deepEqual(await pg.evaluate(() => [S.tasks.length, S.tasks[0].st.filter(x => x.ok).length]), [1, 1]);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('Tareas: pasos marcados en dos dispositivos a la vez se juntan', { skip, timeout: 60000 }, async () => {
  const st = cloud(), app = await startApp(st);
  const idle = pg => pg.waitForFunction(() => !pushT && !pushing && /Sincronizado/.test(syncTxt), null, { timeout: 20000 });
  try {
    const A1 = await app.open(), B1 = await app.open();
    await idle(A1); await idle(B1);
    await A1.evaluate(() => { S.tasks.push({ id: 'p', title: 'Con pasos', done: false, st: [{ id: '1', tx: 'uno' }, { id: '2', tx: 'dos' }] }); save(); }); await idle(A1);
    await B1.evaluate(() => pull()); await idle(B1);
    await A1.evaluate(() => { S.tasks.find(t => t.id === 'p').st[0].ok = true; save(); }); await idle(A1);
    await B1.evaluate(() => { const t = S.tasks.find(t => t.id === 'p'); t.st[1].ok = true; t.st.push({ id: '3', tx: 'tres' }); save(); }); await idle(B1);
    await A1.evaluate(() => pull()); await idle(A1);
    const ver = L => L.find(t => t.id === 'p').st.map(x => x.tx + (x.ok ? '✓' : '')).join();
    assert.equal(ver(st.db.ldb_state[0].data.tasks), 'uno✓,dos✓,tres');
    assert.equal(ver(await A1.evaluate(() => S.tasks)), 'uno✓,dos✓,tres');
  } finally { await app.close(); }
});

test('Tareas: el buscador encuentra por título, nota o paso, también las completadas', { skip, timeout: 60000 }, async () => {
  const app = await startApp(cloud());
  try {
    const pg = await app.open();
    await pg.evaluate(() => {
      const T = (id, title, x) => ({ id, title, due: '', pr: 'Normal', area: 'Hogar', rep: '', done: false, ...x });
      S.tasks = [T('a', 'Pintar salón'), T('b', 'Otra', { notes: [{ id: 'n', at: TD(), tx: 'Elegir el color del salon' }] }), T('c', 'Tercera', { st: [{ id: 's', tx: 'medir salón' }] }), T('d', 'Barrer el salón', { done: true, doneAt: addD(TD(), -40) }), T('e', 'Nada que ver')];
      view = 'tareas'; flt = 'pend'; grp = 'area'; render();
    });
    const ids = () => pg.evaluate(() => [...document.querySelectorAll('#tklist .ck')].map(x => x.dataset.i).sort().join(''));
    assert.equal(await ids(), 'abce');
    await pg.locator('#tkq').pressSequentially('salon'); // sin tildes y sin perder el foco
    assert.equal(await ids(), 'abcd');
    assert.equal(await pg.evaluate(() => document.activeElement.id), 'tkq');
    await pg.fill('#tkq', 'zzz');
    assert.match(await pg.innerText('#tklist'), /Ninguna tarea con eso/);
    await pg.fill('#tkq', '');
    assert.equal(await ids(), 'abce');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
