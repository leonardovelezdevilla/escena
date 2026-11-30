// Escena · funciona sin internet una vez abierta (las cámaras remotas, encuestas y control por celular sí necesitan internet)
const CACHE = "escena-v4";
const BASE = [
  "./", "presentador", "pantalla", "movil", "guia", "manifest.webmanifest",
  "css/app.css", "js/comun.js", "js/desenfoque.js",
  "vendor/pdf.min.mjs", "vendor/pdf.worker.min.mjs", "vendor/jszip.min.js", "vendor/peerjs.min.js", "vendor/qrcode.js",
  "img/icono-192.png", "img/icono-512.png",
];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return;
  // páginas: primero la red (para recibir mejoras), si no hay internet, la copia guardada
  // (Cloudflare Pages sirve las páginas sin «.html»; se guardan con esa dirección)
  if (r.mode === "navigate" || u.pathname.endsWith(".html")) {
    e.respondWith(fetch(r).then((res) => { const c = res.clone(); caches.open(CACHE).then((k) => k.put(r, c)); return res; })
      .catch(() => caches.match(u.pathname.replace(/\.html$/, "").replace(/\/index$/, "/"), { ignoreSearch: true }).then((m) => m || caches.match("./"))));
    return;
  }
  // resto: la copia guardada al instante y se actualiza por detrás
  e.respondWith(caches.match(r).then((m) => {
    const red = fetch(r).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then((k) => k.put(r, c)); } return res; }).catch(() => m);
    return m || red;
  }));
});
