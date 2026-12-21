# Finca San Nicolás 1.46 — edición integral de registros

## Estado del candidato
Base auditada: APK Android 1.45 publicado en `main`.
Objetivo: ampliar la edición existente sin modificar el motor de alimentación, navegación, datos, fórmulas ni funciones ajenas a la edición.

## Cambios preparados y probados localmente
- Acción uniforme **Modificar** en registros operativos y formularios de edición con coloración verde suave, alineada con la paleta existente.
- Motivo opcional de corrección y confirmación antes de guardar.
- Edición de identificaciones de aves rezagadas, consumos de casa, traslados sin movimientos posteriores y pesajes físicos de inventario.
- Las ventas, pagos, lotes, alimentación, mortalidad, compras, tratamientos, reservas, canjes, compensaciones y demás editores existentes se conservan.
- Las correcciones vinculadas pasan por validaciones transaccionales; no se permite alterar cierres aprobados ni registros con dependencias que requieren conciliación.

## Pruebas locales
- Prueba funcional: identificación, consumo de casa, traslado, pesaje físico, cantidad de alimento y bloqueo de costo inferior a reintegros: PASS.
- Prueba de interfaz: 44 comprobaciones de navegación a 320, 360, 412 y 768 px: PASS.
- Sin desbordamiento horizontal en esas mediciones.
- Navegar por las vistas no modificó los datos ficticios de prueba.
- Validación sintáctica JavaScript: PASS.
- No se probaron datos reales de la finca ni el teléfono físico.

## Bloqueo de publicación Android
El APK 1.45 usa un certificado de firma propio (SHA-256 del certificado: `054869c35dc87091d8274f364de19cdffafd396203c0dd3cf3a82a11f745cb05`). El repositorio no contiene el archivo de clave privada `.jks/.keystore`, y el entorno de trabajo no lo tiene disponible. Sin esa misma clave no se puede firmar una actualización que Android acepte sobre la instalación actual. No se debe publicar un APK con otra firma ni pedir que se desinstale la app, porque eso puede poner en riesgo los datos locales.

## Regla de publicación
No modificar `main`, `version.json` ni el APK publicado hasta disponer de la clave original y verificar:
1. misma huella de certificado;
2. incremento de versionCode/versionName;
3. permisos y paquete Android intactos;
4. APK firmado y verificable;
5. pruebas de regresión completas y disponibilidad de actualización desde la app.

El código candidato y las pruebas de este trabajo permanecen en el entorno de trabajo de esta sesión; este documento registra el estado y el bloqueo, no constituye una publicación ni un APK instalable.
