# Finca San Nicolás (Android)

Aplicación de manejo de la finca (crianza de pollos): lotes, alimentación, costos, beneficio y ventas. Funciona sin conexión dentro de un WebView Android; los datos se guardan en `localStorage` del teléfono y la actualización se hace desde la propia app leyendo `version.json`.

## Estructura

- `src/`: código fuente editable de la app.
  - `index.html`: plantilla HTML (cascaron, CSP, barra, navegación); el build inserta el CSS, el JS y la capa de UI.
  - `css/estilos.css`: una sola hoja de estilos con los tokens en `:root`.
  - `js/motor/`: estado local, tabla ROSS y existencias, ambiente, alimentación, aves, esquema local y validación transaccional.
  - `js/vistas/`: una vista por módulo (Inicio, Lotes, Ambiente, Alimentación, Inventario, Beneficio/Ventas, Finanzas, Tratamientos, Respaldo/Configuración…).
  - `js/nucleo/`: registro de vistas, `render`, acciones de formularios, edición, navegación, copias JSON, paneles y arranque.
  - `js/componentes/`: iconos, avisos, componentes visuales 1.41/1.50 y auto-render.
  - `js/capas/`: capas incrementales de versiones anteriores (`ui146.js`, `ui152.js`, `ui153.js`, `ui154.js`, `ui156.js`, `ui161.js`); se cargan después del script principal igual que antes. `ui161.js` trae el modo claro/oscuro, los iconos SVG y los gráficos tocables del rediseño 1.61.
  - `js/lib/`: `qr.js` y `abastecimiento.js` (motor puro FIFO).
  - `js/orden.json`: orden en que se concatenan los módulos del script principal (así el HTML resultante es idéntico al de 1.54.0).
  - `js/diagnostico.js`, `js/ui137.js`: scripts que el HTML inserta en sus `<script>` con id propio.
  - `assets/`: fotos (`pollo_1.png`, `pollo_2.png`, sacos); `icon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`, `sw.js`, `LEEME.txt`, `QR-LICENSE.txt`.
  - `Manrope.woff2`: tipografía Manrope del rediseño 1.61 (local, sin conexión; la inserta el build en la raíz de los assets).
- `build/`: construye assets y APK desde `src/` (Python 3.12, sin Android SDK).
  - `build/build_apk.py`: ensambla el HTML/SW, parchea el manifiesto binario y escribe un zip reproducible.
  - `build/axml.py`: cambia `versionName` y `versionCode` en `AndroidManifest.xml` binario.
  - `build/base/Finca_San_Nicolas_base.apk`: APK base fijo con la parte nativa de 1.54.0 (`AndroidManifest.xml`, `resources.arsc`, `classes.dex`, `classes2.dex`); no lleva assets.
  - `build/tools/apksig.jar`, `FirmarApk.java`, `VerificarApk.java`: firma v2 opcional con la llave original.
- `qa/`: suites de Chromium/Playwright con datos sintéticos: `test_humo.py` (11), `test_extension45.py` (65), `test_extension46.py` (38), `test_p1_153.py` (33), `test_p2_154.py` (65), `test_dialogos155.py` (47), `test_v156_qr_pdf.py` (50), `test_v157_sin_recover148.py` (20), `test_fix_drive_sync.py` (32, arreglo de la sincronización con Drive) y `test_drive_corregir_159.py` (60, correcciones desde Drive, cuadres desfasados y falta por lote), `test_drive_corregir_160.py` (75, actualizar desde Drive sin quedar trabada: selector automático, nombres con « (1)», conexión y reescritura al aplicar) y `test_visual_160.py` (118, modernización visual a 320/360/412 px: sin desborde, letra mínima 12 px, objetivos de 44 px, un solo acento y cálculos intactos; en 1.61 solo cambian las comprobaciones de marca) y `test_visual_161.py` (94, rediseño 1.61 en todas las pantallas y pestañas: tema oscuro y modo claro, contraste AA, sin superficies claras antiguas, iconos SVG sin emojis, gráficos tocables del Inicio/Finanzas/Alimento, dona del reparto, estados vacíos con botón, transición y cálculos intactos).
- `.github/workflows/ci.yml`: construye desde `src/` dos veces (comprueba sha256), verifica equivalencia con el APK publicado en `main` y corre todas las suites en push y PR.
- `Finca_San_Nicolas_Android_1_61_0.apk` + `version.json`: versión publicada actual, la que lee el actualizador (`apkUrl` en la raíz de `main`). Los APK anteriores están en GitHub Releases (un tag `vX.Y.Z` por versión).

## Cómo se construye

```bash
python3 build/build_apk.py --version 1.61.0 --version-code 202612070 --sign \
  --out dist/Finca_San_Nicolas_Android_1_61_0.apk --assets-dir /tmp/build-assets
```

- `--version` es la versión entrante (`X.Y.Z`); sella la etiqueta visible (`Android X.Y.Z`), la constante de versión de la capa P2 y el nombre de caché de `sw.js`.
- `--version-code` es el `versionCode` de Android; si se omite y la versión coincide con `version.json`, se toma de ahí.
- `--sign` firma v2 con la llave original. Lee las variables de entorno `FINCA_KEYSTORE`, `FINCA_KEY_ALIAS` (por defecto `finca-san-nicolas`), `FINCA_STORE_PASS` y `FINCA_KEY_PASS`; nunca guardes contraseñas ni la `.jks` en el repositorio (la llave está en la carpeta privada de Drive y las temporales se borran al terminar). Sin `--sign` el APK sale sin firmar (sirve para pruebas).
- `--assets-dir` copia los assets ensamblados (los usan las suites).
- `--verify-apk RUTA` compara byte a byte todas las entradas del rebuilt con un APK de referencia (por ejemplo la 1.54.0 publicada).
- Reproducible: mismos `src/` + mismo APK base + misma versión + misma llave dan el mismo sha256 (zip con fecha y orden fijos, sin metadatos variables, firma v2 determinista). Se comprueba en CI construyendo dos veces y con `cmp`.

Para probar localmente:

```bash
python3 -m pip install playwright pillow
python3 -m playwright install chromium
python3 build/build_apk.py --version 1.61.0 --version-code 202612070 --out /tmp/rebuild.apk --assets-dir /tmp/rebuild-assets
python3 qa/test_humo.py --assets /tmp/rebuild-assets
python3 qa/test_extension45.py --assets /tmp/rebuild-assets
python3 qa/test_p1_153.py --assets /tmp/rebuild-assets
python3 qa/test_p2_154.py --assets /tmp/rebuild-assets --apk /tmp/rebuild.apk
python3 qa/test_v157_sin_recover148.py --assets /tmp/rebuild-assets --apk /tmp/rebuild.apk
python3 qa/test_fix_drive_sync.py --assets /tmp/rebuild-assets
python3 qa/test_drive_corregir_159.py --assets /tmp/rebuild-assets
python3 qa/test_drive_corregir_160.py --assets /tmp/rebuild-assets
python3 qa/test_visual_160.py --assets /tmp/rebuild-assets
python3 qa/test_visual_161.py --assets /tmp/rebuild-assets
```

## Publicar una versión nueva

1. Edita `src/` (el código, no los APK) y corre las suites.
2. Construye con `--sign` (llave de Drive) y sube el APK firmado a la raíz con `version.json` actualizado (`versionName`, `versionCode`, `sha256`, `apkUrl` y `notes`).
3. Los APK anteriores ya no van a la raíz: se suben como Release con tag `vX.Y.Z` y se retiran del commit. La app solo necesita el APK actual en la raíz para actualizarse.
