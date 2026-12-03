import base64,struct,zlib,zipfile,io,copy,hashlib,pathlib,json
P=pathlib.Path
old=P('Finca_San_Nicolas_Android_1_30.apk').read_bytes()
assert hashlib.sha256(old).hexdigest()=='ce9de5a9f633eeb6baef900c584ac0fa69e5c20eb98ddc0e71a7b21fbc027a34'
delta=zlib.decompress(base64.b64decode(P('publicacion/1.31/patch-index.b64').read_text()))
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
block[48:80]=base64.b64decode('cbFoydkghXqAGaZRcLnD4dp15LmNVoFB5J0LR0BCkkg=')
block[1171:1555]=base64.b64decode('VPXO587ConXG+cS5Q6kmV6euRMkPaSHEzgO1AuX/kLDIIxzZXvcro8YFMJq6o/gjPTVMgEZSHsl6bqas6mUoVQzyx8uEEK1PvOodpogOx2i+mEqqwLgF1EaxmKwNsQqYUYZjOjahyxkimE0MTmRQ0HSoSTXW/NN+6wMbG62eaKwUqGSdihwU0+vlPeRqXi9bdD3Mnj/4Ks8+yUD9W4lEnzENAQdVoD6LMUfwqkgv91h6vdKZGmyoJ++nLATyuz1K2oDCByIzPHoCF2eKoPhfAQZ8xRm51AUSUKCjVTGWLRdMnG2q7ns1o8P38wfEVgUTAKFME4TJZ7n9vCiUVWjG9trNaP1NrdEhWhOSPl9BTrm1d+FKVo+Z0TjYVdXpH3eU95YDo3KW6iRyLJ8Gcz098u7PRXyHEQYxzF6YkXecH0qxb3WvM9TGgHOiuM85buKietYoTzfBPKupFAKi8/bCd1rRvl19UxOrmopNWkv0mD22TUTYax6ufi+wJrI0evUi')
buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(old)) as a,zipfile.ZipFile(buf,'w') as out:
 for entry in a.infolist():
  name=entry.filename;data=a.read(name)
  if name=='AndroidManifest.xml':data=data.replace(struct.pack('<I',202611260),struct.pack('<I',202612031)).replace('1.30'.encode('utf-16le'),'1.31'.encode('utf-16le'))
  if name=='assets/index.html':data=patch(data)
  if name=='assets/sw.js':data=data.replace(b'v1-30-interfaz',b'v1-31-operacion')
  info=copy.copy(entry);info.extra=b''
  if info.compress_type==zipfile.ZIP_STORED:
   base=buf.tell()+30+len(name.encode('utf8'));pad=(-base)%4
   if pad:info.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
  out.writestr(info,data,compress_type=entry.compress_type,compresslevel=9)
u=buf.getvalue();c,e=offsets(u);end=bytearray(u[e:]);struct.pack_into('<I',end,16,c+len(block));final=u[:c]+block+u[c:e]+end
digest=hashlib.sha256(final).hexdigest()
print(digest)
assert digest=='835c0ebd742016eb2643d90bba42e1d21ac61d5ece507053cf27c70f1dff484f', 'APK differs from verified local package'
with zipfile.ZipFile(io.BytesIO(final)) as z:assert z.testzip() is None
assert json.loads(P('version.json').read_text())['versionCode']==202611260
P('Finca_San_Nicolas_Android_1_31.apk').write_bytes(final)
