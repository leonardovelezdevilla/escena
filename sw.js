// Escena · primero la red (siempre la versión más nueva); sin internet, la última copia guardada.
const CACHE = "escena-v20";
const BASE = [
  "./", "presentador", "pantalla", "movil", "guia", "manifest.webmanifest",
  "css/app.css", "js/comun.js", "js/ejemplo.js", "js/desenfoque.js",
  "vendor/pdf.min.mjs", "vendor/pdf.worker.min.mjs", "vendor/jszip.min.js", "vendor/peerjs.min.js", "vendor/qrcode.js", "vendor/jspdf.umd.min.js",
  "img/icono-192.png", "img/icono-512.png",
];
// en Cloudflare las páginas responden sin «.html»; en un servidor local, solo con «.html»
async function traer(c, u) {
  let r = await fetch(new Request(u, { cache: "reload" }));
  if (!r.ok && !/[./]/.test(u)) r = await fetch(new Request(u + ".html", { cache: "reload" }));
  if (!r.ok) throw new Error(u + " " + r.status);
  await c.put(u, r.redirected ? new Response(r.body, { headers: r.headers }) : r);
}
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(BASE.map((u) => traer(c, u)))).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(fetch(r, { cache: "no-cache" }).then((res) => {
    if (res.ok && !res.redirected) { const c = res.clone(); caches.open(CACHE).then((k) => k.put(r, c)); }
    return res;
  }).catch(async () => {
    const m = await caches.match(r, { ignoreSearch: r.mode === "navigate" });
    if (m) return m;
    if (r.mode === "navigate") return (await caches.match(u.pathname.replace(/\.html$/, "").replace(/^\//, ""), { ignoreSearch: true })) || caches.match("./");
    return Response.error();
  }));
});
