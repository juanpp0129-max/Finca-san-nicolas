# Extensión de iniciación en engorde y paso del día 45 (sobre 1.51.0)

Base exacta: `Finca_San_Nicolas_Android_1_51_0.apk` (SHA-256 `a04b2e62…1d6`), assets extraídos de ese APK. No toca `main`, no publica versión, no regenera APK ni `version.json`.

## Qué hace

1. **Iniciación física durante engorde, día 22 en adelante y sin fecha de fin**
   - El control `f46SetExtra` / `feedControls146` ya existía, pero se ocultaba al llegar al día 45 (`days(l.birth)>45`) y la sustitución antigua también cortaba en 45.
   - Se quitaron esos topes: el control sigue visible y activo después del día 45.
   - Al activarlo se guarda un período abierto (sin `endAt`) que se mantiene hasta pulsar «Desactivar y continuar con engorde». Los períodos históricos cerrados (como el 20–25 dic del Lot-002) se conservan; reactivar crea un período nuevo abierto.
   - Las raciones se descuentan físicamente de iniciación, se costean a precio de iniciación y siguen contando como necesidad/dosificación de engorde.

2. **Botón «Seguir con la ración del día 45» desde el día 45**
   - En Alimentación, para cada lote vivo desde el día 45, aparece la tarjeta **«Seguir después del día 45»** con estado y botón. En Inicio, la tarjeta de Alimentación avisa cuando el lote está en día 45+ («Día 48: toca para seguir con la ración del día 45 o ajustar suministro»).
   - Al activarlo se guarda por lote un período abierto en `db.feedAfter45.lots[lote].periods` (`startAt`; sin fecha de fin). En día 45 empieza el día 46 a las 00:00 (hora Bogotá). Si se activa después del día 45, empieza el día en curso a las 00:00; no rellena días anteriores.
   - Cada día extra usa la misma ración del día 45: **221 g/ave/día** en dos comidas **6:00 y 17:00** (`feed(45)` y `feedHours(45)` existentes; no se tocó `ROSS_MIXTA_2022` ni los horarios). Se calcula con las aves vivas a esa hora (muertes, traslados, pausas y beneficio existentes siguen aplicando).
   - `autoFeedToday` crea las raciones diarias vencidas solo dentro de los períodos activos de la extensión, las guarda como consumo normal (`type: alimentacion`, etapa engorde) y descuentan inventario en cada horario. Si la sustitución está activa, el producto físico es iniciación y se costea como iniciación; si no, engorde.
   - «Detener extensión» cierra el período en el momento: no programa más raciones (incluido el turno de las 17:00 si aún no llegó); lo ya registrado no se modifica. Si se apaga antes del día 46 estando armada, el período futuro se elimina. Con aves vivas 0 el lote no recibe raciones.
   - Se quitaron los cortes en 45 de: `guideLimit`, `pending137`, `scheduledNext`, `nextDayRations`, `mealPending`, `pendingMeals`, `autoFeedToday`, `confirmMeal`, `registerMealFromLedger136`, `manualFeed145`, `feedGaps`, `detailedFeedGaps`, `historicalStageGap`, `stagePendingPast`, `stockCountPreview`, `priorMealPanel`, `trackedRation`, `f51LotTask`, `dashboardFeeding143`, `viewLotCards`, `guideR2`, `substitutionPanel`, `setSubstitution`, y se añadió validación de respaldo (`validateExtension`) para `feedAfter45`.
   - Sin extensión activa, los días >45 siguen exactamente como en 1.51.0: aviso de tabla terminada y «Ajustar suministro excepcional».
   - La proyección de abastecimiento incluye hoy y el día siguiente mientras la extensión está abierta (el fin es desconocido hasta que se apague o beneficie).

3. **No se tocó**
   - `ROSS_MIXTA_2022`, dosis, horarios, reglas de sustitución existentes, edición de meta 42–45, historia de consumos: ningún registro anterior se reescribe ni se reclasifica. Sólo se añaden consumos nuevos en días extra cubiertos por la extensión.

## Archivos de la rama

- `extension45/patch_extension45.py` — parche determinista sobre la base exacta 1.51.0 (APK o carpeta `assets`): modifica `index.html`, `ui146.js`, `sw.js` (agrega `ui152.js` a precaché y rota caché) y copia `ui152.js`.
- `extension45/ui152.js` — capa nueva de extensión día 45 (estado, panel, botón, toggles, autoalimentación y validaciones).
- `extension45/qa/test_extension45.py` — pruebas automáticas con Playwright/Chromium y datos sintéticos; por defecto aplica el parche al APK 1.51.0 del repo y sirve los assets en local.
- `extension45/INFORME.md` — este informe.

## Cómo se probó

`python3 extension45/qa/test_extension45.py` → **65/65 comprobaciones aprobadas**, sin errores JavaScript ni alertas inesperadas. Escenarios:

- **Inicio/engorde sin cambios:** día 21 usa iniciación y 4 comidas (1070 g en 6:00 para 40 aves), día 22 engorde y 2 comidas (2260 g), tabla y horarios intactos (día 45 y 46: 221 g).
- **Cruce del día 45:** lote en día 45; paneles y botón visibles; activar guarda período abierto desde el día 46 00:00; día 45 sigue la tabla normal; el día 46 se descuentan solas las comidas de 6:00 y 17:00 (4420 g cada una para 40 aves; 8.84 kg/día), sin tocar la historia hasta el día 45.
- **Varios días extra:** días 46–50 completos con dos comidas diarias de 4420 g; inventario de engorde baja 44.2 kg (5 × 8.84); proyección y siguiente ración correctas; ajustes `confirmMeal` y formulario normal aceptan días >45 con extensión activa.
- **Apagado:** a las 10:00 se registra 6:00 y se pulsa «Detener extensión»; no se crea 17:00 ni el día siguiente; inventario y registros previos intactos; el período queda con `endAt`; la extensión se valida en respaldo y rechaza un período inválido.
- **Iniciación física en engorde después del 45:** lote día 47; control visible, activar crea período abierto sin fecha de fin; 17:00 se descuenta como iniciación (inventario inicio −4.42 kg, engorde 0), se costea a precio de inicio (1000 COP/kg), sigue declarada como ración de engorde y cubre la proyección de engorde. Desactivar la sustitución conserva la extensión y el día 48 vuelve a descontar engorde.
- **Período vencido tipo Lot-002:** control visible «Desactivada» en día 30, reactivar crea período nuevo abierto; sigue visible y activo en día 45 y día 46 sin desaparecer; sin extensión no genera consumos tras el día 45; al activar extensión descuenta inicio.
- **Sin extensión:** día 47 sigue rechazando el formulario por horario y `confirmMeal`, y mantiene el total excepcional del día.
- **Verificación con los datos reales** (`/tmp/finca/data_latest.json`, 28 dic 2026): carga sin errores; Lot-001 (día 48) y Lot-002 (día 30) muestran su control de iniciación; Lot-002 reactiva sin fecha de fin; Lot-001 activa extensión y genera la comida de las 6:00 con 4309 g para 39 aves descontando engorde, sin tocar historia anterior; recargar no duplica; apagar cierra el período y deja el panel en Desactivada.

## Qué falta / siguiente paso

- No se generó ni firmó APK, no se subió versión ni se tocó `main`. Para llevarlo al teléfono hay que construir el candidato (por ejemplo 1.52.0) sobre la misma receta de `next52/build.py`, firmar fuera (no hay keystore en el repo), pasar revisión Android/visual y publicar solo con autorización.
- No se probó en teléfono físico ni sincronización con Drive (fuera del sandbox).
- Decisión funcional a confirmar con Juan: si enciende la extensión después del día 45, empieza el día en curso y no rellena días anteriores; si prefiere que también cuente desde el día 46 al encenderla tarde, es un cambio pequeño en el `startAt`.
