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
