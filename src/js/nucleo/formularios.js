async function goForm(p,action){const tabs={'compra':'entradas','venta':'nueva','cliente':'clientes','alimentacion':'registro','compra-mixta':'gastos','gasto-directo':'gastos','abono':'cartera'};if(!(await goTab(p,tabs[action]||'')))return;const f=document.querySelector('form[data-action="'+action+'"]');if(!f)return;let el=f.parentElement;while(el){if(el.tagName==='DETAILS')el.open=true;el=el.parentElement;}f.scrollIntoView?.({block:'start'});}

function receiptForecastPanel(){
 const p=db.nextReceiptPlan,l=receiptSource(),options=db.lots.filter(x=>!x.orderReceivedOn&&(alive(x)>0||x.id===l?.id)),suggested=p?.arrival||(l?replacementPlan(l).window[0]:date());
 const sourceField=options.length>1?'<label>Lote de referencia<select name="sourceLot">'+options.map(x=>'<option value="'+safe(x.id)+'"'+(x.id===l?.id?' selected':'')+'>'+safe(x.name)+'</option>').join('')+'</select></label>':options.length===1?field('sourceLot','Lote de referencia','hidden','value="'+safe(options[0].id)+'"'):'';
 return sectionR2('Próxima recepción · previsión', (p?rowsR2([['Fecha prevista',displayDate(p.arrival)],['Hora prevista',p.arrivalTime?safe(p.arrivalTime):'Por confirmar · estimación día completo'],['Aves previstas',num(p.qty)],['Edad al ingreso',p.ageUnknown?'Por confirmar · previsión 1–5 días':p.ageMin&&p.ageMin!==p.ageMax?p.ageMin+'–'+p.ageMax+' días':p.age+' días']])+(p.arrival<date()?'<p class="status-warn">Actualizar fecha de recepción</p>':''):'')+form(p?'Modificar recepción':'Planificar recepción',sourceField+field('arrival','Fecha prevista','date','min="'+date()+'" value="'+safe(suggested<date()?date():suggested)+'"')+'<label>Hora prevista (opcional)<input name="arrivalTime" type="time" value="'+safe(p?.arrivalTime||'')+'"></label>'+field('qty','Cantidad prevista de aves','number','min="1" max="100000" value="'+(p?.qty||'')+'"')+`<div><label>Edad estimada al ingreso (opcional)</label><input name="age" type="text" inputmode="text" placeholder="Ej. 3-5" value="${safe(p?.ageUnknown?'':p?.ageMin&&p.ageMin!==p.ageMax?p.ageMin+'-'+p.ageMax:p?.age||'')}"></div>`,'next-receipt-plan')+(p?'<form data-action="cancel-next-receipt"><button class="btn secondary">Cancelar previsión</button></form>':'')+'<p class="minor">La fecha se aplica a la programación y a la previsión de alimento; no registra ingresos de aves ni de inventario.</p>');
}

// Distinguish an erroneous record (never moved) from a real physical return.
function cancelWrongTransfer133(key){
 const m=db.moves.find(x=>x.id===key&&x.type==='traslado'&&!x.returnOf);if(!m)throw Error('Traslado no encontrado');cashLocked(m.date);
 const at=movementAt(m),birds=db.trackedBirds.filter(b=>b.operation===m.id),lids=[m.lot,m.to];if(!m.occurredAt||birds.length!==m.qty||birds.some(b=>b.status!=='vivo'||b.currentLot!==m.to||b.returnedAt))throw Error('El traslado tiene movimientos vinculados.');
 if(db.moves.some(x=>x!==m&&['traslado','beneficio'].includes(x.type)&&lids.some(l=>x.lot===l||x.to===l)&&movementAt(x)>=at)||db.moves.some(x=>x.trackingId&&birds.some(b=>b.id===x.trackingId)))throw Error('Existen movimientos posteriores vinculados.');
 const before=structuredClone(db),affected=[];
 for(const x of db.moves.filter(x=>x.type==='alimentacion'&&lids.includes(x.lot)&&x.date>=m.date)){
  if(!x.mealRecords)throw Error('Existe un consumo diario sin horarios; no se puede corregir automáticamente.');
  const l=lot(x.lot),age=ageOn(l,x.date);for(const [i,r] of Object.entries(x.mealRecords))if(slotAt(l,x.date,age,+i)>=at)affected.push({x,l,age,i:+i,r,old:slotGrams(l,x.date,age,+i)});
 }
 for(const b of birds)if(b.previousEpisode){const prev=db.trackedBirds.find(x=>x.id===b.previousEpisode&&x.nextEpisode===b.id);if(!prev)throw Error('Historia previa de identidad no encontrada');delete prev.nextEpisode;delete prev.retransferAt;}db.moves=db.moves.filter(x=>x!==m);db.trackedBirds=db.trackedBirds.filter(b=>b.operation!==m.id);
 for(const z of affected){const {x,l,age,i,r,old}=z,newGrams=slotGrams(l,x.date,age,i);if(newGrams===old)continue;
  if(!r.automatic||r.source==='ajuste-programado'||r.correctedAt||r.suppliedAt||r.acceptedAt||r.grams!==old)throw Error('Hay una ración ajustada manualmente; se conserva sin cambios.');
  cashLocked(x.date);r.grams=newGrams;x.qty=Object.values(x.mealRecords).reduce((n,v)=>n+v.grams,0)/1000;
 }
 (db.correctionLog??=[]).push({kind:'transfer-cancel',at:new Date().toISOString(),before:{move:structuredClone(m),birds:structuredClone(birds)},adjusted:affected.filter(z=>z.r.grams!==z.old).map(z=>({move:z.x.id,slot:z.i,before:z.old,after:z.r.grams}))});
 validateMovementChanges(before,db);return true;
}