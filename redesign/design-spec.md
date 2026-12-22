# Finca San Nicolás — especificación visual 1.48.0

## Propósito aprobado
Rediseñar presentación, no la finca. Priorizar las decisiones operativas del criador en celular. Mantener cada cálculo, fecha, moneda, peso, registro, ruta, control y confirmación, incluyendo los controles de apertura y sustitución implementados en 1.46.9/1.47.0. No añadir módulos ni modificar reglas.

## Sistema visual
- Identidad original de alto contraste: cabecera forest #173F31, fondo cálido #F4F2ED, superficie #FFFFFF, tinta #202D26, líneas #D5DAD2. Tarjetas planas de radio 8–12 px, sin sombras decorativas en cascada; profundidad solo para navegación, menú o diálogo cuando corresponde.
- Foco visible #155EA5; botón principal verde #225A44, secundario blanco borde verde, destructivo rojo texto/fondo tenue. Geometría, tipografía y controles consistentes en los módulos y en diálogos externos.
- Tipografía local del sistema, texto base rem, pesos moderados, cantidades numéricas tabulares. Controles 48 px de altura mínima; ancho y altura flexibles; sin line-clamp, texto cortado ni reducción artificial al ampliar la fuente. No símbolos nuevos salvo convenciones de expansión +/−. Uso de iconos y fotos ya aprobados.
- Color por estado, no por categoría: positivo #205538/#E4F0E6; atención #714600/#FFF1D7; crítico #922E32/#FDEBEC; informativo #254E68/#E9F1F6; neutral #50594F/#EEF0EB. Se conserva el texto semántico. Un saldo por pagar corriente es atención, no vencimiento sin dato que lo sustente. Desactivado no equivale a error. La etapa física y proyectada jamás se confunden. Red de almacenamiento o falta de datos no debe verse como un éxito verificado.

## Presentación por ruta
1. **Inicio:** prioridad alimento/ración siguiente + alertas operativas existentes; accesos necesarios; módulos/finanzas y búsqueda siguen disponibles. Examinar estados vacíos. La búsqueda en modo abierto no debe desplazar las prioridades. Metadatos existentes legibles en disclosure de contexto. No se cambia contenido aprobado.
2. **Alimentación:** raciones del día y tarjeta lote/edad/aves, próxima ración, historial de raciones/estado y confirmación; controles y explicación de sustitución/apertura/admin de bultos accesibles en sus detalles, sin cambiar el producto descontado o el histórico. Dejar información de etapa, cantidad, producto físico y momento de forma clara.
3. **Inventario:** distinguir producto, existencia total y efectiva, consumo registrado/proyectado, abastecimiento y cambios de alimento; avisos de transición visibles junto a acciones; no ocultar faltantes ni repetir explicaciones en todos los módulos.
4. **Lotes:** conservar foto, identidad, fase, edad/vivos/meta, coste y demás datos. Reducir interiores anidados, mantener edición y submódulos.
5. **Finanzas:** navegación compacta; saldo, importe, obligaciones y acción actual antes de herramientas avanzadas; acciones rápidas globales al final como detalle. Revise estados de deudas, abonos, crédito, canje, terceros y saldo negativo sin inferir vencimiento.
6. **Ventas, consumo, beneficio, ambiente, sanidad, clientes, configuración:** mismo sistema de estados, campos, vacíos, alertas, tabs, acciones y detalles. Formularios con nombre completo y unidad, dinero COP/fechas en manejo vigente; se conserva validación. Opciones seleccionadas largas legibles también en la pista de texto íntegra; el control conserva su comportamiento nativo.
7. **Menú y diálogo:** accesos principales existentes, misma navegación de regreso, foco/lectura y cierre. Contexto se conserva en disclosure accesible, no ocupa encabezado completo tras cada interacción. Verificar menú con teclado y diálogo nativo dinámico, incluidos respaldo/stock/edición.

## Puerta de aceptación (QA independiente)
- Matriz de rutas (38 capturas de referencia) con 320, 360, 412 CSS px. Comparar antes/después de primer viewport y en scroll con default y secciones abiertas; registrar datos sintéticos utilizados. Verificar realmente navegación, no solo composición. El scroll vertical es legítimo si conserva información. Scroll horizontal solo en tabla cuyo contenido lo requiera.
- Verificar alimentación y primera obligación en viewport o distancia significativamente menor, como prioridad; medir posición de primer dato relevante y número de gestos para acceso antes/después. Ningún acceso crítico se pierde o necesita un paso adicional frente al flujo operativo aprobado sin justificarlo.
- Casos largo/alto: lotes/productos/clientes extensos, selector largo, cifras COP extensas, texto multilínea, cantidad en kg y g, fechas/horas, mensaje crítico, sin datos, activo/desactivado, pago parcial, aviso, edición, dialog, teclado, contraste, accesibilidad. Font scale 100%/130%/200% como prueba independiente. Comprobar que botones que envuelven mantengan objetivo táctil y no cubran otros controles.
- Verificar texto normal mínimo WCAG AA 4.5:1 (o 3:1 para grande) y foco visible; texto e iconos de estado acompañan colores; no comunicar solo con rojo/verde.
- Validar que las 38 rutas conservan vista, tareas, campos, acciones y navegación; comprobar formularios, confirmaciones, diálogo y acceso avanzado. Comparar flujos y datos/resultado con versión anterior usando copia de prueba; no exportar ni modificar datos de la finca.
- Verificar persistencia de expansión y foco/scroll ante refresco automático; prueba Android real o emulado indicada con precisión. Los resultados de este archivo son requisitos, no certificaciones de que ya se hayan superado.

## Responsabilidades
Diseño visual: visual.css. Ingeniero integra body.f48/data-page, encabezado contextual, orden semántico e identificadores de presentación; no invertir DOM mediante CSS, a fin de mantener el orden de lectura. QA reproduce pruebas y confirma cálculos, almacenamiento y operación. Auditor autoriza distribución solo al comprobar resultados. Los cambios se limitan a presentación y ergonomía aprobadas.
