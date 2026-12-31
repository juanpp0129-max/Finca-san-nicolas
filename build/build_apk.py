#!/usr/bin/env python3
"""Construye los assets y el APK de Finca San Nicolás desde `src/`.

Reproducible: mismos archivos de `src/` + mismo APK base + misma versión
producen exactamente los mismos bytes (zip con fecha fija, orden fijo,
compresión fija y sin firmas variables; la firma v2 de apksig también es
determinista con la misma llave).

Uso:
  python3 build/build_apk.py --version 1.54.0
  python3 build/build_apk.py --version 1.55.0 --version-code 202612064 --sign
  python3 build/build_apk.py --version 1.54.0 --out /tmp/rebuild.apk \
      --assets-dir /tmp/rebuild-assets --verify-apk Finca_San_Nicolas_Android_1_54_0.apk

El APK base fijo (`build/base/Finca_San_Nicolas_base.apk`) solo trae la parte
nativa (AndroidManifest.xml, resources.arsc, classes*.dex); todos los assets
salen de `src/` y el icono de la app sale de `src/icon-192.png`.
Desde 1.56.0 la base lleva un parche de 2 bytes en `classes.dex`
(`build/parche_exportar_156.py`) para que `FincaAndroid.exportFile` acepte
cualquier extensión y pueda guardar el PDF y el CSV; sin permisos nuevos ni
métodos nuevos. Desde 1.60.0 `classes2.dex` (DriveSync) acepta cualquier
archivo cuyo nombre empiece por `Finca_San_Nicolas_datos` (startsWith en vez de
equals), para tolerar « (1)» y sufijos que añade Drive; sin permisos nuevos
(`build/parche_nombre_drive_160.py`).

Firma (opcional, --sign): lee la llave de las variables de entorno, nunca de
argumentos ni del repositorio:
  FINCA_KEYSTORE     ruta al .jks
  FINCA_KEY_ALIAS    alias (por defecto finca-san-nicolas)
  FINCA_STORE_PASS   contraseña del almacén
  FINCA_KEY_PASS     contraseña de la clave
Verifica el certificado esperado (SHA-256 054869c3…cb05) antes de dar el APK
por bueno.
"""
import argparse
import hashlib
import json
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE))
from axml import patch_manifest  # noqa: E402

BASE_APK = HERE / 'base' / 'Finca_San_Nicolas_base.apk'
BASE_SHA256 = 'df82318962813f39963bdc2228770faa711e86ab38e238cf46a6c17d29746382'
APKSIG_JAR = HERE / 'tools' / 'apksig.jar'
FIRMAR_JAVA = HERE / 'tools' / 'FirmarApk.java'
VERIFICAR_JAVA = HERE / 'tools' / 'VerificarApk.java'
CERT_SHA256 = '054869c35dc87091d8274f364de19cdfaffd396203c0dd3cf3a82a11f745cb05'
FIXED_DATE = (2026, 1, 1, 0, 0, 0)
SRC = ROOT / 'src'


def sha256_file(p: Path) -> str:
    return hashlib.sha256(p.read_bytes()).hexdigest()


def version_code_default(version: str):
    vj = ROOT / 'version.json'
    if vj.exists():
        try:
            data = json.loads(vj.read_text(encoding='utf-8'))
            if data.get('versionName') == version and isinstance(data.get('versionCode'), int):
                return data['versionCode']
        except Exception:
            pass
    return None


def leer_modulos(version: str) -> str:
    orden = json.loads((SRC / 'js' / 'orden.json').read_text(encoding='utf-8'))['principal']
    partes = []
    for rel in orden:
        p = SRC / 'js' / rel
        if not p.is_file():
            raise SystemExit('Falta el módulo JS: ' + str(p))
        partes.append(p.read_text(encoding='utf-8').replace('{{VERSION}}', version))
    return '\n'.join(partes)


def render_index(version: str) -> bytes:
    tpl = (SRC / 'index.html').read_text(encoding='utf-8')
    css = (SRC / 'css' / 'estilos.css').read_text(encoding='utf-8')
    diag = (SRC / 'js' / 'diagnostico.js').read_text(encoding='utf-8')
    ui137 = (SRC / 'js' / 'ui137.js').read_text(encoding='utf-8')
    principal = leer_modulos(version)
    out = (tpl.replace('{{CSS}}', css)
              .replace('{{JS:diagnostico}}', diag)
              .replace('{{JS:principal}}', principal)
              .replace('{{JS:ui137}}', ui137))
    if '{{' in out:
        raise SystemExit('Quedaron marcadores sin resolver en index.html')
    return out.encode('utf-8')


def render_sw(version: str) -> bytes:
    sw = (SRC / 'sw.js').read_text(encoding='utf-8')
    sw = sw.replace('{{CACHE_VERSION}}', version.replace('.', '-'))
    if '{{' in sw:
        raise SystemExit('Quedaron marcadores sin resolver en sw.js')
    return sw.encode('utf-8')


def render_ui154(version: str) -> bytes:
    txt = (SRC / 'js' / 'capas' / 'ui154.js').read_text(encoding='utf-8')
    txt = txt.replace('{{VERSION}}', version)
    if '{{' in txt:
        raise SystemExit('Quedaron marcadores sin resolver en ui154.js')
    return txt.encode('utf-8')


def ensamblar_assets(version: str, destino: Path) -> dict:
    """Escribe el árbol de assets en `destino` (carpeta `assets/` del APK)."""
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        raise SystemExit('La versión debe ser X.Y.Z (p. ej. 1.55.0): ' + version)
    destino.mkdir(parents=True, exist_ok=True)
    archivos = {}
    archivos['index.html'] = render_index(version)
    archivos['sw.js'] = render_sw(version)
    archivos['manifest.webmanifest'] = (SRC / 'manifest.webmanifest').read_bytes()
    for n in ('icon.svg', 'icon-192.png', 'icon-512.png', 'LEEME.txt', 'QR-LICENSE.txt', 'jsQR-LICENSE.txt', 'Manrope.woff2'):
        archivos[n] = (SRC / n).read_bytes()
    for n in ('qr.js', 'abastecimiento.js', 'jsQR.js'):
        archivos[n] = (SRC / 'js' / 'lib' / n).read_bytes()
    for n in ('ui146.js', 'ui152.js', 'ui153.js', 'ui156.js', 'ui161.js'):
        archivos[n] = (SRC / 'js' / 'capas' / n).read_bytes()
    archivos['ui154.js'] = render_ui154(version)
    for p in sorted((SRC / 'assets').glob('*')):
        if p.is_file():
            archivos['assets/' + p.name] = p.read_bytes()
    for rel, data in sorted(archivos.items()):
        dest = destino / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(data)
    return archivos


def escribir_entrada(z: zipfile.ZipFile, name: str, data: bytes, compress: int):
    zi = zipfile.ZipInfo(name, FIXED_DATE)
    zi.compress_type = compress
    zi.external_attr = 0o644 << 16
    if compress == zipfile.ZIP_STORED:
        off = z.fp.tell()
        pad = (-(off + 30 + len(name.encode('utf-8')) + 4)) % 4
        zi.extra = struct.pack('<HH', 0xd935, pad) + b'\0' * pad
    z.writestr(zi, data, compresslevel=9 if compress == zipfile.ZIP_DEFLATED else None)


def construir_apk(version: str, version_code: int, assets: dict, out: Path):
    if not BASE_APK.is_file():
        raise SystemExit('Falta el APK base: ' + str(BASE_APK))
    if sha256_file(BASE_APK) != BASE_SHA256:
        raise SystemExit('El APK base cambió (sha256 distinto al fijado en build_apk.py)')
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(BASE_APK) as base:
        entradas = [(i.filename, base.read(i.filename), i.compress_type) for i in base.infolist()
                    if not i.filename.startswith('META-INF/')]
    with zipfile.ZipFile(out, 'w') as z:
        for name, data, ct in entradas:
            if name == 'AndroidManifest.xml':
                data = patch_manifest(data, version, version_code)
            escribir_entrada(z, name, data, ct)
        escribir_entrada(z, 'res/drawable/finca_icon.png', assets['icon-192.png'], zipfile.ZIP_STORED)
        for name in sorted(assets):
            escribir_entrada(z, 'assets/' + name, assets[name], zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for i in z.infolist():
            if i.compress_type == zipfile.ZIP_STORED:
                assert (i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)) % 4 == 0, i.filename


def firmar(apk_unsigned: Path, apk_firmado: Path):
    ks = os.environ.get('FINCA_KEYSTORE', '')
    alias = os.environ.get('FINCA_KEY_ALIAS', 'finca-san-nicolas')
    if not ks or not Path(ks).is_file():
        raise SystemExit('Para --sign falta FINCA_KEYSTORE con la ruta al .jks')
    for var in ('FINCA_STORE_PASS', 'FINCA_KEY_PASS'):
        if not os.environ.get(var):
            raise SystemExit('Para --sign falta la variable de entorno ' + var)
    if not APKSIG_JAR.is_file():
        raise SystemExit('Falta ' + str(APKSIG_JAR))
    subprocess.run(['java', '-cp', str(APKSIG_JAR), str(FIRMAR_JAVA),
                    str(apk_unsigned), str(apk_firmado), ks, alias], check=True)
    r = subprocess.run(['java', '-cp', str(APKSIG_JAR), str(VERIFICAR_JAVA), str(apk_firmado)],
                       check=True, capture_output=True, text=True)
    salida = r.stdout
    certs = re.findall(r'^cert=([0-9a-f]{64})$', salida, re.M)
    if 'verified=true' not in salida or 'v2=true' not in salida or certs != [CERT_SHA256]:
        raise SystemExit('La firma no verificó con el certificado esperado:\n' + salida)
    print('Firma v2 verificada, certificado', CERT_SHA256)


def verificar_contra_apk(version: str, version_code: int, assets: dict, built: Path, ref: Path):
    with zipfile.ZipFile(built) as zb, zipfile.ZipFile(ref) as zr:
        nb = {n: zb.read(n) for n in zb.namelist() if not n.startswith('META-INF/') and not n.endswith('/')}
        nr = {n: zr.read(n) for n in zr.namelist() if not n.startswith('META-INF/') and not n.endswith('/')}
        faltan = sorted(set(nr) - set(nb))
        sobran = sorted(set(nb) - set(nr))
        difs = [n for n in sorted(set(nb) & set(nr)) if nb[n] != nr[n]]
        if faltan or sobran or difs:
            print('DIFERENCIAS contra', ref)
            if faltan:
                print('  faltan en el rebuild:', faltan)
            if sobran:
                print('  sobran en el rebuild:', sobran)
            for n in difs:
                print('  distinto:', n, hashlib.sha256(nb[n]).hexdigest()[:12], hashlib.sha256(nr[n]).hexdigest()[:12])
            raise SystemExit('El rebuild no reproduce el APK de referencia')
        print('Equivalencia OK: %d/%d entradas idénticas byte a byte con %s' % (len(nr), len(nr), ref.name))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--version', required=True)
    ap.add_argument('--version-code', type=int, default=None)
    ap.add_argument('--out', default='')
    ap.add_argument('--assets-dir', default='')
    ap.add_argument('--sign', action='store_true')
    ap.add_argument('--verify-apk', default='')
    ap.add_argument('--base', default=str(BASE_APK))
    args = ap.parse_args()

    version = args.version
    code = args.version_code if args.version_code is not None else version_code_default(version)
    if code is None:
        raise SystemExit('Para una versión nueva hay que pasar --version-code (la actual está en version.json)')
    if args.base != str(BASE_APK):
        raise SystemExit('El APK base es fijo (build/base/Finca_San_Nicolas_base.apk)')
    out = Path(args.out) if args.out else ROOT / 'dist' / ('Finca_San_Nicolas_Android_%s.apk' % version.replace('.', '_'))
    assets_dir = Path(args.assets_dir) if args.assets_dir else None

    tmp_assets = None if assets_dir else Path(tempfile.mkdtemp(prefix='finca-assets-'))
    try:
        assets = ensamblar_assets(version, assets_dir or tmp_assets)
        tmp = Path(tempfile.mkdtemp(prefix='finca-build-'))
        try:
            if args.sign:
                unsigned = tmp / 'unsigned.apk'
                construir_apk(version, code, assets, unsigned)
                firmar(unsigned, out)
            else:
                construir_apk(version, code, assets, out)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
    finally:
        if tmp_assets:
            shutil.rmtree(tmp_assets, ignore_errors=True)

    print('Versión:', version, 'código:', code)
    print('APK:', out, 'sha256:', sha256_file(out), 'bytes:', out.stat().st_size)
    if assets_dir:
        print('Assets:', assets_dir, '(%d archivos)' % len(assets))
    if args.verify_apk:
        verificar_contra_apk(version, code, assets, out, Path(args.verify_apk))


if __name__ == '__main__':
    main()
