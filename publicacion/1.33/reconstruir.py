import base64,struct,zlib,zipfile,io,copy,hashlib,pathlib,json
P=pathlib.Path
old=P('Finca_San_Nicolas_Android_1_32.apk').read_bytes()
assert hashlib.sha256(old).hexdigest()=='2a21cb296874e093ec1e7ed0f3c801f9787f76bbd1a3e914c3047442caff7f93'
patch64=P('publicacion/1.33/patch-index.b64').read_text().strip()
assert len(patch64)==4408
delta=zlib.decompress(base64.b64decode(patch64))
def offsets(b):
 e=b.rfind(b'PK\x05\x06');return struct.unpack_from('<I',b,e+16)[0],e
def patch(x):
 p=0;out=bytearray()
 while p<len(delta):
  op=delta[p:p+1];p+=1
  n=struct.unpack_from('<I',delta,p)[0];p+=4
  if op==b'C':
   k=struct.unpack_from('<I',delta,p)[0];p+=4;out.extend(x[n:n+k])
  else:
   assert op==b'I';out.extend(delta[p:p+n]);p+=n
 return bytes(out)
c,e=offsets(old);size=struct.unpack_from('<Q',old,c-24)[0];block=bytearray(old[c-size-8:c]);assert len(block)==2005
block[48:80]=base64.b64decode('hd8UkJoa8KYoHlj2vyBlzuQgTyttjaRKn7g2u73P6F4=')
block[1171:1555]=base64.b64decode('OT/OVsqwBJu0qn3OOL2qqlj3gni7XtCBZZIcBdbwYuHLX2ut7nDXkjCjyQCronNCjIRxPBm7yqwXPzwikSHQOmfSh/gRCjeuliqeDDSJ2D1nkK/nGdkWKIIuTPiafh+3St6YOib58vHYxvh4f3+hAUAlo6+iApTG2pAK7ZpJ6XbywZhcdIMpwPkKa/aICt1CoKG9iaw9rWgnDBtzxFi2ivG3u9ELSqzapHraSneqMPRAK6+Tk2f1rdoaVVJvDn+z9cnTY7VBcXa+Tde6xpEgFmSIIJOaMIk+2jchWt1mO5tHfTkKMNXTZxZhWX+KiuYMp5O0uHBvbQ9uTr4eqR+65gk5LbY5l4zrhBI6cFjY9yCQo+Czspq+qcPRhEKlAMQCAZft6fH+SxwZdyjLO46GKEuG/5SMHV+MniOW1D8dWHNbeO4Vur2TydebJcByMoq/Oe3198bIr2tPaQR+xm9loDCGLWt1av3rt5fCFl4x5sZoLVJmHXQ3zN/W+oCQB7nP')
buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(old)) as a,zipfile.ZipFile(buf,'w') as out:
 for entry in a.infolist():
  name=entry.filename;data=a.read(name)
  if name=='AndroidManifest.xml':data=data.replace(struct.pack('<I',202612032),struct.pack('<I',202612033)).replace('1.32'.encode('utf-16le'),'1.33'.encode('utf-16le'))
  if name=='assets/index.html':data=patch(data)
  if name=='assets/sw.js':data=data.replace(b'v1-32-operacion',b'v1-33-operacion')
  info=copy.copy(entry);info.extra=b''
  if info.compress_type==zipfile.ZIP_STORED:
   pos=buf.tell()+30+len(name.encode());pad=(-pos)%4
   if pad:info.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
  out.writestr(info,data,compress_type=entry.compress_type,compresslevel=9)
u=buf.getvalue();c,e=offsets(u);end=bytearray(u[e:]);struct.pack_into('<I',end,16,c+len(block));final=u[:c]+block+u[c:e]+end
assert hashlib.sha256(final).hexdigest()=='219ccab30bda2cce494f71c204cb71d119e28ec053b20f11b87aa43f0bde8da6'
with zipfile.ZipFile(io.BytesIO(final)) as z:assert z.testzip() is None
assert json.loads(P('version.json').read_text())['versionCode']==202612032
P('Finca_San_Nicolas_Android_1_33.apk').write_bytes(final)
