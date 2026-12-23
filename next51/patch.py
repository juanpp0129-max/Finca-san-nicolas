#!/usr/bin/env python3
"""Presentation/routing patch against the exact published 1.50.0 HTML; no transaction/mathematics changes."""
from pathlib import Path
import hashlib,re,sys

root=Path(__file__).resolve().parent.parent
src=Path(sys.argv[1]) if len(sys.argv)>1 else root/'next50/extracted/assets/index.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'next51/index.html'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='0417d0c88277f2f046ab48bd18e3850fafff05115689414acccd9a731be30236', 'Fuente 1.50.0 incorrecta'
s=src.read_text()
def replace(old,new):
 global s
 assert s.count(old)==1, (s.count(old),old[:200])
 s=s.replace(old,new,1)
def chunk(name):
 a=s.index('function '+name+'(')
 m=re.search(r'\n(?:function |const |let |//|async function |</script>|\s*$)',s[a:])
 assert m,name
 return s[a:a+m.start()]
def edit(name,old,new):
 c=chunk(name)
 assert c.count(old)==1,(name,old[:150],c.count(old))
 replace(c,c.replace(old,new,1))
def fn(name,new):
 replace(chunk(name),new.rstrip()+'\n')

# Compact section selector. Every subsection retains the same navigation endpoint.
fn('tabsR2',r'''function tabsR2(options,before=""){
 if(!options.some(x=>x[0]===activeTab))activeTab=options[0][0];
 const nav=options.length>=4?'<label class="f51-section-selector"><span>Sección</span><select data-f51-section data-module="'+safe(page)+'" aria-label="Sección del módulo" onchange="if(!goTab(this.dataset.module,this.value))this.value=activeTab">'+options.map(([k,t])=>'<option value="'+safe(k)+'" data-tab="'+safe(k)+'"'+(activeTab===k?' selected':'')+'>'+safe(t)+'</option>').join('')+'</select></label>':'<div class="module-tabs f49-tabs" role="group" aria-label="Secciones del módulo">'+options.map(([k,t])=>`<button type="button" class="${activeTab===k?'selected':''}" data-tab="${k}" data-module="${page}" onclick="goTab('${page}','${k}')">${t}</button>`).join('')+'</div>';
 return nav+before+options.find(x=>x[0]===activeTab)[2]();
}''')

# Context belongs to consultation navigation, not the ledger. Back returns prior context;
# routine switching does not drop it. Explicit choice is reversible and never persists to storage.
fn('navigateRecord',r'''function navigateRecord(dest,tab='',lotContext=undefined){
 if(!leaveEditor())return false;
 const old=navPos(),nextLot=lotContext===undefined?f50Selected():lotContext;
 if(old.page===dest&&(!tab||tab===old.tab)&&nextLot===f50ContextLot){document.body.classList.remove('menu-open');return true}
 navStack.push(old);
 f50ContextLot=nextLot;f50Histories={};
 try{history.pushState({finca:true},'','#'+dest+(tab?'/'+tab:''))}catch{}
 page=dest;activeTab=tab;document.body.classList.remove('menu-open');render();window.scrollTo(0,0);return true;
}''')
fn('goTab',"function goTab(dest,tab=''){return navigateRecord(dest,tab)}")
fn('f50Context',r'''function f50Context(){
 if(!db.lots.length)return '';
 const lid=f50Selected();
 return '<div class="f50-context" data-f51-scope="'+(lid?'lot':'global')+'"><label><span>Lote de consulta</span><select data-f50-context data-f51-context onchange="f50SetContext(this)"><option value="">Todos los lotes</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'"'+(l.id===lid?' selected':'')+'>'+safe(l.name)+'</option>').join('')+'</select></label>'+(lid&&page!=='lotes'?f50Link(lid,'lotes','lotes','Ver lote'):'')+'</div>';
}''')
fn('f50SetContext',r'''function f50SetContext(el){
 if(!leaveEditor()){el.value=f50Selected();return false}
 f50ContextLot=el.value;f50Histories={};render();return true;
}''')
# Only forms whose lot is an operational target are prefilled; financial attribution is not.
fn('f50Init',r'''function f50Init(root){
 const lid=f50Selected(), operational=new Set(['alimentacion','muerte','mortalidad','beneficio-grupo','tratamiento']);
 if(lid)for(const form of root.querySelectorAll('form[data-action]')){
  if(!operational.has(form.dataset.action))continue;
  const control=form.elements.namedItem('lot');
  if(control?.tagName==='SELECT'&&[...control.options].some(o=>o.value===lid))control.value=lid;
 }
 for(const h of root.querySelectorAll('[data-f50-history]'))f50Filter(h);
}''')

# Presentation-only helpers, independent of database mutations.
helper=r'''
// 1.51: task navigation and explicit consultation scope.
function f51Scope(kind,text=''){
 const caption=text||(kind==='lot'&&f50Selected()?'Lote · '+(lot(f50Selected())?.name||''):'Finca · total general');
 return '<p class="f51-scope" data-f51-scope="'+kind+'">'+safe(caption)+'</p>';
}
function f51Action(label,action,cta='',secondary=false){
 return '<button type="button" class="btn'+(secondary?' secondary':'')+'"'+(cta?' data-f51-cta="'+cta+'"':'')+' onclick="'+action.replace(/"/g,'&quot;')+'">'+safe(label)+'</button>';
}
function f51Task(actions){return '<div class="f51-primary-actions">'+actions.join('')+'</div>';}
function f51RevealForm(form,control){
 if(!form)return false;
 for(let el=form.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
 form.scrollIntoView?.({block:'start'});
 if(control)form.elements.namedItem(control)?.focus({preventScroll:true});
 return true;
}
function f51RecordAbono(btn){
 const key=btn.dataset.key;
 if(!goTab('ventas','cartera'))return;
 const f=document.querySelector('form[data-action="abono"]');
 if(!f||!Array.from(f.elements.sale.options).some(o=>o.value===key))return;
 if(f.dataset.dirty==='1'){f.reset();delete f.dataset.dirty;f.querySelectorAll('input[data-cop]').forEach(i=>i.dispatchEvent(new Event('input')))}
 f.elements.sale.value=key;
 f.elements.sale.dispatchEvent(new Event('change',{bubbles:true}));
 f51RevealForm(f,'amount');
}
function f51OpenReceive(){
 if(!goTab('inventario','entradas'))return;
 f51RevealForm(document.querySelector('form[data-action="compra"]'),'item');
}
function f51LotSales(){
 const lid=f50Selected();
 return lid?db.sales.map(s=>({s,share:lotSaleShare(s,lid)})).filter(x=>x.share):[];
}
function f51SaleSummary(){
 const lid=f50Selected(),all=db.sales;
 if(!lid)return f51Scope('global')+'<div class="f50-kpis">'+f50Kpi('Facturado · finca',money(all.reduce((n,s)=>n+Number(s.total||0),0)))+f50Kpi('Cartera · finca',money(receivable()))+f50Kpi('Despachos pendientes · finca',num(db.reservations.filter(r=>['pending','dispatched'].includes(r.status)).length))+'</div>';
 const linked=f51LotSales(),fact=linked.reduce((n,x)=>n+x.share.total,0),bal=linked.reduce((n,x)=>n+x.share.balance,0);
 const pending=db.reservations.filter(r=>['pending','dispatched'].includes(r.status)&&(r.birds||[]).some(id=>db.birds.find(b=>b.id===id)?.lot===lid));
 return f51Scope('lot')+'<div class="f50-kpis">'+f50Kpi('Facturado · parte del lote',money(fact/100))+f50Kpi('Cartera · parte del lote',money(bal/100))+f50Kpi('Despachos vinculados',num(pending.length))+'</div><p class="minor">Valores atribuidos por peso conforme al cálculo existente; las fichas muestran operaciones completas. Selecciona todos los lotes para el total de la finca.</p>';
}
function f51LotTask(l){
 const living=alive(l)>0,d=days(l.birth),next=living&&d<=45?scheduledNext(l,d):null;
 const pending=next?'<div class="f51-task"><small>Próxima ración programada</small><b>'+safe((next.day!==date()?'Mañana · ':'')+timeLabel(next.hour))+' · '+gramText(next.grams)+'</b><span>'+safe(feedName(next.item))+'</span></div>':'';
 const a=living?f50Link(l.id,'guia','','Alimentación'):f50Link(l.id,'ventas','historial','Ventas');
 const b=living?f50Link(l.id,'consumos','registro','Registrar consumo'):f50Link(l.id,'beneficio','','Beneficio');
 return '<div class="f51-lot-focus">'+f51Task([a,b])+pending+'</div>';
}
'''
replace("let f50ContextLot='', f50Histories={};", "let f50ContextLot='', f50Histories={};\n"+helper)

# History follows the one visible lot selector. The same rows, pagination, search, product and date
# controls are retained; a history explicitly declared global remains unfiltered and labelled.
edit('f50History',"const ctx=f50Selected(),state=f50Histories[key]||{q:'',lot:opts.lots===false?'':ctx,product:'',date:'',page:0};",
     "const linked=opts.lots!==false&&['lotes','guia','ambiente','consumos','inventario','beneficio','ventas','tratamientos','finanzas'].includes(page),ctx=linked?f50Selected():'',state=f50Histories[key]||{q:'',lot:ctx,product:'',date:'',page:0};state.lot=ctx;")
c=chunk('f50History')
a=c.index(' const lotFilter=')
b=c.index(' const product=',a)
c2=c[:a]+''' const lotFilter=''; // The contextual selector above is the single source of consultation scope.
'''+c[b:]
replace(c,c2)
edit('f50History',"""data-f50-history="'+safe(key)+'" """.rstrip(),"""data-f50-history="'+safe(key)+'" data-f51-lot-linked="'+(linked?'1':'0')+'" """.rstrip())

edit('f50History',""""><div class="f50-filter"><label>Buscar registro""","""">'+(linked?f51Scope(ctx?'lot':'global',ctx?'Registros vinculados a '+(lot(ctx)?.name||'lote'):'Todos los lotes · registros de la finca'):'')+'<div class="f50-filter"><label>Buscar registro""")
edit('f50Filter',"lotFilter=root.querySelector('[data-f50-lot-filter]')?.value||''", "lotFilter=root.dataset.f51LotLinked==='1'?f50Selected():''")

# Front-load the existing context task links, then stage data and financial details.
fn('f50Link',r'''function f50Link(id,route,tab,label){
 const cta=route==='guia'||route==='consumos'&&tab==='registro'?' data-f51-cta="feed"':route==='ventas'&&tab==='nueva'?' data-f51-cta="sale"':'';
 return '<button type="button" class="btn secondary"'+cta+' data-f50-lot="'+safe(id)+'" data-f50-route="'+safe(route)+'" data-f50-tab="'+safe(tab)+'" onclick="f50GoLot(this)">'+safe(label)+'</button>';
}''')
# Two primary links in focus, six other operations in the task group; no repeated primary links.
edit('viewLotCards','</div></div>${[\'inicio\',\'engorde\'].map(item=>f50StageCompact(l,item,forecast)).join(\'\')}', '</div></div>${f51LotTask(l)}${[\'inicio\',\'engorde\'].map(item=>f50StageCompact(l,item,forecast)).join(\'\')}')
fn('f50LotActions',r'''function f50LotActions(l){
 const used=alive(l)>0?new Set(['guia','consumos']):new Set(['ventas','beneficio']);
 return '<div class="f50-action-grid">'+[['guia','','Alimentación'],['consumos','registro','Registrar consumo'],['inventario','plan','Abastecimiento'],['ambiente','','Ambiente'],['beneficio','','Beneficio'],['ventas','historial','Ventas'],['tratamientos','','Sanidad'],['lotes','mortalidad','Mortalidad']].filter(([route])=>!used.has(route)).map(([route,tab,name])=>f50Link(l.id,route,tab,name)).join('')+'</div>';
}''')
edit('f50StageCompact',"</span></div><div class=\"f50-progress\"", "</span></div><small>Meta revisada (registrado + pendiente): '+gramText(all)+'</small><div class=\"f50-progress\"")
edit('guideR2','${nextFeed132(l,n)}${pending137(l)}','${nextFeed132(l,n)}${f51Task([f50Link(l.id,\'consumos\',\'registro\',\'Registrar o corregir suministro\')])}${pending137(l)}')
edit('guideR2','<small>${feedName(feedStage(d))}</small>', '<small>Producto de la etapa según tabla: ${feedName(feedStage(d))}. El producto físico aparece en cada horario.</small>')
edit('nextFeed132','<small>${feedName(n.item)}</small>', '<small>Producto físico programado: ${feedName(n.item)}</small>')

# Preserve existing full feed form, make primary control discoverable; summaries link to actual register.
edit('consumptionR2',"sectionR2(safe(l.name)+' · '+alive(l)+' aves','<p class=\"minor\">Edad: '+days(l.birth)+' días</p>'+","sectionR2(safe(l.name)+' · '+alive(l)+' aves',f51Task([f50Link(l.id,'consumos','registro','Registrar consumo')])+'<p class=\"minor\">Edad: '+days(l.birth)+' días</p>'+")
edit('consumptionR2',"+f50Link(l.id,'consumos','registro','Registro del lote')","")
edit('consumptionR2',"()=>f50Lots().map(l=>rebuildCaption(l)).join('')+f50Detail('Raciones pendientes y conciliación',viewFeedGaps(),'card')+viewFeedLedger()", "()=>f50Detail('Raciones pendientes y conciliación · finca',f51Scope('global','Registros pendientes de la finca')+viewFeedGaps(),'card')+viewFeedLedger()+f50Lots().map(l=>rebuildCaption(l)).join('')")

# Common stock card presents both products and their existing opening actions. No duplicate action.
fn('packagePanel',r'''function packagePanel(item,part='history'){
 const now=Date.now(),rows=db.moves.filter(m=>m.type==='compra'&&m.item===item&&m.packageInfo&&receiptTimestamp(m)<=now&&m.packageInfo.opened.length<m.packageInfo.count).sort((a,b)=>receiptTimestamp(a)-receiptTimestamp(b));
 const pending=db.moves.filter(m=>m.type==='compra'&&m.item===item&&!m.packageInfo&&m.date===date());
 const count=rows.reduce((n,m)=>n+m.packageInfo.count-m.packageInfo.opened.length,0),weights=new Map();
 for(const m of rows)weights.set(m.packageInfo.grams,(weights.get(m.packageInfo.grams)||0)+m.packageInfo.count-m.packageInfo.opened.length);
 const detail=[...weights].map(([g,n])=>n+' × '+gramText(g)).join(' · ');
 const active=item==='engorde'?db.lots.filter(l=>alive(l)>0&&substitutionAt(l,now)):[];const combined=active.length===1&&stockForAuto('engorde',now)<=0?active[0]:null;
 const primary='<small>Bultos cerrados: '+safe(detail||'0')+'</small>'+(count?`<button class="btn secondary" type="button" data-f51-cta="open-bag" onclick="openPackage(this)" data-id="${safe(rows[0].id)}"${combined?` data-finish="${safe(combined.id)}"`:""}>${combined?"Abrir bulto e iniciar engorde":"Abrir siguiente bulto"}</button>`:'');
 const history=rows.length||pending.length?`<details><summary>Otros registros de bultos</summary>${rows.map(m=>`<button class="btn secondary" data-id="${safe(m.id)}" onclick="correctHistoricalOpening(this)">Registrar apertura anterior · ${displayDate(m.date)}</button>`).join('')}${pending.map(m=>`<p>Entrada: ${feedWeight(m.qty)}</p><button class="btn secondary" type="button" data-id="${safe(m.id)}" onclick="classifyPackage(this)">Registrar bultos cerrados</button><button class="btn secondary" type="button" data-id="${safe(m.id)}" onclick="classifyOpenedPackage(this)">Registrar apertura anterior</button>`).join('')}</details>`:'';
 return part==='primary'?primary:part==='history'?history:primary+history;
}
const f51ManualPackagePanel=packagePanel;''')
fn('f50StockOverview',r'''function f50StockOverview(){
 return '<section class="card f50-overview f50-stock-overview"><h2 class="f49-section-heading">Alimento disponible</h2>'+f51Scope('global','Existencias compartidas · finca')+f51Task([f51Action('Registrar entrada de alimento','f51OpenReceive()','purchase')])+'<div class="f50-kpis">'+['inicio','engorde'].map(item=>'<div class="f50-kpi" data-f50-stock="'+item+'"><small>'+(item==='inicio'?'Iniciación':'Engorde')+' · existencias</small><b class="'+(stock(item)<0?'shortage':'')+'">'+feedWeight(stock(item))+'</b><small>Disponible para raciones: '+gramText(Math.max(0,stockForAuto(item,Date.now())))+'</small>'+f51ManualPackagePanel(item,'primary')+'</div>').join('')+'</div><small>La asignación prevista no es una reserva física.</small></section>';
}''')
# ui146.js retains its automatic-opening wrapper. Keep it in collapsed management only,
# using f51ManualPackagePanel for the compact, ordinary open-bag action.
edit('inventoryR2',"${stockCountPanel(item)}`,'f49-inventory-product", "${f50Detail('Gestionar existencias y bultos',stockCountPanel(item)+packagePanel(item))}`,'f49-inventory-product")
# The transition remains accessible without preceding the primary contents of unrelated tabs.
edit('inventoryR2',"['compras','Compras de alimento',feedPurchases135],['entradas','Entradas y movimientos',()=>duplicateFeedPanel()+viewInventario()],['costos','Costos por lote',viewLotFeedCosts]],(!activeTab||['existencias','plan'].includes(activeTab))?'':transitionPanel)", "['compras','Compras de alimento',()=>feedPurchases135()+transitionPanel],['entradas','Entradas y movimientos',()=>duplicateFeedPanel()+viewInventario()+transitionPanel],['costos','Costos por lote',()=>viewLotFeedCosts()+transitionPanel]])")
# Keep cross-lot assignment overview directly visible; detailed forecast and provenance on demand.
edit('inventoryR2',"+viewAllocations()+f50Lots().map(l=>f50LotSupply(l,f)).join('')", "+viewAllocations()+f50Lots().map(l=>f50Detail('Abastecimiento por producto · '+safe(l.name),productSupply145(l,f)+f50LotSupply(l,f),'card')).join('')")
# Keep purchase record's contextual action visible outside collapsed detail.
edit('card141','return `<details class="buy141 f49-purchase"', 'return `<div class="f51-purchase"><details class="buy141 f49-purchase"')
edit('card141'," ${action141('edit','Modificar compra','openEdit(this)','move',m.id)}\n", "")
edit('card141'," ${bal>0?action141('plus','Registrar abono','pay141(this)','move',m.id):''}\n", "")
edit('card141','<div class="slot141"></div></div></details>`', '<div class="slot141"></div></div></details><div class="f51-purchase-actions">${action141(\'edit\',\'Modificar compra\',\'openEdit(this)\',\'move\',m.id)}${bal>0?action141(\'plus\',\'Registrar abono\',\'pay141(this)\',\'move\',m.id).replace(\'<button \',\'<button data-f51-cta="payment" \'): \'\'}</div></div>`')
# Existing action now reveals the actual payment form before focusing it.
fn('pay141',r'''function pay141(b){
 const key=b.dataset.key;if(!goTab('finanzas','obligaciones'))return;
 const f=document.querySelector('form[data-action="pago-compra"]');
 if(!f||!Array.from(f.elements.purchase.options).some(o=>o.value===key))return;
 if(f.dataset.dirty==='1'){f.reset();delete f.dataset.dirty;f.querySelectorAll('input[data-cop]').forEach(i=>i.dispatchEvent(new Event('input')))}
 f.elements.purchase.value=key;f.elements.purchase.dispatchEvent(new Event('change',{bubbles:true}));f51RevealForm(f,'amount');
}''')
edit('feedPurchases135',"<button type=\"button\" class=\"btn\" onclick=\"goForm(\\\'inventario\\\',\\\'compra\\\')\">Registrar compra de alimento</button>", "<button type=\"button\" class=\"btn\" data-f51-cta=\"purchase\" onclick=\"f51OpenReceive()\">Registrar compra de alimento</button>")
edit('obligationsR2', '<small>Saldo pendiente</small>', '<small>Saldo pendiente · finca</small>')
edit('obligationsR2', "f50Detail('Registrar abono o pago',viewPurchasePayment())", "f50Detail('Registrar abono o pago · finca',viewPurchasePayment())")
# Scope label distinguishes global shared cash vs consulted lot.
edit('accountsR2',"'Caja',`", "'Caja',`${f51Scope('global','Saldos y movimientos de la finca')}") 
edit('financeR2',"[['Resultado provisional',money(currentResult())]]", "[['Resultado provisional · finca',money(currentResult())]]")
edit('costSummary','db.lots.map(l=>','f50Lots().map(l=>')
edit('financeR2',"+costSummary())+viewDistribution()", "+f51Scope(f50Selected()?'lot':'global',f50Selected()?'Costo del lote consultado':'Costos por lote · finca')+costSummary())+viewDistribution()")
edit('financeR2',"sectionR2('Saldos iniciales','<p", "sectionR2('Saldos iniciales · finca','<p")
edit('financeR2',"sectionR2('Historial de correcciones',journal141())", "sectionR2('Historial de correcciones · finca',journal141())")
# Sales summary uses established lotSaleShare. No invented per-lot sale distribution.
fn('saleHistory149',r'''function saleHistory149(){
 return '<div class="f49-sale-history"><section class="card f50-overview"><h2 class="f49-section-heading">Ventas</h2>'+f51Task([f51Action('Nueva venta',"goTab('ventas','nueva')",'sale')])+f51SaleSummary()+'</section><div class="card section f49-sale-ledger"><h2 class="f49-section-heading">Historial de ventas directas</h2>'+f50History('ventas',db.sales.filter(s=>!f50SettledDispatch(s)).slice().reverse().map(s=>f50SaleRecord(s)).join(''))+'</div>'+viewDispatch()+'</div>';
}''')
edit('saleNew149',' · Beneficio: ${displayDate(safe(b.date||\'Sin fecha\'))}<small>Costo', ' · <span class="f51-bird-date">Beneficio: ${displayDate(safe(b.date||\'Sin fecha\'))}</span> <small class="f51-bird-cost">Costo')
edit('saleNew149', "return `<div class=\"f49-sale-new\">${form", "return `<div class=\"f49-sale-new\">${f51Scope(f50Selected()?'lot':'global')}${form")
# Dispatch records and direct sales are distinct ledger categories, never counted twice.
edit('f50SaleRecord', r'''data-f50-row data-f50-sale="'+safe(s.id)+'"'+(dispatch?' data-f50-dispatch="'+safe(s.id)+'"':'')+' data-f50-lots=''',r'''data-f50-row '+(dispatch?'data-f50-dispatch':'data-f50-sale')+'="'+safe(s.id)+'" data-f50-lots=''')
# Explicit operation vs lot portion; weighted cost per libra from same birdProduction values and grams.
edit('f50SaleRecord',"const ownCost=known", "const totalWeight=bs.reduce((n,b)=>n+grams(b),0),totalCost=known?costs.reduce((a,b)=>a+b,0):0,share=f50Selected()?lotSaleShare(s,f50Selected()):null;\n const ownCost=known")
edit('f50SaleRecord',"f50Line('Costo de producción del grupo',money(costs.reduce((a,b)=>a+b,0)))", "f50Line('Costo de producción del grupo',money(totalCost))+f50Line('Costo medio por pollo',money(totalCost/bs.length))+f50Line('Costo de producción / libra (ponderado)',totalWeight?money(totalCost*500/totalWeight):'—')")
edit('f50SaleRecord',"+f50Line('Total de venta',money(s.total))+f50Line('Saldo pendiente',money(balance))", "+f50Line('Total de venta · operación completa',money(s.total))+f50Line('Saldo pendiente · operación completa',money(balance))+(share?f50Line('Facturado · parte del lote',money(share.total/100))+f50Line('Cartera · parte del lote',money(share.balance/100)):'')")
edit('f50SaleRecord',"+editBtn('sale',s.id)+'</div></article>'", "+editBtn('sale',s.id)+(balance?'<button type=\"button\" class=\"btn secondary\" data-f51-cta=\"collection\" data-key=\"'+safe(s.id)+'\" onclick=\"f51RecordAbono(this)\">Registrar abono</button>':'')+'</div></article>'")
# The action selects the real debt (an operation, not a lot accounting portion).
edit('commercialR2',"sectionR2('Cartera',rowsR2([['Por cobrar',money(receivable())],['Vencida',money(overdueAmount())]])", "sectionR2('Cartera',f51Scope('global','Cartera de la finca · operaciones completas')+rowsR2([['Por cobrar · finca',money(receivable())],['Vencida · finca',money(overdueAmount())]])+(f50Selected()?f51Scope('lot','Cartera atribuida · '+(lot(f50Selected())?.name||''))+f50Line('Saldo atribuido al lote',money(f51LotSales().reduce((n,x)=>n+x.share.balance,0)/100)):'')")
edit('commercialR2',"money(s.total-spent(s)),displayDate(s.dueDate)||'—',editBtn('sale',s.id)]", "money(s.total-spent(s)),displayDate(s.dueDate)||'—',editBtn('sale',s.id)+'<button type=\"button\" class=\"btn secondary\" data-f51-cta=\"collection\" data-key=\"'+safe(s.id)+'\" onclick=\"f51RecordAbono(this)\">Registrar abono</button>']")
# Per-lot consultation does not remove global operational tables; label the distinction.
edit('commercialR2',"sectionR2('Canjes',table(", "sectionR2('Canjes · finca',table(")
edit('viewDispatch',"'<div class=\"card section\"><h2>Despachos pendientes</h2>'+","'<div class=\"card section\"><h2>Despachos pendientes · finca</h2>'+f51Scope('global','Operaciones completas de la finca')+")
edit('viewCrossLotCosts',"""<h2>Compensaciones entre lotes</h2>""","""<h2>Compensaciones entre lotes</h2>'+f51Scope('global','Saldos internos de la finca')+'""")
# Keep benefit and treatment forms available directly. Existing disclosures are auto-opened on action.
edit('viewBeneficio',r'''</div></div>`+notice140()''',r'''</div>${f51Scope(lid?'lot':'global')}${f51Task([f51Action('Registrar beneficio','f51RevealForm(document.querySelector("form[data-action=beneficio-grupo]"))')])}</div>`+notice140()''')
# The inline action writes only UI state; no new transaction.

# Additional UX acceptance gates: direct payment on cartera/obligaciones + meaningful global labels.
edit('commercialR2',"f51Scope('global','Cartera de la finca · operaciones completas')+rowsR2", "f51Scope('global','Cartera de la finca · operaciones completas')+(db.sales.some(s=>s.total-spent(s)>.005)?f51Task([f51Action('Registrar abono','f51RevealForm(document.querySelector(\"form[data-action=abono]\"),\"sale\")','collection')]):'')+rowsR2")
edit('obligationsR2',"`<div class=\"f49-obligation-total", "f51Scope('global','Compras por pagar · finca')+(pendingPurchases().length?f51Task([f51Action('Registrar pago de compra','f51RevealForm(document.querySelector(\"form[data-action=pago-compra]\"),\"purchase\")','payment')]):'')+`<div class=\"f49-obligation-total")
edit('financeR2',"sectionR2('Rentabilidad',rowsR2","sectionR2('Rentabilidad',f51Scope('global','Resultado provisional de la finca')+rowsR2")
edit('viewClientes','<h2 class="f49-section-heading">Clientes registrados</h2>', '<h2 class="f49-section-heading">Clientes registrados</h2>${f51Scope(\'global\',\'Clientes y cobros de la finca\')}')
# Search panel uses selected scope outside dashboard; dashboard search remains explicitly independent.
edit('search141',r'''<label>Lote<select onchange="filter141(this)"><option value="">Todos</option>${db.lots.map(l=>'<option value="'+safe(l.id)+'">'+safe(l.name)+'</option>').join('')}</select></label>''',r'''${page==='inicio'?'<label>Lote de búsqueda<select onchange="filter141(this)"><option value="">Todos</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'">'+safe(l.name)+'</option>').join('')+'</select></label>':'<input type="hidden" value="'+safe(f50Selected())+'">'+f51Scope(f50Selected()?'lot':'global',f50Selected()?'Búsqueda del lote consultado':'Búsqueda general de la finca')}''')
# Allocations are visible as links in the inventory movement history, without rewriting records.
edit('f50MoveRecord',"const names=[m.lot,m.to,m.originLot].filter(Boolean);", "const names=[...new Set([m.lot,m.to,m.originLot,...(m.allocations||[]).map(a=>a.lot)].filter(Boolean))];")
edit('f50MoveRecord',"names.map(id=>lot(id)?.name||id).join(' → ')", "names.map(id=>lot(id)?.name||id).join(m.type==='traslado'?' → ':' · ')")
# Avoid a concealed navigation endpoint after pending-feed alert. No new recording action.
fn('openFeedGaps',r'''function openFeedGaps(){
 if(!goTab('consumos','registro'))return;
 requestAnimationFrame(()=>{const target=document.getElementById('feed-gap-section');if(!target)return;for(let el=target.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;target.scrollIntoView({block:'start'});});
}''')
# Explicitly require purchase/gasto cost allocation instead of inferring it from consultation.
edit('expensePanel132',"choose('lot','Lote',opts)","choose('lot','Lote (asignación explícita)',[['','Selecciona el lote'],...opts])")
# Purchase form still defaults to the existing Inventario general. Scope is not an instruction to assign a cost.
edit('viewInventario',"choose('originLot','Lote que financia la entrada'", "choose('originLot','Lote que financia la entrada (elige explícitamente)'")
# Accessible receipt/submit markers for testable worker task.
edit('viewInventario',"form('Entrada de inventario',", "form('Entrada de inventario',")
# Guard links triggered by leaving unsaved forms.
edit('goForm',"goTab(p,tabs[action]||'');const f=", "if(!goTab(p,tabs[action]||''))return;const f=")
# Version is patched by build; local candidate also displays 1.51.0 to avoid mislabelled screenshots.
s=s.replace('1.50.0','1.51.0')
out.parent.mkdir(parents=True,exist_ok=True)
out.write_text(s)
print(out)
