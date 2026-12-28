#!/usr/bin/env python3
"""Construye el APK 1.54.0 (sin firmar) a partir de la base 1.53.0 exacta y los assets
producidos por p2_154/patch_p2_154.py.

Uso:
  python3 p2_154/patch_p2_154.py --base Finca_San_Nicolas_Android_1_53_0.apk --out /tmp/finca/p2/assets
  python3 p2_154/build_apk154.py --base Finca_San_Nicolas_Android_1_53_0.apk --assets /tmp/finca/p2/assets --out /tmp/finca/p2/unsigned.apk

Solo cambia la versión de la app (AndroidManifest.xml, etiqueta visible de
Configuración y nombre de caché de sw.js), el icono de la app y sustituye/añade
los assets P2 (index.html, ui152.js, ui153.js, ui154.js, sw.js, manifiesto, iconos).
No firma ni publica; la firma se hace fuera con la llave original
(certificado SHA-256 054869c3…cb05).
"""
import argparse, hashlib, struct, zipfile
from pathlib import Path

BASE_APK_SHA = 'fa7a3f1bd01c54b64c3d69e728d3acda9afba26f9f780e1772c4b3398f727acf'
PATCHED_SHA = {
    'index.html': '8c6148c1e9df3d2c839936c31618720b4b62ccdcabdf67fb1641a9b9fad4ab9c',
    'ui152.js': 'beabfdf7fa1e1095446c41387ad39c6b2f3395cef4b2f2adc0efcbc82dd461d2',
    'ui153.js': '8eb7367851fd7fc23c55e138b21ee87f349a3f722ffd56b06a7038aa8095a2c5',
    'ui154.js': '0ad05d3fc17daa9d567db9544e50582991d9b1f302b5cc2e1b28a37b9cf4b8aa',
    'sw.js': '4a700bfb4f2fd25e6f312c4adfa07cd78f00273372fe87cd773e1e626fd07b23',
    'manifest.webmanifest': 'ef18e9269c68ccab1b78a64c46aa6cf221e71ede9b9cbb9091b059c438d9f5bf',
    'icon.svg': '4375b02badea37b8d66db9fad6aec9341b73da2e5cd1f416b6a3f1f3f94d2c16',
    'icon-192.png': '934693feff2c55aef71e62cf35ec9747ee4c6aad7436fb940c83a88a2a0ce847',
    'icon-512.png': '7d5a88150f47207182cd75e536c5b19663ac033d15c6b66271d4d1a567049b3b',
}
NEW_ONLY = ['ui154.js', 'icon-192.png', 'icon-512.png']
OLD_VERSION = '1.53.0'
NEW_VERSION = '1.54.0'
OLD_CODE = 202612062
NEW_CODE = 202612063
OLD_CACHE = 'avicola-san-nicolas-v1-53-0-ext45-p2'
NEW_CACHE = 'avicola-san-nicolas-v1-54-0-ext45'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--assets', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    base, assets, out = Path(args.base), Path(args.assets), Path(args.out)
    assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.53.0 exacta'
    for name, sha in PATCHED_SHA.items():
        actual = hashlib.sha256((assets / name).read_bytes()).hexdigest()
        assert actual == sha, (name, 'asset parcheado no coincide con el esperado')

    page = (assets / 'index.html').read_text(encoding='utf-8')
    assert page.count('Android ' + OLD_VERSION) == 1
    page = page.replace('Android ' + OLD_VERSION, 'Android ' + NEW_VERSION, 1)
    sw = (assets / 'sw.js').read_text(encoding='utf-8')
    assert sw.count(OLD_CACHE) == 1
    sw = sw.replace(OLD_CACHE, NEW_CACHE, 1)
    iconpng = (assets / 'icon-192.png').read_bytes()

    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(base) as src, zipfile.ZipFile(out, 'w') as z:
        for orig in src.infolist():
            if orig.filename.startswith('META-INF/'):
                continue
            data = src.read(orig.filename)
            if orig.filename == 'AndroidManifest.xml':
                a, b = OLD_VERSION.encode('utf-16le'), NEW_VERSION.encode('utf-16le')
                c, d = struct.pack('<I', OLD_CODE), struct.pack('<I', NEW_CODE)
                assert data.count(a) == 1 and data.count(c) == 1
                data = data.replace(a, b, 1).replace(c, d, 1)
            elif orig.filename == 'res/drawable/finca_icon.png':
                data = iconpng
            elif orig.filename.startswith('assets/'):
                rel = orig.filename[len('assets/'):]
                if rel == 'index.html':
                    data = page.encode('utf-8')
                elif rel == 'sw.js':
                    data = sw.encode('utf-8')
                elif rel in PATCHED_SHA:
                    data = (assets / rel).read_bytes()
            i = zipfile.ZipInfo(orig.filename, orig.date_time)
            i.compress_type = orig.compress_type
            i.external_attr = orig.external_attr
            if i.compress_type == zipfile.ZIP_STORED:
                pad = (-(z.fp.tell() + 30 + len(i.filename.encode()) + 4)) % 4
                i.extra = struct.pack('<HH', 0xd935, pad) + b'\0' * pad
            z.writestr(i, data, compresslevel=9)
        names = [i.filename for i in src.infolist()]
        for rel in NEW_ONLY:
            zname = 'assets/' + rel
            if zname not in names:
                i = zipfile.ZipInfo(zname, (2026, 12, 28, 0, 0, 0))
                i.compress_type = zipfile.ZIP_DEFLATED
                i.external_attr = 0o644 << 16
                z.writestr(i, (assets / rel).read_bytes(), compresslevel=9)

    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for i in z.infolist():
            if i.compress_type == 0:
                assert (i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)) % 4 == 0
    print('OK APK sin firmar en', out, 'sha256', hashlib.sha256(out.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
