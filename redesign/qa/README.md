# Control independiente de calidad · 1.48.0

No se incluyen copias reales, credenciales ni datos de explotación. La semilla es sintética: identificadores A/B e I/E, nombres explícitamente ficticios; hora congelada para comparar los dos binarios y evitar variaciones horarias.

- CI compara los dos APK exactos y verifica su integridad, certificado de firma, identidad del paquete, versiones, DEX byte a byte y assets reconstruibles.
- Playwright carga los assets extraídos de ambos APK, sin Internet. 38 destinos incluidas pestañas × 3 anchos × 2 estados = 228 vistas métricas por APK. Se guardan capturas visuales de 360 px, puntos clave 320/412 px, contexto vacío y ampliación CSS.
- Se comprueban desplazamiento y recorte, dimensiones de objetivos táctiles, formularios y campos, acciones anteriores, navegación mediante controles reales, selección con texto largo completo, formatos de fecha, priorización de ración, obligaciones, diálogo de stock, refresco GUI y persistencia sintética.
- Android API 35 instala la versión base y después la candidata mediante adb install -r, sin desinstalar: comprueba versión, identidad/sandbox, arranque, PID, capturas y font_scale 130%. Solo comprueba marcador privado si run-as ya está habilitado.
- Una detección geométrica automática puede confundir recortes intencionados con errores; las detecciones se conservan como hallazgos y se inspeccionan. Las tablas scroll horizontales intencionales se excluyen. Zoom 200 % es diagnóstico, no test de fuente WebView física.
- Comparador no concede aprobado por el simple hecho de que ambas versiones compartan el mismo defecto. La inspección visual posterior a CI es obligatoria. No equivale a probar todo teléfono o cada combinación de datos del usuario.

Los resultados se adjuntan a la ejecución CI. Solo se publica con autorización del auditor responsable.
