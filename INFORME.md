# 1.58.0 — arreglo de la sincronización con Drive (la copia vuelve a llegar y la tarjeta lo muestra)

**Base:** `main` en `ae2772b` (1.57.0 publicada, `versionCode 202612066`).
**Rama:** `codex/fix-drive-sync` (c4e8bc4, cabeza 7a55973; informe y capturas en
`fix-drive-sync/`), mergeada a `main` en `3de4982`.
**Sin tocar:** la tabla `ROSS_MIXTA_2022`, los horarios, los cálculos de manejo, los
datos de la finca (localStorage del teléfono o Drive), la parte nativa del APK ni la
carpeta privada de firma. El arreglo es **solo JavaScript** de la app.

## 1. Qué se arregló y por qué

El archivo de Drive que usa la app, `Finca_San_Nicolas_datos.json` (en «Mi unidad»),
no cambiaba desde el 26 de diciembre a las 6:38 a. m. (78 movimientos) mientras el
teléfono tenía 98 movimientos hasta el 30 de diciembre. El teléfono guardaba bien en
su base local y llamaba a la sincronización al guardar, pero el lado nativo no escribió
(archivo desvinculado, con cambios pendientes o permiso SAF perdido) y **la app no lo
mostraba en ninguna parte**: la tarjeta «Sincronización con Drive» seguía diciendo
«Conectado». Además, la 1.57.0 quitó el envío automático al abrir la app (lo hacía
`recover148` en la 1.54–1.56), así que el parón se notaba todavía más.

El detalle de la investigación está en `fix-drive-sync/INFORME.md` (incluye la tabla de
envío al abrir/guardar de las versiones 1.53–1.57 y la revisión del dex y de
`DriveSync`).

### Qué hace ahora la 1.58.0

- **Reenvío automático al abrir** (0,9 s después de arrancar, si Drive está conectado,
  inicializado y sin conflicto) y **al volver del segundo plano**, aunque no haya
  registros nuevos.
- **Comprobación de cada envío**: 3,5 s después la app lee el archivo de Drive
  (`readDriveSyncAsync`) y compara su contenido con la copia enviada; guarda el
  resultado en `localStorage` (`avicola_san_nicolas_v1_drivesync`).
- **La tarjeta lo muestra**:
  - «Última copia confirmada en Drive: dd/mm hh:mm» cuando quedó comprobada;
  - aviso claro de qué falló: archivo sin conectar, cambios pendientes, «La última
    actualización no llegó al archivo de Drive…» o el error concreto.
- **Botones nuevos**: «Reenviar copia y comprobar» y «Elegir otro archivo de Drive»
  (conectado) o «Elegir el archivo que ya está en Drive» (desconectado) para reconectar
  con `repairDriveSyncAsync` y dejar el archivo conectado con los registros del
  celular; «Desconectar» ahora pide confirmación con la hoja de la app y limpia el
  estado guardado.

Archivos cambiados: `src/js/nucleo/arranque.js` y `src/js/vistas/respaldo.js`.

## 2. Qué se probó

### 2.1 Suites sobre los assets del APK firmado 1.58.0

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` | **11/11** |
| `qa/test_extension45.py` | **65/65** |
| `qa/test_extension46.py` | **38/38** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` | **65/65** |
| `qa/test_dialogos155.py` | **47/47** |
| `qa/test_v156_qr_pdf.py` | **50/50** |
| `qa/test_v157_sin_recover148.py` | **20/20** |
| `qa/test_fix_drive_sync.py` (**nueva**) | **32/32** |

`qa/test_fix_drive_sync.py` (Chromium/Playwright, puente `FincaAndroid` falso, datos
sintéticos) cubre: envío al abrir aunque no haya registros nuevos, guardado +
comprobación, aviso claro cuando la copia no llegó, conflicto (no envía solo y avisa),
reconexión eligiendo el archivo existente, confirmación al desconectar, vuelta del
segundo plano y comprobaciones estáticas (no se añadió `confirm` nativo, no vuelve
`recover148`). Se añadió como paso en `.github/workflows/ci.yml`.

No se tocaron los datos de la finca: los registros guardados en el teléfono y la copia
de Drive no cambian con la actualización.

### 2.2 Construcción y firma

- Dos builds sin firmar de 1.58.0 dan el mismo sha256
  (`97a5197cd4326f88453b3f52457dabd92284766450448cff87dcbaaa31ac0298`, 409.110
  bytes).
- Dos builds firmados con la llave original dan el mismo sha256
  (`79740e64b38e648637295a70d6b3148cb55533dba09f72f055f8f2015f3f2867`, 415.425
  bytes), firma v2 verificada, certificado `054869c3…cb05` (el mismo de 1.46.9–1.57.0).
- La llave y el txt de contraseñas se descargaron temporalmente de la carpeta privada
  de Drive, se usaron solo en variables de entorno y se borraron; las contraseñas no se
  guardaron en notas, commits, MEMORY ni mensajes.

### 2.3 Capturas

- `fix-drive-sync/capturas/` (de la rama): tarjeta con copia confirmada y con conflicto
  pendiente, con datos reales del teléfono.
- `v158/capturas/`: tarjeta en sus estados con el APK 1.58.0:
  «1.58 - tarjeta de Drive con copia confirmada.png» (y pantalla completa) y
  «1.58 - tarjeta de Drive con aviso de copia no confirmada.png» (y pantalla completa).

## 3. Publicación

- `version.json`: `versionName 1.58.0`, `versionCode 202612067`, `sha256
  79740e64…2867`, `apkUrl` a
  `https://raw.githubusercontent.com/juanpp0129-max/Finca-san-nicolas/main/Finca_San_Nicolas_Android_1_58_0.apk`
  y `notes` con las novedades en español.
- `src/js/capas/ui154.js`: `NOTAS154` con las novedades de la 1.58.0.
- `src/js/capas/ui156.js`: `P156_VERSION = '1.58.0'` (metadatos del PDF).
- En la raíz de `main` queda solo `Finca_San_Nicolas_Android_1_58_0.apk`; el 1.57.0
  pasó al Release `v1.57.0`.
- **Actualizador comprobado** con los assets reales de la 1.57.0 y `main` publicado:
  «Buscar actualizaciones» muestra «Nueva versión 1.58.0» con las notas y los botones
  «Instalar» / «Ahora no», y la descarga del APK coincide en sha256 con `version.json`.
  Captura en
  `v158/capturas/Verificación - el actualizador de la 1.57.0 ofrece la 1.58.0.png`.
- CI de `main` en verde: construye dos veces desde `src/`, verifica la equivalencia
  byte a byte con el APK publicado y corre las 9 suites.

## 4. Qué queda

- **Paso de Juan:** instalar la 1.58.0 desde Configuración → Respaldos → «Buscar
  actualizaciones» y, en la tarjeta «Sincronización con Drive», usar «Elegir otro
  archivo de Drive» (o «Elegir el archivo que ya está en Drive») y/o «Conservar datos
  del celular» para volver a conectar `Finca_San_Nicolas_datos.json` y subir los
  registros del teléfono. En su Drive ya quedó una copia buena del 30 dic
  (`Finca_San_Nicolas_datos_copia_30dic2026.json`); esta versión no toca Drive.
- Siguen pendientes de antes: Drive con dos teléfonos y la llave fuera de Drive
  (segundo custodio).
