// Servicio «receta-enlace» (Supabase Edge Function): recibe { url } y devuelve el texto de la receta de ese enlace para que
// el panel (sección Menú → «Tus recetas») lo separe en ingredientes y pasos. Sin inteligencia artificial.
// - TikTok: la descripción del vídeo y, si los tiene, sus subtítulos automáticos (lo que se dice en el vídeo), de la propia
//   página del vídeo. (Su oEmbed público ya no trae la descripción.)
// - YouTube: la descripción del vídeo.
// - Webs de recetas: la receta ordenada que llevan dentro (schema.org «Recipe»), si la tienen; si no, su descripción.
// - Instagram: lo poco que deja ver sin sesión (a veces nada).
// Con { url, video: true, q } (solo TikTok) devuelve el propio vídeo, para elegir en el panel un fotograma como foto de la receta:
//   q 'hd' = la mejor calidad que haya (suele ser 1080p en H.265); si no, la normal (540p en H.264, se abre en cualquier móvil).
// Con { translate: texto } lo traduce del inglés al español (servicio gratuito MyMemory, con límite diario).
// Solo responde con la sesión del panel iniciada (verify_jwt y además una usuaria real). No guarda nada.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
// Como ordenador, TikTok da además las versiones en alta calidad del vídeo (bitrateInfo).
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

// Solo direcciones públicas normales: nada de IPs, «localhost», puertos raros ni otros protocolos.
function safe(raw: string): URL {
  const u = new URL(String(raw || '').trim());
  if (!/^https?:$/.test(u.protocol)) throw new Error('El enlace debe empezar por https://');
  const h = u.hostname.toLowerCase();
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|supabase\.co)$/.test(h)) throw new Error('Enlace no válido');
  if (u.port && u.port !== '443' && u.port !== '80') throw new Error('Enlace no válido');
  return u;
}
// Descargar siguiendo como mucho 5 redirecciones, comprobando cada una; tope de 10 s y 3 MB.
// Las cookies que pone la web (TikTok las pide luego para dar el vídeo) se guardan en «cookies».
async function get(u: URL, extra: Record<string, string> = {}): Promise<{ url: URL; text: string; cookies: string }> {
  let cur = u;
  const jar: Record<string, string> = {};
  const cookie = () =>
    Object.entries(jar)
      .map(([k, v]) => k + '=' + v)
      .join('; ');
  for (let i = 0; i < 6; i++) {
    const r = await fetch(cur, {
      redirect: 'manual',
      headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9', ...(cookie() ? { Cookie: cookie() } : {}), ...extra },
      signal: AbortSignal.timeout(10000)
    });
    for (const c of r.headers.getSetCookie ? r.headers.getSetCookie() : []) {
      const m = c.match(/^([^=;\s]+)=([^;]*)/);
      if (m) jar[m[1]] = m[2];
    }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      cur = safe(new URL(r.headers.get('location')!, cur).href);
      continue;
    }
    if (!r.ok) throw new Error('La web respondió ' + r.status);
    const text = (await r.text()).slice(0, 3_000_000);
    return { url: cur, text, cookies: cookie() };
  }
  throw new Error('Demasiadas redirecciones');
}
const unesc = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
const meta = (html: string, k: string) => {
  const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${k}["'][^>]*content=["']([^"']*)["']`, 'i')) || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${k}["']`, 'i'));
  return m ? unesc(m[1]).trim() : '';
};
const strip = (s: string) => unesc(String(s || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
// «PT1H30M» → 90
const iso = (s: string) => {
  const m = String(s || '').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i);
  return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0;
};
// Subtítulos → texto seguido. TikTok los da en WebVTT o en JSON ({utterances: [{text}]}).
const vtt = (s: string) => {
  const out: string[] = [];
  if (/^\s*\{/.test(s)) {
    try {
      const j = JSON.parse(s);
      return (j.utterances || [])
        .map((u: any) => strip(u.text))
        .filter(Boolean)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
    } catch (_) {
      return '';
    }
  }
  s.split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && l !== 'WEBVTT' && !/-->/.test(l) && !/^\d+$/.test(l) && !/^(NOTE|STYLE|Kind:|Language:)/.test(l))
    .map(l => strip(l))
    .forEach(l => l && l !== out[out.length - 1] && out.push(l));
  return out.join(' ').replace(/\s+/g, ' ').trim();
};
// Imagen (portada del vídeo o foto de la receta) como «data:…» para guardarla en el panel: los enlaces de TikTok caducan.
async function dataImg(raw: string, referer = ''): Promise<string> {
  try {
    if (!raw) return '';
    const r = await fetch(safe(raw), { headers: { 'User-Agent': UA, ...(referer ? { Referer: referer } : {}) }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) return '';
    const b = new Uint8Array(await r.arrayBuffer());
    if (b.length < 100 || b.length > 900_000) return '';
    // El tipo se mira en los primeros bytes: a veces llega sin «image/…» en la cabecera.
    const h = String.fromCharCode(...b.subarray(0, 12));
    const ct = h.startsWith('\xFF\xD8') ? 'image/jpeg' : h.startsWith('\x89PNG') ? 'image/png' : h.startsWith('RIFF') && h.slice(8, 12) === 'WEBP' ? 'image/webp' : h.startsWith('GIF8') ? 'image/gif' : /^ftyp(avif|avis)/.test(h.slice(4, 12)) ? 'image/avif' : /^ftyp(heic|heix|mif1)/.test(h.slice(4, 12)) ? 'image/heic' : '';
    if (!ct) return '';
    let bin = '';
    for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode(...b.subarray(i, i + 0x8000));
    return `data:${ct};base64,${btoa(bin)}`;
  } catch (_) {
    return '';
  }
}
// Datos del vídeo de TikTok dentro de su página.
async function tiktok(u: URL, wantVideo = false, q = ''): Promise<any> {
  const { url: fin, text: html, cookies } = await get(u, wantVideo ? { 'User-Agent': UA_PC } : {});
  let item: any = null;
  const m = html.match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  if (m) {
    try {
      // La página normal lo guarda en «webapp.video-detail»; la de los enlaces compartidos, en «webapp.reflow.video.detail».
      const sc = JSON.parse(m[1]).__DEFAULT_SCOPE__ || {},
        k = Object.keys(sc).find(x => sc[x] && sc[x].itemInfo && sc[x].itemInfo.itemStruct);
      item = k ? sc[k].itemInfo.itemStruct : null;
    } catch (_) {
      item = null;
    }
  }
  if (wantVideo) {
    const vv = (item && item.video) || {},
      hd = (vv.bitrateInfo || [])
        .filter((b: any) => b && b.PlayAddr && (b.PlayAddr.UrlList || [])[0])
        .sort((a: any, b: any) => (+b.PlayAddr.Height || 0) - (+a.PlayAddr.Height || 0))[0];
    return { play: (q === 'hd' && hd && hd.PlayAddr.UrlList[0]) || vv.playAddr || vv.downloadAddr || '', cookies };
  }
  let desc = (item && item.desc) || '';
  if (!desc) {
    const d = html.match(/"desc":"((?:[^"\\]|\\.)*)"/);
    try {
      desc = d ? JSON.parse('"' + d[1] + '"') : '';
    } catch (_) {
      desc = '';
    }
  }
  let subs = '';
  const L: any[] = (item && item.video && item.video.subtitleInfos) || [];
  const pick = L.find(x => /^(spa|es)/i.test(x.LanguageCodeName || '')) || L.find(x => /^(eng|en)/i.test(x.LanguageCodeName || '')) || L[0];
  if (pick && pick.Url) {
    try {
      subs = vtt((await get(safe(pick.Url), { Referer: 'https://www.tiktok.com/' })).text).slice(0, 20000);
    } catch (_) {
      subs = '';
    }
  }
  const v = (item && item.video) || {};
  return {
    url: fin.origin + fin.pathname,
    text: desc,
    subs,
    author: (item && item.author && (item.author.nickname || item.author.uniqueId)) || '',
    vid: (item && item.id) || (fin.pathname.match(/\/video\/(\d+)/) || [])[1] || '',
    img: (await dataImg(v.cover, 'https://www.tiktok.com/')) || (await dataImg(v.originCover, 'https://www.tiktok.com/'))
  };
}
// Receta ordenada (schema.org) dentro de la web.
function ldRecipe(html: string) {
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  const find = (o: any): any => {
    if (!o || typeof o !== 'object') return null;
    if (Array.isArray(o)) {
      for (const x of o) {
        const r = find(x);
        if (r) return r;
      }
      return null;
    }
    const t = o['@type'];
    if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return o;
    return find(o['@graph']) || null;
  };
  for (const b of blocks) {
    try {
      const r = find(JSON.parse(b.trim()));
      if (!r) continue;
      const steps: string[] = [];
      const walk = (x: any) => {
        if (!x) return;
        if (typeof x === 'string') x.split(/\n+/).forEach(s => strip(s) && steps.push(strip(s)));
        else if (Array.isArray(x)) x.forEach(walk);
        else if (x.itemListElement) walk(x.itemListElement);
        else if (x.text) steps.push(strip(x.text));
      };
      walk(r.recipeInstructions);
      const y = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield;
      const img = Array.isArray(r.image) ? r.image[0] : r.image;
      return {
        n: strip(r.name),
        ing: (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : []).map(strip).filter(Boolean),
        st: steps.filter(Boolean),
        sv: parseInt(String(y || '')) || 0,
        t: iso(r.totalTime) || iso(r.cookTime) + iso(r.prepTime),
        img: typeof img === 'string' ? img : img && img.url ? img.url : ''
      };
    } catch (_) {
      /* bloque que no es JSON válido: se salta */
    }
  }
  return null;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405);
  // La clave pública del panel también es un JWT válido: se exige además la sesión de una usuaria real.
  try {
    const me = await fetch(Deno.env.get('SUPABASE_URL') + '/auth/v1/user', {
      headers: { Authorization: req.headers.get('Authorization') || '', apikey: Deno.env.get('SUPABASE_ANON_KEY') || '' },
      signal: AbortSignal.timeout(5000)
    });
    if (!me.ok || !(await me.json()).id) return json({ error: 'Inicia sesión en el panel' }, 401);
  } catch (_) {
    return json({ error: 'No se pudo comprobar la sesión' }, 401);
  }
  try {
    const { url, video, q, translate } = await req.json();
    // Traducir del inglés al español (MyMemory admite unos 450 caracteres por petición), conservando las líneas.
    if (typeof translate === 'string') {
      // Cada línea, en trozos de menos de 440 caracteres (por frases si es larga); luego se juntan varios trozos por
      // petición separados por « ¶ » (marca el salto de línea) para hacer menos peticiones.
      const segs: string[] = [];
      for (const line of translate.slice(0, 8000).split('\n')) {
        let cur = '';
        for (const f of line.split(/(?<=[.!?;])\s+/)) {
          if (cur && (cur + ' ' + f).length > 440) {
            segs.push(cur);
            cur = '';
          }
          cur = cur ? cur + ' ' + f : f.slice(0, 440);
        }
        segs.push(cur + ' ¶');
      }
      const out: string[] = [];
      let buf = '';
      const flush = async () => {
        if (!buf.trim()) return;
        const r = await fetch('https://api.mymemory.translated.net/get?langpair=en%7Ces&q=' + encodeURIComponent(buf), { signal: AbortSignal.timeout(10000) });
        const j = await r.json();
        if (j.quotaFinished || +j.responseStatus !== 200) throw new Error('Hoy ya se ha llegado al límite de traducciones gratuitas: prueba mañana');
        out.push(String(j.responseData.translatedText || '').replace(/\u00a0/g, ' '));
        buf = '';
      };
      for (const g of segs) {
        if (buf && (buf + ' ' + g).length > 440) await flush();
        buf = buf ? buf + ' ' + g : g;
      }
      await flush();
      return json({ text: out.join(' ').replace(/\s*¶\s*/g, '\n').trim() });
    }
    const u = safe(url);
    // El vídeo de TikTok (para elegir un fotograma): se pasa tal cual, sin guardarlo, hasta 40 MB.
    if (video) {
      if (!/(^|\.)tiktok\.com$/.test(u.hostname)) throw new Error('Solo se puede con vídeos de TikTok');
      const t = await tiktok(u, true, q);
      if (!t.play) throw new Error('TikTok no ha dado el vídeo');
      const r = await fetch(safe(t.play), { headers: { 'User-Agent': UA_PC, Referer: 'https://www.tiktok.com/', Range: 'bytes=0-', ...(t.cookies ? { Cookie: t.cookies } : {}) }, signal: AbortSignal.timeout(60000) });
      const len = +(r.headers.get('content-length') || 0);
      if (!r.ok || !/video/.test(r.headers.get('content-type') || '')) throw new Error('TikTok no ha dejado descargar el vídeo (' + r.status + ')');
      if (len > 40_000_000) throw new Error('El vídeo es demasiado grande');
      return new Response(r.body, { headers: { ...CORS, 'Content-Type': 'video/mp4', ...(len ? { 'Content-Length': String(len) } : {}), 'Access-Control-Expose-Headers': 'Content-Length' } });
    }
    const out: Record<string, unknown> = { url: u.href, title: '', text: '', subs: '', author: '', vid: '', img: '', recipe: null, source: '' };
    if (/(^|\.)tiktok\.com$/.test(u.hostname)) {
      const t = await tiktok(u);
      if (!t.text && !t.subs) throw new Error('TikTok no ha dejado leer ese vídeo (¿es privado o una foto?). Prueba otra vez o pega tú la descripción.');
      Object.assign(out, { source: 'tiktok', title: t.text.split(/\s{2,}|\n/)[0] || '', ...t });
      return json(out);
    }
    const { url: fin, text: html } = await get(u);
    out.url = fin.href;
    const h = fin.hostname;
    if (/(^|\.)(youtube\.com|youtu\.be)$/.test(h)) {
      const m = html.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      let d = '';
      try {
        d = m ? JSON.parse('"' + m[1] + '"') : '';
      } catch (_) {
        d = '';
      }
      const id = (fin.searchParams.get('v') || (fin.pathname.match(/\/(?:shorts|embed|live)\/([\w-]{6,})/) || [])[1] || (h === 'youtu.be' ? fin.pathname.slice(1) : '')).slice(0, 20);
      Object.assign(out, { source: 'youtube', vid: id, title: meta(html, 'og:title'), text: d || meta(html, 'og:description'), img: await dataImg(meta(html, 'og:image')) });
      return json(out);
    }
    const rec = ldRecipe(html);
    Object.assign(out, {
      source: /instagram\.com$/.test(h) ? 'instagram' : 'web',
      title: meta(html, 'og:title') || strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''),
      text: meta(html, 'og:description') || meta(html, 'description'),
      img: await dataImg((rec && rec.img) || meta(html, 'og:image')),
      recipe: rec
    });
    return json(out);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 400);
  }
});
