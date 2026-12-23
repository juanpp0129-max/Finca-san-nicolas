#!/usr/bin/env python3
"""Rebuild one unsigned 1.51.0 candidate from the exact signed 1.50.0 base; no private signing input."""
import zipfile,struct,sys,hashlib
from pathlib import Path
base,html,css,out=map(Path,sys.argv[1:])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='0aa297b20e6e8c2ebc58811d7ccf2d4bb32fc7e7a52266a8ef186e4883d4ab35'
page=html.read_text(encoding='utf-8')
assert page.count('</head>')==1
assert '1.50.0' in page or '1.51.0' in page
page=page.replace('1.50.0','1.51.0')
assert '</style>' not in css.read_text(encoding='utf-8')
page=page.replace('</head>','<style id="f51-design">\n'+css.read_text(encoding='utf-8')+'\n</style>\n</head>',1).encode('utf-8')
with zipfile.ZipFile(base) as src,zipfile.ZipFile(out,'w') as z:
 for orig in src.infolist():
  if orig.filename.startswith('META-INF/'): continue
  data=src.read(orig.filename)
  if orig.filename=='AndroidManifest.xml':
   a,b='1.50.0'.encode('utf-16le'),'1.51.0'.encode('utf-16le')
   c,d=struct.pack('<I',202612059),struct.pack('<I',202612060)
   assert data.count(a)==1 and data.count(c)==1
   data=data.replace(a,b,1).replace(c,d,1)
  elif orig.filename=='assets/index.html': data=page
  elif orig.filename=='assets/sw.js':
   assert data.count(b'avicola-san-nicolas-v1-50-0-integrated')==1
   data=data.replace(b'avicola-san-nicolas-v1-50-0-integrated',b'avicola-san-nicolas-v1-51-0-operativa',1)
  i=zipfile.ZipInfo(orig.filename,orig.date_time);i.compress_type=orig.compress_type;i.external_attr=orig.external_attr
  if i.compress_type==zipfile.ZIP_STORED:
   pad=(-(z.fp.tell()+30+len(i.filename.encode())+4))%4
   i.extra=struct.pack('<HH',0xd935,pad)+b'\0'*pad
  z.writestr(i,data,compresslevel=9)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 for i in z.infolist():
  if i.compress_type==0: assert (i.header_offset+30+len(i.filename.encode())+len(i.extra))%4==0
