// Cloudflare Pages Function: entrega servidores TURN temporales (Cloudflare Realtime) para que el celular
// se conecte aunque esté en otra red. La clave y el token viven en variables secretas del proyecto.
// Solo responde a la propia Escena, para que otras páginas no gasten la cuota.
const DURACION = 4 * 3600; // segundos: alcanza para una exposición larga
export function desdeEscena(request) {
  const sitio = request.headers.get("Sec-Fetch-Site");
  if (sitio) return sitio === "same-origin";
  try { return new URL(request.headers.get("Referer")).host === new URL(request.url).host; } catch { return false; } // navegadores antiguos
}
export async function onRequestGet({ env, request }) {
  const cab = { "content-type": "application/json", "cache-control": "no-store" };
  if (!desdeEscena(request)) return new Response(JSON.stringify({ iceServers: [], motivo: "origen" }), { status: 403, headers: cab });
  const id = String(env.TURN_KEY_ID || "").trim(), token = String(env.TURN_KEY_API_TOKEN || "").trim();
  if (!id || !token) return new Response(JSON.stringify({ iceServers: [], motivo: "faltan-variables" }), { headers: cab });
  try {
    const pedir = (ruta) => fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/${ruta}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: DURACION }),
    });
    let r = await pedir("generate-ice-servers");
    if (r.status === 404) r = await pedir("generate");
    if (!r.ok) return new Response(JSON.stringify({ iceServers: [], motivo: "cloudflare-" + r.status }), { headers: cab });
    const d = await r.json();
    const lista = Array.isArray(d.iceServers) ? d.iceServers : d.iceServers ? [d.iceServers] : [];
    // el puerto 53 puede demorar en navegadores: se filtra
    const ice = lista.map((x) => ({ ...x, urls: [].concat(x.urls).filter((u) => !/:53(\?|$)/.test(u)) }));
    return new Response(JSON.stringify({ iceServers: ice }), { headers: cab });
  } catch {
    return new Response(JSON.stringify({ iceServers: [], motivo: "sin-respuesta" }), { headers: cab });
  }
}
