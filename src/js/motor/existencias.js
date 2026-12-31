function stockDelta(m){return m.type==='compra'?Number(m.qty):m.type==='conciliacion'?Number(m.qty)*m.direction:['uso','alimentacion'].includes(m.type)?-Number(m.qty):0;}
function receiptTimestamp(m){const t=Date.parse(m.receivedAt||'');return Number.isFinite(t)&&bogotaClock(new Date(t)).day===m.date?t:Date.parse(m.date+'T00:00:00-05:00');}
function receiptClockField(){const c=bogotaClock();return field('receivedTime','Hora real de recepción','time','value="'+String(c.hour).padStart(2,'0')+':'+String(c.minute).padStart(2,'0')+'"');}
function receivedTimestamp(day,time,context='recepción del alimento'){if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(time||''))throw Error('Revisa la hora de '+context);const t=Date.parse(day+'T'+time+':00-05:00');if(!Number.isFinite(t)||t>Date.now())throw Error('La '+context+' no puede ser futura');return new Date(t).toISOString();}
function closedStockAt(item,at){return db.moves.filter(m=>m.type==='compra'&&m.item===item&&m.packageInfo&&receiptTimestamp(m)<=at).reduce((n,m)=>n+Math.max(0,m.packageInfo.count-m.packageInfo.opened.filter(t=>Date.parse(t)<=at).length)*m.packageInfo.grams,0);}
function setPackageInfo(m,v){if(!['inicio','engorde'].includes(m.item)||v.packState!=='closed')return;const g=Math.round(Number(v.packKg)*1000),qty=Math.round(m.qty*1000);if(!Number.isSafeInteger(g)||g<=0||qty%g!==0||qty/g>10000)throw Error('La cantidad comprada debe corresponder a bultos completos del peso indicado.');m.packageInfo={grams:g,count:qty/g,opened:[]};}
function packFields(){return choose('packState','Estado al recibir alimento',[['available','En uso / sin control de bultos'],['closed','Bultos cerrados']])+field('packKg','Peso por bulto (kg, si está cerrado)','number','min="0.001" step="0.001" value="40"');}
function countBefore(item,at){return Math.max(0,...db.moves.filter(m=>m.item===item&&m.type==='conciliacion'&&!m.confirmedMeal&&Date.parse(m.countedAt)<=at).map(m=>Date.parse(m.countedAt)));}
function unknownReceiptsAt(item,at){const day=bogotaClock(new Date(at)).day,anchor=countBefore(item,at);return db.moves.filter(m=>m.type==='compra'&&m.item===item&&m.date===day&&!m.receivedAt&&receiptTimestamp(m)>anchor);}
function stockForAuto(item,at){const day=bogotaClock(new Date(at)).day;const unknown=unknownReceiptsAt(item,at).reduce((n,m)=>n+Math.round(m.qty*1000),0);const undatedUse=db.moves.filter(m=>m.item===item&&m.date===day&&['uso','alimentacion'].includes(m.type)&&!m.mealRecords&&!m.occurredAt&&movementAt(m)>at).reduce((n,m)=>n+Math.round(m.qty*1000),0);return stockAt(item,at)-unknown-undatedUse-closedStockAt(item,at);}
function stockEvents(m){
 if(m.type==='alimentacion'&&m.mealRecords){return Object.entries(m.mealRecords).map(([i,r])=>({m:{...m,item:r.item||m.item},qty:r.grams/1000,estimated:!!r.estimated||!!r.acceptedAt,slot:Number(i),at:Date.parse(r.suppliedAt||r.scheduledAt||'')||Date.parse(m.date+'T'+String(r.hour).padStart(2,'0')+':00:00-05:00')}));}
 return [{m,qty:Number(m.qty),estimated:!!m.estimated||!!m.automatic||!!m.reconciledAt,at:m.type==='conciliacion'?Date.parse(m.countedAt):m.type==='compra'?receiptTimestamp(m):movementAt(m)}];
}
function stockAt(item,at,exclude){return db.moves.filter(m=>m.id!==exclude).flatMap(stockEvents).filter(e=>e.m.item===item&&e.at<=at).reduce((v,e)=>v+Math.round(stockDelta({...e.m,qty:e.qty})*1000),0);}
function lastStockCount(item){return Math.max(0,...db.moves.filter(m=>m.item===item&&m.type==='conciliacion'&&!m.confirmedMeal).map(m=>Date.parse(m.countedAt)));}
function reconciledSlot(item,at){return at<=lastStockCount(item);}
function stockCountPreview(item,kg,day,time){
 const at=Date.parse(day+'T'+time+':00-05:00'),g=Math.round(kg*1000);
 if(!['inicio','engorde'].includes(item)||!Number.isFinite(at)||at>Date.now()||!Number.isSafeInteger(g)||g<0||at<=lastStockCount(item))return null;
 const meals=[];for(const l of db.lots){if(l.arrival>date())continue;const first=Math.max(1,ageOn(l,l.arrival),ageOn(l,day));if(!Number.isSafeInteger(first))continue;for(let age=first;age<=Math.max(45,(typeof after45MaxAge==='function'?after45MaxAge(l):45));age++){const d=dayAt(l,age);for(const i of receiptSlots(l,d,age)){if((existingLog(l.id,d)?.mealRecords?.[i]?.item||physicalMeal(l,d,age,i))!==item)continue;const t=slotAt(l,d,age,i),grams=slotGrams(l,d,age,i);if(t>at&&grams>0)meals.push({t,grams});}}}
 meals.sort((a,b)=>a.t-b.t);let remaining=g,firstShortage=null,lastCovered=null;
 for(const r of meals){if(remaining<r.grams){firstShortage={at:r.t,available:remaining,required:r.grams};break;}remaining-=r.grams;lastCovered=r.t;}
 const prior=stockAt(item,at);const subsequent=db.moves.filter(m=>m.type==='compra'&&m.item===item&&receiptTimestamp(m)>at&&receiptTimestamp(m)<=Date.now());
 return {prior,delta:g-prior,lastCovered,firstShortage,remaining,subsequentGrams:subsequent.reduce((v,m)=>v+Math.round(m.qty*1000),0),unknownTimes:subsequent.some(m=>!m.receivedAt)};
}
function packagePanel(item,part='history'){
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
const f51ManualPackagePanel=packagePanel;

function refreshAfterCommit136(){try{autoFeedToday();render();}catch(e){console.error('Registro guardado; refresco pendiente',e);alert('Registro guardado correctamente. No se pudo refrescar la pantalla.');}}
function packageMutation(fn){const before=structuredClone(db),raw=localStorage.getItem(KEY);try{fn();validateExtension(db);validateMovementChanges(before,db);guardClosedChanges(before,db);save();refreshAfterCommit136();}catch(e){db=before;if(raw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,raw);alert(e.message);}}
async function classifyPackage(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m||m.packageInfo||m.type!=='compra'||!m.receivedAt)return alert('Primero completa la hora real de recepción en Entradas y movimientos.');const v=(await p2Texto154('Peso de cada bulto cerrado (kg). La entrada completa debe seguir cerrada.','40'));if(v===null)return;packageMutation(()=>{cashLocked(m.date);setPackageInfo(m,{packState:'closed',packKg:v.replace(',','.')});if(stockForAuto(m.item,Date.now())<0)throw Error('Parte de esta entrada ya figura consumida; concilia antes de clasificarla como cerrada.');});}
function packageOpeningDialog(m,withWeight,callback){
 const c=bogotaClock(),dlg=document.createElement('dialog');dlg.className='stock-count';
 dlg.innerHTML=`<form><h2>Registrar apertura de bulto</h2>${withWeight?'<label>Peso por bulto (kg)<input name="kg" type="number" min="0.001" step="0.001" value="40" required></label>':''}<label>Fecha<input name="day" type="date" value="${date()}" min="${safe(m.date)}" max="${date()}" required></label><label>Hora<select name="hour">${Array.from({length:12},(_,i)=>i+1).map(h=>`<option value="${h}" ${h===(c.hour%12||12)?'selected':''}>${h}</option>`).join('')}</select></label><label>Minutos<select name="minute">${Array.from({length:60},(_,i)=>`<option value="${i}" ${i===c.minute?'selected':''}>${String(i).padStart(2,'0')}</option>`).join('')}</select></label><label>Jornada<select name="period"><option value="AM" ${c.hour<12?'selected':''}>a. m.</option><option value="PM" ${c.hour>=12?'selected':''}>p. m.</option></select></label><label><input type="checkbox" name="estimated"> Hora aproximada</label><div class="actions"><button type="button" class="btn secondary" data-cancel>Cancelar</button><button class="btn">Guardar apertura</button></div></form>`;
 document.body.append(dlg);enhance141(dlg);decorate145(dlg);dlg.addEventListener('close',()=>dlg.remove(),{once:true});dlg.querySelector('[data-cancel]').onclick=()=>dlg.close();dlg.querySelector('form').onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.currentTarget));const time=String(Number(v.hour)%12+(v.period==='PM'?12:0)).padStart(2,'0')+':'+String(v.minute).padStart(2,'0');dlg.close();callback(v.day,time,v.kg,!!v.estimated);};dlg.showModal();
}
function classifyOpenedPackage(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m||m.packageInfo||m.type!=='compra'||!m.receivedAt)return alert('Primero completa la hora real de recepción.');packageOpeningDialog(m,true,async(day,t,kg,est)=>{const at=receivedTimestamp(day,t,'apertura del bulto');if(Date.parse(at)<receiptTimestamp(m))return alert('Apertura anterior a la recepción.');const confirmadas=[];if(day===date()){for(const l of db.lots){const age=days(l.birth),log=feedToday(l.id);if(age<1||age>45||!log?.mealRecords)continue;const i=receiptSlots(l,date(),age).filter(i=>slotAt(l,date(),age,i)<=Date.parse(at)).at(-1),r=log.mealRecords[i];if(!r||(r.item||log.item)!==m.item||Date.parse(at)-slotAt(l,date(),age,i)>3600000||Date.parse(r.suppliedAt||r.scheduledAt)>=Date.parse(at))continue;if(await p2Confirmar154('¿La comida de '+timeLabel(r.hour)+' ya registrada se suministró con este bulto al abrirlo? Se conserva la cantidad y no se descuenta otra vez.'))confirmadas.push({log,r});}}packageMutation(()=>{cashLocked(m.date);if(Date.parse(at)<receiptTimestamp(m))throw Error('Apertura anterior a la recepción.');setPackageInfo(m,{packState:'closed',packKg:kg.replace(',','.')});m.packageInfo.opened.push(at);if(est)(m.packageInfo.estimatedOpenings??=[]).push(at);if(stockForAuto(m.item,Date.now())<0)throw Error('Las existencias no alcanzan para dejar los demás bultos cerrados.');(db.correctionLog??=[]).push({kind:'package-open',at:new Date().toISOString(),purchase:m.id,openedAt:at});for(const {log,r} of confirmadas){(log.revisions??=[]).push({at:new Date().toISOString(),qty:log.qty,mealRecords:structuredClone(log.mealRecords)});r.suppliedAt=at;r.source='apertura-bulto-confirmada';}});});}
async function openPackage(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m?.packageInfo||m.packageInfo.opened.length>=m.packageInfo.count)return;const at=new Date().toISOString();packageMutation(()=>{if(Date.parse(at)<receiptTimestamp(m)||m.packageInfo.opened.some(x=>Date.parse(x)>Date.parse(at)))throw Error('La apertura no puede ser anterior a la recepción ni a otra apertura registrada.');cashLocked(date());m.packageInfo.opened.push(at);if(btn.dataset.finish&&m.item==='engorde'){const active=(db.feedSubstitutions||[]).find(x=>x.lot===btn.dataset.finish&&!x.end&&Date.parse(x.start)<=Date.parse(at));if(active&&stockForAuto('engorde',Date.parse(at))>0)active.end=at;}(db.correctionLog??=[]).push({kind:'package-open',at:new Date().toISOString(),purchase:m.id,openedAt:at});});const current=db.moves.find(x=>x.id===m.id);if(!current?.packageInfo?.opened.includes(at))return;const now=Date.now();for(const l of db.lots.filter(l=>alive(l)>0)){const age=days(l.birth);if(age<1||age>45)continue;const i=receiptSlots(l,date(),age).filter(i=>slotAt(l,date(),age,i)<=now).at(-1);if(i===undefined||physicalMeal(l,date(),age,i)!==m.item)continue;const due=slotAt(l,date(),age,i);if(now-due>3600000||!mealPending(l,date(),age,i))continue;const g=slotGrams(l,date(),age,i);if(g>0&&stockForAuto(m.item,now)>=g&&(await p2Confirmar154('¿Ya suministraste la ración de '+timeLabel(feedHours(age)[i])+' de '+l.name+' ('+gramText(g)+') con el bulto recién abierto?')))packageMutation(()=>{let log=existingLog(l.id,date());if(log&&!log.mealRecords)throw Error('Ya hay un registro diario');if(!log){log={id:id(),type:'alimentacion',lot:l.id,item:feedStage(age),date:date(),qty:0,mealRecords:{},automatic:true};db.moves.push(log);}if(Object.hasOwn(log.mealRecords,i))return;log.mealRecords[i]={item:m.item,hour:feedHours(age)[i],grams:g,scheduledAt:new Date(due).toISOString(),suppliedAt:new Date(now).toISOString(),automatic:true,estimated:false,source:'apertura-bulto-confirmada'};log.qty=Object.values(log.mealRecords).reduce((a,r)=>a+r.grams,0)/1000;log.estimated=Object.values(log.mealRecords).some(r=>r.estimated);});}}
function correctHistoricalOpening(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m?.packageInfo||m.packageInfo.opened.length>=m.packageInfo.count)return;packageOpeningDialog(m,false,(day,t,kg,est)=>{packageMutation(()=>{const at=receivedTimestamp(day,t,'apertura del bulto');if(Date.parse(at)<receiptTimestamp(m)||m.packageInfo.opened.some(x=>Date.parse(x)>Date.parse(at)))throw Error('La apertura no puede ser anterior a la recepción ni a otra apertura registrada.');cashLocked(day);m.packageInfo.opened.push(at);if(est)(m.packageInfo.estimatedOpenings??=[]).push(at);(db.correctionLog??=[]).push({kind:'package-opening-correction',at:new Date().toISOString(),purchase:m.id,openedAt:at,estimated:est});});});}
function stockCountPanel(item){const i=JSON.stringify(item);return `<button type="button" class="btn secondary" onclick='openStockCount(${i})'>Reajustar existencias</button>`;}
async function openStockCount(item){if(!['inicio','engorde'].includes(item)||!(await leaveEditor()))return;const day=date(),clock=bogotaClock(),hm=String(clock.hour).padStart(2,'0')+':'+String(clock.minute||0).padStart(2,'0');const dlg=document.createElement('dialog');dlg.className='stock-count';dlg.innerHTML=`<form><h2>Conciliar existencias</h2><p>${feedName(item)} · Saldo registrado: ${feedWeight(stock(item))}</p><label>Existencia física (kg)<input name="kg" type="number" min="0" step="0.001" required></label><label>Fecha del pesaje<input name="day" type="date" value="${day}" max="${day}" required></label><label>Hora del pesaje (después de suministrar)<input name="time" type="time" value="${hm}" required></label><p class="hint">Pesaje físico; no es una compra.</p><div class="stock-count-preview" aria-live="polite" style="white-space:pre-line"></div><div class="edit-actions"><button type="button" class="btn secondary">Cancelar</button><button class="btn">Guardar reajuste</button></div></form>`;document.body.append(dlg);enhance141(dlg);decorate145(dlg);dlg.querySelector('button[type=button]').onclick=()=>dlg.close();dlg.addEventListener('close',()=>dlg.remove());const f=dlg.querySelector('form'),preview=dlg.querySelector('.stock-count-preview');f.addEventListener('input',()=>{const v=Object.fromEntries(new FormData(f));const x=v.kg===''?null:stockCountPreview(item,Number(v.kg),v.day,v.time);if(!x){preview.textContent='';return;}const q=x.firstShortage;preview.textContent=['Saldo registrado al pesaje: '+gramText(x.prior),'Diferencia: '+(x.delta>=0?'+':'−')+gramText(Math.abs(x.delta)),'Proyección desde el pesaje sin nuevas entradas (lotes recibidos):',x.lastCovered?'Última ración cubierta: '+dateTimeCO(x.lastCovered):'Ninguna ración posterior cubierta',q?'Primera ración insuficiente: '+dateTimeCO(q.at)+' · quedan '+gramText(q.available)+' · faltan '+gramText(q.required-q.available):'Sin faltante dentro de la tabla',x.subsequentGrams?'Entradas posteriores conservadas: '+gramText(x.subsequentGrams):'',x.unknownTimes?'Verifica la hora real de las entradas posteriores.':''].filter(Boolean).join('\n');});f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{if(!(await p2Confirmar154('Confirmar pesaje de '+feedName(item)+': '+gramText(Math.round(Number(v.kg)*1000))+' el '+displayDate(v.day)+' a las '+v.time+'?')))return;reconcileStock(item,Number(v.kg),v.day,v.time);dlg.close()}catch(err){alert(err.message)}};dlg.showModal();}
function reconcileStock(item,kg,day,time){const at=Date.parse(day+'T'+time+':00-05:00'),g=Math.round(kg*1000);if(!['inicio','engorde'].includes(item)||!Number.isFinite(at)||at>Date.now()||!Number.isSafeInteger(g)||g<0||g>100000000||at<=lastStockCount(item))throw Error('Revisa cantidad, fecha y hora; el pesaje debe ser posterior al último reajuste.');if(g<closedStockAt(item,at))throw Error('El saldo físico incluye bultos cerrados. Abre o corrige los bultos antes del reajuste.');cashLocked(day);const before=structuredClone(db),oldRaw=localStorage.getItem(KEY);try{const prior=stockAt(item,at),delta=g-prior;db.moves.push({id:id(),type:'conciliacion',item,qty:Math.abs(delta)/1000,direction:delta<0?-1:1,date:day,countedAt:new Date(at).toISOString(),physicalGrams:g,priorGrams:prior,description:'Cuadre de inventario'});if(!db.correctionLog)db.correctionLog=[];db.correctionLog.push({kind:'stock-count',at:new Date().toISOString(),item,countedAt:new Date(at).toISOString(),before:prior,after:g});validateMovementChanges(before,db);save();refreshAfterCommit136()}catch(e){db=before;if(oldRaw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,oldRaw);throw e}}
function duplicateFeedEntries(p){return db.moves.filter(m=>m.id!==p.id&&m.type==='compra'&&p.type==='compra'&&['inicio','engorde'].includes(p.item)&&m.item===p.item&&m.date===p.date&&Math.round(m.qty*1000)===Math.round(p.qty*1000)&&Math.round(Number(m.cost)*100)===Math.round(Number(p.cost)*100));}
async function checkPossibleDuplicate(p){if(duplicateFeedEntries(p).length&&!(await p2Confirmar154('Ya existe una entrada de '+feedWeight(p.qty)+' por '+money(p.cost)+' el '+displayDate(p.date)+'. ¿Confirmas que es OTRA compra diferente? Si solo quieres corregir la hora, cancela y usa Editar en Entradas y movimientos.')))throw Error('No se creó otra compra. Corrige la entrada existente.');}
async function removeDuplicateFeed(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m||!duplicateFeedEntries(m).length)return alert('No se encontró otra compra coincidente.');const pays=db.payments.filter(p=>p.purchase===m.id);if(m.barter||db.exchanges.some(x=>x.purchase===m.id)||m.packageInfo?.opened?.length||pays.length>1)return alert('La compra tiene movimientos vinculados que requieren revisión.');if(!(await p2Confirmar154('Eliminar únicamente esta compra duplicada de '+feedWeight(m.qty)+' ('+money(m.cost)+') y su pago vinculado, conservando la otra entrada. ¿Confirmas que es un registro repetido y no una compra distinta?')))return;packageMutation(()=>{cashLocked(m.date,...pays.map(p=>p.date));db.moves=db.moves.filter(x=>x.id!==m.id);db.payments=db.payments.filter(x=>x.purchase!==m.id);(db.correctionLog??=[]).push({kind:'duplicate-purchase-removed',at:new Date().toISOString(),before:structuredClone(m),payments:structuredClone(pays)});});}
function duplicateFeedPanel(){const rows=db.moves.filter(m=>duplicateFeedEntries(m).length);return rows.length?sectionR2('Posibles compras repetidas',rows.map(m=>`<div class="record-card"><b>${feedName(m.item)} · ${feedWeight(m.qty)} · ${money(m.cost)}</b><p>${displayDate(m.date)} · ${m.receivedAt?dateTimeCO(m.receivedAt):'Sin hora'}</p>${editBtn('move',m.id)} <button class="btn secondary" data-id="${safe(m.id)}" onclick="removeDuplicateFeed(this)">Eliminar si es duplicada</button></div>`).join('')):'';}
async function correctCountProduct(btn){const m=db.moves.find(x=>x.id===btn.dataset.id);if(!m||m.type!=='conciliacion'||m.confirmedMeal)return;const dest=m.item==='inicio'?'engorde':'inicio';if(!(await p2Confirmar154('Cambiar este pesaje de '+feedName(m.item)+' a '+feedName(dest)+' ('+gramText(m.physicalGrams)+'). Se recalcularán los saldos sin crear una compra. ¿Confirmas?')))return;packageMutation(()=>{cashLocked(m.date);const t=Date.parse(m.countedAt);if(db.moves.some(x=>x!==m&&x.type==='conciliacion'&&!x.confirmedMeal&&x.item===dest&&Date.parse(x.countedAt)===t))throw Error('Ya existe un pesaje del producto en esa fecha y hora.');if(m.physicalGrams<closedStockAt(dest,t))throw Error('El pesaje es inferior a los bultos cerrados.');const old=structuredClone(m);m.item=dest;recomputeReconciliations();(db.correctionLog??=[]).push({kind:'stock-count-product',at:new Date().toISOString(),before:old,after:structuredClone(m)});});}
function recomputeReconciliations(){for(const m of db.moves.filter(x=>x.type==='conciliacion').sort((a,b)=>Date.parse(a.countedAt)-Date.parse(b.countedAt))){const t=Date.parse(m.countedAt);const prior=stockAt(m.item,t,m.id);if(m.confirmedMeal){const [lid,day,slot]=m.confirmedMeal.split('|'),r=existingLog(lid,day)?.mealRecords?.[slot];if(!r)continue;if(closedStockAt(m.item,t)>0&&prior-closedStockAt(m.item,t)<r.grams)throw Error('Corrige primero la apertura del bulto para reconstruir esta ración.');const gap=Math.max(0,r.grams-prior);m.physicalGrams=prior+gap;if(m.physicalGrams<0)throw Error('No se puede reconstruir la diferencia histórica sin revisar existencias.');}const delta=m.physicalGrams-prior;m.priorGrams=prior;m.direction=delta<0?-1:1;m.qty=Math.abs(delta)/1000;}}
function cuadresDesfasados159(){
 const out=[];
 for(const m of db.moves.filter(x=>x.type==='conciliacion'&&!x.confirmedMeal)){
  const at=Date.parse(m.countedAt);if(!Number.isFinite(at))continue;
  const prior=stockAt(m.item,at,m.id);
  if(Math.round(prior*1000)!==Math.round(Number(m.priorGrams)*1000))out.push({move:m,actual:prior,recorded:Number(m.priorGrams),expected:Number(m.physicalGrams)-prior});
 }
 return out;
}
function stockCountStale159(){
 const rows=cuadresDesfasados159();if(!rows.length)return '';
 return '<section class="card section" data-cuadres-desfasados159><h2>Cuadre desfasado de existencias</h2><p class="status-warn">Un cambio posterior en los registros dejó este cuadre sin coincidir con el saldo calculado: la app sumó una diferencia distinta a la real.</p>'+rows.map(r=>'<p><b>'+safe(feedName(r.move.item))+' · '+safe(dateTimeCO(r.move.countedAt))+'</b><br>Saldo previo guardado: '+gramText(Math.round(r.recorded))+' · saldo con los datos actuales: '+gramText(Math.round(r.actual))+'<br>Diferencia guardada: '+(r.move.direction>0?'+':'−')+feedWeight(r.move.qty)+' · debería ser '+(r.expected>=0?'+':'−')+feedWeight(Math.abs(r.expected)/1000)+'</p>').join('')+'<div class="actions"><button class="btn" type="button" onclick="recalcularCuadres159()">Recalcular diferencias de los cuadres</button></div><p class="hint">Lo pesado en cada cuadre no cambia; se corrige solo la diferencia para que el saldo vuelva a cuadrar.</p></section>';
}
async function recalcularCuadres159(){
 const rows=cuadresDesfasados159();if(!rows.length)return alert('Los cuadres ya coinciden con el saldo calculado.');
 const lines=rows.map(r=>'• '+feedName(r.move.item)+' · '+dateTimeCO(r.move.countedAt)+': la app sumó '+(r.move.direction>0?'+':'−')+feedWeight(r.move.qty)+' y debe sumar '+(r.expected>=0?'+':'−')+feedWeight(Math.abs(r.expected)/1000));
 if(!(await p2Confirmar154('Se recalcularán las diferencias de estos cuadres para que coincidan con el saldo actual. Lo pesado en cada cuadre no cambia.\n'+lines.join('\n')+'\n¿Recalcular?','Recalcular cuadres')))return;
 const before=structuredClone(db),raw=localStorage.getItem(KEY),prev=rows.map(r=>structuredClone(r.move));
 try{
  recomputeReconciliations();
  const next=rows.map((r,k)=>{const m=db.moves.find(x=>x.id===r.move.id);return {id:m.id,item:m.item,countedAt:m.countedAt,before:{priorGrams:prev[k].priorGrams,qty:prev[k].qty,direction:prev[k].direction},after:{priorGrams:m.priorGrams,qty:m.qty,direction:m.direction}};});
  (db.correctionLog??=[]).push({kind:'stock-count-recalc',at:new Date().toISOString(),reason:'Diferencias de cuadres desfasados recalculadas con el saldo actual',changes:next});
  txCommit136();
 }catch(e){db=before;try{if(raw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,raw);}catch(e2){}return alert('No se pudieron recalcular los cuadres: '+e.message);}
 render();alert('Cuadres recalculados con el saldo actual.');
}
function stockCountHistory(){const rows=db.moves.filter(m=>m.type==='conciliacion');return stockCountStale159()+(rows.length?sectionR2('Reajustes físicos',table(['Fecha y hora','Alimento','Saldo pesado','Diferencia','Acción'],rows.slice().reverse().map(m=>[dateTimeCO(m.countedAt),feedName(m.item),m.confirmedMeal?'Ración confirmada (no pesaje)':gramText(m.physicalGrams),(m.direction>0?'+':'−')+feedWeight(m.qty),m.confirmedMeal?'—':`<button class="btn secondary" data-id="${safe(m.id)}" onclick="correctCountProduct(this)">Corregir producto</button>`]))):'');}
function costStockEvents(m){if(m.type==='compra'&&m.packageInfo){const p=m.packageInfo;return p.opened.map((t,i)=>({m,qty:p.grams/1000,at:Date.parse(t),packageIndex:i}));}return stockEvents(m);}
function feedCostLedger(override=null){
 const supplies={inicio:[],engorde:[],bolsa_grande:[],bolsa_visceras:[]}, entries=[];
 const moves=db.moves.filter(m=>supplies[m.item]&&m.date<=date()).flatMap(m=>override&&m.id===override.id?costStockEvents(m.mealRecords?{...m,mealRecords:Object.fromEntries(Object.entries(m.mealRecords).filter(([,r])=>mealRecordAt136(m,r)<=override.at)),qty:override.qty}:{...m,mealRecords:null,qty:override.qty}):costStockEvents(m)).sort((a,b)=>a.at-b.at||Number(b.m.type==='compra')-Number(a.m.type==='compra'));
 for(const event of moves){const m=event.m;
  const qty=Math.round(event.qty*1000);
  if(!Number.isSafeInteger(qty)||qty<=0)continue;
  const available=supplies[m.item];
  if(m.type==='compra'){
   const all=m.cost===null||m.cost===undefined||m.cost===''?NaN:Math.round(Number(m.cost)*100),i=event.packageIndex;const cents=i===undefined?all:Math.round(all*(i+1)/m.packageInfo.count)-Math.round(all*i/m.packageInfo.count);available.push({move:m,sourceKey:i===undefined?m.id:m.id+'|pack|'+i,grams:qty,left:qty,cents});
   continue;
  }
  // A30: un pesaje no demuestra que se omitiera una ración. Conservar costos históricos.
  if(m.type==='conciliacion'&&m.direction===1){available.push({move:m,grams:qty,left:qty,cents:NaN});continue;}
  if(!['uso','alimentacion'].includes(m.type)&&!(m.type==='conciliacion'&&m.direction===-1))continue;
  let left=qty;
  for(const source of available){
   if(!left)break;
   const take=Math.min(left,source.left);
   if(!take)continue;
   const unitCost=Number.isFinite(source.cents);
   const cents=unitCost?Math.round((source.grams-source.left+take)*source.cents/source.grams)-Math.round((source.grams-source.left)*source.cents/source.grams):null;
   entries.push({lot:m.lot||db.moves.find(b=>b.type==='beneficio'&&m.operation&&b.operation===m.operation)?.lot,item:m.item,date:m.date,at:event.at,moveId:m.id,slot:event.slot,source:source.move.id,sourceKey:source.sourceKey||source.move.id,sourceLot:source.move.originLot||null,sourceDate:source.move.date,grams:take,cents,estimated:event.estimated,adjustment:m.type==='conciliacion'});
   source.left-=take;
   left-=take;
  }
  if(left)entries.push({lot:m.lot||db.moves.find(b=>b.type==='beneficio'&&m.operation&&b.operation===m.operation)?.lot,item:m.item,date:m.date,at:event.at,moveId:m.id,slot:event.slot,grams:left,cents:null});
 }
 return entries;
}
function viewLotFeedCosts(){
 const costs=feedCostLedger();
 return '<div class="card section"><h2>Costo de alimento y empaques por lote</h2>'+
 table(['Lote','Costo registrado','Sin valorar'],f50Lots().map(l=>{
  const rows=costs.filter(x=>x.lot===l.id);
  return [safe(l.name),money(rows.reduce((n,x)=>n+(x.cents??0),0)/100),feedAmount(rows.filter(x=>x.cents===null).reduce((n,x)=>n+x.grams,0))];
 }))+'<details><summary>Origen de los consumos</summary>'+table(['Fecha','Lote','Alimento','Compra de origen','Cantidad','Costo'],costs.filter(x=>!f50Selected()||x.lot===f50Selected()).map(x=>[x.date,safe(lot(x.lot)?.name||'Sin lote'),safe(feedNameForPurchase(x.item)),x.sourceDate||'Sin entrada disponible',inventoryQuantity(x.item,x.grams/1000),x.cents===null?'Sin valorar':money(x.cents/100)]))+'</details></div>';
}
function purchaseCostField(label){
 return field('cost',label,'text','inputmode="decimal" placeholder="Ej. 64.125"');
}
function parsePurchaseCost(value){
 const text=String(value).trim().replace(/^\$\s*/, '');
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(text))
  throw Error('Revisa el valor total. Ejemplo: 64.125 o 64.125,50');
 const amount=Number(text.replace(/\./g,'').replace(',','.'));
 if(!Number.isSafeInteger(Math.round(amount*100)))throw Error('El valor total supera el límite permitido');
 return amount;
}
function foodFields(){
 return '<div><label>Kilos enteros<input name="foodKg" type="number" inputmode="numeric" min="0" step="1" placeholder="0"></label></div><div><label>Gramos adicionales<input name="foodG" type="number" inputmode="numeric" min="0" max="999" step="1" placeholder="0"></label></div>';
}
function quantitySlot(){return '<div class="wide" data-quantity-slot>'+foodFields()+'</div>'}
function switchQuantity(select){
 const slot=select.form?.querySelector('[data-quantity-slot]');
 if(!slot)return;
 const food=['inicio','engorde'].includes(select.value);
 if(food===!!slot.querySelector('[name=foodKg]'))return;
 slot.innerHTML=food?foodFields():field('qty',select.value.startsWith('bolsa_')?'Cantidad de bolsas':'Cantidad','number','min="0.01" step="0.01" value="1"');
}
document.addEventListener('change',e=>{if(e.target.name==='item')switchQuantity(e.target)});
function enteredFood(v){
 const kg=Number(v.foodKg),g=Number(v.foodG);
 if((!v.foodKg&&!v.foodG)||!Number.isSafeInteger(kg)||kg<0||!Number.isInteger(g)||g<0||g>999||!Number.isSafeInteger(kg*1000+g))throw Error('Ingresa kilos enteros y entre 0 y 999 gramos.');
 return (kg*1000+g)/1000;
}
function inventoryQuantity(item,qty){
 const n=Number(qty);
 if(item==='bolsa_grande'||item==='bolsa_visceras')return num(n)+(n===1?' bolsa':' bolsas');
 if(item!=='inicio'&&item!=='engorde')return num(n);
 return feedWeight(n);
}
function feedWeight(n){
 const total=Math.round(Math.abs(n)*1000),kilos=Math.floor(total/1000),grams=total%1000;
 const parts=[];
 if(kilos||!grams)parts.push(num(kilos)+'\u00a0kg');
 if(grams)parts.push(num(grams)+'\u00a0g');
 return (n<0?'−':'')+parts.join(' y ');
}

function precioUltimoAlimento159(item){
 const m=db.moves.filter(x=>x.type==='compra'&&x.item===item&&Number(x.qty)>0&&x.cost!=null).sort((a,b)=>receiptTimestamp(b)-receiptTimestamp(a))[0];
 return m?Number(m.cost)/Number(m.qty):null;
}
function faltaEtapaLotes159(f){
 if(!f)f=supplyForecast();
 const items=['inicio','engorde'],activos=db.lots.filter(l=>alive(l)>0);
 const bloques=activos.map(l=>{
  const age=days(l.birth),lim=guideLimit(l),target=lotTarget(l),ext=lim>Math.max(42,target);
  const future=items.reduce((n,it)=>n+(f.lots[l.id]?.[it]?.need||0),0);
  const cubierto=items.reduce((n,it)=>n+(f.lots[l.id]?.[it]?.covered||0),0);
  const falta=items.reduce((n,it)=>n+(f.lots[l.id]?.[it]?.deficit||0),0);
  const detalle=items.filter(it=>f.lots[l.id]?.[it]?.need).map(it=>feedName(it)+' '+gramText(f.lots[l.id][it].need));
  const faltaDetalle=items.filter(it=>(f.lots[l.id]?.[it]?.deficit||0)>0).map(it=>{const g=Math.round(f.lots[l.id][it].deficit),pr=precioUltimoAlimento159(it);return feedName(it)+' '+gramText(g)+(pr!=null?' (≈ '+money(g/1000*pr)+' al último precio)':'');});
  const primera=items.map(it=>f.lots[l.id]?.[it]?.firstShortage).filter(Boolean)[0];
  const limite=items.map(it=>f.lots[l.id]?.[it]?.limit).filter(Boolean)[0];
  const estado=age>Math.max(42,target)?(ext?'Engorde · extensión hasta el día '+lim:'Engorde · día '+age+' (meta superada)') : age<22?'Iniciación · día '+age+' de 21':'Engorde · día '+age+' de '+lim;
  const termina=ext?'La extensión del día 45 está abierta: la app proyecta hasta el '+(lim===age?'día '+lim:displayDate(dayAt(l,lim))):'Termina la etapa el '+displayDate(dayAt(l,lim));
  const costo=lotCostDetail(l),costoAlim=Object.entries(costo.items).filter(([k])=>['inicio','engorde'].includes(k)).reduce((n,[,v])=>n+v,0);
  return '<div class="falta-lote159" data-lote="'+safe(l.id)+'"><h3>'+safe(l.name)+' · '+safe(estado)+'</h3><p class="minor">'+safe(termina)+'</p>'+
   rowsR2([['Le falta para terminar la etapa',gramText(Math.round(future))],['Cubierto por el inventario',gramText(Math.round(cubierto))],['Por comprar (de tu bolsillo, para el '+safe(l.name)+')',falta?redQty(Math.round(falta)):'Nada por ahora'],['Costo acumulado a la fecha',money(costo.total/100)+(costo.estimated?' (estimado)':'')],['Alimento consumido por el lote',money(costoAlim/100)]])+
   (detalle.length?'<p class="minor">Consumo previsto: '+safe(detalle.join(' + '))+'</p>':'')+
   (faltaDetalle.length?'<p class="minor">Por comprar: '+safe(faltaDetalle.join(' · '))+'</p>':'')+
   (falta&&limite?'<p class="status-warn">Comprar antes de '+safe(dateTimeCO(limite))+(primera?' · primera ración sin cubrir: '+safe(dateTimeCO(primera.at)):'')+'. Al comprarlo elige «Lote que financia»: '+safe(l.name)+' para que el gasto quede acreditado a este lote.</p>':'')+
   '</div>';
 }).join('');
 const stockProd=items.map(it=>({it,stock:Math.round((f.products[it]?.stock||0)),need:Math.round((f.products[it]?.need||0)),deficit:Math.round((f.products[it]?.deficit||0)),excess:Math.round((f.products[it]?.excess||0)),limit:f.products[it]?.limit,first:f.products[it]?.firstShortage}));
 const resumen=stockProd.filter(x=>x.stock||x.need).map(x=>{const pr=precioUltimoAlimento159(x.it);return rowsR2([['Existencias de '+feedName(x.it),gramText(x.stock)],['Consumo previsto de los lotes hasta su meta',gramText(x.need)],x.deficit?['Por comprar (de tu bolsillo)',gramText(x.deficit)+(pr!=null?' · ≈ '+money(x.deficit/1000*pr)+' al último precio':''),]:['Alcanza el inventario','Sí · sobra '+gramText(Math.max(0,x.excess))],...(x.deficit&&x.limit?[['Comprar antes de',dateTimeCO(x.limit)]]:[])]);}).join('');
 return '<section class="card section" data-falta-etapa159><h2>Cuánto falta por lote para terminar la etapa</h2><p class="hint">Cuenta lo que ya está en el inventario de la finca (incluidos los bultos cerrados). El alimento se comparte entre lotes; cada lote lleva su propio costo acumulado y lo que deba al otro lote queda en Compensaciones entre lotes.</p>'+bloques+resumen+'</section>';
}
