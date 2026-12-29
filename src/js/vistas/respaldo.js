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
function queueDriveSync(delay=1200){if(!window.FincaAndroid||typeof FincaAndroid.syncDriveData!=='function'||loadError136||driveSyncApplying)return;clearTimeout(driveSyncTimer);driveSyncTimer=setTimeout(()=>{try{FincaAndroid.syncDriveData(driveSyncPayload())}catch(e){console.error('No se pudo iniciar la sincronización con Drive',e)}},delay)}
function connectDriveSync(){if(!window.FincaAndroid)return alert('La copia en Drive solo funciona en la app del celular.');if(loadError136)return alert('No se pudo leer los datos guardados y no se cambió nada. Descarga los datos originales o recupera tu última copia.');try{FincaAndroid.connectDriveSync(driveSyncPayload())}catch(e){alert('No se pudo conectar Drive: '+e.message)}}
function driveSyncConnected(){queueDriveSync(100);render()}
function disconnectDriveSync(){if(!window.FincaAndroid)return;FincaAndroid.disconnectDriveSync();render()}
async function applyDriveSync(){if(driveSyncApplying)return;clearTimeout(driveSyncTimer);if(!window.FincaAndroid||!FincaAndroid.isDriveSyncConnected())return alert('Primero conecta el archivo de Drive');const before=localStorage.getItem(KEY);let changed=false;driveSyncApplying=true;try{let raw;try{raw=await readDriveSyncAsync146()}catch(e){const message=String(e?.message||e);if(!/FileNotFoundException|perdió el permiso/.test(message))throw e;raw=await readDriveSyncAsync146(true)}if(!raw.trim())throw Error('El archivo conectado no contiene datos.');
const file=new File([raw],'Finca_San_Nicolas_datos.json',{type:'application/json'});if(before!==localStorage.getItem(KEY))throw Error('Los registros cambiaron durante la lectura. Revisa la corrección de nuevo.');
if(!await importData({target:{files:[file]}},async()=>{if(await readDriveSyncAsync146()!==raw)throw Error('La copia en Drive cambió. Vuelve a revisar la versión más reciente.')}))return;
FincaAndroid.acknowledgeDriveSync();changed=localStorage.getItem(KEY)!==before}catch(e){alert('No se pudo sincronizar Drive: '+(e?.message||String(e)))}finally{driveSyncApplying=false;if(changed)queueDriveSync(100)}}
async function keepLocalDriveData(){if(!(await p2Confirmar154('¿Conservar los registros de este celular y reemplazar el archivo modificado de Drive?')))return;try{FincaAndroid.keepLocalDriveSync(driveSyncPayload());render()}catch(e){alert('No se pudo resolver la sincronización: '+e.message)}}
function driveSyncCard(){if(!window.FincaAndroid||typeof FincaAndroid.isDriveSyncConnected!=='function')return '';const connected=FincaAndroid.isDriveSyncConnected(),conflict=connected&&FincaAndroid.hasDriveSyncConflict();return `<div class="card section"><h2>Sincronización con Drive</h2><p>${conflict?'Drive tiene cambios pendientes. La app los protegió y no los reemplazó. Revisa la corrección o conserva los registros del celular.':connected?'Conectado. La app actualiza el mismo archivo cuando guarda registros.':'Conecta una vez y elige Google Drive para mantener un solo archivo actualizado.'}</p><div class="actions">${connected?'<button class="btn secondary" type="button" onclick="applyDriveSync()">Revisar corrección recibida</button>'+(conflict?'<button class="btn secondary" type="button" onclick="keepLocalDriveData()">Conservar datos del celular</button>':'')+'<button class="btn secondary" type="button" onclick="disconnectDriveSync()">Desconectar</button>':'<button class="btn" type="button" onclick="connectDriveSync()">Conectar Drive</button>'}</div><p class="hint">Se conserva tu base local. La app solo escribe en el archivo que selecciones.</p></div>`}