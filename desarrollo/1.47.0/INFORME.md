# Finca San Nicolás — auditoría visual y corrección transversal

Base comprobada: APK 1.46.9 (202612055), SHA-256 `1384b747dabb639ac126ec752efc03cb8dfcc32d75b11537f9672161f9f276fe`.
Candidato: 1.47.0 (202612056), SHA-256 `368c8e36f7ebded65d02e2ebd6c97731615b852afed11599a40abeb0fd582933`.

## Criterio de continuidad
1. Preservar motor de cálculo, funciones aprobadas, datos y clave de almacenamiento. No revertir versiones ni reemplazar los registros.
2. Aplicar estilo transversal a todas las tarjetas, títulos, acciones, estados, formularios y tablas; mantener semántica de color aprobada.
3. Revisar dashboard, lotes, corrales, programación, registros, mortalidad, traslados, guía, ambiente, consumos, inventario, beneficio, comercial, clientes, finanzas, sanidad y configuración, con sus pestañas.
4. Verificar que los controles nuevos están vinculados al mismo estado en guía, inventario y vistas del lote; indicar el lote responsable; no duplicar acciones globales por producto.
5. Verificar de nuevo sobre el APK final, no sobre otra versión; publicar APK y manifiesto de actualización en una misma operación.

## Correcciones verificadas localmente
- Protección de espacio horizontal, texto largo y acciones táctiles; dos columnas de pestañas en móvil cuando hay cinco o más. Unidades de peso inseparables de su cantidad. Mantener desplazamiento horizontal intencional en tablas.
- Fecha y ayudas de campos idempotentes, sin duplicar presentación al reenriquecer los controles.
- Identificación del lote en el control de iniciación física durante engorde. Acciones legacy dirigidas al estado canónico cuando el lote pertenece al control gestionado. Evitar crear períodos superpuestos por activaciones duplicadas.
- Acciones de apertura de bultos una vez por producto en la guía; se mantienen en inventario. Avisos explican que el cambio a engorde físico es opcional.
- Cálculos comparados en memoria con dos copias reales del usuario: inventario, proyecciones, consumos, cantidades de aves, caja, Nequi, cartera y obligaciones, sin diferencias; datos íntegros. Prueba de activar/desactivar y repetir la activación conserva movimientos, ventas y pagos. No se subieron las copias reales al repositorio.
- DEX originales idénticos byte por byte; identidad de paquete y certificado original conservados. La nueva versión de seis caracteres cabe en el manifiesto binario sin cambiar su estructura; se conserva el espacio de nombres del checksum de respaldos anteriores.

## Evidencia de pruebas de integración
- Comparación visual primera pasada: https://github.com/juanpp0129-max/Finca-san-nicolas/actions/runs/51134907669
- Verificación de candidato firmado e instalación Android: https://github.com/juanpp0129-max/Finca-san-nicolas/actions/runs/51136581864
- Las pruebas GUI usan datos sintéticos en GitHub; las copias reales permanecen en el entorno privado. Las capturas de navegador no sustituyen una prueba física en cada modelo de teléfono.

## Resultado de validación antes de publicación
- Segunda pasada visual del candidato definitivo: https://github.com/juanpp0129-max/Finca-san-nicolas/actions/runs/51136581724 (38 pantallas/pestañas × 3 anchos = 114 comprobaciones por versión; sin regresiones reportadas en desbordamiento global ni número de campos/formularios).
- Apksigner local: APK v2 válido, mismo certificado que el publicado anteriormente. Los archivos assets del APK firmado son idénticos a los auditados.
- Android API 35: instalación normal sobre 1.46.9 con install -r, versión confirmada 202612056, misma fecha de primera instalación y directorio de datos, actividad de Finca San Nicolás iniciada, proceso activo y sin excepción fatal en AndroidRuntime. El emulador mostró un aviso externo de Pixel Launcher en la captura; no se realizó una prueba física de todas las interacciones en el Honor.
