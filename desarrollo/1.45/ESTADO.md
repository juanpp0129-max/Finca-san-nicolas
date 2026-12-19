# 1.45 — Correcciones puntuales de auditoría
Base exacta: 1.44 (misma distribución 1.41 y cambios aprobados de 1.43/1.44).
No se cambian el motor, datos, estructura de navegación, operación contable, fechas ISO ni controles anteriores.
- E01: resumen de iniciación y engorde visible por lote, estado, fecha de transición, cantidades consumidas y futuras.
- E02: separación explícita de etapa biológica y producto físico; sustituciones registradas y previstas; compras y cobertura por producto, existencias generales y por lote.
- E03: distinguir raciones pasadas sin conciliar de consumo futuro.
- E04: registro manual inicia con ración cumplida y producto físico contextual, sin guardar datos por selección.
- E05: compra futura proyectada en amarillo; urgencias conservan rojo.
- E06: colores de estados de corrales, recepción, mortalidad, compras, beneficio y ambiente; tarjetas de registros y detalle con azul suave, etapas con la paleta aprobada.
- E07: Caja total en el panel Caja y distinción de cartera por cobrar frente a vencida.
- E08: distribución, controles y fechas originales; comprobación comparativa 38 vistas a 320, 360 y 412 px.
Cinco suites locales de regresión aprobadas. Validación de navegador, comparación de datos y firma Android independientes condicionan la publicación. Los datos de prueba son ficticios. No se incluye la llave privada ni datos de la finca.

## Validación definitiva
- GitHub Actions: ejecución 50490635183, resultado correcto. APK firmado con el mismo certificado, código 202612045, permisos originales y motor sin cambios. SHA-256 71ffaa3f7387506051d2c90256c2dac7fc0f09101e9dc3e25dd120074c793377.
- 114 comparaciones de pantallas, 3 mediciones del menú: 117 mediciones, sin desbordamiento horizontal y sin excepciones de ejecución. Controles, orden de navegación y fechas de la 1.44 preservados.
- 4 escenarios: día 21, día 22, sustitución, ración histórica pendiente real de 1.070 g (todos ficticios). Cálculos originales idénticos. Se revisaron capturas de la selección del producto y de los estados por etapa; selector nativo y texto completo sincronizados al cambiar de lote.
- Cinco suites de regresión, inclusive 32 pruebas transaccionales, aprobadas. La navegación no modificó datos del ensayo.
- La prueba se realizó en navegador móvil emulado y verificación APK Android, no en el teléfono físico del usuario.
- No se ha usado ni publicado un respaldo real ni la clave privada.
