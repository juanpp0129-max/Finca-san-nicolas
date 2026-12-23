# Finca San Nicolás 1.50.0 — aceptación de la auditoría 1.49.0

Base exacta: `de138f9008a07be44ec0e89eefcb53f9bf8fbed5130d8bb9fde2418fa6c0b348` (1.49.0 publicada). No tocar el motor de cálculos, registros vivos, permisos, identificador de paquete, firma original ni reglas de operación. UI de portada preservada. Cambios limitados a presentación, interacción, navegación contextual y los errores de clasificación de vistas.

## Incidencias demostradas (puerta obligatoria)
1. Historial y ficha de lote: alimentación por etapa de engorde cubierta físicamente con 2,5 kg de iniciación no puede rotular el producto como engorde. Separar etapa y producto, subtotales exactos, una edición por entrada.
2. Venta directa por libra no se clasifica ni se duplica como despacho liquidado. Apartado/liquidación real conserva acciones/datos; no confundir precio y costo.
3. Separación de etiquetas y cantidades, incluida la fila 'Por abastecer · este producto y lote' (no 'lote0 kg'); protección global, tamaños y contraste.
4. Compensación de alimento entre lotes: distinguir asignación prevista, consumo físico y saldo interno; motor actual intacto. Identificar origen/destino y cantidad/costo.

## Flujos y UX
- Inicio: mantener componentes de portada; navegación directa a tarea. En lote: condensar aves, edad, etapa, consumo/futuro/faltante pasado, sustitución, costo, ficha/acciones. Contexto visible conservado al moverse a alimentación, ambiente, sanidad, inventario y costos; no confusión con otros lotes.
- Existencias: inicio y engorde juntos, cantidad total/disponible en primer nivel antes de acciones de bultos; cobertura proyectada por lote distinguida de existencias físicas, contabilización interna. Abastecimiento: faltante, primera fecha y cobertura primero. Compras/entradas: búsqueda, registro e historial separados y editables.
- Consumos: grupos de lote y dos etapas; ración de hoy/pendiente, físico y plan; filtros e historial progresivo. Alimentación: dato operativo y acciones de alimentación/suspensión/sustitución existentes.
- Ambiente: objetivo por edad, exterior con fecha, interior no medido sin sensor; acción por cortinas/ventilación/calefacción/iluminación, guía accesible. Sanidad: retiro vigente accesible a beneficio/lote.
- Ventas/beneficio: peso, costo por entero, costo/libra provisional o definitivo, precio unitario/total, cliente, cartera, estados; no duplicar tipos. Registros y acciones situacionales, formularios no aplicables colapsados. Clientes: mismo componente desde ventas y ruta directa.
- Finanzas: saldo/obligaciones/resultados/compensaciones; acceso a abono, anulación e historial, no mezclar canje comercial, cuenta propietario y préstamo entre lotes. Compras y gastos: filtros y detalle; proteger correcciones.
- Corrales, programación, alta de lote, mortalidad y traslado: resumen y acción contextual, no suprimir campos. Configuración: respaldos, referencia técnica, ayuda, ubicación, perfil; conservar las cinco.
- Formatos, navegación, estados de alerta y etiquetas con coherencia en 38 vistas; accesibilidad a 320/360/412px y zoom. Campos y acciones que existían siguen disponibles. Consultas resumidas, detalles recuperables, edición desde registro. No duplicar métricas ni introducir funciones no pedidas.

## Verificación antes de publicar
- Pruebas aisladas sintéticas de dos incidencias y sustitución/compensaciones; comparar DB y cálculos con base 1.49.0.
- Navegación 38 vistas, controles y formularios, secuencias por lote/stock/venta y ampliación. Inspección visual capturas reales del candidato, no solo tests.
- Integridad/versión/DEX/permisos y certificado exacto; instalación de actualización en Android 15 emulado preservando identidad. Celular físico no accesible, no afirmarlo.
- Publicar APK probado y version.json en una única actualización de main; releer ambos y comparar binario exacto. Registro de resultados de cada perfil. No publicar si quedan incidencias conocidas críticas.
