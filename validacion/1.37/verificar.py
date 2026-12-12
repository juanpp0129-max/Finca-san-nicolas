import zipfile,hashlib,re,struct
from pathlib import Path
old=Path('Finca_San_Nicolas_Android_1_36.apk')
new=Path('validacion/1.37/Finca_San_Nicolas_Android_1_37.apk')
assert hashlib.sha256(old.read_bytes()).hexdigest()=='e86c527ebb772d374e579237995fece806a695e2e9400bc9dfbf840aef2b2356'
assert hashlib.sha256(new.read_bytes()).hexdigest()=='0935a4ae787dd1f0d62666d859946cc897a994e6e15efea4ec7d28fc4ac842e4'
with zipfile.ZipFile(old) as a,zipfile.ZipFile(new) as b:
 assert a.namelist()==b.namelist()
 assert b.testzip() is None
 changed=[n for n in a.namelist() if a.read(n)!=b.read(n)]
 assert set(changed)=={'AndroidManifest.xml','assets/index.html','assets/sw.js'},changed
 assert re.findall(rb'<script>(.*?)</script>',a.read('assets/index.html'),re.S)==re.findall(rb'<script>(.*?)</script>',b.read('assets/index.html'),re.S)
 assert a.read('assets/sw.js').replace(b'v1-36-cierre',b'v1-37-visual')==b.read('assets/sw.js')
 assert a.read('AndroidManifest.xml').replace(struct.pack('<I',202612036),struct.pack('<I',202612037)).replace('1.36'.encode('utf-16le'),'1.37'.encode('utf-16le'))==b.read('AndroidManifest.xml')
 print('PASS: motor original, DEX, recursos y puente nativo identicos; solo capa visual y metadatos de version')
