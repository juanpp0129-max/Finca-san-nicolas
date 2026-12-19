/* 1.45: presentation only. The stage and product ledgers remain authoritative. */
function stageData145(l,item,f){
 const a=stageSummary(l,item),logs=feedLogs(l.id).filter(m=>stageOf(m)===item&&m.date>=l.arrival&&m.date<=date()),age=days(l.birth);
 const future=stageRemaining(l,item,f),past=stagePendingPast(l,item),today=logs.filter(m=>m.date===date()).reduce((n,m)=>n+Math.round(Number(m.qty)*1000),0);
 const used={},planned={};
 for(const product of ['inicio','engorde']){
  used[product]=logs.reduce((n,m)=>n+Math.round(physicalQty(m,product)*1000),0);
  planned[product]=(f.stageMeals||[]).filter(m=>m.lot===l.id&&(m.stage||m.item)===item&&m.item===product).reduce((n,m)=>n+m.grams,0);
 }
 const state=alive(l)<=0?'Sin aves vivas':item==='inicio'?age>21?'Etapa terminada':age===21?'Último día de iniciación':'Etapa actual':age<22?age===21?'Comienza mañana':'Próxima etapa':age>Number(l.target||42)?'Meta superada':'Etapa actual';
 const tone=alive(l)<=0?'info':past?'soon':item==='inicio'&&age>21?'ok':item==='engorde'&&age<22?'info':'ok';
 return {...a,future,past,today,used,planned,state,tone};
}
function stageTitle145(item,l){return item==='inicio'?'Iniciación · días 1–21':'Engorde · desde día 22 hasta meta ('+Number(l.target||42)+' días)';}
function stageOverview145(l,f){
 return '<div class="stage-overview145"><h4>Alimentación por etapa</h4>'+['inicio','engorde'].map(item=>{
  const s=stageData145(l,item,f);
  return '<div class="stage-mini145 tone145-'+s.tone+'" data-stage="'+item+'"><div class="stage-title145"><b>'+stageTitle145(item,l)+'</b><span>'+s.state+'</span></div><small class="stage-product145">Producto habitual: '+safe(feedName(item))+'</small>'+rowsR2([['Consumido de la etapa',gramText(s.logged)],['Falta consumir · futuro',gramText(s.future)],...(s.past?[['Pendiente de registrar (no es consumo futuro)',gramText(s.past)]]:[]),...(s.planned[item==='inicio'?'engorde':'inicio']?[['Futuro con '+(item==='inicio'?'engorde':'iniciación'),gramText(s.planned[item==='inicio'?'engorde':'inicio'])]]:[]),...(s.used[item==='inicio'?'engorde':'inicio']?[[(item==='inicio'?'Engorde usado en iniciación':'Iniciación usada en engorde'),gramText(s.used[item==='inicio'?'engorde':'inicio'])]]:[]),...(item==='engorde'&&days(l.birth)<22&&alive(l)>0?[['Inicio previsto',displayDate(dayAt(l,22))+' · '+timeLabel(6)]]:[])])+'</div>';
 }).join('')+'</div>';
}
function stageDetails145(l,item,f){
 const s=stageData145(l,item,f),other=item==='inicio'?'engorde':'inicio';
 return '<div class="stage-title145"><span class="stage-state145 tone145-'+s.tone+'">'+s.state+'</span></div><small class="stage-product145">Producto habitual: '+safe(feedName(item))+'</small><div class="summary-metrics stage143-metrics"><div><small>Consumo a la fecha · etapa</small><b>'+gramText(s.logged)+'</b></div><div><small>Raciones futuras · etapa</small><b>'+gramText(s.future)+'</b></div></div>'+rowsR2([
  ['Consumo de hoy',gramText(s.today)],['Consumido de '+(item==='inicio'?'iniciación':'engorde'),gramText(s.used[item])],
  ...(item==='engorde'||s.used[other]?[['Cubierto con '+(other==='inicio'?'iniciación':'engorde')+' (sustitución)',gramText(s.used[other])]]:[]),
  ['Raciones futuras con '+(item==='inicio'?'iniciación':'engorde'),gramText(s.planned[item])],
  ...(s.planned[other]?[['Raciones futuras con '+(other==='inicio'?'iniciación':'engorde')+' (sustitución)',gramText(s.planned[other])]]:[]),
  ['Pendiente de registrar · raciones pasadas',gramText(s.past)],
  ['Referencia original de la etapa',gramText(s.baseline)],
  ['Total registrado + raciones futuras + pendientes',gramText(s.logged+s.future+s.past)]
 ]);
}
function productSupply145(l,f){
 return '<div class="product-supply145"><h4>Abastecimiento por producto · este lote</h4><p class="minor">Existencias compartidas de la finca; cobertura proyectada según demanda de los lotes, no una reserva física.</p>'+['inicio','engorde'].map(item=>{
  const b=f.budget.lots[l.id]?.[item]||{},p=f.lots[l.id]?.[item],reserve=f.reserves.filter(r=>r.lot===l.id&&r.item===item).reduce((n,r)=>n+r.grams,0),need=b.need||0,deficit=b.deficit||0,status=deficit?(p?.firstShortage?supplyStatus(p):{kind:'soon',label:'Pendiente por conciliar'}):{kind:'ok',label:need?'Cubierto':'Sin demanda prevista'},tone=status.kind==='late'?'danger':status.kind==='soon'?'soon':need?'ok':'info';
  return '<div class="product145 tone145-'+tone+'" data-product="'+item+'"><div class="stage-title145"><b>'+safe(feedName(item))+'</b><span>'+safe(status.label)+'</span></div>'+rowsR2([['Existencia general del producto',gramText(Math.round(stock(item)*1000))],['Demanda futura de este lote',gramText(p?.need||0)],['Consumos pasados por conciliar',gramText(reserve)],['Demanda total del producto · lote',gramText(need)],['Cubierto por inventario',gramText(b.covered||0)]])+ '<div class="stage143-purchase '+(deficit?'stage143-need':'stage143-ok')+'"><span>Por abastecer · este producto y lote</span><b>'+redQty(deficit)+'</b></div>'+(alive(l)>0?rowsR2(supplyDeadlineRows(p)):'')+'</div>';
 }).join('')+'</div>';
}
function manualFeed145(root){
 for(const form of root.querySelectorAll('form[data-action="alimentacion"]')){
  if(form.dataset.feed145)continue;form.dataset.feed145='1';
  const lotInput=form.elements.lot,dayInput=form.elements.day,itemInput=form.elements.namedItem('item'),slotInput=form.elements.slotHour;
  if(!lotInput||!dayInput||!itemInput||!slotInput)continue;
  const hint=document.createElement('p');hint.className='wide feed-hint145 tone145-info';slotInput.parentElement.after(hint);
  function setItem(value){
   itemInput.value=value;
   const h=itemInput.nextElementSibling;if(h?.classList.contains('hint141')){h.textContent=itemInput.selectedOptions[0]?.textContent||'';h.hidden=h.textContent.length<25;}
  }
  function sync(defaultSlot){
   const l=lot(lotInput.value),day=dayInput.value;if(!l||!day||day<l.arrival||day>date()){hint.textContent='Selecciona el lote y una fecha válida de suministro.';return;}
   const age=ageOn(l,day);if(age<1||age>45){if(defaultSlot)slotInput.value='';hint.textContent='Fuera de la tabla de raciones. Registra el total excepcional del día.';return;}const hours=feedHours(age),slots=receiptSlots(l,day,age),now=Date.now(),past=slots.filter(i=>slotAt(l,day,age,i)<=now);
   if(defaultSlot){
    const log=existingLog(l.id,day);
    if(past.length&&past.length<slots.length)slotInput.value=String(hours[past[past.length-1]]);
    else if(log?.mealRecords&&past.length)slotInput.value=String(hours[past[past.length-1]]);
    else slotInput.value='';
   }
   const idx=slotInput.value===''?-1:hours.indexOf(Number(slotInput.value));
   if(idx>=0&&slots.includes(idx)){
    const log=existingLog(l.id,day);
    setItem(log?.mealRecords?.[idx]?.item||physicalMeal(l,day,age,idx));
    hint.textContent=(past.includes(idx)?'Ración seleccionada: ':'Ración futura: ')+timeLabel(hours[idx])+' · '+feedName(itemInput.value);
   }else{
    const items=[...new Set(slots.map(i=>physicalMeal(l,day,age,i)))];if(items.length===1)setItem(items[0]);
    hint.textContent=past.length<slots.length?'El día aún no termina. Selecciona una ración ya suministrada.':items.length>1?'Hay más de un producto en este día. Revisa cada ración.':'Total del día terminado · '+feedName(itemInput.value);
   }
  }
  lotInput.addEventListener('change',()=>sync(true));dayInput.addEventListener('change',()=>sync(true));slotInput.addEventListener('change',()=>sync(false));sync(true);
 }
}
function decorate145(root){
 const norm=s=>(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const tones={'ocupado':'info','disponible':'ok','disponibles':'ok','por confirmar':'soon','preparacion pendiente':'soon','sin dato':'soon','pendiente':'soon','pagado':'ok','pagada':'ok','parcial':'soon','vencida':'danger','vencido':'danger','programado':'info','confirmada':'ok','prevista':'info','apartado':'soon','abono parcial':'soon','por pagar':'soon','revisar valor':'soon','activo':'ok','sin aves vivas':'info','prestado':'info','heredado':'info','entregado / vendido':'ok','sin registrar':'soon','sin valorar':'soon'};
 for(const e of root.querySelectorAll('td,.record-card span,.lot-details strong,.module-row strong,.ambient-temps strong,.pill,.badge141,.status-warn,.status-ok,.supply-status,.record-card small')){
  const t=norm(e.textContent);const tone=tones[t]|| (e.classList.contains('status-warn')?'soon':e.classList.contains('status-ok')?'ok':'');
  if(tone)e.classList.add('state145','tone145-'+tone);
 }
 for(const e of root.querySelectorAll('.module-row,.record-line,.summary-metrics>div')){
  const k=norm(e.querySelector(':scope > span,:scope > small')?.textContent),v=e.querySelector(':scope > strong,:scope > b');if(!v)continue;
  if(/^(fecha prevista|hora prevista|aves previstas|edad al ingreso|fecha estimada|grupo programado)$/.test(k))e.classList.add('state145',/^por confirmar/.test(norm(v.textContent))?'tone145-soon':'tone145-info');
  if(k==='mortalidad acumulada'&&/\d*[1-9]/.test(v.textContent))e.classList.add('state145','tone145-soon');
  if(/^(cartera|por cobrar|saldo por cobrar)$/.test(k)&&/\d*[1-9]/.test(v.textContent)&&!/^\s*[-−]/.test(v.textContent))e.classList.add('tone145-soon','receivable145');
 }
}
