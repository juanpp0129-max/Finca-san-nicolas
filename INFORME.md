# 1.57.0 — fuera recover148 (corrección antigua incrustada) del código y del arranque

**Base:** `main` en `35db64b` (1.56.0 publicada, `versionCode 202612065`, merge `b8e4efd`).
**Rama:** `codex/v157-sin-recover148`, mergeada a `main`.
**Sin tocar:** la tabla `ROSS_MIXTA_2022`, los horarios, los cálculos de manejo, los
datos de la finca (localStorage del teléfono o Drive) ni la carpeta privada de firma.

## 1. Qué cambió

### 1.1 Código y arranque

- **`src/js/nucleo/arranque.js`**: se quitó `await recover148();`. El arranque
  pasa de `db=p2MigrarEsquema154(db)` a `autoFeedToday()` sin recuperación
  automática antigua.
- **`src/js/vistas/respaldo.js`**: se borraron `fingerprint148()`,
  `localFingerprint148()` y `recover148()` (48 líneas): la huella SHA-256, las
  huellas fijas `816de9ef…` / `d1b3cf7a…`, el paquete AES-GCM base64 incrustado,
  el reemplazo de 9 movimientos, las 3 notas `correctionLog`, el
  `feedControls146` incrustado y la marca `_received148`.
- **Flujo de Drive que queda**: `applyDriveSync()` sigue siendo la revisión
  **manual** de la copia de Drive («Revisar corrección recibida»): lee el archivo
  conectado, pide confirmación, importa con `importData`, llama a
  `acknowledgeDriveSync()` y vuelve a encolar la sincronización si los registros
  cambiaron. Se le quitó solo el modo `automatic` (que no tenía llamadas), la
  comparación contra las huellas de la 1.48 y la escritura de `_received148`.
  Se conservan `driveSyncCard()`, `readDriveSyncAsync146()`, `queueDriveSync()`,
  `driveSyncConnected()`, `keepLocalDriveData()`, `connectDriveSync()` y
  `disconnectDriveSync()`. El guardado normal sigue encolando la sincronización
  en `txCommit136()`.
- **`_received148`**: no lo usaba nada más; no queda ninguna referencia en `src/`
  ni en los assets. En algún teléfono puede quedar la clave vieja en
  `localStorage`, es inofensiva y no se lee.

### 1.2 Material viejo fuera del runtime

- `v157/recover148_antiguo.js`: guarda, documentado y **sin cargar**, el código
  antiguo tal cual (`fingerprint148`, `localFingerprint148`, `recover148`), con
  la nota de qué era, sus huellas, y **cómo se usaría** si una copia vieja de la
  finca (huella `816de9ef…`) necesitara la corrección: guardar una copia, abrir
  la app con esa copia cargada, pegar el archivo en la consola y llamar a
  `recover148()`. `build_apk.py` no copia esa carpeta a los assets. Mismo criterio
  que `correcciones_finca_133_135.js` de P2-3.

### 1.3 Versión y notas

- `src/js/capas/ui154.js`: `NOTAS154` con las novedades de la 1.57.0.
- `src/js/capas/ui156.js`: `P156_VERSION = '1.57.0'` (metadatos del productor PDF).
- `version.json`: `versionName 1.57.0`, `versionCode 202612066`, `sha256`
  `29729f77…27a7`, `apkUrl` al APK de la raíz y `notes`.
- `.github/workflows/ci.yml`: nuevo paso `Suite sin recover148 (1.57)`.
- `qa/test_v157_sin_recover148.py`: suite nueva (20 comprobaciones en CI).
- `qa/test_p2_154.py`: la comprobación de novedades lee `window.P2_NOTAS154` en
  vez de buscar un texto fijo de la 1.56 (sigue siendo 65/65).
- `README.md` actualizado a la 1.57.0.
- En la raíz solo queda `Finca_San_Nicolas_Android_1_57_0.apk`; el 1.56.0 se subió
  al Release `v1.56.0`.

## 2. Qué se probó

### 2.1 La corrección de la 1.48 ya está aplicada en los datos

Con dos copias reales de Drive:

| Copia | SHA-256 canónico | Estado |
|---|---|---|
| `respaldo-avicola-2026-12-22.json` | `816de9ef…e0a5` | estado viejo exacto que activaba `recover148` |
| `Respaldo_antes_de_corregir_26dic2026_corte_22dic_0752.json` | `d1b3cf7a…d91ef` | estado corregido por la 1.48 |

- Se descifró el paquete incrustado con la copia vieja: 9 movimientos (compra del
  16 dic del lote 2, raciones del 20–22 dic y dos conciliaciones del 21 dic),
  3 notas (`feed-product`, `package-opening-correction`, `confirmed-prior-meal`
  del `2026-12-22T12:52:25.814Z`) y el control de iniciación en engorde del
  Lot-002 (`control-1.46.1`, 20–24 dic).
- Aplicarlo sobre la copia vieja da exactamente la huella `d1b3cf7a…`, la misma
  del respaldo corregido del 26 dic en Drive.
- En los datos actuales (`data_latest.json`, 26 dic) están las 3 notas y los
  movimientos corregidos; los cambios posteriores (compra duplicada eliminada,
  conciliaciones, raciones) están en su propio historial. El control del Lot-002
  conserva período y origen (cerrado el 25 dic).

### 2.2 Arranque antes y después (copia en estado viejo real)

Con `respaldo-avicola-2026-12-22.json` (huella `816de9ef…`) y el reloj fijado al
22 dic 2026, en Chromium 390×844:

| | 1.56.0 (antes) | 1.57.0 (después) |
|---|---|---|
| Errores JavaScript | 0 | 0 |
| Huella tras arrancar | `d1b3cf7a…` (se corrigió sola) | `816de9ef…` (intacta) |
| marca `_received148` | `1` | no existe |
| `correctionLog` | 29 → 32 notas | 29 (sin cambios) |
| `feedControls146` Lot-002 | añadido | vacío, sin control |

Con los datos actuales y con datos vacíos la 1.57.0 arranca sin errores
JavaScript y deja los datos guardados **intactos**; tampoco crea `_received148`.
Capturas y detalle en `v157/capturas/` y `v157/evidencia-antes-despues.md`.

### 2.3 Suites (sobre los assets del APK firmado 1.57.0)

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` | **11/11** |
| `qa/test_extension45.py` | **65/65** |
| `qa/test_extension46.py` | **38/38** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` | **65/65** |
| `qa/test_dialogos155.py` | **47/47** |
| `qa/test_v156_qr_pdf.py` | **50/50** |
| `qa/test_v157_sin_recover148.py` (**nueva**) | **20/20** (23/23 con copias reales) |

`qa/test_v157_sin_recover148.py` comprueba:

- Los assets construidos y el APK **no contienen** `recover148`, `_received148`,
  `fingerprint148`, `localFingerprint148`, `816de9ef`, `d1b3cf7a`, el prefijo
  del paquete cifrado, `Finca|1.46.9|` ni `No coincide la corrección`, y no
  incluyen `v157/recover148_antiguo.js`.
- El flujo manual de Drive sigue presente (`applyDriveSync()`, `driveSyncCard()`,
  `readDriveSyncAsync146()`, `keepLocalDriveData()`, `queueDriveSync()`) y
  `applyDriveSync` ya no recibe el modo automático.
- Arranque sin errores JavaScript en los tres casos: datos vacíos, datos actuales
  y copia en estado viejo; en los dos últimos los datos guardados quedan idénticos
  y no aparece `_received148`.
- Con `--real-data` y `--old-data` (validación local, no en CI): la copia vieja
  tiene huella `816de9ef…` y sigue igual tras arrancar; la copia actual ya trae
  la corrección de la 1.48.

### 2.4 Construcción y firma

- Dos builds sin firmar de 1.57.0 dan el mismo sha256
  (`750a23ec15d8cf71aefaff83e7cbad7771a352f9974299eb7f462aaecf6e7f8b`, 407.588
  bytes) y reconstruyen byte a byte las 26/26 entradas del APK firmado.
- Dos builds firmados con la llave original dan el mismo sha256
  (`29729f77624698fcf2da7aa6ab4161d98df8b1c02befc09b19ad77f2d55227a7`, 415.425
  bytes), firma v2 verificada, certificado `054869c3…cb05`.
- La llave y el txt de contraseñas se descargaron temporalmente de la carpeta
  privada de Drive, se usaron solo en variables de entorno y se borraron; las
  contraseñas no se guardaron en notas, commits, MEMORY ni mensajes.

## 3. Publicación

- `version.json`: `versionName 1.57.0`, `versionCode 202612066`, `sha256
  29729f77…27a7`, `apkUrl` a
  `https://raw.githubusercontent.com/juanpp0129-max/Finca-san-nicolas/main/Finca_San_Nicolas_Android_1_57_0.apk`
  y `notes` con las novedades.
- `Finca_San_Nicolas_Android_1_57_0.apk` en la raíz de `main`; 1.56.0 en el
  Release `v1.56.0`.
- **Actualizador comprobado:** con los assets de la 1.56.0 reales y `main`
  publicado, «Buscar actualizaciones» muestra «Nueva versión 1.57.0» con las
  notas y los botones «Instalar» / «Ahora no», sin errores JavaScript. Captura
  en `v157/capturas/Verificación - el actualizador de la 1.56.0 ofrece la 1.57.0.png`.
- CI de `main` en verde: construye dos veces desde `src/`, verifica la
  equivalencia byte a byte con el APK publicado y corre las 8 suites.

## 4. Qué queda

- **Paso de Juan:** Drive con dos teléfonos y la llave fuera de Drive (segundo
  custodio); no son cambios de esta versión.
- Instalar la 1.57.0 en el teléfono desde Configuración → Respaldos → «Buscar
  actualizaciones» y probar el arranque con sus datos (no cambia ningún registro).
