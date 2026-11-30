# Escena

Presenta diapositivas con la cámara de uno o varios expositores en una sola ventana para compartir en Teams, Meet o Zoom, con vista de presentador privada (notas, siguiente diapositiva y cronómetro).

- Sube la presentación en PDF; los hipervínculos se abren dentro de la presentación.
- Copia las notas del orador desde el .pptx original.
- Expositores con la cámara de la computadora o desde otro dispositivo (VDO.Ninja).
- Un solo espacio que cambia de expositor, o todos a la vez; círculo, redondeado o rectángulo; cámara al costado o encima.
- Recursos para saltar: otros PDF, imágenes, videos, YouTube y páginas web.
- Láser y resaltador, subtítulos en vivo, encuestas con QR, control desde el celular, indicador de conexión de cámaras, modo ensayo con tiempos por diapositiva y grabación.
- Todo se guarda en el navegador (IndexedDB). Exporta e importa en .zip.

Sitio estático sin compilación: `index.html` (biblioteca y editor), `presentador.html`, `pantalla.html`, `movil.html` (control y votos desde el celular), `guia.html`.
Librerías incluidas en `vendor/`: pdf.js 4.10, JSZip 3, PeerJS 1.5 y qrcode-generator 1.5.

## Usar o contribuir

Sitio en vivo: https://escena.velezdevilla.com

Para ejecutarlo en tu computadora basta servir la carpeta con cualquier servidor estático, por ejemplo `python -m http.server`, y abrir `http://localhost:8000`.
Las propuestas y mejoras son bienvenidas mediante *issues* y *pull requests*.

## Licencia

Código abierto bajo la licencia MIT. Las librerías de `vendor/` conservan sus propias licencias (pdf.js: Apache 2.0; JSZip: MIT o GPLv3; PeerJS: MIT; qrcode-generator: MIT).

Elaborado por Leonardo Vélez de Villa Granda.
