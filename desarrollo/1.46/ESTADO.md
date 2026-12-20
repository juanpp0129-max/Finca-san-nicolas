# Candidato 1.46 — sustitución de alimento

Base: APK 1.45 exacto. Esta rama no modifica main ni version.json.

## Regla funcional
- item identifica el alimento físico suministrado y el inventario que se descuenta.
- stage identifica la etapa productiva cuya demanda se cubre.
- Si item=inicio y stage=engorde: descontar iniciación, acreditar la misma cantidad a engorde y no descontar inventario físico de engorde.
- Si falta iniciación para una sustitución prevista, reportar reposición de iniciación; no generar una compra duplicada de engorde.
- Los consumos normales de engorde siguen descontando engorde.
- Compatibilidad con registros históricos que no tienen stage.
- No reescribir registros históricos ni alterar el esquema de datos.

## Interfaz y empaques
- Una sola opción compacta y reversible por lote, con la paleta de 1.45.
- Sin cuadros de confirmación adicionales al activar/desactivar.
- Los bultos cerrados necesarios se abren automáticamente al programar/confirmar el consumo; no se exige una acción manual adicional para la sustitución.
- No se altera el módulo de inventario ni se eliminan sus controles de corrección.

## Verificación
Seis pruebas unitarias cubren sustitución, faltante físico de iniciación, faltante real de engorde, mezcla de etapas, inventario compartido y compatibilidad histórica.
Pendiente: suites completas de 1.42, comparación de 38 vistas, firma con certificado original, APK instalable y actualización Android.


## Ejecución verificada — 20/12/2026
- Commit validado: 52ab924d62e4c2e29adbc6a94618edafc8fe79e4.
- GitHub Actions 50576256506: éxito. Sintaxis y seis pruebas funcionales aprobadas; comprobación crítica adicional de que la sustitución descuenta iniciación, cubre engorde y no descuenta engorde físicamente.
- GitHub Actions 50576256495: éxito. Validación independiente del motor, seis pruebas y separación de la rama principal.
- Escenarios aprobados: sustitución completa; faltante de iniciación; faltante real de engorde; etapas mezcladas; inventario compartido por lotes; compatibilidad histórica.
- Se corrigieron las expectativas de las pruebas 2 y 5 para que reflejen el suministro físico real. El motor no se modificó para hacer pasar las pruebas.
- La APK y la integración visual todavía no forman parte de esta validación de motor.
