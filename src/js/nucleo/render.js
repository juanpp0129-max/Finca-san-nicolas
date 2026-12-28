function render(){autoPending148=false;const changedPage148=document.body.dataset.page!==page;document.body.dataset.page=page;if(changedPage148){const ctx=document.querySelector('.f48-context');if(ctx)ctx.open=false;}const head=document.querySelector('.app-topbar');if(head)head.dataset.module=page;const region=document.getElementById('view');if(region)region.dataset.module=page;const sector=document.getElementById('sector-name137');if(sector)sector.textContent=place137();const avatar=$('#profile-top');if(avatar)avatar.innerHTML=profileAvatar();const back=$('#nav-back');if(back)back.hidden=page==='inicio'&&!navStack.length;$('#nav').innerHTML=pages.map(([k,v])=>`<button class="nav ${k===page?'active':''}" data-module="${k}" ${k===page?'aria-current="page"':''} onclick="go('${k}')">${ico141(icons141[k])}${safe(v.replace(/^[^ ]+ /,''))}</button>`).join('');$('#title').textContent=page==='inicio'?'Finca San Nicolás':pages.find(p=>p[0]===page)[1].replace(/^[^ ]+ /,'');$('#subtitle').textContent=page==='inicio'?'Panel operativo':({guia:'Dosificación y horarios',inventario:'Existencias y movimientos',lotes:'Crianza y seguimiento',beneficio:'Procesamiento y trazabilidad',ambiente:'Clima y manejo de corrales',consumos:'Consumo y conciliación',tratamientos:'Aplicaciones y retiro',ventas:'Ventas, cartera y clientes',clientes:'Clientes y cartera',finanzas:'Movimientos del negocio',respaldo:'Seguridad de los datos'}[page]||'');if(loadError136){$('#view').innerHTML='<div class="card section"><h2>Datos guardados</h2><p class="status-warn">No se pudo leer los datos guardados y no se cambió nada. Descarga los datos originales o recupera tu última copia.</p><button class="btn" onclick="exportUnreadable136()">Exportar datos originales para recuperación</button></div>';return;}$('#view').innerHTML=(['lotes','guia','ambiente','consumos','inventario','beneficio','ventas','tratamientos','finanzas'].includes(page)?f50Context():'')+views[page]();f50Init($('#view'));const clk=$('#top-clock');if(clk)clk.textContent=dateTimeCO(Date.now());const wt=$('#top-weather');if(wt){const w=sectorWeather();wt.textContent=w?num(w.current)+' °C · Exterior':'Clima exterior sin dato reciente'}document.querySelectorAll('form[data-action]').forEach(f=>{f.addEventListener('submit',submit);for(const ev of ['input','change'])f.addEventListener(ev,()=>f.dataset.dirty='1')});if(page==='respaldo')calcBultos();setupTabs();markLayout149($("#view"));syncExpense132();manualFeed145($("#view"));enhance141($("#view"));decorate145($("#view"))}async function submit(e){e.preventDefault();autoFeedToday();let f=e.currentTarget,a=f.dataset.action,v=Object.fromEntries(new FormData(f)),before=structuredClone(db),beforeStored=localStorage.getItem(KEY);try{normalize141(f,v);if('foodKg' in v)v.qty=enteredFood(v);if(a==='lot'){if(!v.name?.trim()||!['1','2'].includes(v.corral)||!v.arrivalTime)throw Error('Completa nombre, corral y hora real de recepción del lote');receivedTimestamp(v.arrival,v.arrivalTime,'recepción de los pollitos');if(!v.arrival||v.arrival>date()||!Number.isInteger(+v.initial)||+v.initial<1||!Number.isInteger(+v.arrivalAge)||+v.arrivalAge<1||+v.arrivalAge>5)throw Error('Revisa la fecha, la cantidad recibida y la edad de los pollitos');const birth=advanceDay(v.arrival,-Number(v.arrivalAge));if(!birth)throw Error('Fecha de llegada inválida');const lid=id();if(v.unitCost?.trim())recordSupply("pollitos",+v.initial,parsePurchaseCost(v.unitCost)*v.initial,v.arrival,v.purchaseMethod,lid);if(v.arrivalTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.arrivalTime))throw Error('Hora de recepción inválida');if(v.corral&&!corralAvailable(v.corral,v.arrival))throw Error('El corral no está disponible o falta confirmar su preparación');db.lots.push({corral:v.corral||null,id:lid,name:v.name,birth,arrival:v.arrival,arrivalTime:v.arrivalTime||null,arrivalAge:+v.arrivalAge,supplier:v.supplier?.trim()||'',initial:+v.initial,target:+v.target||42});if(v.plannedReceipt==='yes'){const source=receiptSource();if(source&&source.id!==lid){source.orderReceivedOn=v.arrival;source.orderReceivedLot=lid;}delete db.nextReceiptPlan;}}if(a==='traslado'){
 const from=lot(v.lot),to=lot(v.to),qty=Number(v.qty);
 if(!from||!to||from.id===to.id||from.arrival>date()||to.arrival>date()||alive(to)<=0||!Number.isInteger(qty)||qty<=0||qty>alive(from))throw Error('Revisa el origen, el destino y las aves disponibles');
 if(qty>alive(from)-trackedIn(from.id).length)throw Error('Este traslado solo admite aves del lote de origen aún sin ID de traslado');
 const at=Date.now(),share=feedShare(from.id,at),operation=id();
 const destinationBeforeGrams=servedBefore(to.id,at),destinationCount=alive(to)+qty;
 const next=db.trackedBirds.reduce((n,b)=>Math.max(n,Number(b.code.slice(2))||0),0);
 const birds=Array.from({length:qty},(_,i)=>({id:id(),code:'R-'+String(next+i+1).padStart(4,'0'),origin:from.id,currentLot:to.id,operation,birth:from.birth,transferredAt:date(),destinationBeforeGrams,destinationCount,priorGrams:share.grams,priorCents:share.cents,unvalued:share.unvalued,status:'vivo'}));
 db.moves.push({id:operation,type:'traslado',lot:from.id,to:to.id,qty,date:date(),occurredAt:new Date().toISOString()});
 db.trackedBirds.push(...birds);
}
if(a==='baja-rezagado'){
 const bird=db.trackedBirds.find(b=>b.id===v.tracked),at=new Date().toISOString(),home=bird&&homeTracked136(bird.origin).some(b=>b.id===bird.id),lid=home?bird.origin:bird?.currentLot;if(!bird||!lot(lid)||alive(lot(lid))<=0||!home&&bird.status!=='vivo')throw Error('No hay ave identificada disponible');if(home){bird.homeEndedAt=at;bird.homeEndKind='muerte';}else{bird.status='muerte';bird.endedAt=date();}db.moves.push({id:id(),type:'muerte',lot:lid,qty:1,...(home?{homeTrackingId:bird.id}:{trackingId:bird.id}),date:date(),occurredAt:at});
}
if(a==='muerte'){let l=lot(v.lot);if(!l||!Number.isInteger(+v.qty)||+v.qty<1||+v.qty>alive(l)-trackedIn(l.id).length)throw Error('La mortalidad debe ser un número entero entre 1 y las aves vivas');db.moves.push({id:id(),type:'muerte',lot:v.lot,qty:+v.qty,date:date(),occurredAt:new Date().toISOString()})}if(a==='compra'){
 const qty=Number(v.qty),cost=parsePurchaseCost(v.cost);
 if(!['inicio','engorde','bolsa_grande','bolsa_visceras'].includes(v.item)||!Number.isFinite(qty)||qty<=0||
    (v.item.startsWith('bolsa_')&&!Number.isSafeInteger(qty))||!Number.isFinite(cost)||cost<0||
    Math.abs(cost*100-Math.round(cost*100))>=1e-6||!['efectivo','nequi','credito','heredado','prestado'].includes(v.method))throw Error('Revisa el insumo, la cantidad y el valor de la entrada');
 if(cost===0&&!['prestado','heredado'].includes(v.method))throw Error('El valor de una compra debe ser mayor que cero.');
 const purchase={id:id(),type:'compra',item:v.item,qty,cost,method:v.method,date:purchaseDate(v.purchaseDate),originLot:lot(v.originLot)?.id||null};
 if(['inicio','engorde'].includes(purchase.item)){purchase.receivedAt=receivedTimestamp(purchase.date,v.receivedTime);setPackageInfo(purchase,v);}
 const payment=['efectivo','nequi'].includes(v.method)&&cost>0?await confirmedPayment136(cost,cost,v.method):null;
if(['inicio','engorde'].includes(purchase.item)&&!(await p2Confirmar154('Registrar '+feedName(purchase.item)+' · '+feedWeight(qty)+' · '+money(cost)+' · '+v.method+'?')))throw Error('Compra cancelada.');await checkPossibleDuplicate(purchase);db.moves.push(purchase);
 if(payment)db.payments.push({id:id(),kind:'gasto',method:v.method,...payment,purchase:purchase.id,note:'Compra '+v.item,date:purchase.date});
}if(a==='uso'){if(!['bolsa_grande','bolsa_visceras'].includes(v.item)||!Number.isSafeInteger(+v.qty)||+v.qty<1)throw Error('Ingresa una cantidad entera de bolsas mayor a cero');if(+v.qty>stock(v.item))throw Error('No hay existencias suficientes');db.moves.push({id:id(),type:'uso',item:v.item,qty:+v.qty,date:date()})}if(a==='confirm-meal'){await confirmMeal(v);}if(a==='reconcile-meals'){reconcileMeals(v);}if(a==='alimentacion'){if(await registerMealFromLedger136(v)){validateMovementChanges(before,db);save();refreshAfterCommit136();return;}const l=lot(v.lot),qty=Number(v.qty);if(!l||!['inicio','engorde'].includes(v.item)||!/^\d{4}-\d{2}-\d{2}$/.test(v.day)||v.day>date()||v.day<l.arrival||!Number.isFinite(qty)||qty<0||qty>10000)throw Error('Revisa lote, fecha, alimento y cantidad');let previous=db.moves.find(m=>m.type==='alimentacion'&&m.lot===v.lot&&m.date===v.day);if(previous?.mealRecords)throw Error('Este día ya tiene raciones individuales. Usa Editar en su historial o Alimentación para ajustar solo la ración correspondiente. No se borraron comidas.');let refund=previous?physicalQty(previous,v.item):0;if(qty>stock(v.item)+refund+1e-8)throw Error('Alimento insuficiente: revisa el inventario');if(previous){previous.revisions=[...(previous.revisions||[]),{at:new Date().toISOString(),qty:previous.qty,item:previous.item,automatic:!!previous.automatic,mealRecords:previous.mealRecords||null}];previous.qty=qty;previous.item=v.item;previous.automatic=false;delete previous.estimated;delete previous.source;delete previous.portions;delete previous.mealRecords;previous.updatedAt=new Date().toISOString()}else db.moves.push({id:id(),type:'alimentacion',lot:v.lot,item:v.item,qty,date:v.day});}if(a==='beneficio-grupo'){const qty=Number(v.qty),l=lot(v.lot);if(!Number.isInteger(qty)||qty<1||qty>100||!l||qty>alive(l))throw Error('Cantidad inválida o aves insuficientes');if(f.dataset.preparedQty!==String(qty)||f.dataset.preparedLot!==v.lot)throw Error('Pulsa Preparar pesos individuales después de elegir lote y cantidad');if(stock('bolsa_grande')<qty||stock('bolsa_visceras')<qty)throw Error('No hay bolsas suficientes para beneficiar todo el grupo');if(!v.date||Number.isNaN(new Date(v.date+'T12:00:00').getTime()))throw Error('Fecha inválida');const weights=Array.from({length:qty},(_,i)=>{const lbs=Number(v['lbs_'+i]),g=Number(v['g_'+i]);if(!Number.isInteger(lbs)||lbs<0||!Number.isInteger(g)||g<0||g>499||lbs*500+g<=0)throw Error('Peso inválido del pollo '+(i+1));return lbs*500+g});const identities=Array.from({length:qty},(_,i)=>v['tracked_'+i]||'');
const chosen=identities.filter(Boolean);
const traced=trackedIn(l.id);
if(new Set(chosen).size!==chosen.length||chosen.some(id=>!traced.some(b=>b.id===id))||qty-chosen.length>alive(l)-traced.length)throw Error('Identifica cada ave trasladada con su ID, sin repetirlo');
if(v.date>date())throw Error('El beneficio real no puede tener fecha futura');assertWithdrawal136(l.id,v.date);
const codes=JSON.parse(f.dataset.preparedCodes||'[]');if(codes.length!==qty||new Set(codes).size!==qty||codes.some(c=>!/^P-\d{4,}$/.test(c)||db.birds.some(b=>b.code===c)))throw Error('Los códigos cambiaron; prepara los pesos nuevamente');const operation=id();const newBirds=weights.map((weightGrams,i)=>({id:id(),code:codes[i],lot:v.lot,grams:weightGrams,weight:weightGrams/500,date:v.date,sold:false,benefitOperation:operation,trackingId:traced.find(t=>t.id===identities[i])?.returnedAt?undefined:identities[i]||undefined,homeTrackingId:traced.find(t=>t.id===identities[i])?.returnedAt?identities[i]:undefined}));db.birds.push(...newBirds);
newBirds.forEach(b=>{const tracked=traced.find(t=>t.id===(b.trackingId||b.homeTrackingId));if(tracked){if(b.homeTrackingId){tracked.homeEndedAt=b.date===date()?new Date().toISOString():new Date(b.date+'T23:59:59-05:00').toISOString();tracked.homeEndKind='beneficiado';}else{tracked.status='beneficiado';tracked.endedAt=b.date;}tracked.benefitCode=b.code}});
db.moves.push({id:id(),type:'beneficio',lot:v.lot,qty,date:v.date,operation,...(v.date===date()?{occurredAt:new Date().toISOString()}: {})});if(l.harvestPlan?.day===v.date){(l.harvestHistory??=[]).push({...l.harvestPlan,endedAt:new Date().toISOString()});delete l.harvestPlan;}for(const item of ['bolsa_grande','bolsa_visceras'])db.moves.push({id:id(),type:'uso',item,qty,date:v.date,operation});}if(a==='cliente')db.clients.push({id:id(),name:v.name,phone:v.phone});if(a==='venta'){let selected=[...f.querySelectorAll('input[name="birds"]:checked')].map(o=>o.value);if(!selected.length)throw Error('Selecciona al menos un pollo');if(new Set(selected).size!==selected.length)throw Error('Selección repetida');let birds=selected.map(i=>db.birds.find(b=>b.id===i&&!b.sold));if(birds.some(b=>!b))throw Error('Hay un pollo que ya no está disponible');if(birds.some(b=>b.reservation))throw Error('Hay pollos apartados');const code=birds.map(b=>b.code).join(', '),shippedGrams=birds.reduce((n,b)=>n+grams(b),0);
if(v.method==='apartado'){
 const r={id:id(),birds:selected,client:v.client,code,shippedGrams,status:'pending',date:date()};
 birds.forEach(b=>b.reservation=r.id);db.reservations.push(r);save();return;
}
if(v.method==='casa'){
 const costs=birds.map(birdProduction);
 if(costs.some(x=>x===null||x<=0))throw Error('Registra los costos del lote antes de retirar estos pollos');
 const cost=Math.round(costs.reduce((n,x)=>n+x,0)*100)/100;
 db.household.push({id:id(),birds:selected,code,cost,refunded:0,date:date()});
 birds.forEach(b=>b.sold=true);save();return;
}
if(['personal','negocio'].includes(v.method)){
 if(!Number.isSafeInteger(+v.price)||+v.price<=0)throw Error('Ingresa el valor por libra del canje');
 const total=Math.round(shippedGrams*(+v.price)/500);
 db.exchanges.push({id:id(),birds:selected,code,kind:v.method,client:v.client,price:+v.price,total,date:date()});
 birds.forEach(b=>b.sold=true);save();return;
}
if(!Number.isFinite(+v.price)||+v.price<=0)throw Error('Precio inválido');if(!['nequi','efectivo','credito'].includes(v.method))throw Error('Forma de pago inválida');const billed=await confirmedBill136(shippedGrams,+v.price,'lb',v.method);let s={id:id(),birds:birds.map(b=>b.id),bird:birds[0].id,code:birds.map(b=>b.code).join(', '),client:v.client,price:+v.price,unit:'lb',shippedGrams,...billed,method:v.method,...saleDue(v),date:date()};birds.forEach(b=>b.sold=true);db.sales.push(s);if(v.method!=='credito')db.payments.push({id:id(),kind:'cobro',method:v.method,amount:s.total,sale:s.id,note:'Venta '+s.code,date:date()})}if(['liquidar','cancelar-apartado','despachar'].includes(a)){
 const r=db.reservations.find(r=>r.id===v.reservation&&r.status===(a==='liquidar'?'dispatched':'pending'));
 if(!r)throw Error('El despacho ya no está pendiente');
 const birds=r.birds.map(id=>db.birds.find(b=>b.id===id&&b.reservation===r.id&&!b.sold));
 if(birds.some(b=>!b))throw Error('El inventario del despacho cambió');
 if(a==='despachar'){r.status='dispatched';r.dispatchedAt=date()}
 else if(a==='cancelar-apartado'){r.status='cancelled';birds.forEach(b=>delete b.reservation)}
 else {
  const rawGrams=Number(v.kg)*1000,receivedGrams=Math.round(rawGrams),price=Number(v.price);
  if(receivedGrams<=0||Math.abs(rawGrams-receivedGrams)>1e-7||!Number.isSafeInteger(receivedGrams)||!Number.isSafeInteger(price)||price<=0||!['credito','efectivo','nequi'].includes(v.method))throw Error('Revisa el peso, el precio y el pago');
  const bill61=await confirmedBill136(receivedGrams,price,'kg',v.method);const sale={id:id(),birds:r.birds,code:r.code,client:r.client,shippedGrams:r.shippedGrams,receivedGrams,price,unit:'kg',...bill61,method:v.method,...saleDue(v),date:date()};
  r.status='settled';r.sale=sale.id;
  birds.forEach(b=>{delete b.reservation;b.sold=true});db.sales.push(sale);
  if(v.method!=='credito')db.payments.push({id:id(),kind:'cobro',method:v.method,amount:sale.total,sale:sale.id,note:'Venta '+sale.code,date:sale.date});
 }
}
if(a==='editar-insumo'){
 const p=db.moves.find(x=>x.id===v.purchase&&editableSupply(x));
 const qty=Number(v.qty),cost=Number(v.cost),paid=Number(v.paid);
 if(!p||!v.description?.trim()||!['cascarilla','insumos'].includes(v.item)||!Number.isFinite(qty)||qty<=0||!Number.isFinite(cost)||cost<=0||Math.abs(cost*100-Math.round(cost*100))>=1e-6||!Number.isFinite(paid)||paid<0||paid>cost||(v.lot&&!lot(v.lot))||(v.item==='cascarilla'&&!Number.isSafeInteger(qty)))throw Error('Revisa la cantidad, el valor, el pago y el lote');
 const payment=paid?await confirmedPayment136(paid,cost,v.method):null;
 const old=db.payments.find(x=>x.purchase===p.id);
 const updated=payment?{id:old?.id||id(),kind:'gasto',method:v.method,...payment,purchase:p.id,note:'Pago compra '+v.description.trim(),date:old?.date||date()}:null;
 Object.assign(p,{date:purchaseDate(v.purchaseDate??p.date),description:v.description.trim(),item:v.item,qty,cost,allocations:v.lot?splitCost(Math.round(cost*100),[v.lot],v.item):[]});
 if(old)db.payments.splice(db.payments.indexOf(old),1,...(updated?[updated]:[]));
 else if(updated)db.payments.push(updated);
}
if(a==='plan-benefit'||a==='cancel-benefit'){
 const l=lot(v.lot);
 if(!l)throw Error('Selecciona un lote');
 if(a==='cancel-benefit'){if(l.harvestPlan)(l.harvestHistory??=[]).push({...l.harvestPlan,endedAt:new Date().toISOString()});delete l.harvestPlan;}
 else {
 const qty=Number(v.qty),hours=Number(v.hours),start=Date.parse(v.day+'T'+v.time+':00-05:00');
 if(!Number.isInteger(qty)||qty<1||qty>alive(l)||!Number.isInteger(hours)||hours<8||hours>12||!/^\d{2}:\d{2}$/.test(v.time)||!Number.isFinite(start)||start<=Date.now()||treatmentEnd(v.day,1)!==v.day||v.day<l.arrival)throw Error('Revisa la fecha, la hora y la cantidad del grupo');
 const tracked=trackedIn(l.id),own=alive(l)-tracked.length;let trackedIds=qty===alive(l)?tracked.map(b=>b.id):Array.from(f.querySelectorAll?.('input[name="harvestTracked"]:checked')||[],x=>x.value);if(tracked.length&&qty<alive(l)&&v.cohortConfirmed!=='yes')throw Error('Confirma cuáles rezagados integran el grupo de beneficio.');if(new Set(trackedIds).size!==trackedIds.length||trackedIds.some(key=>!tracked.some(b=>b.id===key))||trackedIds.length>qty||qty-trackedIds.length>own)throw Error('La cantidad de aves propias y rezagadas del grupo no coincide.');if(l.harvestPlan)(l.harvestHistory??=[]).push({...l.harvestPlan,endedAt:new Date().toISOString()});l.harvestPlan={day:v.day,time:v.time,qty,hours,trackedIds,createdAt:new Date().toISOString()};
 }
}
if(a==='internal-settlement'){const [creditor,debtor]=JSON.parse(v.pair),p=crossLotBalances().find(x=>x.creditor===creditor&&x.debtor===debtor),cents=Math.round(Number(v.amount)*100);if(!p||!Number.isSafeInteger(cents)||cents<=0||cents>p.cents||!v.note?.trim())throw Error('Revisa el saldo interno y el valor a compensar');(db.internalSettlements??=[]).push({id:id(),creditor,debtor,cents,note:v.note.trim(),date:date()});}
if(a==='corral-assign'){const l=lot(v.lot);if(!l||alive(l)<=0||!['1','2'].includes(v.corral)||!corralAvailable(v.corral,date(),l.id))throw Error('El corral no está disponible');l.corral=v.corral;}
if(a==='corral-ready'){if(!['1','2'].includes(v.corral)||db.lots.some(l=>l.corral===v.corral&&alive(l)>0))throw Error('El corral sigue ocupado');db.corralReady={...db.corralReady,[v.corral]:date()};}
if(a==='next-receipt-plan'){
 const qty=Number(v.qty),rawAge=String(v.age||'').trim(),match=rawAge.match(/^([1-5])(?:\s*[-–]\s*([1-5]))?$/),ageMin=rawAge?Number(match?.[1]):1,ageMax=rawAge?Number(match?.[2]||match?.[1]):5,age=ageMax;if(!Number.isSafeInteger(qty)||qty<1||qty>100000||!Number.isInteger(ageMin)||!Number.isInteger(ageMax)||ageMin>ageMax||!v.arrival||v.arrival<date()||treatmentEnd(v.arrival,1)!==v.arrival)throw Error('Revisa fecha, cantidad y edad prevista');const source=v.sourceLot?lot(v.sourceLot):receiptSource();if(v.sourceLot&&(!source||source.orderReceivedOn))throw Error('Selecciona el lote de referencia disponible');const arrivalTime=String(v.arrivalTime||'');if(arrivalTime&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(arrivalTime))throw Error('Hora prevista inválida');db.nextReceiptPlan={qty,age,ageMin,ageMax,ageUnknown:!rawAge,arrival:v.arrival,...(arrivalTime?{arrivalTime}:{}),...(source?{sourceLot:source.id}:{})};
}
if(a==='cancel-next-receipt')delete db.nextReceiptPlan;
if(a==='lot-plan'){
 const l=lot(v.lot),target=Number(v.target);
 if(!l||!Number.isSafeInteger(target)||(![42,43,44,45].includes(target)&&target!==lotTarget(l))||!['exit','staggered'].includes(v.cycle))throw Error('Revisa la programación del lote');
 l.target=target;l.orderCycle=v.cycle;
}
if(a==='confirm-order'){
 const l=lot(v.lot);if(!l)throw Error('Selecciona un lote');
 const p=replacementPlan(l);if(p.unknown)throw Error('Asigna los corrales activos antes de confirmar el pedido');if(!p.canStagger&&alive(l)>0&&date()>=p.exit)throw Error('Actualiza la fecha de salida antes de confirmar otra recepción');if(l.orderReceivedOn||!v.delivery||v.delivery<date()||treatmentEnd(v.delivery,1)!==v.delivery||(!p.canStagger&&v.delivery<p.reuse))throw Error('Confirma una fecha válida con corral disponible');l.orderBookedFor=v.delivery;l.orderConfirmedOn=date();if(db.nextReceiptPlan&&receiptSource()?.id===l.id)db.nextReceiptPlan={...db.nextReceiptPlan,arrival:v.delivery,sourceLot:l.id};
}
if(a==='costo-pollitos'){
 const l=lot(v.lot);
 if(!l||chickEntries(l.id).length)throw Error('El lote ya tiene costo registrado o no está disponible');
 recordSupply('pollitos',Number(l.initial),parsePurchaseCost(v.unitCost)*l.initial,v.purchaseDate,v.purchaseMethod,l.id);
}
if(a==='comprar-cascarilla'){
 if(v.lot&&!lot(v.lot))throw Error('Selecciona un lote disponible');
 recordSupply('cascarilla',Number(v.qty),parsePurchaseCost(v.cost),v.purchaseDate,v.purchaseMethod,v.lot);
}
if(a==='uso-general')consumeGeneral132(v);
if(a==='equipo-distribuir')allocateEquipment132(v);
if(a==='gasto-directo'){const cost=parsePurchaseCost(v.cost),qty=Number(v.qty),day=purchaseDate(v.purchaseDate),paid=v.paymentMode==='total'?cost:v.paymentMode==='parcial'?Number(v.paid):0;cashLocked(day);const item=v.item,desc=(item==='flete'?'Transporte':item==='cascarilla'?'Cascarilla':item==='melaza'?'Melaza':v.description?.trim()),kind=['melaza','otro','equipo','compartido'].includes(item)?'insumos':item;const ids=['melaza','equipo','compartido'].includes(item)?[]:v.assign==='shared'?[...f.querySelectorAll('input[name=shareLots]:checked')].map(x=>x.value):v.assign==='single'?[v.lot]:[];if(!['flete','cascarilla','melaza','otro','equipo','compartido'].includes(item)||!desc||!Number.isFinite(qty)||qty<=0||(item==='cascarilla'&&!Number.isSafeInteger(qty))||cost<=0||!['total','parcial','credito'].includes(v.paymentMode)||!Number.isFinite(paid)||paid<0||paid>cost||(v.paymentMode==='parcial'&&paid<=0)||!['general','single','shared'].includes(v.assign)||ids.some(x=>!lot(x))||(v.assign==='shared'&&ids.length<2))throw Error('Revisa el concepto, cantidad, valor, pago y lotes.');if(db.moves.some(m=>m.type==='compra'&&m.item===kind&&m.date===day&&Number(m.qty)===qty&&Math.round(m.cost*100)===Math.round(cost*100))&&!(await p2Confirmar154('Ya existe una compra de este insumo, cantidad y valor en la misma fecha. ¿Es otra compra diferente?')))throw Error('No se registró un duplicado.');const p={id:id(),type:'compra',item:kind,qty,cost,description:desc,businessPurchase:true,method:'credito',date:day,allocations:ids.length?splitCost(Math.round(cost*100),ids,kind):[]};if(!ids.length&&['melaza','equipo','compartido'].includes(item)){p.supplyClass=item==='equipo'?'equipo':'consumible';p.supplyUnit=item==='melaza'?'kg':item==='compartido'&&['kg','g','L','mL','unidad'].includes(v.supplyUnit)?v.supplyUnit:'unidad';}const payment=paid?await confirmedPayment136(paid,cost,v.method):null;db.moves.push(p);if(payment)db.payments.push({id:id(),kind:'gasto',method:v.method,...payment,purchase:p.id,note:'Pago compra '+desc,date:date()});}
if(a==='compra-mixta'){
 const cost=parsePurchaseCost(v.cost),qty=Number(v.qty),price=Number(v.price),paid=Number(v.paid);
 const shared=[...f.querySelectorAll('input[name="shareLots"]:checked')].map(x=>x.value);
 const allocations=shared.length?shared:v.lot?[v.lot]:[];
 if((shared.length&&(v.lot||!['flete','insumos','cascarilla'].includes(v.item)))||new Set(allocations).size!==allocations.length||allocations.some(id=>!lot(id)))throw Error('Revisa los lotes del gasto compartido');
 const selected=[...f.querySelectorAll('input[name="birds"]:checked')].map(x=>x.value);
 const birds=selected.map(id=>available().find(b=>b.id===id));
 if((v.item==='cascarilla'&&!Number.isSafeInteger(qty))||!v.description?.trim()||!['inicio','engorde','pollitos','flete','insumos','cascarilla'].includes(v.item)||!Number.isFinite(qty)||qty<=0||!Number.isSafeInteger(Math.round(cost*100))||cost<=0||!Number.isFinite(paid)||paid<0||!['efectivo','nequi'].includes(v.method)||birds.some(b=>!b)||new Set(selected).size!==selected.length||(selected.length&&(!Number.isFinite(price)||price<=0))||((v.item==='pollitos'||v.lot)&&!lot(v.lot)))throw Error('Revisa la compra, el lote y los pollos del canje');
 const barter=selected.length?(await confirmedBill136(birds.reduce((n,b)=>n+grams(b),0),price,'lb','nequi')).total:0;
 const left=(Math.round(cost*100)-Math.round(barter*100))/100;
 if(left<0||paid>left)throw Error('El canje y el pago superan el valor de la compra');
 const payment=paid?await confirmedPayment136(paid,left,v.method):null;
 const purchase={id:id(),type:'compra',item:v.item,qty,cost,barter,description:v.description.trim(),businessPurchase:true,method:'credito',date:purchaseDate(v.purchaseDate)};
 if(['inicio','engorde'].includes(purchase.item)){purchase.receivedAt=receivedTimestamp(purchase.date,v.receivedTime);setPackageInfo(purchase,v);}
 if(allocations.length&&!['inicio','engorde'].includes(v.item))purchase.allocations=splitCost(Math.round(cost*100),allocations,v.item);
if(['inicio','engorde'].includes(purchase.item)&&!(await p2Confirmar154('Registrar '+feedName(purchase.item)+' · '+feedWeight(qty)+' · '+money(cost)+' · '+v.method+'?')))throw Error('Compra cancelada.');await checkPossibleDuplicate(purchase);db.moves.push(purchase);
 if(payment)db.payments.push({id:id(),kind:'gasto',method:v.method,...payment,purchase:purchase.id,note:'Pago compra '+purchase.description,date:date()});
 if(selected.length){
  db.exchanges.push({id:id(),kind:'negocio',purchase:purchase.id,birds:selected,code:birds.map(b=>b.code).join(', '),price,total:barter,date:date()});
  birds.forEach(b=>b.sold=true);
 }
}
if(a==='reintegro-casa'){
 const h=db.household.find(x=>x.id===v.household);
 if(!h)throw Error('Selecciona el consumo');
 const payment=await confirmedPayment136(v.amount,h.cost-h.refunded,v.method);
 h.refunded=Math.round((h.refunded+payment.applied)*100)/100;
 db.payments.push({id:id(),kind:'reintegro',method:v.method,...payment,household:h.id,note:'Reintegro consumo de casa',date:date()});
}
if(a==='pago-compra'){
 const purchase=pendingPurchases().find(p=>p.id===v.purchase);
 if(!purchase)throw Error('Selecciona una compra pendiente');
 const payment=await confirmedPayment136(v.amount,purchaseBalance(purchase),v.method);
 db.payments.push({id:id(),kind:'gasto',method:v.method,...payment,purchase:purchase.id,note:'Pago compra '+feedNameForPurchase(purchase.item),date:date()});
}
if(a==='abono'){
 const sale=db.sales.find(s=>s.id===v.sale&&Math.round((s.total-spent(s))*100)>0);
 if(!sale)throw Error('Selecciona una venta con saldo sin cobro registrado');
 cashLocked(date());
 const payment=await confirmedPayment136(v.amount,sale.total-spent(sale),v.method);
 db.payments.push({id:id(),kind:'cobro',method:v.method,...payment,note:'Abono '+sale.code,sale:sale.id,date:date()});
}if(a==='tratamiento'){
 const dose=Number(v.dose),labelLiters=Number(v.labelLiters),drinkLiters=Number(v.drinkLiters),duration=Number(v.duration);
 const start=new Date(v.start+'T12:00:00'),amount=dose*drinkLiters/labelLiters;
 if(!lot(v.lot)||v.start<lot(v.lot).arrival||!v.product?.trim()||!v.instruction?.trim()||!['g','ml'].includes(v.unit)||![dose,labelLiters,drinkLiters,amount].every(x=>Number.isFinite(x)&&x>0)||!/^\d{4}-\d{2}-\d{2}$/.test(v.start)||Number.isNaN(start.getTime())||treatmentEnd(v.start,1)!==v.start||!Number.isInteger(duration)||duration<1||duration>365)throw Error('Revisa los datos de la aplicación');
 db.treatments.push({id:id(),lot:v.lot,product:v.product.trim(),instruction:v.instruction.trim(),dose,labelLiters,drinkLiters,unit:v.unit,amount,start:v.start,duration,end:treatmentEnd(v.start,duration),withdrawalDays:withdrawal136(v.withdrawalDays)});
}
if(a==='aprobar-cierre'){
 const operations=[...db.sales,...db.exchanges.filter(x=>x.kind==='negocio'&&x.purchase)];
 if(operations.some(op=>!(op.birds||[op.bird]).length||(op.birds||[op.bird]).some(id=>{
  const bird=db.birds.find(b=>b.id===id);
  return !bird||!lot(bird.lot)||!lotProduction(bird.lot).complete||db.trackedBirds.some(t=>t.id===bird.trackingId&&t.unvalued);
 })))throw Error('Completa los costos trazables y cierra los lotes antes de aprobar el reparto');

 const reference=v.reference?.trim(),reserve=Number(v.reserve);
 if(!reference||v.reserve===''||!Number.isFinite(reserve)||reserve<0||v.confirmed!=='yes'||db.approvedClosings.some(c=>c.reference.toLowerCase()===reference.toLowerCase()))throw Error('Revisa la referencia, la reserva y la confirmación del cierre');
 const parts=distribution(reserve);
 if(!Number.isFinite(parts[0])||parts[0]<=0)throw Error('No hay utilidad disponible para repartir después de cubrir la reserva y las obligaciones');
 db.approvedClosings.push({id:id(),reference,reserve,parts,date:date(),snapshot:{result:currentResult(),cash:cash(),nequi:nequi(),obligations:pendingPurchases().map(p=>({id:p.id,balance:purchaseBalance(p)})),costs:closedCosts(db,date())}});
}
if(a==='compensar-propietario'){
 const closing=db.approvedClosings.find(c=>c.id===v.closing),amount=Number(v.amount);
 if(!closing||!Number.isFinite(amount)||amount<=0||Math.abs(amount*100-Math.round(amount*100))>=1e-6||amount>closingOwnerAvailable(closing)||amount>ownerBalance())throw Error('La compensación supera el saldo del propietario o su parte disponible del cierre');
 db.ownerOffsets.push({id:id(),closing:closing.id,reference:closing.reference,amount,date:date()});
}
if(a==='saldos'){cashLocked();const nequi=checkNum(v.nequi,0),cash=checkNum(v.cash,0);if(db.payments.length&&!(await p2Confirmar154('¿Corregir los saldos de apertura? Se conservan todos los movimientos.')))return;(db.correctionLog??=[]).push({kind:'opening',at:new Date().toISOString(),before:{nequi:db.openingNequi,cash:db.openingCash},after:{nequi,cash}});db.openingNequi=nequi;db.openingCash=cash}validateMovementChanges(before,db);save();refreshAfterCommit136();if(document.getElementById)toast141("Registro guardado")}catch(err){db=before;if(beforeStored===null){if(localStorage.removeItem)localStorage.removeItem(KEY)}else if(localStorage.getItem(KEY)!==beforeStored)localStorage.setItem(KEY,beforeStored);alert(err.message)}}function exportUnreadable136(){const raw=localStorage.getItem(KEY);if(raw===null)return alert('No hay datos originales');const name='recuperacion-avicola-'+date()+'.txt';if(window.FincaAndroid){FincaAndroid.exportFile(name,'text/plain',raw);return;}const u=URL.createObjectURL(new Blob([raw],{type:'text/plain'})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}