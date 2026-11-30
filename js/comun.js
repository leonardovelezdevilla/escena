// Escena · funciones compartidas (base de datos local, cámaras, geometría)
export const VERSION = "1.0";

// ---------- Base de datos local (IndexedDB) ----------
const DB_NAME = "escena", STORE = "presentaciones";
function abrir() {
  return new Promise((ok, mal) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => mal(r.error);
  });
}
async function tx(modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(STORE, modo), s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = () => mal(t.error);
  });
}
export const db = {
  todas: () => tx("readonly", (s) => s.getAll()),
  leer: (id) => tx("readonly", (s) => s.get(id)),
  guardar: (p) => { p.actualizado = Date.now(); return tx("readwrite", (s) => s.put(p)); },
  borrar: (id) => tx("readwrite", (s) => s.delete(id)),
};

export const uid = (n = 8) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");

// ---------- Presentación nueva ----------
export function nuevaPresentacion(nombre) {
  return {
    id: uid(10), nombre: nombre || "Presentación sin título", texto: "", duracion: 15,
    creado: Date.now(), actualizado: Date.now(),
    slides: [], links: [], notas: [], asignacion: [],
    expositores: [{ id: uid(6), nombre: "Expositor 1", rol: "Expositor", fuente: "local", push: "esc" + uid(8) }],
    encuestas: [], metas: [], recursos: [],
    camara: { modo: "uno", forma: "circulo", diseno: "lado", esquina: "abajo-derecha", tam: "m", visible: true },
    tema: { fondo: "#0B2545", acento: "#13A89E" },
  };
}
export function nuevoExpositor(n) {
  return { id: uid(6), nombre: "Expositor " + n, rol: "Expositor", fuente: "remota", push: "esc" + uid(8) };
}

// ---------- Enlaces de VDO.Ninja ----------
export const enlaceCamara = (e) =>
  `https://vdo.ninja/?push=${e.push}&webcam&autostart&label=${encodeURIComponent(e.nombre)}` +
  (e.fondo === "desenfocado" ? "&backgroundblur=6" : "");
export const enlaceVista = (e) =>
  `https://vdo.ninja/?view=${e.push}&solo&cleanoutput&noaudio&cover&transparent&nocursor`;

// ---------- Canal entre ventanas (presentador ↔ pantalla) ----------
export const canal = (id) => new BroadcastChannel("escena-" + id);

// ---------- Geometría de la escena (todo en % del escenario 16:9) ----------
const TAM = { lado: { s: 11, m: 13.6, l: 14.6 }, superpuesta: { s: 10, m: 13, l: 17 } };
const R = 16 / 9; // 1 % del ancho equivale a R % del alto

// Devuelve { slide:{x,y,w,h}, cams:[{x,y,w,h,visible,label:{x,y,w}}] }
export function geometria(cam, n, activo) {
  const lado = cam.diseno === "lado";
  const slide = lado ? { x: 2, y: 8.5, w: 80, h: 80 } : { x: 0, y: 0, w: 100, h: 100 };
  const forma = cam.forma;
  // proporción ancho/alto del recuadro de cámara
  const asp = forma === "circulo" ? 1 : lado ? 0.8 : 4 / 3;
  const uno = cam.modo === "uno" || n <= 1;
  const visibles = uno ? 1 : n;
  let w = TAM[lado ? "lado" : "superpuesta"][cam.tam || "m"];
  const etiqueta = 5.5; // alto reservado para el nombre (en % del alto)
  const cams = [];
  if (lado) {
    // columna derecha de 83,5 % a 98 %
    const alto = (ww) => (ww / asp) * R;
    const disp = 84;
    while (visibles * (alto(w) + etiqueta) + (visibles - 1) * 2 > disp && w > 4) w -= 0.25;
    const h = alto(w), total = visibles * (h + etiqueta) + (visibles - 1) * 2;
    let y = 8.5 + (80 - total) / 2;
    if (y < 6) y = 6;
    const x = 83.5 + (14.5 - w) / 2;
    for (let i = 0; i < n; i++) {
      const k = uno ? 0 : i;
      const yy = y + k * (h + etiqueta + 2);
      cams.push({ x, y: yy, w, h, visible: uno ? i === activo : true, label: { x: 82.5, y: yy + h + 1.2, w: 16.5 } });
    }
  } else if (cam.pos) {
    // posición elegida arrastrando la cámara en la pantalla
    w = Math.max(5, Math.min(32, cam.pos.w)); const h = (w / asp) * R;
    const x0 = Math.max(0, Math.min(100 - w, cam.pos.x)), y = Math.max(0, Math.min(100 - h, cam.pos.y));
    for (let i = 0; i < n; i++) {
      const k = uno ? 0 : i, x = Math.min(100 - w, x0 + k * (w + 1.5));
      cams.push({ x, y, w, h, visible: uno ? i === activo : true, label: { x: x - 3, y: y > 8 ? y - 4.4 : y + h + 1.2, w: w + 6 } });
    }
  } else {
    const h = (w / asp) * R, m = 2.2;
    const der = cam.esquina.includes("derecha"), abajo = cam.esquina.includes("abajo");
    for (let i = 0; i < n; i++) {
      const k = uno ? 0 : i;
      const x = der ? 100 - m - w - k * (w + 1.5) : m + k * (w + 1.5);
      const y = abajo ? 100 - m * R - h - 3.2 : m * R;
      cams.push({ x, y, w, h, visible: uno ? i === activo : true, label: { x: x - 3, y: abajo ? y - 4.4 : y + h + 1.2, w: w + 6 } });
    }
  }
  return { slide, cams };
}

// ---------- Utilidades ----------
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export function urlsDeSlides(p) { return p.slides.map((b) => URL.createObjectURL(b)); }
export function hora(seg) {
  const s = Math.max(0, Math.floor(seg)), m = Math.floor(s / 60);
  return String(m).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

// ---------- Presentaciones antiguas: completa campos nuevos ----------
export function normalizar(p) {
  p.encuestas ||= []; p.metas ||= []; p.recursos ||= []; p.links ||= []; p.notas ||= []; p.asignacion ||= [];
  p.expositores.forEach((e) => { e.fondo ||= "normal"; });
  return p;
}

// ---------- Pizarra: láser y resaltador sobre la diapositiva ----------
// Coordenadas en % de la diapositiva para que funcione en cualquier tamaño.
export class Pizarra {
  constructor(cont, color) {
    this.cont = cont; this.color = color || "#FFD23F"; this.trazos = new Map();
    this.cv = document.createElement("canvas");
    Object.assign(this.cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: 2 });
    this.punto = document.createElement("div");
    Object.assign(this.punto.style, { position: "absolute", width: "1.6%", aspectRatio: "1", borderRadius: "50%", background: "#ff2d2d",
      boxShadow: "0 0 0 .25vmin rgba(255,255,255,.85), 0 0 18px 6px rgba(255,45,45,.55)", transform: "translate(-50%,-50%)",
      pointerEvents: "none", zIndex: 4, display: "none" });
    cont.append(this.cv, this.punto);
    new ResizeObserver(() => this.dibujar()).observe(cont);
  }
  laser(x, y) {
    if (x == null) { this.punto.style.display = "none"; return; }
    Object.assign(this.punto.style, { display: "block", left: x + "%", top: y + "%" });
  }
  trazo(id, x, y) { if (!this.trazos.has(id)) this.trazos.set(id, []); this.trazos.get(id).push([x, y]); this.dibujar(); }
  limpiar() { this.trazos.clear(); this.dibujar(); }
  dibujar() {
    const r = this.cont.getBoundingClientRect(), d = devicePixelRatio || 1;
    this.cv.width = Math.max(1, r.width * d); this.cv.height = Math.max(1, r.height * d);
    const x = this.cv.getContext("2d"); x.scale(d, d);
    x.lineCap = "round"; x.lineJoin = "round"; x.strokeStyle = this.color; x.globalAlpha = 0.45; x.lineWidth = Math.max(6, r.width * 0.014);
    for (const pts of this.trazos.values()) {
      x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo : x.moveTo).call(x, (a / 100) * r.width, (b / 100) * r.height)); x.stroke();
    }
  }
}
// Convierte un evento de puntero en % del elemento
export const pctDe = (ev, el) => { const r = el.getBoundingClientRect(); return [((ev.clientX - r.left) / r.width) * 100, ((ev.clientY - r.top) / r.height) * 100]; };

// ---------- QR (usa vendor/qrcode.js cargado como script clásico) ----------
export function qrSvg(texto) {
  const q = qrcode(0, "M"); q.addData(texto); q.make();
  return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
}
export const base = () => location.href.replace(/[^/]*([?#].*)?$/, "");

export const REACCIONES = ["👏", "❤️", "😂", "😮", "👍", "🔥"];
