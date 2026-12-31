/* Finca San Nicolás 1.51.0 · extensión después del día 45 y sustitución de iniciación sin tope.
   Capa aditiva: no cambia la tabla ROSS_MIXTA_2022, ni los horarios, ni reescribe historia.
   Solo agrega un interruptor por lote que se mantiene hasta apagarlo o beneficiar el lote. */
function after45Data(data){
 const c=(data||db).feedAfter45;
 return c&&typeof c==='object'&&!Array.isArray(c)&&c.lots&&typeof c.lots==='object'&&!Array.isArray(c.lots)?c:{lots:{}};
}
function after45Records(l){
 if(!l)return [];
 const r=after45Data().lots[l.id];
 return r&&Array.isArray(r.periods)?r.periods:[];
}
function after45OpenPeriod(l){
 const rows=after45Records(l);
 for(let i=rows.length-1;i>=0;i--)if(rows[i]&&!rows[i].endAt)return rows[i];
 return null;
}
function after45Open(l){return !!after45OpenPeriod(l);}
function after45CoversSlot(l,at){
 if(!l||!Number.isFinite(at))return false;
 return after45Records(l).some(p=>{
  const s=Date.parse(p?.startAt),e=p?.endAt?Date.parse(p.endAt):Infinity;
  return Number.isFinite(s)&&at>=s&&at<e;
 });
}
function after45DayCovered(l,day){
 if(!l||!day)return false;
 const start=Date.parse(day+'T00:00:00-05:00'),end=start+86400000;
 return after45Records(l).some(p=>{
  const s=Date.parse(p?.startAt),e=p?.endAt?Date.parse(p.endAt):Infinity;
  return Number.isFinite(s)&&s<end&&e>start;
 });
}
function after45ActiveToday(l){
 return !!l&&alive(l)>0&&days(l.birth)>45&&after45CoversSlot(l,Date.now());
}
/* 1.55: el período abierto arranca el día 46 del lote aunque se encienda después.
   Los días sin ración registrada se cuentan (consumo, proyección y saldo) pero no
   se inventan registros: solo se registra automáticamente desde el día en que se
   encendió la extensión. */
function after45PeriodActivatedDay(p){
 const a=Date.parse(p?.activatedAt);
 if(Number.isFinite(a))return bogotaClock(new Date(a)).day;
 const s=Date.parse(p?.startAt);
 return Number.isFinite(s)?bogotaClock(new Date(s)).day:'';
}
function after45AutoCovers(l,at){
 if(!after45CoversSlot(l,at))return false;
 const day=bogotaClock(new Date(at)).day;
 return after45Records(l).some(p=>{
  const s=Date.parse(p?.startAt),e=p?.endAt?Date.parse(p.endAt):Infinity;
  if(!(Number.isFinite(s)&&at>=s&&at<e))return false;
  return day>=after45PeriodActivatedDay(p);
 });
}
function after45SinRegistroAun(l,at){
 return after45CoversSlot(l,at)&&!after45AutoCovers(l,at);
}
function after45CountStart(l){return dayAt(l,46);}
function after45MaxAge(l){
 const rows=after45Records(l);
 if(!rows.length)return 45;
 const today=days(l.birth);let last=45;
 for(const p of rows){
  const s=Date.parse(p?.startAt);if(!Number.isFinite(s))continue;
  const sd=ageOn(l,bogotaClock(new Date(s)).day);if(Number.isInteger(sd))last=Math.max(last,sd);
  if(p?.endAt){const e=Date.parse(p.endAt);if(Number.isFinite(e)){const ed=ageOn(l,bogotaClock(new Date(e)).day);if(Number.isInteger(ed))last=Math.max(last,ed);}}
  else last=Math.max(last,today+1);
 }
 return Math.min(Math.max(45,last),Math.max(45,today+1));
}
function after45ValidSlot(l,day,d,slotHour){
 if(!l)return false;
 const i=feedHours(d).indexOf(Number(slotHour));
 if(i<0||!receiptSlots(l,day,d).includes(i))return false;
 return after45CoversSlot(l,slotAt(l,day,d,i));
}

(()=>{
 'use strict';

 const after45PanelImpl=function(l){
  if(!l||alive(l)<=0)return '';
  const d=days(l.birth),p=after45OpenPeriod(l),isOn=!!p;
  if(d<45&&!isOn)return '';
  const startAt=p?Date.parse(p.startAt):null;
  const active=isOn&&startAt<=Date.now();
  const sub=substitutionAt(l,Date.now());
  const status=isOn
   ?(active?'ACTIVA · '+feed(42)+' g por ave al día · 2 comidas ('+timeLabel(6)+' y '+timeLabel(17)+')':'Activada · empieza '+displayDate(dayAt(l,46)))
   :'Desactivada · sin ración programada después del día 45';
  const physical=sub?'Iniciación (sustitución activa)':'Engorde';
  const desde=isOn&&active?`<small class="f45-desde" data-f45-desde>Cuenta desde el día 46 (${displayDate(dayAt(l,46))}). Los días sin ración registrada se muestran como «sin registro».</small>`:'';
  return `<div class="f45-ext${isOn?' is-on':''}" data-f45-ext data-lot="${safe(l.id)}"><h4>Seguir después del día 45</h4><span class="f45-lot-label">${safe(l.name)} · Día ${d}</span><p class="minor">Cada día extra usa la misma ración del día 42: <b>${feed(42)} g por ave al día</b>, en dos comidas (${timeLabel(6)} y ${timeLabel(17)}), y se descuenta del inventario día tras día. La tabla y los horarios no cambian. Se mantiene hasta que la apagues o beneficies el lote.</p><div class="f45-status ${isOn?'is-on':''}"><b>${status}</b>${isOn?`<span>Producto físico descontado: ${physical}</span>`:''}</div>${desde}<div class="actions f45-actions"><button type="button" class="btn ${isOn?'secondary':''}" onclick="f45ToggleExtension(this.closest('[data-f45-ext]').dataset.lot,${!isOn})">${isOn?'Detener extensión':'Seguir con la ración del día 42'}</button></div></div>`;
 };
 window.after45Panel=after45PanelImpl;

 async function after45Toggle(lid,on){
  if(!(await leaveEditor()))return;
  const l=lot(lid);
  if(!l||!alive(l))return alert('El lote no tiene aves vivas.');
  const before=structuredClone(db),raw=localStorage.getItem(KEY),now=Date.now();
  try{
   if(!db.feedAfter45||typeof db.feedAfter45!=='object'||Array.isArray(db.feedAfter45))db.feedAfter45={lots:{}};
   if(!db.feedAfter45.lots||typeof db.feedAfter45.lots!=='object'||Array.isArray(db.feedAfter45.lots))db.feedAfter45.lots={};
   const rec=db.feedAfter45.lots[lid]||(db.feedAfter45.lots[lid]={periods:[]});
   if(!Array.isArray(rec.periods))rec.periods=[];
   if(on){
    if(after45Open(l)){render();return;}
    const age=days(l.birth);
    if(age<45){alert('La extensión después del día 45 se activa a partir del día 45.');return;}
    const start=Date.parse(dayAt(l,46)+'T00:00:00-05:00');
    rec.periods.push({startAt:new Date(start).toISOString(),activatedAt:new Date(now).toISOString()});
    rec.activatedAt=new Date(now).toISOString();
    rec.source='extension-dia-45-1.52';
    delete rec.deactivatedAt;
   }else{
    const p=after45OpenPeriod(l);
    if(!p){render();return;}
    const start=Date.parse(p.startAt);
    if(start>now)rec.periods=rec.periods.filter(x=>x!==p);
    else p.endAt=new Date(now).toISOString();
    rec.deactivatedAt=new Date(now).toISOString();
   }
   validateExtension(db);
   save();
   autoFeedToday();
   render();
   toast141(on?'Extensión activada · sigue con la ración del día 42 hasta que la apagues':'Extensión después del día 45 detenida');
  }catch(e){
   db=before;
   if(raw===null)localStorage.removeItem(KEY);
   else if(localStorage.getItem(KEY)!==raw)localStorage.setItem(KEY,raw);
   alert(e.message);
  }
 }
 window.f45ToggleExtension=after45Toggle;
 window.after45Toggle=after45Toggle;
 if(typeof after45GuideCard==='function'){
  after45GuideCard=function(l){
   return sectionR2(safe(l.name),after45Panel(l)+'<p class="status-warn">Van '+days(l.birth)+' días y la tabla llega hasta el día 45. Sigue con la ración del día 42 o anota la cantidad que les diste.</p>'+substitutionPanel(l)+'<button class="btn" onclick="goForm(\'consumos\',\'alimentacion\')">Registrar ración de hoy</button>','f48-guide-lot');
  };
 }

 const oldGuideLimit152=guideLimit;
 guideLimit=function(l){
  const base=oldGuideLimit152(l);
  if(!l||alive(l)<=0||!after45Open(l))return base;
  return Math.max(base,45,days(l.birth)+1);
 };

 scheduledNext=function(l,d){
  if(d<1)return null;
  for(const day of [date(),advanceDay(date(),1)]){
   const age=ageOn(l,day),log=existingLog(l.id,day);
   if(log&&!log.mealRecords)continue;
   for(const i of receiptSlots(l,day,age)){
    const at=slotAt(l,day,age,i);
    if(age>45&&!after45CoversSlot(l,at))continue;
    const g=slotGrams(l,day,age,i);
    if(at>Date.now()&&g>0&&!Object.hasOwn(log?.mealRecords||{},i)&&!reconciledSlot(physicalMeal(l,day,age,i),at))return {day,hour:feedHours(age)[i],grams:g,slot:day===date()?i:-1,item:physicalMeal(l,day,age,i)};
   }
  }
  return null;
 };

 pending137=function(l){
  const d=days(l.birth);
  if(d<1)return '';
  const slots=receiptSlots(l,date(),d).filter(i=>mealPending(l,date(),d,i)&&slotGrams(l,date(),d,i)>0&&(d<=45||after45CoversSlot(l,slotAt(l,date(),d,i))));
  if(!slots.length)return '';
  const times=slots.map(i=>new Date(slotAt(l,date(),d,i)).toLocaleTimeString('es-CO',{hour:'2-digit',minute:'2-digit',timeZone:'America/Bogota'}));
  const total=slots.reduce((v,i)=>v+slotGrams(l,date(),d,i),0);
  return `<button type="button" class="warn137 pending140" onclick="openFeedGaps()"><b>${safe(l.name)} · ${gramText(total)} sin registro</b><span>Hoy · ${safe(times.join(' · '))}</span><span>Verifica antes de repetir una ración.</span><strong>Revisar consumos ›</strong></button>`;
 };

 nextDayRations=function(l){
  const d=days(l.birth)+1;
  if(d<1)return '';
  const day=dayAt(l,d);
  if(d>45&&!after45DayCovered(l,day))return '';
  const log=existingLog(l.id,day),slots=receiptSlots(l,day,d),grams=plannedMeals(l,d);
  const total=slots.reduce((n,i)=>n+grams[i],0);
  return `<div class="stage-transition next-rations"><b>Mañana · ${displayDate(day)} · Día ${d}</b><p>Programación prevista · ${feedStage(d)==='engorde'?'Etapa de engorde':'Etapa de iniciación'}</p>${slots.map(i=>`<div class="meal-row"><span>${timeLabel(feedHours(d)[i])}</span><strong>${gramText(grams[i])}</strong><span class="meal-product">${rationProductLabel(l,day,d,i,log?.mealRecords?.[i],log)}${grams[i]===0?' · Suspendido':''}</span></div>`).join('')}${rowsR2([['Total previsto',gramText(total)]])}</div>`;
 };

 const oldMealPending152=mealPending;
 mealPending=function(l,day,age,i,now=Date.now()){
  if(age>45&&!after45CoversSlot(l,slotAt(l,day,age,i)))return false;
  return oldMealPending152(l,day,age,i,now);
 };

 const oldPendingMeals152=pendingMeals;
 pendingMeals=function(l,day,age){
  const rows=oldPendingMeals152(l,day,age);
  return age>45?rows.filter(m=>after45CoversSlot(l,Date.parse(m.at))):rows;
 };

 const oldValidateExtension152=validateExtension;
 validateExtension=function(candidate){
  oldValidateExtension152(candidate);
  const x=candidate?.feedAfter45;
  if(x===undefined)return;
  if(!x||typeof x!=='object'||Array.isArray(x)||!x.lots||typeof x.lots!=='object'||Array.isArray(x.lots))throw Error('Extensión después del día 45 inválida');
  for(const [lid,v] of Object.entries(x.lots)){
   if(!candidate.lots?.some(l=>l.id===lid)||!v||typeof v!=='object'||Array.isArray(v)||!Array.isArray(v.periods))throw Error('Extensión después del día 45 inválida');
   let prev=-Infinity;
   for(const p of v.periods){
    const s=Date.parse(p?.startAt),e=p?.endAt===undefined?null:Date.parse(p.endAt);
    if(!p||typeof p!=='object'||Array.isArray(p)||!Number.isFinite(s)||(p.endAt!==undefined&&!Number.isFinite(e))||(e!==null&&e<s)||s<prev)throw Error('Extensión después del día 45 inválida');
    prev=e===null?Infinity:e;
   }
  }
 };

 const subSnapshot152=()=>JSON.stringify([db.feedControls146||null,db.feedSubstitutions||null]);
 const oldSetSubstitution152=setSubstitution;
 setSubstitution=async function(lid,on){
  const before=subSnapshot152();
  const result=await oldSetSubstitution152(lid,on);
  if(subSnapshot152()!==before){try{autoFeedToday();render();}catch(e){console.error('Sustitución guardada; refresco pendiente',e);}}
  return result;
 };
 const oldF46SetExtra152=window.f46SetExtra;
 if(typeof oldF46SetExtra152==='function')window.f46SetExtra=async function(lid,on){
  const before=subSnapshot152();
  const result=await oldF46SetExtra152(lid,on);
  if(subSnapshot152()!==before){try{autoFeedToday();render();}catch(e){console.error('Control guardado; refresco pendiente',e);}}
  return result;
 };

 dashboardFeeding143=function(l){
  const d=days(l.birth),n=scheduledNext(l,d),stage=feedStage(d),sub=substitutionAt(l,Date.now()),special=(d===21||sub)&&d<45;
  const ext=after45ActiveToday(l),armed=after45Open(l);
  const hint=d>=45?`<small class="f45-dash-hint">${ext?'Extensión activa · ración del día 42':armed?'Extensión activada · empieza mañana':'Día '+d+': toca para seguir con la ración del día 42 o ajustar suministro'}</small>`:'';
  const title=stage==='inicio'?'Iniciación':'Engorde';
  return `<span class="next-feed feeding143"><span class="feeding143-grid"><span class="feeding143-left"><b>${safe(l.name)}</b><small>${title} · ${l.arrival===date()?'Desde la recepción':'Total del día'}</small><strong>${(d<=45||ext)?gramText(mealTotal(l,d)):'Registrar la ración de hoy'}</strong><small>${safe(feedName(sub&&stage==='engorde'?'inicio':stage))}${sub?' · Cubre la etapa de engorde':''}</small>${hint}</span><span class="feeding143-right"><small>${n?(n.day===date()?'Próxima hoy':'Mañana'):'No hay más raciones hoy'}</small>${n?`<b>${timeLabel(n.hour)}</b><strong>${gramText(n.grams)}</strong><small>Corral ${safe(l.corral||'—')}</small>${n.item!==(sub?'inicio':stage)?`<small>${safe(feedName(n.item))}</small>`:''}`:''}</span></span>${special?`<small class="feeding143-tomorrow">Mañana: ${feedHours(d+1).map((h,i)=>timeLabel(h)+' · '+gramText(slotGrams(l,dayAt(l,d+1),d+1,i))).join(' / ')}<br>${safe(rationProductLabel(l,dayAt(l,d+1),d+1,0))}</small>`:''}</span>`;
 };

 const style=document.createElement('style');style.id='finca-ui-152';style.textContent=`
 .f45-ext{margin:12px 0;padding:13px;border:1px solid #c8dccc;border-left:4px solid #2d6847;border-radius:12px;background:#f2f8f1;color:#24352c;min-width:0}
 .f45-ext.is-on{border-left-color:#166534;background:#e7f4ea}
 .f45-ext h4{margin:0 0 4px;color:#245c40;font-size:15px}
 .f45-lot-label{display:block;font-size:12px;color:#53665b;margin-bottom:4px}
 .f45-ext p{margin:5px 0 9px}
 .f45-status{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0;padding:8px 10px;border-radius:9px;background:#fff8e4;color:#795013}
 .f45-status.is-on{background:#e3f1e5;color:#245c40}
 .f45-status span{font-size:12px;overflow-wrap:anywhere}
 .f45-actions{margin:9px 0 3px}
 .f45-actions .btn{min-height:46px;width:100%}
 .f45-dash-hint{display:block;font-weight:650;margin-top:4px;color:#245c40;font-size:12px;line-height:1.35}
 .f45-desde{display:block;color:#53665b;font-size:12px;line-height:1.4;margin:2px 0 4px}
 @media(max-width:520px){.f45-ext{padding:11px}.f45-status{display:block}.f45-status span{display:block;margin-top:4px}}
 `;
 document.head.append(style);
 try{autoFeedToday();}catch(e){console.error('Extensión: no se pudo recalcular alimentación',e);}
 render();
})();
