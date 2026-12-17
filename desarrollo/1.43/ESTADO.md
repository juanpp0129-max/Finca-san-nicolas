# Finca San Nicolás 1.43 — corrección visual aprobada

Base protegida 1.41 (SHA-256 5adc5b0eee34506c42dc796064d9e239618e932bfe053b8009cb23d5b59dd74b). Conservar orden, secciones, botones, campos, colores, alertas, iconos y funciones; no ocultar, retirar o mover componentes sin autorización explícita. Los nuevos elementos respetan la estética existente.

La 1.43 parte de la 1.41, incorpora exclusivamente la presentación compacta de alimentación, desglose de abastecimiento general y por lote, y jerarquía del consumo, restante y asignación en la ficha original del lote. Todo lo demás permanece intacto. No se modifica la dosificación, el motor, la contabilidad ni los registros.

- CI visual 49938144364: 111 comparaciones, 37 vistas × 3 anchos; 105 comprobaciones de las vistas no modificadas idénticas; controles, orden, color y accesos verificados. Caja, Efectivo, Ventas, Inventario, Consumos y Guía idénticos píxel por píxel.
- CI Android 49939575552: éxito, firma y permisos originales; actualización 1.42 a 1.43 preservó dos lotes, compras y cliente sintéticos, navegación sin errores y persistencia tras reinicio. Capturas reales revisadas.
- APK 1.43, versionCode 202612043, SHA-256 fe3b428f5503cfbc6c313358095742bf32a16c130b216b5d6eee1b593c72639a. Certificado original y DEX intactos. Publicación atómica del APK y version.json, preservando APK históricos. Sin datos privados ni material de firma en GitHub.
- Pendiente separado: sincronización automática de Drive. El usuario aprobó mantener 1.41 como base y publicar esta corrección tras la prueba de Android.
