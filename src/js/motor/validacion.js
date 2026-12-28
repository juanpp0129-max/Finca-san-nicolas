function txAssert136(ok,msg){if(!ok)throw Error(msg);}
function txDay136(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;}
function txCents136(v){return typeof v==='number'&&Number.isSafeInteger(Math.round(v*100))&&Math.abs(v*100-Math.round(v*100))<1e-6;}
function txRows136(d,k){return Array.isArray(d[k])?d[k]:[];}
function txInventory136(d){
 const products=['inicio','engorde','bolsa_grande','bolsa_visceras'],ev=[];
 for(const m of txRows136(d,'moves')){
  for(const e of stockEvents(m)){
   if(!products.includes(e.m.item))continue;
   const q=Math.round(stockDelta({...e.m,qty:e.qty})*1000);
   txAssert136(Number.isSafeInteger(q)&&Number.isFinite(e.at),'Inventario: cantidad u hora inválida '+m.id);
   if(!q)continue;
   const p=m.type==='compra'?m.packageInfo:null;
   ev.push({item:e.m.item,at:e.at,phase:m.type==='compra'?0:m.type==='conciliacion'?3:2,key:m.id||'',physical:q,closed:p?q:0});
   if(p)for(const t of p.opened||[]){const at=Date.parse(t);txAssert136(Number.isFinite(at)&&at>=e.at,'Apertura anterior a recepción');ev.push({item:e.m.item,at,phase:1,key:m.id||'',physical:0,closed:-p.grams});}
  }
 }
 ev.sort((a,b)=>a.at-b.at||a.phase-b.phase||String(a.key).localeCompare(String(b.key)));
 const out={};for(const item of products){let physical=0,closed=0;out[item]=[];for(const e of ev.filter(x=>x.item===item)){physical+=e.physical;closed+=e.closed;out[item].push({at:e.at,phase:e.phase,physical,closed,usable:physical-closed});}}
 return out;
}
function txCompareInventory136(before,after,strict=false){
 const a=txInventory136(before),b=txInventory136(after);
 for(const item of Object.keys(b)){
  // Comparar estados después de cada fase de cada instante; entradas y aperturas preceden consumo.
  const keys=[...new Set([...a[item],...b[item]].map(x=>x.at*4+x.phase))].sort((x,y)=>x-y);
  let i=0,j=0,old={physical:0,closed:0,usable:0},now={physical:0,closed:0,usable:0};
  for(const k of keys){while(i<a[item].length&&a[item][i].at*4+a[item][i].phase<=k)old=a[item][i++];while(j<b[item].length&&b[item][j].at*4+b[item][j].phase<=k)now=b[item][j++];
   for(const field of ['physical','closed','usable']){const floor=strict?0:Math.min(0,old[field]);txAssert136(now[field]>=floor,`Inventario ${item}: ${field==='usable'?'alimento disponible (bultos abiertos)':field==='closed'?'bultos cerrados':'saldo físico'} insuficiente a ${new Date(Math.floor(k/4)).toISOString()}`);}
  }
 }
 return b;
}
function txBirdTimeline136(d,l){
 const at=Date.parse(l.arrival+'T'+(l.arrivalTime||'00:00')+':00-05:00');
 txAssert136(Number.isFinite(at)&&Number.isSafeInteger(l.initial)&&l.initial>0,'Recepción de aves inválida');
 const events=[{at,phase:0,delta:l.initial,key:l.id}];
 for(const m of txRows136(d,'moves')){if(!['muerte','beneficio','traslado'].includes(m.type))continue;if(m.lot!==l.id&&!(m.type==='traslado'&&m.to===l.id))continue;
  txAssert136(m.type!=='traslado'||(m.lot&&m.to&&m.lot!==m.to&&d.lots.some(x=>x.id===m.lot)&&d.lots.some(x=>x.id===m.to)),'Traslado sin origen/destino distintos');
  const t=movementAt(m);txAssert136(Number.isFinite(t)&&t>=at&&Number.isSafeInteger(m.qty)&&m.qty>0,'Movimiento de aves anterior a recepción o cantidad inválida');
  // Un traslado es una salida y una entrada con la misma identidad e instante.
  events.push({at:t,phase:1,key:m.id||'',delta:m.type==='traslado'&&m.to===l.id?m.qty:-m.qty});
 }
 events.sort((a,b)=>a.at-b.at||a.phase-b.phase||String(a.key).localeCompare(String(b.key)));
 let n=0;for(const e of events){n+=e.delta;txAssert136(n>=0,`Aves negativas en ${l.name||l.id} a ${new Date(e.at).toISOString()}`);}
 const tracked=txRows136(d,'trackedBirds').filter(b=>b.currentLot===l.id&&b.status==='vivo');txAssert136(n>=tracked.length,'Menos aves que rezagados identificados');return n;
}
function txCorrals136(d){const events=[];for(const l of d.lots){if(!l.corral)continue;txAssert136(['1','2'].includes(l.corral),'Corral inválido');events.push({at:Date.parse(l.arrival+'T'+(l.arrivalTime||'00:00')+':00-05:00'),lid:l.id,corral:l.corral,delta:l.initial});for(const m of d.moves){if(!['muerte','beneficio','traslado'].includes(m.type))continue;if(m.lot===l.id)events.push({at:movementAt(m),lid:l.id,corral:l.corral,delta:-m.qty});if(m.type==='traslado'&&m.to===l.id)events.push({at:movementAt(m),lid:l.id,corral:l.corral,delta:m.qty});}}events.sort((a,b)=>a.at-b.at);const counts=new Map();for(let i=0;i<events.length;){const at=events[i].at;while(i<events.length&&events[i].at===at){const e=events[i++];counts.set(e.lid,(counts.get(e.lid)||0)+e.delta);}for(const c of ['1','2']){const active=d.lots.filter(l=>l.corral===c&&(counts.get(l.id)||0)>0);txAssert136(active.length<=1,'Corral ocupado por otro lote en la historia: '+c);}}}
function txSemantic136(d){
 const lots=new Map(d.lots.map(x=>[x.id,x])),birds=new Map(d.birds.map(x=>[x.id,x])),purchases=new Map(d.moves.filter(m=>m.type==='compra').map(m=>[m.id,m])),sales=new Map(d.sales.map(s=>[s.id,s])),house=new Map(d.household.map(h=>[h.id,h]));
 const moves=new Set(['compra','uso','alimentacion','conciliacion','muerte','beneficio','traslado']);const items=new Set(['inicio','engorde','bolsa_grande','bolsa_visceras','pollitos','flete','insumos','cascarilla']);
 for(const m of d.moves){txAssert136(moves.has(m.type),'Tipo de movimiento desconocido: '+m.type);if(m.item!==undefined)txAssert136(items.has(m.item),'Producto inválido: '+m.item);
  if(['inicio','engorde','bolsa_grande','bolsa_visceras'].includes(m.item)&&['compra','uso','alimentacion','conciliacion'].includes(m.type)){const scale=m.item.startsWith('bolsa_')?1:1000;txAssert136(Number.isSafeInteger(Math.round(m.qty*scale))&&Math.abs(m.qty*scale-Math.round(m.qty*scale))<1e-6,'Cantidad de inventario fuera de unidad mínima');}
  if(m.type==='compra'){txAssert136(items.has(m.item)&&m.qty>0&&txCents136(m.cost)&&m.cost>=0,'Compra inválida');if(m.method!==undefined)txAssert136(['efectivo','nequi','credito','heredado','prestado'].includes(m.method),'Medio de compra inválido');if(m.barter!==undefined)txAssert136(txCents136(m.barter)&&m.barter>=0&&m.barter<=m.cost,'Canje de compra inválido');let allocated=0;for(const a of m.allocations||[]){txAssert136(lots.has(a.lot)&&Number.isSafeInteger(a.cents)&&a.cents>=0,'Asignación de costo inválida');allocated+=a.cents;}txAssert136(allocated<=Math.round(m.cost*100),'Asignaciones exceden costo de compra');}
  if(m.type==='alimentacion'){txAssert136(lots.has(m.lot)&&['inicio','engorde'].includes(m.item)&&m.date>=lots.get(m.lot).arrival,'Alimentación sin lote o producto válido o anterior a recepción');for(const r of Object.values(m.mealRecords||{})){const actual=r.suppliedAt||r.scheduledAt;if(actual)txAssert136(Number.isFinite(Date.parse(actual))&&Date.parse(actual)<=Date.now()&&bogotaClock(new Date(actual)).day===m.date,'Ración con hora efectiva inválida');}}
  if(['muerte','beneficio','traslado'].includes(m.type)&&m.occurredAt!==undefined)txAssert136(Number.isFinite(Date.parse(m.occurredAt))&&Date.parse(m.occurredAt)<=Date.now()&&bogotaClock(new Date(m.occurredAt)).day===m.date,'Hora de movimiento de aves inválida');
  if(m.type==='uso')txAssert136(['bolsa_grande','bolsa_visceras','inicio','engorde'].includes(m.item),'Uso de inventario inválido');
  if(m.type==='traslado')txAssert136(lots.has(m.lot)&&lots.has(m.to)&&m.lot!==m.to,'Traslado inválido');
 }
 const final=new Map(),reserved=new Map(),settledSales=new Set();
 function ids(r){const a=r.birds||(r.bird?[r.bird]:[]);txAssert136(Array.isArray(a)&&a.length>0&&new Set(a).size===a.length&&a.every(id=>birds.has(id)),'Salida comercial sin aves únicas y válidas');return a;}
 for(const [name,rows] of [['venta',d.sales],['canje',d.exchanges],['casa',d.household]])for(const r of rows){txAssert136(txDay136(r.date),'Fecha comercial inválida');if(name==='venta'){txAssert136(txCents136(r.total)&&r.total>0&&['credito','efectivo','nequi'].includes(r.method),'Venta inválida');if(r.unit!==undefined)txAssert136(['lb','kg'].includes(r.unit),'Unidad de venta inválida');}if(name==='canje'){txAssert136(txCents136(r.total)&&r.total>0&&['personal','negocio'].includes(r.kind),'Canje inválido');if(r.purchase)txAssert136(purchases.has(r.purchase)&&r.kind==='negocio'&&purchases.get(r.purchase).date<=r.date,'Canje sin compra compatible');}if(name==='casa')txAssert136(txCents136(r.cost)&&r.cost>=0,'Consumo de casa inválido');for(const id of ids(r)){txAssert136(!final.has(id),'Ave con más de una salida comercial: '+id);txAssert136(birds.get(id).date<=r.date,'Salida anterior al beneficio');final.set(id,{name,row:r});}}
 for(const r of d.reservations){txAssert136(['pending','dispatched','settled','cancelled'].includes(r.status),'Estado de reserva inválido');if(r.status==='cancelled')continue;const bs=ids(r);if(r.status==='settled'){const s=sales.get(r.sale);txAssert136(!settledSales.has(r.sale),'Una venta no puede liquidar dos reservas');settledSales.add(r.sale);txAssert136(s&&JSON.stringify([...ids(s)].sort())===JSON.stringify([...bs].sort()),'Reserva liquidada sin venta coincidente');continue;}for(const id of bs){txAssert136(!reserved.has(id)&&!final.has(id),'Ave reservada más de una vez o ya vendida');reserved.set(id,r.id);}}
 for(const b of d.birds){txAssert136(Boolean(b.sold)===final.has(b.id),'Estado de salida del ave inconsistente');txAssert136((b.reservation||null)===(reserved.get(b.id)||null),'Estado de reserva del ave inconsistente');}
 for(const t of d.treatments){txAssert136(lots.has(t.lot)&&txDay136(t.start)&&t.start>=lots.get(t.lot).arrival&&Number.isSafeInteger(t.duration)&&t.duration>=1&&t.duration<=365&&t.end===treatmentEnd(t.start,t.duration)&&['g','ml'].includes(t.unit)&&[t.dose,t.labelLiters,t.drinkLiters,t.amount].every(n=>Number.isFinite(n)&&n>0)&&Math.abs(t.amount-t.dose*t.drinkLiters/t.labelLiters)<1e-8*Math.max(1,t.amount)&&(t.withdrawalDays==null||Number.isSafeInteger(t.withdrawalDays)&&t.withdrawalDays>=0&&t.withdrawalDays<=365),'Tratamiento o retiro inválido');}
 for(const c of d.approvedClosings){txAssert136(txDay136(c.date)&&c.date<=date()&&Array.isArray(c.parts)&&c.parts.length===5&&c.parts.every(txCents136),'Cierre inválido');}
 const sums=new Map();for(const p of d.payments){txAssert136(['gasto','cobro','reintegro'].includes(p.kind)&&['nequi','efectivo'].includes(p.method)&&txDay136(p.date)&&p.date<=date(),'Tipo, medio o fecha de pago inválido');const applied=p.applied??p.amount,rounding=p.rounding??0;txAssert136(txCents136(p.amount)&&p.amount>=0&&txCents136(applied)&&applied>0&&txCents136(rounding)&&Math.round(p.amount*100)===Math.round(applied*100)+Math.round(rounding*100),'Importes de pago inválidos');if(p.method==='nequi')txAssert136(rounding===0,'Redondeo no permitido en Nequi');
  const pairs=[['purchase',purchases,'gasto','cost'],['sale',sales,'cobro','total'],['household',house,'reintegro','cost']];const linked=pairs.filter(([k])=>p[k]);txAssert136(linked.length===1,'Pago sin vínculo único');const [k,map,kind,field]=linked[0],r=map.get(p[k]);txAssert136(r&&p.kind===kind&&p.date>=r.date,'Pago incompatible o anterior a su obligación');const key=k+'|'+p[k],sum=(sums.get(key)||0)+Math.round(applied*100);sums.set(key,sum);const max=Math.round((r[field]-(k==='purchase'?(r.barter||0):0))*100);txAssert136(sum<=max,'Pagos superan obligación vinculada');}
 for(const h of d.household){const total=sums.get('household|'+h.id)||0;txAssert136(txCents136(h.refunded??0)&&Math.round((h.refunded??0)*100)===total,'Reintegros de casa no coinciden con pagos');}
 for(const m of purchases.values()){if(m.barter!==undefined){const total=d.exchanges.filter(x=>x.purchase===m.id).reduce((n,x)=>n+Math.round(x.total*100),0);txAssert136(total===Math.round(m.barter*100),'Canje no coincide con obligación de compra');}}
 for(const k of ['openingNequi','openingCash'])txAssert136(txCents136(d[k]),'Saldo de apertura inválido');
 const occupied=new Map();for(const l of d.lots){const n=txBirdTimeline136(d,l);if(n>0&&l.corral){txAssert136(['1','2'].includes(l.corral)&&!occupied.has(l.corral),'Corral ocupado por otro lote: '+l.corral);occupied.set(l.corral,l.id);}}
 txCorrals136(d);
 for(const l of d.lots){const benefited=d.moves.filter(m=>m.type==='beneficio'&&m.lot===l.id).reduce((n,m)=>n+m.qty,0);txAssert136(benefited===d.birds.filter(b=>b.lot===l.id).length,'Beneficio sin correspondencia con pesos individuales');}
 for(const b of d.birds)if(b.benefitOperation){const rows=d.moves.filter(m=>m.type==='beneficio'&&m.operation===b.benefitOperation);txAssert136(rows.length===1&&rows[0].lot===b.lot&&rows[0].date===b.date&&rows[0].qty===d.birds.filter(x=>x.benefitOperation===b.benefitOperation).length,'Operación de beneficio inconsistente');}
 const trackedIds=new Set(d.trackedBirds.map(b=>b.id));
 for(const b of d.trackedBirds){txAssert136(lots.has(b.origin)&&lots.has(b.currentLot)&&['vivo','muerte','beneficiado','regresado'].includes(b.status),'Rezagado sin lote o estado válido');if(b.operation){const t=d.moves.find(m=>m.id===b.operation&&m.type==='traslado');txAssert136(t&&t.lot===b.origin&&t.to===b.currentLot,'Rezagado sin traslado vinculado');}const exits=d.moves.filter(m=>m.trackingId===b.id&&m.type==='muerte').length+d.birds.filter(x=>x.trackingId===b.id).length+d.moves.filter(m=>m.returnOf===b.id&&m.type==='traslado').length;txAssert136(exits<=1,'Rezagado con salidas duplicadas');}
 const episodes=new Map(d.trackedBirds.map(b=>[b.id,b])),activeIdentity=new Set();for(const b of d.trackedBirds){if(b.previousEpisode){const prev=episodes.get(b.previousEpisode);txAssert136(prev&&prev.nextEpisode===b.id&&prev.returnedAt&&prev.retransferAt&&Date.parse(prev.retransferAt)>=Date.parse(prev.returnedAt)&&prev.origin===b.origin&&prev.code===b.code&&(prev.biologicalId||prev.id)===b.biologicalId,'Identidad de traslado repetido inválida');}if(b.nextEpisode)txAssert136(episodes.get(b.nextEpisode)?.previousEpisode===b.id&&b.retransferAt&&!b.homeEndedAt&&Date.parse(b.retransferAt)<=Date.now(),'Historia del rezagado incompleta');if(b.homeEndedAt)txAssert136(b.returnedAt&&Number.isFinite(Date.parse(b.homeEndedAt))&&Date.parse(b.homeEndedAt)>=Date.parse(b.returnedAt)&&Date.parse(b.homeEndedAt)<=Date.now()&&['muerte','beneficiado'].includes(b.homeEndKind)&&!b.nextEpisode,'Salida de identidad en origen inválida');const homeExits=d.moves.filter(m=>m.homeTrackingId===b.id&&m.type==='muerte'&&m.lot===b.origin).length+d.birds.filter(x=>x.homeTrackingId===b.id&&x.lot===b.origin).length;txAssert136(homeExits===(b.homeEndedAt?1:0),'Salida del rezagado en origen inconsistente');if(b.status==='vivo'||b.status==='regresado'&&!b.nextEpisode&&!b.homeEndedAt){const identity=b.biologicalId||b.id;txAssert136(!activeIdentity.has(identity),'Identidad biológica activa duplicada');activeIdentity.add(identity);}}for(const m of [...d.moves,...d.birds])if(m.homeTrackingId)txAssert136(episodes.has(m.homeTrackingId),'Salida sin identidad en origen');
 for(const m of d.moves){if(m.trackingId)txAssert136(trackedIds.has(m.trackingId),'Baja sin rezagado identificado');if(m.returnOf)txAssert136(trackedIds.has(m.returnOf),'Regreso sin rezagado identificado');}
 for(const b of d.birds)if(b.trackingId)txAssert136(trackedIds.has(b.trackingId),'Beneficio sin rezagado identificado');
}
function txClosed136(before,after){
 if(!before.approvedClosings?.length)return;
 const cutoff=before.approvedClosings.map(c=>c.date).sort().at(-1);
 for(const c of before.approvedClosings)txAssert136(JSON.stringify(c)===JSON.stringify(after.approvedClosings.find(x=>x.id===c.id)),'No se puede eliminar ni cambiar un cierre aprobado');
 txAssert136(before.openingNequi===after.openingNequi&&before.openingCash===after.openingCash,'Saldos de apertura protegidos por cierre');
 guardClosedChanges(before,after);
 for(const k of ['internalSettlements','ownerOffsets']){const old=new Map(txRows136(before,k).map(x=>[x.id,x])),next=new Map(txRows136(after,k).map(x=>[x.id,x]));for(const id of new Set([...old.keys(),...next.keys()])){const a=old.get(id),b=next.get(id);if(JSON.stringify(a)===JSON.stringify(b))continue;txAssert136(!(a&&a.date<=cutoff)&&!(b&&b.date<cutoff)&&!(k==='internalSettlements'&&b&&b.date===cutoff),'Compensación de período cerrado');}}
}
function txValidateBenefitPackages136(before,after){const old=new Map(before.moves.filter(m=>m.type==='beneficio'&&m.operation).map(m=>[m.operation,m]));for(const m of after.moves.filter(m=>m.type==='beneficio'&&m.operation)){const group=(d,op)=>d.moves.filter(x=>x.operation===op);if(old.has(m.operation)&&JSON.stringify(group(before,m.operation))===JSON.stringify(group(after,m.operation))&&JSON.stringify(before.birds.filter(b=>b.benefitOperation===m.operation))===JSON.stringify(after.birds.filter(b=>b.benefitOperation===m.operation)))continue;const records=group(after,m.operation);const birds=after.birds.filter(b=>b.benefitOperation===m.operation);txAssert136(birds.length===m.qty&&birds.every(b=>b.lot===m.lot&&b.date===m.date),'Beneficio sin pesos individuales por operación');for(const item of ['bolsa_grande','bolsa_visceras']){const bags=records.filter(x=>x.type==='uso'&&x.item===item);txAssert136(bags.length===1&&bags[0].qty===m.qty&&bags[0].date===m.date,'Bolsas del beneficio no coinciden con las aves procesadas');}}}

function validate137(old,d,strict){
 const changed=(key)=>{if(strict)return d[key];const map=new Map(old[key].map(x=>[x.id,x]));return d[key].filter(x=>JSON.stringify(x)!==JSON.stringify(map.get(x.id)))};
 const touched=new Set(changed('treatments'));
 const movementChanges=new Set(changed('moves'));
 for(const m of d.moves){
  if(m.type!=='beneficio')continue;
  for(const t of d.treatments){
   if(!strict&&!movementChanges.has(m)&&!touched.has(t))continue;
   if(t.lot===m.lot&&Number.isSafeInteger(t.withdrawalDays)&&t.start<=m.date&&m.date<=end140(t))
    throw Error('Beneficio del '+displayDate(m.date)+' en '+(d.lots.find(l=>l.id===m.lot)?.name||m.lot)+' durante el retiro de '+t.product+' hasta '+displayDate(end140(t))+'. Revisa las fechas.');
  }
 }
 const birds=new Map(d.birds.map(b=>[b.id,b]));
 const changedBirds=new Set(changed('birds').map(b=>b.id));
 for(const b of changed('birds')){
  const l=d.lots.find(l=>l.id===b.lot);
  txAssert136(l&&b.date>=l.arrival&&b.date<=date()&&Number.isSafeInteger(grams(b))&&grams(b)>0,'Revisa la fecha y el peso del ave beneficiada.');
 }
 const linked=k=>[...new Set([...changed(k),...d[k].filter(x=>(x.birds||[x.bird]).some(id=>changedBirds.has(id)))])];
 for(const x of linked('exchanges')){
  txAssert136(x.date<=date(),'Canje con fecha futura.');
  if(x.price!=null){
   const g=(x.birds||[x.bird]).reduce((n,id)=>n+grams(birds.get(id)),0);
   txAssert136(Number.isFinite(x.price)&&x.price>0&&x.total===(x.purchase?billAmount(g,x.price,'lb','nequi').total:Math.round(g*x.price/500)),'El canje no coincide con el peso y el precio.');
  }
 }
 for(const x of changed('household'))txAssert136(x.date<=date(),'Consumo de casa con fecha futura.');
 for(const s of linked('sales')){
  const ref='Venta '+(s.code||s.id)+' · ';
  txAssert136(s.date<=date(),ref+'fecha futura. Revisa la fecha de venta.');
  const weight=(s.birds||[s.bird]).reduce((n,k)=>n+grams(birds.get(k)),0);
  if(s.shippedGrams!=null)txAssert136(weight===s.shippedGrams,ref+'el peso despachado difiere del peso de las aves.');
  if(s.price!=null||s.unit!=null){
   const g=s.unit==='kg'?s.receivedGrams:weight;
   txAssert136(Number.isFinite(s.price)&&s.price>0&&Number.isSafeInteger(g)&&g>0,ref+'revisa precio y peso.');
   const b=billAmount(g,s.price,s.unit||'lb',s.method);
   txAssert136(b.total===s.total&&(s.exact==null||s.exact===b.exact)&&(s.rounding==null||s.rounding===b.rounding),ref+'el valor esperado es '+money(b.total)+' según peso, tarifa y forma de pago.');
  }
 }
 for(const c of changed('approvedClosings')){
  const [base,...v]=c.parts.map(x=>Math.round(x*100)),a=Math.floor(base*.35),m=Math.floor(base*.20);
  txAssert136(base>0&&[a,a,m,base-a-a-m].every((n,i)=>n===v[i]),'Cierre '+c.date+' · revisa el reparto 35 %, 35 %, 20 % y el saldo restante.');
 }
 const lots=new Map(d.lots.map(x=>[x.id,x]));
 const edited=new Set(changed('lots').map(x=>x.id)),diff=new Set(changed('moves'));
 for(const m of d.moves){
  if(m.type!=='alimentacion'||(!diff.has(m)&&!edited.has(m.lot)))continue;
  const l=lots.get(m.lot);
  if(m.mealRecords){
   const age=ageOn(l,m.date),hs=feedHours(age);
   for(const [i,r] of Object.entries(m.mealRecords))txAssert136(hs[+i]===r.hour,'La hora de la ración no corresponde a su turno.');
  }
  if(!l.arrivalTime||l.arrival!==m.date)continue;
  const start=Date.parse(l.arrival+'T'+l.arrivalTime+'-05:00');
  for(const t of [m.occurredAt,...Object.values(m.mealRecords||{}).map(r=>r.suppliedAt||r.scheduledAt)].filter(Boolean))
   txAssert136(Date.parse(t)>=start,'Alimentación de '+l.name+' · hay una ración anterior a la llegada de las '+l.arrivalTime+'.');
 }
}
async function preview137(c){
 const groups={lots:'Lotes',moves:'Movimientos',birds:'Pollos beneficiados',sales:'Ventas',clients:'Clientes',payments:'Pagos',approvedClosings:'Cierres',reservations:'Reservas',treatments:'Sanidad',exchanges:'Canjes',household:'Casa',trackedBirds:'Rezagados',ownerOffsets:'Compensaciones',internalSettlements:'Cruces'};
 const keys=Object.keys(groups),has=d=>keys.some(k=>d[k]?.length)||d.openingCash||d.openingNequi;
 if(has(db)&&!has(c))throw Error('La copia está vacía. Se conservaron tus registros.');
 const last=d=>keys.flatMap(k=>(d[k]||[]).map(x=>x.date||x.arrival||'')).sort().pop()||'—';
 let less=false;const lines=keys.map(k=>{let n=db[k]?.length||0,m=c[k]?.length||0;if(n>m)less=true;return n||m?groups[k]+'   '+n+' → '+m:''}).filter(Boolean);
 return await p2Confirmar154((less?'ATENCIÓN · La copia contiene menos registros en alguna categoría.\n':'')+'Actual → Copia\n'+lines.join('\n')+'\nÚltima fecha '+displayDate(last(db))+' → '+displayDate(last(c))+'\nSe guardará una copia local del estado actual. ¿Reemplazar todos los datos?',less?'Revisar restauración · la copia tiene menos registros':'Revisar restauración');
}

function check138(raw){
 let n=0xffffffff;
 for(let i=0;i<raw.length;i++){n^=raw.charCodeAt(i);for(let j=0;j<16;j++)n=(n>>>1)^((n&1)?0xedb88320:0)}
 return (n^0xffffffff)>>>0;
}
function exportUndo138(){
 try{
 const raw=localStorage.getItem(KEY+'_undo137');if(!raw)throw Error('No hay copia anterior.');
 const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:JSON.parse(raw)});
 const name='antes-de-restaurar-'+date()+'.json';
 if(window.FincaAndroid)return FincaAndroid.exportFile(name,'application/json',data);
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }catch(e){alert(e.message)}
}
async function recover137(){
 const raw=localStorage.getItem(KEY+'_undo137'),current=localStorage.getItem(KEY),token=localStorage.getItem(KEY+'_proof138');
 if(!raw||!token)return alert('No hay una restauración verificable para deshacer. Puedes descargar la copia anterior.');
 if(!(await leaveEditor()))return;
 try{
 const proof=JSON.parse(token);
 txAssert136(raw.length&&proof.before===check138(raw),'La copia anterior cambió.');
 txAssert136(proof.after===current&&JSON.stringify(db)===current,'Hay cambios posteriores. Se conservan tus datos. Descarga la copia anterior para revisarla.');
 const prior=txRead136(raw);
 validateExtension(prior);validateBackupIntegrity(prior);
 const extra=db.approvedClosings.filter(c=>!prior.approvedClosings.some(p=>p.id===c.id)).length;
 const empty=!Object.values(prior).some(v=>Array.isArray(v)&&v.length)&&!prior.openingCash&&!prior.openingNequi;
 if(!(await p2Confirmar154('¿Deshacer la última restauración?\nVolverás al estado previo.\nLotes '+db.lots.length+' → '+prior.lots.length+' · Ventas '+db.sales.length+' → '+prior.sales.length+'\nMovimientos '+db.moves.length+' → '+prior.moves.length+(empty?'\nATENCIÓN. El estado anterior estaba vacío.':'')+(extra?'\nSe retirarán '+extra+' cierres que llegaron con la copia.':'')+'\nConserva el archivo importado si lo necesitarás después.')))return;
 txAssert136(localStorage.getItem(KEY)===current&&localStorage.getItem(KEY+'_undo137')===raw&&localStorage.getItem(KEY+'_proof138')===token,'Los datos cambiaron. Vuelve a revisar.');
 localStorage.setItem(KEY,raw);
 db=prior;
 localStorage.removeItem(KEY+'_proof138');
 localStorage.removeItem(KEY+'_undo137');
 }catch(e){return alert('No se pudo deshacer. '+e.message)}
 render();syncHomeIcon(false);alert('Se recuperó el estado anterior.');
}
function txValidate136(before,after,{strict=false}={}){
 txValidateBenefitPackages136(before,after);
 txCompareInventory136(before,after,strict);
 validateExtension(after);validateBackupIntegrity(after); // incluye semántica y cronología.
 validate137(before,after,strict);txClosed136(before,after);
 return true;
}
function txRead136(raw){if(raw===null)return structuredClone(defaults);const parsed=JSON.parse(raw);txAssert136(parsed&&typeof parsed==='object'&&!Array.isArray(parsed),'Base guardada inválida');return {...structuredClone(defaults),...parsed};}
function txCommit136(){
 if(loadError136)throw Error('Base local ilegible: registros protegidos contra escritura');
 const raw=localStorage.getItem(KEY);let before;
 try{before=txRead136(raw);txValidate136(before,db);const encoded=JSON.stringify(db);txAssert136(localStorage.getItem(KEY)===raw,'Los registros cambiaron durante la operación');try{localStorage.setItem(KEY,encoded)}catch(err){if(err&&(err.name==='QuotaExceededError'||err.name==='NS_ERROR_DOM_QUOTA_REACHED'||err.code===22||err.code===1014))throw Error('No queda espacio en el teléfono para guardar. Tus datos anteriores no se cambiaron. Borra fotos o copias viejas y vuelve a guardar.');throw err}queueDriveSync();return true;}
 catch(e){if(before)db=before;throw e;}
}
function txRestoreCheck136(candidate){txValidate136(structuredClone(defaults),candidate,{strict:true});txClosed136(db,candidate);}
