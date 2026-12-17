from pathlib import Path
import hashlib,zipfile,struct
old=Path('Finca_San_Nicolas_Android_1_42.apk')
new=Path('validacion/1.43/Finca_San_Nicolas_Android_1_43.apk')
assert hashlib.sha256(old.read_bytes()).hexdigest()=='edaed98d35ad844754465736beb6d4b72cc94bab9f02b572550e48f7f549adc9'
assert hashlib.sha256(new.read_bytes()).hexdigest()=='fe3b428f5503cfbc6c313358095742bf32a16c130b216b5d6eee1b593c72639a'
with zipfile.ZipFile(old) as a,zipfile.ZipFile(new) as b:
 assert b.testzip() is None
 assert a.namelist()==b.namelist()
 changes=[n for n in a.namelist() if a.read(n)!=b.read(n)]
 assert sorted(changes)==sorted(['AndroidManifest.xml','assets/index.html','assets/sw.js']),changes
 assert a.read('AndroidManifest.xml').replace('1.42'.encode('utf-16le'),'1.43'.encode('utf-16le')).replace(struct.pack('<I',202612042),struct.pack('<I',202612043))==b.read('AndroidManifest.xml')
 assert a.read('assets/sw.js').replace(b'v1-42-integrada',b'v1-43-integrada')==b.read('assets/sw.js')
 assert hashlib.sha256(b.read('assets/index.html')).hexdigest()=='128168d5d7fc7692dbf315ffc521059b16ae37403871894c6160fffe7bab4b7b'
 print('PASS: APK exacto, binarios nativos intactos, cambios solo visuales y version.')
