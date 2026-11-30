// Cloudflare Pages Function: entrega servidores TURN temporales (Cloudflare Realtime) para que el celular
// se conecte aunque esté en otra red. La clave y el token viven en variables secretas del proyecto.
export async function onRequestGet({ env }) {
  const cab = { "content-type": "application/json", "cache-control": "no-store" };
  const id = String(env.TURN_KEY_ID || "").trim(), token = String(env.TURN_KEY_API_TOKEN || "").trim();
  if (!id || !token) return new Response(JSON.stringify({ iceServers: [], motivo: "faltan-variables" }), { headers: cab });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${id}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 86400 }),
    });
    if (!r.ok) return new Response(JSON.stringify({ iceServers: [], motivo: "cloudflare-" + r.status }), { headers: cab });
    const d = await r.json();
    // el puerto 53 puede demorar en navegadores: se filtra
    const ice = (d.iceServers || []).map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) }));
    return new Response(JSON.stringify({ iceServers: ice }), { headers: cab });
  } catch {
    return new Response(JSON.stringify({ iceServers: [], motivo: "sin-respuesta" }), { headers: cab });
  }
}
