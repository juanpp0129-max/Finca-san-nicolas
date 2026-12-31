function calendarReminders(){
 const events=[], today=date();
 for(const sale of db.sales){
  if(sale.method==='credito'&&sale.dueDate>=today&&sale.total-spent(sale)>0.005){
   events.push({id:'cartera-'+sale.id,date:sale.dueDate,summary:'Finca Avícola · Revisar cobro'});
  }
 }
 for(const t of db.treatments){
  if(t.start>=today)events.push({id:'inicio-'+t.id,date:t.start,summary:'Finca Avícola · Inicio de aplicación registrada'});
  if(t.end>=today)events.push({id:'fin-'+t.id,date:t.end,summary:'Finca Avícola · Último día de aplicación registrada'});
 }
 return events;
}
function reminderCalendar(events){
 const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Finca Avicola//Recordatorios//ES','CALSCALE:GREGORIAN'];
 for(const e of events){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(e.date))continue;
  const uid=String(e.id).replace(/[^a-zA-Z0-9-]/g,'');
  // 8:00 a. m. de Colombia equivale a 13:00 UTC.
  lines.push('BEGIN:VEVENT','UID:'+uid+'@finca-avicola','DTSTAMP:'+stamp,
   'DTSTART:'+e.date.replace(/-/g,'')+'T130000Z','DTEND:'+e.date.replace(/-/g,'')+'T131500Z',
   'SUMMARY:'+e.summary,'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY',
   'DESCRIPTION:'+e.summary,'END:VALARM','END:VEVENT');
 }
 return [...lines,'END:VCALENDAR',''].join('\r\n');
}
function exportReminders(){
 const events=calendarReminders();
 if(!events.length){alert('No hay recordatorios con fecha para exportar');return}
 if(window.FincaAndroid){FincaAndroid.exportFile('Finca_Avicola_recordatorios.ics','text/calendar',reminderCalendar(events));return}
 const url=URL.createObjectURL(new Blob([reminderCalendar(events)],{type:'text/calendar;charset=utf-8'}));
 const link=document.createElement('a');
 link.href=url;link.download='Finca_Avicola_recordatorios.ics';link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function exportPreRebuild(){try{const raw=localStorage.getItem(KEY+'_pre_1_15');if(!raw)return alert('No existe una copia previa');const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...structuredClone(defaults),...JSON.parse(raw)}},null,2);if(window.FincaAndroid)FincaAndroid.exportFile('respaldo-antes-1-15.json','application/json',data);else alert('Usa la aplicación Android para exportar esta copia');}catch(e){alert(e.message)}}
function exportPreUpgrade(){try{const raw=localStorage.getItem(KEY+'_pre_1_11');if(!raw)return alert('No existe una copia previa');const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...structuredClone(defaults),...JSON.parse(raw)}},null,2);if(window.FincaAndroid){FincaAndroid.exportFile('respaldo-antes-1-11.json','application/json',data);return}alert('Usa la aplicación Android para exportar esta copia')}catch(e){alert('No se pudo exportar: '+e.message)}}
function exportPre123(){try{const raw=localStorage.getItem(KEY+'_pre_1_23');if(!raw)return alert('No existe una copia anterior a 1.23');const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...structuredClone(defaults),...JSON.parse(raw)}},null,2);if(window.FincaAndroid)FincaAndroid.exportFile('respaldo-antes-1-23.json','application/json',data);else{const u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='respaldo-antes-1-23.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}catch(e){alert('No se pudo exportar: '+e.message)}}
function exportPre124(){try{const raw=localStorage.getItem(KEY+'_pre_1_24');if(!raw)return alert('No existe una copia anterior a 1.24');const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...structuredClone(defaults),...JSON.parse(raw)}},null,2);if(window.FincaAndroid)FincaAndroid.exportFile('respaldo-antes-1-24.json','application/json',data);else{const u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='respaldo-antes-1-24.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}catch(e){alert('No se pudo exportar: '+e.message)}}
function exportPre125(){try{const raw=localStorage.getItem(KEY+'_pre_1_25');if(!raw)return alert('No existe una copia anterior a 1.25');const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...structuredClone(defaults),...JSON.parse(raw)}},null,2);if(window.FincaAndroid)FincaAndroid.exportFile('respaldo-antes-1-25.json','application/json',data);else{const u=URL.createObjectURL(new Blob([data],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='respaldo-antes-1-25.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}}catch(e){alert('No se pudo exportar: '+e.message)}}
function backupHistoryPanel(){const choices=[['_pre_1_25','exportPre125','Copia anterior a 1.25'],['_pre_1_24','exportPre124','Copia anterior a 1.24'],['_pre_1_23','exportPre123','Copia anterior a 1.23'],['_pre_1_15','exportPreRebuild','Copia anterior a reconstrucción'],['_pre_1_11','exportPreUpgrade','Copia anterior a 1.11']].filter(x=>localStorage.getItem(KEY+x[0]));return choices.length?`<details class="backup-archive"><summary>Copias automáticas (${choices.length})</summary><div class="actions">${choices.map(x=>`<button class="btn secondary" type="button" onclick="${x[1]}()">${x[2]}</button>`).join('')}</div></details>`:'';}
const driveReadWaiters146=new Map();let driveReadSequence146=0;
window.fincaDriveReadResult146=function(id,data,error){const pending=driveReadWaiters146.get(String(id));if(!pending)return;clearTimeout(pending.timer);driveReadWaiters146.delete(String(id));if(error)pending.reject(new Error(String(error)));else pending.resolve(String(data||''));};
function readDriveSyncAsync146(repair=false){return new Promise((resolve,reject)=>{const method=repair?'repairDriveSyncAsync':'readDriveSyncAsync';if(!window.FincaAndroid||typeof FincaAndroid[method]!=='function')return reject(new Error('Esta versión de la aplicación no incluye la reparación de Drive.'));const id=String(++driveReadSequence146),timeout=repair?300000:30000,timer=setTimeout(()=>{driveReadWaiters146.delete(id);reject(new Error('Drive tardó demasiado en responder. Comprueba la conexión y vuelve a intentar.'));},timeout);driveReadWaiters146.set(id,{resolve,reject,timer});try{FincaAndroid[method](id)}catch(e){clearTimeout(timer);driveReadWaiters146.delete(id);reject(e)}})}
function driveSyncPayload(){if(loadError136)throw Error('Los registros locales están protegidos y no se pueden sincronizar');const config=fincaCoords();return JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...db,...(config.custom?{fincaLocation:{lat:config.lat,lon:config.lon}}:{})}})}
const DRIVE_STATUS_KEY=KEY+'_drivesync';let driveVerifyTimer146=null;
function driveStatus146(){try{const s=JSON.parse(localStorage.getItem(DRIVE_STATUS_KEY)||'null');return s&&typeof s==='object'?s:null}catch(e){return null}}
function setDriveStatus146(s){try{if(s)localStorage.setItem(DRIVE_STATUS_KEY,JSON.stringify(s));else localStorage.removeItem(DRIVE_STATUS_KEY)}catch(e){}}
function driveCanonical146(x){return Array.isArray(x)?x.map(driveCanonical146):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,driveCanonical146(x[k])])):x}
async function driveDataKey146(text){try{const o=JSON.parse(text),data=o&&typeof o==='object'&&Object.hasOwn(o,'data')?o.data:o,raw=JSON.stringify(driveCanonical146(data));if(window.crypto&&window.crypto.subtle){const bytes=new TextEncoder().encode(raw),dig=await crypto.subtle.digest('SHA-256',bytes);return Array.from(new Uint8Array(dig),n=>n.toString(16).padStart(2,'0')).join('')}return 'len:'+raw.length}catch(e){return null}}
let driveRenderTimer146=null;function driveRenderCuandoLibre146(intentos=15){clearTimeout(driveRenderTimer146);if(typeof page==='undefined'||page!=='respaldo'||driveSyncApplying)return;if(!document.querySelector('dialog[open],form[data-dirty="1"]')){try{render()}catch(e){}return}if(intentos>0)driveRenderTimer146=setTimeout(()=>driveRenderCuandoLibre146(intentos-1),350)}function scheduleDriveVerify146(payload,delay=3500){clearTimeout(driveVerifyTimer146);driveVerifyTimer146=setTimeout(()=>driveVerify146(payload),delay)}
async function driveVerify146(payload){let s;const at=new Date().toISOString();try{if(!window.FincaAndroid||!FincaAndroid.isDriveSyncConnected?.())s={ok:false,reason:'sinConexion',at};else if(FincaAndroid.hasDriveSyncConflict?.())s={ok:false,reason:'conflicto',at};else{const want=await driveDataKey146(payload),raw=await readDriveSyncAsync146(),got=await driveDataKey146(raw);s=want&&got&&want===got?{ok:true,at}:{ok:false,reason:'sinCambios',at}}}catch(e){s={ok:false,reason:'error',detail:String(e&&e.message||e),at}}
setDriveStatus146(s);if(typeof page!=='undefined'&&page==='respaldo'&&!driveSyncApplying){if(!document.querySelector('dialog[open],form[data-dirty="1"]')){try{render()}catch(e){}}else driveRenderCuandoLibre146()}}
function queueDriveSync(delay=1200){if(!window.FincaAndroid||typeof FincaAndroid.syncDriveData!=='function'||loadError136||driveSyncApplying)return;clearTimeout(driveSyncTimer);driveSyncTimer=setTimeout(()=>{try{const payload=driveSyncPayload();FincaAndroid.syncDriveData(payload);scheduleDriveVerify146(payload)}catch(e){console.error('No se pudo iniciar la sincronización con Drive',e)}},delay)}
function connectDriveSync(){if(!window.FincaAndroid)return alert('La copia en Drive solo funciona en la app del celular.');if(loadError136)return alert('No se pudo leer los datos guardados y no se cambió nada. Descarga los datos originales o recupera tu última copia.');try{setDriveStatus146(null);FincaAndroid.connectDriveSync(driveSyncPayload())}catch(e){alert('No se pudo conectar Drive: '+e.message)}}
function driveSyncConnected(){queueDriveSync(100);render()}
async function disconnectDriveSync(){if(!window.FincaAndroid)return;if(typeof p2Confirmar154==='function'&&!(await p2Confirmar154('¿Desconectar Drive? La app dejará de actualizar el archivo al guardar; tus registros siguen en el celular.')))return;FincaAndroid.disconnectDriveSync();setDriveStatus146(null);render()}
async function driveReconnectSync(){if(!window.FincaAndroid)return;if(typeof FincaAndroid.repairDriveSyncAsync!=='function')return alert('Esta versión de la aplicación no incluye la reconexión de Drive.');try{await readDriveSyncAsync146(true)}catch(e){return alert('No se pudo leer el archivo elegido: '+(e&&e.message||e))}if(!FincaAndroid.isDriveSyncConnected())return alert('No se eligió el archivo de Drive.');if(typeof p2Confirmar154==='function'&&!(await p2Confirmar154('El archivo elegido en Drive se reemplazará con los registros de este celular y quedará conectado. ¿Continuar?')))return;try{const payload=driveSyncPayload();FincaAndroid.keepLocalDriveSync(payload);setDriveStatus146(null);scheduleDriveVerify146(payload);render()}catch(e){alert('No se pudo reconectar Drive: '+(e&&e.message||e))}}
async function driveCheckNow146(){if(!window.FincaAndroid||typeof FincaAndroid.syncDriveData!=='function')return alert('La copia en Drive solo funciona en la app del celular.');if(!FincaAndroid.isDriveSyncConnected?.())return alert('Primero conecta el archivo de Drive');if(loadError136)return alert('No se pudo leer los datos guardados y no se cambió nada.');try{const payload=driveSyncPayload();FincaAndroid.syncDriveData(payload);scheduleDriveVerify146(payload)}catch(e){alert('No se pudo comprobar Drive: '+(e&&e.message||e))}}
async function applyDriveSync(){if(driveSyncApplying)return;clearTimeout(driveSyncTimer);if(!window.FincaAndroid||!FincaAndroid.isDriveSyncConnected())return alert('Primero conecta el archivo de Drive');const before=localStorage.getItem(KEY);let changed=false;driveSyncApplying=true;try{let raw;try{raw=await readDriveSyncAsync146();if(!raw.trim())throw Error('vacío');}catch(e){raw=await readDriveSyncAsync146(true)}if(!raw.trim())throw Error('El archivo conectado no contiene datos.');
const file=new File([raw],'Finca_San_Nicolas_datos.json',{type:'application/json'});if(before!==localStorage.getItem(KEY))throw Error('Los registros cambiaron durante la lectura. Revisa la corrección de nuevo.');
if(!await importData({target:{files:[file]}},async()=>{if(await readDriveSyncAsync146()!==raw)throw Error('La copia en Drive cambió. Vuelve a revisar la versión más reciente.')}))return;
FincaAndroid.acknowledgeDriveSync();setDriveStatus146(null);changed=localStorage.getItem(KEY)!==before}catch(e){alert('No se pudo sincronizar Drive: '+(e?.message||String(e)))}finally{driveSyncApplying=false;if(changed)queueDriveSync(100);else if(!loadError136)try{scheduleDriveVerify146(driveSyncPayload())}catch(e){}}}
async function keepLocalDriveData(){if(!(await p2Confirmar154('¿Conservar los registros de este celular y reemplazar el archivo modificado de Drive?')))return;try{const payload=driveSyncPayload();FincaAndroid.keepLocalDriveSync(payload);setDriveStatus146(null);scheduleDriveVerify146(payload);render()}catch(e){alert('No se pudo resolver la sincronización: '+e.message)}}
/* 1.59.0 · Correcciones desde Drive: vista previa de lo que cambia, confirmación y aplicación */
const DRIVE_CORR_GRUPOS159={lots:'Lotes',birds:'Pollos beneficiados',sales:'Ventas',clients:'Clientes',payments:'Pagos',approvedClosings:'Cierres',reservations:'Reservas',treatments:'Sanidad',exchanges:'Canjes',household:'Casa',trackedBirds:'Rezagados',ownerOffsets:'Compensaciones',internalSettlements:'Cruces'};
const DRIVE_CORR_LABELS159={qty:'cantidad',priorGrams:'saldo previo',physicalGrams:'peso físico',originLot:'lote que financia',cost:'costo',date:'fecha',receivedAt:'hora de recepción',description:'descripción',item:'producto',method:'medio de pago',lot:'lote',to:'lote destino',direction:'signo',countedAt:'hora del pesaje',name:'nombre',birth:'nacimiento',arrival:'llegada',initial:'aves recibidas',target:'meta',total:'total',price:'precio',status:'estado',packageInfo:'bultos',mealRecords:'raciones',suppliedAt:'hora de suministro',automatic:'automático',estimated:'estimado',openedAt:'apertura',phone:'teléfono',note:'nota',feedControls146:'control de alimentación',feedAfter45:'extensión días 46+',feedSubstitutions:'sustitución de alimento',feedRebuilds:'reconstrucción de consumo',feedAutomationStart:'inicio de alimentación automática',feedPurchaseCorrection135:'corrección de compra de alimento',appliedDelivery133:'entrega aplicada',noTransferCorrection133:'corrección de traslados',profile:'perfil',fincaLocation:'ubicación de la finca',feedOverrides:'ajustes de ración'};
function driveCorrValor159(m,k,v){
 const tipo=m&&m.type;
 if(k==='originLot')return v&&typeof lot==='function'&&lot(v)?'Lote que financia '+lot(v).name:'Inventario general';
 if(k==='qty')return (tipo==='conciliacion'?(Number(m.direction)<0?'−':'+'):'')+feedWeight(Number(v));
 if(k==='priorGrams'||k==='physicalGrams')return gramText(Math.round(Number(v)));
 if(k==='cost')return money(v);
 if(k==='date'||k==='arrival'||k==='birth'||k==='start'||k==='end')return v?displayDate(v):'—';
 if(k==='countedAt'||k==='receivedAt'||k==='occurredAt'||k==='suppliedAt')return v?dateTimeCO(v):'sin hora';
 if(k==='item')return ['inicio','engorde'].includes(v)?feedName(v):String(v);
 if(k==='lot'||k==='to')return lot(v)?.name||String(v);
 if(k==='direction')return Number(v)>0?'+':'−';
 if(k==='method')return typeof method141==='function'?method141(v):String(v);
 if(v==null||v==='')return '(vacío)';
 return typeof v==='object'?JSON.stringify(v).slice(0,90):String(v);
}
function driveCorrCambios159(a,b){
 const keys=[...new Set([...Object.keys(a||{}),...Object.keys(b||{})])].filter(k=>k!=='id'&&k!=='revisions'&&k!=='direction'&&JSON.stringify(a?a[k]:undefined)!==JSON.stringify(b?b[k]:undefined));
 const out=keys.slice(0,6).map(k=>(DRIVE_CORR_LABELS159[k]||k)+': '+driveCorrValor159(a||b||{},k,a?a[k]:undefined)+' → '+driveCorrValor159(b||a||{},k,b?b[k]:undefined));
 if(keys.length>6)out.push('y '+(keys.length-6)+' campo(s) más');
 if(a&&b&&Number(a.direction)!==Number(b.direction)&&Number(a.qty)===Number(b.qty)&&(a.direction!==undefined||b.direction!==undefined))out.push('diferencia: '+(Number(a.direction)>0?'+':'−')+feedWeight(a.qty)+' → '+(Number(b.direction)>0?'+':'−')+feedWeight(b.qty));
 return out.join(' · ')||'sin cambios visibles';
}
function driveCorrRegistro159(m){
 const t=m.type||'movimiento';
 if(t==='compra')return 'Compra de '+(['inicio','engorde'].includes(m.item)?feedName(m.item):(m.description||m.item||'insumo'))+' del '+displayDate(m.date)+' · '+feedWeight(m.qty)+(m.cost!=null&&Number.isFinite(Number(m.cost))?' · '+money(m.cost):'');
 if(t==='conciliacion')return 'Cuadre de '+feedName(m.item)+' del '+dateTimeCO(m.countedAt)+' · pesado '+gramText(Math.round(Number(m.physicalGrams)));
 if(t==='alimentacion')return 'Consumo de '+(lot(m.lot)?.name||'lote')+' del '+displayDate(m.date)+' · '+feedWeight(m.qty);
 return t.charAt(0).toUpperCase()+t.slice(1)+' del '+displayDate(m.date||'')+(m.qty!=null?' · '+feedWeight(m.qty):'');
}
function driveCorrDiff159(a,b){
 const old=new Map((a||[]).map(x=>[x.id,x])),now=new Map((b||[]).map(x=>[x.id,x]));
 const added=[],removed=[],changed=[];
 for(const [k,v] of now){if(!old.has(k))added.push(v);else if(JSON.stringify(old.get(k))!==JSON.stringify(v))changed.push({before:old.get(k),after:v});}
 for(const [k,v] of old)if(!now.has(k))removed.push(v);
 return {added,removed,changed};
}
function driveCorrIguales159(a,b){return JSON.stringify(driveCanonical146(a))===JSON.stringify(driveCanonical146(b));}
function driveCorrCandidato159(obj){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||!['avicola_v1','avicola_v2','avicola_v3'].includes(obj.format)||!obj.data||typeof obj.data!=='object'||Array.isArray(obj.data))throw Error('El archivo de Drive no tiene el formato de los datos de la finca.');
 const core=obj.format==='avicola_v3'?Object.keys(defaults):obj.format==='avicola_v2'?['lots','moves','payments','clients','birds','sales']:['lots','moves','payments'];
 if(core.some(k=>!Object.hasOwn(obj.data,k)))throw Error('El archivo de Drive está incompleto: faltan registros obligatorios.');
 const candidate={...structuredClone(defaults),...structuredClone(obj.data)};
 if(candidate.schema===undefined&&Number.isInteger(db.schema))candidate.schema=db.schema;
 for(const [k,initial] of Object.entries(defaults)){
  const v=candidate[k];
  if(Array.isArray(initial)){if(!Array.isArray(v)||v.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('El archivo de Drive tiene registros inválidos en '+k+'.');}
  else if(typeof v!=='number'||!Number.isFinite(v))throw Error('El archivo de Drive tiene un saldo inválido.');}
 if(candidate.sales.some(s=>!Number.isFinite(s.total)||(s.birds!==undefined&&!Array.isArray(s.birds)))||candidate.reservations.some(r=>!Array.isArray(r.birds))||candidate.approvedClosings.some(c=>!Array.isArray(c.parts)||c.parts.length!==5||c.parts.some(x=>!Number.isFinite(x))))throw Error('El archivo de Drive tiene registros comerciales inválidos.');
 validateExtension(candidate);
 validateBackupIntegrity(candidate);
 txValidateBenefitPackages136(structuredClone(defaults),candidate);
 validate137(structuredClone(defaults),candidate,false);
 txClosed136(db,candidate);
 const inv=txInventory136(candidate);
 for(const item of ['inicio','engorde']){
  const rows=inv[item]||[],last=rows[rows.length-1];
  if(last&&last.physical<0)throw Error('Con el archivo de Drive el saldo de '+feedName(item)+' quedaría negativo ('+gramText(last.physical)+').');
  if(last&&last.usable<0)throw Error('Con el archivo de Drive la existencia en uso de '+feedName(item)+' quedaría negativa ('+gramText(last.usable)+').');}
 return candidate;
}
function driveCorrCuadres159(candidate){
 const prev=db;let n=0;
 try{db=candidate;n=(typeof cuadresDesfasados159==='function'?cuadresDesfasados159().length:0);}finally{db=prev;}
 return n;
}
function driveCorrPreview159(candidate){
 const lines=[];let lowers=false,any=false;
 const mv=driveCorrDiff159(db.moves,candidate.moves);
 if(mv.changed.length||mv.added.length||mv.removed.length){
  any=true;lines.push('Movimientos:');
  for(const c of mv.changed.slice(0,12)){lines.push('• '+driveCorrRegistro159(c.after));lines.push('   '+driveCorrCambios159(c.before,c.after));}
  if(mv.changed.length>12)lines.push('  y '+(mv.changed.length-12)+' movimiento(s) más cambiados');
  for(const m of mv.added.slice(0,8))lines.push('• Se agregará: '+driveCorrRegistro159(m));
  if(mv.added.length>8)lines.push('  y '+(mv.added.length-8)+' más');
  for(const m of mv.removed.slice(0,8)){lines.push('• Se quitará: '+driveCorrRegistro159(m));lowers=true;}
  if(mv.removed.length>8)lines.push('  y '+(mv.removed.length-8)+' más');
 }
 for(const key of Object.keys(DRIVE_CORR_GRUPOS159)){
  const d=driveCorrDiff159(db[key],candidate[key]);
  if(!d.changed.length&&!d.added.length&&!d.removed.length)continue;
  any=true;
  const partes=[];
  if(d.added.length)partes.push(d.added.length+' nuevo'+(d.added.length===1?'':'s'));
  if(d.changed.length)partes.push(d.changed.length+' cambiado'+(d.changed.length===1?'':'s'));
  if(d.removed.length)partes.push(d.removed.length+' quitado'+(d.removed.length===1?'':'s'));
  if(d.removed.length)lowers=true;
  lines.push(DRIVE_CORR_GRUPOS159[key]+': '+partes.join(', '));
  for(const c of d.changed.slice(0,5))lines.push('• '+((c.after&&(c.after.name||c.after.code))||displayDate((c.after&&c.after.date)||'')||'Registro')+': '+driveCorrCambios159(c.before,c.after));
  for(const r of d.added.slice(0,5))lines.push('• Se agregará: '+((r&&(r.name||r.code))||displayDate((r&&r.date)||'')||'Registro'));
  for(const r of d.removed.slice(0,5))lines.push('• Se quitará: '+((r&&(r.name||r.code))||displayDate((r&&r.date)||'')||'Registro'));
 }
 const groups=new Set(Object.keys(DRIVE_CORR_GRUPOS159));
 const extra=[...new Set([...Object.keys(db),...Object.keys(candidate)])].filter(k=>k!=='moves'&&k!=='schema'&&k!=='correctionLog'&&!groups.has(k)&&JSON.stringify(driveCanonical146(db[k]))!==JSON.stringify(driveCanonical146(candidate[k])));
 if(extra.length){any=true;lines.push('Otros datos: '+extra.map(k=>DRIVE_CORR_LABELS159[k]||k).join(', '));}
 if(!any)return {changed:false,text:''};
 const prev=db;let after;
 try{db=candidate;after={inicio:stock('inicio'),engorde:stock('engorde'),usoEngorde:stockForAuto('engorde',Date.now()),usoInicio:stockForAuto('inicio',Date.now()),cross:crossLotBalances()};}finally{db=prev;}
 const antes={inicio:stock('inicio'),engorde:stock('engorde'),usoEngorde:stockForAuto('engorde',Date.now()),usoInicio:stockForAuto('inicio',Date.now()),cross:crossLotBalances()};
 const res=[];
 if(Math.round(antes.inicio*1000)!==Math.round(after.inicio*1000))res.push('Iniciación disponible: '+gramText(Math.round(antes.inicio*1000))+' → '+gramText(Math.round(after.inicio*1000)));
 if(Math.round(antes.engorde*1000)!==Math.round(after.engorde*1000))res.push('Engorde disponible: '+gramText(Math.round(antes.engorde*1000))+' → '+gramText(Math.round(after.engorde*1000)));
 if(Math.round(antes.usoEngorde)!==Math.round(after.usoEngorde)&&antes.usoEngorde<0&&after.usoEngorde>=0)res.push('Engorde en uso: '+gramText(Math.round(antes.usoEngorde))+' → '+gramText(Math.round(after.usoEngorde)));
 if(Math.round(antes.usoInicio)!==Math.round(after.usoInicio)&&antes.usoInicio<0&&after.usoInicio>=0)res.push('Iniciación en uso: '+gramText(Math.round(antes.usoInicio))+' → '+gramText(Math.round(after.usoInicio)));
 const ct=rows=>rows.length?rows.map(x=>(lot(x.debtor)?.name||'Lote')+' debe a '+(lot(x.creditor)?.name||'Lote')+' '+money(x.cents/100)).join('; '):'Sin compensaciones pendientes';
 if(ct(antes.cross)!==ct(after.cross))res.push('Compensación entre lotes: '+ct(antes.cross)+' → '+ct(after.cross));
 let text='El archivo de Drive trae estos cambios para tus datos:\n\n'+lines.join('\n');
 if(res.length)text+='\n\nResultado en la app:\n• '+res.join('\n• ');
 const desf=driveCorrCuadres159(candidate);
 if(desf)text+='\n\nAdvertencia: el archivo trae '+desf+' cuadre(s) desfasado(s); después de aplicarlo podrás recalcularlos en Inventario.';
 if(lowers)text+='\n\nATENCIÓN · El archivo de Drive trae menos registros que el celular. Si cancelas no se cambia nada.';
 text+='\n\nSe guarda una copia para deshacer el cambio. ¿Aplicar los datos del archivo de Drive?';
 return {changed:true,text,lowers};
}
let driveCopia160=false;
function driveEnviarYConfirmar160(delay=900){try{const payload=driveSyncPayload();FincaAndroid.syncDriveData(payload);scheduleDriveVerify146(payload,delay);driveCopia160=true;return true}catch(e){driveCopia160=false;return false}}
async function revisarCorreccionDrive159(raw,baseline){
 let obj;try{obj=JSON.parse(raw);}catch(e){throw Error('El archivo de Drive no es un respaldo válido: no se pudo leer su contenido.');}
 const candidate=driveCorrCandidato159(obj);
 if(driveCorrIguales159(db,candidate)){
  if(window.FincaAndroid&&typeof FincaAndroid.acknowledgeDriveSync==='function')FincaAndroid.acknowledgeDriveSync();
  setDriveStatus146(null);
  driveCopia160=false;
  driveEnviarYConfirmar160();
  alert('Los datos del archivo de Drive ya son los mismos que tienes en el celular. La app quedó conectada a ese archivo y le escribió el estado actual. No hay cambios que aplicar.');
  try{render()}catch(e){}
  return true;
 }
 const pv=driveCorrPreview159(candidate);
 if(typeof p2Confirmar154!=='function')throw Error('Esta versión de la aplicación no incluye la vista previa de correcciones.');
 if(!await p2Confirmar154(pv.text,pv.lowers?'Revisar corrección · el archivo tiene menos registros':'Actualizar datos desde Drive'))return false;
 const stored=localStorage.getItem(KEY);
 if(baseline===undefined)baseline=stored;
 if(stored!==baseline)throw Error('Los registros cambiaron mientras se revisaba el archivo. Vuelve a intentar.');
 const previous=db,priorUndo=localStorage.getItem(KEY+'_undo137'),priorProof=localStorage.getItem(KEY+'_proof138');
 const base=stored===null?JSON.stringify(previous):stored;
 let committing=false;
 try{
  localStorage.setItem(KEY+'_undo137',base);
  committing=true;
  db=candidate;
  localStorage.setItem(KEY,JSON.stringify(db));
  autoFeedToday();
  const after=localStorage.getItem(KEY);
  txAssert136(after===JSON.stringify(db),'No se pudo comprobar la copia actualizada.');
  localStorage.setItem(KEY+'_proof138',JSON.stringify({before:check138(base),after}));
  txAssert136(localStorage.getItem(KEY+'_proof138')!==null,'Falta espacio para deshacer la actualización.');
  if(window.FincaAndroid&&typeof FincaAndroid.acknowledgeDriveSync==='function')FincaAndroid.acknowledgeDriveSync();
  setDriveStatus146(null);
  driveCopia160=false;
  driveEnviarYConfirmar160();
  syncHomeIcon(false);render();
  alert('Datos actualizados desde Drive. El archivo quedó conectado y con el estado actual escrito. Puedes deshacerlo antes del siguiente cambio.');
  return true;
 }catch(err){
  if(committing){
   db=previous;
   try{
    if(localStorage.getItem(KEY)!==stored){if(stored===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,stored);}
    if(localStorage.getItem(KEY+'_undo137')!==priorUndo){if(priorUndo===null)localStorage.removeItem(KEY+'_undo137');else localStorage.setItem(KEY+'_undo137',priorUndo);}
    if(localStorage.getItem(KEY+'_proof138')!==priorProof){if(priorProof===null)localStorage.removeItem(KEY+'_proof138');else localStorage.setItem(KEY+'_proof138',priorProof);}
   }catch(e2){}
   try{render()}catch(e2){}
  }
  throw err;
 }
}
async function driveElegirYRevisar160(baseline,avisarCancelado){
 let raw='',picked=false,ok=false;
 try{
  try{raw=await readDriveSyncAsync146(true);picked=!!FincaAndroid.isDriveSyncConnected?.();}
  catch(e){const msg=String(e&&e.message||e);if(/No se seleccionó/.test(msg)){if(avisarCancelado)alert('No se eligió archivo. No se cambió nada.');return {ok:false,cancelado:true};}throw e;}
  if(!picked){if(avisarCancelado)alert('No se eligió archivo. No se cambió nada.');return {ok:false,cancelado:true};}
  if(!raw.trim())throw Error('El archivo elegido no contiene datos.');
  ok=await revisarCorreccionDrive159(raw,baseline);
  if(!ok){
   try{FincaAndroid.disconnectDriveSync();}catch(e){}
   setDriveStatus146(null);render();
   alert('No se aplicó la corrección. Drive quedó desconectado para no reemplazar el archivo elegido con los datos del celular.');
  }
  return {ok,cancelado:false};
 }catch(e){
  alert('No se pudo usar el archivo elegido: '+(e&&e.message||e));
  if(picked){try{FincaAndroid.disconnectDriveSync();}catch(e2){}setDriveStatus146(null);try{render()}catch(e2){}}
  return {ok:false,cancelado:false};
 }
}
async function actualizarDatosDrive159(){
 if(driveSyncApplying)return;
 if(!window.FincaAndroid)return alert('La copia en Drive solo funciona en la app del celular.');
 if(!FincaAndroid.isDriveSyncConnected?.())return await elegirArchivoCorrecciones159();
 clearTimeout(driveSyncTimer);
 if(loadError136)return alert('No se pudo leer los datos guardados y no se cambió nada.');
 const before=localStorage.getItem(KEY);
 driveSyncApplying=true;let ok=false,saltarVerificar=false;
 try{
  let raw='',fallo='';
  try{raw=await readDriveSyncAsync146();if(!raw.trim())fallo='El archivo conectado no contiene datos.';}
  catch(e){fallo=String(e&&e.message||e)||'No se pudo leer el archivo de Drive.';}
  if(fallo){
   /* 1.60.0 · ante cualquier fallo al leer el archivo conectado (borrado, sin permiso, vacío, red u otro)
      se abre de una el selector de correcciones; si se cancela, no se cambia nada. */
   const r=await driveElegirYRevisar160(before,true);
   ok=r.ok;saltarVerificar=true;
   return;
  }
  if(before!==localStorage.getItem(KEY))throw Error('Los registros cambiaron durante la lectura. Vuelve a intentar.');
  ok=await revisarCorreccionDrive159(raw,before);
 }catch(e){alert('No se pudo actualizar desde Drive: '+(e&&e.message||e));}
 finally{driveSyncApplying=false;if(ok){if(!driveCopia160)queueDriveSync(100);}else if(!loadError136&&!saltarVerificar){try{scheduleDriveVerify146(driveSyncPayload())}catch(e){}}}
}
async function elegirArchivoCorrecciones159(){
 if(driveSyncApplying)return;
 if(!window.FincaAndroid)return alert('La copia en Drive solo funciona en la app del celular.');
 if(typeof FincaAndroid.repairDriveSyncAsync!=='function')return alert('Esta versión de la aplicación no incluye elegir archivos de Drive.');
 clearTimeout(driveSyncTimer);
 const baseline=localStorage.getItem(KEY);
 driveSyncApplying=true;let ok=false;
 try{const r=await driveElegirYRevisar160(baseline,false);ok=r.ok;}
 finally{driveSyncApplying=false;if(ok&&!driveCopia160)queueDriveSync(100);}
}
function driveSyncCard(){if(!window.FincaAndroid||typeof FincaAndroid.isDriveSyncConnected!=='function')return '';const connected=FincaAndroid.isDriveSyncConnected(),conflict=connected&&FincaAndroid.hasDriveSyncConflict(),st=driveStatus146(),fmt=t=>{try{return new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',dateStyle:'short',timeStyle:'short'}).format(new Date(t))}catch(e){return ''}};let msg,extra='';if(conflict){msg='Drive tiene cambios pendientes. La app los protegió y no los reemplazó. Pulsa «Actualizar datos desde Drive» para revisar la corrección o conserva los registros del celular.'}else if(connected){msg='Conectado. La app actualiza el mismo archivo cuando guarda registros.';if(st&&st.ok)extra='<p class="hint">Última copia confirmada en Drive: '+safe(fmt(st.at))+'</p>';else if(st&&!st.ok)extra='<p class="status-warn">'+(st.reason==='sinConexion'?'El archivo de Drive no está conectado.':st.reason==='conflicto'?'El archivo de Drive tiene cambios pendientes.':st.reason==='sinCambios'?'La última actualización no llegó al archivo de Drive. Pulsa «Actualizar datos desde Drive» para revisar la corrección o conserva los datos del celular.':'No se pudo confirmar la última copia en Drive: '+safe(st.detail||'sin detalle')+'.')+'</p>'}else msg='Conecta una vez y elige Google Drive para mantener un solo archivo actualizado.';const actions=connected?'<button class="btn" type="button" onclick="actualizarDatosDrive159()">Actualizar datos desde Drive</button>'+(conflict?'<button class="btn secondary" type="button" onclick="keepLocalDriveData()">Conservar datos del celular</button>':'')+'<button class="btn secondary" type="button" onclick="elegirArchivoCorrecciones159()">Elegir archivo de correcciones en Drive</button><button class="btn secondary" type="button" onclick="driveCheckNow146()">Reenviar copia y comprobar</button><button class="btn secondary" type="button" onclick="driveReconnectSync()">Elegir otro archivo de Drive</button><button class="btn secondary" type="button" onclick="disconnectDriveSync()">Desconectar</button>':'<button class="btn" type="button" onclick="connectDriveSync()">Conectar Drive</button><button class="btn secondary" type="button" onclick="actualizarDatosDrive159()">Actualizar datos desde Drive</button><button class="btn secondary" type="button" onclick="driveReconnectSync()">Elegir el archivo que ya está en Drive</button>';return `<div class="card section"><h2>Sincronización con Drive</h2><p>${msg}</p>${extra}<div class="actions">${actions}</div><p class="hint">Se conserva tu base local. La app solo escribe en el archivo que selecciones. Para cargar una corrección preparada por Spark, el archivo de correcciones es Finca_San_Nicolas_datos.json dentro de la carpeta «Finca San Nicolás» de Drive: la primera vez elígelo con «Elegir archivo de correcciones en Drive»; después basta con «Actualizar datos desde Drive». Se acepta cualquier archivo cuyo nombre empiece por Finca_San_Nicolas_datos (por ejemplo «Finca_San_Nicolas_datos(1).json»).</p></div>`}
