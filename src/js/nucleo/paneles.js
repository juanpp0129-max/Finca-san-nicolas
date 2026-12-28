let activeTab='';
function rowsR2(pairs){return pairs.map(([k,v])=>`<div class="module-row"><span>${k}</span><strong>${v}</strong></div>`).join('')}
function sectionR2(title,body,classes=""){return `<section class="card section section-card f49-section${classes?" "+classes:""}"><h2 class="f49-section-heading">${title}</h2>${body}</section>`}
function tileR2(title,body,dest,tab='',wide=false){return `<button type="button" class="module-card f49-module-tile${wide?' wide':''}" data-module="${dest}" onclick="goTab('${dest}','${tab}')"><div class="module-head"><span class="f49-module-icon" aria-hidden="true">${ico141(icons141[dest])}</span><h2>${title}</h2><span class="f49-module-arrow" aria-hidden="true">›</span></div><div class="f49-module-body">${body}</div></button>`}
function goTab(dest,tab=''){return navigateRecord(dest,tab)}
async function cambiarSeccion155(el){const anterior=typeof activeTab!=='undefined'?activeTab:'';if(!(await goTab(el.dataset.module,el.value))){el.value=anterior;try{el._f48Hint&&el._f48Hint()}catch(e){}return false}return true}

function tabsR2(options,before=""){
 if(!options.some(x=>x[0]===activeTab))activeTab=options[0][0];
 const nav=options.length>=4?'<label class="f51-section-selector"><span>Sección</span><select data-f51-section data-module="'+safe(page)+'" aria-label="Sección del módulo" onchange="cambiarSeccion155(this)">'+options.map(([k,t])=>'<option value="'+safe(k)+'" data-tab="'+safe(k)+'"'+(activeTab===k?' selected':'')+'>'+safe(t)+'</option>').join('')+'</select></label>':'<div class="module-tabs f49-tabs" role="group" aria-label="Secciones del módulo">'+options.map(([k,t])=>`<button type="button" class="${activeTab===k?'selected':''}" data-tab="${k}" data-module="${page}" onclick="goTab('${page}','${k}')">${t}</button>`).join('')+'</div>';
 return nav+before+options.find(x=>x[0]===activeTab)[2]();
}

function setupTabs(){document.querySelectorAll('.mobile-bottom [data-nav]').forEach(b=>{const active=b.dataset.nav===page||(b.dataset.nav==='menu'&&!['inicio','lotes','guia','ventas'].includes(page));b.classList.toggle('current',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});document.querySelectorAll('.module-tabs button').forEach(b=>b.setAttribute('aria-pressed',b.classList.contains('selected')?'true':'false'));}
function timeLabel(h){return (h%12||12)+':00 '+(h<12?'a. m.':'p. m.')}
function scheduledNext(l,d){if(d<1||d>45)return null;for(const day of [date(),advanceDay(date(),1)]){const age=ageOn(l,day);if(age>45)continue;const log=existingLog(l.id,day);if(log&&!log.mealRecords)continue;for(const i of receiptSlots(l,day,age)){const at=slotAt(l,day,age,i),g=slotGrams(l,day,age,i);if(at>Date.now()&&g>0&&!Object.hasOwn(log?.mealRecords||{},i)&&!reconciledSlot(physicalMeal(l,day,age,i),at))return {day,hour:feedHours(age)[i],grams:g,slot:day===date()?i:-1,item:physicalMeal(l,day,age,i)};}}return null;}

function nextMealText(l,d){const next=scheduledNext(l,d);return next?'<p><b>'+timeLabel(next.hour)+' · '+gramText(next.grams)+'</b></p>':'<p>No hay más raciones hoy</p>';}
async function openAlertEdit(btn){if(!(await leaveEditor()))return;const {kind,key}=btn.dataset,r=getEdit(kind,key);if(!r)return alert('Registro no encontrado');const dlg=document.createElement('dialog');dlg.className='stock-count';dlg.innerHTML=`<form><h2>Corregir ${kind==='lot'?'ficha del lote':'entrada de alimento'}</h2>${editFields(kind,r)}<div class="edit-actions"><button type="button" class="btn secondary">Cancelar</button><button class="btn">Guardar cambios</button></div></form>`;document.body.append(dlg);enhance141(dlg);decorate145(dlg);const f=dlg.querySelector('form');f.querySelector('button[type=button]').onclick=()=>dlg.close();dlg.addEventListener('close',()=>dlg.remove(),{once:true});f.onsubmit=e=>{e.preventDefault();try{applyEdit(kind,key,Object.fromEntries(new FormData(f)));dlg.close();autoFeedToday();render()}catch(err){alert(err.message)}};dlg.showModal();f.elements.namedItem(kind==='lot'?'arrivalTime':'receivedTime')?.focus();}
function nextFeed132(l,n){return n?`<span class="next-feed"><span class="next-label">PRÓXIMA ALIMENTACIÓN · CORRAL ${safe(l.corral||'—')}</span><span class="next-line"><b>${safe(l.name)} · ${n.day!==date()?'Mañana · ':''}${timeLabel(n.hour)}</b><strong class="next-qty">${gramText(n.grams)}</strong></span><small>Producto: ${feedName(n.item)}</small></span>`:'';}

function place137(){return String(db.sector137||'Sardina Grande').trim().slice(0,60)}
function saveSector137(){const v=document.getElementById('sector137').value.trim();if(!v)return alert('Escribe el nombre de la vereda');db.sector137=v;try{save()}catch(e){alert(e.message)}}
function pending137(l){
 const d=days(l.birth);if(d<1||d>45)return '';
 const slots=receiptSlots(l,date(),d).filter(i=>mealPending(l,date(),d,i)&&slotGrams(l,date(),d,i)>0);
 if(!slots.length)return '';
 const times=slots.map(i=>new Date(slotAt(l,date(),d,i)).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit',timeZone:'America/Bogota'}));
 const total=slots.reduce((v,i)=>v+slotGrams(l,date(),d,i),0);
 return `<button type="button" class="warn137 pending140" onclick="openFeedGaps()"><b>${safe(l.name)} · ${gramText(total)} sin registro</b><span>Hoy · ${safe(times.join(' · '))}</span><span>Verifica antes de repetir una ración.</span><strong>Revisar consumos ›</strong></button>`
}
// Only presentation: use existing forecast calculations, existing rations and theme.
function dashboardFeeding143(l){
 const d=days(l.birth),n=scheduledNext(l,d),stage=feedStage(d),sub=substitutionAt(l,Date.now()),special=(d===21||sub)&&d<45;
 const title=stage==='inicio'?'Iniciación':'Engorde';
 return `<span class="next-feed feeding143"><span class="feeding143-grid"><span class="feeding143-left"><b>${safe(l.name)}</b><small>${title} · ${l.arrival===date()?'Desde la recepción':'Total del día'}</small><strong>${d<=45||(typeof after45ActiveToday==='function'&&after45ActiveToday(l))?gramText(mealTotal(l,d)):'Registrar la ración de hoy'}</strong><small>${safe(feedName(sub&&stage==='engorde'?'inicio':stage))}${sub?' · Cubre la etapa de engorde':''}</small></span><span class="feeding143-right"><small>${n?(n.day===date()?'Próxima hoy':'Mañana'):'No hay más raciones hoy'}</small>${n?`<b>${timeLabel(n.hour)}</b><strong>${gramText(n.grams)}</strong><small>Corral ${safe(l.corral||'—')}</small>${n.item!==(sub?'inicio':stage)?`<small>${safe(feedName(n.item))}</small>`:''}`:''}</span></span>${special?`<small class="feeding143-tomorrow">Mañana: ${feedHours(d+1).map((h,i)=>timeLabel(h)+' · '+gramText(slotGrams(l,dayAt(l,d+1),d+1,i))).join(' / ')}<br>${safe(rationProductLabel(l,dayAt(l,d+1),d+1,0))}</small>`:''}</span>`;
}
function dashboardSupply143(item,p,b,f){
 const st=supplyStatus(p),row=(label,value)=>`<span class="alert-detail-row"><span>${label}</span><strong>${value}</strong></span>`;
 const order=db.lots.map(l=>l.id),entries=Object.entries(f.budget.lots).sort(([a],[b])=>{const i=order.indexOf(a),j=order.indexOf(b);return (i<0?order.length:i)-(j<0?order.length:j);});
 const lots=entries.filter(([,m])=>m[item]?.need>0).map(([id,m])=>{const x=m[item];return `<span class="supply143-lot"><b>${safe(lotLabelR4(id))}</b>${row('Pendiente del lote',gramText(x.need))}${row('Cubierto por inventario',gramText(x.covered))}${row('Por comprar para el lote',redQty(x.deficit))}</span>`;}).join('');
 return `<span class="supply-status ${st.kind}">${safe(st.label)}</span><span class="alert-detail supply143"><span class="supply143-heading">Abastecimiento general</span>${row('Disponible (general)',gramText(p.stock))}${row('Faltante total proyectado',redQty(b.deficit))}${lots?`<span class="supply143-heading">Necesidad por lote</span>${lots}`:''}${p.limit?`<span class="supply143-heading">Plan de compra</span>${row(Date.parse(p.limit)<Date.now()?'Plazo vencido · Revisar hoy':'Comprar antes de',dateTimeCO(p.limit))}${row('Primera ración futura sin cubrir',dateTimeCO(p.firstShortage.at))}${row('Compra mínima · 24 h',gramText(p.firstDayDeficit||0))}${row('Compra posterior prevista',gramText(Math.max(0,p.deficit-(p.firstDayDeficit||0))))}`:''}${b.need>p.need?'<span class="alert-note">Incluye reserva histórica provisional</span>':''}</span>`;
}
/* 1.45: presentation only. The stage and product ledgers remain authoritative. */
function stageData145(l,item,f){
 const a=stageSummary(l,item),logs=feedLogs(l.id).filter(m=>stageOf(m)===item&&m.date>=l.arrival&&m.date<=date()),age=days(l.birth);
 const future=stageRemaining(l,item,f),past=stagePendingPast(l,item),today=logs.filter(m=>m.date===date()).reduce((n,m)=>n+Math.round(Number(m.qty)*1000),0);
 const used={},planned={};
 for(const product of ['inicio','engorde']){
  used[product]=logs.reduce((n,m)=>n+Math.round(physicalQty(m,product)*1000),0);
  planned[product]=(f.stageMeals||[]).filter(m=>m.lot===l.id&&(m.stage||m.item)===item&&m.item===product).reduce((n,m)=>n+m.grams,0);
 }
 const state=alive(l)<=0?'Sin aves vivas':item==='inicio'?age>21?'Etapa cumplida':age===21?'Último día de iniciación':'Etapa actual':age<22?age===21?'Comienza mañana':'Próxima etapa':age>Number(l.target||42)?'Consumo completo':'Etapa actual';
 const tone=alive(l)<=0?'info':past?'soon':item==='inicio'&&age>21?'ok':item==='engorde'&&age<22?'info':'ok';
 return {...a,future,past,today,used,planned,state,tone};
}
function stageTitle145(item,l){return item==='inicio'?'Iniciación · días 1–21':'Engorde · desde día 22 hasta meta ('+Number(l.target||42)+' días)';}
function stageOverview145(l,f){
 return '<div class="stage-overview145"><h4>Alimentación por etapa</h4>'+['inicio','engorde'].map(item=>{
  const s=stageData145(l,item,f);
  return '<div class="stage-mini145 tone145-'+s.tone+'" data-stage="'+item+'"><div class="stage-title145"><b>'+stageTitle145(item,l)+'</b><span>'+s.state+'</span></div><small class="stage-product145">Producto habitual: '+safe(feedName(item))+'</small>'+rowsR2([['Consumido de la etapa',gramText(s.logged)],['Pendiente de consumir',gramText(s.future)],...(s.past?[['Pendiente de registrar (no es consumo futuro)',gramText(s.past)]]:[]),...(s.planned[item==='inicio'?'engorde':'inicio']?[['Futuro con '+(item==='inicio'?'engorde':'iniciación'),gramText(s.planned[item==='inicio'?'engorde':'inicio'])]]:[]),...(s.used[item==='inicio'?'engorde':'inicio']?[[(item==='inicio'?'Engorde usado en iniciación':'Iniciación usada en engorde'),gramText(s.used[item==='inicio'?'engorde':'inicio'])]]:[]),...(item==='engorde'&&days(l.birth)<22&&alive(l)>0?[['Inicio previsto',displayDate(dayAt(l,22))+' · '+timeLabel(6)]]:[])])+'</div>';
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
  return '<div class="product145 tone145-'+tone+'" data-product="'+item+'"><div class="stage-title145"><b>'+safe(feedName(item))+'</b><span>'+safe(status.label)+'</span></div>'+rowsR2([['Existencia general del producto',gramText(Math.round(stock(item)*1000))],['Demanda futura de este lote',gramText(p?.need||0)],['Consumos pasados por conciliar',gramText(reserve)],['Demanda total del producto · lote',gramText(need)],['Cubierto por inventario',gramText(b.covered||0)]])+ '<div class="stage143-purchase '+(deficit?'stage143-need':'stage143-ok')+'"><span>Por abastecer · este producto y lote</span> <b>'+redQty(deficit)+'</b></div>'+(alive(l)>0?rowsR2(supplyDeadlineRows(p)):'')+'</div>';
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
   const age=ageOn(l,day);if(age<1||(age>45&&!(typeof after45DayCovered==='function'&&after45DayCovered(l,day)))){if(defaultSlot)slotInput.value='';hint.textContent='Fuera de la tabla de raciones. Registra el total excepcional del día.';return;}const hours=feedHours(age),slots=receiptSlots(l,day,age),now=Date.now(),past=slots.filter(i=>slotAt(l,day,age,i)<=now);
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
  lotInput.addEventListener('change',()=>sync(true));dayInput.addEventListener('change',()=>sync(true));slotInput.addEventListener('change',()=>sync(false));
  itemInput.addEventListener('change',()=>{if(slotInput.value)hint.textContent=timeLabel(Number(slotInput.value))+' · '+feedName(itemInput.value)});sync(true);
 }
}
function decorate145(root){
 const norm=s=>(s||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const tones={'ocupado':'info','disponible':'ok','disponibles':'ok','por confirmar':'soon','preparacion pendiente':'soon','sin dato':'soon','pendiente':'soon','pagado':'ok','pagada':'ok','parcial':'soon','vencida':'danger','vencido':'danger','programado':'info','confirmada':'ok','prevista':'info','apartado':'soon','abono parcial':'soon','por pagar':'soon','revisar valor':'soon','activo':'ok','sin aves vivas':'info','prestado':'info','heredado':'info','entregado / vendido':'ok','sin registrar':'soon','sin valorar':'soon'};
 for(const e of root.querySelectorAll('td,.record-card span,.lot-details strong,.module-row strong,.ambient-temps strong,.pill,.badge141,.status-warn,.status-ok,.supply-status,.record-card small')){
  const t=norm(e.textContent);const tone=tones[t]|| (e.classList.contains('status-warn')?'soon':e.classList.contains('status-ok')?'ok':'');
  if(tone){e.classList.add('state145','tone145-'+tone);if(![...e.classList].some(k=>k.startsWith('f48-state-')))e.classList.add('f48-state-'+(tone==='soon'?'warn':tone));}
 }
 for(const e of root.querySelectorAll('.module-row,.record-line,.summary-metrics>div')){
  const k=norm(e.querySelector(':scope > span,:scope > small')?.textContent),v=e.querySelector(':scope > strong,:scope > b');if(!v)continue;
  if(/^(fecha prevista|hora prevista|aves previstas|edad al ingreso|fecha estimada|grupo programado)$/.test(k))e.classList.add('state145',/^por confirmar/.test(norm(v.textContent))?'tone145-soon':'tone145-info');
  if(k==='mortalidad acumulada'&&/\d*[1-9]/.test(v.textContent))e.classList.add('state145','tone145-soon');
  if(/^(cartera|por cobrar|saldo por cobrar)$/.test(k)&&/\d*[1-9]/.test(v.textContent)&&!/^\s*[-−]/.test(v.textContent))e.classList.add('tone145-soon','receivable145');
 }
}

function lotStage143(l,item,f){return '<div class="lot-section stage143"><h4>'+stageTitle145(item,l)+'</h4>'+stageDetails145(l,item,f)+'</div>';}