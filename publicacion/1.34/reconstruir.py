import base64,struct,zlib,zipfile,io,copy,hashlib,pathlib,json
P=pathlib.Path
old=P('Finca_San_Nicolas_Android_1_33.apk').read_bytes()
assert hashlib.sha256(old).hexdigest()=='219ccab30bda2cce494f71c204cb71d119e28ec053b20f11b87aa43f0bde8da6'
patch64=P('publicacion/1.34/patch-index.b64').read_text().strip()
assert len(patch64)==4592
assert hashlib.sha256(patch64.encode()).hexdigest()=='6efc50da40ff9ea9d35a45ab4d9ea3908a5e27bda676abefdfbd1b6bac4b9538'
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
block[48:80]=base64.b64decode('5UnX9dSak4kj2MRa/Gy+/Il9Ed6h3iqeMJiaxoIRSP8=')
block[1171:1555]=base64.b64decode('Y4O950gaQ6zPoZTfgyUl+wzAc3Db4q93rvqRAJxeAKDA44ynkHW8xZqHk+In5MirydBbOynx4hIKzLVyZMuKSbusY0JoNS6/J0nuOJ6OErrpyUN7Frpg45DKi6Qe052f7cAF5wSpIZGx2FTUkUPLdPka68sIsKKPFbmWXiMuhrHEyr7RQu/5KVGYSEwYxyIvx1D2swzsfuLolSXePmA/NjO/VqHAHaZ53RHv+RLcNzSssuXmTHUZrP1Zg1woPVUAld+NE/mJRPHLU2Poj+v6TOY2BiwyXkVqZWjrHc70ChpzU4UXGJ9W0RI82awyAcwlQJcRZISLMa+cL2oh6MthDKadxDhhrjqAjyfHSa/Pq1u7+7Q/LNhB/qyxRiguJbqZzsLa8194YRf9XAfRDjIKoMIO/Fy7O/pOKUH+5E05f/oYjaM4/gFrgEzBa7hqL+3V0nOGKQiEDSORbhOcj4wpIv+rOx7/E55LjpeIRivbjP09PVOswsCLgBceMmAfrQqr')
buf=io.BytesIO()
with zipfile.ZipFile(io.BytesIO(old)) as a,zipfile.ZipFile(buf,'w') as out:
 for entry in a.infolist():
  name=entry.filename;data=a.read(name)
  if name=='AndroidManifest.xml':data=data.replace(struct.pack('<I',202612033),struct.pack('<I',202612034)).replace('1.33'.encode('utf-16le'),'1.34'.encode('utf-16le'))
  if name=='assets/index.html':data=patch(data)
  if name=='assets/sw.js':data=data.replace(b'v1-33-operacion',b'v1-34-operacion')
  info=copy.copy(entry);info.extra=b''
  if info.compress_type==zipfile.ZIP_STORED:
   pos=buf.tell()+30+len(name.encode());pad=(-pos)%4
   if pad:info.extra=struct.pack('<HH',0xd935,pad)+bytes(pad)
  out.writestr(info,data,compress_type=entry.compress_type,compresslevel=9)
u=buf.getvalue();c,e=offsets(u);end=bytearray(u[e:]);struct.pack_into('<I',end,16,c+len(block));final=u[:c]+block+u[c:e]+end
assert hashlib.sha256(final).hexdigest()=='432b0f8b583466675782b79420eafae9f9c309045757daee99e0bdf6a9d306ef'
with zipfile.ZipFile(io.BytesIO(final)) as z:assert z.testzip() is None
assert json.loads(P('version.json').read_text())['versionCode']==202612033
P('Finca_San_Nicolas_Android_1_34.apk').write_bytes(final)
