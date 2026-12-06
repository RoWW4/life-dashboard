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
  a: ['Viable', 'var(--ok)'],
  d: ['Difícil', '#f08c3a'],
  i: ['No sale', 'var(--er)']
};
const VIVC = '#5bb8a6';
const eur0 = n => eur(Math.round(n || 0)).replace(/,00(?=\s?€)/, '');
const vivR = () => {
  const v = S.viv && typeof S.viv === 'object' ? S.viv : {};
  return { at: v.at || '', nov: v.nov, items: Array.isArray(v.items) ? v.items : [] };
};
const vivPct = n => (n || n === 0 ? String(Math.round(n * 10) / 10).replace('.', ',') + '%' : '');
const vivMail = m =>
  m && m.to ? `mailto:${encodeURIComponent(m.to)}?subject=${encodeURIComponent(m.s || '')}&body=${encodeURIComponent(m.b || '')}` : '';
/* Nueva: apareció en los últimos 3 días. */
const vivNew = x => x.alta && dayDiff(x.alta) >= -3;
/* Lo próximo de una oportunidad: texto y, si tiene fecha, cuánto falta. */
const vivSig = x =>
  x.sig && x.sig.t
    ? `<div class="vvsig">${I('calendar-clock', 'sm')}<span>${esc(vivCap(x.sig.t))}</span>${x.sig.d ? `<span class="chip ${dayDiff(x.sig.d) <= 0 ? 'wa' : ''}">${dayDiff(x.sig.d) === 0 ? 'Hoy' : fdc(x.sig.d)}</span>` : ''}</div>`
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
/* Color de cada cifra: el banco, con su norma general (hasta 35% bien, hasta 40% justo); el bolsillo, hasta 40% bien y
   hasta 50% justo; el ahorro, el que diga la búsqueda (ce). */
const VIV_TC = { ok: 'var(--ok)', wa: 'var(--wa)', er: 'var(--er)' };
const vivLv = (n, a, b) => (n == null || n === '' ? '' : +n <= a ? 'ok' : +n <= b ? 'wa' : 'er');
/* Primera letra en mayúscula (los textos de la búsqueda a veces empiezan en minúscula). */
const vivCap = s => (s ? String(s).charAt(0).toUpperCase() + String(s).slice(1) : '');
/* La zona sin «El Puerto» delante: todo es de El Puerto. «El Puerto (ubicación por confirmar)» → «Ubicación por confirmar». */
const vivZ = z =>
  vivCap(
    String(z || '')
      .replace(/^\s*El Puerto( de Santa Mar[ií]a)?\s*/i, '')
      .replace(/^\((.*)\)$/, '$1')
      .replace(/^[,·:-]\s*/, '')
      .trim()
  );
/* Desglose del coste (des: [{k, p, v}], lo pone la búsqueda). k: iva, ajd, itp, gas u otro texto. */
const VIV_D = {
  iva: ['IVA', 'Impuesto de la vivienda nueva: 10%, o 4% en algunas VPO', '#f0b429'],
  ajd: ['Impuesto de la escritura', 'AJD: se paga a la Junta al firmar ante notario', '#f08c3a'],
  itp: ['Impuesto de transmisión', 'ITP: en pisos de segunda mano, en lugar del IVA', '#f0b429'],
  gas: ['Notaría, registro, gestoría y tasación', 'Aproximado: depende de cada caso', '#a37cf0']
};
const vivPart = (t, v, c, e) => `<li style="--dc:${c}"><span><b>${t}</b>${e ? `<em>${e}</em>` : ''}</span><b>${v}</b></li>`;
function vivCoste(x) {
  if (!x.pr || !x.tot) return '';
  const des = (Array.isArray(x.des) ? x.des : []).filter(d => d && +d.v > 0),
    resto = Math.max(0, x.tot - x.pr - des.reduce((a, d) => a + +d.v, 0)),
    L = des.map(d => {
      const D = VIV_D[d.k] || [vivCap(d.k), '', '#8b95a7'];
      return { t: D[0] + (d.p ? ` (${String(d.p).replace('.', ',')}%)` : ''), e: D[1], c: D[2], v: +d.v };
    });
  // Sin desglose de la búsqueda: los gastos de la firma son 1.500 € (lo que usa la búsqueda) y el resto, impuestos.
  if (!des.length) {
    const tx = x.tot - x.pr;
    if (tx > 1500)
      L.push(
        { t: 'Impuestos', e: 'IVA (o ITP en segunda mano) y el de la escritura', c: '#f0b429', v: tx - 1500 },
        { t: VIV_D.gas[0], e: VIV_D.gas[1], c: VIV_D.gas[2], v: 1500 }
      );
    else L.push({ t: 'Impuestos y gastos', e: 'IVA o ITP, escritura, notaría…', c: '#f08c3a', v: tx });
  } else if (resto > 50) L.push({ t: 'Otros gastos', e: '', c: '#8b95a7', v: resto });
  const pct = v => ((v / x.tot) * 100).toFixed(1) + '%',
    bar = `<div class="vvbar"><i style="width:${pct(x.pr)};--dc:${VIVC}"></i>${L.map(l => `<i style="width:${pct(l.v)};--dc:${l.c}"></i>`).join('')}</div>`;
  let pay = '';
  if (x.hip && x.ent) {
    const bp = Math.round((x.hip / x.pr) * 100);
    pay = `<div class="dh vvdh">${I('hand-coins', 'sm')} Cómo lo pagarías</div>
    <div class="vvbar"><i style="width:${pct(x.hip)};--dc:#3d9df5"></i><i style="width:${pct(x.ent)};--dc:${VIV_TC[x.ce] || 'var(--ok)'}"></i></div>
    <ul class="vvdl">${vivPart('Te presta el banco', '≈ ' + eur0(x.hip), '#3d9df5', `El ${bp}% del precio${bp > 80 ? ', con el aval de la Junta' : ''}`)}${vivPart(
      'Pones tú de tus ahorros',
      '≈ ' + eur0(x.ent),
      VIV_TC[x.ce] || 'var(--ok)',
      `El ${100 - bp}% del precio, más impuestos y gastos`
    )}</ul>`;
  }
  return `<div class="vvbox"><div class="dh vvdh">${I('receipt', 'sm')} Cuánto cuesta de verdad</div>${bar}
  <ul class="vvdl">${vivPart('Precio de la vivienda', eur0(x.pr), VIVC, x.pc ? 'Confirmado' : 'Sin confirmar')}${L.map(l => vivPart(l.t, '≈ ' + eur0(l.v), l.c, l.e)).join('')}</ul>
  <div class="vvtot"><span>Coste total</span><b>≈ ${eur0(x.tot)}</b></div>${pay}</div>`;
}
/* Cuánto de tu sueldo: barra hasta el 60%, con la raya del límite. */
const vivGauge = (t, n, lim, e) => {
  const c = VIV_TC[vivLv(n, lim, lim + 5)] || 'var(--mu)';
  return `<div class="vvga" style="--gc:${c}"><div class="vvgt"><span>${t}</span><b>${vivPct(n)}</b></div><div class="vvgb"><i style="width:${Math.min(100, (n / 60) * 100)}%"></i><s style="left:${(lim / 60) * 100}%"></s></div><em>${e}</em></div>`;
};
function vivCard(x, sinSig) {
  // «Viable» va en naranja hasta que el trato avanza (paso 3: solicitud hecha o visita); entonces, en verde.
  const V0 = VIV_V[x.v] || ['Sin valorar', 'var(--mu)'],
    V = (x.v === 'v' || x.v === 'a') && (+x.paso || 0) < 3 ? [V0[0], 'var(--wa)'] : V0,
    pills = [
      x.dor ? ['bed', esc(x.dor) + (/^1$/.test(x.dor) ? ' dormitorio' : ' dormitorios')] : '',
      x.m2 ? ['move-horizontal', esc(String(x.m2).replace(/\s*m²/, '')) + ' m²'] : '',
      x.ga ? ['car', esc(vivCap(String(x.ga).replace(/^\s*con\s+/i, '')))] : '',
      vivZ(x.z) ? ['map-pin', esc(vivZ(x.z))] : ''
    ].filter(Boolean),
    F = [
      ['Disponibilidad', x.disp ? esc(vivCap(x.disp)) : ''],
      ['De dónde sale el precio', x.pf ? esc(vivCap(x.pf)) : ''],
      ['Promotora', x.prom ? esc(x.prom) : ''],
      ['Comprobado', x.ver ? rel(x.ver) : '']
    ].filter(f => f[1]),
    sueldo =
      x.ban || x.bol
        ? `<div class="vvbox"><div class="dh vvdh">${I('wallet', 'sm')} Cuánto de tu sueldo</div>${x.ban ? vivGauge('Lo que mira el banco', x.ban, 35, 'Los bancos aceptan hasta el 35% (la raya).') : ''}${
            x.bol ? vivGauge('Tu bolsillo', x.bol, 45, 'Cuota más tus pagos de cada mes.') : ''
          }</div>`
        : '',
    det = (F.length ? `<dl class="vvf">${F.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : '') + vivHist(x);
  return `<div class="card vvc" style="--vc:${V[1]}"><div class="vvt"><span class="vvv">${V[0]}</span><span class="vvty">${esc(x.t || '')}</span>${vivNew(x) ? '<span class="vvnw">Nueva</span>' : ''}</div>
  <div class="vvn">${esc(x.n)}</div>
  ${pills.length ? `<div class="vvpl">${pills.map(([i, t]) => `<span>${I(i, 'sm')}${t}</span>`).join('')}</div>` : ''}
  <div class="vvhero"><div><span>Precio de la vivienda</span><b>${x.pr ? eur0(x.pr) : 'Sin precio'}</b>${x.pr ? (x.pc ? `<i class="vvok">${I('check', 'sm')}Confirmado</i>` : '<i class="vvno">Sin confirmar</i>') : ''}</div><div class="vvreal"><span>Total real</span><b>${x.tot ? '≈ ' + eur0(x.tot) : '—'}</b>${x.tot ? '' : '<i class="vves">Sin calcular todavía</i>'}${x.tot && x.pr ? `<i class="vves">+ ${eur0(x.tot - x.pr)} de impuestos y gastos</i>` : ''}</div></div>
  ${x.cuo ? `<div class="vvcuo">${I('calendar-days', 'sm')}<span>Cuota al mes</span><b>≈ ${eur0(x.cuo)}</b><em>estimada</em></div>` : ''}
  ${x.vm ? `<div class="vvm">${esc(vivCap(x.vm))}</div>` : ''}
  ${vivStep(x)}${sinSig ? '' : vivSig(x)}
  <details class="vvmas"><summary><span>Ver desglose, sueldo e historial</span>${I('chevron-down', 'sm')}</summary>${vivCoste(x)}${sueldo}${x.cuo ? '<div class="mu vvest">≈ Estimado con hipoteca a 30 años al 3%.</div>' : ''}${det ? `<div class="vvbox">${det}</div>` : ''}</details>${vivBtns(x)}</div>`;
}
/* En qué punto va (paso: 0 encontrada, 1 pedida información, 2 con respuesta, 3 solicitada o visitada, 4 decidida). */
const VIV_P = ['Encontrada', 'Pedida info', 'Respuesta', 'Solicitud', 'Decisión'];
const vivStep = x => {
  const p = Math.max(0, Math.min(4, +x.paso || 0));
  return `<ol class="vvst" aria-label="En qué punto va: ${VIV_P[p]}">${VIV_P.map((t, i) => `<li class="${i < p ? 'done' : i === p ? 'on' : ''}"><i>${i < p ? I('check', 'sm') : i + 1}</i><span>${t}</span></li>`).join('')}</ol>`;
};
/* Guía para la primera compra: qué mirar. */
const VIV_GUIA = [
  ['tag', 'El precio', 'Mira si es con o sin IVA y si el garaje y el trastero van incluidos o se pagan aparte.'],
  [
    'receipt',
    'Los impuestos',
    'En vivienda nueva: IVA (10%, o 4% en algunas VPO) y el impuesto de la escritura. En segunda mano, en lugar del IVA, el ITP.'
  ],
  [
    'file-text',
    'Los gastos de la firma',
    'Notaría, registro, gestoría y tasación. Aquí se calculan con 1.500 €; te lo confirma el banco o la gestoría.'
  ],
  [
    'piggy-bank',
    'Lo que pones tú',
    'El banco no presta el 100%: suele prestar el 80%, y con el aval de la Junta hasta el 95%. El resto y todos los impuestos y gastos salen de tus ahorros. Conviene que te quede un colchón.'
  ],
  ['wallet', 'La cuota', 'Los bancos piden que la cuota no pase del 35% de tu sueldo.'],
  [
    'calendar-days',
    'Los pagos durante la obra',
    'En obra nueva la promotora suele pedir una reserva y pagos a cuenta antes de la entrega. Pregunta el calendario de pagos.'
  ],
  [
    'shield-check',
    'Si es VPO',
    'Tiene requisitos (ingresos, estar inscrita en el registro, no tener otra vivienda) y no se puede vender libremente durante años.'
  ]
];
const vivGuia = () =>
  `<details class="card vvgu"><summary>${tile('book-open', VIVC)}<span class="g"><span class="tt">Primera compra: qué mirar</span><em class="mu">Lo importante, explicado fácil</em></span>${I('chevron-down', 'sm')}</summary><ol>${VIV_GUIA.map(
    ([i, t, e]) => `<li>${I(i, 'sm')}<span><b>${t}</b>${e}</span></li>`
  ).join('')}</ol></details>`;
/* Próximas y descartadas: filas sencillas. */
const vivRow = x =>
  `<div class="row vvr">${tile(x.g === 'prox' ? 'telescope' : 'x', x.g === 'prox' ? VIVC : 'var(--er)')}<span class="g"><span class="tt">${esc(x.n)}</span><em class="mu">${esc(
    x.g === 'desc' || x.g === 'act'
      ? vivCap(x.md || x.vm) || (x.v === 'd' || x.v === 'i' ? 'No sale con tus números' : 'Descartada')
      : [vivCap(x.disp), vivZ(x.z)].filter(Boolean).join(' · ')
  )}</em>${x.g === 'prox' && x.sig && x.sig.t ? `<em class="vvq">${I('arrow-right', 'sm')} ${esc(vivCap(x.sig.t))}</em>` : ''}</span>${x.pr ? `<b class="vvrp">${eur0(x.pr)}</b>` : ''}${
    x.url
      ? `<a class="ib" href="${esc(x.url)}" target="_blank" rel="noopener noreferrer" aria-label="Ver noticia de ${esc(x.n)}">${I('external-link')}</a>`
      : ''
  }</div>`;
function vViv() {
  const D = vivR(),
    // Las que no salen (difícil o inviable) van a descartadas aunque la búsqueda las deje en estudio.
    fase = x => ((x.g || 'act') === 'act' && (x.v === 'd' || x.v === 'i') ? 'desc' : x.g || 'act'),
    G = k => D.items.filter(x => fase(x) === k),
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
        ? `<div class="vvnext">${I('calendar-clock', 'sm')}<span><b>Te toca:</b> ${esc(vivCap(sig.sig.t))}</span>${sig.sig.d ? `<span class="chip ${dayDiff(sig.sig.d) <= 0 ? 'wa' : ''}">${fdc(sig.sig.d)}</span>` : ''}</div>`
        : ''
    }`;
  let body;
  if (!D.items.length)
    body = `<div class="card">${empty('Aún no hay nada. Cuando la búsqueda diaria encuentre algo, aparecerá aquí.')}</div>`;
  else if (vivTab === 'act')
    body = act.length
      ? `<div class="grid vvg">${act.map(x => vivCard(x, x === sig)).join('')}</div>${vivGuia()}`
      : `<div class="card">${empty('Nada en estudio ahora mismo.')}</div>${vivGuia()}`;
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
