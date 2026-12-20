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
