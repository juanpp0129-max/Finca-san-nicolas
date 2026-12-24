# Dictamen UI/UX Senior · DataViz · Diseño gráfico — Finca San Nicolás 1.52

## Base del trabajo
1.51.0 exacta, capturas sintéticas existentes de sus 38 vistas. Se revisaron, en particular, las capturas 360 px de Lotes, Inventario / Existencias y Finanzas / Caja. Se reutilizó la auditoría comparativa validada; no se repitieron pruebas de instalación ni se modificaron datos reales. El navegador local es un wrapper sin binario Chromium subyacente, por lo que **las decisiones implementadas aquí son diseño y CSS estático, no prueba de render final ni certificación de usabilidad**. La comprobación de render y recorrido corresponde a QA del binario candidato.

## Propuesta integrada
- Identidad original: fondo blanco mineral/verde neutro, texto de alto contraste, un acento forestal coherente para acción, claro/vacío, negro verdoso para cifra, y estados semánticos de alerta conservados independientemente del color del módulo. No se copiaron interfaces de otros productos.
- Barra interior ligera, sin caja ni marco decorativo, título y contexto legibles, botones de 48 px. Navegación de sección segmentada cuando son pocas; los selectores siguen exponiendo el conjunto de rutas. Se mantienen portada y barra inferior de rutas aprobadas; solo se integra el nuevo acceso rápido.
- Jerarquía por tarea: un resumen operativo destacado, una acción primaria, datos esenciales antes de detalles. Se elimina la apariencia de tarjeta dentro de tarjeta, sin eliminar su contenido. Los detalles plegados son controles originales accesibles; no hay ocultamiento CSS general.
- Lote: ficha única con métricas vivas/edad/meta, ración programada destacada, barra real por etapa, suministrado y pendiente, faltante por producto, y accesos contextualizados. Los costos y otras operaciones se consultan mediante los detalles existentes o sus rutas.
- Inventario: existencias físicas en primer plano por producto. Si disponibilidad difiere, se muestra aparte; no se suman iniciación y engorde ni se presenta asignación como reserva física. Operaciones según producto y enlace a abastecimiento/canjes.
- Consumos y ventas: nuevo resumen visual de la operación, acción y formulario más próximos, detalle de registro bajo demanda. Registros sin cajas anidadas, búsqueda accesible y filtros opcionales existentes. Total o cantidad con jerarquía por encima de metadatos.
- Finanzas: caja total como bloque de resultado, desglose debajo; movimientos en filas con fecha, medios y acciones. No se cambian los importes ni los colores de obligación/alerta.
- Fecha exacta: su marcador ya no puede envolver la última A. La caja de fecha toma ancho completo en filtros y formularios, el contenido se mantiene nowrap sin truncar; se reduce el padding y solo a anchuras de contenido extremas se ajusta la tipografía, donde al mismo tiempo hay zoom efectivo o contenedor muy estrecho. Se conserva input fecha nativo y asociación accesible.
- Adaptabilidad: el contenedor real determina reflujo, con 320/360/412 px y CSS zoom previsto en las pruebas. Controles nuevos de 48 px, botones de múltiples líneas cuando necesario, números y etiquetas con reflujo, foco, movimiento reducido, el resumen de venta acompaña el desplazamiento únicamente en un viewport suficientemente ancho y alto, con margen de desplazamiento para los campos; a zoom o altura reducida vuelve al flujo normal, sin clipping. Mantener navegación y estados vacíos.

## Puerta visual
Antes de publicar, el auditor debe ver las capturas nuevas junto a las de 1.51.0 y comprobar:
1. Diferencia visible de composición, no solo color: resúmenes de Lotes, Consumos, Existencias, Ventas y Finanzas, con datos, tarea y contexto claramente distinguibles. Portada ya aprobada sigue reconocible.
2. Cantidad/valor esenciales y CTA primaria en primer viewport de 360×850 en recorridos diarios. No se exige cero desplazamiento en históricos o pantallas con múltiples lotes.
3. La fecha se mantiene completa en una sola línea en filtros, formularios y controles abiertos, incluidos los estados de ampliación de letra. Revisar números, unidades, nombres y avisos largos sin recortes.
4. No se oculta ningún dato ni formulario preexistente, incluida la información de detalle; confirmar edición/retorno y preservación de rutas.
5. Pruebas de geometría/funcionales sirven como regresión, no sustituyen una prueba de uso real por trabajador. Revisión visual y criterios comparativos de la versión exacta obligatorios.

**Archivos de este perfil:** next52/design.css y este dictamen. Se diseñó sobre base exacta 1.51.0 en coordinación con Ingeniería para las clases f52-lot-summary, f52-ration, f52-stage-grid, f52-product-row, f52-action-strip, f52-home-quick, f52-feed-header, f52-sale-preview, f52-filter-options, f52-history-title y f52-record-value. No se han cambiado funciones, datos, motor, APK ni publicación por este perfil.
