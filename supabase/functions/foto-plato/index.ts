// Servicio «foto-plato» (Supabase Edge Function): recibe { img, desc } (foto en «data:image/…;base64,…» y, si se quiere,
// qué es en pocas palabras) y devuelve los alimentos que se ven, con gramos aproximados: { plato, alimentos: [{ n, g, b, u }] } (ver leer.js). Lo usa Menú → Calorías → «Foto del plato».
// La foto la mira Gemma 4 en Cloudflare Workers AI (plan gratuito: 10.000 «neuronas» al día, unas 8 por foto; al pasarse da
// error hasta el día siguiente, no cobra). Aquí no se guarda nada.
// Secretos: CF_ACCOUNT_ID y CF_AI_TOKEN (clave de Cloudflare solo con permiso de Workers AI).
// Solo responde con la sesión del panel iniciada (verify_jwt y además una usuaria real).
import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { leer } from './leer.js';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
const MODELO = '@cf/google/gemma-4-26b-a4b-it';
// Probada con 18 fotos. No darle la lista de alimentos del panel: entonces fuerza parecidos (caballa → salmón) y se deja cosas.
const PIDE = `
Eres nutricionista. Mira la foto y di qué alimentos se ven en el plato principal (ignora la decoración y lo que esté fuera del plato). Repasa el plato entero: incluye también frutas, salsas y guarniciones.
Usa nombres sencillos en español de España, con los gramos aproximados de cada alimento, ya cocinado, y sus valores por 100 g: [kcal, proteínas, carbohidratos, grasas]. Si no distingues bien un alimento, usa un nombre general («pescado blanco», «legumbres»). No inventes lo que no se vea ni repitas alimentos. Si no hay comida, deja la lista vacía.
Si es una tortilla de patatas, paella, pizza, lasaña, croquetas o hamburguesa, pon el plato entero como un solo alimento.
Responde SOLO con JSON: {"plato":"nombre corto","alimentos":[{"n":"alimento","g":100,"b":[100,5,10,3],"u":""}]}
"u": solo si son rebanadas, lonchas, huevos, filetes o piezas enteras, cuántas hay («2 rebanadas»); si no, vacío.
`.trim();
// Lo que escribe la persona va antes del formato de la respuesta. (Pedir además que apunte las cantidades lo empeoraba: eso lo hace el panel.)
const conDesc = (d: string) =>
  PIDE.replace(
    'Responde SOLO',
    () => `Quien se lo come dice que es: «${d}». Hazle caso: usa sus nombres, aunque por la foto pareciera otra cosa, y la foto para calcular los gramos. Todos los alimentos que mencione tienen que salir en la lista, cada uno por separado, además de lo que se vea en la foto. Pon aceite, azúcar o aliños solo si los menciona. No pongas nombres de supermercados ni marcas.
Responde SOLO`
  );

async function mira(img: string, desc: string) {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${Deno.env.get('CF_ACCOUNT_ID')}/ai/run/${MODELO}`, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + Deno.env.get('CF_AI_TOKEN'), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ role: 'user', content: [{ type: 'text', text: desc ? conDesc(desc) : PIDE }, { type: 'image_url', image_url: { url: img } }] }],
      max_tokens: 1500,
      temperature: 0,
      chat_template_kwargs: { enable_thinking: false }
    }),
    signal: AbortSignal.timeout(30000)
  });
  if (r.status === 429) throw new Error('Hoy ya se ha llegado al límite gratuito de fotos: prueba mañana');
  if (r.status === 401 || r.status === 403) throw new Error('La clave de Cloudflare no vale o falta');
  if (!r.ok) return null;
  const q = (await r.json()).result || {};
  return leer(q.response ?? q.choices?.[0]?.message?.content);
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
    const { img, desc } = await req.json(),
      d = String(desc || '')
        .replace(/[«»"\s]+/g, ' ')
        .trim()
        .slice(0, 300);
    if (typeof img !== 'string' || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) throw new Error('No se pudo leer la foto');
    if (img.length > 2_000_000) throw new Error('La foto es demasiado grande');
    const x = (await mira(img, d)) || (await mira(img, d));
    if (!x) throw new Error('No se ha podido analizar la foto. Prueba otra vez');
    return json(x);
  } catch (e) {
    const m = String((e as Error).message || e);
    return json({ error: /timed? ?out|abort/i.test(m) ? 'Ha tardado demasiado. Prueba otra vez' : m }, 400);
  }
});
