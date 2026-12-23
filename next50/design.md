# Diseño UI/UX original — 1.50 Finca San Nicolás

## Alcance
La capa CSS se añade al final de la hoja 1.49.0, sin sustituir la portada ni cambiar comportamiento JS, fórmulas, datos o funciones. El alcance se limita a los módulos interiores de `body.f49:not([data-page=inicio])`. Los controles y los estados existentes siguen activos. Ingeniería compone primer nivel, detalles y filtros con el contrato descrito abajo; la hoja por sí sola no reordena el contenido semántico.

## Decisión visual
- Fondo interior cálido neutro, superficies blancas con línea fina, acento de cada módulo reservado para acción principal, pestaña seleccionada y señales pequeñas. Sin nuevos colores saturados ni paneles anidados coloreados. Los estados conservan rojo/ámbar/verde/azul según el significado previo; deben tener texto explícito.
- Encabezado principal y navegación inferior conservados. Navegación interior de dos columnas en 320/360, más columnas adaptativas cuando hay espacio; se permite reflujo vertical con texto ampliado. Botones/filtros/acciones y sumarios nativos llevan objetivo de 48 px. No usar elipsis ni truncamiento para nombres, importes o tipos de alimento.
- Ficha/resumen primero: métricas en panel compacto y cantidades con unidad, títulos simples, detalles técnicos disponibles bajo acción. No prometer compacidad ocultando un campo ni sustituyendo los datos por decoración.
- Integrar tareas mediante contexto visible de lote, navegación y formularios ya existentes. Presentar los registros como filas con fecha/tipo/importe/estado, acción editar y detalle. Filtrado/paginación explícitos permiten recorrer el resto; no usar CSS para omitir registros.
- Datos de origen/producto/etapa deberán distinguirse por etiquetas; costo provisional/final, precio de venta, valorización y existencia física vs proyección nunca se deducen únicamente del color.

## Contrato de clases
- `.f50-overview`, `.f50-kpis`, `.f50-kpi` (etiqueta `small`, importe `b` o `strong`, aclaración opcional); `.f50-columns`.
- `.f50-stage`, `.f50-stage-head`, `.f50-stat-line` (etiqueta y valor hijos separados), `.f50-progress > span` con anchura proporcional establecida por renderer; siempre acompañar con magnitudes textuales.
- `.f50-context`, `.f50-selector`, `.f50-filter`, `.f50-page-controls`, `.f50-hide-record` solo si el filtro/paginación del usuario oculta el registro.
- `.f50-list`, `.f50-record`, `.f50-record-head`, `.f50-record-meta`, `.f50-record-actions`; `details.f50-details` con summary textual.
- `.f50-action-grid`, `.f50-chip` más `.f50-ok/.f50-warning/.f50-danger/.f50-info/.f50-neutral`.

## Gates de revisión
1. Comparar capturas con el fixture idéntico de 1.49.0, incluyendo 320/360/412, 130/200 % y estados abiertos/vacíos/críticos. Revisar todos los módulos; Inicio mantiene identidad y no pierde acciones.
2. Existencias: iniciación y engorde visibles juntos antes de controles de bultos. Diferenciar saldo físico, disponible y cobertura. Lote seleccionado conserva contexto en ficha/acciones y al volver; etapa y producto realmente utilizado distinguibles.
3. Resumen de lotes/consumos, beneficio, historial de ventas, inventario/movimientos, ambiente y finanzas legibles antes de desplegar configuraciones; registros localizables por filtros y acciones directamente disponibles. Ningún historial debe exigir recorrer decenas de pantallas para hallar un registro.
4. Contraste de señales, foco visible, botones ≥47px, etiqueta separada del importe; todos los nombres, fechas, unidades y campos obligatorios íntegros, sin overflow horizontal de página. Las tablas que lo necesitan podrán desplazarse dentro de su contenedor.
5. Costo por libra vs precio de venta; canje de alimento/compensación interna vs transferencia anticipada y canje comercial. El CSS no debe ocultar alertas reales ni simular información faltante.
6. QA ejecuta pruebas de regresión y trayectorias; el auditor revisa capturas de los 38 cuerpos de vista y no aprueba ni publica solo por esta hoja.
