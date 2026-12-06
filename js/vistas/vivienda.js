'use strict';
/* Sección «Vivienda»: lo que encuentra la búsqueda diaria de vivienda (tarea programada). Solo se lee: los datos los
   escribe la búsqueda en S.viv = {at: hora de la última búsqueda, nov: novedades de esa búsqueda, items: [...]}.
   Cada oportunidad (items): id (P001…), n (nombre), t (tipo: VPO, Obra nueva, Cooperativa, Proyecto…), z (zona),
   pr (precio), dor (dormitorios, texto), m2 (texto), g (grupo: 'act' en estudio, 'prox' próxima, 'desc' descartada),
   v (veredicto: 'v' viable, 'a' ajustada, 'd' difícil, 'i' inviable), vm (el porqué, una frase), disp (disponibilidad),
   ent (necesitas ahorrado), ce (color de ese ahorro: 'ok' te llega con colchón, 'wa' justo, 'er' no te llega; lo pone
   la búsqueda), tot (coste total: precio, impuestos y gastos), hip (lo que te presta el banco), ga (garaje o trastero), cuo (cuota al mes),
   pc (true si el precio sale de una fuente; si no, es estimado) y pf (de dónde sale), ban (% que mira el banco),
   bol (% de tu bolsillo con lo de cada mes), paso (en qué punto va), sig {t, d} (lo próximo que te toca y para cuándo), h [{d, t}] (qué ha pasado),
   url (anuncio o noticia), mail {to, s, b} (correo ya redactado), prom (promotora), ver (última comprobación),
   alta (cuándo apareció), md (por qué se descartó).
   Aparte, en S.vivReg (fuera de viv, para que la búsqueda no lo pise): la inscripción en el registro de demandantes
   {alta, tipo, cad (caduca), ren (se puede renovar desde)}. Los datos se ponen en Supabase, no aquí. */
let vivTab = 'act';
const VIV_V = {
  v: ['Viable', 'var(--ok)'],
  a: ['Ajustada', 'var(--wa)'],
  d: ['Difícil', '#f08c3a'],
  i: ['No sale', 'var(--er)']
};
const VIVC = '#5bb8a6';
const eur0 = n => eur(Math.round(n || 0)).replace(/,00(?=\s?€)/, '');
const vivR = () => {
  const v = S.viv && typeof S.viv === 'object' ? S.viv : {};
  return { at: v.at || '', nov: v.nov, items: Array.isArray(v.items) ? v.items : [] };
};
const vivPct = n => (n || n === 0 ? String(Math.round(n * 10) / 10).replace('.', ',') + ' %' : '');
const vivMail = m =>
  m && m.to ? `mailto:${encodeURIComponent(m.to)}?subject=${encodeURIComponent(m.s || '')}&body=${encodeURIComponent(m.b || '')}` : '';
/* Nueva: apareció en los últimos 3 días. */
const vivNew = x => x.alta && dayDiff(x.alta) >= -3;
/* Lo próximo de una oportunidad: texto y, si tiene fecha, cuánto falta. */
const vivSig = x =>
  x.sig && x.sig.t
    ? `<div class="vvsig">${I('calendar-clock', 'sm')}<span>${esc(x.sig.t)}</span>${x.sig.d ? `<span class="chip ${dayDiff(x.sig.d) <= 0 ? 'wa' : ''}">${dayDiff(x.sig.d) === 0 ? 'Hoy' : fdc(x.sig.d)}</span>` : ''}</div>`
    : '';
const vivHist = x =>
  (x.h || []).length
    ? `<div class="dh">Qué ha pasado</div><ol class="vvh">${[...x.h]
        .sort((a, b) => b.d.localeCompare(a.d))
        .map(e => `<li><span class="mu">${fd(e.d)}</span>${esc(e.t)}</li>`)
        .join('')}</ol>`
    : '';
/* Marcar a mano en qué punto va: «Ya he escrito» (paso 1) y «Me han contestado» (paso 2). */
const vivPasoB = x => {
  const p = +x.paso || 0;
  return p < 2
    ? `<div class="vvb"><button class="btn sm ghost" data-a="vpaso" data-i="${esc(x.id)}:${p < 1 ? 1 : 2}">${I(p < 1 ? 'check' : 'inbox', 'sm')} ${p < 1 ? 'Ya he escrito' : 'Me han contestado'}</button></div>`
    : '';
};
const vivBtns = x => {
  const m = vivMail(x.mail);
  return (
    vivPasoB(x) +
    `<div class="vvb">${m ? `<a class="btn sm" href="${esc(m)}">${I('message-square', 'sm')} Escribir</a>` : ''}${x.url ? `<a class="btn sm ghost" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${I('external-link', 'sm')} Fuente</a>` : ''}</div>`
  );
};
/* Color de cada cifra: el banco, con su norma general (hasta 35 % bien, hasta 40 % justo); el bolsillo, hasta 40 % bien y
   hasta 50 % justo; el ahorro, el que diga la búsqueda (ce). */
const VIV_TC = { ok: 'var(--ok)', wa: 'var(--wa)', er: 'var(--er)' };
const vivLv = (n, a, b) => (n == null || n === '' ? '' : +n <= a ? 'ok' : +n <= b ? 'wa' : 'er');
function vivCard(x) {
  const V = VIV_V[x.v] || ['Sin valorar', 'var(--mu)'],
    K = [
      ['Necesitas ahorrado', x.ent ? '≈ ' + eur0(x.ent) : '', x.ce],
      ['Coste total', x.tot ? '≈ ' + eur0(x.tot) : '', ''],
      ['Te presta el banco', x.hip ? '≈ ' + eur0(x.hip) : '', '']
    ].filter(f => f[1]),
    F = [
      ['Lo que mira el banco', x.ban ? vivPct(x.ban) + '<em>de tu sueldo se iría en la cuota; los bancos aceptan hasta el 35 %</em>' : ''],
      ['Tu bolsillo', x.bol ? vivPct(x.bol) + '<em>de tu sueldo, contando la cuota y lo que pagas cada mes</em>' : ''],
      ['Precio', x.pr ? (x.pc ? 'Confirmado' : 'Sin confirmar') + (x.pf ? '<em>' + esc(x.pf) + '</em>' : '') : ''],
      ['Disponibilidad', x.disp ? esc(x.disp) : ''],
      ['Promotora', x.prom ? esc(x.prom) : ''],
      ['Comprobado', x.ver ? rel(x.ver) : '']
    ].filter(f => f[1]),
    det =
      (x.vm ? `<div class="vvm">${esc(x.vm)}</div>` : '') +
      (F.length ? `<dl class="vvf">${F.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : '') +
      vivHist(x);
  return `<div class="card vvc" style="--vc:${V[1]}"><div class="vvt"><span class="vvv">${V[0]}</span><span class="vvty">${esc(x.t || '')}</span>${vivNew(x) ? '<span class="vvnw">Nueva</span>' : ''}</div>
  <div class="vvn">${esc(x.n)}</div>
  <div class="mu">${[x.dor ? esc(x.dor) + ' dorm.' : '', x.m2 ? esc(x.m2) + ' m²' : '', x.ga ? esc(x.ga) : '', x.z ? esc(x.z) : ''].filter(Boolean).join(' · ')}</div>
  <div class="vvp"><div><b>${x.cuo ? '≈ ' + eur0(x.cuo) : '—'}</b><span>al mes (estimado)</span></div><div><b>${x.pr ? eur0(x.pr) : 'Sin precio'}</b><span>precio${x.pr ? (x.pc ? ' <i class="vvok">' + I('check', 'sm') + 'confirmado</i>' : ' <i class="vvno">sin confirmar</i>') : ''}</span></div></div>
  ${K.length ? `<div class="vvk3">${K.map(([k, v, c]) => `<div style="--tc:${VIV_TC[c] || 'var(--mu)'}"${c ? '' : ' class="vvnc"'}><b>${v}</b><span>${k}</span></div>`).join('')}</div><div class="mu vvest">≈ Estimado: impuestos y gastos incluidos, hipoteca a 30 años al 3 % con el aval de la Junta.</div>` : ''}
  ${vivStep(x)}${vivSig(x)}${det ? `<details class="vvdet"><summary>${I('chevron-down', 'sm')} Ver detalles</summary>${det}</details>` : ''}${vivBtns(x)}</div>`;
}
/* En qué punto va (paso: 0 encontrada, 1 pedida información, 2 con respuesta, 3 solicitada o visitada, 4 decidida). */
const VIV_P = ['Encontrada', 'Pedida info', 'Respuesta', 'Solicitud', 'Decisión'];
const vivStep = x => {
  const p = Math.max(0, Math.min(4, +x.paso || 0));
  return `<div class="vvst" aria-label="En qué punto va: ${VIV_P[p]}"><div class="vvsb">${VIV_P.map((_, i) => `<i class="${i <= p ? 'on' : ''}"></i>`).join('')}</div><span>Paso ${p + 1} de 5 · <b>${VIV_P[p]}</b></span></div>`;
};
/* Próximas y descartadas: filas sencillas. */
const vivRow = x =>
  `<div class="row vvr">${tile(x.g === 'desc' ? 'x' : 'telescope', x.g === 'desc' ? 'var(--er)' : VIVC)}<span class="g"><span class="tt">${esc(x.n)}</span><em class="mu">${esc(
    x.g === 'desc' ? x.md || 'Descartada' : [x.disp, x.z].filter(Boolean).join(' · ')
  )}</em>${x.g === 'prox' && x.sig && x.sig.t ? `<em class="vvq">${I('arrow-right', 'sm')} ${esc(x.sig.t)}</em>` : ''}</span>${x.pr ? `<b class="vvrp">${eur0(x.pr)}</b>` : ''}${
    x.url
      ? `<a class="ib" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="Ver noticia de ${esc(x.n)}">${I('external-link')}</a>`
      : ''
  }</div>`;
function vViv() {
  const D = vivR(),
    G = k => D.items.filter(x => (x.g || 'act') === k),
    ORD = { v: 0, a: 1, d: 2, i: 3 },
    act = G('act').sort((a, b) => (ORD[a.v] ?? 4) - (ORD[b.v] ?? 4) || (a.pr || 9e9) - (b.pr || 9e9)),
    prox = G('prox'),
    desc = G('desc').sort((a, b) => (b.ver || '').localeCompare(a.ver || '')),
    tabs = [
      ['act', 'En estudio', act.length],
      ['prox', 'Próximas', prox.length],
      ['desc', 'Descartadas', desc.length]
    ],
    // Lo que te toca: los pasos con fecha de las que están en estudio, lo más cercano primero.
    tod = act.filter(x => x.sig && x.sig.t).sort((a, b) => (a.sig.d || '9').localeCompare(b.sig.d || '9'));
  VIS.viv = [];
  const PH = {
      act: ['En estudio', 'search', '#3d9df5'],
      prox: ['Próximas', 'telescope', '#a37cf0'],
      desc: ['Descartadas', 'x', '#e5534b']
    },
    sig = tod[0],
    top = `<div class="vvph" role="tablist" aria-label="Vivienda">${tabs
      .map(
        ([k, , n]) =>
          `<button role="tab" aria-selected="${vivTab === k}" class="${vivTab === k ? 'on' : ''}" style="--c:${PH[k][2]}" data-a="vtab" data-i="${k}"><span class="vvpi">${I(PH[k][1], 'sm')}</span><b>${n}</b><span>${PH[k][0]}</span></button>`
      )
      .join('')}</div>${
      sig
        ? `<div class="vvnext">${I('calendar-clock', 'sm')}<span><b>Te toca:</b> ${esc(sig.sig.t)}</span>${sig.sig.d ? `<span class="chip ${dayDiff(sig.sig.d) <= 0 ? 'wa' : ''}">${fdc(sig.sig.d)}</span>` : ''}</div>`
        : ''
    }`;
  let body;
  if (!D.items.length)
    body = `<div class="card">${empty('Aún no hay nada. Cuando la búsqueda diaria encuentre algo, aparecerá aquí.')}</div>`;
  else if (vivTab === 'act')
    body = act.length
      ? `<div class="grid vvg">${act.map(vivCard).join('')}</div>`
      : `<div class="card">${empty('Nada en estudio ahora mismo.')}</div>`;
  else {
    const L = vivTab === 'prox' ? prox : desc;
    body = `<div class="card">${
      L.length
        ? (vivTab === 'prox' ? '<div class="mu" style="margin-bottom:4px">Anunciadas, aún no se pueden pedir.</div>' : '') +
          fold('viv-' + vivTab, L.map(vivRow), 8)
        : empty(vivTab === 'prox' ? 'No hay promociones anunciadas.' : 'No hay descartadas.')
    }</div>`;
  }
  const at = D.at
    ? `<div class="mu vvat">${I('refresh-cw', 'sm')} Última búsqueda ${rel(D.at.slice(0, 10))}${D.at.length > 10 ? ' a las ' + D.at.slice(11, 16) : ''}${D.nov != null ? ' · ' + (D.nov ? D.nov + (D.nov === 1 ? ' novedad' : ' novedades') : 'sin novedades') : ''}</div>`
    : '';
  const R = S.vivReg && typeof S.vivReg === 'object' ? S.vivReg : null,
    reg =
      R && R.alta
        ? `<div class="card vvreg">${tile('id-card', VIVC)}<span class="g"><span class="tt">Tu inscripción en el registro</span><em class="mu">${[
            R.tipo ? esc(R.tipo) : '',
            'desde el ' + fd(R.alta)
          ]
            .filter(Boolean)
            .join(' · ')}</em>${
            R.cad ? `<em class="mu">Caduca el ${fd(R.cad)}${R.ren ? ` · se puede renovar desde el ${fd(R.ren)}` : ''}</em>` : ''
          }</span>${R.cad ? `<span class="chip ${dayDiff(R.cad) < 0 ? 'er' : dayDiff(R.cad) <= 90 ? 'wa' : 'ok'}">${dayDiff(R.cad) < 0 ? 'Caducada' : 'Vigente'}</span>` : ''}</div>`
        : '';
  return `<div class="hdr"><div><h2>Vivienda</h2><div class="sub help">Lo que encuentra la búsqueda diaria de vivienda.</div></div></div>
  ${top}${body}${reg}${at}`;
}
