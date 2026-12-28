# Cambios P1 de la auditoría y APK 1.53.0

**Base:** 1.52.0 publicada en `main` (commit `8a8afab`: 1.51.0 exacta + extensión del día 45).
**Rama:** `codex/p1-153-152` (desde `main`).
**APK publicado en `main`:** `Finca_San_Nicolas_Android_1_53_0.apk` (firmado v2 con la llave original, certificado SHA-256 `054869c3…cb05`), `versionCode 202612062`, `versionName 1.53.0`, SHA-256 `fa7a3f1bd01c54b64c3d69e728d3acda9afba26f9f780e1772c4b3398f727acf`.
**Auditoría aplicada:** `Auditoría Finca San Nicolás — ocho perfiles (28 dic 2026)` — lista P1 (P1-1 a P1-5).

## Qué cambió

### P1-1 · Textos de la tabla de 26 reemplazos
- Tabla completa aplicada (Inicio, Lotes, Alimentación, Inventario, Configuración, Ventas, Finanzas, errores de datos y de período, Drive).
- Singular/plural: `1 alerta grave` / `2 alertas graves`, `1 aviso` / `6 avisos`, `1 ave` / `2 aves`, `1 día después de la meta` / `6 días después de la meta`.
- Quitado el `· finca` repetido en rótulos (16 sitios: Facturado, Cartera, Saldo pendiente, Costos por lote, Saldos iniciales, Historial de correcciones, etc.).
- Productos en altas y bajas con nombre comercial: `Italcol Pollito Iniciación` e `Italcol Súper Pollo Engorde Dorado` (antes `ITALCOL · …` en MAYÚSCULAS en Inicio, Alimentación, Consumos, Inventario y Guía).
- Dinero en pesos sin decimales (`$ 562.833`, no `$ 562.832,5`) en `money()` y `pesos141`.
- Quedó fuera de la tabla, pero al pasar por ahí: `Registro manual` restante pasa a `Sin dosificación` (ficha/etapa del lote).
- El motor de datos no se tocó: sólo textos y presentación.

### P1-2 · Una sola barra por módulo
- El selector de lote y el de sección (o las pestañas de sección) se movieron dentro de la barra de cabecera, en una sola fila compacta (40 px).
- En módulos de toda la finca (Finanzas, Ventas, Inventario) se oculta el selector de lote mientras esté en «Todos los lotes»: queda **un solo selector visible** (Sección). Si había un lote seleccionado se muestra para poder volver a «Todos».
- La flecha `‹ Volver` se oculta en los 12 módulos de raíz (el botón físico Atrás de Android sigue funcionando).
- Se ocultó el título repetido: `Lotes` en Lotes, `Ventas` en Ventas, `Compras y gastos` en Finanzas y `Rentabilidad` en Rentabilidad.
- La cabecera se compactó (título 19 px, avatar 40 px, Contexto 40 px, selects 40 px).

### P1-3 · Tarjeta «Alimento para X días» en Inicio
- Tarjeta nueva entre Alimentación y las alertas: título con los días que alcanza el alimento del producto más ajustado y dos filas (Engorde / Iniciación) con barra CSS, kg disponibles y consumo diario.
- Cálculo con el `supplyForecast()` existente: existencias ÷ consumo del próximo día programado. Barra verde, ámbar (<5 días) y roja (<2 días). Sin librerías.
- Con los datos reales del 26–28 dic: **«Alimento para 4 días»** (engorde 26,4 kg, ~6,4 kg/día); Iniciación 2,7 kg sin consumo previsto.

### P1-4 · Barras de consumo y de costo
- **Alimentación:** gráfica CSS «Consumo diario por ave contra la tabla» de los últimos 7 días por lote: barra = consumo registrado por ave, marca vertical = tabla de ese día, texto «217 g / 221 g» (o «sin registro»). Usa los registros reales y `feed(d)`; con extensión activa incluye días >45 con la ración del día 45.
- **Finanzas → Rentabilidad:** «Costo por libra contra precio de venta» por lote: barra de costo por libra (`lotProduction().perLb`) contra barra de precio de venta promedio ponderado por libra (`db.sales`), más ganancia o pérdida por libra. Con datos reales sin beneficio muestra el estado honesto («Todavía no hay aves beneficiadas ni ventas registradas»); con datos de prueba ($ 12.000 vs $ 15.000) muestra «Ganancia por libra: $ 3.000».

### P1-5 · Test de humo en main y diagnóstico local
- `qa/test_humo.py` (en `main` y en la rama): sin SHA ni run-id fijos — toma el APK más reciente de la raíz (o `--assets`), extrae los assets, los sirve en local y a 390×844: abre los 12 módulos, registra una mortalidad con el formulario y la relee tras recargar, exporta la copia JSON, cambia los datos e importa la copia de vuelta; 11/11 comprobaciones, 0 errores JS.
- `.github/workflows/humo.yml`: ejecuta ese test en push a `main`, PR y a mano.
- Registro local de los últimos errores (máx. 20) en `localStorage` (`avicola_san_nicolas_diagnostico_v1`), con captura temprana en la cabeza del HTML (errores, promesas rechazadas y `console.error`).
- Configuración → Respaldos: tarjeta «Diagnóstico» con los últimos 3 errores y botón **«Copiar diagnóstico»** (copia un texto con versión, pantalla, registros y errores; si el portapapeles no está disponible lo muestra para copiar a mano).
- La **copia JSON** exportada incluye ahora `diagnostico: {app, momento, errores: […]}` en la raíz del archivo (fuera de `data`, así la importación no cambia).

## Qué se midió (390×844, datos reales del 26–28 dic, Chromium)

| Módulo | Antes (1.52.0) | Después (1.53.0) | Ganancia |
|---|---|---|---|
| Finanzas · primer bloque de datos | 242 px | 168 px | −74 px |
| Finanzas · encabezado «Compras de alimento» | 311 px | 237 px | −74 px |
| Ventas · «Nueva venta» | 226 px | 138 px | −88 px |
| Lotes · primera tarjeta | 179 px | 114 px | −65 px |
| Lotes · «Lot-001» | 248 px | 144 px | −104 px |
| Alimentación · tarjeta Lot-001 | 131 px | 114 px | −17 px |
| Cabecera de Finanzas | 3 bloques (69 + 55 + 55 px) | 1 bloque de 98 px con 1 selector | — |

- Cabecera total antes del contenido en Finanzas: 179 px → 98 px; además desaparece el título duplicado.
- 0 errores JavaScript en los 12 módulos; `scrollWidth = 390` en todos (sin desborde horizontal).
- **Extensión del día 45 intacta**: Lot-001 (día 48) conserva el panel «Seguir después del día 45» y el botón «Seguir con la ración del día 45»; Lot-002 (día 30) mantiene su control de iniciación durante engorde sin fecha de fin.
- Pruebas ejecutadas sobre los assets del **APK firmado**:
  - `p1_153/qa/test_extension45.py` → **65/65** (regresión de la extensión, actualizado sólo el texto del aviso del día 45).
  - `p1_153/qa/test_p1_153.py` → **33/33** (P1-1 a P1-5).
  - `qa/test_humo.py` → **11/11**.
- Firma: `apksig 8.7.3` vía Java, APK v2, `verified=true`, certificado SHA-256 `054869c35dc87091d8274f364de19cdfaffd396203c0dd3cf3a82a11f745cb05` (el mismo de 1.46.9/1.51.0/1.52.0). Manifiesto: `versionName=1.53.0`, `versionCode=202612062`.
- Capturas antes/después (Inicio, Lotes, Alimentación, Finanzas) y capturas extra (gráfica de Alimentación, barras de costo en Finanzas, Diagnóstico) en `p1_153/capturas/`.

## Archivos de la rama

- `p1_153/ui153.js` — capa nueva (barra única, tarjeta de días, gráficas CSS, diagnóstico y copia JSON). Se carga después de `ui152.js`.
- `p1_153/patch_p1_153.py` — parche determinista sobre la base exacta 1.52.0 (APK o carpeta): textos P1-1 en `index.html` y `ui152.js`, script de captura de errores, carga de `ui153.js`, precaché y caché nueva en `sw.js`.
- `p1_153/build_apk153.py` — construye el APK 1.53.0 sin firmar desde el APK 1.52.0 exacto + assets parcheados (versión en manifiesto y etiqueta visible, caché de `sw.js`, `ui153.js`).
- `p1_153/qa/test_extension45.py` — suite de la extensión del día 45 (65) apuntada a esta base.
- `p1_153/qa/test_p1_153.py` — suite nueva de los cambios P1 (33).
- `p1_153/capturas/` — evidencia visual antes/después.
- `qa/test_humo.py` y `.github/workflows/humo.yml` — test de humo estable y su flujo (van también a `main`).
- `p1_153/INFORME.md` — este informe.

## Cómo se reproduce

```bash
python3 p1_153/patch_p1_153.py --base Finca_San_Nicolas_Android_1_52_0.apk --out /tmp/finca/p1/assets
python3 p1_153/build_apk153.py --base Finca_San_Nicolas_Android_1_52_0.apk --assets /tmp/finca/p1/assets --out /tmp/finca/p1/unsigned.apk
# firmar con la llave original (Drive, carpeta privada) usando apksig v2
python3 p1_153/qa/test_extension45.py --assets /tmp/finca/p1/apk153_assets
python3 p1_153/qa/test_p1_153.py --assets /tmp/finca/p1/apk153_assets
python3 qa/test_humo.py                 # toma el APK más reciente de la raíz
```

## Qué quedó fuera (P2/P3, sin tocar)

- **P2-1** tokens únicos de color/letra/espacio, retirar capas viejas de CSS, mínimo 12 px, una sola familia de iconos, toast/hoja en vez de `alert`/`confirm`.
- **P2-2** Lotes en tres bloques, una sola sustitución de iniciación, tarjeta de bienvenida del primer uso.
- **P2-3** versión de esquema y migraciones puras, sacar `migrate133/135`, cuota controlada, foto ≤150 KB, exportar CSV, aviso de Open-Meteo.
- **P2-4** logo propio, un solo nombre, manifiesto corregido (tema/fondo verdes), iconos PNG.
- **P2-5** llave fuera de Drive con segundo custodio, CSP y navegación del WebView revisadas, `allowBackup` apagado, notas de versión en la actualización.
- **P3-1** código a `src/` con build reproducible, CI que construya y pruebe, APKs viejos a Releases.
- **Prueba en el teléfono de Juan** por versión (no se pudo hacer desde el sandbox) y la decisión aparte de **contar la extensión desde el día 46** (no se tocó).
