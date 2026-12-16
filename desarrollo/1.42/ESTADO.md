# Finca San Nicolás 1.42 — reorganización visual

- Base 1.41 verificada. Motor transaccional y binarios nativos sin cambios.
- Inicio: prioridades y abastecimiento general con desglose individual; lotes: indicadores y detalles agrupados; inventario: asignaciones por lote; consumos: detalle por etapa; navegación compacta y consistente en los módulos restantes.
- 37 vistas en anchuras 320, 360 y 412 px; cinco suites de regresión y 32 pruebas transaccionales; CI visual 49931422737, éxito.
- APK firmado con certificado original, package y permisos idénticos. APK SHA-256 edaed98d35ad844754465736beb6d4b72cc94bab9f02b572550e48f7f549adc9.
- CI Android 49932651994, éxito: actualización real 1.41 a 1.42 en emulador; registro de formulario conservado, navegación sin excepciones, persistencia tras reinicio, puente nativo disponible.
- Publicación atómica mediante version.json y APK en main. Conserva APK 1.41 para trazabilidad. Ningún respaldo real ni material de firma se incluye en el repositorio.
- Pendiente separado: sincronización automática privada en Drive.
