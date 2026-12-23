# Dictamen técnico de implementación — 1.49.0

## Fuente y reproducibilidad
- Única base: APK publicado 1.48.0, SHA-256 `c3c5d0bf7a7aeb03af52396efebd983013476d388ff2cd33a9777ba031d17a71`.
- `python next49/patch.py Finca_San_Nicolas_Android_1_48_0.apk extracted-149`.
- `python next49/build.py Finca_San_Nicolas_Android_1_48_0.apk extracted-149 unsigned.apk`.
- Candidato sin firmar SHA-256 `9f1dd9222de20a7e3ce195ffe82018bb89b1a0c2e8a20111aa2d579cc7fb3b6e`.
- VersionName 1.49.0, versionCode 202612058. ZIP íntegro, archivos almacenados alineados. Únicamente AndroidManifest.xml (versión), assets/index.html (presentación) y assets/sw.js (caché) modificados; todos los DEX, ui146.js, permisos, identificadores, recursos originales y restantes archivos son iguales.
- Hoja visual anterior 1.48.0 reemplazada; identidad explícita por módulo, componentes de presentación específicos y estilos compartidos. No se añadió dependencia externa.

## Intervenciones
- Inicio: cabecera reducida con contexto plegable; ración actual en primer bloque; avisos críticos con botones directos y detalle completo desplegable. Directorio operativo de 10 módulos + Alimentación prioritaria; accesos y resumen financiero conservados.
- Clientes: listado y buscador prioritarios, alta desplegable y botón de acceso, historial desplegable por cliente; nombre y edición separados.
- Ventas: construcción explícita de registro e historial en vez de cortar cadenas HTML; despachos pendientes primero, historial posterior, navegación a nueva venta y beneficio cuando no hay pollos.
- Inventario: producto y unidades en una jerarquía visible, imágenes ya incluidas en el APK; transición contextual visible en existencias/abastecimiento, desplegable en otras pestañas sin eliminar el control. Compras: producto, estado, cantidad/fecha, importe y ficha.
- Finanzas: saldo total primero, obligaciones no vencidas diferenciadas de vencidas, todas las acciones y paneles disponibles.
- Lotes, guía, ambiente, consumos, beneficio, sanidad y configuración: encabezados y agrupaciones específicas, accesos/registro preservados; clima/manejo por lote primero, configuración ambiental después; existencias de pollo al inicio de beneficio; historial sanitario antes del alta.
- Etiquetas, selector nativo con valor visible completo, controles de foco/refresco y autoalimentación del motor previo se conservan. Las acciones adicionales son enlaces a rutas ya existentes; no añaden reglas ni cambian el proceso de finca.

## Evidencias locales
- Todas las secuencias JS externas e internas pasan `node --check`.
- Dos respaldos reales tratados únicamente en privado: igualdad exacta de DB serializada, lotes, raciones, inventario, cartera, deuda, caja, Nequi y previsión calculada frente a 1.48.0.
- Renderizado de 27 rutas en VM con ambos respaldos: conjunto de formularios y nombres de campos exactamente igual.
- Comparativa de acciones onclick en las mismas 27 rutas con un respaldo: ninguna acción anterior perdida. Únicos enlaces añadidos: Clientes en Inicio, Nuevo cliente desplegable, Nueva venta y Consultar beneficio en el vacío de venta.
- No se incluyeron respaldos, datos, claves o firma en los archivos de desarrollo.

## Segunda iteración visual
Se corrigieron los hallazgos del primer candidato de Inicio y escala ampliada. Contra el primer APK firmado, únicamente cambió la hoja CSS 1.49 dentro de index.html; toda marca HTML, JS, archivos y cálculos permanecen exactos.

## Puertas pendientes de publicación
Candidato sin firmar, sin publicación ni garantía de funcionamiento en dispositivo físico. La aceptación queda supeditada a firma original, auditoría independiente de navegador y emulador Android, capturas comparativas y decisión del auditor coordinador; cualquier defecto detectado debe corregirse antes de publicación.
