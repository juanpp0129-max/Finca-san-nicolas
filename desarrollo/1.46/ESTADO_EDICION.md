# Finca San Nicolás 1.46 — edición integral de registros

## Estado del candidato
Base auditada: APK Android 1.45 publicado en `main`.
Objetivo: ampliar el sistema de edición existente sin modificar el motor de alimentación, navegación, datos, fórmulas ni funciones ajenas a la edición.

## Cambios preparados y probados en entorno local
- Acción uniforme **Modificar** en registros operativos y formularios de edición con coloración verde suave, alineada con la paleta existente.
- Motivo opcional de corrección y confirmación antes de guardar.
- Edición de identificaciones de aves rezagadas, consumos de casa, traslados sin movimientos posteriores y pesajes físicos de inventario.
- Se conservan los editores existentes de ventas, pagos, lotes, alimentación, mortalidad, compras, tratamientos, reservas, canjes y compensaciones.
- Las correcciones vinculadas pasan por validaciones transaccionales; no se permite alterar cierres aprobados ni registros con dependencias que requieren conciliación.

## Pruebas locales
- JavaScript: `node --check` aprobado.
- Prueba funcional: identificación, consumo de casa, traslado, pesaje físico, cantidad de alimento y bloqueo de costo inferior a reintegros: PASS.
- Prueba de interfaz: 44 comprobaciones de navegación a 320, 360, 412 y 768 px: PASS.
- Sin desbordamiento horizontal en esas mediciones.
- Navegar por las vistas no modificó los datos ficticios de prueba.
- El paquete de fuente y pruebas se entregó como `Finca_San_Nicolas_1_46_candidato_fuente.zip` (SHA-256 `319c525769b95db15e42d9b8c20deb126d7d6b2e59d8529233dccfe4e698cf2f`).
- No se probaron datos reales de la finca ni el teléfono físico.

## Bloqueo de publicación Android
El APK 1.45 usa un certificado de firma propio con huella SHA-256 `054869c35dc87091d8274f364de19cdffafd396203c0dd3cf3a82a11f745cb05`. El repositorio no contiene la clave privada `.jks/.keystore` y no está disponible en el entorno. La revisión del historial de trabajo también indica que la clave privada no se había localizado previamente y que el contenido de secretos de GitHub Actions no puede consultarse desde la integración.

Sin la misma clave no se puede firmar una actualización que Android acepte sobre la instalación actual. No se debe publicar un APK con otra firma ni pedir que se desinstale la app, porque eso puede poner en riesgo los datos locales.

## Regla de publicación
No modificar `main`, `version.json` ni el APK publicado hasta disponer de la clave original y verificar:
1. misma huella de certificado;
2. incremento de versionCode/versionName;
3. permisos y paquete Android intactos;
4. APK firmado y verificable;
5. pruebas de regresión completas y disponibilidad de actualización desde la app.

Este documento y la rama `candidato-edicion-146` registran el estado de desarrollo. La fuente completa y las pruebas se entregaron en el paquete ZIP adjunto a la conversación; el ZIP no es una publicación ni un APK instalable.
