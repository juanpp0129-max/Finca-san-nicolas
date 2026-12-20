# Validación 1.46

## Motor aislado
- Commit con motor y pruebas: `ebf926b3fb1529026ed134a2a96898f6184b294d`.
- GitHub Actions run `50576432047`: éxito.
- Sintaxis Node 22 aprobada.
- Siete pruebas funcionales aprobadas localmente, incluyendo faltante físico de iniciación con faltante equivalente de cobertura de etapa engorde.
- Comprobada la separación entre producto físico (`item`) y etapa productiva (`stage`).
- Rama principal comprobada como independiente.

## Integración con la aplicación 1.45
Se recuperó el artefacto original `motor-completo-145` (run `50572959918`) y se inspeccionaron los archivos reales del paquete. La integración mínima prevista es sustituir solamente `assets/abastecimiento.js`; la interfaz ya entrega `item` físico y `stage` productiva y utiliza la estructura de salida del motor.

Archivo de continuidad: `desarrollo/1.46/INTEGRACION.md`.

## Pendiente de validar
- Pruebas transaccionales completas de la interfaz real 1.45 con el motor 1.46 (pendientes).
- Revisión adicional local de integración `supplyForecast()` con lote sintético y sustitución activa: 36 raciones proyectadas; 100.000 g cubiertos por iniciación; faltante engorde 215.000 g; excedente físico engorde 100.000 g sin descontar. Pruebas multi-lote y reservas históricas aún pendientes.
- Comparación visual de 38 vistas en tres anchos.
- Firma con certificado idéntico al APK 1.45, instalación de actualización y comprobación de detección por `version.json`.
- No se ha modificado `main` ni `version.json`.
