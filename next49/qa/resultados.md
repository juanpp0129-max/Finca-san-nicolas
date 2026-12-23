# Dictamen de publicación: Finca San Nicolás 1.49.0
23 de diciembre de 2026 — auditoría coordinada de tres especialidades.

## Ingeniería de software
Base publicada 1.48.0. Cambios limitados a presentación, organización visual, navegación de acceso a funciones existentes, versión y caché. DEX, permisos y motor de cálculo iguales. Comparación privada con dos respaldos: DB serializada y cálculos de lotes, alimentación, inventario, cartera y finanzas iguales; en 27 rutas se conservan formularios, nombres de campos y acciones anteriores.

## Diseño UI/UX
Inicio prioriza alimentación, avisos críticos y accesos. Directorio completo con colores de módulo en superficie, encabezado y botones; no solamente portada. Inventario, compras, ventas, clientes, finanzas, lotes, ambiente, consumos, beneficio, sanidad y configuración rediseñados con jerarquía contextual. Corregidos puntos detectados en la primera iteración de separación de palabras, alineación, controles y composición ampliada. Inspección de capturas normales y desplegadas, inicio completo y capturas Android. Conservación del flujo de finca y datos. Espacio vertical algo amplio entre alimentación y alertas en la variante vacía: detalle estético no bloqueante.

## Aseguramiento de calidad
Ejecución final GitHub Actions 51333513761, commit 9a8777c4e449f06563b45b3f8fb87ffc64bf8b5a: package-browser y android exitosos. 228 escenarios por versión, 284/284 comprobaciones del candidato aprobadas, 0 errores JS, 204 formularios antes y después. Detecciones de área táctil insuficiente 42→0; sin desbordes raíz, problemas de contraste detectados ni controles sin etiqueta semántica. 27 pares de vistas con expansión aplicable presentaron cambios en captura al abrir detalles. Se compararon también estados de muestra y escala ampliada. Base de comparación: ejecución 51202707260. Evidencia final: artefactos 17663491645 y 17662941229. Pruebas con datos sintéticos salvo cotejo privado de respaldos; no se distribuyeron datos reales.
Android API 35: instalación sobre 1.48.0 por adb install -r, versión/identidad y directorio de datos preservados, inicio y reinicio sin errores fatales. La compilación no depurable impide comprobar con run-as un marcador de almacenamiento privado. El celular Android 16 del propietario no se probó físicamente; no se afirma ausencia universal de errores.

## APK aprobado
Versión 1.49.0; código 202612058; com.fincasannicolas.avicola.
SHA-256 de138f9008a07be44ec0e89eefcb53f9bf8fbed5130d8bb9fde2418fa6c0b348.
Certificado original SHA-256 054869c35dc87091d8274f364de19cdfaffd396203c0dd3cf3a82a11f745cb05.
El archivo firmado probado es el mismo seleccionado para publicación. Mantener APK anterior para continuidad; actualizar version.json y binario en un solo commit. No se cambian registros reales.
