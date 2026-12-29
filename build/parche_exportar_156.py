#!/usr/bin/env python3
"""Habilita la exportación de PDF (y CSV) por el puente nativo `FincaAndroid.exportFile`.

Motivo: `DeviceActions.exportFile(String nombre, String mime, String datos)` del APK base
(nativo fijo, sin Android SDK en el repositorio) solo acepta nombres terminados en
`.json` o `.ics`: antes de abrir el selector de archivos hace

    if (!nombre.endsWith(".json") && !nombre.endsWith(".ics")) return;

y para cualquier otra extensión (`.pdf`, `.csv`) se queda en silencio sin abrir nada.
En la 1.54 el CSV ya chocaba con eso y en la 1.56 el PDF lo necesita.

Parche (2 bytes en `classes.dex`, sin cambiar tamaño, métodos ni permisos):
en el bytecode de `exportFile`, el `return-void` final que deja pasar los nombres no
permitidos se substituye por `goto +1` (0x0128), de modo que siempre se ejecuta la
única rama que ya existe (abrir `ACTION_CREATE_DOCUMENT` y guardar los bytes). El
`nombre`, el `mime` y el contenido siguen saliendo de la app; no hay entrada externa.

También se recalculan el SHA-1 (firma del dex, bytes 12..32) y el Adler-32 (bytes 8..12)
del encabezado del dex, que Android no valida al ejecutar pero las herramientas leen.

Uso:
  python3 build/parche_exportar_156.py <base_anterior.apk> <base_nueva.apk>
  python3 build/parche_exportar_156.py --verificar <apk>
"""
import hashlib
import struct
import sys
import zipfile
import zlib
from pathlib import Path

BASE_SHA256_ANTERIOR = 'da2c37bad40df6356feb5d36ee4b389de75bc0566a1494f12fa1d155e61fbb29'
BASE_SHA256_NUEVA = 'eec2fb64a5c0b13e6b2b4d813ffa533d573735f96fbb2fbd0c3a47285e4e3196'


def _uleb(d, p):
    r = 0
    sh = 0
    while True:
        b = d[p]
        p += 1
        r |= (b & 0x7f) << sh
        sh += 7
        if not b & 0x80:
            return r, p


def _dex_info(d):
    names = ['file_size', 'header_size', 'endian', 'link_size', 'link_off', 'map_off',
             'string_ids_size', 'string_ids_off', 'type_ids_size', 'type_ids_off',
             'proto_ids_size', 'proto_ids_off', 'field_ids_size', 'field_ids_off',
             'method_ids_size', 'method_ids_off', 'class_defs_size', 'class_defs_off',
             'data_size', 'data_off']
    return dict(zip(names, struct.unpack_from('<20I', d, 32)))


def _buscar_export_file(d):
    h = _dex_info(d)

    def s(i):
        off = struct.unpack_from('<I', d, h['string_ids_off'] + 4 * i)[0]
        l, p = _uleb(d, off)
        return d[p:p + l].decode('utf-8', 'replace')

    def t(i):
        return s(struct.unpack_from('<I', d, h['type_ids_off'] + 4 * i)[0])

    def method(i):
        cls, proto, name = struct.unpack_from('<HHI', d, h['method_ids_off'] + 8 * i)
        return t(cls), s(name)

    for ci in range(h['class_defs_size']):
        vals = struct.unpack_from('<IIIIIIII', d, h['class_defs_off'] + 32 * ci)
        class_idx, class_data_off = vals[0], vals[6]
        if t(class_idx) != 'Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;':
            continue
        p = class_data_off
        sf, p = _uleb(d, p); inf, p = _uleb(d, p); dm, p = _uleb(d, p); vm, p = _uleb(d, p)
        for _ in range(sf + inf):
            _, p = _uleb(d, p); _, p = _uleb(d, p)
        for count in (dm, vm):
            midx = 0
            for _ in range(count):
                diff, p = _uleb(d, p); acc, p = _uleb(d, p); code, p = _uleb(d, p)
                midx += diff
                cls, name = method(midx)
                if name == 'exportFile' and cls.startswith('Lcom/fincasannicolas'):
                    regs, ins, outs, tries = struct.unpack_from('<HHHH', d, code)
                    debug_off, insns_size = struct.unpack_from('<II', d, code + 8)
                    off = code + 16 + tries * 8
                    units = list(struct.unpack_from('<%dH' % insns_size, d, off))
                    return off, units
    raise SystemExit('No se encontró MainActivity$DeviceActions.exportFile en el dex')


def _recomputar_cabecera(d):
    d = bytearray(d)
    d[12:32] = hashlib.sha1(bytes(d[32:])).digest()
    d[8:12] = struct.pack('<I', zlib.adler32(bytes(d[12:])) & 0xffffffff)
    return bytes(d)


def parchear_dex(d):
    off, units = _buscar_export_file(d)
    # Secuencia alrededor del retorno final: ... if-nez v0,+3 (0x0039/0x0003) ; return-void (0x000e)
    puestos = []
    for i in range(len(units) - 1):
        if units[i] == 0x0039 and units[i + 1] == 0x0003 and i + 2 < len(units) and units[i + 2] == 0x000e:
            puestos.append(i + 2)
    if len(puestos) != 1:
        raise SystemExit('No se encontró el return-void esperado de exportFile (candidatos: %r)' % puestos)
    i = puestos[0]
    if units[i + 1] != 0x2054:  # unit siguiente: iget-object del this$0, inicio de la rama de exportación
        raise SystemExit('La rama de exportación no empieza donde se esperaba: %04x' % units[i + 1])
    units[i] = 0x0128  # goto +1 -> salta al inicio de la rama que abre el selector y guarda
    out = bytearray(d)
    struct.pack_into('<H', out, off + 2 * i, units[i])
    return _recomputar_cabecera(bytes(out))


def verificar_dex(d):
    h = _dex_info(d)
    if len(d) != h['file_size']:
        return False, 'file_size no coincide'
    if struct.pack('<I', zlib.adler32(d[12:]) & 0xffffffff) != d[8:12]:
        return False, 'Adler-32 del dex no coincide'
    if hashlib.sha1(d[32:]).digest() != d[12:32]:
        return False, 'SHA-1 del dex no coincide'
    off, units = _buscar_export_file(d)
    for i in range(len(units) - 2):
        if units[i] == 0x0039 and units[i + 1] == 0x0003 and units[i + 2] == 0x0128:
            return True, 'exportFile acepta cualquier extensión (goto al guardar)'
    return False, 'exportFile sigue con el filtro de extensiones original'


def parchear_apk(viejo, nuevo):
    viejo = Path(viejo)
    nuevo = Path(nuevo)
    if hashlib.sha256(viejo.read_bytes()).hexdigest() != BASE_SHA256_ANTERIOR:
        raise SystemExit('La base anterior no coincide con la esperada (sha256)')
    with zipfile.ZipFile(viejo) as z:
        dex = z.read('classes.dex')
        dex2 = parchear_dex(dex)
        ok, msg = verificar_dex(dex2)
        if not ok:
            raise SystemExit('El parche no verificó: ' + msg)
        with zipfile.ZipFile(nuevo, 'w') as out:
            for info in z.infolist():
                data = dex2 if info.filename == 'classes.dex' else z.read(info.filename)
                zi = zipfile.ZipInfo(info.filename, info.date_time)
                zi.compress_type = info.compress_type
                zi.external_attr = info.external_attr
                zi.flag_bits = info.flag_bits & ~0x08
                out.writestr(zi, data)
    sha = hashlib.sha256(nuevo.read_bytes()).hexdigest()
    print('Base nueva:', nuevo, 'sha256:', sha)
    if BASE_SHA256_NUEVA and sha != BASE_SHA256_NUEVA:
        raise SystemExit('La base nueva no coincide con BASE_SHA256_NUEVA esperado')
    return sha


def verificar_apk(ruta):
    with zipfile.ZipFile(ruta) as z:
        dex = z.read('classes.dex')
    return verificar_dex(dex)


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
