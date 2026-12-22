import zipfile,struct,sys,hashlib
from pathlib import Path
base,dir,out=map(Path,sys.argv[1:])
old=base.read_bytes()
assert hashlib.sha256(old).hexdigest()=='1384b747dabb639ac126ec752efc03cb8dfcc32d75b11537f9672161f9f276fe'
with zipfile.ZipFile(base) as src,zipfile.ZipFile(out,'w') as z:
 for orig in src.infolist():
  data=(dir/orig.filename).read_bytes()
  if orig.filename=='AndroidManifest.xml':
   a,b='1.46.9'.encode('utf-16le'),'1.47.0'.encode('utf-16le')
   c,d=struct.pack('<I',202612055),struct.pack('<I',202612056)
   assert data.count(a)==1 and data.count(c)==1
   data=data.replace(a,b,1).replace(c,d,1)
  i=zipfile.ZipInfo(orig.filename,orig.date_time);i.compress_type=orig.compress_type;i.external_attr=orig.external_attr
  if i.compress_type==zipfile.ZIP_STORED:
   pad=(-(z.fp.tell()+30+len(i.filename.encode())+4))%4
   i.extra=struct.pack('<HH',0xd935,pad)+b'\0'*pad
  z.writestr(i,data,compresslevel=9)
with zipfile.ZipFile(out) as z:
 assert z.testzip() is None
 for i in z.infolist():
  if i.compress_type==0:
   assert (i.header_offset+30+len(i.filename.encode())+len(i.extra))%4==0
