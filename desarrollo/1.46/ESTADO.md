# Candidato 1.46 — corrección de sustitución de alimento

No publicar sobre main todavía. Esta rama conserva la base 1.45 y desarrolla una corrección aislada.

## Regla
- Producto físico (item): descuenta inventario real.
- Etapa productiva (stage): recibe cobertura de consumo.
- Una ración de iniciación durante engorde consume inventario de iniciación y acredita la misma cantidad a la necesidad de engorde.
- El inventario de engorde no se descuenta por esa ración.
- No se reescriben registros históricos.

## Interfaz
Una sola opción visual, reversible, en Alimentación por lote. Sin botones adicionales de apertura/cierre para activar la sustitución. La apertura de empaques, si el control de bultos está activo, se automatiza al confirmar la ración.

## Estado
Motor dual probado con cuatro escenarios sintéticos. Pendiente integrar y probar contra el APK completo, verificar todas las suites históricas, reconstruir, firmar con el certificado original y comprobar actualización en Android.
