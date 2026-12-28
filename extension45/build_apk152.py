#!/usr/bin/env python3
"""Construye el APK 1.52.0 (sin firmar) a partir de la base 1.51.0 exacta y los assets
producidos por extension45/patch_extension45.py.

Uso:
  python3 extension45/patch_extension45.py --base Finca_San_Nicolas_Android_1_51_0.apk --out /tmp/finca/ext45/assets
  python3 extension45/build_apk152.py --base Finca_San_Nicolas_Android_1_51_0.apk --assets /tmp/finca/ext45/assets --out /tmp/finca/Finca_San_Nicolas_Android_1_52_0_unsigned.apk

Solo cambia la versión de la app (AndroidManifest.xml, etiqueta visible de
Respaldo y nombre de caché de sw.js) y sustituye/añade los assets de la
extensión. No firma ni publica; la firma se hace fuera con la llave original.
"""
import argparse, hashlib, struct, zipfile
from pathlib import Path

BASE_APK_SHA = 'a04b2e620b403ceb3646903ff4e888918ee3576e1249bccb35f73b2f083ff1d6'
PATCHED_SHA = {
    'index.html': '1186a90cae79580e2fbf7ae16f7b4aa85c17a7f7aa4c9381bf7d67476e957d85',
    'ui146.js': 'bc50051297230eca78e10808171b160d1d5fea9383c7ee11adb60ccc14a18f2c',
    'ui152.js': '59652591630460198e36ca3d97fd2a24708f56725f62fe9a924cae64bee0d4b0',
    'sw.js': 'cfb94f9e596cedc8f66d73742aca3706fc23e7a57b37344dbf1f3576d5393c90',
}
OLD_VERSION = '1.51.0'
NEW_VERSION = '1.52.0'
OLD_CODE = 202612060
NEW_CODE = 202612061
OLD_CACHE = "avicola-san-nicolas-v1-51-0-ext45"
NEW_CACHE = "avicola-san-nicolas-v1-52-0-ext45"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--assets', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    base, assets, out = Path(args.base), Path(args.assets), Path(args.out)
    assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.51.0 exacta'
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
        names = [i.filename for i in src.infolist()]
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
        if 'assets/ui152.js' not in names:
            i = zipfile.ZipInfo('assets/ui152.js', (2026, 12, 28, 0, 0, 0))
            i.compress_type = zipfile.ZIP_DEFLATED
            i.external_attr = 0o644 << 16
            z.writestr(i, (assets / 'ui152.js').read_bytes(), compresslevel=9)

    with zipfile.ZipFile(out) as z:
        assert z.testzip() is None
        for i in z.infolist():
            if i.compress_type == 0:
                assert (i.header_offset + 30 + len(i.filename.encode()) + len(i.extra)) % 4 == 0
    print('OK APK sin firmar en', out, 'sha256', hashlib.sha256(out.read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
