#!/usr/bin/env python3
"""Construye el APK 1.53.0 (sin firmar) a partir de la base 1.52.0 exacta y los assets
producidos por p1_153/patch_p1_153.py.

Uso:
  python3 p1_153/patch_p1_153.py --base Finca_San_Nicolas_Android_1_52_0.apk --out /tmp/finca/p1/assets
  python3 p1_153/build_apk153.py --base Finca_San_Nicolas_Android_1_52_0.apk --assets /tmp/finca/p1/assets --out /tmp/finca/p1/unsigned.apk

Solo cambia la versión de la app (AndroidManifest.xml, etiqueta visible de
Configuración y nombre de caché de sw.js) y sustituye/añade los assets P1
(index.html, ui152.js, ui153.js y sw.js). No firma ni publica; la firma se hace
fuera con la llave original (certificado SHA-256 054869c3…cb05).
"""
import argparse, hashlib, struct, zipfile
from pathlib import Path

BASE_APK_SHA = '4d77c1627c5984f838dc967852299dfde57c34991b617c56647db6feffaa426e'
PATCHED_SHA = {
    'index.html': '3f52e5fd70943b459618aefab363a37b062b3cf6b7ac96fe2b149e172086cdfb',
    'ui152.js': 'beabfdf7fa1e1095446c41387ad39c6b2f3395cef4b2f2adc0efcbc82dd461d2',
    'ui153.js': '8eb7367851fd7fc23c55e138b21ee87f349a3f722ffd56b06a7038aa8095a2c5',
    'sw.js': '4f6db9c056cb00941238413b1071c4f18c6031f871692f7d80c0bf5b048e4ac4',
}
OLD_VERSION = '1.52.0'
NEW_VERSION = '1.53.0'
OLD_CODE = 202612061
NEW_CODE = 202612062
OLD_CACHE = 'avicola-san-nicolas-v1-52-0-ext45-p1'
NEW_CACHE = 'avicola-san-nicolas-v1-53-0-ext45'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--assets', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    base, assets, out = Path(args.base), Path(args.assets), Path(args.out)
    assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.52.0 exacta'
    for name, sha in PATCHED_SHA.items():
        actual = hashlib.sha256((assets / name).read_bytes()).hexdigest()
        assert actual == sha, (name, 'asset parcheado no coincide con el esperado')

    page = (assets / 'index.html').read_text(encoding='utf-8')
    assert page.count('Android ' + OLD_VERSION) == 1
    page = page.replace('Android ' + OLD_VERSION, 'Android ' + NEW_VERSION, 1)
    sw = (assets / 'sw.js').read_text(encoding='utf-8')
    assert sw.count(OLD_CACHE) == 1
    sw = sw.replace(OLD_CACHE, NEW_CACHE, 1)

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
        if 'assets/ui153.js' not in names:
            i = zipfile.ZipInfo('assets/ui153.js', (2026, 12, 28, 0, 0, 0))
            i.compress_type = zipfile.ZIP_DEFLATED
            i.external_attr = 0o644 << 16
            z.writestr(i, (assets / 'ui153.js').read_bytes(), compresslevel=9)

    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for i in z.infolist():
            if i.compress_type == 0:
                assert (i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)) % 4 == 0
    print('OK APK sin firmar en', out, 'sha256', hashlib.sha256(out.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
