# 1.56.0 — lector de QR y exportar PDF

**Base:** `main` en `02cf6e4` (1.55.0 publicada, `versionCode 202612064`, merge `1ad37a7`).
**Rama:** `codex/v156-qr-pdf`, mergeada a `main`.
**Sin tocar:** la tabla `ROSS_MIXTA_2022`, los horarios, los cálculos de manejo, los datos de la finca (localStorage del teléfono o Drive) ni la carpeta privada de firma.

## 1. Qué cambió

### 1.1 Lector de QR (sin conexión)

- **Decodificador:** se embebió **jsQR 1.4.0** (Apache-2.0, `src/js/lib/jsQR.js`, minificado con terser, sin `eval` ni cambios de comportamiento) y su licencia (`src/jsQR-LICENSE.txt` → asset `jsQR-LICENSE.txt`). El README y la licencia viajan en el APK. No necesita conexión ni permisos: se lee en el propio teléfono.
- **Capa nueva `src/js/capas/ui156.js`** (se carga después de `ui154.js`, igual que las capas anteriores) con:
  - Botón **«Leer QR»** en **Beneficio** (junto a «Existencias de pollo entero»), en **Ventas** (historial), en **Clientes** (módulo y pestaña de Ventas) y en el **detalle del pollo**: cada fila de «Pollos beneficiados» tiene ahora **«Ver ficha»**, que abre la ficha del pollo con su botón **«Leer otro QR»**.
  - El lector ofrece **«Tomar foto»** (`<input type="file" accept="image/*" capture="environment">`) y **«Elegir imagen»** (`<input type="file" accept="image/*">`), más la entrada manual del código como respaldo. La imagen se puede ver en miniatura antes de leerla.
  - Al elegir una imagen se dibuja en un `canvas` (varias escalas hasta 1600 px, `inversionAttempts: attemptBoth`) y se decodifica con `jsQR`; sirve para QRs generados por `qr.js` de la app (etiquetas de pollo/beneficio `P-XXXX`, códigos de seguimiento `R-XXXX`, códigos de venta con varias aves y apartados).
  - Con un código conocido navega al módulo que corresponde y abre la ficha: **pollo** → Beneficio + ficha del pollo (lote, fecha de beneficio, peso, costo/libra, costo del pollo, estado, venta/cliente/saldo si se vendió, ave de seguimiento si la tiene); **venta** → Ventas → historial + detalle de la venta (cliente, fecha, pollos, peso, precio, total, cobrado, saldo, pago); **apartado** → Ventas + detalle; **ave de seguimiento** → Lotes + ficha del ave.
  - Con un código que no está en la finca muestra **«Ese código no es de esta finca»** (en el lector y en el aviso) y no cambia de módulo.
- **Cámara en Android (evaluado):** el puente nativo de este APK (`MainActivity$1.onShowFileChooser`, fijo en el APK base) abre `ACTION_OPEN_DOCUMENT` con `*/*` e ignora `accept`/`capture`. Por eso, en el teléfono los dos botones abren el selector de archivos del sistema (desde ahí se elige una foto reciente de la cámara o una imagen guardada); la cámara directa dentro de la app exigiría cambiar ese método nativo (o pedir permiso de cámara y `getUserMedia`). Se dejó documentado y sin añadir permisos: la ruta de archivo ya funciona sin permisos. En un navegador, `capture="environment"` abre la cámara trasera cuando el dispositivo lo permite.
- **CSP y assets:** la CSP no cambió (`script-src 'self' 'unsafe-inline'`, `img-src 'self' data: blob:` ya alcanza para la miniatura y los scripts locales). `index.html` carga `jsQR.js` y `ui156.js`; `sw.js` los añade a la lista de caché (la caché de la versión cambia a `v1-56-0-ext45`).

### 1.2 Exportar PDF (sin conexión)

- Generador propio dentro de `ui156.js` (sin librerías): PDF 1.4 **100 % ASCII**, fuentes Helvetica/Helvetica-Bold con `WinAnsiEncoding` (los acentos van escapados en octal), varias páginas con salto de tabla y cabecera repetida, pie con paginación y fecha/hora de generación en hora de Bogotá.
- **Contenido de los informes** (encabezado, período, resumen, tabla, pesos sin decimales y fechas locales):
  - **Rentabilidad** (Finanzas → Rentabilidad): resultado provisional, ventas registradas, costo registrado de los lotes, Nequi, efectivo, cartera y número de lotes; tabla «Costos por lote» (lote, costo registrado, costo por libra, estado).
  - **Ventas** (Ventas → «Ventas y despachos»): período del registro, total vendido, cobrado y por cobrar; tabla de ventas (fecha, cliente, código, peso, precio, total, cobrado, saldo, pago) y fila de totales.
  - **Resumen de la finca** (Respaldos → tarjeta «Resumen en PDF»): lotes y aves, pollos disponibles, alimento, ventas, caja, cartera y resultado; tablas de lotes y de alimento/existencias.
- **Botón «Descargar PDF»** en Finanzas → Rentabilidad, en Ventas (historial) y en Respaldos (tarjeta «Resumen en PDF»).
- **Guardado:** usa el mismo mecanismo que la copia JSON: `FincaAndroid.exportFile(nombre.pdf, 'application/pdf', contenido)` en Android (selector de archivos del sistema, como el respaldo) y descarga por `Blob` + `<a download>` en Chromium/navegador.

### 1.3 Mecanismo Android: parche de 2 bytes en `classes.dex` (evaluado)

Al revisar el puente nativo del APK base se encontró que `DeviceActions.exportFile` solo acepta nombres terminados en `.json` o `.ics`: cualquier otro (`.pdf`, `.csv`) retorna en silencio sin abrir el selector. Por eso el CSV de la 1.54 no se estaba guardando en el teléfono y el PDF tampoco podría.

- **Cambio nativo mínimo:** en `build/base/Finca_San_Nicolas_base.apk` (`classes.dex`) se cambió un `return-void` (2 bytes: `0e 00`) por `goto +1` (`28 01`) en `MainActivity$DeviceActions.exportFile`, de modo que siempre entra a la única rama existente que abre `ACTION_CREATE_DOCUMENT` y escribe los bytes. No se añadieron permisos ni métodos ni clases; el tamaño del dex no cambia.
- Se recalcularon el SHA-1 y el Adler-32 del encabezado del dex. El APK final se firma de nuevo con la llave original (v2), como siempre.
- **Reproducible:** el parche está en `build/parche_exportar_156.py`; la base nueva tiene sha256 `eec2fb64…3196` y `build/build_apk.py` la verifica. La base anterior era `da2c37ba…bb29` (todas las versiones hasta 1.55.0).
- **Riesgo evaluado:** es un cambio de flujo de bytes en un método existente, verificado con el desensamblador (`build/parche_exportar_156.py --verificar`), con el certificado v2 y con las suites; no se puede probar la instalación/guardado real en Android desde el sandbox, así que queda para la prueba en el teléfono de Juan. Si en el teléfono el selector no guardara, el plan B es usar el puente `FincaAndroid.print()` (Android permite «Guardar como PDF» sin cambios nativos).
- **Efecto secundario bueno:** el guardado de CSV de la 1.54 (ventas, gastos, movimientos) queda habilitado por el mismo motivo.

### 1.4 Versión y notas

- `ui154.js`: notas de versión actualizadas a 1.56.0.
- `build/build_apk.py`: copia `jsQR.js`, `ui156.js` y `jsQR-LICENSE.txt` a los assets; CSP y manifiesto sin cambios.

## 2. Qué se probó

Todas las suites sobre los **assets del APK firmado 1.56.0** con Chromium/Playwright (`/usr/bin/google-chrome`) a 390×844 y datos sintéticos:

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` | **11/11** |
| `qa/test_extension45.py` | **65/65** |
| `qa/test_extension46.py` | **38/38** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` (incluye manifiesto y APK) | **65/65** |
| `qa/test_dialogos155.py` | **47/47** |
| `qa/test_v156_qr_pdf.py` (**nueva**) | **50/50** |

`qa/test_v156_qr_pdf.py` cubre:

- **Lector:** carga de `jsQR` y de `qr.js`; botón «Leer QR» en Beneficio, Ventas y Clientes; campos de cámara (`accept=image/* capture=environment`) y galería; QR generados con el `qr.js` de la app para P-0001 (disponible), P-0002 (vendido, con venta), P-0003 (apartado, también por código manual), P-0004/P-0005 (código de venta de varias aves), R-0001 (ave de seguimiento) y X-9999 (desconocido → «Ese código no es de esta finca», sin abrir ficha); navegación automática a Beneficio/Ventas/Lotes; ficha del pollo con «Ver en Beneficio», «Ver venta», «Leer otro QR» y «Cerrar»; «Ver ficha» en Beneficio y lector desde el detalle del pollo.
- **PDF:** descarga real de los tres informes comprobando nombre de archivo, cabecera `%PDF-1.4`, tabla `xref` con offsets válidos, `%%EOF`, texto con «Finca San Nicolás», período, resumen con los totales del caso de prueba, tablas, pesos sin decimales (ningún importe con céntimos), fechas locales, sello de generación y pie de página; PDF de 70 ventas con varias páginas y numeración; comprobación del puente Android simulado (`FincaAndroid.exportFile` recibe nombre `.pdf`, mime `application/pdf`, contenido ASCII que empieza por `%PDF-1.4`); y con `--apk` verifica el parche del dex y que `assets/ui156.js`, `assets/jsQR.js` y la licencia están dentro del APK.

**Validación de los PDF:** además de la suite, los tres PDF reales pasaron `qpdf --check` («No syntax or stream encoding errors found») y `pdftotext -layout` mostró encabezado, resumen, tabla y pie completos.

**Con datos reales** (copia del 26 dic, `/tmp/finca/data_latest.json`: 2 lotes, 87 movimientos; se añadieron a la copia de prueba 2 compras heredadas de bolsas, un beneficio de 2 aves de 900 g en Lot-001 y una venta ocasional de P-0001 por $ 27.000 para ejercitar lector y PDF):
- Lector: etiqueta QR de P-0001 generada por el `qr.js` de la app → ficha del pollo con lote Lot-001, peso 1 lb + 400 g, costo provisional $ 14.432, venta de $ 27.000; código desconocido → mensaje exacto.
- PDF Rentabilidad: 2 lotes, costos $ 562.833 (Lot-001, parcial) y $ 438.814 (Lot-002), ventas $ 27.000, efectivo $ 27.000, período 15/11/2026–28/12/2026. PDF Ventas: 1 venta, total/cobrado $ 27.000. PDF Resumen: 2 lotes activos, 76 aves vivas, 1 pollo disponible.
- Capturas en `v156/capturas/`: etiqueta QR de P-0001, pantalla del lector, ficha tras leer el QR, código desconocido y los tres PDF en pagina 1.

**Construcción y firma:**

- Dos builds sin firmar de 1.56.0 dan el mismo sha256 (`25977685996968b2954c9fa677e0a41d17299333e04b0db3cb4c0f9c60d6de45`, 416.486 bytes).
- Dos builds firmados con la llave original dan el mismo sha256 (`4d1d739a1b82556cc99230f4f9e3b8518e2d36473cb8b265d5e1a42efd80d983`, 423.617 bytes), firma v2 verificada y certificado `054869c3…cb05`.
- La llave y el txt de contraseñas se descargaron temporalmente de la carpeta privada de Drive, se usaron solo por variables de entorno y se borraron; las contraseñas no se guardaron en notas, commits, MEMORY ni mensajes.

## 3. Publicación

- `version.json`: `versionName 1.56.0`, `versionCode 202612065`, `sha256 4d1d739a…d983`, `apkUrl` a `.../main/Finca_San_Nicolas_Android_1_56_0.apk` y `notes` con las novedades.
- En la raíz queda solo `Finca_San_Nicolas_Android_1_56_0.apk`; la 1.55.0 se conservó como Release `v1.55.0` (y 1.54.0 y anteriores ya estaban en Releases).
- Actualizador comprobado: la 1.55.0 instalada (assets del APK 1.55.0) con el `version.json` de `main` muestra «Nueva versión 1.56.0» y sus novedades (captura en `v156/capturas/`).

## 4. Qué queda

- **Instalar y probar la 1.56.0 en el teléfono**: lectura con foto (el selector del teléfono abre Archivos/Fotos; la cámara directa requiere cambio nativo), guardado del PDF/CSV con el selector de archivos y comprobar que la 1.55.0 ofrece la actualización.
- **Cámara directa en Android** (opcional): cambiar `onShowFileChooser` del puente nativo o añadir permiso de cámara + `getUserMedia`; evaluado y no necesario para leer etiquetas eligiendo una foto.
- **Drive con dos teléfonos** (sincronización entre dos custodios): pendiente.
- **La llave fuera de Drive** (segundo custodio / gestor de contraseñas): paso de Juan.
- **`recover148`** (corrección antigua de la finca aún en el código): fuera de esta versión.
