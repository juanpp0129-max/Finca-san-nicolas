# Finca San Nicolás — Auditoría de la actualización 1.48.0

## Identidad de la entrega
- Base publicada: 1.47.0, código 202612056, SHA-256 368c8e36f7ebded65d02e2ebd6c97731615b852afed11599a40abeb0fd582933.
- Candidato: 1.48.0, código 202612057, SHA-256 c3c5d0bf7a7aeb03af52396efebd983013476d388ff2cd33a9777ba031d17a71.
- Firma de actualización: mismo certificado que 1.47.0. DEX intactos; únicamente manifiesto de versión y tres recursos web modificados.
- Diseño, integración y QA se prepararon por especialistas separados; auditor cotejó el paquete exacto y las imágenes comparativas.

## Diseño y experiencia
- Identidad visual de alto contraste consistente en 38 vistas y pestañas: cabecera, navegación, formularios, estados, avisos, tarjetas, pestañas y selectores.
- Alimentación: próxima ración priorizada (posición en prueba de 360 px: 2333 → 236 CSS px); un control de sustitución por lote y controles de apertura preservados.
- Inventario y finanzas muestran pestañas y datos antes de herramientas secundarias. Deuda sin vencimiento no se marca como crítica; los cálculos no se cambian.
- Fechas de compra DD/MM/AAAA; selector de opción extensa conserva valor y presenta texto íntegro. El refresco conserva foco, expansión y lectura.
- Auditor inspeccionó las 38 capturas normales y las 38 con detalles expandidos al ancho de 360 px, y montajes antes/después de cinco flujos prioritarios.

## Aseguramiento de calidad
Ejecución GitHub Actions 51197345810, commit b290eaeab6a9203c9d5ef33c7217b83dabc2f297.
- 228 combinaciones por versión (38 × 3 anchos: 320/360/412 × 2 estados).
- 169/169 comprobaciones de navegación, estados, selector, modal, persistencia sintética, fuente ampliada simulada y vacíos; cero errores JS; 0 desbordamientos raíz y 0 recortes detectados.
- 192 formularios contabilizados en ambas versiones, firmas de acciones/campos coincidentes.
- Los casos detectados por el comprobador de etiquetas semánticas: 612 → 0. Controles de dimensiones inferiores al umbral de la prueba: 1188 → 42 (botones Editar de 43–47 px de ancho, 123–144 px de alto); son oportunidades residuales de ajuste, no bloqueadores de funcionalidad.
- Dos copias del usuario comparadas localmente y en privado mediante ejecución de los cálculos: datos serializados idénticos y resultados coincidentes de lotes, inventario, efectivo, Nequi, cartera, deudas, abastecimiento y raciones. No se publican datos de la finca.
- Pruebas automáticas no equivalen a garantía universal o comprobación en el teléfono físico del usuario.

## Android y publicación
- Prueba final Android API 35 (ejecución 51198055933, commit 5d0cd2e5f370ceaacbfc8f43371b442d9f79b0ed): APK por SHA-256 comprobado, instalación 1.47.0 y actualización -r a 1.48.0 exitosas; firstInstallTime, dataDir, appId conservados. Inicio real y proceso activo; no excepciones fatales; capturas del arranque y fuente 130% revisadas visualmente por el auditor. Marcador privado no ejecutable porque run-as no está habilitado; no se extrajeron datos de producción.
- El primer intento Android se detuvo por el nombre del campo de identificación en dumpsys (appId, no userId); se corrigió el comprobador sin tocar los bytes del APK ni repetir la matriz visual.
- La comprobación de instalación no representa una prueba en el celular físico del usuario; la actualización se distribuye por su canal existente.
