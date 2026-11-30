// Cloudflare Pages Function: entrega servidores TURN temporales (Cloudflare Realtime) para que el celular
// se conecte aunque esté en otra red. La clave y el token viven en variables secretas del proyecto.
export async function onRequestGet({ env }) {
  const cab = { "content-type": "application/json", "cache-control": "no-store" };
  if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return new Response(JSON.stringify({ iceServers: [] }), { headers: cab });
  try {
    const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({ ttl: 86400 }),
    });
    const d = await r.json();
    // el puerto 53 puede demorar en navegadores: se filtra
    const ice = (d.iceServers || []).map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) }));
    return new Response(JSON.stringify({ iceServers: ice }), { headers: cab });
  } catch {
    return new Response(JSON.stringify({ iceServers: [] }), { headers: cab });
  }
}
