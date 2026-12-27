// Pruebas de las funciones que no necesitan navegador: node --test pruebas/
import test from "node:test";
import assert from "node:assert/strict";
import { nuevaPresentacion, moverExpositor, instantanea, fusionar, sanear, urlSegura, geometria, esc, hora } from "../js/comun.js";

const conExpositores = (...n) => { const p = nuevaPresentacion("x"); p.expositores = n.map((nombre, i) => ({ id: "id" + i, nombre, push: "p" + i })); return p; };

test("subir a un expositor conserva quién sale en cada diapositiva", () => {
  const p = conExpositores("Ana", "Beto", "Caro");
  p.asignacion = [0, 1, 2, -1];
  const antes = p.asignacion.map((a) => p.expositores[a]?.nombre);
  moverExpositor(p, 2, 1);
  assert.deepEqual(p.expositores.map((e) => e.nombre), ["Ana", "Caro", "Beto"]);
  assert.deepEqual(p.asignacion.map((a) => p.expositores[a]?.nombre), antes);
  moverExpositor(p, 0, -1); // el primero no sube más
  assert.equal(p.expositores[0].nombre, "Ana");
});

test("el editor no borra las notas escritas en el presentador", () => {
  const leida = nuevaPresentacion("x"); leida.notas = ["uno", "dos", ""];
  const base = instantanea(leida), editor = structuredClone(leida), guardada = structuredClone(leida);
  editor.notas[0] = "uno (editor)"; guardada.notas[1] = "dos (presentador)"; guardada.camara.pos = { x: 1, y: 2, w: 13 };
  fusionar(base, editor, guardada);
  assert.deepEqual(editor.notas, ["uno (editor)", "dos (presentador)", ""]);
  assert.deepEqual(editor.camara.pos, { x: 1, y: 2, w: 13 });
});

test("borrar una nota en el editor sí se respeta", () => {
  const p = nuevaPresentacion("x"); p.notas = ["hola"];
  const base = instantanea(p), g = structuredClone(p); p.notas[0] = "";
  assert.deepEqual(fusionar(base, p, g).notas, [""]);
});

test("solo se aceptan direcciones web", () => {
  for (const u of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "data:text/html,x", "file:///c:/x", "blob:https://a/b", "", null, "no es url"]) assert.equal(urlSegura(u), "", String(u));
  assert.equal(urlSegura("https://ejemplo.pe/a?b=1"), "https://ejemplo.pe/a?b=1");
});

test("una presentación importada con datos hostiles queda limpia", () => {
  const p = sanear({
    id: '"><img src=x onerror=alert(1)>', nombre: 5, duracion: "abc", expositores: [{ nombre: "A", push: "x&y=javascript:", fuente: "otra" }],
    links: [[{ url: "javascript:alert(1)", x: 1 }, { url: "https://bien.pe", x: 900, y: 1, w: 1, h: 1 }]], asignacion: [0, 7, "1"],
    recursos: [{ id: "../../x", tipo: "web", url: "https://a.pe" }, { id: "ok1", tipo: "web", url: "javascript:1" }, { id: "ok2", tipo: "pdf", nPag: 2, tipoArchivo: "image/svg+xml" }, { id: "ok3", tipo: "raro" }],
    tema: { fondo: "red;background:url(x)", acento: "#12ab34" }, camara: { modo: "x", forma: '"><b>' },
  });
  assert.match(p.id, /^\w+$/); assert.match(p.expositores[0].push, /^\w+$/); assert.equal(p.expositores[0].fuente, "local");
  assert.deepEqual(p.links[0].map((l) => [l.url, l.x]), [["https://bien.pe/", 100]]);
  assert.deepEqual(p.asignacion, [0, -1, -1]);
  assert.deepEqual(p.recursos.map((r) => [r.id, r.tipoArchivo]), [["ok2", ""]]);
  assert.deepEqual(p.tema, { fondo: "#0B2545", acento: "#12ab34" });
  assert.equal(p.camara.forma, "circulo"); assert.equal(p.duracion, 15); assert.equal(p.nombre, "Presentación sin título");
});

test("lo que Escena exporta se importa igual", () => {
  const p = nuevaPresentacion("Mía"); p.notas = ["a", "b"]; p.metas = [30, 0]; p.asignacion = [0, -1]; p.links = [[{ url: "https://a.pe/", x: 1, y: 2, w: 3, h: 4 }], []];
  p.encuestas = [{ id: "enc12345", pregunta: "¿Sí?", opciones: ["Sí", "No"] }]; p.camara.pos = { x: 10, y: 20, w: 15 };
  const q = sanear(JSON.parse(JSON.stringify(p)));
  for (const k of ["id", "nombre", "notas", "metas", "asignacion", "links", "expositores", "encuestas", "tema", "camara"]) assert.deepEqual(q[k], k === "expositores" ? p[k].map((e) => ({ ...e, fondo: "normal" })) : p[k], k);
});

test("ninguna cámara queda fuera de la pantalla", () => {
  for (const diseno of ["lado", "superpuesta"]) for (const tam of ["s", "m", "l"]) for (const modo of ["uno", "todos"]) for (const esquina of ["abajo-derecha", "arriba-izquierda"]) for (let n = 1; n <= 8; n++)
    for (const c of geometria({ diseno, tam, modo, esquina, forma: "circulo" }, n, 0).cams) {
      const d = JSON.stringify({ diseno, tam, modo, esquina, n, c });
      assert.ok(c.x >= -0.01 && c.x + c.w <= 100.01, d); assert.ok(c.y >= -0.01 && c.y + c.h <= 100.01, d);
    }
});

test("textos y tiempos", () => {
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;");
  assert.equal(hora(75.9), "01:15"); assert.equal(hora(-3), "00:00");
});
