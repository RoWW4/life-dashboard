// Servicio «receta-enlace» (Supabase Edge Function): recibe { url } y devuelve el texto de la receta de ese enlace para que
// el panel (sección Menú → «Tus recetas») lo separe en ingredientes y pasos. Sin inteligencia artificial.
// - TikTok: la descripción del vídeo (oEmbed público de TikTok).
// - YouTube: la descripción del vídeo.
// - Webs de recetas: la receta ordenada que llevan dentro (schema.org «Recipe»), si la tienen; si no, su descripción.
// - Instagram: lo poco que deja ver sin sesión (a veces nada).
// Solo responde con la sesión del panel iniciada (verify_jwt y además una usuaria real). No guarda nada.
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';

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
async function get(u: URL): Promise<{ url: URL; text: string }> {
  let cur = u;
  for (let i = 0; i < 6; i++) {
    const r = await fetch(cur, { redirect: 'manual', headers: { 'User-Agent': UA, 'Accept-Language': 'es-ES,es;q=0.9' }, signal: AbortSignal.timeout(10000) });
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      cur = safe(new URL(r.headers.get('location')!, cur).href);
      continue;
    }
    if (!r.ok) throw new Error('La web respondió ' + r.status);
    const text = (await r.text()).slice(0, 3_000_000);
    return { url: cur, text };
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
    const { url } = await req.json();
    let u = safe(url);
    const out: Record<string, unknown> = { url: u.href, title: '', text: '', author: '', thumb: '', recipe: null, source: '' };
    // Enlaces cortos de TikTok (vm.tiktok.com, tiktok.com/t/…): primero se averigua el vídeo al que llevan.
    if (/(^|\.)tiktok\.com$/.test(u.hostname) && !/\/video\//.test(u.pathname)) {
      const r = await fetch(u, { redirect: 'manual', headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
      const loc = r.headers.get('location');
      if (loc) u = safe(new URL(loc, u).href);
    }
    if (/(^|\.)tiktok\.com$/.test(u.hostname)) {
      const r = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(u.origin + u.pathname), { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('TikTok no deja ver ese vídeo (¿es privado?)');
      const o = await r.json();
      Object.assign(out, { source: 'tiktok', url: u.origin + u.pathname, title: o.title || '', text: o.title || '', author: o.author_name || '', thumb: o.thumbnail_url || '' });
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
      Object.assign(out, { source: 'youtube', title: meta(html, 'og:title'), text: d || meta(html, 'og:description'), thumb: meta(html, 'og:image') });
      return json(out);
    }
    const rec = ldRecipe(html);
    Object.assign(out, {
      source: /instagram\.com$/.test(h) ? 'instagram' : 'web',
      title: meta(html, 'og:title') || strip((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || ''),
      text: meta(html, 'og:description') || meta(html, 'description'),
      thumb: meta(html, 'og:image'),
      recipe: rec
    });
    return json(out);
  } catch (e) {
    return json({ error: String((e as Error).message || e) }, 400);
  }
});
