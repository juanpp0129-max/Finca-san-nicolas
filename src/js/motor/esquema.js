// 1.33: merge authorized operational corrections into existing records, never replace the database.
let migrationNotice133='';
const P2_ESQUEMA154=154;
/* Migración pura del esquema local: recibe un objeto y devuelve otro; no lee ni escribe
   fuera de sus argumentos y no contiene datos de ninguna finca. */
function p2MigrarEsquema154(data){
 const src=data&&typeof data==='object'&&!Array.isArray(data)?data:structuredClone(defaults);
 const out=structuredClone(src);
 const esquema=Number.isInteger(out.schema)?out.schema:0;
 if(esquema>=P2_ESQUEMA154)return out;
 for(const k of Object.keys(defaults))if(Array.isArray(defaults[k])&&!Array.isArray(out[k]))out[k]=structuredClone(defaults[k]);
 if(out.feedControls146===undefined)out.feedControls146={lots:{},packages:{}};
 if(!out.feedControls146||typeof out.feedControls146!=='object'||Array.isArray(out.feedControls146))out.feedControls146={lots:{},packages:{}};
 if(!out.feedControls146.lots||typeof out.feedControls146.lots!=='object'||Array.isArray(out.feedControls146.lots))out.feedControls146.lots={};
 if(!out.feedControls146.packages||typeof out.feedControls146.packages!=='object'||Array.isArray(out.feedControls146.packages))out.feedControls146.packages={};
 out.schema=P2_ESQUEMA154;
 return out;
}
window.p2MigrarEsquema154=p2MigrarEsquema154;



function feedPurchaseFields135(m){
 const p=db.payments.filter(x=>x.purchase===m.id), direct=p.length===1&&Math.round((p[0].applied??p[0].amount)*100)===Math.round(m.cost*100)&&!m.barter&&!db.exchanges.some(x=>x.purchase===m.id), simple=!p.length&&!m.barter&&!db.exchanges.some(x=>x.purchase===m.id)||direct;
 const method=direct?p[0].method:m.method;
 const options=[['keep','Conservar pagos registrados'],['credito','Por pagar'],['nequi','Pagado por Nequi'],['efectivo','Pagado en efectivo']];
 return editSelect('item','Producto comprado',m.item,[['inicio',feedName('inicio')],['engorde',feedName('engorde')]])+editDate('date','Fecha de compra',m.date)+editField('receivedTime','Hora de recepción',m.receivedAt?new Intl.DateTimeFormat('en-GB',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(m.receivedAt)):'','time','required')+editSelect('receiptCertainty','Precisión de la hora',m.receivedAtEstimated?'estimated':'exact',[['exact','Hora conocida'],['estimated','Hora estimada']])+editNum('qty','Cantidad (kg)',m.qty,'0.001')+editNum('cost','Costo total (COP)',m.cost,'0.01')+editField('description','Proveedor / concepto',m.description||'')+editSelect('originLot','Lote que financia',m.originLot||'',[['','Inventario general'],...db.lots.map(l=>[l.id,l.name])])+(m.packageInfo?editNum('packKg','Peso por bulto (kg)',m.packageInfo.grams/1000,'0.001')+editNum('packCount','Número de bultos',m.packageInfo.count,'1'):'')+(simple&&!['heredado','prestado'].includes(m.method)?editSelect('payment135','Corregir pago','keep',options):'<p class="compact-note">Los pagos o canjes vinculados se conservan. Corrige cada abono desde Finanzas.</p>')+'<p class="minor">Saldo pendiente: '+money(purchaseBalance(m))+'</p>';
}
function editFeedPurchase135(m,v){
 cashLocked(m.date,v.date); const day=checkDate(v.date),item=v.item||m.item,qty=checkNum(v.qty,.001),cost=checkNum(v.cost,["prestado","heredado"].includes(m.method)?0:0.01);
 if(!['inicio','engorde'].includes(item)||Math.abs(cost*100-Math.round(cost*100))>1e-6||!Number.isSafeInteger(Math.round(qty*1000))||Math.abs(qty*1000-Math.round(qty*1000))>1e-6)throw Error('Revisa producto, kilos y costo');
 const at=receivedTimestamp(day,v.receivedTime),pays=db.payments.filter(p=>p.purchase===m.id),ex=db.exchanges.filter(x=>x.purchase===m.id),barter=m.barter||0;
 if(pays.some(p=>p.date<day)||ex.some(x=>x.date<day))throw Error('Existe un pago o canje anterior a la fecha propuesta');
 if(v.originLot&&!lot(v.originLot))throw Error('Lote inválido');
 const direct=pays.length===1&&Math.round((pays[0].applied??pays[0].amount)*100)===Math.round(m.cost*100)&&!barter&&!ex.length;
 const mode=v.payment135||'keep';
 if(!['keep','credito','nequi','efectivo'].includes(mode))throw Error('Pago inválido');
 if(mode!=='keep'){
  if(barter||ex.length||pays.length&&!direct||['heredado','prestado'].includes(m.method))throw Error('Concilia los pagos vinculados primero');
  if(direct)cashLocked(pays[0].date);
  if(mode==='credito'){if(direct)db.payments=db.payments.filter(p=>p.id!==pays[0].id);m.method='credito';}
  else{if(cost<=0)throw Error('El pago necesita un valor mayor a cero');const payment=paymentAmount(cost,cost,mode);if(direct)Object.assign(pays[0],payment,{method:mode,note:'Compra '+feedName(item)});else db.payments.push({id:id(),kind:'gasto',method:mode,...payment,purchase:m.id,note:'Compra '+feedName(item),date:date()});m.method=mode;}
 }else if(direct&&cost!==m.cost&&['nequi','efectivo'].includes(m.method)){cashLocked(pays[0].date);Object.assign(pays[0],paymentAmount(cost,cost,pays[0].method));}
 else if(pays.reduce((n,p)=>n+(p.applied??p.amount),0)+barter>cost+1e-7)throw Error('El costo sería inferior a los pagos registrados');
 if(m.packageInfo){const grams=Math.round(checkNum(v.packKg??m.packageInfo.grams/1000,.001)*1000),count=checkNum(v.packCount??m.packageInfo.count,1,true,100000);if(grams*count!==Math.round(qty*1000)||count<m.packageInfo.opened.length||m.packageInfo.opened.some(t=>Date.parse(t)<Date.parse(at)))throw Error('Revisa cantidad, número de bultos y aperturas existentes');m.packageInfo={...m.packageInfo,grams,count};}
 if(m.allocations?.length){if(item!==m.item||cost!==m.cost)m.allocations=splitCost(Math.round(cost*100),m.allocations.map(a=>a.lot),item);}
 Object.assign(m,{item,date:day,qty,cost,description:(v.description??m.description??'').trim(),receivedAt:at,receivedAtEstimated:v.receiptCertainty==='estimated',originLot:v.originLot===undefined?m.originLot:v.originLot||null});
}
function feedPurchases135(){const rows=db.moves.filter(m=>m.type==='compra'&&['inicio','engorde'].includes(m.item)).slice().sort((a,b)=>receiptTimestamp(b)-receiptTimestamp(a));return sectionR2('Compras de alimento','<button type="button" class="btn" data-f51-cta="purchase" onclick="f51OpenReceive()">Registrar compra de alimento</button>'+f50History('compras',rows.map(f50PurchaseRow).join(''),{products:true}));}

/* Motor transaccional candidato. Sin datos de operación particulares. */