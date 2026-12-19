from pathlib import Path
import sys,zipfile,struct,hashlib
base=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
here=Path(__file__).resolve().parent
assert hashlib.sha256(base.read_bytes()).hexdigest()=="e18703cf82d032b0f84fe26dff12a07308adbce9d48d7a10ba112a9bdacef59b"
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a))
 return s.replace(a,b,1)
def fn(s,name,new):
 a=s.index("function "+name+"(");b=s.index("\nfunction ",a+1)
 return s[:a]+new.strip()+"\n"+s[b+1:]
with zipfile.ZipFile(base) as z:
 s=z.read('assets/index.html').decode()
 s=once(s,'</style></head><body>','</style><style id="refinamiento145">\n'+(here/'ui145.css').read_text()+'</style></head><body>')
 s=once(s,'Android 1.44','Android 1.45')
 s=once(s,'function lotStage143(', (here/'ui145.js').read_text()+'\nfunction lotStage143(')
 s=fn(s,'lotStage143',"""function lotStage143(l,item,f){return '<div class="lot-section stage143"><h4>'+stageTitle145(item,l)+'</h4>'+stageDetails145(l,item,f)+'</div>';}""")
 s=fn(s,'stageCardR4',"""function stageCardR4(l,item,f){
 const remaining=stageRemaining(l,item,f)+stagePendingPast(l,item),active=alive(l)>0,reserve=f.reserves.some(x=>x.lot===l.id&&x.item===item);
 return '<div class="stage-block"><h3>'+stageTitle145(item,l)+'</h3>'+stageDetails145(l,item,f)+(active&&remaining?'<p class="minor">Reajuste del producto: '+safe(feedName(item))+'</p>'+stockCountPanel(item):'')+(reserve?'<button class="btn secondary" onclick="goTab(\\'consumos\\',\\'registro\\')">Revisar consumos pendientes</button>':'')+'</div>';
}""")
 s=once(s,"const feedSection=['inicio','engorde'].map(item=>lotStage143(l,item,forecast)).join('');","const feedSection=['inicio','engorde'].map(item=>lotStage143(l,item,forecast)).join('')+productSupply145(l,forecast);")
 s=once(s,"${lotCostBanner(l,ledger)}<div class=\"actions\">","${lotCostBanner(l,ledger)}${stageOverview145(l,forecast)}<div class=\"actions\">")
 s=once(s,"['inicio','engorde'].map(item=>stageCardR4(l,item,f)).join('')","['inicio','engorde'].map(item=>stageCardR4(l,item,f)).join('')+productSupply145(l,f)")
 s=once(s,"return {kind:'ok',label:'Compra proyectada'};","return {kind:'soon',label:'Compra proyectada'};")
 s=once(s,"|cartera(?: vencida)?|por cobrar|","|cartera vencida|")
 s=once(s,"|saldo por cobrar|","|")
 s=once(s,"enhance141($(\"#view\"))}function submit","manualFeed145($(\"#view\"));enhance141($(\"#view\"));decorate145($(\"#view\"))}function submit")
 s=once(s,"function decorate(){","function decorate(){\n   decorate145(view);")
 s=once(s,"['Iniciación restante del lote',","['Raciones futuras de iniciación',")
 s=once(s,"['Engorde previsto del lote',","['Raciones futuras de engorde',")
 s=once(s,"['Engorde restante del lote',","['Raciones futuras de engorde',")
 s=once(s,"['Primera ración prevista',qty?gramText(qty):","['Primera ración prevista',qty?gramText(qty)+' · '+feedName(physicalMeal(l,day,22,0)):")
 target="</div>`+table(['Fecha','Concepto','Medio','Movimiento','']"
 replacement='</div>${!method?`<div class="cash-total145"><small>Caja total</small><b class="${cash()+nequi()<0?\'shortage\':\'\'}">${money(cash()+nequi())}</b></div>`:\'\'}`+table([\'Fecha\',\'Concepto\',\'Medio\',\'Movimiento\',\'\']'
 s=once(s,target,replacement)
 (out/'index.html').write_text(s)
 (out/'sw.js').write_text(once(z.read('assets/sw.js').decode(),'v1-44-integrada','v1-45-integrada'))
 m=z.read('AndroidManifest.xml');a=struct.pack('<I',202612044);b=struct.pack('<I',202612045)
 assert m.count(a)==1 and m.count('1.44'.encode('utf-16le'))==1
 m=m.replace(a,b,1).replace('1.44'.encode('utf-16le'),'1.45'.encode('utf-16le'),1)
 (out.parent/'AndroidManifest.xml').write_bytes(m)
