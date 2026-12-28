# Cambios P2 de la auditoría y APK 1.54.0

**Base:** 1.53.0 publicada en `main` (commit `4d68809`, cambios P1).
**Rama:** `codex/p2-154-153` (desde `main`).
**APK publicado en `main`:** `Finca_San_Nicolas_Android_1_54_0.apk` (firmado v2 con la llave original, certificado SHA-256 `054869c3…cb05`), `versionCode 202612063`, `versionName 1.54.0`, SHA-256 `87e4a85c3bebda43d0c5d767ee0fcd273e2b6455f7ced123e9f5332530ac4318`.
**Auditoría aplicada:** `Auditoría Finca San Nicolás — ocho perfiles (28 dic 2026)` — lista P2 (P2-1 a P2-5).
**No se tocó:** el conteo de la extensión desde el día 46 (decisión aparte), `ROSS_MIXTA_2022`, horarios, validadores y motor de datos.

## Qué cambió

### P2-1 · Frontend: estilos, letra, iconos y avisos
- **Una sola hoja `<style>`**: los 18 bloques apilados del HTML se unieron en `<style id="p2-estilos-154">` conservando el orden de cascada, y las 3 hojas que creaban `ui146/ui152/ui153` se funden en esa misma al arrancar → **21 hojas → 1** en el DOM.
- **Tokens en un solo `:root`**: una regla `:root` con 13 pasos de letra (`--texto-xs` 12 px … `--texto-8xl` 27 px), 7 de espacio (`--esp-1` 4 px … `--esp-7` 32 px), 75 colores con nombre (los 30 del juego principal + los repetidos) y las 70 variables que ya existían consolidadas con su valor final. Usos: 268 `var(--texto-*)`, 247 `var(--esp-*)`, 253 `var(--color-*)`; 733 colores hex literales → 539 (el resto queda puntual, no repetido).
- **Letra mínima 12 px**: los 24 tamaños por debajo de 12 px (18 de 11 px, 5 de 10 px, 1 de `.72rem`) y los `clamp` con mínimo de 11 px suben a 12 px; los rótulos SVG del diagrama de ventilación (10 y 11 px) pasan a 12. Medido en los 12 módulos a 390 px: **0 textos con menos de 12 px** (antes 4 en Ambiente).
- **Una sola familia de iconos**: los emojis y glifos que se usaban como icono (🐓 🔔 📦 🌤 ⚖ 📅 💵 💠 🤝 📊 💳 ⚡ 🛒 👥 📍 ▤ ▣ ◈ ♙ ₱ ✚ ＋ ⌂ ◷ ☀ ⚙ ✓ ◉ ▦ ✎) se sustituyen por SVG de la familia propia (`ico141` + las nuevas del mismo trazo de 24×24). Las flechas ▸/▾ de los pliegues pasan a flechas CSS; el menú ☰, la flecha ‹ y los iconos del contexto (📍, 🌤) del HTML pasan a SVG propio.
- **`alert` → toast o hoja; `confirm`/`prompt` → hoja**: `window.alert` (72 llamadas en el código) se reemplazó por el toast para avisos cortos y por la hoja (diálogo de la app, el mismo estilo que los diálogos existentes) para textos largos. 20 confirmaciones y 3 `prompt` pasaron a la hoja de la app con `await` (quitar foto, anular compra, borrar duplicado, aceptar consumos estimados, devolver ave, cancelar traslado, corregir pesaje, abrir bulto, motivo de anulación, etc.). **Quedan 14 `confirm` nativos** porque su respuesta decide dentro de un validador o edición síncrona (salir sin guardar, guardar compra/venta con redondeo, importar copia, saldos de apertura, ración con iniciación, setSubstitution antiguo, etc.): el brief permitía dejarlos.

### P2-2 · UI/UX: Lotes, sustitución y bienvenida
- **Lotes en tres bloques**: cada lote abre con *Identidad y aves* (foto, nombre, día, estado, avance, edad, vivos, días sobre la meta), *Alimentación y costos* (próxima ración, etapas inicio/engorde, costo acumulado, costo por libra) y *Acciones* (4 acciones principales, «Más acciones» plegado y «Ficha del lote»). La **Ficha del lote** (fechas, precios, mortalidad, detalle de costos, plan, pollitos, alimento entre lotes) ya no se arma al abrir la pantalla: se arma al abrirla.
  - Medido con datos reales a 390 px: nodos **3.870 → 171**, pliegues **93 → 4**, botones **119 → 19**, tiempo de abrir Lotes **545 → 244 ms** (al abrir la ficha se arman sus ~2.300 nodos, bajo demanda).
- **Una sola sustitución de iniciación**: quedó un solo panel «Iniciación física durante engorde» por lote (`[data-f46-extra]`), con el estado, los gramos ya sustituidos, existencias de inicio y engorde y un solo botón (Activar / Desactivar). Al encender un lote con registros del mecanismo viejo (`feedSubstitutions`), éstos se pasan como **períodos históricos** al control nuevo (`feedControls146`) antes de añadir el período abierto; el arreglo viejo se conserva intacto (no se pierde ningún dato) y `substitutionAt` sigue dando el mismo resultado en el pasado. El botón **«Seguir con la ración del día 45»** queda aparte e intacto, y puede convivir con la sustitución.
- **Bienvenida del primer uso**: con la finca vacía, Inicio abre con la tarjeta «Bienvenido a Finca San Nicolás» y dos botones: **Registrar primer lote** (va a Lotes → Nuevo lote) y **Restaurar una copia** (va a Configuración → Respaldos y abre el selector de archivo).

### P2-3 · Datos
- **Esquema local 154 y migración pura**: el JSON guardado lleva `schema: 154`; al arrancar se aplica `p2MigrarEsquema154(data)`, una función pura (recibe y devuelve objeto, no toca `db` ni `localStorage`, sin datos de ninguna finca) que normaliza colecciones y añade `feedControls146` si falta. La copia JSON exportada lleva `schema: 154` en la raíz y en `data`; importar una copia vieja sin esquema la migra al vuelo.
- **Fuera las migraciones con datos de la finca**: se quitaron del código `migrate133` (payload cifrado), `migrate135` (compra del 10/12), `applyDelivery133`/`correctNoTransfer133`/`applyAuthorized133` y `rebuildLegacyNovemberLot` (reconstrucción del lote de noviembre). El código original quedó aparte en `p2_154/correcciones_finca_133_135.js`, **no cargado por la app** (solo para recuperar una copia antigua a mano). Los datos de Juan ya tienen las marcas `appliedDelivery133`, `noTransferCorrection133` y `feedPurchaseCorrection135`, así que no cambia ningún registro.
- **Aviso de cuota llena**: si el teléfono no deja guardar (`QuotaExceededError`), la app dice «No queda espacio en el teléfono para guardar. Tus datos anteriores no se cambiaron. Borra fotos o copias viejas y vuelve a guardar.» y revierte el cambio. En Respaldos → «Tus datos» se ve cuánto ocupan los registros (~107 KB con los datos reales).
- **Foto de perfil ≤150 KB**: las fotos nuevas se recortan y comprimen por pasos hasta caber en 150 KB (antes el límite de lectura era 400 KB). Las fotos ya guardadas siguen leyéndose igual.
- **Exportar CSV**: tres botones en Configuración → Respaldos («Exportar ventas (CSV)», «Exportar gastos (CSV)», «Exportar movimientos (CSV)»), con BOM para Excel y comillas escapadas. Ventas: fecha, código, cliente, aves, peso, precio, total, cobrado, saldo, forma de pago, estado, vencimiento. Gastos: una fila por compra con costo, pagado, saldo, forma de pago y estado. Movimientos: todos los movimientos con tipo, lote, producto/concepto, cantidad y costo.
- **Aviso de Open-Meteo**: en Configuración → Ubicación se explica que el clima se consulta en línea a Open-Meteo con latitud/longitud cada 15 minutos mientras la app está abierta, y que los registros no salen del teléfono.

### P2-4 · Marca
- **Logo propio**: un pollo simple en verde (SVG `icon.svg` + PNG 192 y 512 maskable) en la cabecera lateral, el avatar por defecto, el manifiesto y el icono de la app del APK (`res/drawable/finca_icon.png`); ya no se usa el emoji 🐓.
- **Un solo nombre**: `Finca San Nicolás` en el título de la ventana, la cabecera lateral, el manifiesto (`name` y `short_name`) y la etiqueta del APK. Se quitó «Gestión Avícola · Finca» / «Gestión Avícola Integral».
- **Manifiesto**: `theme_color` y `background_color` = `#265443`, el color de la cabecera de Inicio (verificado contra el color calculado del topbar), igual que `<meta name="theme-color">`.

### P2-5 · DevOps y seguridad
- **CSP en el HTML**: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.open-meteo.com https://raw.githubusercontent.com; …; object-src 'none'; base-uri 'self'; form-action 'self'`. Cero infracciones al recorrer los 12 módulos, CSV, foto y actualización.
- **WebView revisado en el APK**: el dex trae `MainActivity.shouldOverrideUrlLoading` que devuelve `isLocal(url)`; `isLocal` exige `https`, host `appassets.androidplatform.net` y sin puerto; `shouldInterceptRequest` sirve solo el origen local. Además la capa JS bloquea clics a enlaces externos y `window.open`. **No se tocó el código nativo**: solo se verificó.
- **`allowBackup`**: ya estaba apagado (`android:allowBackup="false"`) en el manifiesto; la prueba lo comprueba en el APK firmado.
- **Notas de versión**: `version.json` lleva `notes` (lista de cambios). En Configuración → Respaldos hay tarjeta «Novedades de la versión 1.54.0» y el botón «Buscar actualizaciones» ahora lee `version.json`, muestra las novedades de la versión nueva (o «Tienes la última versión» con las de la actual si ya está al día) y, al tocar «Instalar», llama al actualizador nativo; sin internet avisa y ofrece buscar la actualización.

## Qué se midió (390×844, datos reales del 26–28 dic, Chromium)

| Medida | Antes (1.53.0) | Después (1.54.0) |
|---|---|---|
| Hojas `<style>` en el DOM | 21 (18 del HTML + 3 capas) | **1** |
| Reglas `:root` | 6 | **1** (13 letra + 7 espacio + 75 color + 70 existentes) |
| Textos con letra < 12 px (12 módulos) | 4 (Ambiente, 10–11 px) | **0** |
| Emojis/glifos usados como icono | 30 tipos | **0** (SVG propia) |
| Lotes · nodos al abrir | 3.870 | **171** |
| Lotes · pliegues / botones | 93 / 119 | **4 / 19** |
| Lotes · tiempo de goTab | 545 ms | **244 ms** |
| Confirmaciones nativas (`confirm`) | 33 | **14** (el resto a la hoja) |
| `migrate133/135` y datos de la finca en el código | 5 bloques | **0** |
| `index.html` | 650.258 bytes | 652.514 bytes (se quitó ~10 KB de migraciones; suman tokens y CSP) |

- 0 errores JavaScript y `scrollWidth = 390` en los 12 módulos.
- **Extensión del día 45 intacta**: Lot-001 (día 48) con el panel «Seguir después del día 45» y su botón; Lot-002 (día 30) con su control; el botón y el descuento del día 45 se comportan igual con la sustitución única encendida o apagada.
- **Pruebas sobre los assets del APK firmado**:
  - `p2_154/qa/test_extension45.py` → **65/65**
  - `p2_154/qa/test_p1_153.py` → **33/33**
  - `qa/test_humo.py` → **11/11**
  - `p2_154/qa/test_p2_154.py` → **65/65** (P2-1 a P2-5 + manifiesto/servicios del APK)
- Firma: `apksig 8.7.3` vía Java, APK v2, `verified=true`, certificado SHA-256 `054869c35dc87091d8274f364de19cdfaffd396203c0dd3cf3a82a11f745cb05` (el mismo de 1.46.9/1.51.0/1.52.0/1.53.0). Manifiesto: `versionName=1.54.0`, `versionCode=202612063`, `allowBackup=false`.
- Capturas antes/después en `p2_154/capturas/`: inicio, lotes, alimentación, ambiente (y el diagrama SVG 10–11 → 12 px), bienvenida, respaldo con CSV y novedades, actualización con notas.

## Archivos de la rama

- `p2_154/ui154.js` — capa nueva: avisos con hoja/toast, iconos propios, Lotes en tres bloques con ficha a demanda, sustitución única, bienvenida, foto ≤150 KB, CSV, aviso de Open-Meteo, notas de versión y bloqueo de enlaces externos.
- `p2_154/patch_p2_154.py` — parche determinista sobre la base exacta 1.53.0: CSP, tema y nombre, marca, hoja de estilos única con tokens y mínimo 12 px, iconos estáticos, `alert/confirm/prompt` a la hoja, cuota llena, esquema puro y fuera migraciones con datos, carga de `ui154.js`, manifiesto, iconos y caché.
- `p2_154/build_apk154.py` — construye el APK 1.54.0 sin firmar desde el APK 1.53.0 exacto + assets (versión, icono de la app, caché).
- `p2_154/qa/test_p2_154.py` — suite nueva de P2 (65 comprobaciones).
- `p2_154/qa/test_p1_153.py` y `p2_154/qa/test_extension45.py` — suites anteriores apuntadas a la 1.54.0 (33 y 65).
- `p2_154/marca/` — `icon.svg`, `icon-192.png`, `icon-512.png` (fuente del logo).
- `p2_154/correcciones_finca_133_135.js` — correcciones antiguas de la finca sacadas del código, para usar solo a mano con una copia vieja.
- `p2_154/capturas/` — evidencia visual antes/después.
- `p2_154/INFORME.md` — este informe.

## Cómo se reproduce

```bash
python3 p2_154/patch_p2_154.py --base Finca_San_Nicolas_Android_1_53_0.apk --out /tmp/finca/p2/assets
python3 p2_154/build_apk154.py --base Finca_San_Nicolas_Android_1_53_0.apk --assets /tmp/finca/p2/assets --out /tmp/finca/p2/unsigned.apk
# firmar con la llave original (Drive, carpeta privada) usando apksig v2
python3 p2_154/qa/test_extension45.py --assets /tmp/finca/p2/signed_assets
python3 p2_154/qa/test_p1_153.py --assets /tmp/finca/p2/signed_assets
python3 qa/test_humo.py --assets /tmp/finca/p2/signed_assets
python3 p2_154/qa/test_p2_154.py --assets /tmp/finca/p2/signed_assets --apk Finca_San_Nicolas_Android_1_54_0.apk
```

## Qué quedó pendiente

- **Llave fuera de Drive con segundo custodio** (P2-5): es paso de Juan. Hoy la llave y las contraseñas siguen solo en la carpeta privada de Drive; se recomienda una copia cifrada fuera de Drive y un segundo custodio, y las contraseñas en un gestor. No se copiaron contraseñas a notas, commits ni mensajes; las copias temporales usadas para firmar se borraron al terminar.
- **14 `confirm` nativos** que deciden dentro de validadores/ediciones síncronas (salir sin guardar, guardar compras/ventas con redondeo, anular, importar copia, saldos de apertura, ración con iniciación…). Pasarlos a la hoja exige volver asíncronos esos validadores; queda para el siguiente ciclo.
- **Prueba en el teléfono de Juan** con la 1.54.0 (el sandbox no tiene teléfono ni WebView).
- **P3**: sacar el código a `src/` con build reproducible, CI que construya y pruebe, APKs viejos a Releases, `recover148` (otra corrección de la finca cifrada en el código), Drive con dos teléfonos, lector de QR y PDF.
- **Contar la extensión desde el día 46**: sigue sin tocarse, decisión aparte.
