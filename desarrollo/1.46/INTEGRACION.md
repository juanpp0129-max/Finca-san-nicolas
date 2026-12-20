# Integración funcional 1.46 sobre la base 1.45

## Evidencia inspeccionada
- Se recuperó el artefacto `motor-completo-145` del run 50572959918.
- El artefacto contiene la APK 1.45 y sus fuentes reales: `assets/index.html`, `assets/abastecimiento.js` y `assets/qr.js`.
- La APK 1.45 conserva `assets/sw.js`; el archivo de datos usa la clave localStorage `avicola_san_nicolas_v1`.
- La interfaz 1.45 ya tiene controles de sustitución por lote (`db.feedSubstitutions`), registro del producto físico en `mealRecords`, separación visual de etapas y panel de abastecimiento.
- `projectedMeals()` ya entrega `item` como producto físico y `stage` como etapa productiva. Luego `supplyForecast()` llama a `Abastecimiento.forecast({entries,meals})`, y la interfaz consume `products`, `lots`, `budget`, `allocations` y `stageMeals`.
- El motor incluido en 1.45 ignora `stage`; por eso trata el alimento físico como si también fuera la etapa que se está cubriendo. El motor candidato 1.46 separa ambos conceptos y conserva la forma de salida que esperan los paneles 1.45.

## Integración mínima autorizada
1. Mantener intactos `index.html`, `qr.js`, `sw.js`, el esquema de datos y la clave localStorage.
2. Sustituir únicamente el motor `assets/abastecimiento.js` por el motor validado 1.46.
3. No reescribir movimientos ni consumos históricos. Los registros existentes sin `stage` siguen interpretándose como producto físico = etapa.
4. Mantener reversible la opción por lote existente en 1.45; no agregar otro control paralelo.
5. Verificar la salida de abastecimiento general y por lote, inventario físico de iniciación/engorde, cobertura de etapa, faltantes y reposición de bultos.

## Validación pendiente antes de empaquetar
- Ejecutar las suites transaccionales de 1.42 contra la interfaz real de 1.45 con el motor 1.46.
- Comparar las 38 vistas a los tres anchos de pantalla usados por la validación 1.45.
- Comprobar instalación sobre 1.45, permisos y certificado idéntico al APK instalado.
- Solo después producir y publicar el APK y actualizar `version.json`.

## Hallazgo de automatización
Hay dos workflows de motor 1.46 (`validar-146.yml` y `validar-motor-146.yml`) que ejecutan pruebas parcialmente solapadas. No se eliminarán ni modificarán hasta revisar sus historiales y consolidar la validación sin perder cobertura.

## Seguridad de datos
La integración propuesta es una sustitución de un archivo JS de cálculo. No requiere migración ni modificación del almacenamiento local. La APK de prueba modificada no se debe instalar ni distribuir hasta validar firma, integridad del paquete y regresiones.
