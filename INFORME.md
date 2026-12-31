# Finca San Nicolás 1.61.0 — rediseño moderno en toda la aplicación

**Fecha:** 31 de diciembre de 2026
**Versión:** 1.61.0 · versionCode 202612070 · rama `codex/1-61-rediseno` → `main`
**APK firmado:** `Finca_San_Nicolas_Android_1_61_0.apk` (468.800 B) · sha256 `c40c0deb524dfe3027f03b6d33b36b18b9cd6ecf7e06d66cc4cb5e1ff33062f2` · certificado `054869c3…cb05` (misma llave de siempre)

Cambio **solo visual, estético e interactivo**. No se tocó ningún cálculo, dato, texto semántico ni nombre de acción: las cuentas, los textos de negocio y los botones son los mismos; cambia cómo se ven y cómo responden al tocar.

Además, a pedido de Juan (mismo día), va en esta entrega una **corrección de la ración de alimento**: la tabla ya no sube después del día 42. Se queda en la cantidad de ese día (212 g por ave al día) hasta el final de la tabla (día 45) y la extensión después del día 45 usa esa misma cantidad. Antes los días 43, 44 y 45 traían 215, 218 y 221 g y la extensión usaba 221 g; por eso el lote 1 marcaba 5,5 kg al día en vez de 5,3 kg.

## Qué se hizo

Se aplicó a **toda la aplicación** el sistema visual aprobado en la tarea #16 (maquetas de Inicio, Finanzas y Alimento):

- Fondo oscuro `#070C0A`, tarjetas `#111A15` con borde sutil, acento lima `#B9F24B`, semánticos ámbar/coral/menta/azul.
- Tipografía **Manrope** local y sin conexión (`Manrope.woff2`, 24 KB, pesos 400–800, cifras tabulares).
- **Iconos SVG propios** en lugar de emojis y símbolos (🐓 🔔 📦 ⚖ 💵 💠 🛒 👥 ✎ ✓ ✚, etc.).
- **Barra inferior flotante** con píldora activa, barra superior compacta con botón de modo claro/oscuro, botones tipo **píldora**, tarjetas de 22 px y **héroes** con cifra grande.
- Pestañas segmentadas, campos oscuros, tablas, pliegues, chips, avisos y hojas con el mismo lenguaje.

### Pantallas y pestañas cubiertas

Inicio · Lotes (incluidos pliegues, ficha, mortalidad, traslados, producción y acciones) · Alimentación (Alimento) · Manejo ambiental · Consumos · Inventario · Beneficio · Ventas (venta, cartera, despachos) · Clientes · **Finanzas en todas sus pestañas** (Compras y gastos, Caja, Nequi, Efectivo, Obligaciones, Rentabilidad, Compensaciones, Saldos iniciales, Historial) · Sanidad/Tratamientos · Configuración y Respaldos (incluida la tarjeta de Drive, ubicación, perfil, tabla de alimentación e instrucciones) · formularios, listas, diálogos/hojas y menú lateral.

### Interacciones (sin cambiar la lógica)

- Transición suave al cambiar de pantalla y respuesta al tocar en botones, tarjetas y pliegues.
- **Barras que se dibujan** al abrir los gráficos.
- **Cifras del héroe que suben** al aparecer.
- **Esqueleto** de carga al arrancar (se retira al pintar la vista).
- Toast de la app con el estilo nuevo (mismo comportamiento; los «Deshacer» que ya existían siguen igual).

### Las tres mejoras que Juan aprobó

1. **Gráficos que responden al tocar.**
   - Inicio: héroe «Balance del mes» con 6 barras verticales (últimos 6 meses); al tocar un mes se muestra **Ventas, Gastos y Balance** de ese mes.
   - Finanzas: héroe con Ventas/Gastos del mes, barras agrupadas ventas/gastos de 6 meses tocables y **dona del reparto 35/35/20/10**.
   - Alimento: héroe de existencias en kg y barras del **consumo diario de los últimos 7 días**; al tocar un día se muestra lo consumido.
2. **Estados vacíos con un botón para empezar.** Los estados vacíos (Tratamientos, Beneficio, Lotes, Inicio…) muestran un botón que abre el formulario o la pantalla que corresponde (acciones que ya existían; no se renombró ninguna). En la pantalla de bienvenida de primer uso no se añadió nada: ya tenía sus dos botones.
3. **Modo claro además del oscuro.** Botón de sol/luna en la barra superior; el modo elegido se guarda en el teléfono y se recuerda al abrir. El **oscuro es el principal**.

## Corrección de la ración después del día 42

- `src/js/motor/estado.js`: la tabla de alimentación se lee hasta el día 42 (antes hasta el 45), así que desde el día 42 la ración queda en **212 g por ave al día** y no sigue subiendo.
- `src/js/capas/ui152.js` y `src/js/vistas/paneles-principales.js`: la extensión después del día 45 usa «la ración del día 42» (212 g) y el botón y los avisos lo dicen así.
- `src/js/vistas/configuracion.js`: el manual de uso aclara que la ración no sube después del día 42.
- Pruebas actualizadas al nuevo tope: `test_extension45.py`, `test_extension46.py`, `test_p1_153.py`, `test_p2_154.py` (212 g × 40 aves / 2 comidas = 4240 g; 8,48 kg al día).

## Qué NO cambió

- Cálculos, validaciones, datos guardados, formato de los archivos JSON, Drive, actualizador, QR/PDF, exportaciones y horarios: intactos (la única corrección es la ración del día 42 descrita arriba).
- Textos semánticos de negocio y nombres de acciones: los mismos.
- Flujos y confirmaciones (hojas y diálogos): los mismos.
- La única adaptación de pruebas anteriores fue la **comprobación de marca/color** de `test_visual_160.py` y de `test_p2_154.py` (fondo, cabecera, acento y estado), porque el sistema visual cambió en la 1.61; el resto de sus comprobaciones (desbordes, letra, táctiles, cálculos, estados) sigue igual.

## QA

Suites ejecutadas sobre los assets del **APK firmado 1.61.0** (Chromium/Playwright):

| Suite | Resultado |
|---|---|
| `test_humo.py` | 11/11 |
| `test_extension45.py` | 65/65 |
| `test_extension46.py` | 38/38 |
| `test_p1_153.py` | 33/33 |
| `test_p2_154.py` | 65/65 |
| `test_dialogos155.py` | 47/47 |
| `test_v156_qr_pdf.py` | 50/50 |
| `test_v157_sin_recover148.py` | 20/20 |
| `test_fix_drive_sync.py` | 32/32 |
| `test_drive_corregir_159.py` | 60/60 |
| `test_drive_corregir_160.py` | 75/75 |
| `test_visual_160.py` | 118/118 (solo cambia la comprobación de marca) |
| **`test_visual_161.py` (nueva)** | **94/94** |

**Total: 708 comprobaciones en verde.**

### Qué comprueba la suite nueva `qa/test_visual_161.py`

- Recorrido de **las 26 pantallas y pestañas** a 320, 360 y 412 px: sin desborde horizontal y **sin superficies claras** del tema anterior.
- Tema oscuro por defecto (`#070C0A`), Manrope local cargada, esqueleto retirado.
- Ningún texto visible < 12 px y objetivos táctiles ≥ 44 px en los 12 módulos.
- **Contraste AA** real (4,5:1 / 3:1) en toda la app, en oscuro y en claro.
- Sin emojis ni símbolos de icono en pantalla; iconos SVG propios.
- Inicio, Finanzas y Alimento: héroe, número de barras, animación de dibujo y **tocar una barra muestra el dato del mes/día**; dona 35/35/20/10.
- Botón de modo claro: cambia colores, se recuerda al recargar y vuelve al oscuro; sin desborde en claro.
- Estados vacíos con botón para empezar y que el botón abre el formulario.
- Transición entre pantallas y toast de la app.
- **Cálculos idénticos** con los valores de prueba de la 1.60 (Caja total $2.000.000, Inventario 200/300 kg, Lotes 26 días/38/45 aves, próxima ración de Alimentación).

También se verificó que el APK se reconstruye **byte a byte igual** (dos builds firmadas seguidas dan el mismo sha256) y que la firma v2 valida con el certificado de siempre.

## Archivos

- `src/css/estilos.css`: capa `f61` al final (tokens oscuro/claro y componentes nuevos).
- `src/js/capas/ui161.js` (nuevo): modo claro/oscuro, iconos SVG, gráficos tocables, cifras que suben, estados vacíos con botón, transición y esqueleto.
- `src/index.html`: clases `f61`, esqueleto de carga, script `ui161.js`, `theme-color` `#070c0a`.
- `src/manifest.webmanifest`: `theme_color`/`background_color` `#070c0a`.
- `src/Manrope.woff2` (nuevo) y `build/build_apk.py` (lo incluye, junto con `ui161.js`).
- `src/js/capas/ui154.js` (`NOTAS154` de 1.61) y `src/js/capas/ui156.js` (`P156_VERSION = 1.61.0`).
- `qa/test_visual_161.py` (nueva), `qa/test_visual_160.py` y `qa/test_p2_154.py` (marca), `.github/workflows/ci.yml` (añade la suite nueva).
- `version.json`: 1.61.0 / 202612070 / sha256 `1d0cfdf1…89fb1`.
- `v161/capturas/`: capturas **antes/después** (Inicio, Finanzas, Alimento, Lotes, Ventas, Configuración, Ambiente, Clientes), modo claro y formulario.

## Publicación

- Rama `codex/1-61-rediseno` → merge a `main`.
- `Finca_San_Nicolas_Android_1_60_0.apk` pasó al **Release `v1.60.0`**; en la raíz queda solo la 1.61.0 con `version.json` (el actualizador OTA ya la ofrece).
- CI de `main`: build doble reproducible, equivalencia con el APK publicado y las 13 suites.

## Para Juan

1. Instalar la 1.61.0 (desde el aviso de actualización de la app o el APK).
2. Abrir la app: el **oscuro** es el principal; el botón de la luna/sol de arriba cambia al **modo claro** para usarla al sol.
3. Tocar una barra de los gráficos de Inicio, Finanzas o Alimento para ver el dato de ese mes o día.
4. Todo lo demás (ventas, compras, Drive, PDF, QR, cuentas) funciona igual que en la 1.60.
