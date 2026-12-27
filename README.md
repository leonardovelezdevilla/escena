# Escena

Presenta diapositivas con la cámara de uno o varios expositores en una sola ventana para compartir en Teams, Meet o Zoom, con vista de presentador privada (notas, siguiente diapositiva y cronómetro).

- Sube la presentación en PDF; los hipervínculos se abren dentro de la presentación.
- Copia las notas del orador desde el .pptx original.
- Expositores con la cámara de la computadora o desde otro dispositivo (VDO.Ninja).
- Sin cámara (solo diapositivas), un solo espacio que cambia de expositor, o todos a la vez; círculo, redondeado o rectángulo; cámara al costado o encima.
- Navegador en vivo: captura una pestaña de tu navegador con tus sesiones, la ves en privado y la muestras al público solo cuando quieras.
- Recursos para saltar: otros PDF, imágenes, videos, YouTube y páginas web.
- Pizarra: láser, lápiz, resaltador, líneas, flechas, recuadros, texto, borrador y hoja en blanco, con exportación a PNG o PDF; subtítulos en vivo, encuestas con QR, preguntas y reacciones del público, control desde el celular, indicador de conexión de cámaras, cámara que se mueve y redimensiona, desenfoque de fondo en el navegador, modo ensayo con tiempos por diapositiva y grabación.
- Lista de verificación antes de empezar (ventana compartida, cámaras, micrófono, celular, notas).
- Se instala como app (PWA) y funciona sin internet una vez abierta.
- Todo se guarda en el navegador (IndexedDB). Exporta e importa en .zip.

Sitio estático sin compilación: `index.html` (biblioteca y editor), `presentador.html`, `pantalla.html`, `movil.html` (control y votos desde el celular), `guia.html`.
Librerías incluidas en `vendor/`: pdf.js 4.10, JSZip 3, PeerJS 1.5, qrcode-generator 1.5 y MediaPipe Selfie Segmentation.

## Usar o contribuir

Sitio en vivo: https://escena.velezdevilla.com (también https://escena-ehu.pages.dev)

En la portada, «Probar con un ejemplo» crea una presentación lista para ver las tres ventanas sin tener un PDF a mano.

Para ejecutarlo en tu computadora basta servir la carpeta con cualquier servidor estático, por ejemplo `python -m http.server`, y abrir `http://localhost:8000`.
Las propuestas y mejoras son bienvenidas mediante *issues* y *pull requests*.

## Pruebas

`node --test pruebas/*.test.mjs` (Node 20 o superior, sin instalar nada). Cubren la geometría de las cámaras, la unión de cambios entre ventanas, la importación de archivos .zip y el acceso a las credenciales TURN. Corren solas en cada *push*.

## Licencia

Código abierto bajo la licencia MIT. Las librerías de `vendor/` conservan sus propias licencias (pdf.js: Apache 2.0; JSZip: MIT o GPLv3; PeerJS: MIT; qrcode-generator: MIT; MediaPipe: Apache 2.0).

Elaborado por Leonardo Vélez de Villa Granda.
