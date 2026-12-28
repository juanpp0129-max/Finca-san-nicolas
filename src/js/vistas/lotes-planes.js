function viewTracked(){
 const rows=db.trackedBirds.map(b=>[safe(b.code),safe(lot(b.origin)?.name||''),safe(lot(b.currentLot)?.name||''),feedAmount(b.priorGrams),money(trackedCarryCents(b)/100),feedAmount(receivingFeed(b)),feedAmount(b.priorGrams+receivingFeed(b)),b.status==='vivo'?'Vivo':b.status==='muerte'?'Baja':b.status==='regresado'?'Regresó al origen':safe(b.benefitCode||'Beneficiado')]);
 return rows.length?'<details class="card section"><summary>Pollos rezagados identificados</summary><p>Consumo previo estimado con el registro del lote de origen.</p>'+table(['ID','Origen','Destino','Alimento previo','Costo previo','Alimento estimado en destino','Total estimado','Estado'],rows)+'</details>':'';
}
function purchaseMethod(){
 return choose('purchaseMethod','Pago de la compra',[['','Selecciona el pago'],['credito','Por pagar'],['efectivo','Efectivo'],['nequi','Nequi']]);
}
function recordSupply(item,qty,cost,day,method,lid){
 if(!Number.isSafeInteger(qty)||qty<=0||!Number.isFinite(cost)||cost<=0||!Number.isSafeInteger(Math.round(cost*100))||!['credito','efectivo','nequi'].includes(method))throw Error('Revisa la cantidad, el valor y el pago de la compra');
 const purchase={id:id(),type:'compra',item,qty,cost,method:'credito',businessPurchase:true,date:purchaseDate(day),description:item==='cascarilla'?'Cascarilla':'Compra de pollitos',allocations:lid?splitCost(Math.round(cost*100),[lid],item):[]};
 const payment=method==='credito'?null:{id:id(),kind:'gasto',method,...paymentAmount(cost,cost,method),purchase:purchase.id,note:purchase.description,date:purchase.date};
 db.moves.push(purchase);
 if(payment)db.payments.push(payment);
}
function chickEntries(lid){return db.moves.filter(m=>m.type==='compra'&&m.item==='pollitos'&&m.allocations?.some(a=>a.lot===lid))}
function chickUnitPrice(l){const entries=chickEntries(l.id);if(!entries.length||!Number.isSafeInteger(Number(l.initial))||Number(l.initial)<=0)return null;const cents=entries.reduce((n,m)=>n+m.allocations.filter(a=>a.lot===l.id).reduce((v,a)=>v+a.cents,0),0);return cents/100/Number(l.initial);}
function chickPanel(l){
 const entries=chickEntries(l.id);
 if(entries.length)return '<div class="chick-cost"><b>Compra de pollitos · '+money(entries.reduce((n,m)=>n+m.allocations.filter(a=>a.lot===l.id).reduce((v,a)=>v+a.cents/100,0),0))+'</b>'+entries.map(m=>'<p>'+displayDate(m.date)+' · '+money(m.cost)+' '+editBtn('move',m.id)+'</p>').join('')+'</div>';
 return form('Registrar costo de los pollitos',field('lot','Lote','hidden','value="'+safe(l.id)+'"')+'<p>'+num(l.initial)+' pollitos recibidos</p>'+field('unitCost','Precio por pollito (COP)','text','inputmode="decimal"')+field('purchaseDate','Fecha de compra','date','value="'+safe(l.arrival)+'"')+purchaseMethod(),'costo-pollitos');
}
function beddingPanel(){
 const rows=db.moves.filter(m=>m.type==='compra'&&m.item==='cascarilla').map(m=>[m.date,num(m.qty),money(m.cost)]);
 return '<details class="card section"><summary>Cascarilla · registrar compra</summary>'+form('Compra de cascarilla',field('purchaseDate','Fecha de compra','date','value="'+date()+'"')+field('qty','Cantidad de pacas','number','min="1" step="1" value="1"')+purchaseCostField('Valor total (COP)')+choose('lot','Asignar costo',[['','Gasto general'],...db.lots.map(l=>[l.id,l.name])])+purchaseMethod(),'comprar-cascarilla')+'</details>'+(rows.length?'<div class="card"><h2>Compras de cascarilla</h2>'+table(['Fecha','Pacas','Valor total'],rows)+'</div>':'')+viewSupplyEdit();
}
function lotTarget(l){return Number(l.target)||42}
function guideLimit(l){
 const age=days(l.birth),target=Math.max(42,lotTarget(l));
 return Math.min(45,Math.max(target,alive(l)>0&&(age>target||db.moves.some(m=>m.type==='beneficio'&&m.lot===l.id)||(l.harvestPlan&&l.harvestPlan.qty<alive(l)))?45:target));
}
function advanceDay(day,n){return treatmentEnd(day,n+1)}
function receiptSource(p=db.nextReceiptPlan){
 return p?.sourceLot?db.lots.find(l=>l.id===p.sourceLot)||null:db.lots.find(l=>alive(l)>0&&!l.orderReceivedOn)||null;
}
function replacementPlan(l){
 const target=lotTarget(l),exit=advanceDay(l.birth,target),clean=advanceDay(exit,1),reuse=advanceDay(clean,1);
 const wanted=advanceDay(l.arrival,15),free=['1','2'].filter(c=>corralAvailable(c,date())),unknown=db.lots.some(x=>alive(x)>0&&!x.corral);
 const unassigned=db.lots.filter(x=>alive(x)>0&&!x.corral).length;const canStagger=l.orderCycle!=='exit'&&free.length>unassigned;
 const planned=db.nextReceiptPlan&&receiptSource()?.id===l.id?db.nextReceiptPlan.arrival:null;
 const booked=l.orderReceivedOn?null:l.orderBookedFor;
 const override=planned||booked||null;
 const delivery=override||(canStagger?wanted:reuse);
 const dow=new Date(delivery+'T12:00:00-05:00').getUTCDay();
 const friday=advanceDay(delivery,-((dow+2)%7));const sunday=advanceDay(friday,2);
 const window=override?[delivery,delivery]:canStagger?[friday,sunday]:[reuse,reuse];
 return {exit,clean,delivery,window,order:advanceDay(window[0],-7),unknown,canStagger,reuse,override,capacityWarning:!canStagger&&delivery<reuse};
}

function countdown(day){
 const n=Math.round((new Date(day+'T12:00:00')-new Date(date()+'T12:00:00'))/86400000);
 return n===0?'Hoy':n>0?'Falta'+(n===1?' 1 día':'n '+n+' días'):'Hace '+(-n)+(n===-1?' día':' días');
}
function planPanel(l){
 const p=replacementPlan(l),booked=l.orderReceivedOn?null:l.orderBookedFor;
 const hidden=field('lot','Lote','hidden','value="'+safe(l.id)+'"');
 const selected=(value,current)=>value===current?' selected':'';
 const ages=[...new Set([42,43,44,45,lotTarget(l)])].sort((a,b)=>a-b);
 const settings='<details><summary>Ajustar salida y pedido</summary>'+form('Programación',hidden+
 '<label>Edad de salida<select name="target">'+ages.map(n=>'<option value="'+n+'"'+selected(n,lotTarget(l))+'>'+n+' días</option>').join('')+'</select></label>'+
 '<label>Llegada del siguiente lote<select name="cycle"><option value="exit"'+selected('exit',l.orderCycle||'staggered')+'>Al salir este lote</option><option value="staggered"'+selected('staggered',l.orderCycle||'staggered')+'>15 días después de la entrada</option></select></label>','lot-plan')+'</details>';
 const same=!!booked&&booked>=p.window[0]&&booked<=p.window[1];
 return '<section class="section"><h3>Salida y próximo pedido</h3><p>Salida · '+displayDate(p.exit)+' · '+countdown(p.exit)+'</p><p>Encargar · '+displayDate(p.order)+' · '+countdown(p.order)+'</p><p>Limpieza prevista · '+displayDate(p.clean)+'</p><p>'+(p.override?'Recepción prevista':'Ventana de recepción')+' · '+p.window.map(displayDate).filter((x,i,a)=>i===0||x!==a[0]).join(' – ')+'</p>'+(p.unknown?'<p class="status-warn">Confirmar asignación de corral</p>':'')+
 (p.capacityWarning?'<p class="status-warn">Revisar disponibilidad del corral. Reutilización prevista: '+displayDate(p.reuse)+'</p>':'')+(booked?'<p>'+(same?'Pedido confirmado para ':'Pedido anterior confirmado para ')+displayDate(booked)+'</p>':'')+settings+
 (!l.orderReceivedOn?'<form data-action="confirm-order">'+hidden+field('delivery','Fecha confirmada por proveedor','date','min="'+date()+'" value="'+(p.delivery<date()?date():p.delivery)+'"')+'<button class="btn">'+(booked?'Confirmar cambio de entrega':'Marcar pedido confirmado')+'</button></form>':'<p>Recepción registrada · '+displayDate(l.orderReceivedOn)+'</p>')+'</section>';
}