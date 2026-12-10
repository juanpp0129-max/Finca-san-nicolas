import base64,struct,zlib,zipfile,io,copy,hashlib,pathlib,json
P=pathlib.Path
old=P('Finca_San_Nicolas_Android_1_34.apk').read_bytes()
assert hashlib.sha256(old).hexdigest()=='432b0f8b583466675782b79420eafae9f9c309045757daee99e0bdf6a9d306ef'
patch64=P('publicacion/1.35/patch-index.b64').read_text().strip()
assert len(patch64)==4516
assert hashlib.sha256(patch64.encode()).hexdigest()=='3040899d01cc52225c3e1ba95e6310a16e229957c7c2c6a8a834e4386f3f80e3'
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
block[48:80]=base64.b64decode('AeKQLEE/GgIj4KMJjOG8eY5YUeclAiXcqEUDbHvfnRU=')
block[1171:1555]=base64.b64decode('MpD+7QOM7IehTcwCA3iWPEn9yan/AvwKdOo1/EmBVOEDSFYgNT7uFOMdrcILiOz1enqNAaR+mMYPCN7qvNgMeTFhOlgK6GbAJSA2VxeASs4la9KNCiY/Wv+Vhc8tTXDhXAoEVHoINHTTZbg4/J/6sMHG3kYYQqscDcSjsc6R3mXQnlg2RZsLCHAozJwdPb5sG1JWrzSdXgCjI3zzj4oV/liItBc60ghQT4Ntv1QJSw89HOAxvwYR2NyKmQxwNM/79au0+Y4a6KnWEOBy68O4CPyef1pig7D+XXnDJFS+FD4j83+/5Fylu6IDHG9DndkTb8ZoUmgQNaFIRaUANpk3Gv0g0OmfbGRLm4dZbkdYJjvE8UBhWZFoEff8tj/pp3q8yFffOGx5YAPScJpT35i01EADHhkqOFbKP/0F9wNVoWDhft+YPs3r8/YrGuTiWfhp7Vs0K4hNaXVvSP6YGqnl1vXvjAWWSZFobuSctMCGw96xvzyOvRAIMHBnvtGBb9im')
buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(old)) as a,zipfile.ZipFile(buf,'w') as out:
 for entry in a.infolist():
  name=entry.filename;data=a.read(name)
  if name=='AndroidManifest.xml':data=data.replace(struct.pack('<I',202612034),struct.pack('<I',202612035)).replace('1.34'.encode('utf-16le'),'1.35'.encode('utf-16le'))
  if name=='assets/index.html':data=patch(data)
  if name=='assets/sw.js':data=data.replace(b'v1-34-operacion',b'v1-35-operacion')
  info=copy.copy(entry);info.extra=b''
  if info.compress_type==zipfile.ZIP_STORED:
   pos=buf.tell()+30+len(name.encode());pad=(-pos)%4
   if pad:info.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
  out.writestr(info,data,compress_type=entry.compress_type,compresslevel=9)
u=buf.getvalue();c,e=offsets(u);end=bytearray(u[e:]);struct.pack_into('<I',end,16,c+len(block));final=u[:c]+block+u[c:e]+end
assert hashlib.sha256(final).hexdigest()=='e80afcb657355cf18545c118f9754d9625350a8849c70952a039117ad0a044d4'
with zipfile.ZipFile(io.BytesIO(final)) as z:assert z.testzip() is None
assert json.loads(P('version.json').read_text())['versionCode']==202612034
P('Finca_San_Nicolas_Android_1_35.apk').write_bytes(final)
