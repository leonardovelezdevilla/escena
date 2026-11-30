// Desenfoque de fondo en el navegador con MediaPipe Selfie Segmentation (incluido en vendor/selfie).
// Devuelve un <canvas> que muestra la cámara con el fondo borroso.
let cargando = null;
function cargar() {
  if (window.SelfieSegmentation) return Promise.resolve();
  cargando ||= new Promise((ok, mal) => {
    const s = document.createElement("script");
    s.src = new URL("../vendor/selfie/selfie_segmentation.js", import.meta.url).href;
    s.onload = ok; s.onerror = mal; document.head.appendChild(s);
  });
  return cargando;
}
export async function desenfocar(video, intensidad = 14) {
  await cargar();
  const base = new URL("../vendor/selfie/", import.meta.url).href;
  const seg = new window.SelfieSegmentation({ locateFile: (f) => base + f });
  seg.setOptions({ modelSelection: 1, selfieMode: false });
  const cv = document.createElement("canvas"), cx = cv.getContext("2d");
  seg.onResults((r) => {
    const w = r.image.width, h = r.image.height;
    if (cv.width !== w) { cv.width = w; cv.height = h; }
    cx.save();
    cx.clearRect(0, 0, w, h);
    cx.drawImage(r.segmentationMask, 0, 0, w, h);
    cx.globalCompositeOperation = "source-in";
    cx.drawImage(r.image, 0, 0, w, h);
    cx.globalCompositeOperation = "destination-over";
    cx.filter = `blur(${intensidad}px)`;
    cx.drawImage(r.image, 0, 0, w, h);
    cx.restore();
  });
  await seg.initialize();
  // setTimeout en lugar de requestAnimationFrame: sigue funcionando aunque la ventana quede tapada por otra
  const bucle = async () => {
    if (video.readyState >= 2) { try { await seg.send({ image: video }); } catch {} }
    setTimeout(bucle, 33);
  };
  bucle();
  return cv;
}
