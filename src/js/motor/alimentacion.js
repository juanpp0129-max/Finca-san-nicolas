function ageOn(l,day){return Math.round((Date.parse(day+'T12:00:00-05:00')-Date.parse(l.birth+'T12:00:00-05:00'))/86400000);}
function dayAt(l,age){return advanceDay(l.birth,age);}
function gramText(g){return feedWeight(g/1000);}
function dateTimeCO(t){return new Date(t).toLocaleString('es-CO',{timeZone:'America/Bogota',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});}
function existingLog(lid,day){return feedLogs(lid).find(m=>m.date===day);}
function receiptSlots(l,day,age){
 const hs=feedHours(age);if(day!==l.arrival||!l.arrivalTime)return hs.map((_,i)=>i);
 const [h,m]=l.arrivalTime.split(':').map(Number),min=h*60+m;
 let closest=0;for(let i=1;i<hs.length;i++)if(Math.abs(hs[i]*60-min)<Math.abs(hs[closest]*60-min))closest=i;
 return hs.map((_,i)=>i).filter(i=>i>=closest);
}
function pendingMeals(l,day,age){const log=existingLog(l.id,day),slots=receiptSlots(l,day,age);if(log&&!log.mealRecords)return [];return slots.flatMap(i=>{if(reconciledSlot(physicalMeal(l,day,age,i),slotAt(l,day,age,i))||log?.mealRecords&&Object.hasOwn(log.mealRecords,i))return [];const g=slotGrams(l,day,age,i);if(!g)return [];return [{id:l.id+'|'+day+'|'+i,lot:l.id,item:feedStage(age),stage:feedStage(age),slot:i,day,age,at:new Date(slotAt(l,day,age,i)).toISOString(),grams:g}];});}

function projectedMeals(){
 const active=db.lots.filter(l=>alive(l)>0&&l.arrival<=date()).flatMap(l=>{
 const start=Math.max(1,days(l.birth)),end=guideLimit(l),out=[];
 for(let d=start;d<=end;d++)out.push(...pendingMeals(l,dayAt(l,d),d).filter(m=>Date.parse(m.at)>Date.now()));return out;});
 const p=db.nextReceiptPlan;if(p&&p.arrival>=date())for(let d=p.age;d<=42;d++){
 const day=advanceDay(p.arrival,d-p.age);const slots=receiptSlots(p,day,d);feedPortions(d,p.qty).forEach((g,i)=>{if(!slots.includes(i))return;const at=new Date(slotAt(p,day,d,i)).toISOString();if(Date.parse(at)>Date.now())active.push({id:'planned-receipt|'+day+'|'+i,lot:'planned-receipt',item:feedStage(d),at,grams:g,estimated:true});});
 }active.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.lot.localeCompare(b.lot));for(const m of active){const l=lot(m.lot);if(l)m.item=physicalMeal(l,m.day,m.age,m.slot);}return active;
}
function supplyBalances(){
 const entries=db.moves.filter(m=>m.type==='compra'&&['inicio','engorde'].includes(m.item)&&m.date<=date()).map(m=>({id:m.id,lot:m.originLot||null,item:m.item,at:new Date(receiptTimestamp(m)).toISOString(),grams:Math.round(Number(m.qty)*1000)}));
 const used=new Map();for(const x of feedCostLedger())if(x.source)used.set(x.source,(used.get(x.source)||0)+x.grams);
 const result=entries.map(e=>({...e,grams:Math.max(0,e.grams-(used.get(e.id)||0))}));
 // Historical consumption without an entry must not inflate future available stock.
 for(const item of ['inicio','engorde']){const sources=result.filter(e=>e.item===item).sort((a,b)=>a.at.localeCompare(b.at));let difference=Math.max(0,sources.reduce((n,e)=>n+e.grams,0)-Math.max(0,Math.round(stock(item)*1000)));for(const e of sources){const take=Math.min(e.grams,difference);e.grams-=take;difference-=take;}}
 for(const item of ['inicio','engorde']){const missing=Math.max(0,Math.round(stock(item)*1000)-result.filter(e=>e.item===item).reduce((n,e)=>n+e.grams,0));if(missing)result.push({id:'conciliacion-saldo-'+item,lot:null,item,at:new Date(lastStockCount(item)||Date.now()).toISOString(),grams:missing});}
 return result;
}
function supplyForecast(){
 const entries=supplyBalances(),meals=projectedMeals(),f=Abastecimiento.forecast({entries,meals});
 const reserves=[];const tail=Math.max(Date.now(),...meals.map(m=>Date.parse(m.at)))+1000;
 for(const l of db.lots.filter(x=>alive(x)>0))for(const item of ['inicio','engorde']){
  const gap=historicalStageGap(l,item);
  if(gap)reserves.push({id:'reserve|'+l.id+'|'+item,lot:l.id,item,at:new Date(tail).toISOString(),grams:gap});
 }
 const budget=reserves.length?Abastecimiento.forecast({entries,meals:[...meals,...reserves]}):f;
 f.budget=budget===f?{products:f.products,lots:f.lots,allocations:f.allocations}:budget;
 f.reserves=reserves;f.stageMeals=meals;return f;
}
function stageTransition(l,f=null){
 const age=days(l.birth),day=dayAt(l,22),left=Math.max(0,21-age),active=alive(l)>0;
 if(!active)return '';
 const forecast=f||supplyForecast(),start=forecast.lots[l.id]?.inicio,finish=forecast.lots[l.id]?.engorde;
 const stage=age<=21?'Iniciación':'Engorde',future=age<22,when=slotAt(l,day,22,0),qty=slotGrams(l,day,22,0);
 const next= future?(left?`Quedan ${left} ${left===1?'día completo':'días completos'} de iniciación después de hoy.`:'Hoy termina iniciación. Mañana comienza engorde.'):(age===22?'Hoy comienza la etapa de engorde.':'Etapa de engorde iniciada.');
 const rows=[['Etapa actual',stage+' · día '+age],['Inicio de engorde (día 22)',displayDate(day)+' · '+timeLabel(6)],...(future?[['Primera ración prevista',qty?gramText(qty)+' · '+feedName(physicalMeal(l,day,22,0)):'Suspendida / sin aves previstas'],['Raciones futuras de iniciación',gramText(stageRemaining(l,'inicio',forecast))],['Raciones futuras de engorde',gramText(stageRemaining(l,'engorde',forecast))]]:[['Raciones futuras de engorde',gramText(stageRemaining(l,'engorde',forecast))]])];
 return `<div class="stage-transition"><b>Etapas de alimentación · ${safe(l.name)}</b>${rowsR2(rows)}<p>${next}</p></div>`;
}
function allStageTransitions(f){return db.lots.filter(l=>alive(l)>0).map(l=>stageTransition(l,f)).join('');}
function historicalStageGap(l,item){let total=0;const last=Math.min(typeof after45MaxAge==='function'?after45MaxAge(l):45,days(l.birth));for(let age=Math.max(1,ageOn(l,l.arrival));age<=last;age++){const day=dayAt(l,age);if(feedLogs(l.id).filter(m=>m.date===day).length>1)continue;for(const m of pendingMeals(l,day,age))if(Date.parse(m.at)<=Date.now()&&physicalMeal(l,day,age,m.slot)===item)total+=m.grams;}return total;}

function stagePendingPast(l,item){let total=0;for(let a=Math.max(1,ageOn(l,l.arrival));a<=Math.min(typeof after45MaxAge==='function'?after45MaxAge(l):45,days(l.birth));a++){if(feedStage(a)!==item)continue;for(const m of pendingMeals(l,dayAt(l,a),a))if(Date.parse(m.at)<=Date.now())total+=m.grams;}return total;}
function stageRemaining(l,item,f){return (f.stageMeals||[]).filter(m=>m.lot===l.id&&(m.stage||m.item)===item).reduce((n,m)=>n+m.grams,0);}
function stageSummary(l,item){
 const first=Math.max(1,ageOn(l,l.arrival)),last=item==='inicio'?21:42;
 let baseline=0;for(let d=Math.max(first,item==='inicio'?1:22);d<=last;d++)baseline+=receiptSlots(l,dayAt(l,d),d).reduce((sum,i)=>sum+feedPortions(d,Number(l.initial))[i],0);
 const logged=feedLogs(l.id).filter(m=>stageOf(m)===item&&m.date>=l.arrival&&m.date<=date()).reduce((n,m)=>n+Math.round(Number(m.qty)*1000),0);
 return {baseline,logged};
}
function unresolvedStage(l,item){
 const today=date(),first=Math.max(1,ageOn(l,l.arrival),item==='inicio'?1:22),end=Math.min(item==='inicio'?21:45,days(l.birth));
 for(let d=first;d<=end;d++){const day=dayAt(l,d),log=existingLog(l.id,day);if(day<today&&(!log||log.automatic))return true;if(day===today&&log?.automatic)return true;}
 return false;
}
function lotLabelR4(lid){return lid==='planned-receipt'?'Próximo lote (previsto)':safe(lot(lid)?.name||lid);}
function redQty(g){return '<span class="'+(g>0?'shortage':'')+'">'+gramText(g)+'</span>';}
function supplyStatus(p,now=Date.now()){
 const shortage=p?.firstShortage?Date.parse(p.firstShortage.at):NaN;
 if(!Number.isFinite(shortage))return {kind:'ok',label:p?.need?'Abastecimiento cubierto':'Sin demanda prevista'};
 const hours=(shortage-now)/3600000,limit=Date.parse(p.limit),untilBuy=(limit-now)/3600000;
 if(hours<=0)return {kind:'late',label:'Faltante de alimento'};
 if(hours<=24||untilBuy<=0)return {kind:'late',label:'Compra urgente'};
 if(untilBuy<=48||hours<=48)return {kind:'soon',label:'Preparar compra preventiva'};
 return {kind:'soon',label:'Compra proyectada'};
}
function supplyDeadlineRows(p){const st=supplyStatus(p);return p?.limit?[
 ['Estado de compra',`<span class="supply-status ${st.kind}">${safe(st.label)}</span>`],
 [Date.parse(p.limit)<Date.now()?'Plazo vencido · Revisar hoy':'Comprar antes de',`<span class="supply-status ${st.kind}">${safe(dateTimeCO(p.limit))}</span>`],
 ['Primera ración futura sin cubrir',safe(dateTimeCO(p.firstShortage.at))],
 ['Compra mínima para las primeras 24 h de faltante',gramText(p.firstDayDeficit||0)],
 ['Compra posterior proyectada',gramText(Math.max(0,p.deficit-(p.firstDayDeficit||0)))]]:p?.need>0?[['Abastecimiento','<span class="supply-status ok">Cubierto</span>']]:[];}
function supplyAlertDetail(p,b){const st=supplyStatus(p);const row=(label,value)=>`<span class="alert-detail-row"><span>${label}</span><strong>${value}</strong></span>`;return `<span class="supply-status ${st.kind}">${safe(st.label)}</span><span class="alert-detail">${row('Disponible',gramText(p.stock))}${row('Faltante total proyectado',gramText(b.deficit))}${p.limit?row(Date.parse(p.limit)<Date.now()?'Plazo vencido · Revisar hoy':'Comprar antes de',dateTimeCO(p.limit))+row('Primera ración futura sin cubrir',dateTimeCO(p.firstShortage.at))+row('Compra mínima · 24 h',gramText(p.firstDayDeficit||0))+row('Compra posterior prevista',gramText(Math.max(0,p.deficit-(p.firstDayDeficit||0)))):''}${b.need>p.need?'<span class="alert-note">Incluye reserva histórica provisional</span>':''}</span>`;}
function lotEditValue(l,field,value,pending=false){return `<button type="button" class="lot-field-edit${pending?' pending':''}" data-kind="lot" data-key="${safe(l.id)}" data-focus="${safe(field)}" onclick="openEdit(this)" aria-label="Editar ${safe(({arrival:'fecha de llegada',supplier:'proveedor',arrivalAge:'edad de llegada',initial:'aves recibidas',target:'meta de beneficio',corral:'corral'})[field]||field)}">${safe(value)} <span aria-hidden="true">✎</span></button>`;}
function dateR4(p){return p?.firstShortage?dateTimeCO(p.firstShortage.at):'Cubierto';}
function stageCardR4(l,item,f){
 const remaining=stageRemaining(l,item,f)+stagePendingPast(l,item),active=alive(l)>0,reserve=f.reserves.some(x=>x.lot===l.id&&x.item===item);
 return '<div class="stage-block"><h3>'+stageTitle145(item,l)+'</h3>'+stageDetails145(l,item,f)+(active&&remaining?'<p class="minor">Reajuste del producto: '+safe(feedName(item))+'</p>'+stockCountPanel(item):'')+(reserve?'<button class="btn secondary" onclick="goTab(\'consumos\',\'registro\')">Revisar consumos pendientes</button>':'')+'</div>';
}
function viewFeedNeeds(){const f=supplyForecast();return '<div class="card section"><h2>Planificación de abastecimiento</h2>'+['inicio','engorde'].map(item=>{const p=f.products[item];return '<h3>'+feedName(item)+'</h3>'+table(['Indicador','Cantidad / fecha'],[['Existencias',gramText(p.stock)],['Pendiente de suministro',gramText(p.need)],['Necesidad de abastecimiento',gramText(p.deficit)],['Excedente proyectado',gramText(p.excess)],...supplyDeadlineRows(p)]);}).join('')+loanPanel()+''+forecastWarnings()+'</div>';}
function viewAllocations(){const f=supplyForecast();const rows=[];for(const lid of Object.keys(f.budget.lots).filter(id=>!f50Selected()||id===f50Selected()))for(const item of ['inicio','engorde']){const p=f.budget.lots[lid]?.[item],actual=f.lots[lid]?.[item];if(!p?.need)continue;const foreign=f.allocations.filter(a=>a.lot===lid&&a.item===item&&a.sourceLot&&a.sourceLot!==lid);rows.push([lotLabelR4(lid),feedName(item),gramText(p.covered),redQty(p.deficit),dateR4(actual),actual?.limit?dateTimeCO(actual.limit):'—']);for(const src of [...new Set(foreign.map(a=>a.sourceLot))])rows.push([lotLabelR4(src)+' → '+lotLabelR4(lid),feedName(item),gramText(foreign.filter(a=>a.sourceLot===src).reduce((n,a)=>n+a.grams,0)),'Asignación prevista','—','—']);}return '<div class="card section"><h2>Cobertura por lote</h2>'+table(['Lote','Alimento','Asignado','Por abastecer','Primer faltante','Abastecer antes de'],rows)+'</div>';}
function forecastWarnings(){const outside=db.lots.filter(l=>alive(l)>0&&days(l.birth)>45);const unvalued=feedCostLedger().some(x=>['inicio','engorde'].includes(x.item)&&x.cents===null);return (db.nextReceiptPlan?.arrival<date()?'<p class="status-warn">Pedido vencido: la previsión no incluye una nueva fecha hasta reprogramar los pollitos.</p>':'')+(unvalued?'<p class="hint">Hay consumos sin origen valorado; conciliar inventario histórico.</p>':'')+(outside.length?'<p class="note">'+outside.map(l=>safe(l.name)).join(', ')+' · Edad superior al alcance de la tabla vigente. La proyección es incompleta; registrar suministro real y revisar dosificación.</p>':'')+'';}
function viewForecastCompact(){const f=supplyForecast();return '<section class="dash-panel"><div class="dash-panel-title"><h2>Abastecimiento</h2><button class="tiny-link" onclick="go(\'inventario\')">Ver inventario ›</button></div>'+['inicio','engorde'].map(item=>{const p=f.products[item];return '<p><b>'+feedName(item)+'</b><br>Por abastecer: '+gramText(p.deficit)+(p.limit?'<br><span class="supply-status '+supplyStatus(p).kind+'">'+supplyStatus(p).label+' · '+dateTimeCO(p.limit)+'</span>':'')+'</p>';}).join('')+forecastWarnings()+'</section>';}
function crossLotBalances(data=db){
 const rows=feedCostLedger().filter(x=>x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&x.cents!==null&&['inicio','engorde'].includes(x.item));
 const pairs=new Map();for(const x of rows){const [a,b]=[x.sourceLot,x.lot].sort();const k=JSON.stringify([a,b]);const p=pairs.get(k)||{a,b,net:0};p.net+=x.sourceLot===a?x.cents:-x.cents;pairs.set(k,p);}
 for(const x of data.internalSettlements||[]){const [a,b]=[x.creditor,x.debtor].sort();const k=JSON.stringify([a,b]);const p=pairs.get(k)||{a,b,net:0};p.net-=x.creditor===a?x.cents:-x.cents;pairs.set(k,p);}
 return [...pairs.values()].filter(p=>p.net!==0).map(p=>({creditor:p.net>0?p.a:p.b,debtor:p.net>0?p.b:p.a,cents:Math.abs(p.net)}));
}
function viewCrossLotCosts(){
 const rows=feedCostLedger().filter(x=>x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&['inicio','engorde'].includes(x.item));const balances=crossLotBalances();
 return '<div class="card section"><h2>Compensaciones entre lotes</h2>'+f51Scope('global','Saldos internos de la finca')+''+(f50Selected()?f50LotSupply(lot(f50Selected()),supplyForecast()):'')+table(['Lote acreedor','Lote deudor','Saldo interno'],balances.map(x=>[safe(lot(x.creditor)?.name||x.creditor),safe(lot(x.debtor)?.name||x.debtor),money(x.cents/100)]))+
 '<details><summary>Origen de los costos</summary>'+table(['Origen','Consumidor','Producto físico','Cantidad','Costo'],rows.map(x=>[safe(lot(x.sourceLot)?.name||x.sourceLot),safe(lot(x.lot)?.name||x.lot),safe(feedName(x.item)),gramText(x.grams),x.cents===null?'Sin valorar':money(x.cents/100)]))+'</details>'+
 (balances.length?form('Registrar compensación interna',choose('pair','Saldo pendiente',balances.map(x=>[JSON.stringify([x.creditor,x.debtor]),(lot(x.debtor)?.name||x.debtor)+' → '+(lot(x.creditor)?.name||x.creditor)+' · '+money(x.cents/100)]))+field('amount','Valor compensado (COP)','number','min="0.01" step="0.01"')+field('note','Referencia de la liquidación'),'internal-settlement'):'')+
 '<details><summary>Historial de compensaciones</summary>'+table(['Fecha','Deudor','Acreedor','Valor','Referencia',''],(db.internalSettlements||[]).map(x=>[x.date,safe(lot(x.debtor)?.name||x.debtor),safe(lot(x.creditor)?.name||x.creditor),money(x.cents/100),safe(x.note),editBtn('settlement',x.id)]))+'</details></div>';
}
function viewConsumos(){const f=supplyForecast();return db.lots.map(l=>'<div class="card section"><h2>'+safe(l.name)+'</h2>'+['inicio','engorde'].map(item=>{const s=stageSummary(l,item),p=f.lots[l.id]?.[item];return '<h3>'+feedName(item)+'</h3>'+table(['Indicador','Cantidad'],[['Meta original de la etapa',gramText(s.baseline)],['Consumo registrado',gramText(s.logged)],['Pendiente proyectado',gramText(p?.need||0)],['Consumo de la etapa',gramText(s.logged+(p?.need||0))]]);}).join('')+'</div>').join('')+(db.moves.some(m=>m.automatic)?'<div class="card note">Los registros automáticos de versiones anteriores requieren conciliación con el suministro real. No se han modificado.</div>':'')+viewFeedGaps()+viewFeedLedger();}
function viewAmbiente(){return weatherPanel()+f50Lots().filter(l=>alive(l)>0).map(l=>'<section class="card section f49-environment-lot"><h2 class="f49-section-heading">'+safe(l.name)+'</h2>'+envPanel(l)+envCalendar(l)+'</section>').join('')+(db.lots.some(l=>alive(l)>0)?'':'<p class="hint f49-empty">Sin lotes activos.</p>')+'<details class="card f49-settings-panel"><summary>Ubicación y termómetro</summary>'+locationPanel()+optionalSensor()+'</details>';}
function mealConfirmPanel(l,d){const log=feedToday(l.id);if(log&&!log.mealRecords)return '<p class="hint">Total diario ajustado: '+feedWeight(log.qty)+'. No se descuenta otra vez.</p><button class="btn secondary" onclick="go(\'consumos\')">Ajustar total</button>';const paused=pausedAt(l,Date.now()),first=receiptSlots(l,date(),d)[0],firstForm=l.arrival===date()&&first!==undefined&&!log?.mealRecords?.[first]&&!paused?form('Primera comida',field('lot','Lote','hidden','value="'+safe(l.id)+'"')+field('slot','Horario','hidden','value="'+first+'"')+field('firstNow','Primera comida','hidden','value="1"')+field('grams','Cantidad (g)','number','min="0" step="1" value="'+slotGrams(l,date(),d,first)+'"'),'confirm-meal'):'';return firstForm+'<button class="btn secondary" type="button" onclick="setFeedingPause('+JSON.stringify(l.id).replace(/"/g,'&quot;')+','+(!paused)+')">'+(paused?'Reanudar alimentación':'Suspender hasta reanudar')+'</button>'+(!paused?'<button class="btn secondary" type="button" onclick="setFeedingPause('+JSON.stringify(l.id).replace(/"/g,'&quot;')+',true,true)">Suspender lo que queda de hoy</button>':'')+'<details><summary>Ajustar o suspender una ración (opcional)</summary>'+receiptSlots(l,date(),d).map(i=>{const old=log?.mealRecords?.[i];return form('Ajustar · '+timeLabel(feedHours(d)[i]),field('lot','Lote','hidden','value="'+safe(l.id)+'"')+field('slot','Horario','hidden','value="'+i+'"')+field('grams','Cantidad suministrada (g)','number','min="0" step="1" value="'+(old?.grams??slotGrams(l,date(),d,i))+'"'),'confirm-meal');}).join('')+'</details>';}

async function registerMealFromLedger136(v){const l=lot(v.lot),day=v.day,d=l?ageOn(l,day):0;if(!l||!txDay136(day)||day>date()||day<l.arrival)return false;if(d<1||(d>45&&!(v.slotHour&&typeof after45ValidSlot==='function'&&after45ValidSlot(l,day,d,v.slotHour)))){if(v.slotHour)throw Error('Fuera de la tabla: registra el suministro excepcional del día');return false;}if(!v.slotHour){if(day===date()&&receiptSlots(l,day,d).some(i=>slotAt(l,day,d,i)>Date.now()))throw Error('El día no ha terminado. Selecciona el horario real para no cancelar las raciones pendientes.');return false;}const i=feedHours(d).indexOf(Number(v.slotHour)),g=Number(v.qty)*1000;if(i<0||!receiptSlots(l,day,d).includes(i)||slotAt(l,day,d,i)>Date.now()||!Number.isSafeInteger(Math.round(g))||Math.abs(g-Math.round(g))>1e-6||g<0)throw Error('Revisa el horario cumplido y los gramos');const log=existingLog(l.id,day);if(log&&!log.mealRecords)throw Error('El total diario existente debe conciliarse por horario antes de corregirlo');const item=log?.mealRecords?.[i]?.item||physicalMeal(l,day,d,i);const substitute=v.item==='inicio'&&item==='engorde'&&feedStage(d)==='engorde'&&!log?.mealRecords?.[i];
if(v.item!==item&&!substitute)throw Error('El producto no coincide con la ración prevista o registrada. Revisa la sustitución del alimento.');
if(substitute){
 if(reconciledSlot('inicio',slotAt(l,day,d,i))||reconciledSlot('engorde',slotAt(l,day,d,i)))throw Error('Revisa el pesaje posterior antes de corregir.');
 if(!(await p2Confirmar154('¿Suministraste iniciación en esta ración de engorde? Se descontará solo iniciación y se acreditará a engorde.')))throw Error('Registro cancelado.');
}if(!log?.mealRecords?.[i]&&reconciledSlot(item,slotAt(l,day,d,i)))throw Error('Hay un pesaje posterior. No se puede descontar dos veces esta ración.');await confirmMeal({...v,day,slot:i,grams:Math.round(g)},substitute);return true;}
async function confirmMeal(v,substitute=false){const day=v.day||date(),l=lot(v.lot),i=Number(v.slot),g=Number(v.grams),d=l?ageOn(l,day):0;if(!l||!txDay136(day)||day>date()||day<l.arrival||!Number.isSafeInteger(i)||!receiptSlots(l,day,d).includes(i)||!Number.isSafeInteger(g)||g<0||d<1||(d>45&&!(typeof after45CoversSlot==='function'&&after45CoversSlot(l,slotAt(l,day,d,i)))))throw Error('Revisa cantidad y horario');const early=v.firstNow==='1';if(early&&(day!==date()||l.arrival!==date()||i!==receiptSlots(l,day,d)[0]||!l.arrivalTime||Date.parse(l.arrival+'T'+l.arrivalTime+':00-05:00')>Date.now()||existingLog(l.id,day)?.mealRecords?.[i]))throw Error('La primera comida ya está registrada o la recepción no está confirmada');if(!early&&slotAt(l,day,d,i)>Date.now()){((l.feedOverrides??={})[day]??={})[i]=g;return;}let log=existingLog(l.id,day);if(log&&!log.mealRecords)throw Error('Ya existe un registro diario; corrígelo en Consumos');const scheduled=slotAt(l,day,d,i),existing=log?.mealRecords?.[i],item=existing?(existing.item||log.item):substitute?'inicio':physicalMeal(l,day,d,i),prior=stockForAuto(item,early?Date.now():scheduled);let suppliedAt=early?new Date().toISOString():existing?.suppliedAt||null;if(early&&g>prior)throw Error('Existencias en uso insuficientes');if(!existing&&g>prior){if(day!==date())throw Error('No había existencias a esa hora. Requiere conciliación histórica.');if(stockForAuto(item,Date.now())<g||!(await p2Confirmar154('No había saldo suficiente a ese horario. ¿Confirmas que suministraste esta ración AHORA con alimento disponible? Si fue suministrada antes con el alimento anterior, usa el reajuste histórico.')))throw Error('La ración anterior requiere conciliación de existencias.');suppliedAt=new Date().toISOString();}if(existing&&g>(existing.grams||0)&&stockForAuto(item,Date.now())<g-existing.grams)throw Error('Existencias en uso insuficientes');const records={...log?.mealRecords,[i]:{item,hour:feedHours(d)[i],grams:g,scheduledAt:new Date(scheduled).toISOString(),...(suppliedAt?{suppliedAt}:{}),recordedAt:new Date().toISOString(),correctedAt:new Date().toISOString(),estimated:false,automatic:false,source:'ajuste-operador'}};const qty=Object.values(records).reduce((n,x)=>n+x.grams,0)/1000;if(g>(existing?.grams||0)+stock(item)*1000+1e-8)throw Error('Existencias insuficientes');if(log){log.revisions=[...(log.revisions||[]),{at:new Date().toISOString(),qty:log.qty,mealRecords:structuredClone(log.mealRecords)}];Object.assign(log,{qty,mealRecords:records,automatic:Object.values(records).every(r=>r.automatic),estimated:Object.values(records).some(r=>r.estimated)});}else db.moves.push({id:id(),type:'alimentacion',lot:l.id,item:feedStage(d),qty,date:day,mealRecords:records,automatic:false});}
