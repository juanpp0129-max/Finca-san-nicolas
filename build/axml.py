"""Edición mínima del AndroidManifest.xml binario (AXML) para cambiar
versionName y versionCode sin Android SDK.

Solo toca la tabla de cadenas (para versionName) y el entero versionCode
del elemento <manifest>; el resto del archivo se conserva byte a byte.
"""
import re
import struct

CHUNK_XML = 0x0003
CHUNK_STRING_POOL = 0x0001
CHUNK_ELEMENT = 0x0102


def _read_len8(b, p):
    l = b[p]; p += 1
    if l & 0x80:
        l = ((l & 0x7F) << 8) | b[p]; p += 1
    return l, p


def _read_len16(b, p):
    l = struct.unpack_from('<H', b, p)[0]; p += 2
    if l & 0x8000:
        l = ((l & 0x7FFF) << 16) | struct.unpack_from('<H', b, p)[0]; p += 2
    return l, p


def _write_len8(out, n):
    if n < 0x80:
        out.append(n)
    else:
        out.append((n >> 8) | 0x80)
        out.append(n & 0xFF)


def _write_len16(out, n):
    if n < 0x8000:
        out += struct.pack('<H', n)
    else:
        out += struct.pack('<HH', (n >> 16) | 0x8000, n & 0xFFFF)


def parse_string_pool(b, off):
    typ, hs, size = struct.unpack_from('<HHI', b, off)
    assert typ == CHUNK_STRING_POOL and hs == 28
    count, styles, flags, strings_start, styles_start = struct.unpack_from('<IIIII', b, off + 8)
    utf8 = bool(flags & 0x100)
    offsets = [struct.unpack_from('<I', b, off + 28 + 4 * i)[0] for i in range(count)]
    base = off + strings_start
    strings = []
    for o in offsets:
        p = base + o
        if utf8:
            _, p = _read_len8(b, p)      # longitud en caracteres (no se usa)
            bl, p = _read_len8(b, p)
            strings.append(b[p:p + bl].decode('utf-8'))
        else:
            l, p = _read_len16(b, p)
            strings.append(b[p:p + l * 2].decode('utf-16le'))
    return {
        'count': count, 'styles': styles, 'flags': flags, 'utf8': utf8,
        'strings': strings, 'size': size, 'end': off + size,
    }


def build_string_pool(strings, utf8=False, flags=0, styles=0):
    data = bytearray()
    offs = []
    for s in strings:
        offs.append(len(data))
        if utf8:
            enc = s.encode('utf-8')
            tmp = bytearray()
            _write_len8(tmp, len(s))
            _write_len8(tmp, len(enc))
            data += tmp + enc + b'\0'
        else:
            enc = s.encode('utf-16le')
            tmp = bytearray()
            _write_len16(tmp, len(s))
            data += tmp + enc + b'\0\0'
    while len(data) % 4:
        data.append(0)
    count = len(strings)
    header_size = 28
    strings_start = header_size + 4 * count
    size = strings_start + len(data)
    out = bytearray(struct.pack('<HHI', CHUNK_STRING_POOL, header_size, size))
    out += struct.pack('<IIIII', count, 0, flags, strings_start, 0)
    for o in offs:
        out += struct.pack('<I', o)
    out += data
    assert len(out) == size
    return bytes(out)


def patch_manifest(data: bytes, version_name: str, version_code: int) -> bytes:
    typ, hs, total = struct.unpack_from('<HHI', data, 0)
    assert typ == CHUNK_XML, 'AndroidManifest.xml no es AXML'
    pool = parse_string_pool(data, 8)
    strings = list(pool['strings'])
    cands = [i for i, s in enumerate(strings) if re.fullmatch(r'\d+(\.\d+){1,3}', s)]
    assert len(cands) == 1, ('no se encontró una única versión en el manifiesto', [strings[i] for i in cands])
    idx = cands[0]
    strings[idx] = version_name

    # Localizar el entero versionCode en el elemento <manifest>.
    off = 8
    found_code = False
    while off < len(data):
        t, chs, csize = struct.unpack_from('<HHI', data, off)
        if csize == 0:
            break
        if t == CHUNK_ELEMENT:
            ns, name = struct.unpack_from('<II', data, off + 16)
            attr_start, attr_size, attr_count = struct.unpack_from('<HHH', data, off + 24)
            el_name = strings[name] if name < len(strings) else ''
            if el_name == 'manifest':
                base = off + 16 + attr_start
                for i in range(attr_count):
                    a = base + i * attr_size
                    _, aname, raw, vsize, res0, dtype, value = struct.unpack_from('<IIIHBBI', data, a)
                    if aname < len(strings) and strings[aname] == 'versionCode':
                        patched = bytearray(data)
                        struct.pack_into('<HBB', patched, a + 12, 8, 0, 0x10)
                        struct.pack_into('<I', patched, a + 16, version_code)
                        data = bytes(patched)
                        found_code = True
                        break
        off += csize
    assert found_code, 'no se encontró versionCode en <manifest>'

    new_pool = build_string_pool(strings, utf8=pool['utf8'], flags=pool['flags'])
    out = bytearray()
    out += struct.pack('<HHI', CHUNK_XML, hs, total + len(new_pool) - pool['size'])
    out += new_pool
    out += data[pool['end']:]
    assert len(out) == total + len(new_pool) - pool['size']
    return bytes(out)
