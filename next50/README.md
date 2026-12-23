# Finca San Nicolás — 1.50.0

Candidato de rediseño integral posterior a 1.49.0. Conserva paquete y firma original y no modifica cálculos ni registros. `acceptance.md` contiene los requisitos auditados. `design.md` y `engineering.md` son dictámenes del equipo. `qa/` contiene las pruebas focalizadas sobre vistas, operaciones, datos sintéticos e instalación.

## Reconstrucción
1. Obtener exclusivamente la 1.49.0 publicada (SHA-256 de138f9008a07be44ec0e89eefcb53f9bf8fbed5130d8bb9fde2418fa6c0b348).
2. Extraer el APK bajo `next49/release-extracted` y ejecutar `python3 next50/patch.py`, que genera `next50/index.html` de forma reproducible.
3. Ejecutar `python3 next50/build.py Finca_San_Nicolas_Android_1_49_0.apk next50/index.html next50/design.css candidato-sin-firma.apk`.
4. Firmar únicamente con la clave original conservada bajo custodia privada, verificar certificado SHA-256 054869c35dc87091d8274f364de19cdfaffd396203c0dd3cf3a82a11f745cb05. No incorporar secretos al repositorio.
5. Ejecutar QA sobre el APK exacto (workflow aislado). Publicar en `main` solo si todos los bloqueadores quedan resueltos y los resultados están documentados. `version.json` y APK se actualizan atómicamente.

Los respaldos reales permanecen privados y nunca se copian a GitHub ni se usan en los artefactos de CI. Los fixtures navegador son sintéticos.
