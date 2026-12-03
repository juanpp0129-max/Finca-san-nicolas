import base64,struct,zlib,zipfile,io,copy,hashlib,pathlib,json
P=pathlib.Path
old=P('Finca_San_Nicolas_Android_1_31.apk').read_bytes()
assert hashlib.sha256(old).hexdigest()=='835c0ebd742016eb2643d90bba42e1d21ac61d5ece507053cf27c70f1dff484f'
patch64=''.join(P('publicacion/1.32/patch-%02d.b64'%i).read_text().strip() for i in range(1,5))
assert hashlib.sha256(patch64.encode()).hexdigest()=='6f48fe641023d565541cd9b3449283e7309ca971af2b78a299c7842260f73876'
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
block[48:80]=base64.b64decode('o1SJwW/VgZTNyTkOo3mcfxEb32S/1tPw5PH6qzKGdwM=')
block[1171:1555]=base64.b64decode('fEHLTMFD4/c5v8ZIxBtQooA7rWyv8SH79xfDze29aC1Fpgs7QfAIt6et6dmwa3pzVA8PjCNl9hDSUHe6iQXnvbvqTyu9OIaTaSxRqKhbrGT3omTlOyE0nABZZ/8VoUkUiWHUdlERqHl8n5asQXSvaroDPZWJYo+rFppQPZpf2Bc+fLiPq35kzyYtBt3WpW5WVvW2CpsxVpy3Q9iij1Gdr5JlBdwuburABdEclLLeEGLX7diTO/Fue3ZWWlBrQUzbvbNLIZdHhTHagstYv/x1J3dcEq0793vCk27tjINv7JeYH5qW5sOBx5WbgwMJPsKc5bcYB1KOQjmrTAm3cK/FL5Z/q64qIblDjHGLwBtxsTWQOoHcvyQW5FkgZ21gc4pQ6Xiu2P49mglNBeM5twPtKnwIppqZkROiYaO6UMeyJrS8VCfLEQGa/9fUdfBz/Bqe9a7GZIcRcweoACS5W4l6R1jHikDYXKWq1RVLUZA839EOkzB/mOax6W66n0oz1XqI')
buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(old)) as a,zipfile.ZipFile(buf,'w') as out:
 for entry in a.infolist():
  name=entry.filename;data=a.read(name)
  if name=='AndroidManifest.xml':data=data.replace(struct.pack('<I',202612031),struct.pack('<I',202612032)).replace('1.31'.encode('utf-16le'),'1.32'.encode('utf-16le'))
  if name=='assets/index.html':data=patch(data)
  if name=='assets/sw.js':data=data.replace(b'v1-31-operacion',b'v1-32-operacion')
  info=copy.copy(entry);info.extra=b''
  if info.compress_type==zipfile.ZIP_STORED:
   pos=buf.tell()+30+len(name.encode());pad=(-pos)%4
   if pad:info.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
  out.writestr(info,data,compress_type=entry.compress_type,compresslevel=9)
u=buf.getvalue();c,e=offsets(u);end=bytearray(u[e:]);struct.pack_into('<I',end,16,c+len(block));final=u[:c]+block+u[c:e]+end
assert hashlib.sha256(final).hexdigest()=='2a21cb296874e093ec1e7ed0f3c801f9787f76bbd1a3e914c3047442caff7f93'
with zipfile.ZipFile(io.BytesIO(final)) as z:assert z.testzip() is None
assert json.loads(P('version.json').read_text())['versionCode']==202612031
P('Finca_San_Nicolas_Android_1_32.apk').write_bytes(final)
