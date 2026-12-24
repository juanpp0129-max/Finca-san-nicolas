#!/usr/bin/env python3
"""Deterministic presentation-only transformation of the published 1.51.0 HTML."""
from pathlib import Path
import hashlib, re, sys
root=Path(__file__).resolve().parent.parent
src=Path(sys.argv[1]) if len(sys.argv)>1 else root/'next51/extracted/assets/index.html'
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'next52/index.html'
assert hashlib.sha256(src.read_bytes()).hexdigest()=='34eea578a9e6a94a9bcfe471ef7e667b2312042f96e99fdee4496e53bc59b60c','Base 1.51.0 no coincide'
s=src.read_text(encoding='utf-8')
def repl(a,b):
 global s
 assert s.count(a)==1,(s.count(a),a[:180])
 s=s.replace(a,b,1)
def chunk(name):
 a=s.index('\nfunction '+name+'(')+1
 m=re.search(r'\n(?:function |const |let |//|async function |</script>)',s[a:])
 assert m,name
 return s[a:a+m.start()]
def edit(name,a,b):
 c=chunk(name);assert c.count(a)==1,(name,c.count(a),a[:140]);repl(c,c.replace(a,b,1))
def fn(name,b): repl(chunk(name),b.rstrip()+'\n')

# Safe new navigation helpers: inspect existing records and fill existing form, never submit.
helpers=r'''
// 1.52: contextual working surface. No mutation of db or persistence occurs here.
function f52FeedChoice(l,at=Date.now()){
 if(!l||alive(l)<=0)return null;
 const day=date(),age=ageOn(l,day);
 if(age<1||age>45)return null;
 const log=existingLog(l.id,day);
 if(log&&!log.mealRecords)return null;
 const hours=feedHours(age),past=receiptSlots(l,day,age).filter(i=>slotAt(l,day,age,i)<=at),ordered=[...past.filter(i=>!log?.mealRecords?.[i]),...past.filter(i=>log?.mealRecords?.[i]).reverse()];
 for(const i of ordered){
  const r=log?.mealRecords?.[i],item=r?.item||physicalMeal(l,day,age,i);
  if(!r&&reconciledSlot(item,slotAt(l,day,age,i)))continue;
  return {day,hour:hours[i],item,grams:r?.grams??slotGrams(l,day,age,i),recorded:!!r};
 }
 return null;
}
function f52FeedButton(l,label='Revisar consumo',primary=true){
 return '<button type="button" class="btn'+(primary?' f52-primary':' secondary')+'" data-f52-task="feed" data-f52-ration="'+safe(l.id)+'" data-f51-cta="feed" data-f50-lot="'+safe(l.id)+'" data-f50-route="consumos" data-f50-tab="registro" onclick="f52OpenFeed(this)">'+safe(label)+'</button>';
}
function f52OpenFeed(b){
 const lid=b.dataset.f52Ration,l=lot(lid);
 if(!l)return;
 if(!navigateRecord('consumos','registro',lid))return;
 let f=document.querySelector('form[data-action="alimentacion"]');if(!f)return;
 // navigateRecord has already called leaveEditor; only an accepted discard can lead here.
 if(f.dataset.dirty==='1'){render();f=document.querySelector('form[data-action="alimentacion"]');if(!f)return}
 const chosen=f52FeedChoice(l),fields=f.elements;
 const update=(name,value)=>{
  const el=fields.namedItem(name);if(!el||value===undefined)return;
  if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===String(value)))return;
  el.value=String(value);el.dispatchEvent(new Event('change',{bubbles:true}));
 };
 update('lot',lid);
 if(chosen){
  update('day',chosen.day);update('slotHour',chosen.hour);update('item',chosen.item);
  update('foodKg',Math.floor(chosen.grams/1000));update('foodG',chosen.grams%1000);
 }
 delete f.dataset.dirty;
 f51RevealForm(f);
}
function f52Ration(l,compact=false){
 const living=alive(l)>0,d=days(l.birth);
 if(!living)return '';
 const next=d<=45?scheduledNext(l,d):null,choice=f52FeedChoice(l);
 return '<div class="f52-ration" data-f52-ration-card="'+safe(l.id)+'"><div class="f52-ration-meta"><small>Próxima ración programada</small><strong>'+(next?safe((next.day!==date()?'Mañana · ':'')+timeLabel(next.hour))+' · '+gramText(next.grams):d>45?'Dosificación manual':'Sin siguiente horario')+'</strong>'+(next?'<span>'+safe(feedName(next.item))+'</span>':'')+'</div><div class="f52-ration-actions">'+(choice?'<small>'+safe(choice.recorded?'Último registro · ':'Por verificar · ')+timeLabel(choice.hour)+' · '+gramText(choice.grams)+'</small>':'<small>Solo registra alimento ya suministrado.</small>')+f52FeedButton(l,choice?(choice.recorded?'Revisar registro':'Registrar lo suministrado'):'Registrar consumo')+(compact?'':f50Link(l.id,'guia','','Ver horarios'))+'</div></div>';
}
function f52LotStock(l,f){
 const items=['inicio','engorde'];
 return '<div class="f52-product-meta f52-lot-stock"><small>Faltante por abastecer · por producto</small>'+items.map(item=>{
  const b=f.budget.lots[l.id]?.[item]||{};
  return f50Line(item==='inicio'?'Iniciación':'Engorde',redQty(b.deficit||0));
 }).join('')+'<small>Proyección; el inventario físico es compartido.</small></div>';
}
function f52Stages(l,f){
 const order=days(l.birth)<=21?['inicio','engorde']:['engorde','inicio'];
 return '<div class="f52-stage-grid">'+order.map(item=>f50StageCompact(l,item,f)).join('')+'</div>';
}
function f52LotCommerce(l){
 const birds=available().some(b=>b.lot===l.id),debt=db.sales.filter(s=>s.total-spent(s)>.005&&saleBirds(s).filter(Boolean).some(b=>b.lot===l.id));
 const actions=[];
 if(birds)actions.push(f50Link(l.id,'ventas','nueva','Vender pollo').replace('<button ','<button data-f52-task="sale" '));
 if(debt.length)actions.push('<button type="button" class="btn secondary" data-f52-task="collection" data-f51-cta="collection" data-f50-lot="'+safe(l.id)+'" data-f52-sale="'+safe(debt.length===1?debt[0].id:'')+'" onclick="f52OpenCollection(this)">Registrar abono</button>');
 return actions.length?'<div class="f52-action-strip f52-lot-commerce">'+actions.join('')+'</div>':'';
}
function f52OpenCollection(b){
 const lid=b.dataset.f50Lot,key=b.dataset.f52Sale;
 if(!navigateRecord('ventas','cartera',lid))return;
 let f=document.querySelector('form[data-action="abono"]');if(!f)return;
 if(f.dataset.dirty==='1'){render();f=document.querySelector('form[data-action="abono"]');if(!f)return}
 if(key&&[...f.elements.sale.options].some(o=>o.value===key)){
  f.elements.sale.value=key;f.elements.sale.dispatchEvent(new Event('change',{bubbles:true}));delete f.dataset.dirty;
 }
 f51RevealForm(f);
}
function f52QuickActions(){
 return '<section class="f52-home-quick" aria-label="Accesos rápidos"><div class="f52-action-strip">'+
 [['Compra','inventario','compra','purchase','box'],['Venta','ventas','venta','sale','cash'],['Consumo','consumos','alimentacion','feed','list'],['Lotes','lotes','','lots','list']].map(([t,p,a,k,ico])=>'<button type="button" data-f51-cta="'+k+'" data-module="'+p+'" class="btn secondary" onclick="'+(a?"goForm('"+p+"','"+a+"')":"go('"+p+"')")+'">'+ico141(icons141[p])+safe(t)+'</button>').join('')+'</div></section>';
}
'''
repl('\nfunction f51LotTask(l){',helpers+'\nfunction f51LotTask(l){')
fn('f51LotTask',r'''function f51LotTask(l){
 const living=alive(l)>0;
 return '<div class="f51-lot-focus">'+(living?f52Ration(l):f51Task([f50Link(l.id,'ventas','historial','Ventas'),f50Link(l.id,'beneficio','','Beneficio')]))+'</div>';
}''')

# Compact cards: a purposeful leading surface, then detail on demand, preserving all functions.
edit('viewLotCards','class="lot-card f49-lot-card f50-lot-card"','class="lot-card f49-lot-card f50-lot-card f52-lot-summary"')
edit('viewLotCards','class="lot-head f49-lot-heading"','class="lot-head f49-lot-heading f52-lot-top"')
edit('viewLotCards','<small>${living} aves · Día ${age} de ${goal}${living>0?', '<small>${living>0?')
edit('viewLotCards',"' · '+(age>45?'Registro manual':age<=21?'Iniciación':'Engorde')","(age>45?'Registro manual':age<=21?'Iniciación':'Engorde')")
edit('viewLotCards','<div class="lot-progress"><span style="width:${Math.max(0,Math.min(100,age/goal*100))}%"></span></div><div class="lot-metrics"><div><small>Edad actual</small><b>${age} días</b></div><div><small>Pollos vivos</small><b>${living}</b></div><div><small>Para la meta</small><b>${remaining} días</b></div></div>', '<div class="lot-metrics f52-metrics"><div><small>Pollos vivos</small><b>${living}</b></div><div><small>Edad</small><b>${age} días</b></div><div><small>Para la meta</small><b>${remaining} días</b></div></div><div class="lot-progress" role="progressbar" aria-label="Avance de edad hacia meta de beneficio" aria-valuenow="${Math.round(Math.max(0,Math.min(100,age/goal*100)))}" aria-valuemin="0" aria-valuemax="100"><span style="width:${Math.max(0,Math.min(100,age/goal*100))}%"></span></div>')
edit('viewLotCards',"${f51LotTask(l)}${['inicio','engorde'].map(item=>f50StageCompact(l,item,forecast)).join('')}${lotCostBanner(l,ledger)}${f50Line('Costo por libra · '+(lotProduction(l.id).complete?'final':'provisional'),lotProduction(l.id).perLb===null?'Sin beneficio':money(lotProduction(l.id).perLb))}${f50LotActions(l)}${f50Detail('Alimento utilizado entre lotes',f50LotSupply(l,forecast))}", 
"""${f51LotTask(l)}${f52LotCommerce(l)}${f52Stages(l,forecast)}${f52LotStock(l,forecast)}<div class="f52-action-strip">${f50Link(l.id,'inventario','plan','Abastecer')}${f50Link(l.id,'ventas','historial','Ventas y cobros')}</div>${f50Detail('Costos y rentabilidad',lotCostBanner(l,ledger)+f50Line('Costo por libra · '+(lotProduction(l.id).complete?'final':'provisional'),lotProduction(l.id).perLb===null?'Sin beneficio':money(lotProduction(l.id).perLb))+f50Link(l.id,'finanzas','rentabilidad','Ver rentabilidad'))}${f50Detail('Salud, ambiente y otras operaciones',f50LotActions(l))}${f50Detail('Alimento utilizado entre lotes',f50LotSupply(l,forecast))}""")
# Keep operational route entry even for empty lot list, and don't recreate registration forms.
edit('viewLotCards','<div class="card section"><h2>Lotes</h2><div class="lot-list">','<div class="card section"><div class="f52-history-title"><h2>Lotes</h2><button type="button" class="btn secondary" onclick="goTab(\'lotes\',\'registro\')">Nuevo lote</button></div><div class="lot-list">')
edit('productionR3','return t.innerHTML+`<button class="btn" onclick="goTab(\'lotes\',\'registro\')">Nuevo lote</button>`','return t.innerHTML')

fn('f50StageCompact',r'''function f50StageCompact(l,item,f){
 const st=stageData145(l,item,f),other=item==='inicio'?'engorde':'inicio',name=item==='inicio'?'Iniciación':'Engorde',all=st.logged+st.future+st.past;
 const pct=all?Math.max(0,Math.min(100,st.logged/all*100)):0;
 const state=st.past?'warning':st.tone==='ok'?'ok':'info';
 return '<div class="f50-stage f52-stage" data-stage="'+item+'" data-tone="'+state+'"><div class="f50-stage-head"><b>'+name+'</b><span class="f50-chip f50-'+state+'">'+safe(st.state)+'</span></div><div class="f50-progress" role="progressbar" aria-valuenow="'+Math.round(pct)+'" aria-valuemin="0" aria-valuemax="100" aria-label="'+name+' · avance del consumo registrado · meta total ' + gramText(all) + '"><span style="width:'+pct+'%"></span></div><div class="f50-kpis">'+f50Kpi('Suministrado',gramText(st.logged))+f50Kpi('Falta consumir · futuro',gramText(st.future))+'</div><small>Meta revisada: '+gramText(all)+'</small>'+(st.past?f50Line('Pendiente de registrar · pasado',gramText(st.past)):'')+(st.used[other]?f50Line('Cubierto con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.used[other])):'')+(st.planned[other]?f50Line('Futuro con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.planned[other])):'')+'</div>';
}''')

# First screen shortcuts, no duplicate main action group at end. Keep approved homepage modules.
edit('dashboardR2','<div class="dash-shell f49-home">${notice141()}','<div class="dash-shell f49-home">${notice141()}${f52QuickActions()}')
# Replace main tile with the same visual style; the quick CTA is a sibling, not nested inside a button.
edit('dashboardR2',"${tileR2('Alimentación',feedBody,'guia','',true)}</section>", """${tileR2('Alimentación',feedBody,'guia','',true)}</section>${active.length?'<div class="f52-action-strip f52-home-feed">'+active.map(l=>f52FeedButton(l,'Consumo · '+l.name,false)).join('')+'</div>':''}""")
# On home maintain all quick functions and separate most used from secondary instead of duplicating.
edit('dashboardR2',"[['Compra','inventario','compra','＋'],['Venta','ventas','venta','＋'],['Beneficio','beneficio','beneficio-grupo','⚖'],['Compras y gastos','finanzas','gasto-directo','▤'],['Consumo','consumos','alimentacion','▣'],['Cliente','ventas','cliente','＋'],['Respaldo','respaldo','respaldo','▣']]", "[['Beneficio','beneficio','beneficio-grupo','⚖'],['Compras y gastos','finanzas','gasto-directo','▤'],['Cliente','ventas','cliente','＋'],['Respaldo','respaldo','respaldo','▣']]")
edit('dashboardR2',"sectionR2('Accesos rápidos',","sectionR2('Otras operaciones',")

# The guide and consumption summary can go directly to the existing safe ledger.
edit('guideR2',"f51Task([f50Link(l.id,'consumos','registro','Registrar o corregir suministro')])","f51Task([f52FeedButton(l,'Registrar o corregir suministro')])")
edit('consumptionR2',"""f51Task([f50Link(l.id,'consumos','registro','Registrar consumo')])+'<p class="minor">Edad: '+days(l.birth)+' días</p>'+['inicio','engorde'].map(item=>f50StageCompact(l,item,f)).join('')""","""f52Ration(l,true)+f52Stages(l,f)""")
# Ledger first access and transaction form remain unchanged in behavior; reveal as needed.
fn('viewFeedLedger',r'''function viewFeedLedger(){
 const ledger=`<form data-action="alimentacion">${choose('lot','Lote',db.lots.map(l=>[l.id,l.name]))}${field('day','Fecha del suministro','date',`value="${date()}"`)}${choose('item','Tipo de alimento',[['inicio','ITALCOL · POLLITO INICIACIÓN'],['engorde','ITALCOL · SÚPER POLLO ENGORDE DORADO']])}${choose('slotHour','Registro',[['','Total de día terminado'],['6','6:00 a. m.'],['11','11:00 a. m.'],['15','3:00 p. m.'],['17','5:00 p. m.'],['19','7:00 p. m.']])}${foodFields()}<div class="wide actions"><button class="btn">Guardar o ajustar consumo</button></div></form>`;
 return sectionR2('Consumos registrados','<div class="f52-feed-header">'+f51Task([f51Action('Registrar o ajustar consumo','f51RevealForm(document.querySelector("form[data-action=alimentacion]"))','feed')])+'</div>'+f50Detail('Formulario de suministro',ledger,'f52-feed-editor')+f50History('consumos',db.moves.filter(m=>m.type==='alimentacion').slice().reverse().map(m=>f50MoveRecord(m)).join(''),{products:true}));
}''')
# On this tab surface the actual outstanding amount before opening the existing full reconciliation tools.
edit('consumptionR2',"f50Detail('Raciones pendientes y conciliación · finca',f51Scope('global','Registros pendientes de la finca')+viewFeedGaps(),'card')+viewFeedLedger()", "viewFeedLedger()+f50Detail('Raciones pendientes y conciliación · finca ('+feedGaps().length+')',f51Scope('global','Registros pendientes de la finca')+viewFeedGaps(),'card')")

# Inventory product-led: real stock and, only if different, physically usable quantity.
fn('f50StockOverview',r'''function f50StockOverview(){
 const cards=['inicio','engorde'].map(item=>{
  const total=stock(item),physical=Math.round(total*1000),usable=Math.max(0,stockForAuto(item,Date.now()));
  return '<article class="f50-kpi f52-product-row" data-f50-stock="'+item+'"><div class="f52-product-meta"><small>'+(item==='inicio'?'Iniciación':'Engorde')+'</small><strong class="f52-amount '+(total<0?'shortage':'')+'">'+feedWeight(total)+'</strong><small>Existencia física · finca</small>'+(physical!==usable?'<small>Disponible para raciones: '+gramText(usable)+'</small>':'')+'</div><div class="f52-product-actions">'+f51ManualPackagePanel(item,'primary')+'</div></article>';
 }).join('');
 return '<section class="card f50-overview f50-stock-overview"><h2 class="f49-section-heading">Alimento disponible</h2>'+f51Scope('global','Existencias compartidas · finca')+cards+f51Task([f51Action('Registrar entrada de alimento','f51OpenReceive()','purchase')])+'<div class="f52-action-strip">'+f51Action('Abastecimiento y canjes',"goTab('inventario','plan')",'',true)+'</div><small>La asignación prevista no es una reserva física.</small></section>';
}''')
# Product-specific forecasts are already present: avoid showing entire physical overview twice in Plan.
edit('inventoryR2',"const f=supplyForecast();return f50StockOverview()+transitionPanel+", """const f=supplyForecast();return '<section class="card section f52-feed-header"><h2>Abastecimiento por producto</h2>'+f51Scope('global','Demanda proyectada · finca')+f51Task([f51Action('Registrar entrada de alimento','f51OpenReceive()','purchase')])+'</section>'+transitionPanel+""")
edit('inventoryR2',"+stockCountHistory()+viewAllocations()+f50Lots().map(l=>f50Detail('Abastecimiento por producto · '+safe(l.name),productSupply145(l,f)+f50LotSupply(l,f),'card')).join('')+loanPanel()+forecastWarnings()", "+f50Lots().map(l=>sectionR2(safe(l.name),f52LotStock(l,f)+f50Detail('Detalle, cobertura y canjes',productSupply145(l,f)+f50LotSupply(l,f)))).join('')+f50Detail('Asignación y préstamos de alimento',viewAllocations()+loanPanel(),'card')+stockCountHistory()+forecastWarnings()")
# Retain all form fields; make the ledger and intake mutually reachable from the same view.
edit('viewInventario','return `<div class="two section">${form(', 'return `<section class="card section f52-feed-header"><h2>Entradas y movimientos</h2>${f51Task([f51Action(\'Registrar entrada\',\'f51RevealForm(document.querySelector("form[data-action=compra]"),"item")\',\'purchase\')])}</section><div class="two section">${f50Detail(\'Formulario de entrada\',form(')
edit('viewInventario',",'compra')}${form('Registrar uso de empaques'",",'compra'),'f52-purchase-editor')}${f50Detail('Registrar uso de empaques',form('Registrar uso de empaques'")
edit('viewInventario',",'uso')}</div>`+",",'uso'))}</div>`+")

# Advanced filters kept accessible; only the primary search field occupies first-level space.
edit('f50History',"+lotFilter+product+(opts.date===false?'':'<label>Fecha exacta<input type=\"date\" data-f50-date value=\"'+safe(state.date)+'\" onchange=\"f50Filter(this,true)\"></label>')+", "+lotFilter+((opts.products||opts.date!==false)?'<details class=\"f52-filter-options\"'+(state.product||state.date?' open':'')+'><summary>Filtrar por '+(opts.products?(opts.date!==false?'producto y fecha':'producto'):'fecha')+'</summary><div>'+product+(opts.date===false?'':'<label>Fecha exacta<input type=\"date\" data-f50-date value=\"'+safe(state.date)+'\" onchange=\"f50Filter(this,true)\"></label>')+'</div></details>':'')+")

# Sales: existing FormData/preview math unchanged; show preview before birds, money and payment
# near top, with compact selection list and no duplicate sale action.
repl("${body}${action==='venta'?'<output class=\"wide note137\" aria-live=\"polite\">Selecciona las aves para ver el peso y el valor.</output>':''}", "${action==='venta'?'<output class=\"wide note137 f52-sale-preview\" data-f52-sale-preview aria-live=\"polite\">Selecciona las aves para ver el peso y el valor.</output>':''}${body}")
fn('saleNew149',r'''function saleNew149(){
 const birds=available().filter(b=>!f50Selected()||b.lot===f50Selected());
 const list='<div class="f52-sale-birds wide"><label>Pollos disponibles ('+birds.length+')</label><div class="bird-picker">'+(birds.length?birds.map(b=>{
  const cost=birdProduction(b),complete=lotProduction(b.lot).complete;
  return '<label class="bird-choice"><input type="checkbox" name="birds" value="'+safe(b.id)+'"><span><strong>'+safe(b.code)+'</strong> · '+dispatchWeight(grams(b))+'<small>'+safe(lot(b.lot)?.name||'')+' · Beneficio: '+safe(displayDate(b.date||'Sin fecha'))+'</small><small class="f51-bird-cost">Costo del pollo entero: '+(cost===null?'Sin costo':money(cost))+' · Costo de producción / libra: '+(cost===null||!grams(b)?'—':money(cost*500/grams(b)))+(complete?'':' · Provisional')+'</small></span></label>';
 }).join(''):'<div class="hint f49-sale-empty"><p>No hay pollos beneficiados disponibles para vender.</p><button type="button" class="btn secondary" onclick="go(\'beneficio\')">Consultar beneficio</button></div>')+'</div></div>';
 return '<div class="f49-sale-new">'+f51Scope(f50Selected()?'lot':'global')+form('Vender pollo entero',choose('client','Cliente',[['','Venta ocasional'],...db.clients.map(c=>[c.id,c.name])])+'<div><label>Precio por libra (COP)</label><input name="price" type="number" min="1" step="1"></div>'+list+choose('method','Forma de pago',[['nequi','Nequi'],['efectivo','Efectivo'],['credito','Crédito'],['apartado','Apartar para liquidar por kilo'],['personal','Canje personal'],['casa','Consumo de la casa']])+dueField(),'venta')+'</div>';
}''')
# Keep separate cost labels and all detailed history fields, while foregrounding transaction values.
edit('f50SaleRecord',"+f50Line(dispatch?'Peso recibido':'Peso vendido',weight?dispatchWeight(weight):'Sin peso registrado')+f50Line(priceLabel,Number.isFinite(s.price)?money(s.price):'No disponible')+f50Line('Total de venta · operación completa',money(s.total))+f50Line('Saldo pendiente · operación completa',money(balance))+", "+'<div class=\"f52-record-value\">'+f50Line('Total de venta · operación completa',money(s.total))+f50Line('Saldo pendiente · operación completa',money(balance))+'</div>'+")
edit('f50SaleRecord',"+ownCost+provisional+f50Detail('Cobro y trazabilidad',(dispatch?", "+f50Detail('Peso, precio, costos y cobro',f50Line(dispatch?'Peso recibido':'Peso vendido',weight?dispatchWeight(weight):'Sin peso registrado')+f50Line(priceLabel,Number.isFinite(s.price)?money(s.price):'No disponible')+ownCost+provisional+(dispatch?")
# The summary in sales history is data, followed by direct action.
edit('saleHistory149',"+f51Task([f51Action('Nueva venta',\"goTab('ventas','nueva')\",'sale')])+f51SaleSummary()+", "+f51SaleSummary()+f51Task([f51Action('Nueva venta',\"goTab('ventas','nueva')\",'sale')])+")

# Climate exterior (cached data only) and target clearly distinguished; model instructions unchanged.
edit('envPanel','<h3>${safe(l.name)} · Día ${d} · ${p.period}</h3>','<h3>Día ${d} · ${p.period}</h3>')
edit('envPanel','<small>Exterior</small><strong>${p.outside===null?\'Sin dato\':num(p.outside)+\' °C\'}</strong>','<small>Exterior (referencia)</small><strong>${p.outside===null?\'Sin dato\':num(p.outside)+\' °C\'}</strong><small>${w?.time?\'Medición \'+safe(w.time.slice(11,16))+\' h\':\'Sin lectura reciente\'}</small>')
edit('envPanel','<small>Objetivo del galpón</small><strong>${range}</strong>','<small>Objetivo del galpón</small><strong>${range}</strong><small>No es lectura interior</small>')
edit('envPanel','<p><b>Cortinas · apertura orientativa','<details class="f50-details"><summary>Cortinas, calor e iluminación</summary><p><b>Cortinas · apertura orientativa')
edit('envPanel','6 p. m. – 10 p. m.</p></section>','6 p. m. – 10 p. m.</p></details></section>')
# Income and expense rows accessible directly; preserve every original form and filter.
edit('expensePanel132',"return form('Compras y gastos',","return sectionR2('Compras y gastos',f51Task([f51Action('Registrar gasto','f51RevealForm(document.querySelector(\"form[data-action=gasto-directo]\"))')])+f50Detail('Formulario de gasto',form('Compras y gastos',")
edit('expensePanel132',",'gasto-directo')+sectionR2('Compras y gastos registrados',f50History('gastos',rows.map(f50PurchaseRow).join('')));",",'gasto-directo'))+f50History('gastos',rows.map(f50PurchaseRow).join('')));")
edit('financeR2',"search141(false)+f50Detail('Registrar y consultar gastos',expensePanel132(),'card')+feedPurchases135()","expensePanel132()+feedPurchases135()+search141(false)")
fn('costSummary',r"""function costSummary(){
 return '<div class="f52-cost-list">'+(f50Lots().map(l=>{
  const row=lotProduction(l.id),name=row.complete?'Lote cerrado · según registros':row.growing?'En crianza':row.partial?'Estimado · beneficio parcial':'Provisional · costos pendientes';
  return '<article class="record-card f50-record f52-cost-card"><div class="f50-record-head"><b>'+safe(l.name)+'</b><span class="f50-chip f50-'+(row.complete?'ok':'info')+'">'+safe(name)+'</span></div><div class="f52-record-value"><div class="f50-kpis">'+f50Kpi('Costo registrado',money(row.cost))+f50Kpi('Costo por libra',row.perLb===null?'Sin beneficio':money(row.perLb))+'</div>'+'</div>'+f50Link(l.id,'lotes','lotes','Ver lote')+'</article>';
 }).join('')||'<p class="hint">Sin lotes registrados.</p>')+'</div>';
}""")
# Date overlay text remains available in assistive text, using a shorter date pattern on empty
# native inputs; rendered DD/MM/AAAA still preserved and CSS handles narrow/zoom conditions.
edit('enhance141',"hint.className='hint141 date144';","hint.className='hint141 date144 f52-date-text';")
# Unchanged storage and business logic. Version substituted in packaging.
assert s.count('</head>')==1
out.write_text(s,encoding='utf-8')
