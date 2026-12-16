# Candidato de reorganización 1.42 (NO INSTALABLE)
Base oficial 1.41, huella SHA-256 verificada por el script. Cambios de presentación, no del motor transaccional. Ningún archivo de datos reales está incluido. Se conserva el APK 1.41 y el manifiesto de actualización en main.

- Inicio: abastecimiento general por producto con desglose individual; prioridades y accesos agrupados.
- Lotes: cuatro métricas, alimentación por etapa y producto, costos con motivo concreto de valoración pendiente, agrupación de ficha, costos, historial y beneficio.
- Inventario: necesidades y asignaciones por lote antes del detalle técnico.
- Consumos: detalle por etapa; navegación consistente mediante selector de sección cuando hay muchas opciones.
- Resto de módulos: navegación compacta, jerarquía y espaciado comunes; operaciones y formularios existentes conservados.

Validado localmente: cinco programas de regresión heredados (incluyendo 32 pruebas transaccionales) terminan sin error. Los resultados de cálculo del candidato y 1.41 se compararon localmente, sin publicar datos privados.

Pendiente: validación de interfaz en navegador, pruebas de instalación y firma del APK con certificado original. La sincronización automática con Drive es una mejora separada: prueba manual del proveedor y lectura exitosa, integración automática pendiente. No cambiar version.json ni publicar hasta verificar certificado, datos y regresiones.
