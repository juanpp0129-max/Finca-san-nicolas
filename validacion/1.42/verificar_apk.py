import hashlib, zipfile, struct
from pathlib import Path
old=Path('Finca_San_Nicolas_Android_1_41.apk')
new=Path('validacion/1.42/Finca_San_Nicolas_Android_1_42.apk')
assert hashlib.sha256(old.read_bytes()).hexdigest()=='5adc5b0eee34506c42dc796064d9e239618e932bfe053b8009cb23d5b59dd74b'
assert hashlib.sha256(new.read_bytes()).hexdigest()=='edaed98d35ad844754465736beb6d4b72cc94bab9f02b572550e48f7f549adc9'
with zipfile.ZipFile(old) as a,zipfile.ZipFile(new) as b:
    assert b.testzip() is None
    assert a.namelist()==b.namelist()
    changes=[n for n in a.namelist() if a.read(n)!=b.read(n)]
    assert sorted(changes)==sorted(['AndroidManifest.xml','assets/index.html','assets/sw.js']),changes
    manifest=a.read('AndroidManifest.xml').replace('1.41'.encode('utf-16le'),'1.42'.encode('utf-16le')).replace(struct.pack('<I',202612041),struct.pack('<I',202612042))
    assert manifest==b.read('AndroidManifest.xml')
    assert a.read('assets/sw.js').replace(b'v1-41-integrada',b'v1-42-integrada')==b.read('assets/sw.js')
    assert hashlib.sha256(b.read('assets/index.html')).hexdigest()=='d713e1ba5c3e9429f123efeb88c857a2136af47acb59e0e07fcfc67566abf100'
    print('PASS: SHA-256 exacto, binarios nativos idénticos, cambio solo visual y versión.')
