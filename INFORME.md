# P3 — código fuente en `src/`, build reproducible, CI y APKs a Releases

**Base:** `main` en `8cee756` (1.54.0 publicada, `versionCode 202612063`).
**Rama:** `codex/p3-src-154`.
**Sin cambios de comportamiento visible:** no se tocó el manejo, la versión publicada (`1.54.0`), `version.json` ni el APK de la raíz. El rebuilt de verificación no se publica.

## 1. Qué quedó en `src/`

El código que vivía solo dentro del APK 1.54.0 quedó extraído y editable en piezas:

- `src/index.html`: plantilla del HTML (cascaron, CSP, cabecera, navegación) con marcadores para el CSS, el diagnóstico, el script principal y la capa `ui137`.
- `src/css/estilos.css`: la hoja única de estilos (200 KB, tokens en `:root`).
- `src/js/motor/`: estado local y carga de `localStorage` (`estado.js`), tabla `ROSS_MIXTA_2022` y existencias/base (`base.js`), ambiente y cortinas (`ambiente.js`), aves (`aves.js`), alimentación y proyecciones (`alimentacion.js`), existencias y bultos (`existencias.js`), esquema local 154 (`esquema.js`), validación transaccional (`validacion.js`), validación de movimientos/extensiones.
- `src/js/vistas/`: una vista por módulo (Inicio, Lotes, Ambiente, Alimentación, Inventario, Beneficio/Ventas, Finanzas, Tratamientos, Respaldo/Configuración, Corrales, Perfil, Traslados…).
- `src/js/nucleo/`: registro de vistas, `render`, acciones de formularios, edición, navegación, copias JSON, paneles y arranque.
- `src/js/componentes/`: iconos, avisos, componentes visuales y auto-render.
- `src/js/capas/`: `ui146.js`, `ui152.js`, `ui153.js`, `ui154.js` (capas incrementales, se cargan después del script principal igual que antes).
- `src/js/lib/`: `qr.js` y `abastecimiento.js` (motor puro FIFO).
- `src/js/orden.json`: orden exacto de los módulos del script principal; el build los concatena en ese orden y reproduce el HTML publicado byte a byte.
- `src/assets/`: fotos; `src/icon.svg`, `icon-192.png`, `icon-512.png`, `manifest.webmanifest`, `sw.js`, `LEEME.txt`, `QR-LICENSE.txt`.

El script principal pasa de un bloque único de 440.813 bytes a 38 módulos (motor, vistas, núcleo, componentes) que el build vuelve a unir para conservar el mismo comportamiento; la versión entrante se sella en los textos y en la caché del service worker (`{{VERSION}}` / `{{CACHE_VERSION}}`).

## 2. Cómo se construye

```bash
python3 build/build_apk.py --version 1.55.0 --version-code 202612064
python3 build/build_apk.py --version 1.55.0 --version-code 202612064 --sign \
  --out dist/Finca_San_Nicolas_Android_1_55_0.apk --assets-dir /tmp/build-assets
```

- `build/build_apk.py` arma los assets desde `src/` sobre el APK base fijo `build/base/Finca_San_Nicolas_base.apk` (34 KB, solo la parte nativa de 1.54.0: manifiesto binario, `resources.arsc`, `classes.dex`, `classes2.dex`; sha256 `da2c37ba…bb29`), parchea `versionName`/`versionCode` en el manifiesto binario (`build/axml.py`) y escribe el zip con fecha fija (`2026-01-01 00:00:00`), orden fijo, compresión fija y alineación de entradas sin comprimir.
- La firma v2 es opcional (`--sign`): usa `build/tools/apksig.jar` (incluido en el repo) y lee la llave y contraseñas de variables de entorno (`FINCA_KEYSTORE`, `FINCA_KEY_ALIAS`, `FINCA_STORE_PASS`, `FINCA_KEY_PASS`); nunca de argumentos ni del repositorio. Verifica el certificado esperado `054869c3…cb05`.
- `--verify-apk RUTA` compara byte a byte todas las entradas con un APK de referencia.

**Reproducibilidad comprobada:** dos builds de 1.54.0 dieron el mismo sha256 (`4d3b41e7…bcf`, APK sin firmar de 352.444 bytes); dos builds firmados con la llave original dieron el mismo sha256 (`e9327c00…6e6b`, 357.888 bytes), firma v2 verificada con el certificado `054869c3…cb05`.

**Equivalencia con lo publicado:** el rebuild de 1.54.0 desde `src/` tiene **23/23 entradas idénticas byte a byte** al `Finca_San_Nicolas_Android_1_54_0.apk` publicado (18 assets + manifiesto, icono, `resources.arsc`, `classes.dex`, `classes2.dex`). No hizo falta justificar ninguna diferencia.

**Pruebas sobre el rebuild (Chromium/Playwright, datos sintéticos):**

| Suite | Resultado |
|---|---|
| `qa/test_humo.py` | **11/11** |
| `qa/test_extension45.py` | **65/65** |
| `qa/test_p1_153.py` | **33/33** |
| `qa/test_p2_154.py` (incluye manifiesto y APK) | **65/65** |

## 3. CI

`.github/workflows/ci.yml` corre en **push y PR** (sin SHA, run-id ni versión fija; lee `versionName`, `versionCode` y el nombre del APK de `version.json`):

1. Construye desde `src/` dos veces y compara sha256 y assets (`cmp` / `diff -r`).
2. En push a `main` verifica equivalencia byte a byte con el APK publicado en la raíz.
3. Ejecuta el test de humo y las suites de extensión 45, P1 y P2 sobre los assets del build (P2 además sobre el APK).

Las suites que vivían solo en ramas (`test_extension45.py`, `test_p1_153.py`, `test_p2_154.py`) quedaron en `qa/` de `main`, adaptadas para construir desde `src/` (o tomar `--assets`/`--apk`) y sin depender de APKs viejos ni de scripts de parche. Se retiró `humo.yml` porque `ci.yml` incluye el test de humo.

## 4. APKs viejos a Releases

- Se crearon **43 Releases** con tag por versión (`v1.16` … `v1.54.0`), cada una con su APK adjunto y apuntando al commit que publicó esa versión; el APK histórico conserva su SHA-256 en las notas de la release.
- En la raíz de `main` quedó **solo** `Finca_San_Nicolas_Android_1_54_0.apk`; `version.json` (`apkUrl` a `raw.githubusercontent.com/.../main/Finca_San_Nicolas_Android_1_54_0.apk`, `sha256` y `versionCode`) no cambió, así que el actualizador de la app sigue funcionando igual.
- Se eliminaron del árbol de `main` los 42 APK anteriores (el historial de git los conserva).

## 5. Qué queda pendiente

- **14 `confirm` nativos** que deciden dentro de validadores/ediciones síncronas (siguen igual que en P2).
- **Llave fuera de Drive con segundo custodio** y contraseñas en un gestor: es paso de Juan; la `.jks` sigue solo en la carpeta privada de Drive. Las copias temporales usadas para verificar la firma se borraron.
- **Contar la extensión desde el día 46**: decisión aparte, sin tocar.
- **Prueba real en el teléfono** por versión (el sandbox no tiene WebView Android).
- Otros puntos de la auditoría fuera de P3: `recover148` (corrección antigua de la finca aún en el código), Drive con dos teléfonos, lector de QR y exportar PDF.
