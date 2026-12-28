function feedNameForPurchase(item){return ({inicio:'Alimento inicio',engorde:'Alimento engorde',bolsa_grande:'Bolsa grande',bolsa_visceras:'Bolsa para vísceras'})[item]||item}
function purchaseBalance(p){
 if(['heredado','prestado'].includes(p.method))return 0;
 return (Math.round((p.cost-(p.barter||0))*100)-db.payments.filter(x=>x.purchase===p.id).reduce((sum,x)=>sum+Math.round((x.applied??x.amount)*100),0))/100;
}
function pendingPurchases(){
 return db.moves.filter(p=>p.type==='compra'&&['credito','nequi','efectivo'].includes(p.method)&&purchaseBalance(p)>0);
}
function viewPurchasePayment(){
 const pending=pendingPurchases();
 if(!pending.length)return '';
 return form('Pagar compra',choose('purchase','Compra pendiente',pending.map(p=>[p.id,displayDate(p.date)+' · '+(p.description||feedNameForPurchase(p.item))+' · '+money(purchaseBalance(p))]))+
 field('amount','Valor a aplicar (COP)','number','min="0.01" step="0.01"')+
 choose('method','Pagar desde',[['efectivo','Efectivo'],['nequi','Nequi']]),'pago-compra');
}
function ownerBalance(){
 const charged=db.exchanges.filter(x=>x.kind==='personal').reduce((n,x)=>n+Math.round(x.total*100),0);
 return (charged-db.ownerOffsets.reduce((n,x)=>n+Math.round(x.amount*100),0))/100;
}
function closingOwnerAvailable(closing){
 const used=db.ownerOffsets.filter(x=>x.closing===closing.id).reduce((n,x)=>n+Math.round(x.amount*100),0);
 return Math.max(0,Math.round(closing.parts[1]*100)-used)/100;
}
function viewOwnerBalance(){
 const balance=ownerBalance(),eligible=db.approvedClosings.filter(c=>closingOwnerAvailable(c)>0);
 return '<div class="card section"><h2>Cuenta del propietario</h2><p>Saldo por canjes personales: <strong>'+money(balance)+'</strong></p>'+
 (balance>0&&eligible.length?form('Compensar canje personal',choose('closing','Cierre aprobado',eligible.map(c=>[c.id,c.reference+' · Disponible '+money(closingOwnerAvailable(c))]))+
 field('amount','Valor a compensar (COP)','number','min="0.01" step="0.01"'),'compensar-propietario'):'')+
 table(['Fecha','Cierre','Aplicado al saldo',''],db.ownerOffsets.map(x=>[x.date,safe(x.reference),money(x.amount),x.id?editBtn('offset',x.id):'']))+'</div>';
}
function lotProduction(lid){
 const l=lot(lid),detail=lotCostDetail(l),feedRows=detail.feedRows;
 const birds=db.birds.filter(b=>b.lot===lid),gramsProduced=birds.reduce((n,b)=>n+grams(b),0),processed=birds.length;
 // Carry already belongs to the destination total. Keep living/benefited tracked carry outside the shared pool so it is not charged twice.
 const reservedCarry=db.trackedBirds.filter(b=>b.currentLot===lid&&['vivo','beneficiado'].includes(b.status)).reduce((n,b)=>n+trackedCarryCents(b),0);
 const cost=detail.total/100,poolCents=detail.total-reservedCarry;
 const packagingComplete=['bolsa_grande','bolsa_visceras'].every(item=>feedRows.filter(x=>x.item===item&&x.cents!==null).reduce((n,x)=>n+x.grams,0)>=processed*1000);
 const living=alive(l),weightBasis=processed>0&&living>0?gramsProduced*(processed+living)/processed:gramsProduced;
 const complete=gramsProduced>0&&living===0&&!detail.missingChicks&&packagingComplete&&!detail.gaps&&!detail.missing.length&&!detail.estimated&&!detail.unvaluedTransfer;
 return {cost,gramsProduced,perLb:weightBasis?cost*500/weightBasis:null,poolCents,complete,weightBasis,growing:living>0&&processed===0,partial:living>0&&processed>0};
}
function birdProduction(b){
 const p=lotProduction(b.lot),g=grams(b);
 if(!p.weightBasis||!g)return null;
 const carry=trackedCarryCents(db.trackedBirds.find(t=>t.id===b.trackingId));
 const birds=db.birds.filter(x=>x.lot===b.lot),index=birds.findIndex(x=>x.id===b.id);
 const before=birds.slice(0,Math.max(0,index)).reduce((n,x)=>n+grams(x),0);
 // Cumulative cent rounding makes the sum of all birds equal the final lot cost.
 return (Math.round(p.poolCents*(before+g)/p.weightBasis)-Math.round(p.poolCents*before/p.weightBasis)+carry)/100;
}
function costSummary(){
 return table(['Lote','Costo registrado','Costo por libra','Estado'],f50Lots().map(l=>{
  const row=lotProduction(l.id);
  return [safe(l.name),money(row.cost),row.perLb===null?'Sin beneficio':money(row.perLb),row.complete?'Lote cerrado · según registros':row.growing?'En crianza · faltan pesos':row.partial?'Parcial: faltan aves por beneficiar':'Provisional · costos pendientes'];
 }));
}
function currentResult(){
 const sales=db.sales.reduce((n,s)=>n+s.total,0);
 const barter=db.exchanges.filter(x=>x.kind==='negocio'&&x.purchase).reduce((n,x)=>n+x.total,0);
 const costed=[...db.sales,...db.exchanges.filter(x=>x.kind==='negocio'&&x.purchase)];
 const costedBirds=costed.flatMap(s=>s.birds||[s.bird]).map(id=>db.birds.find(b=>b.id===id));
 const detailByLot=new Map();for(const b of costedBirds){const l=b&&lot(b.lot);if(!l)return NaN;if(!detailByLot.has(l.id))detailByLot.set(l.id,lotCostDetail(l));const d=detailByLot.get(l.id);if(d.missingChicks||d.missing.length||d.unvaluedTransfer||d.gaps||d.estimated)return NaN;}
 const costs=costedBirds.map(birdProduction);if(costs.some(x=>x===null||!Number.isFinite(x)))return NaN;const cost=costs.reduce((n,x)=>n+x,0);
 const overhead=db.moves.filter(m=>m.type==='compra'&&m.businessPurchase&&!m.supplyClass&&!['inicio','engorde','pollitos'].includes(m.item)).reduce((n,m)=>n+m.cost-(m.allocations||[]).reduce((a,x)=>a+x.cents/100,0),0);
 const adjustments=db.payments.filter(p=>p.sale||p.purchase).reduce((n,p)=>n+(p.kind==='cobro'?1:-1)*Number(p.rounding||0),0);
 return sales+barter-cost-overhead+adjustments;
}
function viewDistribution(){
 const approved=table(['Fecha','Cierre','Base','Parte del dueño','Disponible del dueño'],db.approvedClosings.map(c=>[c.date,safe(c.reference),money(c.parts[0]),money(c.parts[1]),money(closingOwnerAvailable(c))]));
 return '<details class="card section"><summary>Cierre y reparto de utilidad</summary><label for="capital-reserve">Reserva para el siguiente ciclo (COP)</label><input id="capital-reserve" type="number" min="0" step="0.01"><button class="btn" type="button" onclick="previewDistribution()">Simular reparto</button><div id="distribution-result"></div>'+
 form('Aprobar reparto',field('reference','Referencia del cierre')+field('reserve','Reserva del siguiente ciclo (COP)','number','min="0" step="0.01"')+
 '<label><input type="checkbox" name="confirmed" value="yes" required> Confirmo que revisé costos, obligaciones y saldos de este cierre</label>','aprobar-cierre')+approved+'</details>';
}
function distribution(reserve){
 const debt=pendingPurchases().reduce((n,p)=>n+purchaseBalance(p),0);
 const already=db.approvedClosings.reduce((n,c)=>n+Math.round(c.parts[0]*100),0);
 const legacy=db.ownerOffsets.filter(x=>!x.closing).reduce((n,x)=>n+Math.round(x.amount*100),0);
 const liquidity=cash()+nequi()-debt-reserve;
 const result=currentResult();if(!Number.isFinite(result))return [null,null,null,null,null];
 const base=Math.max(0,Math.floor(Math.min(result,liquidity)*100+1e-7)-already-legacy);
 const owner=Math.floor(base*.35),growth=Math.floor(base*.35),maintenance=Math.floor(base*.20);
 return [base,owner,growth,maintenance,base-owner-growth-maintenance].map(x=>x/100);
}
function previewDistribution(){
 const input=$('#capital-reserve'),reserve=Number(input.value);
 if(input.value===''||!Number.isFinite(reserve)||reserve<0){alert('Ingresa la reserva del siguiente ciclo');return}
 $('#distribution-result').innerHTML=table(['Base estimada','Dueño 35 %','Crecimiento 35 %','Mantenimiento 20 %','Emergencias 10 %'],[distribution(reserve).map(money)]);
}
function chooseBirds(){
 return '<fieldset><legend>Pollos entregados</legend>'+available().map(b=>'<label class="bird-choice"><input type="checkbox" name="birds" value="'+safe(b.id)+'"> '+safe(b.code)+' · '+dispatchWeight(grams(b))+'</label>').join('')+'</fieldset>';
}
function splitCost(cents,lotIds,item){
 const base=Math.floor(cents/lotIds.length),remainder=cents%lotIds.length;
 return lotIds.map((lot,i)=>({lot,item,cents:base+(i<remainder?1:0)}));
}
function sharedCostTrace(){
 const rows=db.moves.filter(m=>(m.allocations||[]).length>1).flatMap(m=>m.allocations.map(x=>[m.date,safe(m.description||m.item),safe(lot(x.lot)?.name||''),money(x.cents/100)]));
 return rows.length?'<details class="card section"><summary>Gastos compartidos por lote</summary>'+table(['Fecha','Compra','Lote','Costo asignado'],rows)+'</details>':'';
}
let purchaseToEdit='';
function purchaseDate(value){
 const day=value??date();
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day>date()||treatmentEnd(day,1)!==day)throw Error('Ingresa una fecha real de compra que no sea futura');
 return day;
}
function editableSupply(p){
 return p.type==='compra'&&p.businessPurchase&&!p.supplyClass&&['cascarilla','insumos'].includes(p.item)&&!p.barter&&
 !db.exchanges.some(x=>x.purchase===p.id)&&db.payments.filter(x=>x.purchase===p.id).length<=1&&(p.allocations||[]).length<=1;
}
function viewSupplyEdit(){
 const options=db.moves.filter(editableSupply);
 if(!options.length)return '';
 const p=options.find(p=>p.id===purchaseToEdit);
 const selector='<label for="supply-edit">Compra registrada</label><select id="supply-edit" onchange="purchaseToEdit=this.value;render()"><option value="">Elige una compra</option>'+options.map(x=>'<option value="'+safe(x.id)+'" '+(p===x?'selected':'')+'>'+safe(x.description)+' · '+money(x.cost)+' · '+displayDate(x.date)+'</option>').join('')+'</select>';
 if(!p)return '<div class="card section"><h2>Editar cascarilla u otros insumos</h2>'+selector+'</div>';
 const payment=db.payments.find(x=>x.purchase===p.id);
 const selected=(name,label,opts,value)=>'<div><label>'+label+'</label><select name="'+name+'">'+opts.map(([id,text])=>'<option value="'+safe(id)+'" '+(id===value?'selected':'')+'>'+safe(text)+'</option>').join('')+'</select></div>';
 return '<div class="card section"><h2>Editar cascarilla u otros insumos</h2>'+selector+
 form('Corregir compra',field('purchase','Referencia','hidden','value="'+safe(p.id)+'"')+
 field('purchaseDate','Fecha real de compra','date','value="'+safe(p.date)+'"')+
 field('description','Proveedor y concepto','text','value="'+safe(p.description)+'"')+
 selected('item','Concepto',[['cascarilla','Cascarilla (pacas)'],['insumos','Otros insumos']],p.item)+
 field('qty','Cantidad','number','min="0.01" step="0.01" value="'+p.qty+'"')+
 field('cost','Valor total (COP)','number','min="0.01" step="0.01" value="'+p.cost+'"')+
 selected('lot','Lote',[['','Gasto general'],...db.lots.map(l=>[l.id,l.name])],p.allocations?.[0]?.lot||'')+
 field('paid','Valor aplicado al pago (COP)','number','min="0" step="0.01" value="'+(payment?.applied??payment?.amount??0)+'"')+
 selected('method','Medio del pago',[['nequi','Nequi'],['efectivo','Efectivo']],payment?.method||'nequi'),'editar-insumo')+'</div>';
}
function viewBusinessPurchase(){
 return '<details class="card section"><summary>Compra o flete con pago mixto</summary>'+form('Registrar compra o flete',
 field('purchaseDate','Fecha real de compra','date','value="'+date()+'"')+receiptClockField()+packFields()+field('description','Proveedor y concepto')+
 choose('item','Concepto',[['','Selecciona el producto'],['inicio','Alimento inicio'],['engorde','Alimento engorde'],['pollitos','Pollitos'],['flete','Flete'],['cascarilla','Cascarilla (pacas)'],['insumos','Otros insumos']])+
 quantitySlot()+
 purchaseCostField('Valor total (COP)')+
 choose('lot','Asignar a un solo lote',[['','Sin lote individual'],...db.lots.map(l=>[l.id,l.name])])+
 '<fieldset><legend>Repartir por igual entre los lotes seleccionados</legend>'+db.lots.map(l=>'<label class="bird-choice"><input type="checkbox" name="shareLots" value="'+safe(l.id)+'"> '+safe(l.name)+'</label>').join('')+'</fieldset>'+chooseBirds()+
 field('price','Precio de canje por libra (COP)','number','min="0" step="0.01" value="0"')+
 field('paid','Pago en dinero ahora (COP)','number','min="0" step="0.01" value="0"')+
 choose('method','Medio del pago',[['nequi','Nequi'],['efectivo','Efectivo']]),'compra-mixta')+'</details>';
}
function viewHousehold(){
 const pending=db.household.filter(h=>h.cost>h.refunded);
 return '<div class="card section"><h2>Consumo de la casa</h2>'+table(['Fecha','Pollos','Costo registrado','Reintegrado'],db.household.map(h=>[h.date,safe(h.code),money(h.cost),money(h.refunded)]))+'</div>'+
 (pending.length?form('Reintegrar costo a la finca',choose('household','Consumo',pending.map(h=>[h.id,h.code+' · '+money(h.cost-h.refunded)]))+field('amount','Valor a aplicar (COP)','number','min="0.01" step="0.01"')+choose('method','Recibir en',[['nequi','Nequi'],['efectivo','Efectivo']]),'reintegro-casa'):'');
}