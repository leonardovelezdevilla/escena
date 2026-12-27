// Presentación de ejemplo: se dibuja en el momento, sin descargar nada, para conocer Escena sin tener un PDF a mano.
import { nuevaPresentacion, uid } from "./comun.js";

const W = 1920, H = 1080, TINTA = "#12263A", PETROLEO = "#0E6E78", FONDO = "#F6F3EC", ACENTO = "#E0912F";

function lamina(dibujar) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.fillStyle = FONDO; x.fillRect(0, 0, W, H); x.textBaseline = "alphabetic";
  dibujar(x);
  return new Promise((ok, mal) => c.toBlob((b) => (b ? ok(b) : mal(new Error("lámina"))), "image/jpeg", 0.9));
}
const fuente = (x, peso, px) => (x.font = `${peso} ${px}px "Segoe UI", system-ui, Arial, sans-serif`);
function escribir(x, t, px, py, { tam = 48, peso = 400, color = TINTA, ancho = 1500, alto = 1.3 } = {}) {
  fuente(x, peso, tam); x.fillStyle = color;
  let linea = "", y = py;
  for (const palabra of t.split(" ")) {
    const prueba = linea ? linea + " " + palabra : palabra;
    if (x.measureText(prueba).width > ancho && linea) { x.fillText(linea, px, y); linea = palabra; y += tam * alto; } else linea = prueba;
  }
  x.fillText(linea, px, y);
  return y + tam * alto;
}

export async function presentacionEjemplo() {
  const p = nuevaPresentacion("Ejemplo: así se presenta con Escena");
  p.texto = "Ejemplo de Escena"; p.duracion = 5;
  p.slides = [
    await lamina((x) => {
      x.fillStyle = PETROLEO; x.fillRect(0, 0, W, H);
      x.fillStyle = "#13838F"; x.beginPath(); x.arc(1560, 860, 420, 0, 7); x.fill();
      x.fillStyle = ACENTO; x.beginPath(); x.arc(1560, 860, 170, 0, 7); x.fill();
      escribir(x, "Tú ves tus notas. El público ve esto.", 140, 420, { tam: 112, peso: 700, color: "#FFFFFF", ancho: 1250, alto: 1.12 });
      escribir(x, "Avanza con la flecha derecha.", 140, 860, { tam: 46, color: "#D8EEF0", ancho: 1000 });
    }),
    await lamina((x) => {
      escribir(x, "Tres ventanas, cada una con su trabajo", 140, 210, { tam: 78, peso: 700 });
      [["Presentador", "Notas, siguiente diapositiva y cronómetro. Solo la ves tú."], ["Pantalla", "La que compartes en Teams, Meet o Zoom."], ["Celular", "Avanza, lee tus notas y recibe preguntas del público."]].forEach(([t, d], i) => {
        const px = 140 + i * 560;
        x.fillStyle = "#FFFFFF"; x.fillRect(px, 360, 520, 480);
        x.fillStyle = [PETROLEO, ACENTO, TINTA][i]; x.fillRect(px, 360, 520, 120);
        escribir(x, t, px + 36, 438, { tam: 48, peso: 700, color: "#FFFFFF", ancho: 450 });
        escribir(x, d, px + 36, 570, { tam: 40, ancho: 450 });
      });
    }),
    await lamina((x) => {
      escribir(x, "Dibuja sobre la diapositiva", 140, 210, { tam: 78, peso: 700 });
      escribir(x, "Elige «Lápiz» o «Flecha» y marca la barra más alta.", 140, 300, { tam: 44 });
      [["Ene", 38], ["Feb", 52], ["Mar", 47], ["Abr", 71], ["May", 90]].forEach(([m, v], i) => {
        const px = 260 + i * 300, h = v * 5;
        x.fillStyle = i === 4 ? ACENTO : PETROLEO; x.fillRect(px, 920 - h, 190, h);
        escribir(x, m, px + 52, 985, { tam: 42 }); escribir(x, String(v), px + 66, 900 - h, { tam: 42, peso: 700 });
      });
      x.fillStyle = TINTA; x.fillRect(200, 920, 1560, 4);
      escribir(x, "Datos inventados", 140, 1048, { tam: 30, color: "#5B6976" });
    }),
    await lamina((x) => {
      escribir(x, "Ahora con lo tuyo", 140, 300, { tam: 100, peso: 700 });
      let y = 450;
      for (const t of ["1. Exporta tu PowerPoint a PDF.", "2. En «Mis presentaciones», crea una nueva y sube el PDF.", "3. Pulsa «Presentar» y comparte la ventana de Escena."]) y = escribir(x, t, 140, y, { tam: 54 }) + 34;
      x.fillStyle = PETROLEO; x.fillRect(0, 960, W, 120);
    }),
  ];
  p.links = p.slides.map(() => []);
  p.notas = [
    "Esta nota solo la ves tú.\n\nPulsa «Abrir ventana para compartir» para ver lo que vería el público en tu reunión.",
    "Cada ventana se mantiene sincronizada: si avanzas aquí, avanza en la que compartes y en el celular.",
    "Prueba el lápiz y la flecha. Con «Deshacer» recuperas incluso lo que borraste con «Borrar todo».",
    "Cierra esta vista con «← Mis presentaciones» y crea la tuya. Puedes eliminar este ejemplo desde su editor.",
  ];
  p.metas = [45, 60, 90, 45];
  p.asignacion = p.slides.map(() => -1);
  p.camara = { ...p.camara, modo: "ninguna" };
  p.encuestas = [{ id: uid(8), pregunta: "¿Dónde vas a presentar?", opciones: ["Teams", "Meet", "Zoom", "En persona"] }];
  return p;
}
