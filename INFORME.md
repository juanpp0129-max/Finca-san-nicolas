# 1.55.0 — extensión contada desde el día 46 y diálogos en la hoja

**Base:** `main` en `c9ed0e4` (1.54.0 publicada, `versionCode 202612063`).
**Rama:** `codex/v155-46-confirm`, mergeada a `main`.
**Sin tocar:** la tabla `ROSS_MIXTA_2022`, los horarios, los datos de la finca (Drive/localStorage del teléfono) ni la carpeta privada de firma.

## 1. Qué cambió

### 1.1 Extensión después del día 45 contada desde el día 46

Antes, si el lote ya pasaba del día 45 cuando se encendía la extensión, el período abierto arrancaba el día en que se encendía y los días 46…hoy quedaban fuera. Ahora el período abierto arranca el **día 46 del lote** aunque se encienda más tarde.

- `src/js/capas/ui152.js`:
  - Al encender, el período guarda `startAt = día 46 a las 00:00 (Bogotá)` y `activatedAt = momento real del encendido`.
  - `after45MaxAge` recorre hasta el último día cubierto (hoy+1 si está abierto) también cuando el período se cerró después de días 46+.
  - `after45AutoCovers` / `after45SinRegistroAun`: distingue lo que la extensión cubre **contando** (desde el día 46) de lo que se **registra automáticamente** (solo desde el día en que se encendió).
  - El panel muestra «Cuenta desde el día 46 (fecha). Los días sin ración registrada se muestran como «sin registro»».
- `src/js/vistas/alimentacion.js`:
  - `autoFeedToday` solo crea registros automáticos desde el día de encendido (`after45AutoCovers`): no inventa raciones de días anteriores.
  - `detailedFeedGaps` explica cada día de extensión sin registro: «Día de la extensión sin ración registrada (cuenta desde el día 46)».
- Consecuencias verificadas (ver sección 2):
  - **Estado**: la extensión queda ACTIVA desde el día 46; el lote pasa a «Engorde» con dosificación del día 45; la iniciación física durante engorde sigue abierta, sin fecha de fin.
  - **Consumo de la etapa, proyecciones y saldo**: los días 46…hoy sin ración registrada cuentan como consumo pendiente (`Pendiente de registrar · pasado`), reserva (`Consumos pasados por conciliar`) y «Por abastecer»; el consumo de la etapa y la demanda total incluyen esos días.
  - **Sin registro inventado**: los días 46 y 47 de Lot-001 (copia real del 26 dic) quedan sin registro y se muestran como «sin registro» en la gráfica de Alimentación y como raciones vencidas pendientes de registro (se pueden conciliar a mano si de verdad se suministraron).
  - **Mismo día 46**: no cambia nada (el período ya arrancaba el día 46 a las 00:00 y la ración de las 6:00 se descuenta igual que antes).
  - **Apagar**: cierra el período en el momento actual conservando lo contado desde el día 46; deja de programar raciones.
  - Si existe un cierre aprobado que incluye hoy, sigue avisando «El período está cerrado.» (la comprobación pasa a hacerse sobre el día de encendido, no sobre el día 46).

### 1.2 Los `confirm` nativos pasados a la hoja de la app (con `await`)

De los 14 `confirm` nativos que quedaban, **13 se convirtieron** a la hoja de diálogo de la app (`p2Confirmar154`, con «Sí, continuar» / «Cancelar») y **1 se queda** con explicación:

| # | Diálogo | Dónde | Resultado |
|---|---|---|---|
| 1 | Registrar compra de alimento | `nucleo/render.js` (`submit`, acción `compra`) | hoja |
| 2 | Duplicado en compra de alimento (`checkPossibleDuplicate`) | `motor/existencias.js` | hoja |
| 3 | Duplicado en gasto directo | `nucleo/render.js` (`gasto-directo`) | hoja |
| 4 | Corregir saldos de apertura | `nucleo/render.js` (`saldos`) | hoja |
| 5 | Guardar corrección (`¿Guardar la corrección?`) | `nucleo/edicion.js` (`openEdit`) | hoja |
| 6 | Salir sin guardar (`leaveEditor`) | `nucleo/edicion.js` | hoja en toda la app |
| 7 | Sustitución antigua: ¿suministraste iniciación las raciones pendientes de hoy? | `vistas/alimentacion.js` (`setSubstitution`) | hoja |
| 8 | Pago con ajuste de redondeo (`¿Confirmas?`) | `vistas/beneficio-ventas.js` (`confirmedPayment136`) | hoja |
| 9 | Venta con ajuste de redondeo (`¿Confirmas?`) | `vistas/beneficio-ventas.js` (`confirmedBill136`) | hoja |
| 10 | Ración con iniciación en engorde | `motor/alimentacion.js` (`registerMealFromLedger136`) | hoja |
| 11 | Saldo insuficiente a esa hora de la ración | `motor/alimentacion.js` (`confirmMeal`) | hoja |
| 12 | Importar/restaurar copia (`Revisar restauración`) | `motor/validacion.js` (`preview137`) + `nucleo/copias.js` | hoja |
| 13 | Apertura de bulto con comida ya registrada | `motor/existencias.js` (`classifyOpenedPackage`) | hoja |
| 14 | Salir sin guardar en el **botón atrás de Android** en Inicio | `nucleo/navegacion.js` (`androidBackRecord`) | **se queda nativo** |

**Por qué se queda el n.º 14:** el botón atrás de Android llama a `androidBackRecord()` por `evaluateJavascript` y el código nativo decide si muestra su diálogo de salida mirando si el valor devuelto es el texto `"true"` (la app ya lo manejó). Convertir esa pregunta a la hoja haría que la función devolviera una promesa (`{}` para Android) y el diálogo de salida de Android aparecería sin esperar la respuesta. Por eso solo en ese borde (Inicio + formulario sin guardar) se conserva `confirm('¿Salir sin guardar los cambios?')`; el resto de usos de `leaveEditor` (cambiar de módulo, abrir otra edición, pestañas, filtros, etc.) usan la hoja.

Para poder esperar la hoja se reordenaron los flujos síncronos: `submit` es `async` y espera cada confirmación; `leaveEditor`, `navigateRecord`, `goTab` (donde importa el resultado: `goForm`, `openFeedGaps`, `pay141`, `f51RecordAbono`, `f51OpenReceive`, `show141`, selector de sección y de lote), `openEdit`, `openAlertEdit`, `openStockCount`, `filter141`, `retryFeedGaps`, `recover137`, `commit146` (y `setExtra146`, `toggleAutoPackage146`, `openNextPackage146`), `setSubstitution` (y sus envoltorios de `ui146`/`ui152`) y `p2ToggleInicio154` pasan a `async`. `classifyOpenedPackage` separa la confirmación (asíncrona) de la mutación (`packageMutation`). `preview137`, `confirmedPayment136`, `confirmedBill136`, `confirmMeal`, `registerMealFromLedger136` y `checkPossibleDuplicate` pasan a `async`. El selector de sección/lote vuelve a su valor anterior si se cancela y sincroniza el texto visible.

Las notas de versión de la app (`NOTAS` de `ui154.js`) se actualizaron a las de 1.55.0.

## 2. Qué se probó

Todo con Chromium/Playwright (`/usr/bin/google-chrome`) a 390×844 y datos sintéticos, salvo la verificación con datos reales indicada. Suites sobre los assets del APK firmado:

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` (actualizada: importar copia usa la hoja) | **11/11** |
| `qa/test_extension45.py` (actualizada: llamadas `await` a `confirmMeal`/`registerMealFromLedger136`) | **65/65** |
| `qa/test_extension46.py` (**nueva**: extensión contada desde el día 46) | **38/38** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` (incluye manifiesto y APK) | **65/65** |
| `qa/test_dialogos155.py` (**nueva**: diálogos convertidos a la hoja) | **47/47** |

`qa/test_extension46.py` cubre: lote en día 48 que enciende tarde (período desde el día 46, sin raciones inventadas en 46–47, gráfica «sin registro», pendiente pasado y reserva = 2 días × 8840 g, «Por abastecer» con poco saldo = 29 kg y 800 g, pendientes con su explicación), lote en día 50, día 46 mismo día (sin cambios), iniciación física durante engorde + extensión (control sin fecha de fin, próxima ración como iniciación) y apagar (conserva lo contado y no programa más).

`qa/test_dialogos155.py` cubre los 13 diálogos convertidos con Cancelar (no guarda, aviso correspondiente) y «Sí, continuar» (sí guarda): compra de alimento, duplicados de compra y de gasto directo, venta y pago con redondeo, saldos de apertura, guardar corrección, salir sin guardar, restaurar copia, sustitución antigua, ración con iniciación, saldo insuficiente y apertura de bulto; y el único `confirm` nativo que queda (botón atrás de Android). El CI (`.github/workflows/ci.yml`) ahora corre también estas dos suites.

**Con datos reales** (`/tmp/finca/data_latest.json`, copia del 26 dic; Lot-001 día 48, Lot-002 día 30) en el navegador, 1.54.0 contra 1.55.0:
- 1.54.0 al encender la extensión el 28/12 guardaba `startAt = 28/12 00:00`; 1.55.0 guarda `startAt = 26/12 00:00` (día 46) con `activatedAt = 28/12 10:00`.
- 1.55.0 no crea registros para el 26 ni el 27; la gráfica los muestra «sin registro» y el 28 descuenta la ración de las 6:00 igual que antes.
- En Consumos de Lot-001, 1.54.0 mostraba 0 pendientes pasados y «Cubierto»; 1.55.0 muestra «Pendiente de registrar · raciones pasadas 17 kg y 238 g», «Consumos pasados por conciliar 17 kg y 238 g» y «Por abastecer · este producto y lote 17 kg y 238 g» (con «Pendiente por conciliar»), y la demanda total del lote sube a 30 kg y 167 g.
- Capturas antes/después en `v155/capturas/` (8 imágenes: extensión de Lot-001, consumo de la etapa, gráfica con días sin registro y 3 diálogos nuevos con datos reales).

**Construcción y firma:**

- Build reproducible: dos builds sin firmar de 1.55.0 dan el mismo sha256 (`cc28fd55e4791ae2390a18978e3039159f33d546a74c8a740e6a83d242ce92c3`, 353.556 bytes); dos builds firmados con la llave original dan el mismo sha256 (`0628a7dc95305eb0c0124f7ba2bac166e000eb1bb5f5391e070c2a16b1e48e3e`, 357.888 bytes) con firma v2 verificada y certificado `054869c3…cb05`.
- La llave y el txt de contraseñas se descargaron temporalmente de la carpeta privada de Drive, se usaron solo por variables de entorno y se borraron; las contraseñas no se guardaron en notas, commits, MEMORY ni mensajes.

## 3. Publicación

- `version.json`: `versionName 1.55.0`, `versionCode 202612064`, `sha256 0628a7dc…8e3e`, `apkUrl` a `.../main/Finca_San_Nicolas_Android_1_55_0.apk` y `notes` con las novedades.
- En la raíz queda solo `Finca_San_Nicolas_Android_1_55_0.apk`; la 1.54.0 sigue en el historial/Releases.
- Comprobado que `version.json` de `main` ofrece la 1.55.0 a la 1.54.0 instalada (el actualizador muestra «Nueva versión 1.55.0» y las novedades; la descarga y la firma coinciden con la llave original).

## 4. Qué queda

- **Lector de QR** y **exportar PDF**: pendientes de la auditoría.
- **Drive con dos teléfonos** (sincronización entre dos custodios): pendiente.
- **La llave fuera de Drive** (segundo custodio / gestor de contraseñas): paso de Juan.
- **Instalar y probar la 1.55.0 en el teléfono** (el sandbox no tiene WebView Android).
- Otros puntos de la auditoría fuera de esta versión: `recover148` (corrección antigua de la finca aún en el código).
