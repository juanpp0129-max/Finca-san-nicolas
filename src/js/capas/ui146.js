/* Finca San Nicolás 1.46 · controles rápidos de alimentación y bultos.
   La capa usa configuración nueva y no reescribe movimientos históricos. */
(()=>{
 'use strict';
 const oldPhysicalMeal146=physicalMeal;
 const oldSetSubstitution146=setSubstitution;
 const oldSubstitutionAt146=substitutionAt;
 const oldSubstitutionPanel146=substitutionPanel;
 const oldStageTransition146=stageTransition;
 const oldPackagePanel146=packagePanel;
 const oldAutoFeedToday146=autoFeedToday;
 const oldValidateExtension146=validateExtension;
 const oldViewRespaldo146=viewRespaldo;

 const defaultControls146=()=>({lots:{},packages:{}});
 function readControls146(){
  const c=db.feedControls146;
  return c&&typeof c==='object'&&!Array.isArray(c)?c:defaultControls146();
 }
 function lotControl146(lid){return readControls146().lots?.[lid]||null;}
 function packageControl146(item){return readControls146().packages?.[item]||null;}
 function writableControls146(){
  if(!db.feedControls146||typeof db.feedControls146!=='object'||Array.isArray(db.feedControls146))db.feedControls146=defaultControls146();
  if(!db.feedControls146.lots||typeof db.feedControls146.lots!=='object')db.feedControls146.lots={};
  if(!db.feedControls146.packages||typeof db.feedControls146.packages!=='object')db.feedControls146.packages={};
  return db.feedControls146;
 }
 function parseAt146(v){const t=Date.parse(v||'');return Number.isFinite(t)?t:null;}
 function controlPeriods146(c){
  if(Array.isArray(c?.periods))return c.periods;
  if(c?.managed!==true||!parseAt146(c.startAt))return [];
  return [{startAt:c.startAt,...(c.mode==='off'&&parseAt146(c.endAt)!==null?{endAt:c.endAt}:{})}];
 }
 function periodActive146(p,at){const start=parseAt146(p?.startAt),end=parseAt146(p?.endAt);return start!==null&&at>=start&&(end===null||at<end);}
 function validPeriods146(periods){
  if(periods===undefined)return true;if(!Array.isArray(periods))return false;
  let previousEnd=-Infinity;
  for(const p of periods){const start=parseAt146(p?.startAt),end=parseAt146(p?.endAt);if(!p||typeof p!=='object'||start===null||p.endAt!==undefined&&end===null||end!==null&&end<start||start<previousEnd)return false;previousEnd=end===null?Infinity:end;}
  return true;
 }
 function extensionActive146(l,at=Date.now()){
  const c=lotControl146(l?.id);if(!c||c.managed!==true||c.mode!=='on')return false;
  return controlPeriods146(c).some(p=>periodActive146(p,at));
 }
 function substitutionAt146(l,at){
  const c=lotControl146(l?.id),start=parseAt146(c?.managedFrom)??parseAt146(c?.startAt);
  if(c?.managed===true&&start!==null&&at>=start){
   return controlPeriods146(c).some(p=>periodActive146(p,at));
  }
  return oldSubstitutionAt146(l,at);
 }
 substitutionAt=substitutionAt146;
 physicalMeal=function(l,day,age,i){
  const stage=feedStage(age),at=slotAt(l,day,age,i);
  return stage==='engorde'&&substitutionAt146(l,at)?'inicio':stage;
 };

 async function commit146(mutator,message){
  if(!(await leaveEditor()))return false;
  const before=structuredClone(db),raw=localStorage.getItem(KEY);
  try{mutator();txCommit136();render();if(message)toast141(message);return true;}
  catch(e){db=before;if(raw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,raw);alert(e.message);return false;}
 }
 function extensionStart146(l){
  const age=days(l.birth),now=Date.now(),futureDay=dayAt(l,22);
  const scheduled=age<22?slotAt(l,futureDay,22,0):now;
  return Number.isFinite(scheduled)&&scheduled>0?scheduled:now;
 }
 async function setExtra146(lid,on){
  const l=lot(lid);
  if(!l||!alive(l))return alert('El lote no tiene aves vivas.');
  return commit146(()=>{
   const c=writableControls146();
   const old=lotControl146(lid)||{};
   const periods=controlPeriods146(old).map(p=>({...p}));
   const now=new Date().toISOString();
   if(on){
    if(old.managed===true&&old.mode==='on'&&periods.some(p=>parseAt146(p.endAt)===null||parseAt146(p.endAt)>Date.now()))return;
    const startAt=new Date(extensionStart146(l)).toISOString();
    periods.push({startAt});
    c.lots[lid]={...old,managed:true,mode:'on',managedFrom:old.managedFrom||old.startAt||startAt,startAt,periods,activatedAt:now,source:'control-1.46.1'};
    delete c.lots[lid].endAt;
   }else{
    let index=-1;for(let i=periods.length-1;i>=0;i--)if(parseAt146(periods[i].endAt)===null||parseAt146(periods[i].endAt)>Date.now()){index=i;break;}
    if(index>=0){if(parseAt146(periods[index].startAt)>Date.now())periods.splice(index,1);else periods[index]={...periods[index],endAt:now};}
    c.lots[lid]={...old,managed:true,mode:'off',managedFrom:old.managedFrom||old.startAt||now,startAt:old.startAt||now,endAt:now,periods,deactivatedAt:now,source:'control-1.46.1'};
   }
  },on?'Iniciación física activada hasta que la desactives':'Engorde físico activado para las próximas raciones');
 }
 window.f46SetExtra=setExtra146;
 setSubstitution=async function(lid,on){
  if(lotControl146(lid)?.managed===true)return setExtra146(lid,on);
  return oldSetSubstitution146(lid,on);
 };

 function nextClosedPackage146(item){
  const now=Date.now();
  return db.moves.filter(m=>m.type==='compra'&&m.item===item&&m.packageInfo&&receiptTimestamp(m)<=now&&m.packageInfo.opened.length<m.packageInfo.count).sort((a,b)=>receiptTimestamp(a)-receiptTimestamp(b))[0]||null;
 }
 function openNextPackageRecord146(item){
  const m=nextClosedPackage146(item);if(!m)return false;
  const at=new Date().toISOString();
  if(Date.parse(at)<receiptTimestamp(m))throw Error('El bulto todavía no figura recibido.');
  m.packageInfo.opened=[...(m.packageInfo.opened||[]),at];
  (db.correctionLog??=[]).push({kind:'package-open-automatic-146',at,purchase:m.id,openedAt:at,product:item});
  return true;
 }
 async function toggleAutoPackage146(item,on,openNow=false){
  const label=feedName(item);
  const ok=await commit146(()=>{
   const c=writableControls146();
   c.packages[item]={...(packageControl146(item)||{}),autoOpen:!!on,activatedAt:on?new Date().toISOString():undefined,source:'control-1.46'};
   if(on&&openNow)openNextPackageRecord146(item);
  },on?(openNow?'Apertura automática activada · revisa el bulto abierto':'Apertura automática activada'):'Apertura automática desactivada');
  if(ok&&on&&openNow&&!nextClosedPackage146(item))toast141(label+' · no quedan bultos cerrados clasificados');
 }
 async function openNextPackage146(item){
  const c=packageControl146(item);
  const ok=await commit146(()=>{
   const controls=writableControls146();
   controls.packages[item]={...(c||{}),autoOpen:true,activatedAt:(c?.activatedAt||new Date().toISOString()),source:'control-1.46'};
   if(!openNextPackageRecord146(item))throw Error('No hay un bulto cerrado clasificado disponible. El consumo automático seguirá usando las existencias generales.');
  },'Bulto abierto y apertura automática activada');
  return ok;
 }
 window.f46TogglePackage=toggleAutoPackage146;
 window.f46OpenPackage=openNextPackage146;

 function extraPanel146(l){
  if(!l||alive(l)<=0)return '';
  const c=lotControl146(l.id),active=extensionActive146(l)||(!c?.managed&&substitutionAt146(l,Date.now())),current=controlPeriods146(c).find(p=>periodActive146(p,Date.now())),until=parseAt146(current?.endAt),scheduled=c?.managed===true&&c.mode==='on'&&!active&&controlPeriods146(c).some(p=>parseAt146(p.startAt)>Date.now()),enabled=active||scheduled;
  const status=active&&until!==null?'ACTIVA · engorde desde '+dateTimeCO(until):active?'ACTIVA · continúa hasta que la desactives':scheduled?'Activada · comienza con la primera ración de engorde':'Desactivada';
  return `<div class="f46-control f46-extra" data-f46-extra data-lot="${safe(l.id)}"><h4>Iniciación física durante engorde</h4><span class="f46-lot-label">${safe(l.name)}</span><p class="minor">La etapa y la dosificación siguen siendo de engorde. La aplicación descuenta físicamente iniciación y registra automáticamente las raciones futuras con ese producto mientras el control esté activo.</p><div class="f46-status ${enabled?'is-on':''}"><b>${status}</b>${enabled?'<span>Inventario físico: iniciación · etapa cubierta: engorde</span>':''}</div><div class="actions f46-actions"><button type="button" class="btn ${enabled?'secondary':''}" onclick="f46SetExtra(this.closest('[data-f46-extra]').dataset.lot,${!enabled})">${enabled?'Desactivar y continuar con engorde':'Activar iniciación durante engorde'}</button></div><small>${active&&until!==null?'El cambio de producto está programado.':'Las activaciones manuales se mantienen hasta que las desactives.'} Al desactivarla, las próximas raciones vuelven a engorde; las anteriores conservan su registro.</small></div>`;
 }
 function guideControls146(){
  const active=db.lots.some(l=>alive(l)>0&&days(l.birth)<=45);
  return active?`<details class="card section f46-guide-controls f48-guide-controls"><summary>Controles de alimento · apertura de bultos</summary>${packageQuickPanel146('inicio')}${packageQuickPanel146('engorde')}</details>`:'';
 }
 function packageQuickPanel146(item){
  const c=packageControl146(item),on=!!c?.autoOpen,closed=nextClosedPackage146(item);
  return `<div class="f46-control f46-package"><h4>Apertura automática · ${safe(feedName(item))}</h4><div class="f46-status ${on?'is-on':''}"><b>${on?'ACTIVA':'Desactivada'}</b><span>${closed?closed.packageInfo.count-closed.packageInfo.opened.length+' bulto(s) cerrado(s) disponible(s)':'Sin bultos cerrados clasificados'}</span></div><p class="minor">Al activarla, la aplicación registra la apertura lógica del siguiente bulto y los consumos futuros pueden descontarse sin formulario adicional. Tú abres físicamente el bulto en la finca.</p><div class="actions f46-actions"><button type="button" class="btn" onclick="f46OpenPackage('${safe(item)}')">Activar y abrir siguiente bulto</button><button type="button" class="btn secondary" onclick="f46TogglePackage('${safe(item)}',${!on},false)">${on?'Desactivar apertura automática':'Activar sin abrir todavía'}</button></div></div>`;
 }
 const legacySubstitution146=oldSubstitutionPanel146;
 substitutionPanel=function(l,f=null){
  const legacy=legacySubstitution146(l,f);
  return extraPanel146(l)+(legacy?`<details class="f46-advanced"><summary>Registro avanzado de sustitución</summary>${legacy}</details>`:'');
 };
 stageTransition=function(l,f=null){return oldStageTransition146(l,f);};
 const oldGuideR2_146=guideR2;
 guideR2=function(){return oldGuideR2_146()+guideControls146();};
 views.guia=guideR2;
 packagePanel=function(item){return packageQuickPanel146(item)+oldPackagePanel146(item);};

 function prepareAutoPackages146(){
  const future=projectedMeals().filter(m=>Date.parse(m.at)>=Date.now()&&m.grams>0).sort((a,b)=>Date.parse(a.at)-Date.parse(b.at));
  let changed=false;
  for(const item of ['inicio','engorde']){
   if(!packageControl146(item)?.autoOpen)continue;
   const next=future.find(m=>m.item===item&&m.lot!=='planned-receipt');if(!next)continue;
   const total=future.filter(m=>m.item===item&&m.at===next.at&&m.lot!=='planned-receipt').reduce((n,m)=>n+m.grams,0);
   let guard=0;
   while(stockForAuto(item,Date.parse(next.at))<total&&guard++<100){if(!openNextPackageRecord146(item))break;changed=true;}
  }
  if(changed){try{txCommit136();}catch(e){return false;}}
  return changed;
 }
 autoFeedToday=function(){prepareAutoPackages146();return oldAutoFeedToday146();};

 validateExtension=function(candidate){
  oldValidateExtension146(candidate);
  const c=candidate.feedControls146;if(c===undefined)return;
  if(!c||typeof c!=='object'||Array.isArray(c)||!c.lots||typeof c.lots!=='object'||!c.packages||typeof c.packages!=='object')throw Error('Configuración de alimentación 1.46 inválida');
  for(const [lid,v] of Object.entries(c.lots)){
   if(!candidate.lots.some(l=>l.id===lid)||!v||typeof v!=='object'||!['on','off'].includes(v.mode)||v.managed!==true||!parseAt146(v.startAt)||v.managedFrom!==undefined&&!parseAt146(v.managedFrom)||v.days!==undefined&&(!Number.isInteger(Number(v.days))||Number(v.days)<0||Number(v.days)>45)||v.endAt!==undefined&&!parseAt146(v.endAt)||v.mode==='off'&&!parseAt146(v.endAt)||!validPeriods146(v.periods))throw Error('Extensión de iniciación inválida');
  }
  for(const item of ['inicio','engorde'])if(c.packages[item]!==undefined&&(!c.packages[item]||typeof c.packages[item]!=='object'||typeof c.packages[item].autoOpen!=='boolean'))throw Error('Apertura automática inválida');
 };
 viewRespaldo=function(){return oldViewRespaldo146().replaceAll('Android 1.45','Android 1.46.1');};

 const style=document.createElement('style');style.id='finca-ui-146';style.textContent=`
 .f46-guide-controls{border-left:4px solid #2d6847;background:#f7faf6}.f46-control{margin:12px 0;padding:13px;border:1px solid #c8dccc;border-left:4px solid #2d6847;border-radius:12px;background:#f2f8f1;color:#24352c;min-width:0}
 .f46-control h4{margin:0 0 6px;color:#245c40;font-size:15px}.f46-control p{margin:5px 0 9px}.f46-control small{display:block;color:#53665b;line-height:1.45;margin-top:4px}
 .f46-status{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:8px 0;padding:8px 10px;border-radius:9px;background:#fff8e4;color:#795013}.f46-status.is-on{background:#e3f1e5;color:#245c40}.f46-status span{font-size:12px;overflow-wrap:anywhere}.f46-control label{margin:8px 0 4px}.f46-control select,.f46-control input{min-height:44px}.f46-custom-days{max-width:180px}.f46-actions{margin:9px 0 3px}.f46-actions .btn{min-height:46px;flex:1 1 180px}.f46-package{border-left-color:#2d6790;background:#f0f6fa}.f46-package h4{color:#245b7e}.f46-advanced{margin-top:10px}.f46-advanced summary{font-weight:700;cursor:pointer;padding:10px 0}
 @media(max-width:520px){.f46-control{padding:11px}.f46-status{display:block}.f46-status span{display:block;margin-top:4px}.f46-custom-days{max-width:none}.f46-actions{display:grid;grid-template-columns:1fr}.f46-actions .btn{width:100%}}
 `;document.head.append(style);
 render();
})();
