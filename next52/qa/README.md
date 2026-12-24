# Puerta de calidad — Finca San Nicolás 1.52.0

La base es **el APK exacto 1.51.0** (SHA-256 `a04b2e620b403ceb3646903ff4e888918ee3576e1249bccb35f73b2f083ff1d6`, versionCode 202612060), no las versiones históricas. La CI recupera el artefacto `qa-1510-browser-final` del run 51467916106, verifica la huella en verified-apks.txt y reutiliza las 38 vistas y los cuatro recuentos de clics ya comprobados. No regenera el baseline. Candidato 1.52.0 / 202612061.

## Verificación y evidencia

- Mantiene las pruebas de regresión de la 1.51.0: 38 rutas alcanzadas mediante los controles reales, estados desplegados de inspección, firmas de formularios por sección, comparación exacta de motor/DB en fixtures sintéticos normal y canje/despacho, contexto de lote, navegación/inspección de 38 vistas sin mutar DB ni almacenamiento, edición cancelada, sustitución sin doble descuento, compra y bulto cerrado/abierto, venta con persistencia y abono conciliado, clasificación de venta/despacho, estados vacíos/alerta. Todos los fallos son bloqueantes.
- Evalúa geometría/tamaño de control/etiquetas/rotura de texto en 360×850, 320 y 412 px en rutas prioritarias y 130%/200% de zoom en rutas críticas. Nueva prueba para el marcador o fecha completa (rango de texto, una línea, dentro de campo), también en zoom. Valida además una fecha realmente seleccionada del fixture mediante el filtro del historial. Capturas de cada ruta normal para revisión. El contraste es aproximado, queda en diagnóstico.
- Antes/después: mide la reducción agregada de altura de las seis vistas que en 1.51.0 eran particularmente largas (inicio, lotes, registro consumos, entradas inventario, beneficio, obligaciones). Objetivo mínimo de 10%; no se reclama que altura por sí sola represente facilidad. No se recortan registros (verificación de formularios/eventos), y las listas históricas conservan scroll. Ingreso compra y venta deben ser accesibles en primer viewport de inicio.
- Recorridos desde contexto preseleccionado: medir pasos desde selección de lote a formulario (objetivo de 1–2 interacciones), y clics instrumentados hasta guardar, con comparación agregada frente a 1.51.0 (objetivo ≥20% reducción sin deterioro de cada caso). No incluye digitación, selección de valores de datos ni diálogos nativos del navegador. El caso de ración modifica +1 g de la dosis pasada existente; no registra por la fuerza una ración futura. La cantidad pendiente y registrada de engorde y acceso a ración deben estar visibles en primera pantalla de ficha B.
- El cálculo mostrado en un registro de venta debe coincidir con el ledger y permanecer a la vista durante la entrada de datos. No comparar formatos solamente; se valida cantidad y moneda contra las funciones aprobadas. Se conserva el caso de apertura de bulto en un toque.
- CI en GitHub comprueba integridad del zip/APK, firma original, identificador de paquete, manifest/version y DEX idéntico, construcción reproducible de assets, código JS y prueba del APK exacto en emulador Android API 35: instalación de base y actualización -r sin desinstalar (UID/dataDir/firstInstallTime mantenidos), proceso vivo, arranque y fuente aumentada sin crash ni ANR de la app. Si no hay run-as no se prueba marcador privado; no se modifica la firma ni se rooteará en producción.

## Ejecución

Con Chromium de CI:
```sh
node next52/qa/gate.cjs audit-base/assets audit-candidate/assets evidence/candidate evidence-prior/candidate/results.json evidence-prior/candidate/checks.json
```

La herramienta Playwright de la sesión está instalada, pero el ejecutable `/usr/bin/chromium` es un wrapper que falla porque no existe `/usr/lib/chromium/chromium`. No hay prueba local de navegador afirmada. La CI remota instala el binario; resultados de ejecución se obtienen de artefactos. Cualquier falla real debe corregirse antes de publicar. Revisar las capturas; no constituye evaluación humana sin instrucciones, que requiere propietario/trabajador disponible. No se prueban compras o movimientos reales; los fixtures son sintéticos. No se afirma que Drive/sincronización funcione ni se modifican esas funciones.

Archivos: results.json, checks.json (incluye métricas de pasos), verdict.txt, capturas y evidencias de firma Android. `candidate.sha256` generado por responsable de empaquetado del APK exacto.
