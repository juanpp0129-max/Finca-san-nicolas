from pathlib import Path
import sys,zipfile,struct
base=Path(sys.argv[1]); out=Path(sys.argv[2]); out.mkdir(parents=True,exist_ok=True)
here=Path(__file__).resolve().parent
def once(s,a,b):
 assert s.count(a)==1,(a,s.count(a))
 return s.replace(a,b,1)
with zipfile.ZipFile(base) as z:
 s=z.read('assets/index.html').decode()
 s=once(s,'</style></head><body>','</style><style id="refinamiento144">\n'+(here/'ui144.css').read_text()+'</style></head><body>')
 s=once(s,'Android 1.43','Android 1.44')
 s=once(s,"l.arrival===date()?'Desde la recepción':'Hoy'","l.arrival===date()?'Desde la recepción':'Total del día'")
 s=once(s,"['Asignado a este lote',gramText(b?.covered||0)]","['Cubierto por inventario',gramText(b?.covered||0)]")
 # Date values and picker remain untouched; add the explicit Colombian reading in the existing form enhancement.
 old='function enhance141(root){'
 new='let dateHintSeq144=0;\n'+old+'''
 for(const i of root.querySelectorAll('input[type=date]')){
  i.lang='es-CO';
  if(i.nextElementSibling?.classList.contains('date144'))continue;
  const wrap=document.createElement('span');wrap.className='date144-control';
  const hint=document.createElement('small');hint.className='hint141 date144';hint.id='date-format-'+(++dateHintSeq144);
  i.before(wrap);wrap.append(i,hint);
  const describedBy=i.getAttribute('aria-describedby');i.setAttribute('aria-describedby',[describedBy,hint.id].filter(Boolean).join(' '));
  const sync=()=>{hint.textContent=i.value?displayDate(i.value):'DD/MM/AAAA'};
  i.addEventListener('input',sync);i.addEventListener('change',sync);sync();
 }
'''
 s=once(s,old,new)
 (out/'index.html').write_text(s)
 sw=once(z.read('assets/sw.js').decode(),'v1-43-integrada','v1-44-integrada')
 (out/'sw.js').write_text(sw)
 m=z.read('AndroidManifest.xml');a=struct.pack('<I',202612043);b=struct.pack('<I',202612044)
 assert m.count(a)==1 and m.count('1.43'.encode('utf-16le'))==1
 m=m.replace(a,b,1).replace('1.43'.encode('utf-16le'),'1.44'.encode('utf-16le'),1)
 (out.parent/'AndroidManifest.xml').write_bytes(m)
