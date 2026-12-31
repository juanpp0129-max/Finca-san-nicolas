# 1.60.0 — modernización visual y recuperación automática de Drive

**Base:** `main` en `d0beca9` (1.59.0 publicada, `versionCode 202612068`).
**Rama:** `codex/1-60-modernizacion`.
**Sin tocar:** cálculos, datos, reglas del negocio, textos semánticos, nombres de
acciones, tabla `ROSS_MIXTA_2022`, horarios ni la llave de firma. La presentación
cambia en CSS y en la clase `f60` del `<body>`; el arreglo de Drive es JavaScript
en `src/js/vistas/respaldo.js` y un parche nativo de una cadena en `classes2.dex`.

---

## 1. Qué perfil revisó qué

| Perfil | Qué revisó | Resultado |
|---|---|---|
| **UI/UX** | recorrido real de Inicio, Alimentación, Inventario, Lotes, Finanzas, Ventas, Clientes, Sanidad y Configuración/Respaldos a 320/360/412 px; jerarquía, pasos, orden de las vistas, estados vacíos, pestañas | cabecera única, un solo acento, fichas de cifras en tono suave, pestañas en control segmentado, estado vacío con caja propia; ningún paso nuevo ni dato perdido |
| **Diseño gráfico y marca** | paleta, tipografía, iconografía, color de tema y manifiesto | paleta clara nueva (#F1F4F2 fondo, #FFFFFF superficie, #14231B tinta, #59695F secundario, #E5EAE6 líneas), un acento verde #0F7A4D, estados en tono suave; `theme_color #0F7A4D` y `background_color #F1F4F2` en el manifiesto; logo e iconos intactos |
| **Frontend** | capa CSS `f60` al final de `src/css/estilos.css` y la clase `f60` en `src/index.html` | solo presentación: no se tocó ningún módulo de `src/js/motor`, `vistas` (salvo `respaldo.js`, parte del arreglo de Drive) ni `nucleo` |
| **QA** | suite nueva `qa/test_visual_160.py` a 320/360/412 px + las 11 suites anteriores sobre el APK firmado | 118/118 visuales; ver sección 5 |
| **DevOps y seguridad** | base fija del APK (parche `startsWith` en `classes2.dex`, sin permisos ni métodos nuevos), build reproducible, firma con la misma llave, CI, publicación | APK firmado con el mismo certificado `054869c3…cb05`, dos builds idénticos, CI verde con las dos suites nuevas, `versionCode 202612069` |

---

## 2. Diagnóstico visual (la 1.59.0, antes)

Recorrido con los assets reales de la 1.59.0 en Chromium a 360 px con datos
sintéticos (nunca datos de la finca), anotando lo que se ve:

- **Cabecera de color distinta por módulo:** verde bosque rellenó en Inicio y
  Configuración/Respaldos, oliva en Lotes, ámbar en Inventario, azul en Ventas,
  morado en Clientes, petróleo en Finanzas; en interiores además una línea de
  color de 3 px arriba de una tarjeta blanca. Se leía como varias mini-apps.
- **Botones primarios de color por módulo:** marrón en Inventario, azul marino en
  Ventas y Finanzas, verde en Inicio. La misma acción («Registrar…», «Nuevo…»)
  cambiaba de color según la pantalla.
- **Tarjetas con borde de 1 px y radios 12–14 px, anidadas:** en Lotes, una
  tarjeta dentro de otra dentro de otra (bloques con borde #DBE7EE); en Finanzas,
  «Compras de alimento» con tarjeta interna. Cuatro niveles de contenedor.
- **Fichas de cifras con degradados saturados en Inicio** (verde, azul, morado,
  coral) que pesaban más que el número. En interiores, celdas de métricas
  transparentes con raya inferior y etiquetas de 12 px en gris azulado (#62798C).
- **Tipografía:** títulos de sección de 18–19 px en negrita sobre naranja/azul;
  subtítulos de 12 px; casi todo en 680–730 de peso, sin jerarquía entre rótulo
  y cifra.
- **Dos estilos de pestañas:** botones cuadrados azul claro en unos módulos y
  pestañas con subrayado en otros (1.49/1.51); en Inicio no hay.
- **Campos** con borde marcado (#B7CADB) sobre blanco y altura 46 px.
- **Respaldo/Configuración:** tres tarjetas con título de 19 px y un solo botón
  cada una; el espacio vacío pesa más que el contenido.
- **Estados vacíos** como texto gris suelto («Todavía no hay registros.»), sin
  caja que indique que es un estado intencional.
- **Navegación inferior** con icono relleno celeste (#DCEFE5) y pie de página
  «Menú»; el cajón lateral con degradado verde/azul antiguo.

## 3. Qué cambió en la 1.60.0 (sistema visual)

Todo vive en la capa `/* Finca San Nicolás 1.60 */` al final de
`src/css/estilos.css`, activada con `class="f48 f49 f60"` en `src/index.html`.
Los textos, acciones y valores son los mismos; solo cambia cómo se ven.

- **Un solo acento de marca:** `--accent: #0F7A4D` en todos los módulos (antes
  cada módulo repintaba acento, tinte y bordes). Se conservan los colores de
  **estado** con su semántica: grave #FDEBEB/#9C2A32, atención #FDF3DA/#7A5000,
  correcto #E1F2E8/#12693F, informativo #E7F1FA/#1C5A85.
- **Cabecera única:** barra blanca radio 20 px con sombra suave (antes verde
  rellena en Inicio, blanca con línea de color en interiores); el botón
  «Contexto» pasa a píldora clara; el botón atrás a cuadro gris suave; el avatar
  a círculo verde tenue. «Sección» sigue dentro de la barra, sin filas aparte.
- **Tarjetas:** radio 20 px, borde #EDF1EE casi invisible y sombra
  `0 10px 28px rgba(16,38,26,.055)`. Las tarjetas anidadas dejan de ser tarjetas:
  bloque #F5F8F6 radio 16 sin borde ni sombra.
- **Lotes:** los tres bloques del lote se separan con una línea fina; métricas en
  fichas suaves; foto de 62 px con radio 16.
- **Botones:** un único primario verde (radio 14, 48 px, sombra tenue);
  secundario blanco con borde #DDE5DF; destructivo en rojo tenue. Pestañas como
  control segmentado: fondo #E9EFEB, píldora blanca activa con texto verde.
- **Campos:** relleno #F4F7F5, borde #DFE6E1, radio 14, 48 px; foco de 3 px verde.
- **Cifras:** fichas #F4F8F5 radio 16 sin borde, valores en tinta con
  `tabular-nums`; el bloque destacado «Costo acumulado» y la caja total en
  degradado verde; en Inicio las seis fichas del resumen financiero pasan de
  degradados saturados a tonos suaves por tema (verde, azul, morado, coral, ámbar).
- **Inicio:** mosaico de módulos en tarjetas blancas con icono en caja verde
  tenue; «Accesos rápidos» en fichas #F4F8F5; «Alimento para N días» con barra
  verde y etiquetas en tinta.
- **Navegación:** cajón verde oscuro con elemento activo en blanco al 13 %; barra
  inferior translúcida con píldora verde tenue en el activo.
- **Diálogos y avisos:** radio 24 y sombra profunda; toast verde casi negro.
- **Estados vacíos:** caja punteada #D9E2DC sobre #F8FAF9.
- **Marca:** `manifest.webmanifest` con `theme_color #0F7A4D` y
  `background_color #F1F4F2`; `meta theme-color` igual. El logo y los iconos no
  cambian.
- **Pliegues y paneles suaves:** `details` en bloque #F5F8F6 radio 16 con
  resumen de 52 px; el aviso grave sigue en rojo tenue y el de atención en ámbar.

Antes y después por pantalla: `v160/capturas/1.60 - antes y después - *.png`
(Inicio, Alimentación, Inventario, Lotes, Finanzas, Ventas, Clientes,
Configuración y respaldos) y capturas sueltas a 360 px de la 1.60.0.

## 4. Recuperación del arreglo de Drive (pausado de la 1.60.0)

1. **«Actualizar datos desde Drive» ya no se queda en la alerta.** Ante
   cualquier fallo al leer el archivo conectado —borrado, sin permiso, vacío,
   error de red o cualquier otro— la app abre de inmediato el selector de
   archivo de correcciones (`driveElegirYRevisar160`); si se cancela el
   selector, no se cambia nada (ni datos, ni conexión, ni envíos).
2. **El selector acepta nombres con « (1)».** El nativo `DriveSync.onActivityResult`
   (requestCode 4) cambia `equals("Finca_San_Nicolas_datos.json")` por
   `startsWith("Finca_San_Nicolas_datos")`: parche de una cadena en
   `classes2.dex` (base nueva `sha256 df823189…6382`, script
   `build/parche_nombre_drive_160.py`), sin permisos, métodos ni entradas nuevas.
   La tarjeta lo explica: «cualquier archivo cuyo nombre empiece por
   Finca_San_Nicolas_datos (por ejemplo «Finca_San_Nicolas_datos(1).json»)».
3. **Al aplicar, el archivo elegido queda conectado y se reescribe en el acto.**
   `driveEnviarYConfirmar160` envía el estado actual en cuanto se aplica (sin
   esperar a un guardado posterior) y la tarjeta muestra «Última copia
   confirmada en Drive». Si el archivo no trae cambios respecto al celular, la
   conexión se mantiene, se escribe el estado actual y el aviso dice claro «ya
   son los mismos datos… La app quedó conectada a ese archivo y le escribió el
   estado actual».
4. **Se conserva todo lo de la 1.59.0:** vista previa antes/después registro por
   registro, deshacer, «Elegir archivo de correcciones en Drive», «Recalcular
   diferencias de los cuadres», «Conservar datos del celular», «Reenviar copia y
   comprobar», «Elegir otro archivo de Drive», «Desconectar» con confirmación y
   la tarjeta «Cuánto falta por lote para terminar la etapa».

## 5. Pruebas

Suite nueva **`qa/test_visual_160.py` (118 comprobaciones, 320/360/412 px)**:
capa 1.60 activa, fondo y barra nuevos, tarjetas blancas de 20 px con sombra,
sin desborde horizontal en las 9 vistas, ningún texto menor de 12 px, objetivos
táctiles de 44 px o más, mismo verde en el botón principal de todos los módulos,
colores de estado con su semántica, foco visible al tabular, cifras esperadas de
Inicio/Inventario/Lotes/Alimentación y ningún error JavaScript.

Suites anteriores sobre los assets del **APK firmado 1.60.0** (todas verdes):
humo 11/11 · extensión día 45 65/65 · extensión día 46 38/38 · P1 33/33 ·
P2 65/65 · diálogos 47/47 · QR/PDF · v157 20/20 · Drive 1.58 (32/32) ·
correcciones 1.59 (60/60) · **Drive 1.60 (`test_drive_corregir_160.py`) 75/75**.

`test_p2_154.py` conserva todo su contenido; solo la comprobación de marca se
adaptó a la nueva cabecera y al nuevo `theme_color` (1.60).

Cambios en el CI (`.github/workflows/ci.yml`): se añaden
`test_drive_corregir_160.py` y `test_visual_160.py`.

## 6. Construcción, firma y publicación

- `python3 build/build_apk.py --version 1.60.0 --version-code 202612069 --sign`
  con la llave original (certificado SHA-256 `054869c3…cb05`); dos builds
  idénticos.
- APK firmado: `Finca_San_Nicolas_Android_1_60_0.apk`
  (sha256 `e6f94b5f6dff982ea3ec8d6ca5559dacbbfd1441f4c27aa6637dbb6f865b9a2d`,
  427.713 bytes).
- `version.json`: `versionName 1.60.0`, `versionCode 202612069`, `sha256`,
  `apkUrl` en `main` y `notes` en español.
- `src/js/capas/ui156.js` `P156_VERSION = '1.60.0'` y `NOTAS154` con las
  novedades de la 1.60.0.
- La 1.59.0 pasa al Release `v1.59.0`; en la raíz queda solo la 1.60.0.

## 7. Límites

- La prueba en teléfono real (instalar la 1.60.0, abrir, actualizar) queda en
  manos de Juan; el APK firmado está listo para instalar.
- Los iconos y el logo no se rediseñaron (se piden «aprobados y sin símbolos
  nuevos»); la modernización es de sistema visual y jerarquía.
- Drive: el conector sigue sin poder sobrescribir archivos subidos por la app
  (403); el flujo de la app es el que reescribe su propio archivo.
