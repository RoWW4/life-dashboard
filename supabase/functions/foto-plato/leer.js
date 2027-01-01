// Lee la respuesta de la IA de «foto-plato» y la deja limpia: {plato, alimentos: [{n, g, b, u}]}. A veces el JSON llega con
// alguna comilla de más; entonces se sacan los alimentos uno a uno. b = [kcal, proteínas, carbohidratos, grasas] por 100 g.
// Devuelve null si no hay nada que se entienda (para volver a preguntar).
// u = unidades que se ven, si se cuenta: «2 rebanadas».
export function leer(t) {
  let j = null;
  if (t && typeof t === 'object') j = t;
  else {
    const s = String(t || '');
    try {
      j = JSON.parse(s.match(/\{[\s\S]*\}/)[0]);
    } catch (_) {
      const L = [...s.matchAll(/"n"\s*:\s*"([^"]+)"\s*,\s*"g"\s*:\s*"?([\d.]+)"?(?:\s*,\s*"b"\s*:\s*"?\[([^\]}]*)\]?)?([^{}]*)/g)];
      if (!L.length) return null;
      j = {
        plato: (s.match(/"plato"\s*:\s*"([^"]*)"/) || [])[1] || '',
        alimentos: L.map(m => ({ n: m[1], g: +m[2], b: (m[3] || '').match(/[\d.]+/g) || [], u: (String(m[4]).match(/"u"\s*:\s*"([^"]*)"/) || [])[1] || '' }))
      };
    }
  }
  if (!j || !Array.isArray(j.alimentos)) return null;
  const num = (v, max) => Math.min(max, Math.max(0, Math.round((+v || 0) * 10) / 10)),
    vistos = new Set(),
    alimentos = [];
  for (const a of j.alimentos.slice(0, 15)) {
    const n = String((a && a.n) || '')
        .replace(/[<>]/g, '')
        .trim()
        .slice(0, 60),
      g = Math.round(num(a && a.g, 2000)),
      k = n.toLowerCase();
    if (!n || !g || vistos.has(k)) continue;
    vistos.add(k);
    const b = Array.isArray(a.b) && a.b.length === 4 ? [num(a.b[0], 900), num(a.b[1], 100), num(a.b[2], 100), num(a.b[3], 100)] : null;
    const u = String(a.u || '').replace(/[<>]/g, '').trim().slice(0, 30);
    alimentos.push(u ? { n, g, b, u } : { n, g, b });
  }
  return { plato: String(j.plato || '').replace(/[<>]/g, '').trim().slice(0, 60), alimentos };
}
