/* Finca San Nicolás 1.53 · cambios P1 de la auditoría (28 dic 2026).
   Capa aditiva sobre 1.52.0 (1.51.0 + extensión del día 45): no cambia el motor de datos,
   no toca ROSS_MIXTA_2022 ni los horarios, no reescribe historia.
   Incluye: P1-2 (una sola barra por módulo), P1-3 (tarjeta Alimento para X días),
   P1-4 (barras de consumo vs tabla y costo por libra vs precio de venta) y
   P1-5 (diagnóstico local con Copiar diagnóstico y salida en la copia JSON). */
(()=>{
 'use strict';

 const DIAG_KEY='avicola_san_nicolas_diagnostico_v1';
 window.P1_VERSION153='1.53.0';

 /* ---------------- P1-5 · diagnóstico local ---------------- */
 function p1DiagList153(){
  try{
   const raw=localStorage.getItem(DIAG_KEY);
   const rows=raw?JSON.parse(raw):[];
   return Array.isArray(rows)?rows.filter(r=>r&&typeof r==='object'):[];
  }catch(e){return [];}
 }
 function p1Save153(tipo,mensaje,extra){
  try{
   const rows=p1DiagList153();
   const e=Object.assign({at:new Date().toISOString(),tipo:tipo||'error',mensaje:String(mensaje||'').slice(0,400)},extra||{});
   rows.push(e);
   while(rows.length>20)rows.shift();
   localStorage.setItem(DIAG_KEY,JSON.stringify(rows));
  }catch(err){}
 }
 window.p1ErrorAyuda153=p1Save153;
 window.p1DiagList153=p1DiagList153;

 function p1DiagVersion153(){
  const el=document.querySelector('.f49-version-card .f49-section-heading');
  return el&&el.textContent.trim()?el.textContent.trim():'Android '+window.P1_VERSION153;
 }
 function p1DiagTexto153(){
  const rows=p1DiagList153();
  const lines=['Diagnóstico · Finca San Nicolás','App: '+p1DiagVersion153(),'Momento: '+dateTimeCO(Date.now())+' (Colombia)','Pantalla: '+(document.body.dataset.page||(typeof page!=='undefined'?page:'—')),'Registros: '+db.lots.length+' lotes · '+db.moves.length+' movimientos · '+db.sales.length+' ventas','Navegador: '+(navigator.userAgent||'—'),'Errores guardados: '+rows.length];
  rows.slice(-10).forEach(r=>lines.push('- '+safe(r.at||'')+' ['+(r.tipo||'error')+'] '+(r.mensaje||'')+(r.pagina?' · pantalla '+r.pagina:'')+(r.archivo?' · '+r.archivo+(r.linea?':'+r.linea:''):'')));
  if(!rows.length)lines.push('- Sin errores registrados.');
  return lines.join('\n');
 }
 window.p1DiagnosticoTexto153=p1DiagTexto153;
 function p1CopiarTexto153(text){
  if(navigator.clipboard&&navigator.clipboard.writeText){
   return navigator.clipboard.writeText(text).then(()=>true,()=>p1CopiarManual153(text));
  }
  return Promise.resolve(p1CopiarManual153(text));
 }
 function p1CopiarManual153(text){
  try{
   const ta=document.createElement('textarea');
   ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.top='-2000px';ta.style.opacity='0';
   document.body.appendChild(ta);ta.focus();ta.select();
   const ok=document.execCommand('copy');ta.remove();
   if(ok)return true;
  }catch(e){}
  alert('No se pudo copiar solo. Texto del diagnóstico:\n\n'+text);
  return false;
 }
 window.p1CopiarDiagnostico153=function(){
  const text=p1DiagTexto153();
  p1CopiarTexto153(text).then(ok=>{try{toast141(ok?'Diagnóstico copiado':'Diagnóstico mostrado para copiar manualmente')}catch(e){}});
 };
 window.p1BorrarDiagnostico153=function(){
  try{localStorage.removeItem(DIAG_KEY);toast141('Errores guardados borrados');render();}catch(e){}
 };
 function p1DiagCard153(){
  const rows=p1DiagList153(),last=rows.slice(-3).reverse();
  const list=rows.length
   ?`<p><b>${rows.length} ${rows.length===1?'error guardado':'errores guardados'}</b></p><ol class="p1-diag-list">${last.map(r=>`<li><small>${safe(dateTimeCO(Date.parse(r.at)||Date.now()))} · ${safe(r.tipo||'error')}${r.pagina?' · '+safe(r.pagina):''}</small><br>${safe(String(r.mensaje||'').slice(0,220))}</li>`).join('')}</ol>`
   :'<p class="hint">Sin errores registrados en este teléfono.</p>';
  return `<section class="card section p1-diag"><h2 class="f49-section-heading">Diagnóstico</h2><p class="hint">Aquí se guardan los últimos errores de la app (máximo 20). También salen en la copia JSON.</p>${list}<div class="actions"><button type="button" class="btn secondary" onclick="p1CopiarDiagnostico153()">Copiar diagnóstico</button>${rows.length?'<button type="button" class="btn secondary" onclick="p1BorrarDiagnostico153()">Borrar registro</button>':''}</div></section>`;
 }

 /* ---------------- P1-3 · Alimento para X días (Inicio) ---------------- */
 function p1Kg153(g){
  if(!Number.isFinite(g))return '—';
  return (Math.round(Math.abs(g)/100)/10).toLocaleString('es-CO',{maximumFractionDigits:1})+(g<0?' ':' ')+'kg';
 }
 function p1FoodDays153(){
  try{
   const f=supplyForecast(),today=date(),out={};
   for(const item of ['inicio','engorde']){
    const stockG=Math.max(0,Math.round(f.products[item]?.stock||0));
    const meals=(f.stageMeals||[]).filter(m=>m.item===item);
    const byDay=new Map();
    for(const m of meals){
     const t=Date.parse(m.at);if(!Number.isFinite(t))continue;
     const d=bogotaClock(new Date(t)).day;
     byDay.set(d,(byDay.get(d)||0)+m.grams);
    }
    const future=[...byDay.entries()].filter(([d])=>d>today).sort((a,b)=>a[0].localeCompare(b[0])).slice(0,7);
    let daily=0;
    if(future.length)daily=future[0][1];
    else if(byDay.get(today))daily=byDay.get(today);
    out[item]={stock:stockG,daily,days:daily>0?stockG/daily:null};
   }
   return out;
  }catch(e){console.error('Alimento para días',e);return null;}
 }
 function p1FoodDaysTxt153(days){
  if(days===null||!Number.isFinite(days))return 'sin consumo previsto';
  if(days<1)return 'menos de 1 día';
  const n=Math.floor(days);
  return n+(n===1?' día':' días');
 }
 function p1FoodDaysCard153(){
  if(!db.lots.some(l=>alive(l)>0))return '';
  const data=p1FoodDays153();if(!data)return '';
  const limits=['inicio','engorde'].map(k=>data[k].days).filter(d=>d!==null&&Number.isFinite(d));
  const minDays=limits.length?Math.min(...limits):null;
  const title=minDays===null?'Alimento disponible':'Alimento para '+p1FoodDaysTxt153(minDays);
  const rows=['engorde','inicio'].map(item=>{
   const r=data[item],days=r.days;
   const kind=days===null?'':(days<2?' is-danger':days<5?' is-warn':'');
   const pct=days===null?0:Math.max(0,Math.min(100,days/14*100));
   const detail=days===null
    ?`${p1Kg153(r.stock)} disponibles · sin consumo previsto con los lotes actuales`
    :`${p1Kg153(r.stock)} disponibles · se consumen ~${p1Kg153(r.daily)} al día`;
   return `<div class="p1-fd-row${kind}" data-food-product="${item}"><div class="p1-fd-head"><strong>${item==='inicio'?'Iniciación':'Engorde'}</strong><span class="p1-fd-days">${p1FoodDaysTxt153(days)}</span></div><div class="p1-fd-bar" role="progressbar" aria-label="Alimento de ${item==='inicio'?'iniciación':'engorde'}: ${p1FoodDaysTxt153(days)}" aria-valuemin="0" aria-valuemax="14" aria-valuenow="${days===null?0:Math.round(days)}"><span style="width:${pct}%"></span></div><small>${detail}</small></div>`;
  }).join('');
  return `<section class="dash-panel p1-food-days" aria-label="Alimento disponible para cuántos días"><div class="dash-panel-title"><h2>${title}</h2><button class="tiny-link" onclick="goTab('inventario','plan')">Ver abastecimiento ›</button></div>${rows}</section>`;
 }

 /* ---------------- P1-4a · Alimentación: consumo real contra la tabla ---------------- */
 function p1FeedChart153(l){
  if(!l||alive(l)<=0)return '';
  const age=days(l.birth);if(age<1)return '';
  const ext=(typeof after45ActiveToday==='function'&&after45ActiveToday(l))||(typeof after45Open==='function'&&after45Open(l));
  const endAge=Math.max(1,ext?age:Math.min(age,45));
  const startAge=Math.max(1,endAge-6);
  const rows=[];
  for(let a=startAge;a<=endAge;a++){
   const day=dayAt(l,a);
   if(day>date())continue;
   const logs=db.moves.filter(m=>m.type==='alimentacion'&&m.lot===l.id&&m.date===day);
   const totalG=logs.reduce((n,m)=>n+Math.round(Number(m.qty||0)*1000),0);
   const birds=countAt(l,Date.parse(day+'T23:59:59-05:00'))||0;
   const target=feed(a);
   const real=totalG>0&&birds>0?Math.round(totalG/birds):null;
   rows.push({a,day,totalG,birds,target,real});
  }
  if(!rows.length)return '';
  const body=rows.map(r=>{
   const scale=Math.max(r.target||0,r.real||0);
   const fill=scale>0?Math.max(0,Math.min(100,(r.real||0)/scale*100)):0;
   const mark=scale>0?Math.max(0,Math.min(100,(r.target||0)/scale*100)):0;
   const val=r.real===null?'sin registro':r.real+' g';
   return `<div class="p1-fc-row${r.real===null?' is-empty':''}" data-day="${r.day}"><span class="p1-fc-day">Día ${r.a}</span><span class="p1-cmp" role="img" aria-label="Día ${r.a}: ${r.real===null?'sin registro':r.real+' gramos por ave'}; tabla ${r.target} gramos"><i style="width:${fill}%"></i><em style="left:${mark}%"></em></span><span class="p1-fc-val">${val} <small>/ ${r.target} g</small></span></div>`;
  }).join('');
  return `<div class="p1-feed-chart" data-p1-feed-chart="${safe(l.id)}"><b class="p1-chart-title">Consumo diario por ave contra la tabla</b><small class="p1-chart-sub">Barra: consumo registrado · línea: tabla · últimos ${rows.length} días</small>${body}</div>`;
 }
 function p1GuideR2153(){
  return f50Lots().filter(l=>alive(l)>0).map(l=>{
   const d=days(l.birth),log=feedToday(l.id),now=bogotaClock();
   if(d>45&&!(typeof after45ActiveToday==='function'&&after45ActiveToday(l)))return after45GuideCard(l);
   const grams=plannedMeals(l,d),n=scheduledNext(l,d);
   return sectionR2(`<span class="f49-guide-heading"><span>${safe(l.name)}</span><small>Día ${d} · ${alive(l)} aves</small></span>`,`${after45Panel(l)}${nextFeed132(l,n)}${f51Task([f50Link(l.id,'consumos','registro','Registrar o corregir suministro')])}${pending137(l)}${p1FeedChart153(l)}<div class="stage-transition"><b>Hoy · ${displayDate(date())} · Día ${d}</b><p>${feedStage(d)==='engorde'?'Etapa de engorde':'Etapa de iniciación'}</p></div><small>Según la tabla (día ${d}): ${feedName(feedStage(d))}.</small><div class="summary-metrics"><div><small>Por ave / día</small><b>${feed(d)} g</b></div><div><small>${l.arrival===date()?'Desde la recepción':'Total del día'}</small><b>${gramText(mealTotal(l,d))}</b></div></div>${l.arrival===date()?`<p class="note137">Recepción ${safe(l.arrivalTime||'sin hora')} · ${receiptSlots(l,date(),d).length} de ${feedHours(d).length} turnos. Referencia de día completo para ${alive(l)} aves · ${gramText(feed(d)*alive(l))}</p>`:''}${feedHours(d).map((h,i)=>{const r=log?.mealRecords?.[i],slot=receiptSlots(l,date(),d).includes(i),future=slotAt(l,date(),d,i)>Date.now();return `<div class="meal-row${n?.slot===i?' is-next':''}"><span>${timeLabel(h)}${slot&&l.arrival===date()&&l.arrivalTime&&l.arrivalTime>String(h).padStart(2,'0')+':00'?' · desde '+safe(l.arrivalTime):''}</span><strong>${slot?gramText(grams[i]):'—'}</strong><span class="meal-status">${!slot?'Anterior a recepción':r?(r.grams===0?'Suspendido':r.correctedAt||r.source==='ajuste-programado'?'Ajustado':'Descontado'):(log&&!log.mealRecords?'Total diario ajustado':future?(n?.slot===i?'Próxima':'Programado'):reconciledSlot(physicalMeal(l,date(),d,i),slotAt(l,date(),d,i))?'Saldo conciliado · suministro no verificado':stockForAuto(physicalMeal(l,date(),d,i),slotAt(l,date(),d,i))<grams[i]?'Sin registro · revisar existencias':'Pendiente de revisión')}</span><small>${r?(r.correctedAt?'Ajuste: ':r.estimated?'Estimado: ':'Según horario: ')+gramText(r.grams):''}</small>${slot?`<span class="meal-product">${rationProductLabel(l,date(),d,i,r,log)}</span>`:''}</div>`}).join('')}${mealConfirmPanel(l,d)}<details class="operacion-detail"><summary>Programación de mañana</summary>${nextDayRations(l)}</details><details class="operacion-detail"><summary>Etapas y sustitución de alimento</summary>${substitutionPanel(l)}${stageTransition(l)}</details>`,'f48-guide-lot');
  }).join('')||sectionR2('Alimentación','Sin lotes activos');
 }

 /* ---------------- P1-4b · Finanzas: costo por libra contra precio de venta ---------------- */
 function p1SalePricePerLb153(lid){
  let g=0,w=0;
  for(const s of db.sales){
   if(!Number.isFinite(Number(s.price))||Number(s.price)<=0)continue;
   const birds=(s.birds||[]).map(id=>db.birds.find(b=>b.id===id)).filter(b=>b&&b.lot===lid);
   const gs=birds.reduce((n,b)=>n+grams(b),0);
   if(!gs)continue;
   const perLb=s.unit==='kg'?Number(s.price)/2:Number(s.price);
   g+=gs;w+=gs*perLb;
  }
  return g>0?w/g:null;
 }
 function p1CostBars153(){
  const lots=f50Lots();
  if(!lots.length)return '';
  const rows=lots.map(l=>{
   const prod=lotProduction(l.id),cost=prod.perLb,price=p1SalePricePerLb153(l.id);
   const max=Math.max(cost||0,price||0,1);
   const line=(label,value,cls)=>Number.isFinite(value)&&value>0?`<div class="p1-cb-line"><span>${label}</span><span class="p1-cmp" role="img" aria-label="${label} por libra: ${money(value)}"><i class="${cls}" style="width:${Math.max(2,Math.round(value/max*100))}%"></i></span><strong>${money(value)}</strong></div>`:'';
   let note='';
   if(!Number.isFinite(cost)&&price===null)note='<small>Todavía no hay aves beneficiadas ni ventas registradas para comparar.</small>';
   else if(!Number.isFinite(cost))note='<small>Falta beneficiar aves para calcular el costo por libra.</small>';
   else if(price===null)note='<small>Sin ventas registradas todavía para comparar.</small>';
   else if(price>=cost)note=`<small>Ganancia por libra: <b>${money(price-cost)}</b></small>`;
   else note=`<small>Pérdida por libra: <b>${money(cost-price)}</b></small>`;
   return `<div class="p1-cost-row" data-lot="${safe(l.id)}"><b>${safe(l.name)}</b>${line('Costo',cost,'p1-cost')}${line('Venta',price,'p1-price')}${note}</div>`;
  }).join('');
  return `<div class="p1-costbars"><h3>Costo por libra contra precio de venta</h3>${rows}</div>`;
 }

 /* ---------------- P1-2 · una sola barra por módulo ---------------- */
 function p1Norm153(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();}
 function p1Enhance153(){
  const head=document.querySelector('.app-topbar'),view=document.getElementById('view');
  if(!head||!view||loadError136)return;
  const back=document.getElementById('nav-back');
  if(back){back.hidden=true;back.setAttribute('aria-hidden','true');}
  const oldBar=head.querySelector(':scope > .p1-bar');
  if(oldBar)oldBar.remove();
  const ctx=view.querySelector(':scope > .f50-context');
  const sec=view.querySelector(':scope > .f51-section-selector');
  const tabs=view.querySelector(':scope > .module-tabs');
  let tabLabel='';
  if(sec){const sel=sec.querySelector('select');tabLabel=sel&&sel.selectedOptions&&sel.selectedOptions[0]?sel.selectedOptions[0].textContent:'';}
  if(tabs){const t=tabs.querySelector('button.selected');tabLabel=t?t.textContent:'';}
  const lotScopedPages=['lotes','guia','ambiente','consumos','beneficio','tratamientos'];
  const hideCtx=!!ctx&&!lotScopedPages.includes(page)&&!(typeof f50ContextLot==='string'&&f50ContextLot);
  if(ctx&&hideCtx)ctx.remove();
  const useCtx=ctx&&!hideCtx;
  if(useCtx||sec||tabs){
   const bar=document.createElement('div');bar.className='p1-bar';
   if(useCtx){
    const sel=ctx.querySelector('select');
    if(sel&&!sel.getAttribute('aria-label'))sel.setAttribute('aria-label','Lote de consulta');
    bar.appendChild(ctx);
   }
   if(sec)bar.appendChild(sec);
   if(tabs)bar.appendChild(tabs);
   head.appendChild(bar);
  }
  const pageTitle=(document.getElementById('title')?.textContent||'').trim();
  const dups=new Set([p1Norm153(pageTitle),p1Norm153(tabLabel)].filter(Boolean));
  view.querySelectorAll('.f49-section-heading, .card.section > h2, section.section-card > h2').forEach(h=>{
   if(h.closest('.f49-module-directory'))return;
   if(dups.has(p1Norm153(h.textContent))&&!h.closest('.p1-keep-heading')){
    h.classList.add('p1-dup-heading');h.setAttribute('aria-hidden','true');
   }
  });
 }

 /* ---------------- estilos ---------------- */
 const style=document.createElement('style');style.id='finca-ui-153';style.textContent=`
 /* P1-2: una sola barra compacta por módulo, sin flecha en raíz y sin título repetido */
 main .app-topbar #nav-back{display:none!important}
 body.f49 main .app-topbar{padding:6px 10px!important;margin:0 0 8px!important;gap:3px 7px!important;border-radius:14px!important;position:relative!important}
 body.f49[data-page] main .app-topbar .app-greeting{min-height:0!important;padding:0!important;gap:6px!important;flex:1 1 auto!important}
 body.f49[data-page] main .app-topbar h1{font-size:19px!important;line-height:1.15!important;margin:0!important}
 body.f49[data-page] main .app-topbar .sub{font-size:11px!important;line-height:1.2!important;margin:1px 0 0!important}
 body.f49[data-page] main .app-topbar .profile-button{width:40px!important;min-width:40px!important;height:40px!important;min-height:40px!important;flex:0 0 40px!important;top:6px!important;right:8px!important}
 body.f49[data-page] main .app-topbar .f48-context{flex:0 0 auto!important}
 body.f49[data-page] main .app-topbar .f48-context>summary{padding:6px 9px!important;min-height:40px!important;font-size:.8125rem!important}
 body.f49 .p1-bar{flex:1 1 100%;display:flex!important;flex-wrap:wrap;align-items:center;gap:6px!important;min-width:0;margin:2px 0 0!important}
 body.f49 .p1-bar .f50-context,body.f49 .p1-bar .f51-section-selector{display:flex!important;align-items:center;gap:4px 6px!important;flex:1 1 0;min-width:0;margin:0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:0!important}
 body.f49 .p1-bar .f51-section-selector{flex:1.45 1 0}
 body.f49 .p1-bar .f50-context>label,body.f49 .p1-bar .f51-section-selector>label{display:flex!important;align-items:center!important;gap:5px!important;grid-template-columns:none!important;flex:1 1 auto;min-width:0;margin:0!important;font-size:11px!important}
 body.f49 .p1-bar .f50-context>label>span:first-child{display:none!important}
 body.f49 .p1-bar .f51-section-selector>label>span:first-child{flex:0 0 auto;font-size:11px!important;color:#53665b!important;font-weight:650!important}
 body.f49 .p1-bar .f48-select-shell{position:relative!important;display:block!important;flex:1 1 auto;width:100%!important;min-width:0!important;min-height:40px!important;max-width:100%!important;margin:0!important}
 body.f49 .p1-bar .f48-select-shell>select{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:100%!important;max-height:none!important;max-width:100%!important;z-index:1!important;opacity:0!important;cursor:pointer;margin:0!important}
 body.f49 .p1-bar .f48-select-shell>.f48-select-value{position:relative!important;display:block!important;box-sizing:border-box!important;width:100%!important;min-width:0!important;max-width:100%!important;min-height:40px!important;margin:0!important;padding:8px 22px 8px 8px!important;font-size:.75rem!important;line-height:1.55!important;font-weight:600!important;border:1px solid #cfdde2!important;border-radius:10px!important;background:#f9fcff!important;color:#1c3345!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;pointer-events:none}
 body.f49 .p1-bar .f48-select-shell>.f48-select-value::after{content:"";position:absolute;right:10px;top:50%;width:7px;height:7px;border-right:2px solid #5b7182;border-bottom:2px solid #5b7182;transform:translateY(-70%) rotate(45deg)}
 body.f49 .p1-bar .f48-select-shell:focus-within{outline:3px solid #155ea5!important;outline-offset:2px;border-radius:10px!important}
 body.f49 .p1-bar select{min-height:40px!important}
 body.f49 .p1-bar .f50-context>.btn{min-height:40px!important;padding:6px 9px!important;font-size:12px!important;flex:0 0 auto!important}
 body.f49 .p1-bar .module-tabs{flex:1 1 100%;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:6px!important;margin:0!important}
 body.f49 .p1-bar .module-tabs button{min-height:40px!important;padding:6px 8px!important;font-size:.8125rem!important;width:100%!important;white-space:normal!important}
 .p1-dup-heading{display:none!important}
 body.f49 #view .lot-metrics{grid-template-columns:repeat(auto-fit,minmax(78px,1fr))!important}
 /* P1-3: tarjeta Alimento para X días */
 .p1-food-days{padding:14px!important}
 .p1-food-days .dash-panel-title{margin-bottom:4px}
 .p1-fd-row{padding:9px 0 7px;border-top:1px solid #e4edf2}
 .p1-fd-row:first-of-type{border-top:0;padding-top:4px}
 .p1-fd-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
 .p1-fd-head strong{font-size:14px;color:#233c50}
 .p1-fd-days{font-weight:800;font-size:15px;color:#1b6b45;font-variant-numeric:tabular-nums}
 .p1-fd-row.is-warn .p1-fd-days{color:#8a5a00}
 .p1-fd-row.is-danger .p1-fd-days{color:#92261b}
 .p1-fd-bar{position:relative;height:10px;border-radius:6px;background:#e3ebe4;margin:6px 0 5px;overflow:hidden}
 .p1-fd-bar>span{display:block;height:100%;border-radius:6px;background:#2c8a57}
 .p1-fd-row.is-warn .p1-fd-bar>span{background:#c47a00}
 .p1-fd-row.is-danger .p1-fd-bar>span{background:#b3261e}
 .p1-fd-row small{display:block;font-size:12px;color:#53665b;line-height:1.35}
 /* P1-4: barras comparativas (CSS puro, sin librerías) */
 .p1-feed-chart{margin:10px 0 4px;padding:10px 11px;border:1px solid #d6e4ea;border-radius:11px;background:#f8fbfc}
 .p1-chart-title{display:block;font-size:13px;color:#233c50}
 .p1-chart-sub{display:block;font-size:11px;color:#5b7182;margin:1px 0 6px}
 .p1-fc-row{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:7px;padding:4px 0}
 .p1-fc-day{font-size:12px;color:#2c4a5c;font-weight:650;white-space:nowrap}
 .p1-fc-val{font-size:12px;color:#233c50;font-weight:700;white-space:nowrap;font-variant-numeric:tabular-nums}
 .p1-fc-val small{font-weight:500;color:#6b8294}
 .p1-fc-row.is-empty .p1-fc-val{color:#7b8f9c;font-weight:600}
 .p1-cmp{position:relative;display:block;height:10px;border-radius:5px;background:#e1eaf0;overflow:visible;min-width:24px}
 .p1-cmp>i{display:block;height:100%;border-radius:5px;background:#2c8a57;max-width:100%}
 .p1-cmp>em{position:absolute;top:-3px;bottom:-3px;width:2px;margin-left:-1px;background:#1d3f2c;border-radius:1px}
 .p1-fc-row.is-empty .p1-cmp>i{background:#c3d3dc}
 .p1-costbars{margin-top:12px;padding-top:10px;border-top:1px solid #e1eaf0}
 .p1-costbars h3{margin:0 0 6px;font-size:14px;color:#233c50}
 .p1-cost-row{padding:7px 0;border-top:1px solid #edf3f6}
 .p1-cost-row:first-of-type{border-top:0}
 .p1-cost-row>b{display:block;font-size:13px;color:#233c50;margin-bottom:3px}
 .p1-cost-row>small{display:block;font-size:12px;color:#53665b;margin-top:4px}
 .p1-cb-line{display:grid;grid-template-columns:52px minmax(0,1fr) auto;align-items:center;gap:7px;padding:2px 0}
 .p1-cb-line>span:first-child{font-size:12px;color:#3c5868;font-weight:650}
 .p1-cb-line>strong{font-size:12px;color:#233c50;white-space:nowrap;font-variant-numeric:tabular-nums}
 .p1-cb-line .p1-cmp>i.p1-cost{background:#b26a00}
 .p1-cb-line .p1-cmp>i.p1-price{background:#1b8b71}
 .p1-cb-line .p1-cmp>em{display:none}
 /* P1-5: diagnóstico */
 .p1-diag .p1-diag-list{margin:4px 0 8px;padding-left:18px;font-size:12px;color:#34495a}
 .p1-diag .p1-diag-list li{margin:0 0 6px;overflow-wrap:anywhere}
 .p1-diag .actions{display:flex;flex-wrap:wrap;gap:8px}
 @media(min-width:860px){
  body.f49 .p1-bar{flex-wrap:nowrap}
  body.f49 .p1-bar .module-tabs{flex:1 1 60%}
 }
 `;
 document.head.append(style);

 /* ---------------- enganches a las vistas ---------------- */
 const p1OrigInicio153=views.inicio;
 views.inicio=function(){
  const html=p1OrigInicio153();
  const card=p1FoodDaysCard153();
  if(!card)return html;
  const marker='<div class="f49-critical-rail">';
  return html.includes(marker)?html.replace(marker,card+marker):html+card;
 };
 views.guia=p1GuideR2153;
 const p1OrigCostSummary153=costSummary;
 costSummary=function(){return p1OrigCostSummary153()+p1CostBars153();};
 const p1OrigRespaldo153=viewRespaldo;
 viewRespaldo=function(){return p1OrigRespaldo153()+p1DiagCard153();};
 const p1OrigExport153=exportData;
 exportData=function(){
  if(loadError136)return exportUnreadable136();
  autoFeedToday();
  const config=fincaCoords();
  const data={...db,...(config.custom?{fincaLocation:{lat:config.lat,lon:config.lon}}:{})};
  const payload={format:'avicola_v3',exportedAt:new Date().toISOString(),diagnostico:{app:'Finca San Nicolás · Android '+window.P1_VERSION153,momento:new Date().toISOString(),errores:p1DiagList153()},data};
  if(window.FincaAndroid){FincaAndroid.exportFile('respaldo-avicola-'+date()+'.json','application/json',JSON.stringify(payload,null,2));return;}
  const b=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
  a.href=u;a.download='respaldo-avicola-'+date()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 };
 const p1OrigRender153=render;
 render=function(){p1OrigRender153();try{p1Enhance153();}catch(e){console.error('Mejora de interfaz 1.53',e);}};

 try{render();}catch(e){console.error('Arranque de la capa 1.53',e);}
})();
