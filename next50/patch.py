from pathlib import Path
import re
src=Path('next49/release-extracted/assets/index.html')
s=src.read_text()
def replace(old,new):
 global s
 assert s.count(old)==1, (s.count(old),old[:100])
 s=s.replace(old,new,1)
def fn(name,code):
 global s
 a=s.index('function '+name+'(')
 # Function declarations in this source begin on a newline except adjacent minimal functions.
 m=re.search(r'\n(?:function |const |let |//|async function |</script>|\s*$)',s[a:])
 assert m, name
 b=a+m.start()
 s=s[:a]+code.rstrip()+s[b:]
# presentation helper placed before views so state is initialized before startup
helper=r'''
// 1.50: presentation only. The canonical records, transactions and calculations stay unchanged.
let f50ContextLot='', f50Histories={};
function f50Selected(){return db.lots.some(l=>l.id===f50ContextLot)?f50ContextLot:'';}
function f50Lots(){const chosen=f50Selected();return chosen?db.lots.filter(l=>l.id===chosen):db.lots;}
function f50Link(id,route,tab,label){return '<button type="button" class="btn secondary" data-f50-lot="'+safe(id)+'" data-f50-route="'+safe(route)+'" data-f50-tab="'+safe(tab)+'" onclick="f50GoLot(this)">'+safe(label)+'</button>';}
function f50GoLot(b){navigateRecord(b.dataset.f50Route,b.dataset.f50Tab,b.dataset.f50Lot);}
function f50SetContext(el){if(!leaveEditor()){el.value=f50Selected();return;}f50ContextLot=el.value;f50Histories={};render();}
function f50Context(){return db.lots.length?'<div class="card f50-context"><label>Consultar lote<select data-f50-context onchange="f50SetContext(this)"><option value="">Todos los lotes</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'"'+(l.id===f50Selected()?' selected':'')+'>'+safe(l.name)+'</option>').join('')+'</select></label>'+(f50Selected()&&page!=='lotes'?f50Link(f50Selected(),'lotes','lotes','Volver al lote'):'')+'</div>':'';}
function f50Detail(label,html,classes=''){return '<details class="f50-details '+classes+'"><summary>'+safe(label)+'</summary>'+html+'</details>';}
function f50Kpi(label,value,note=''){return '<div class="f50-kpi"><small>'+safe(label)+'</small><b>'+value+'</b>'+(note?'<small>'+safe(note)+'</small>':'')+'</div>';}
function f50Line(label,value){return '<div class="f50-stat-line"><span>'+safe(label)+'</span><b>'+value+'</b></div>';}
function f50MoveInfo(m){
 if(m.type!=='alimentacion')return {product:feedNameForPurchase(m.item),physical:[{item:m.item,qty:m.qty}],stage:''};
 const physical=['inicio','engorde'].map(item=>({item,qty:physicalQty(m,item)})).filter(a=>a.qty!==0);
 // Zero-quantity suspended rations still identify their recorded physical type.
 if(!physical.length){const items=[...new Set(Object.values(m.mealRecords||{}).map(r=>r.item||m.item))];for(const item of items.length?items:[m.item])physical.push({item,qty:0});}
 const name=item=>item==='inicio'?'Iniciación':item==='engorde'?'Engorde':feedNameForPurchase(item);
 return {product:physical.map(p=>name(p.item)).join(' + '),physical,stage:name(stageOf(m))};
}
function f50MoveRecord(m,details=true){
 const info=f50MoveInfo(m),type=({alimentacion:'Alimentación',compra:'Entrada',uso:'Uso',muerte:'Mortalidad',beneficio:'Beneficio',traslado:'Traslado'})[m.type]||m.type;
 const names=[m.lot,m.to,m.originLot].filter(Boolean);
 const label=names.map(id=>lot(id)?.name||id).join(' → ')||'Inventario general';
 const dateText=displayDate(m.date)+(m.type==='compra'&&['inicio','engorde'].includes(m.item)?m.receivedAt?' · '+new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'}).format(new Date(m.receivedAt))+(m.receivedAtEstimated?' (estimada)':''):' · Hora pendiente':'');
 const values=m.type==='alimentacion'?info.physical.map(p=>f50Line('Producto físico · '+(p.item==='inicio'?'Iniciación':p.item==='engorde'?'Engorde':p.item),feedWeight(p.qty))).join(''):f50Line(info.product,inventoryQuantity(m.item,m.qty));
 const stage=info.stage?'<small>Etapa productiva: '+safe(info.stage)+'</small>':'';
 const meals=details&&m.mealRecords?f50Detail('Horarios y producto suministrado',Object.values(m.mealRecords).sort((a,b)=>a.hour-b.hour).map(r=>f50Line(timeLabel(r.hour)+' · '+feedName(r.item||m.item),gramText(r.grams))).join('')):'';
 return '<article class="record-card f50-record" data-f50-move="'+safe(m.id)+'" data-f50-row data-f50-lots="'+safe(names.map(encodeURIComponent).join('|'))+'" data-f50-products="'+safe(info.physical.map(p=>p.item).join('|'))+'" data-f50-date-val="'+safe(m.date)+'"><div class="f50-record-head"><b>'+safe(dateText)+'</b><span class="f50-chip f50-neutral">'+safe(type)+'</span></div><div class="f50-record-meta"><span>'+safe(label)+'</span>'+stage+(m.estimated?'<small>Estimado</small>':'')+'</div>'+values+meals+'<div class="f50-record-actions">'+(['compra','uso','alimentacion','muerte'].includes(m.type)?editBtn('move',m.id):'')+'</div></article>';
}
function f50Text(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function f50History(key,markup,opts={}){
 const ctx=f50Selected(),state=f50Histories[key]||{q:'',lot:opts.lots===false?'':ctx,product:'',date:'',page:0};
 f50Histories[key]=state;
 const lotFilter=opts.lots!==false&&db.lots.length?'<label>Lote<select data-f50-lot-filter onchange="f50Filter(this,true)"><option value="">Todos</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'"'+(state.lot===l.id?' selected':'')+'>'+safe(l.name)+'</option>').join('')+'</select></label>':'';
 const product=opts.products?'<label>Producto<select data-f50-product onchange="f50Filter(this,true)"><option value="">Todos</option>'+[['inicio','Iniciación'],['engorde','Engorde'],['bolsa_grande','Bolsas grandes'],['bolsa_visceras','Bolsas vísceras']].map(([k,l])=>'<option value="'+k+'"'+(state.product===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label>':'';
 return '<div class="f50-history" data-f50-history="'+safe(key)+'"><div class="f50-filter"><label>Buscar registro<input type="search" data-f50-query value="'+safe(state.q)+'" placeholder="Nombre, ID, concepto" oninput="f50Filter(this,true)"></label>'+lotFilter+product+(opts.date===false?'':'<label>Fecha exacta<input type="date" data-f50-date value="'+safe(state.date)+'" onchange="f50Filter(this,true)"></label>')+'</div><div class="f50-list">'+(markup||'<p class="hint">No hay registros.</p>')+'</div><p data-f50-empty class="hint" hidden>Sin coincidencias. Cambia los filtros para ver otros registros.</p><div class="f50-page-controls"><button type="button" class="btn secondary" data-f50-prev onclick="f50Page(this,-1)">Anterior</button><span data-f50-count aria-live="polite"></span><button type="button" class="btn secondary" data-f50-next onclick="f50Page(this,1)">Siguiente</button></div></div>';
}
function f50Filter(el,reset=false){
 const root=el.matches('[data-f50-history]')?el:el.closest('[data-f50-history]');if(!root)return;
 const state=f50Histories[root.dataset.f50History]||{};
 const query=root.querySelector('[data-f50-query]')?.value||'',lotFilter=root.querySelector('[data-f50-lot-filter]')?.value||'',product=root.querySelector('[data-f50-product]')?.value||'',day=root.querySelector('[data-f50-date]')?.value||'';
 Object.assign(state,{q:query,lot:lotFilter,product,date:day});if(reset)state.page=0;
 const rows=[...root.querySelectorAll(':scope > .f50-list > [data-f50-row]')];
 const matches=rows.filter(e=>(!query||f50Text(e.textContent+' '+(e.dataset.f50Move||'')).includes(f50Text(query)))&&(!lotFilter||String(e.dataset.f50Lots||'').split('|').includes(encodeURIComponent(lotFilter)))&&(!product||String(e.dataset.f50Products||'').split('|').includes(product))&&(!day||e.dataset.f50DateVal===day));
 const size=8,max=Math.max(0,Math.ceil(matches.length/size)-1);state.page=Math.max(0,Math.min(state.page||0,max));const visible=new Set(matches.slice(state.page*size,(state.page+1)*size));
 for(const row of rows){const hide=!visible.has(row);row.hidden=hide;row.classList.toggle('f50-hide-record',hide);}
 root.querySelector('[data-f50-prev]').disabled=state.page===0;root.querySelector('[data-f50-next]').disabled=state.page>=max;root.querySelector('[data-f50-count]').textContent=matches.length?(state.page*size+1)+'–'+Math.min((state.page+1)*size,matches.length)+' de '+matches.length:'0 registros';root.querySelector('[data-f50-empty]').hidden=matches.length>0||rows.length===0;f50Histories[root.dataset.f50History]=state;
}
function f50Page(el,delta){const root=el.closest('[data-f50-history]');f50Histories[root.dataset.f50History].page+=delta;f50Filter(el);}
function f50Init(root){
 const lid=f50Selected();
 if(lid)for(const form of root.querySelectorAll('form[data-action]')){
  const control=form.elements.namedItem('lot');if(control?.tagName==='SELECT'&&[...control.options].some(o=>o.value===lid))control.value=lid;
  const origin=form.elements.namedItem('originLot');if(origin?.tagName==='SELECT'&&[...origin.options].some(o=>o.value===lid))origin.value=lid;
 }
 for(const h of root.querySelectorAll('[data-f50-history]'))f50Filter(h);
}
function f50StageCompact(l,item,f){
 const st=stageData145(l,item,f),other=item==='inicio'?'engorde':'inicio',name=item==='inicio'?'Iniciación':'Engorde',all=st.logged+st.future+st.past;
 const pct=all?Math.max(0,Math.min(100,st.logged/all*100)):0;
 return '<div class="f50-stage" data-stage="'+item+'"><div class="f50-stage-head"><b>'+name+'</b><span class="f50-chip f50-'+(st.past?'warning':st.tone==='ok'?'ok':'info')+'">'+safe(st.state)+'</span></div><div class="f50-progress" role="progressbar" aria-valuenow="'+Math.round(pct)+'" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso de consumo registrado"><span style="width:'+pct+'%"></span></div><div class="f50-kpis">'+f50Kpi('Suministrado (etapa)',gramText(st.logged))+f50Kpi('Falta consumir · futuro',gramText(st.future))+'</div>'+(st.past?f50Line('Pendiente de registrar · pasado',gramText(st.past)):'')+(st.used[other]?f50Line('Cubierto con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.used[other])):'')+(st.planned[other]?f50Line('Futuro con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.planned[other])):'')+'</div>';
}
function f50LotSupply(l,f){
 const cross=feedCostLedger().filter(x=>['inicio','engorde'].includes(x.item)&&x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&(x.lot===l.id||x.sourceLot===l.id));
 const groups=new Map();for(const r of cross){const k=JSON.stringify([r.sourceLot,r.lot,r.item]),g=groups.get(k)||{item:r.item,source:r.sourceLot,to:r.lot,grams:0,cents:0,unvalued:false};g.grams+=r.grams;g.cents+=r.cents||0;g.unvalued||=r.cents===null;groups.set(k,g);}
 const future=new Map();for(const r of f.allocations||[]){if(!r.sourceLot||r.sourceLot===r.lot||!['inicio','engorde'].includes(r.item)||(r.lot!==l.id&&r.sourceLot!==l.id))continue;const k=JSON.stringify([r.sourceLot,r.lot,r.item]),g=future.get(k)||{item:r.item,source:r.sourceLot,to:r.lot,grams:0};g.grams+=r.grams;future.set(k,g);}
 const row=g=>f50Line((lot(g.source)?.name||g.source)+' → '+(lot(g.to)?.name||g.to)+' · '+(g.item==='inicio'?'Iniciación':'Engorde'),gramText(g.grams)+(g.cents!==undefined?' · '+money(g.cents/100)+(g.unvalued?' · Parte sin valorar':''):''));
 const balances=crossLotBalances().filter(b=>b.creditor===l.id||b.debtor===l.id);
 return '<section class="f50-overview" data-f50-shared-lot="'+safe(l.id)+'"><h4>Alimento entre lotes</h4><small>Consumos físicos registrados · origen → consumidor</small>'+([...groups.values()].map(row).join('')||'<p class="minor">Sin consumos cruzados registrados.</p>')+'<small>Cobertura prevista · no es consumo registrado</small>'+([...future.values()].map(row).join('')||'<p class="minor">Sin asignaciones previstas de otro lote.</p>')+(balances.length?'<small>Saldo interno pendiente</small>'+balances.map(b=>f50Line((lot(b.debtor)?.name||b.debtor)+' → '+(lot(b.creditor)?.name||b.creditor),money(b.cents/100))).join(''):'')+f50Link(l.id,'finanzas','compensaciones','Compensaciones y detalle')+'</section>';
}
function f50LotActions(l){return '<div class="f50-action-grid">'+[['guia','','Alimentación'],['consumos','registro','Registrar consumo'],['inventario','plan','Abastecimiento'],['ambiente','','Ambiente'],['beneficio','','Beneficio'],['ventas','historial','Ventas'],['tratamientos','','Sanidad'],['lotes','mortalidad','Mortalidad']].map(([route,tab,name])=>f50Link(l.id,route,tab,name)).join('')+'</div>';}
'''
replace('const views={inicio:',helper+'\nconst views={inicio:')
# contextual state & selection on render, leave original forms hooks intact
replace("$('#view').innerHTML=views[page]();","$('#view').innerHTML=(['lotes','guia','ambiente','consumos','inventario','beneficio','ventas','tratamientos','finanzas'].includes(page)?f50Context():'')+views[page]();f50Init($('#view'));")
replace("function navPos(){return {page,tab:activeTab,scroll:window.scrollY||0}}","function navPos(){return {page,tab:activeTab,scroll:window.scrollY||0,lotContext:f50ContextLot}}")
replace("function navigateRecord(dest,tab=''){if(!leaveEditor())return;const old=navPos();if(old.page===dest&&(!tab||tab===old.tab)){document.body.classList.remove('menu-open');return}navStack.push(old);", "function navigateRecord(dest,tab='',lotContext=undefined){if(!leaveEditor())return;const old=navPos(),nextLot=lotContext===undefined?(dest===page?f50ContextLot:''):lotContext;if(old.page===dest&&(!tab||tab===old.tab)&&nextLot===f50ContextLot){document.body.classList.remove('menu-open');return}navStack.push(old);f50ContextLot=nextLot;f50Histories={};")
replace("page=last.page;activeTab=last.tab;document.body.classList", "page=last.page;activeTab=last.tab;f50ContextLot=last.lotContext||'';f50Histories={};document.body.classList")
replace("else if(page!=='inicio'){page='inicio';activeTab='';render();", "else if(page!=='inicio'){page='inicio';activeTab='';f50ContextLot='';f50Histories={};render();")
# Correct physical feed labels globally in both old detail and inventory.
replace("const recordHtml=records.map(m=>`<div class=\"record-card lot-history-item\"><div><b>${displayDate(m.date)}</b><br><span>${safe(({alimentacion:'Alimentación',muerte:'Mortalidad',beneficio:'Beneficio',traslado:'Traslado',uso:'Uso de insumo'})[m.type]||m.type)} · ${safe(m.type==='alimentacion'?lotCostLabel(m.item):m.item||'')}</span></div><strong>${m.type==='alimentacion'?gramText(Math.round(m.qty*1000)):num(m.qty)}</strong>${m.type==='alimentacion'||m.type==='muerte'?editBtn('move',m.id):''}</div>`).join('');","const recordHtml=f50History('lote-'+l.id,records.map(m=>f50MoveRecord(m)).join(''),{lots:false,products:true});")
# ensure lot details access retained, summary cost and feed reorganized
replace("const cards=db.lots.length?db.lots.map(l=>", "const cards=f50Lots().length?f50Lots().slice().sort((a,b)=>Number(alive(b)>0)-Number(alive(a)>0)).map(l=>")
replace('<article class="lot-card f49-lot-card">','<article class="lot-card f49-lot-card f50-lot-card" data-f50-lot="${safe(l.id)}">')
replace("${lotCostBanner(l,ledger)}${stageOverview145(l,forecast)}<div class=\"actions\"><button class=\"btn secondary\" type=\"button\" onclick=\"goTab('lotes','mortalidad')\">Mortalidad</button></div>","${['inicio','engorde'].map(item=>f50StageCompact(l,item,forecast)).join('')}${lotCostBanner(l,ledger)}${f50Line('Costo por libra · '+(lotProduction(l.id).complete?'final':'provisional'),lotProduction(l.id).perLb===null?'Sin beneficio':money(lotProduction(l.id).perLb))}${f50LotActions(l)}${f50Detail('Alimento utilizado entre lotes',f50LotSupply(l,forecast))}")
# Actual inventory history, no substring of giant function and no duplicate whole inventory.
old=s[s.index('function viewInventario(){'):s.index('\nfunction labelQR')]
# retain original inventory purchase/use forms exactly
a=old.index('<div class="two section">')
b=old.index('<div class="card section"><h2>Movimientos de inventario')
forms=old[a:b]
assert forms.endswith('</div>')
new='function viewInventario(){return `'+forms+'`+sectionR2("Movimientos de inventario",f50History("inventario",db.moves.filter(m=>["compra","uso","alimentacion"].includes(m.type)).slice().reverse().map(m=>f50MoveRecord(m)).join(""),{products:true}));}'
replace(old,new)
# Retain form exactly, but show gaps before historical list and filter by product.
old=s[s.index('function viewFeedLedger(){'):s.index('\n',s.index('function viewFeedLedger(){'))]
a=old.index('${db.moves.filter')
base=old[:a]+'\x24{f50History("consumos",db.moves.filter(m=>m.type==="alimentacion").slice().reverse().map(m=>f50MoveRecord(m)).join(""),{products:true})}</div>`}'
replace(old,base)
# stock snapshot at top; controls below for both products. Preserve stock formulas and actions.
old=s[s.index('function inventoryR2(){'):s.index('\nfunction accountsR2')]
replace(old,old.replace("()=>['inicio','engorde'].map(item=>sectionR2(", "()=>f50StockOverview()+['inicio','engorde'].map(item=>sectionR2(",1).replace("return (db.lots.some(l=>alive(l)>0)?sectionR2('Cambio de alimento por lote',allStageTransitions(f)):'')", "return f50StockOverview()+(db.lots.some(l=>alive(l)>0)?f50Detail('Cambio de alimento por lote',allStageTransitions(f),'card'):'')").replace("+stockCountHistory()+viewAllocations()+loanPanel()+forecastWarnings();", "+stockCountHistory()+viewAllocations()+f50Lots().map(l=>f50LotSupply(l,f)).join('')+loanPanel()+forecastWarnings();").replace("()=>{const full=viewInventario();const index=full.indexOf('<div class=\"two section\">');return duplicateFeedPanel()+(index>=0?full.slice(index):full);}", "()=>duplicateFeedPanel()+viewInventario()").replace("(!activeTab||['existencias','plan'].includes(activeTab))?transition:transition?", "(transition?").replace("</details>':'');}", "</details>':''));}"))
# stock overview definition before inventory
replace('function inventoryR2(){','''function f50StockOverview(){return '<section class="card f50-overview f50-stock-overview"><h2 class="f49-section-heading">Alimento disponible en finca</h2><div class="f50-kpis">'+['inicio','engorde'].map(item=>'<div class="f50-kpi" data-f50-stock="'+item+'"><small>'+(item==='inicio'?'Iniciación':'Engorde')+' · existencias</small><b class="'+(stock(item)<0?'shortage':'')+'">'+feedWeight(stock(item))+'</b><small>Disponible para raciones: '+gramText(Math.max(0,stockForAuto(item,Date.now())))+'</small></div>').join('')+'</div><small>Existencias compartidas; la asignación prevista no es una reserva física.</small></section>';}
function inventoryR2(){''')
# Compact user-facing summary; preserve complete calculations and detailed panels.
old=s[s.index('function consumptionR2(){'):s.index('\n',s.index('function consumptionR2(){'))]
replace(old,"""function consumptionR2(){return tabsR2([['resumen','Por lote',()=>{const f=supplyForecast();return f50Lots().map(l=>sectionR2(safe(l.name)+' · '+alive(l)+' aves','<p class="minor">Edad: '+days(l.birth)+' días</p>'+['inicio','engorde'].map(item=>f50StageCompact(l,item,f)).join('')+f50Detail('Consumo detallado por etapa', ['inicio','engorde'].map(item=>stageCardR4(l,item,f)).join(''))+f50Detail('Abastecimiento de este lote',productSupply145(l,f))+f50Detail('Alimento entre lotes',f50LotSupply(l,f))+f50Link(l.id,'consumos','registro','Registro del lote'),'f49-consumption-lot')).join('')||sectionR2('Consumos','Sin lotes registrados');}],['registro','Registro e historial',()=>f50Lots().map(l=>rebuildCaption(l)).join('')+f50Detail('Raciones pendientes y conciliación',viewFeedGaps(),'card')+viewFeedLedger()]]);}""")
# Ensure visual separation regardless stylesheet, preserve source label/quantity exactly.
replace("'\"><span>Por abastecer · este producto y lote</span><b>'+redQty(deficit)", "'\"><span>Por abastecer · este producto y lote</span> <b>'+redQty(deficit)")
# Context: guide, environment + simplify environment detail.
replace("function guideR2(){return db.lots.filter", "function guideR2(){return f50Lots().filter")
replace("function viewAmbiente(){return weatherPanel()+db.lots.filter", "function viewAmbiente(){return weatherPanel()+f50Lots().filter")
replace("${envPanel(l)}", "${envPanel(l)}") if False else None
replace("${p.nightMin<p.lo?", "${p.nightMin<p.lo?") if False else None
replace("${ambientDrawing(p,d)}<p><b>Cortinas", "<details class=\"f50-details\"><summary>Diagrama de ventilación</summary>${ambientDrawing(p,d)}</details><p><b>Cortinas")
# sale history and settled dispatch, exact accounting untouched.
a=s.index('function viewDispatch(){');b=s.index('\nfunction saleNew149',a)
old=s[a:b]
new=r'''
function f50SettledDispatch(s){return Number.isFinite(s.receivedGrams)&&s.receivedGrams>0&&(s.unit==='kg'||db.reservations.some(r=>r.status==='settled'&&r.sale===s.id));}
function f50SaleRecord(s,dispatch=false){
 const bs=saleBirds(s).filter(Boolean),lid=[...new Set(bs.map(b=>b.lot))],costs=bs.map(b=>birdProduction(b)),known=costs.length>0&&costs.every(x=>x!==null),weight=s.receivedGrams||s.shippedGrams||bs.reduce((n,b)=>n+grams(b),0),balance=Math.max(0,Math.round((s.total-spent(s))*100)/100);
 const priceLabel=s.unit==='kg'?'Precio de venta / kg':'Precio de venta / libra';
 const ownCost=known&&bs.length===1?f50Line('Costo del pollo entero',money(costs[0]))+f50Line('Costo de producción / libra',grams(bs[0])?money(costs[0]*500/grams(bs[0])):'—'):known?f50Line('Costo de producción del grupo',money(costs.reduce((a,b)=>a+b,0))):'';
 const provisional=known&&!bs.every(b=>lotProduction(b.lot).complete)?'<small>Costo provisional</small>':'';
 return '<article class="record-card f50-record" data-f50-row data-f50-sale="'+safe(s.id)+'"'+(dispatch?' data-f50-dispatch="'+safe(s.id)+'"':'')+' data-f50-lots="'+safe(lid.map(encodeURIComponent).join('|'))+'" data-f50-date-val="'+safe(s.date)+'"><div class="f50-record-head"><b>'+safe(s.code||'Venta')+'</b><span class="f50-chip f50-'+(balance?'warning':'ok')+'">'+(balance?'Por cobrar':'Registrada')+'</span></div><div class="f50-record-meta"><span>'+safe(displayDate(s.date))+' · '+safe(db.clients.find(c=>c.id===s.client)?.name||'Ocasional')+'</span><small>'+safe(lid.map(id=>lot(id)?.name||id).join(' · '))+'</small></div>'+f50Line(dispatch?'Peso recibido':'Peso vendido',weight?dispatchWeight(weight):'Sin peso registrado')+f50Line(priceLabel,Number.isFinite(s.price)?money(s.price):'No disponible')+f50Line('Total de venta',money(s.total))+f50Line('Saldo pendiente',money(balance))+f50Detail('Costo, cobro y trazabilidad',(dispatch?f50Line('Peso de finca',dispatchWeight(s.shippedGrams))+f50Line('Diferencia (kg)',num((s.shippedGrams-s.receivedGrams)/1000))+f50Line('Valor calculado',money(s.exact??s.total))+f50Line('Ajuste efectivo',money(s.rounding||0)):'')+ownCost+provisional+f50Line('Pago',safe(({nequi:'Nequi',efectivo:'Efectivo',credito:'Crédito'})[s.method]||s.method))+f50Line('Vence',s.dueDate?displayDate(safe(s.dueDate)):'—'))+'<div class="f50-record-actions">'+editBtn('sale',s.id)+'</div></article>';
}
function viewDispatch(){
 const pending=db.reservations.filter(r=>['pending','dispatched'].includes(r.status));
 const held=pending.filter(r=>r.status==='pending'),sent=pending.filter(r=>r.status==='dispatched');
 return '<div class="card section"><h2>Despachos pendientes</h2>'+
 (pending.map(r=>'<article class="record-card f50-record" data-f50-dispatch="'+safe(r.id)+'"><div class="f50-record-head"><b>'+safe(r.code)+'</b><span class="f50-chip f50-warning">'+safe(reservationLabel(r))+'</span></div><div class="f50-record-meta">'+safe(db.clients.find(c=>c.id===r.client)?.name||'')+' · '+dispatchWeight(r.shippedGrams)+'</div>'+editBtn('reservation',r.id)+'</article>').join('')||'<p>Sin despachos pendientes.</p>')+'</div>'+
 (sent.length||held.length?f50Detail('Operaciones de despacho',(sent.length?form('Liquidar por peso recibido',choose('reservation','Despacho',sent.map(r=>[r.id,r.code]))+field('kg','Peso recibido (kg)','number','min="0.001" step="0.001"')+field('price','Precio por kilo (COP)','number','min="1" step="1"')+choose('method','Forma de pago',[['credito','Crédito'],['nequi','Nequi'],['efectivo','Efectivo']])+dueField(),'liquidar'):'')+(held.length?form('Marcar como despachado',choose('reservation','Apartado',held.map(r=>[r.id,r.code])),'despachar')+form('Cancelar apartado',choose('reservation','Apartado',held.map(r=>[r.id,r.code])),'cancelar-apartado'):''),'card'):'')+
 '<div class="card section"><h2>Despachos liquidados</h2>'+f50History('despachos',db.sales.filter(f50SettledDispatch).slice().reverse().map(s=>f50SaleRecord(s,true)).join(''))+'</div>';
}
'''
replace(old,new.rstrip())
old=s[s.index('function saleHistory149(){'):s.index('\n',s.index('function saleHistory149(){'))]
replace(old,"""function saleHistory149(){return '<div class="f49-sale-history"><section class="card f50-overview"><h2 class="f49-section-heading">Ventas</h2><div class="f50-kpis">'+f50Kpi('Facturado',money(db.sales.reduce((n,s)=>n+Number(s.total||0),0)))+f50Kpi('Cartera',money(receivable()))+f50Kpi('Despachos pendientes',num(db.reservations.filter(r=>['pending','dispatched'].includes(r.status)).length))+'</div><button class="btn" type="button" onclick="goTab(&quot;ventas&quot;,&quot;nueva&quot;)">Nueva venta</button></section><div class="card section f49-sale-ledger"><h2 class="f49-section-heading">Historial de ventas directas</h2>'+f50History('ventas',db.sales.filter(s=>!f50SettledDispatch(s)).slice().reverse().map(s=>f50SaleRecord(s)).join(''))+'</div>'+viewDispatch()+'</div>';}""")
# Show costs on the picker, no price mutation.
replace("const birds=available();return `<div class=\"f49-sale-new\">","const birds=available();return `<div class=\"f49-sale-new\">")
replace("${safe(lot(b.lot)?.name||'')} · Beneficio: ${displayDate(safe(b.date||'Sin fecha'))}</span>","${safe(lot(b.lot)?.name||'')} · Beneficio: ${displayDate(safe(b.date||'Sin fecha'))}<small>Costo del pollo entero: ${birdProduction(b)===null?'Sin costo':money(birdProduction(b))} · Costo de producción / libra: ${birdProduction(b)===null||!grams(b)?'—':money(birdProduction(b)*500/grams(b))}${lotProduction(b.lot).complete?'':' · Provisional'}</small></span>")
# Contextual cross-lot report: retain all balances/actions and distinguish actual+planned.
replace("const rows=feedCostLedger().filter(x=>x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&['inicio','engorde'].includes(x.item));const balances=crossLotBalances();","const rows=feedCostLedger().filter(x=>x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&['inicio','engorde'].includes(x.item));const balances=crossLotBalances();")
replace("+table(['Lote acreedor','Lote deudor','Saldo interno'],balances.map", "+(f50Selected()?f50LotSupply(lot(f50Selected()),supplyForecast()):'')+table(['Lote acreedor','Lote deudor','Saldo interno'],balances.map")
replace("table(['Origen','Consumidor','Cantidad','Costo'],rows.map(x=>[safe(lot(x.sourceLot)?.name||x.sourceLot),safe(lot(x.lot)?.name||x.lot),gramText(x.grams)", "table(['Origen','Consumidor','Producto físico','Cantidad','Costo'],rows.map(x=>[safe(lot(x.sourceLot)?.name||x.sourceLot),safe(lot(x.lot)?.name||x.lot),safe(feedName(x.item)),gramText(x.grams)")
# improve occupational display, summary over forms; preserve originals.
replace("return create+sectionR2('Resumen por lote',totals||'Sin lotes registrados')+history;","return sectionR2('Resumen por lote',totals||'Sin lotes registrados')+create+history;")
# Render version label (native version manifest & service worker separately by auditor).
replace('<h2 class="f49-section-heading">Android 1.49.0</h2>','<h2 class="f49-section-heading">Android 1.50.0</h2>')

# Second pass: stronger scoping, collapse controls not metrics, contextual actions without financial assignment.
replace("const origin=form.elements.namedItem('originLot');if(origin?.tagName==='SELECT'&&[...origin.options].some(o=>o.value===lid))origin.value=lid;", "// A selected lot is a consultation context, never an implicit purchase attribution.")
replace("if(m.type!=='alimentacion')return {product:feedNameForPurchase(m.item),physical:[{item:m.item,qty:m.qty}],stage:''};", "if(m.type!=='alimentacion')return {product:feedNameForPurchase(m.item||'')||(m.type==='muerte'||m.type==='traslado'||m.type==='beneficio'?'Aves':'Cantidad'),physical:[{item:m.item||'',qty:m.qty}],stage:''};")
replace("const values=m.type==='alimentacion'?info.physical.map", "const values=m.type==='alimentacion'?f50Line('Total de ración registrada',feedWeight(m.qty))+info.physical.map")
replace("function saleNew149(){const birds=available();", "function saleNew149(){const birds=available().filter(b=>!f50Selected()||b.lot===f50Selected());")
replace("const ownCost=known&&bs.length===1?", "const ownCost=known&&bs.length===1?")
replace("+f50Line('Saldo pendiente',money(balance))+f50Detail('Costo, cobro y trazabilidad',", "+f50Line('Saldo pendiente',money(balance))+ownCost+provisional+f50Detail('Cobro y trazabilidad',")
replace(":'')+ownCost+provisional+f50Line('Pago',", ":'')+f50Line('Pago',")
# A product control card no longer repeats the initial overall stock values.
start=s.index('function inventoryR2(){')
end=s.index('\nfunction accountsR2',start)
old=s[start:end]
a=old.index("()=>f50StockOverview()+['inicio','engorde'].map(item=>sectionR2(")
b=old.index("+stockCountHistory()+sectionR2('Empaques'",a)
new="""()=>f50StockOverview()+transitionPanel+['inicio','engorde'].map(item=>f50Detail('Gestionar '+(item==='inicio'?'iniciación':'engorde'),rowsR2([['Última compra',lastFeedUnitCost(item)]])+packagePanel(item)+stockCountPanel(item)+f50Detail('Movimientos acumulados',rowsR2([['Entradas',feedWeight(db.moves.filter(m=>m.type==='compra'&&m.item===item).reduce((a,m)=>a+Number(m.qty),0))],['Consumo',feedWeight(feedUsed(item))]])),'card f49-inventory-product f49-product-'+item)).join('')"""
upd=old[:a]+new+old[b:]
upd=upd.replace(".join('');return tabsR2([['existencias'",".join('');const transitionPanel=transition?f50Detail('Transición de alimento por lote',transition,'card'):'';return tabsR2([['existencias'",1)
upd=upd.replace("return f50StockOverview()+(db.lots.some","return f50StockOverview()+transitionPanel+(db.lots.some",1)
upd=upd.replace("(transition?'<details class=\"card f49-settings-panel\"><summary>Transición de alimento por lote</summary>'+transition+'</details>':''));}","(!activeTab||['existencias','plan'].includes(activeTab))?'':transitionPanel);}")
assert upd!=old and 'const transitionPanel=' in upd
replace(old,upd)
# Contextual sales selection, and stable group association in benefit.
old=s[s.index('function viewBeneficio(){'):s.index('\nfunction prepareBenefit')]
# Keep benefit form field names, and same edit controls; compact history as unified rows instead of dual table.
a=old.index('return `<div class="card f49-harvest-stock"')
b=old.index('+notice140()')
old=old.replace("function viewBeneficio(){return", "function viewBeneficio(){const lid=f50Selected();return",1)
old=old.replace("${available().length} pollos", "${available().filter(b=>!lid||b.lot===lid).length} pollos")
old=old.replace("db.lots.filter(l=>alive(l)>0).map(harvestPanel).join('')", "f50Detail('Programación de beneficio',f50Lots().filter(l=>alive(l)>0).map(harvestPanel).join('')||'<p class=\"hint\">Sin lotes activos.</p>','card')")
# extract form wrapper as original string and focus primary action vs history.
old=old.replace("+`<div class=\"two\"><div class=\"card f49-form-card\">", "+f50Detail('Registrar beneficio por grupo',`<div class=\"two\"><div class=\"card f49-form-card\">")
old=old.replace("</form></div></div><div class=\"card section\"><h2>Pollos beneficiados</h2>${table(", "</form></div></div>`,'card')+`<div class=\"card section\"><h2>Pollos beneficiados</h2>${table(")
old=old.replace("db.birds.map(b=>[safe(b.code)", "db.birds.filter(b=>!lid||b.lot===lid).map(b=>[safe(b.code)")
old=old.replace("+viewLabels()}", "+f50Detail('Etiquetas y códigos QR',viewLabels(),'card')}")
start=s.index('function viewBeneficio(){');end=s.index('\nfunction prepareBenefit',start)
replace(s[start:end],old)
# Make operator route preserve chosen lot and return to it after navigation.
replace("const totals=db.lots.map(l=>`<div class=\"record-card\"><b>", "const totals=f50Lots().map(l=>`<div class=\"record-card\"><b>")
replace("const records=db.moves.filter(m=>m.type==='muerte').slice().sort", "const records=db.moves.filter(m=>m.type==='muerte'&&(!f50Selected()||m.lot===f50Selected())).slice().sort")
replace("const rows=db.treatments.slice().reverse().map(t=>[safe(lot(t.lot)?.name||''),", "const rows=db.treatments.filter(t=>!f50Selected()||t.lot===f50Selected()).slice().reverse().map(t=>[safe(lot(t.lot)?.name||''),")
# In-scope lot coverage first; all existing global forecast data remains accessible.
replace("for(const lid of Object.keys(f.budget.lots))for(const item", "for(const lid of Object.keys(f.budget.lots).filter(id=>!f50Selected()||id===f50Selected()))for(const item")
replace("f50Link(l.id,'finanzas','compensaciones','Compensaciones y detalle')+'</section>'", "(page==='finanzas'?'':f50Link(l.id,'finanzas','compensaciones','Compensaciones y detalle'))+'</section>'")
# Replace global route header context selector for unrelated tab content with context label only.
replace("return '<div class=\"card f50-context\"><label>", "return '<div class=\"card f50-context\"><label>") if False else None


# Transversal: summaries first, preserved transaction controls inside details, uniform filtered records.
replace("function f50History(key,markup,opts={}){", """function f50PurchaseRow(m){return '<div data-f50-row data-f50-move="'+safe(m.id)+'" data-f50-lots="'+safe([m.originLot,...(m.allocations||[]).map(a=>a.lot)].filter(Boolean).map(encodeURIComponent).join('|'))+'" data-f50-products="'+safe(m.item)+'" data-f50-date-val="'+safe(m.date)+'">'+card141(m)+'</div>';}
function f50History(key,markup,opts={}){""")
replace("rows.map(card141).join(''))", "f50History('compras',rows.map(f50PurchaseRow).join(''),{products:true}))")
replace("+(pendingPurchases().map(card141).join('')||'Al día')+viewPurchasePayment()", "+(pendingPurchases().length?f50History('obligaciones',pendingPurchases().map(f50PurchaseRow).join(''),{products:true}):'Al día')+(pendingPurchases().length?f50Detail('Registrar abono o pago',viewPurchasePayment()):'')")
replace("sectionR2('Compras y gastos registrados',rows.map(card141).join('')||'Sin registros')","sectionR2('Compras y gastos registrados',f50History('gastos',rows.map(f50PurchaseRow).join('')))")
replace("search141(false)+expensePanel132()+feedPurchases135()+purchaseCorrections132()+generalSupplies132()+mergePurchasesPanel132()", "search141(false)+f50Detail('Registrar y consultar gastos',expensePanel132(),'card')+feedPurchases135()+purchaseCorrections132()+f50Detail('Insumos y equipos',generalSupplies132(),'card')+mergePurchasesPanel132()")
# Cash/method accounts: retain every movement and editing, with pagination.
old=s[s.index('function accountsR2('):s.index('\nfunction obligationsR2')]
a=old.index("+table(['Fecha','Concepto','Medio','Movimiento','']")
b=old.index(",'f49-finance-balance');",a)
new="""+f50History('caja-'+(method||'todos'),list.map(p=>'<article class="record-card f50-record" data-f50-row data-f50-date-val="'+safe(p.date)+'"><div class="f50-record-head"><b>'+displayDate(safe(p.date))+'</b><span class="f50-chip f50-info">'+safe(p.method)+'</span></div><div class="f50-record-meta">'+safe(p.note||'Movimiento')+'</div>'+f50Line('Movimiento',(['cobro','reintegro'].includes(p.kind)?'+':'−')+money(p.amount)+(p.rounding?' · Ajuste '+money(p.rounding):''))+editBtn('payment',p.id)+'</article>').join(''),{lots:false})"""
replace(old,old[:a]+new+old[b:])
# Client records use same shared component in both routes, search/pagination instead of all rows.
replace("${db.clients.length?'<label>Buscar por nombre o teléfono<input type=\"search\" oninput=\"search137(this)\"></label>':''}${db.clients.map(c=>", "${f50History('clientes',db.clients.map(c=>")
replace('<article class="record-card f49-client-card">', '<article class="record-card f49-client-card f50-record" data-f50-row>')
replace("}).join('')||'<p class=\"hint f49-empty\">No hay clientes registrados.</p>'}</div><details class=\"card f49-create-panel\" data-create=\"cliente\">", "}).join(''),{lots:false,date:false})}</div><details class=\"card f49-create-panel\" data-create=\"cliente\">")
# Corrals: existing status summary first; administrative actions collapsed.
replace("(unassigned.length?'<p class=\"status-warn\">'+unassigned.length+' lote(s) pendiente(s) de asignar</p>'+form('Asignar corral'", "(unassigned.length?'<p class=\"status-warn\">'+unassigned.length+' lote(s) pendiente(s) de asignar</p>'+form('Asignar corral'")
replace("form('Confirmar limpieza y desinfección',choose('corral','Corral',[['1','Corral 01'],['2','Corral 02']]),'corral-ready')+'</div>'", "f50Detail('Confirmar limpieza y desinfección',form('Confirmar limpieza y desinfección',choose('corral','Corral',[['1','Corral 01'],['2','Corral 02']]),'corral-ready'))+'</div>'")
replace("['programacion','Programación',()=>receiptForecastPanel()+db.lots.filter(l=>alive(l)>0||l.orderBookedFor).map(l=>sectionR2(safe(l.name),planPanel(l))).join('')]", "['programacion','Programación',()=>receiptForecastPanel()+f50Lots().filter(l=>alive(l)>0||l.orderBookedFor).map(l=>sectionR2(safe(l.name),f50Detail('Pedido, salida y confirmación',planPanel(l)))).join('')]")
# Reference and configuration already structured; separate initial-balance editing behind intentional action.
replace("sectionR2('Saldos iniciales',`<form data-action=\"saldos\">", "sectionR2('Saldos iniciales','<p class=\"minor\">Estos valores son la base histórica de caja, no los saldos vivos. Modifícalos solo al corregir el registro original.</p>'+f50Detail('Modificar saldos iniciales',`<form data-action=\"saldos\">")
replace("<button class=\"btn\">Guardar cambios</button></form>`)],['historial','Historial'", "<button class=\"btn\">Guardar cambios</button></form>`))],['historial','Historial'")
# Cost overview by selected lot with detail and provenance, avoiding unrelated repeated rows.
replace("table(['Lote','Costo registrado','Sin valorar'],db.lots.map(l=>", "table(['Lote','Costo registrado','Sin valorar'],f50Lots().map(l=>")
replace("costs.map(x=>[x.date,safe(lot(x.lot)?.name||'Sin lote'),", "costs.filter(x=>!f50Selected()||x.lot===f50Selected()).map(x=>[x.date,safe(lot(x.lot)?.name||'Sin lote'),")

Path('next50/index.html').write_text(s)
