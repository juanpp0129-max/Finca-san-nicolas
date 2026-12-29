# 1.57.0 — evidencia del antes y el después (recover148)

## 1. Antes y después en el código

### Arranque (`src/js/nucleo/arranque.js`)

Antes:

```js
db=p2MigrarEsquema154(db);
await recover148();
autoFeedToday();
```

Después: se quitó la línea `await recover148();`. El arranque pasa directo de la
migración de esquema a `autoFeedToday()`.

### `src/js/vistas/respaldo.js`

Antes, entre `disconnectDriveSync()` y `applyDriveSync()` había 48 líneas:

- `fingerprint148(data)` y `localFingerprint148(raw)`: huella SHA-256 canónica de
  los datos.
- `recover148()`: si los datos locales tenían la huella fija
  `816de9ef…` y no existía la marca `_received148`, descifraba el paquete
  AES-GCM incrustado, reemplazaba 9 movimientos (`patch.moves`), añadía 3 notas
  (`patch.log`) y fijaba `feedControls146` (`patch.controls`); comprobaba el
  resultado contra `d1b3cf7a…`, importaba la copia corregida y escribía
  `_received148`. Al final reenviaba la copia a Drive si estaba conectado.
- `applyDriveSync(automatic=false)`: tenía un modo automático (`automatic===true`)
  que comparaba las huellas `816de9ef…` / `d1b3cf7a…` y escribía `_received148`.

Después:

- Se borraron esas 48 líneas (`fingerprint148`, `localFingerprint148`,
  `recover148`), incluidos el paquete base64 y las huellas fijas.
- `applyDriveSync()` quedó con la revisión **manual** de la copia de Drive:
  lee el archivo conectado, pide confirmación para reemplazar los registros
  locales (`importData`), reconoce la lectura en Drive (`acknowledgeDriveSync`)
  y vuelve a encolar la sincronización si cambió algo. Ya no recibe el
  parámetro `automatic`, no compara huellas y no escribe `_received148`.
- Se conservan `driveSyncCard()`, `readDriveSyncAsync146()`, `queueDriveSync()`,
  `driveSyncConnected()`, `keepLocalDriveData()`, `connectDriveSync()` y
  `disconnectDriveSync()`: la tarjeta «Sincronización con Drive» y el botón
  «Revisar corrección recibida» siguen funcionando igual.
- `_received148`: no lo usaba nada más; con estos cambios no queda ninguna
  referencia en `src/` ni en los assets.

### Material viejo guardado fuera del runtime

`v157/recover148_antiguo.js` (no lo carga la app y `build_apk.py` no lo copia a
los assets): lleva la nota completa de qué era, por qué ya no hace falta, cómo
se usaría si una copia vieja con huella `816de9ef…` lo necesitara (pegar en la
consola con esa copia cargada y llamar a `recover148()`) y el código antiguo
verbatim (`fingerprint148`, `localFingerprint148`, `recover148`). Mismo criterio
que `correcciones_finca_133_135.js` de P2-3.

## 2. La corrección de la 1.48 ya está aplicada en los datos

Verificado con dos copias reales de Drive:

| Copia | SHA-256 canónico | Qué es |
|---|---|---|
| `respaldo-avicola-2026-12-22.json` (6:33 UTC, 1:33 a. m. Colombia) | `816de9efcb3d343438abba6bc850386d7d3b27a35a36793dd2e424c702ade0a5` | estado viejo exacto que activaba `recover148` |
| `Respaldo_antes_de_corregir_26dic2026_corte_22dic_0752.json` | `d1b3cf7aaef32d4c005f412ad27b51d40c8a52326c6289994c9012baad3d91ef` | estado corregido por la 1.48 |

- El paquete AES-GCM incrustado en `respaldo.js` se descifró con la copia vieja:
  contiene `moves` (9 movimientos: compra del 16 dic del lote 2, raciones del
  20–22 dic y dos conciliaciones del 21 dic), `log` (3 notas del
  `2026-12-22T12:52:25.814Z`: `feed-product`, `package-opening-correction`,
  `confirmed-prior-meal`) y `controls` (control de iniciación en engorde del
  Lot-002, `source: control-1.46.1`, del 20 al 24 dic).
- Aplicar ese paquete sobre la copia vieja produce exactamente la huella
  `d1b3cf7a…`, la misma del respaldo corregido del 26 dic guardado en Drive.
- En los datos actuales (`data_latest.json`, copia del 26 dic, huella
  `51df5f69…` porque después hubo más correcciones y versiones) están las 3
  notas del parche y los movimientos corregidos; los que luego cambiaron
  (compra duplicada eliminada el 26 dic, conciliaciones y raciones posteriores)
  están documentados en su propio historial `correctionLog`. El control del
  Lot-002 conserva el mismo período y `source: control-1.46.1` (ya cerrado,
  `mode: off`, `endAt` 25 dic).

## 3. Arranque antes y después con la copia en estado viejo

Con la copia `respaldo-avicola-2026-12-22.json` (huella `816de9ef…`) y el reloj
fijado al 22 dic 2026:

| | 1.56.0 (antes) | 1.57.0 (después) |
|---|---|---|
| Errores JavaScript | 0 | 0 |
| Huella tras arrancar | `d1b3cf7a…` (corregida sola) | `816de9ef…` (intacta) |
| `_received148` | `1` | no existe |
| `correctionLog` | 29 → 32 notas | 29 (sin cambios) |
| `feedControls146` del Lot-002 | añadido | vacío, sin control |

Y con los datos actuales (`data_latest.json`) y con datos vacíos la 1.57.0
arranca sin errores JavaScript y deja los datos guardados intactos; en los tres
casos no aparece `_received148`. Capturas en `v157/capturas/`:

- `v157 - arranque con datos actuales.png`
- `v157 - arranque con copia en estado viejo.png`
- `v157 - arranque con datos vacios.png`

## 4. Pruebas

`qa/test_v157_sin_recover148.py` (nueva, en el CI): **20/20** con datos
sintéticos; **23/23** con `--real-data data_latest.json --old-data
respaldo-avicola-2026-12-22.json`. Comprueba que los assets y el APK no contienen
`recover148`, `_received148`, `fingerprint148`, `816de9ef`, `d1b3cf7a`, el
prefijo del paquete ni `Finca|1.46.9|`; que el flujo manual de Drive sigue
presente; y el arranque sin errores JavaScript en los tres casos (vacío,
actuales y estado viejo) sin tocar los datos guardados en los dos últimos.
