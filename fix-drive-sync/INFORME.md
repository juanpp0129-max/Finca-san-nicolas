# Sincronización con Drive: por qué no subían los registros (31 dic 2026)

Investigación hecha el 30 de diciembre de 2026 (noche, hora de Bogotá) sobre la app
publicada en `main` (1.57.0) y el Drive de Juan, en modo **solo lectura**.

## Respuesta corta

El archivo de Drive que usa la app **no recibe nada desde el 26 de diciembre a las
6:38 a. m.** (hora de Bogotá). El teléfono sí tiene registros nuevos hasta el 30 de
diciembre. La app sí llama a la sincronización al guardar en todas las versiones
probadas (1.53 a 1.57), así que el envío no se perdió en el código de guardar: el
lado nativo del teléfono no escribió en el archivo (conexión del archivo perdida,
archivo marcado como "con cambios pendientes" o permiso del archivo caducado), y
la app **no lo muestra en ninguna parte**: la tarjeta de Configuración → Respaldos
sigue diciendo "Conectado" aunque el archivo no se actualice.

Además, desde la 1.57.0 la app dejó de reenviar la copia al abrirse (la 1.54–1.56
lo hacían en `recover148`); solo envía al guardar o cuando vuelve la conexión. Eso
hace que el fallo se note todavía más y es una regresión que se corrige en la rama
`codex/fix-drive-sync`.

## Qué se vio en el Drive de Juan (solo lectura)

Archivo de sincronización de la app: **`Finca_San_Nicolas_datos.json`**
(id `1Kfm-Ov4fIWR9CLAMjCP2ctKczosa9v-V`, en "Mi unidad", raíz; no está en la carpeta
"Finca San Nicolás").

| Dato | Valor |
|---|---|
| Tamaño | 101.914 bytes |
| Creado | 22 dic 2026, 00:27 UTC (21:27 Bogotá del 21) |
| **Última modificación** | **26 dic 2026, 11:38:08 UTC = 6:38 a. m. Bogotá** |
| Contenido | `exportedAt` 26 dic 11:37:58 UTC · 78 movimientos · 2 lotes · sin `feedAfter45` (la extensión del día 45 es posterior) |

Otros archivos de datos en Drive:

- `Finca_San_Nicolas_datos_ACTUALIZADO_2026-12-30.json` (id `1RhaVkofpJCH_l0eaj0wsC_jwa2AWml8I`,
  raíz): creado 30 dic 23:57 UTC y reescrito 31 dic 00:24 UTC (18:57–19:24 Bogotá).
  121.682 bytes, `exportedAt` 31 dic 00:24:27 UTC, **98 movimientos**, con los datos del
  teléfono hasta el 30 dic: raciones automáticas del 27, 28, 29 y 30 dic de Lot-001
  (8,619 kg/día) y Lot-002 (6,006 → 6,63 kg), 2 compras de alimento (9 kg y 120 kg de
  engorde) y 2 conciliaciones de inventario (27,621 kg engorde; 27,196 kg iniciación) del 30 dic.
  No es el archivo de la sincronización: no se llama igual y su formato no es el que
  escribe la app (espacios tras `:` y `exportedAt` a segundos enteros: lo reescribió
  otra herramienta), y además el archivo de sincronización no ha cambiado.
- Carpeta "Copias de seguridad": la última copia manual es del 26 dic 11:48 UTC
  (`Finca_26dic_conciliacion_estimada_para_revision.json`); nada posterior.
- No hay otro `Finca_San_Nicolas_datos*.json`, ni archivo de conflicto, ni duplicado
  de la sincronización.

**Conclusión de este punto:** entre el 26 y el 30 de diciembre el teléfono guardó
≈20 movimientos (5 días de raciones, compras y conciliaciones) y ninguno llegó al
archivo de sincronización de Drive.

## Qué hace la app (código revisado y reproducido en Chromium)

Código en `src/` de `main` (1.57.0):

1. Cada vez que se guarda un registro, `txCommit136()` (`src/js/motor/validacion.js`)
   llama a `queueDriveSync()`; a los 1,2 s se ejecuta
   `FincaAndroid.syncDriveData(driveSyncPayload())` con toda la base
   (`src/js/vistas/respaldo.js`).
2. Hasta la 1.56.0 había además un envío al abrir la app: al final de `recover148()`
   (en `respaldo.js`) `queueDriveSync(900)` si Drive está conectado, inicializado y
   sin conflicto. **La 1.57.0 quitó `recover148()` entera, con ese envío**, y solo
   quedan los disparos al guardar, al evento `online` y al revisar la copia.
3. El bloqueo `driveSyncApplying` y `loadError136` no quedan atascados con los datos
   reales (probado). Los diálogos async de 1.55 no afectan al guardado (probado).

### Pruebas en Chromium con los datos reales del teléfono

Se sirvió la app de cada versión publicada en el APK, con un puente `FincaAndroid`
falso que registra las llamadas y los datos reales del archivo
`ACTUALIZADO_2026-12-30.json` cargados en `localStorage`:

| Versión (APK publicado) | ¿Envía a Drive al abrir la app? | ¿Envía al guardar una ración? | ¿Envía con el evento `online`? |
|---|---|---|---|
| 1.53.0 | Sí (~1,1 s) | Sí | Sí |
| 1.54.0 | Sí (~1,4 s) | Sí | Sí |
| 1.55.0 | Sí (~1,3 s) | Sí | Sí |
| 1.56.0 | Sí (~1,6 s) | Sí | Sí |
| **1.57.0 (main)** | **No (0 llamadas)** | Sí | Sí |
| 1.57.0 + arreglo (esta rama) | Sí (~1,0 s) + comprobación | Sí + comprobación | Sí |

El payload enviado es el mismo en todas: `{"format":"avicola_v3","exportedAt":…,"data":{…}}`
(≈114 KB, 98 movimientos, `schema:154` en 1.54+).

## Lado nativo del APK 1.57.0

- El APK `Finca_San_Nicolas_Android_1_57_0.apk` mantiene el puente: la clase
  `MainActivity$DeviceActions` expone `syncDriveData`, `connectDriveSync`,
  `disconnectDriveSync`, `isDriveSyncConnected`, `hasDriveSyncConflict`,
  `isDriveSyncInitialized`, `keepLocalDriveSync`, `acknowledgeDriveSync`,
  `readDriveSyncAsync`, `repairDriveSyncAsync` y todas delegan en `DriveSync`.
- El dex es **el mismo** en 1.52–1.55 (`classes.dex` cb82a90e…, `classes2.dex` 22640739…);
  en 1.56/1.57 solo cambian los 2 bytes del parche de `exportFile` (+ cabecera).
  `DriveSync.java` no se tocó desde la 1.46.7.
- `DriveSync.WriteTask` (así decide el teléfono):
  - Si no hay archivo guardado (desconectado): `sync()` termina **sin hacer nada y sin avisar**.
  - Si el archivo de Drive no coincide con la última copia escrita (`last_local_hash`):
    marca `external_change` ("cambios pendientes") y **no escribe**; solo un aviso pasajero
    de Android ("Drive tiene un cambio pendiente; no lo reemplacé…").
  - Si no puede leer o abrir el archivo (permiso SAF perdido): falla con otro aviso pasajero.
- La tarjeta «Sincronización con Drive» solo consulta `isDriveSyncConnected()` y
  `hasDriveSyncConflict()`: en los casos 1 y 3 sigue diciendo "Conectado" aunque no
  se haya escrito nada, y nunca muestra un error de escritura ni la fecha de la última
  copia. **Por eso Juan no tiene cómo ver qué pasó.**

## Diagnóstico

- **Del teléfono (causa del parón):** la conexión del archivo de Drive no está
  funcionando desde el 26 de diciembre (el archivo quedó desvinculado, o marcado
  "con cambios pendientes" tras un cambio del archivo desde fuera, o Android perdió
  el permiso del archivo). El teléfono guardó todo bien en su base local; la app llamó
  a `syncDriveData` tras cada guardado pero el nativo no escribió. Se puede comprobar
  en 10 segundos mirando la tarjeta de Configuración → Respaldos:
  - dice «Conectar Drive» → el archivo quedó desvinculado;
  - dice «Drive tiene cambios pendientes…» → conflicto pendiente;
  - dice «Conectado» pero el archivo no cambia → permiso SAF perdido (o el archivo ya no existe);
  - y el archivo de sincronización no está en la carpeta "Finca San Nicolás" sino en «Mi unidad».
- **De la app (lo que amplifica el fallo):**
  1. La 1.57.0 quitó el envío automático al abrir la app (regresión).
  2. La app no verifica si la copia llegó a Drive ni muestra el estado/la fecha de la
     última copia ni los errores del nativo.
  3. «Desconectar» se ejecuta con un toque y sin confirmación, y deja la sincronización
     callada para siempre (es precisamente uno de los estados que dejan este síntoma).

## Arreglo (rama `codex/fix-drive-sync`)

Solo JS de la app (sin cambiar el APK base ni el puente nativo); archivos
`src/js/vistas/respaldo.js` y `src/js/nucleo/arranque.js`:

1. **Vuelve el envío automático al abrir**: si Drive está conectado, inicializado y sin
   conflicto, se reenvía la copia 0,9 s después de arrancar.
2. **Envío al volver del segundo plano** (`visibilitychange`), para no perder el guardado
   si la app quedó en segundo plano durante el retardo de 1,2 s.
3. **Comprobación de cada envío**: 3,5 s después de `syncDriveData` la app lee el archivo
   de Drive (`readDriveSyncAsync`) y compara su contenido con el enviado (SHA-256 de los
   datos normalizados). Guarda el resultado en `localStorage` (`avicola_san_nicolas_v1_drivesync`).
4. **La tarjeta lo muestra**: «Última copia confirmada en Drive: dd/mm hh:mm» o el aviso
   claro de que la última actualización no llegó (o que el archivo está sin conectar /
   con cambios pendientes / el error concreto), con los botones de siempre.
5. **Boton nuevo «Reenviar copia y comprobar»** y **«Elegir otro archivo de Drive»** /
   **«Elegir el archivo que ya está en Drive»** (usa `repairDriveSyncAsync`: selector de
   archivo, y tras confirmar deja el archivo conectado con los registros del celular).
6. **«Desconectar» pide confirmación** (hoja de la app) y limpia el estado guardado.

### Pruebas

`qa/test_fix_drive_sync.py` (nueva, Chromium/Playwright, puente falso, datos sintéticos):
**32/32**. Cubre: envío al abrir (aunque no haya registros nuevos), guardado + comprobación,
aviso claro cuando la copia no llegó, conflicto (no envía solo y avisa), reinicio de la
conexión eligiendo el archivo existente, confirmación al desconectar, vuelta del segundo
plano y comprobaciones estáticas (no se añadió `confirm` nativo, no vuelve `recover148`).

Suites existentes con los assets de esta rama: humo 11/11, v157 18/18, diálogos 47/47,
P1 33/33, P2 65/65, extensión 45 65/65, extensión día 46 38/38, QR/PDF 47/47.

Prueba con datos reales (carpeta de trabajo, no en el repo): el arreglo envía al abrir
con el archivo `ACTUALIZADO_2026-12-30` cargado en `localStorage` (98 movimientos) y la
tarjeta queda en «Última copia confirmada en Drive».

## Qué hacer ahora (para Juan)

1. En la app: **Configuración → Respaldos** y mirar la tarjeta «Sincronización con Drive».
2. Según lo que diga:
   - **«Conectar Drive»**: está desvinculado; con la versión con el arreglo pulsa
     «Elegir el archivo que ya está en Drive» y elige `Finca_San_Nicolas_datos.json`.
     (La primera vez que se conectó, la app lo creó en «Mi unidad», no dentro de la
     carpeta "Finca San Nicolás".)
   - **«Drive tiene cambios pendientes…»**: pulsa «Conservar datos del celular»: sube los
     98 movimientos del teléfono y reemplaza la copia vieja del 26 dic.
   - **«Conectado» y el archivo no cambia**: pulsa «Revisar corrección recibida»; si pide
     el archivo, elige `Finca_San_Nicolas_datos.json` (con el arreglo, o «Elegir otro
     archivo de Drive» → mismo archivo).
3. Instalar la versión con el arreglo cuando se publique (aún no se publica: esta rama
   no toca `main` ni `version.json`), para que la tarjeta muestre la última copia y para
   que vuelva a enviarse sola al abrir la app.

## Nota sobre la versión del teléfono

Los datos actuales del teléfono (archivo `ACTUALIZADO_2026-12-30.json`) no traen el
marcador `schema: 154` que la app escribe desde la 1.54.0, y no traen `activatedAt` en
el período de la extensión (la 1.55.0 lo añade al encenderla). Esa copia, además, está
reescrita por fuera de la app (formato distinto). No permite concluir con seguridad qué
versión corrió en el teléfono; lo seguro es que la sincronización no funciona en el
teléfono desde el 26 de diciembre y que el arreglo de código cubre también los casos
de la 1.57.0.

## Capturas

- `capturas/1.57+arreglo - tarjeta con copia confirmada.png` (reloj real y datos reales
  del teléfono): tarjeta «Sincronización con Drive» tras la comprobación.
- `capturas/1.57+arreglo - tarjeta con conflicto pendiente.png` (reloj de prueba):
  mismo estado con cambios pendientes en el archivo.
