#!/usr/bin/env python3
"""Acepta en el selector de correcciones cualquier archivo cuyo nombre empiece por
«Finca_San_Nicolas_datos» (Drive renombra los duplicados como «... (1).json»).

Motivo: `DriveSync.onActivityResult` (requestCode 4, reparación) solo aceptaba el nombre
exacto `Finca_San_Nicolas_datos.json` y rechazaba «Finca_San_Nicolas_datos(1).json».
En la 1.60.0 el nativo cambia `equals` por `startsWith("Finca_San_Nicolas_datos")` en
`classes2.dex` (sin métodos, permisos ni entradas nuevas de nativo fuera de eso).

La base nueva se guarda en `build/base/Finca_San_Nicolas_base.apk` (sha256 fijado en
`build/build_apk.py`); este script documenta y reproduce el cambio con las herramientas
smali (no se ejecuta durante el build ni en CI).

Uso:
  SMALI_CP="smali.jar:baksmali.jar:dexlib2.jar:util.jar:guava.jar:jcommander.jar:antlr.jar" \
    python3 build/parche_nombre_drive_160.py <base_anterior.apk> <base_nueva.apk>
  python3 build/parche_nombre_drive_160.py --verificar <apk>
"""
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

BASE_SHA256_ANTERIOR = 'eec2fb64a5c0b13e6b2b4d813ffa533d573735f96fbb2fbd0c3a47285e4e3196'
BASE_SHA256_NUEVA = 'df82318962813f39963bdc2228770faa711e86ab38e238cf46a6c17d29746382'

VIEJO = '''    .line 84
    const-string v0, "Finca_San_Nicolas_datos.json"

    invoke-static {p0, p2}, Lcom/fincasannicolas/avicola/DriveSync;->displayName(Landroid/content/Context;Landroid/net/Uri;)Ljava/lang/String;

    move-result-object v3

    invoke-virtual {v0, v3}, Ljava/lang/String;->equals(Ljava/lang/Object;)Z

    move-result v0

    if-nez v0, :cond_33

    .line 85
    const-string p0, "Selecciona el archivo Finca_San_Nicolas_datos.json."
'''
NUEVO = '''    .line 84
    const-string v0, "Finca_San_Nicolas_datos"

    invoke-static {p0, p2}, Lcom/fincasannicolas/avicola/DriveSync;->displayName(Landroid/content/Context;Landroid/net/Uri;)Ljava/lang/String;

    move-result-object v3

    if-eqz v3, :rechazo_nombre_160

    invoke-virtual {v3, v0}, Ljava/lang/String;->startsWith(Ljava/lang/String;)Z

    move-result v0

    if-nez v0, :cond_33

    :rechazo_nombre_160
    .line 85
    const-string p0, "Selecciona un archivo Finca_San_Nicolas_datos (por ejemplo Finca_San_Nicolas_datos.json)."
'''


def _java(cp, main, *args):
    subprocess.run(['java', '-cp', cp, main, *args], check=True)


def parchear_apk(viejo, nuevo):
    viejo, nuevo = Path(viejo), Path(nuevo)
    if hashlib.sha256(viejo.read_bytes()).hexdigest() != BASE_SHA256_ANTERIOR:
        raise SystemExit('La base anterior no coincide con la esperada (sha256)')
    cp = os.environ.get('SMALI_CP', '')
    if not cp:
        raise SystemExit('Define SMALI_CP con los jar de smali/baksmali/dexlib2/util/guava/jcommander/antlr')
    with tempfile.TemporaryDirectory() as tmp:
        tmp = Path(tmp)
        with zipfile.ZipFile(viejo) as z:
            (tmp / 'classes2.dex').write_bytes(z.read('classes2.dex'))
        _java(cp, 'org.jf.baksmali.Main', 'disassemble', str(tmp / 'classes2.dex'), '-o', str(tmp / 'smali'))
        f = tmp / 'smali' / 'com' / 'fincasannicolas' / 'avicola' / 'DriveSync.smali'
        txt = f.read_text(encoding='utf-8')
        if VIEJO not in txt:
            raise SystemExit('No se encontró el bloque esperado en DriveSync.smali')
        f.write_text(txt.replace(VIEJO, NUEVO, 1), encoding='utf-8')
        _java(cp, 'org.jf.smali.Main', 'assemble', '--api', '24', str(tmp / 'smali'), '-o', str(tmp / 'nuevo.dex'))
        dex2 = (tmp / 'nuevo.dex').read_bytes()
        with zipfile.ZipFile(viejo) as z, zipfile.ZipFile(nuevo, 'w') as out:
            for info in z.infolist():
                data = dex2 if info.filename == 'classes2.dex' else z.read(info.filename)
                zi = zipfile.ZipInfo(info.filename, info.date_time)
                zi.compress_type = info.compress_type
                zi.external_attr = info.external_attr
                zi.flag_bits = info.flag_bits & ~0x08
                out.writestr(zi, data)
    sha = hashlib.sha256(nuevo.read_bytes()).hexdigest()
    print('Base nueva:', nuevo, 'sha256:', sha)
    if sha != BASE_SHA256_NUEVA:
        raise SystemExit('La base nueva no coincide con BASE_SHA256_NUEVA esperado')
    return sha


def verificar_apk(ruta):
    with zipfile.ZipFile(ruta) as z:
        d = z.read('classes2.dex')
    if b'startsWith' not in d or b'Finca_San_Nicolas_datos' not in d:
        return False, 'classes2.dex no trae el startsWith de Finca_San_Nicolas_datos'
    if b'equals' in d and b'Selecciona el archivo Finca_San_Nicolas_datos.json.' in d:
        return False, 'classes2.dex conserva el filtro viejo'
    return True, 'DriveSync acepta nombres que empiezan por Finca_San_Nicolas_datos'


def main():
    a = sys.argv[1:]
    if len(a) == 2 and a[0] == '--verificar':
        ok, msg = verificar_apk(a[1])
        print('OK:' if ok else 'FALLA:', msg)
        raise SystemExit(0 if ok else 1)
    if len(a) == 2:
        parchear_apk(a[0], a[1])
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
