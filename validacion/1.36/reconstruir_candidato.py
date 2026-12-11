import base64,hashlib,io,struct,sys,zipfile,zlib
from pathlib import Path
p=Path(sys.argv[1]);raw=p.read_bytes();H=lambda b:hashlib.sha256(b).hexdigest()
assert H(raw)=='01de7fbbbf696289d28c6ac4a214ee9743bd5a55b9ccfee849b3accbdc58eb13'
enc=Path(sys.argv[2]).read_text().strip();assert H(enc.encode())=='c202eafbab101c27089630e5da8f993ce6a2aa04346acb532af13edfc35436db'
delta=zlib.decompress(base64.b64decode(enc));e=raw.rfind(b'PK\x05\x06');c=struct.unpack_from('<I',raw,e+16)[0];size=struct.unpack_from('<Q',raw,c-24)[0];start=c-size-8;block=bytearray(raw[start:c]);assert len(block)==2005
block[48:80]=base64.b64decode('TRBZQlVuEhhX/x4ZSALeYUEh/yv28tlgEV3j2WioaOI=')
block[1171:1555]=base64.b64decode('iboLPihzRdqpUTECiL84ZOvN+NZE6DQgeI2UEWFkaRaudq3qEr94QMjnnvAKNMUsg7YKoegpLQdok+iqRMfa0dyowDuwi4utjmiw4VQ73in4i4m+TchlfZJ0rWzaXhJfGdWKGWav/mdaPYJKOl6s1+0I0szpz4cxYC83C04YYLShTLuf/srmhFcD1znFipJ8I50akDjA9lb593oFym81nNo55GnRrCrbx+WFiBzvRM9xn2vVGlyqtl4SmxYj5Ksz81iLjuArRQ518G8Qv7uN+nW/zYgP6ZKcb16NakdhZ5X6orF8Wa78UttMesr+2cnukqaDC1Yfu9h/TYEB9KpbjmO9RL2JgKjAJmiiIcCUPCabvKYT2WEboFCm7wvuaVADpPQHlzjGt5RNa0DC5DxCZNy8+5e6at9/T9ZOrjgQIYpds6ITce+9xLS2vbJQY4PCgbGzZpTPNOZe1FoH6C1bA3ob2kvbkm2l2Tw9Q98/vEB9Tl8b2RJ+EiPCZlt0UQ+P')
z=zipfile.ZipFile(io.BytesIO(raw));x=z.read('assets/index.html');assert H(x)=='193adbd9e3f00cbaf736448286b2249c5c453d5ba73c2d1b7cc2342a3ccce18e';j=0;out=bytearray()
while j<len(delta):
 op=delta[j:j+1];j+=1;n=struct.unpack_from('<I',delta,j)[0];j+=4
 if op==b'C':
  k=struct.unpack_from('<I',delta,j)[0];j+=4;out.extend(x[n:n+k])
 else:
  assert op==b'I';out.extend(delta[j:j+n]);j+=n
new=bytes(out);assert H(new)=='62b2fc43f8b72034ac3fd868e9e61c51e1df5ce51bf9013f40b363ee6a1127fb'
local=raw[:start];cd=raw[c:e];info=z.getinfo('assets/index.html');o=info.header_offset;hdr=bytearray(local[o:o+30]);nl,el=struct.unpack_from('<HH',hdr,26);a=o+30+nl+el;b=a+info.compress_size;comp=zlib.compressobj(9,zlib.DEFLATED,-15);v=comp.compress(new)+comp.flush();crc=zlib.crc32(new);struct.pack_into('<III',hdr,14,crc,len(v),len(new));d=len(v)-info.compress_size
local=local[:o]+hdr+local[o+30:a]+v+local[b:];central=bytearray(cd);j=0
while j<len(cd):
 assert cd[j:j+4]==b'PK\x01\x02';nl,el,cl=struct.unpack_from('<HHH',cd,j+28);name=cd[j+46:j+46+nl].decode();off=struct.unpack_from('<I',cd,j+42)[0]
 if name=='assets/index.html':struct.pack_into('<III',central,j+16,crc,len(v),len(new))
 if off>o:struct.pack_into('<I',central,j+42,off+d)
 j+=46+nl+el+cl
end=bytearray(raw[e:]);struct.pack_into('<I',end,16,len(local)+len(block));final=local+block+central+end
assert H(final)=='dd1389ee0c7c8c0a4adfd26f7e635f44be1bf95f26f64cec197fb1e3d2f5b406',H(final)
with zipfile.ZipFile(io.BytesIO(final)) as t:assert t.testzip() is None and t.read('assets/index.html')==new
p.write_bytes(final);print('APK final reproducido y hash comprobado',H(final))
