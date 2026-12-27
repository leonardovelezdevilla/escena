// Escena · funciones compartidas (base de datos local, cámaras, geometría)
export const VERSION = "1.0";

// ---------- Base de datos local (IndexedDB) ----------
const DB_NAME = "escena", STORE = "presentaciones";
let conexionDb = null;
function abrir() {
  return (conexionDb ||= new Promise((ok, mal) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => {
      r.result.onclose = () => (conexionDb = null);
      r.result.onversionchange = () => { r.result.close(); conexionDb = null; };
      ok(r.result);
    };
    r.onerror = () => { conexionDb = null; mal(r.error); };
  }));
}
async function tx(modo, fn) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction(STORE, modo), s = t.objectStore(STORE);
    const r = fn(s);
    t.oncomplete = () => ok(r && "result" in r ? r.result : undefined);
    t.onerror = t.onabort = () => mal(t.error);
  });
}
export const db = {
  todas: () => tx("readonly", (s) => s.getAll()),
  leer: (id) => tx("readonly", (s) => s.get(id)),
  guardar: (p) => { p.actualizado = Date.now(); return tx("readwrite", (s) => s.put(p)); },
  // lee, cambia y guarda en una sola transacción: dos ventanas abiertas no se pisan. fn recibe lo guardado y devuelve lo nuevo.
  cambiar: async (id, fn) => {
    const base = await abrir();
    return new Promise((ok, mal) => {
      const t = base.transaction(STORE, "readwrite"), s = t.objectStore(STORE), r = s.get(id);
      let nuevo;
      r.onsuccess = () => { nuevo = fn(r.result); if (nuevo) { nuevo.actualizado = Date.now(); s.put(nuevo); } };
      t.oncomplete = () => ok(nuevo);
      t.onerror = t.onabort = () => mal(t.error);
    });
  },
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

// Cambia de lugar a un expositor y conserva a quién le toca cada diapositiva
export function moverExpositor(p, de, a) {
  if (a < 0 || a >= p.expositores.length || de === a) return;
  const orden = p.expositores.map((_, i) => i);
  orden.splice(a, 0, orden.splice(de, 1)[0]);
  p.expositores = orden.map((i) => p.expositores[i]);
  p.asignacion = Array.from(p.asignacion, (x) => (x >= 0 ? orden.indexOf(x) : -1));
}

// Junta lo que se editó aquí con lo que otra ventana guardó mientras tanto (notas y posición de la cámara).
// base = copia de esos datos tal como estaban la última vez que se leyó o se guardó.
export const instantanea = (p) => ({ notas: Array.from(p.notas, (n) => n || ""), pos: JSON.stringify(p.camara.pos || null) });
export function fusionar(base, mia, guardada) {
  if (!guardada) return mia;
  const n = Math.max(mia.notas.length, guardada.notas?.length || 0);
  const notas = [];
  for (let i = 0; i < n; i++) notas[i] = (mia.notas[i] || "") !== (base.notas[i] || "") ? mia.notas[i] || "" : guardada.notas?.[i] || "";
  mia.notas = notas;
  if (JSON.stringify(mia.camara.pos || null) === base.pos) mia.camara.pos = guardada.camara?.pos || null;
  return mia;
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
    while (visibles * (alto(w) + etiqueta) + (visibles - 1) * 2 > disp && w > 1.5) w -= 0.25;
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
    const m = 2.2;
    while (visibles * (w + 1.5) + 2 * m > 100 && w > 4) w -= 0.25; // con muchas cámaras, que ninguna quede fuera
    const h = (w / asp) * R;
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

// Solo direcciones web: descarta javascript:, data: y similares
export function urlSegura(u) {
  try { const x = new URL(String(u)); return x.protocol === "https:" || x.protocol === "http:" ? x.href : ""; } catch { return ""; }
}

// ---------- Presentaciones importadas: un .zip puede venir de otra persona, así que se revisa campo por campo ----------
const texto = (t, max, def = "") => (typeof t === "string" ? t.slice(0, max) : def);
const uno = (v, lista, def) => (lista.includes(v) ? v : def);
const numero = (v, min, max, def) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Math.max(min, Math.min(max, Number(v))) : def);
const lista = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const codigo = (v, n) => (typeof v === "string" && /^\w{4,40}$/.test(v) ? v : uid(n));
const color = (v, def) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : def);
export function sanear(d) {
  const b = nuevaPresentacion(), c = d.camara || {}, nExp = Math.max(1, Math.min(12, lista(d.expositores, 12).length));
  const pos = c.pos && typeof c.pos === "object" ? { x: numero(c.pos.x, 0, 100, 0), y: numero(c.pos.y, 0, 100, 0), w: numero(c.pos.w, 5, 32, 13) } : null;
  return {
    id: codigo(d.id, 10), nombre: texto(d.nombre, 200) || b.nombre, texto: texto(d.texto, 300), duracion: numero(d.duracion, 1, 240, 15),
    creado: numero(d.creado, 0, 1e14, Date.now()), actualizado: Date.now(), slides: [],
    links: Array.from(lista(d.links, 1000), (l) => lista(l, 200).map((k) => ({ url: urlSegura(k?.url), x: numero(k?.x, 0, 100, 0), y: numero(k?.y, 0, 100, 0), w: numero(k?.w, 0, 100, 0), h: numero(k?.h, 0, 100, 0) })).filter((k) => k.url)),
    notas: Array.from(lista(d.notas, 1000), (n) => texto(n, 20000)),
    asignacion: Array.from(lista(d.asignacion, 1000), (a) => (Number.isInteger(a) && a >= 0 && a < nExp ? a : -1)),
    expositores: lista(d.expositores, 12).length
      ? lista(d.expositores, 12).map((e, i) => ({ id: codigo(e?.id, 6), nombre: texto(e?.nombre, 120) || "Expositor " + (i + 1), rol: texto(e?.rol, 120), fuente: uno(e?.fuente, ["local", "remota"], "local"), push: codigo(e?.push, 11), fondo: uno(e?.fondo, ["normal", "desenfocado"], "normal") }))
      : b.expositores,
    encuestas: lista(d.encuestas, 50).map((q) => ({ id: codigo(q?.id, 8), pregunta: texto(q?.pregunta, 300), opciones: lista(q?.opciones, 8).map((o) => texto(o, 200)).filter(Boolean) })),
    metas: Array.from(lista(d.metas, 1000), (m) => numero(m, 0, 86400, 0)),
    recursos: lista(d.recursos, 100).map((r) => ({ id: texto(r?.id, 60), tipo: uno(r?.tipo, ["pdf", "imagen", "video", "youtube", "web"], ""), nombre: texto(r?.nombre, 200) || "Recurso",
      ...(r?.url !== undefined ? { url: urlSegura(r.url) } : {}), nPag: numero(r?.nPag, 0, 1000, 0), tipoArchivo: /^(image|video)\/[\w.+-]+$/.test(r?.tipoArchivo) && !/svg/i.test(r.tipoArchivo) ? r.tipoArchivo : "" }))
      .filter((r) => r.tipo && /^\w{1,40}$/.test(r.id) && (!["web", "youtube"].includes(r.tipo) || r.url)),
    camara: { modo: uno(c.modo, ["uno", "todos", "ninguna"], "uno"), forma: uno(c.forma, ["circulo", "redondeado", "rectangulo"], "circulo"), diseno: uno(c.diseno, ["lado", "superpuesta"], "lado"),
      esquina: uno(c.esquina, ["abajo-derecha", "abajo-izquierda", "arriba-derecha", "arriba-izquierda"], "abajo-derecha"), tam: uno(c.tam, ["s", "m", "l"], "m"), visible: c.visible !== false, ...(pos ? { pos } : {}) },
    tema: { fondo: color(d.tema?.fondo, b.tema.fondo), acento: color(d.tema?.acento, b.tema.acento) },
  };
}

// ---------- Pizarra: láser, dibujo, formas y texto sobre la diapositiva ----------
// Coordenadas en % de la diapositiva. Los dibujos se guardan por «vista» (diapositiva o página de un recurso).
export const COLORES = ["#E53935", "#FFD23F", "#1E88E5", "#2E9E5B", "#17212B", "#FFFFFF"];
export const HERRAMIENTAS_DIBUJO = ["lapiz", "resaltar", "linea", "flecha", "rect", "texto", "borrador"];
export class Pizarra {
  constructor(cont) {
    this.cont = cont; this.vistas = new Map(); this.vista = "";
    this.hoja = document.createElement("div");
    Object.assign(this.hoja.style, { position: "absolute", inset: "0", background: "#fff", zIndex: 4, display: "none", pointerEvents: "none" });
    this.cv = document.createElement("canvas");
    Object.assign(this.cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: 5 });
    this.punto = document.createElement("div");
    Object.assign(this.punto.style, { position: "absolute", width: "1.6%", aspectRatio: "1", borderRadius: "50%", background: "#ff2d2d",
      boxShadow: "0 0 0 .25vmin rgba(255,255,255,.85), 0 0 18px 6px rgba(255,45,45,.55)", transform: "translate(-50%,-50%)",
      pointerEvents: "none", zIndex: 6, display: "none" });
    cont.append(this.hoja, this.cv, this.punto);
    new ResizeObserver(() => this.dibujar()).observe(cont);
  }
  get items() { if (!this.vistas.has(this.vista)) this.vistas.set(this.vista, new Map()); return this.vistas.get(this.vista); }
  verVista(v) { if (v !== this.vista) { this.vista = v; this.dibujar(); } }
  hojaBlanca(on) { this.hoja.style.display = on ? "block" : "none"; }
  laser(x, y) {
    if (x == null) { this.punto.style.display = "none"; return; }
    Object.assign(this.punto.style, { display: "block", left: x + "%", top: y + "%" });
  }
  // aplica una operación (local o recibida de la otra ventana)
  op(o) {
    const m = o.v != null ? (this.vistas.get(o.v) || (this.vistas.set(o.v, new Map()), this.vistas.get(o.v))) : this.items;
    if (o.op === "nuevo") m.set(o.it.id, { ...o.it, pts: o.it.pts.map((p) => [...p]) });
    else if (o.op === "punto") m.get(o.id)?.pts.push(o.p);
    else if (o.op === "fin") { const it = m.get(o.id); if (it) it.pts[1] = o.p; }
    else if (o.op === "borrar") m.delete(o.id);
    else if (o.op === "limpiar") m.clear();
    if (o.v == null || o.v === this.vista) this.dibujar();
  }
  // compatibilidad: resaltador simple
  trazo(id, x, y) { if (!this.items.has(id)) this.op({ op: "nuevo", it: { id, tipo: "resaltar", color: "#FFD23F", pts: [[x, y]] } }); else this.op({ op: "punto", id, p: [x, y] }); }
  limpiar() { this.op({ op: "limpiar", v: this.vista }); }
  // para pasar todo lo dibujado a una ventana que se abre después
  exportar() { return [...this.vistas].filter(([, m]) => m.size).map(([v, m]) => [v, [...m.values()]]); }
  cargar(datos) { this.vistas = new Map(datos.map(([v, its]) => [v, new Map(its.map((it) => [it.id, it]))])); this.dibujar(); }
  get vacia() { return ![...this.vistas.values()].some((m) => m.size); }
  // el elemento más cercano a un punto (para el borrador)
  cerca(x, y) {
    const r = this.cont.getBoundingClientRect(), px = (x / 100) * r.width, py = (y / 100) * r.height;
    const P = (p) => [(p[0] / 100) * r.width, (p[1] / 100) * r.height];
    const dseg = (a, b) => { const [x1, y1] = a, [x2, y2] = b, dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy;
      const t = l ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l)) : 0; return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); };
    let mejor = null, dm = Math.max(14, r.width * 0.015);
    for (const it of this.items.values()) {
      let d = Infinity;
      if (it.tipo === "texto") { const [a, b] = P(it.pts[0]), h = r.height * 0.045, w = (it.texto?.length || 1) * h * 0.55; if (px >= a - 6 && px <= a + w && py >= b - 6 && py <= b + h) d = 0; }
      else if (it.tipo === "rect" && it.pts[1]) { const [a, b] = P(it.pts[0]), [c, e] = P(it.pts[1]); d = Math.min(dseg([a, b], [c, b]), dseg([c, b], [c, e]), dseg([c, e], [a, e]), dseg([a, e], [a, b])); }
      else { const q = it.pts.map(P); for (let i = 0; i < q.length; i++) d = Math.min(d, dseg(q[i], q[i + 1] || q[i])); }
      if (d < dm) { dm = d; mejor = it.id; }
    }
    return mejor;
  }
  dibujar() {
    const r = this.cont.getBoundingClientRect(), d = devicePixelRatio || 1;
    this.cv.width = Math.max(1, r.width * d); this.cv.height = Math.max(1, r.height * d);
    const x = this.cv.getContext("2d"); x.scale(d, d);
    dibujarItems(x, this.items.values(), r.width, r.height);
  }
}

// Dibuja los elementos de la pizarra en un contexto de canvas de W × H (también sirve para exportar)
export function dibujarItems(x, items, W, H) {
  x.lineCap = "round"; x.lineJoin = "round";
  const P = (p) => [(p[0] / 100) * W, (p[1] / 100) * H], base = Math.max(2, W * 0.004);
  for (const it of items) {
    x.save(); x.strokeStyle = x.fillStyle = it.color || "#E53935"; x.globalAlpha = 1; x.lineWidth = base;
    const q = it.pts.map(P);
    if (it.tipo === "resaltar") { x.globalAlpha = 0.42; x.lineWidth = Math.max(6, W * 0.014); }
    if (it.tipo === "lapiz" || it.tipo === "resaltar") { x.beginPath(); q.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); if (q.length === 1) x.lineTo(q[0][0] + 0.1, q[0][1]); x.stroke(); }
    else if ((it.tipo === "linea" || it.tipo === "flecha") && q[1]) {
      x.beginPath(); x.moveTo(...q[0]); x.lineTo(...q[1]); x.stroke();
      if (it.tipo === "flecha") { const ang = Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]), L = Math.max(10, W * 0.018);
        x.beginPath(); x.moveTo(...q[1]); x.lineTo(q[1][0] - L * Math.cos(ang - 0.45), q[1][1] - L * Math.sin(ang - 0.45));
        x.lineTo(q[1][0] - L * Math.cos(ang + 0.45), q[1][1] - L * Math.sin(ang + 0.45)); x.closePath(); x.fill(); }
    } else if (it.tipo === "rect" && q[1]) { x.strokeRect(q[0][0], q[0][1], q[1][0] - q[0][0], q[1][1] - q[0][1]); }
    else if (it.tipo === "texto" && it.texto) {
      const h = H * 0.045; x.font = `600 ${h}px "Segoe UI", system-ui, Arial`; x.textBaseline = "top";
      if (it.color === "#FFFFFF" || it.color === "#FFD23F") { x.lineWidth = Math.max(3, h * 0.12); x.strokeStyle = it.color === "#FFFFFF" ? "rgba(0,0,0,.55)" : "rgba(0,0,0,.35)"; x.strokeText(it.texto, ...q[0]); }
      x.fillText(it.texto, ...q[0]);
    }
    x.restore();
  }
}

// Conecta el mouse sobre «el» con la pizarra. estado() devuelve { herr, color }; enviar(o) manda la operación a la otra ventana.
export function conectarPizarra(el, piz, estado, enviar) {
  let actual = null; const historial = []; // cada paso guarda cómo revertirse: { v, id } quita un trazo; { v, items } repone lo borrado
  const aplicar = (o) => { o.v = piz.vista; piz.op(o); enviar(o); };
  const borrarCerca = (x, y) => { const id = piz.cerca(x, y); if (!id) return; historial.push({ v: piz.vista, items: [piz.items.get(id)] }); aplicar({ op: "borrar", id }); };
  el.addEventListener("pointermove", (ev) => {
    const { herr } = estado(); if (herr === "ninguna") return;
    const [x, y] = pctDe(ev, el);
    if (herr === "laser") { piz.laser(x, y); enviar({ t: "laser", x, y }); return; }
    if (herr === "borrador" && ev.buttons) { borrarCerca(x, y); return; }
    if (!actual) return;
    if (actual.tipo === "lapiz" || actual.tipo === "resaltar") aplicar({ op: "punto", id: actual.id, p: [x, y] });
    else aplicar({ op: "fin", id: actual.id, p: [x, y] });
  });
  el.addEventListener("pointerleave", () => { if (estado().herr === "laser") { piz.laser(null); enviar({ t: "laser", x: null }); } });
  el.addEventListener("pointerdown", (ev) => {
    const { herr, color } = estado(); if (herr === "ninguna" || herr === "laser") return;
    ev.preventDefault(); const [x, y] = pctDe(ev, el);
    if (herr === "borrador") { borrarCerca(x, y); return; }
    if (herr === "texto") { pedirTexto(el, x, y, (texto) => { const id = uid(6); historial.push({ v: piz.vista, id }); aplicar({ op: "nuevo", it: { id, tipo: "texto", color, pts: [[x, y]], texto } }); }); return; }
    const id = uid(6); historial.push({ v: piz.vista, id });
    actual = { id, tipo: herr };
    aplicar({ op: "nuevo", it: { id, tipo: herr, color: herr === "resaltar" && color === "#E53935" ? "#FFD23F" : color, pts: [[x, y]] } });
    if (herr !== "lapiz" && herr !== "resaltar") aplicar({ op: "fin", id, p: [x, y] });
  });
  addEventListener("pointerup", () => (actual = null));
  return {
    // deshace el último paso de la vista actual, también lo que quitó el borrador o «Borrar todo»
    deshacer() {
      for (let k = historial.length - 1; k >= 0; k--) {
        if (historial[k].v !== piz.vista) continue;
        const [h] = historial.splice(k, 1);
        if (h.items) { h.items.forEach((it) => aplicar({ op: "nuevo", it })); return; }
        if (piz.items.has(h.id)) { aplicar({ op: "borrar", id: h.id }); return; }
      }
    },
    limpiar() { if (!piz.items.size) return; historial.push({ v: piz.vista, items: [...piz.items.values()] }); aplicar({ op: "limpiar" }); },
  };
}
function pedirTexto(el, x, y, listo) {
  const inp = document.createElement("input");
  Object.assign(inp.style, { position: "absolute", left: x + "%", top: y + "%", zIndex: 9, font: "600 16px 'Segoe UI', system-ui", padding: "4px 6px",
    border: "2px solid #1E88E5", borderRadius: "6px", minWidth: "180px", background: "#fff", color: "#17212B" });
  inp.placeholder = "Escribe y pulsa Enter"; el.appendChild(inp); setTimeout(() => inp.focus(), 0);
  let hecho = false;
  const fin = (ok) => { if (hecho) return; hecho = true; const t = inp.value.trim(); inp.remove(); if (ok && t) listo(t.slice(0, 120)); };
  inp.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Enter") fin(true); else if (e.key === "Escape") fin(false); });
  inp.addEventListener("blur", () => fin(true));
  inp.addEventListener("pointerdown", (e) => e.stopPropagation());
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

// ---------- Servidores para conectar el celular aunque esté en otra red ----------
export async function opcionesPeer() {
  const base = [{ urls: "stun:stun.cloudflare.com:3478" }, { urls: "stun:stun.l.google.com:19302" }];
  try {
    const r = await fetch("/api/turn", { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const d = await r.json();
    if (d.iceServers?.length) return { debug: 0, config: { iceServers: d.iceServers } };
  } catch {}
  return { debug: 0, config: { iceServers: base } };
}
