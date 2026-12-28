function exportData(){if(loadError136)return exportUnreadable136();autoFeedToday();const config=fincaCoords();const data={...db,...(config.custom?{fincaLocation:{lat:config.lat,lon:config.lon}}:{})};if(window.FincaAndroid){FincaAndroid.exportFile('respaldo-avicola-'+date()+'.json','application/json',JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data},null,2));return}let b=new Blob([JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data},null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='respaldo-avicola-'+date()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}function validateBackupIntegrity(c){
 const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&treatmentEnd(d,1)===d;
 for(const name of [...Object.keys(defaults).filter(k=>Array.isArray(defaults[k])), 'internalSettlements']){const rows=c[name]||[],ids=rows.map(x=>x.id);if(ids.some(x=>typeof x!=='string'||!x.trim())||new Set(ids).size!==ids.length)throw Error('Identificadores ausentes o duplicados en '+name);}
 const lots=new Set(c.lots.map(x=>x.id)),birds=new Set(c.birds.map(x=>x.id)),clients=new Set(c.clients.map(x=>x.id));
 if(c.lots.some(l=>!validDay(l.arrival)||!validDay(l.birth)||l.birth>l.arrival||l.arrival>date()||!Number.isSafeInteger(l.initial)||l.initial<=0))throw Error('Lote inválido');
 for(const m of c.moves){if(!validDay(m.date)||m.date>date()||!Number.isFinite(m.qty)||m.qty<0||m.lot&&!lots.has(m.lot)||m.to&&!lots.has(m.to)||(['muerte','beneficio','traslado'].includes(m.type)&&(!m.lot||!Number.isSafeInteger(m.qty)||m.qty<=0)))throw Error('Movimiento inválido o futuro');if(m.receivedAt!==undefined&&(m.type!=='compra'||!Number.isFinite(Date.parse(m.receivedAt))||Date.parse(m.receivedAt)>Date.now()||bogotaClock(new Date(m.receivedAt)).day!==m.date))throw Error('Hora de recepción inválida');if(m.type==='conciliacion'&&(!['inicio','engorde'].includes(m.item)||![-1,1].includes(m.direction)||!Number.isFinite(Date.parse(m.countedAt))||Date.parse(m.countedAt)>Date.now()||bogotaClock(new Date(m.countedAt)).day!==m.date||!Number.isSafeInteger(m.physicalGrams)||m.physicalGrams<0||!Number.isSafeInteger(m.priorGrams)||Math.round(m.qty*1000)*m.direction!==m.physicalGrams-m.priorGrams))throw Error('Reajuste físico inválido');if(m.type==='alimentacion'&&m.mealRecords){const rows=Object.entries(m.mealRecords);if(!m.lot||typeof m.mealRecords!=='object'||Array.isArray(m.mealRecords)||rows.some(([i,r])=>!/^([0-3])$/.test(i)||!r||!Number.isSafeInteger(r.grams)||r.grams<0||![6,11,15,17,19].includes(r.hour))||rows.reduce((n,[,r])=>n+r.grams,0)!==Math.round(m.qty*1000))throw Error('Raciones inconsistentes: revisa lote, horario y cantidad');}}
 const purchases=new Set(c.moves.filter(m=>m.type==='compra').map(m=>m.id)),sales=new Set(c.sales.map(s=>s.id));if(c.payments.some(p=>p.purchase&&!purchases.has(p.purchase)||p.sale&&!sales.has(p.sale)))throw Error('Pago sin compra o venta vinculada. Revisa el respaldo antes de restaurar.');
 const keys=c.moves.filter(m=>m.type==='alimentacion').map(m=>m.lot+'|'+m.date);if(new Set(keys).size!==keys.length)throw Error('Consumos diarios duplicados');
 const codes=c.birds.map(b=>b.code);if(new Set(codes).size!==codes.length||c.birds.some(b=>!lots.has(b.lot)||!validDay(b.date)||!Number.isFinite(grams(b))||grams(b)<=0))throw Error('Aves beneficiadas inválidas');
 for(const x of [...c.sales,...c.reservations,...c.exchanges,...c.household])if((x.birds|| (x.bird?[x.bird]:[])).some(b=>!birds.has(b))||x.client&&!clients.has(x.client))throw Error('Operación sin registros vinculados');
 txSemantic136(c);
 const cfg=c.fincaLocation;if(cfg&&(!Number.isFinite(cfg.lat)||!Number.isFinite(cfg.lon)||Math.abs(cfg.lat)>90||Math.abs(cfg.lon)>180))throw Error('Coordenadas inválidas');
 for(const l of c.lots){if(l.feedOverrides&&(typeof l.feedOverrides!=='object'||Array.isArray(l.feedOverrides)||Object.entries(l.feedOverrides).some(([d,slots])=>!validDay(d)||!slots||typeof slots!=='object'||Array.isArray(slots)||Object.entries(slots).some(([i,g])=>!/^([0-3])$/.test(i)||!Number.isSafeInteger(g)||g<0))))throw Error('Ajustes de ración inválidos');if(l.feedPauses&&(!Array.isArray(l.feedPauses)||l.feedPauses.some(p=>!Number.isFinite(Date.parse(p.start))||p.end&&(!Number.isFinite(Date.parse(p.end))||Date.parse(p.end)<Date.parse(p.start)))))throw Error('Pausas inválidas');}
}
async function importData(e,verifySource,verified148=false){
 const file=e.target.files[0];
 if(!file)return;
 let previous,stored,committing=false,priorUndo137,priorProof138;
 try{
  const initial137=localStorage.getItem(KEY);const obj=JSON.parse(await file.text());
  if(!['avicola_v1','avicola_v2','avicola_v3'].includes(obj.format)||!obj.data||typeof obj.data!=='object'||Array.isArray(obj.data))throw Error('Archivo incompatible');
  const core=obj.format==='avicola_v3'?Object.keys(defaults):obj.format==='avicola_v2'?['lots','moves','payments','clients','birds','sales']:['lots','moves','payments'];
  if(core.some(key=>!Object.hasOwn(obj.data,key)))throw Error('Respaldo incompleto: faltan registros obligatorios');
  const candidate={...structuredClone(defaults),...obj.data};validateExtension(candidate);
  for(const [key,initial] of Object.entries(defaults)){
   const value=candidate[key];
   if(Array.isArray(initial)){
    if(!Array.isArray(value)||value.some(item=>!item||typeof item!=='object'||Array.isArray(item)))throw Error('Registros inválidos en '+key);
   }else if(typeof value!=='number'||!Number.isFinite(value))throw Error('Saldo inválido en '+key);
  }
  if(candidate.sales.some(s=>!Number.isFinite(s.total)||(s.birds!==undefined&&!Array.isArray(s.birds)))||
     candidate.reservations.some(r=>!Array.isArray(r.birds))||
     candidate.approvedClosings.some(c=>!Array.isArray(c.parts)||c.parts.length!==5||c.parts.some(x=>!Number.isFinite(x))))throw Error('Registros comerciales inválidos');
  if(verified148&&(!verifySource||initial137!==localStorage.getItem(KEY)))throw Error("La base cambió durante la lectura");txRestoreCheck136(candidate);if(!verified148&&!(await preview137(candidate)))return;
  if(typeof verifySource==='function')await verifySource();
  const raw137=JSON.stringify(db);priorUndo137=localStorage.getItem(KEY+"_undo137");
  if(localStorage.getItem(KEY)!==initial137)throw Error('Hubo cambios mientras se leía el archivo. Selecciónalo de nuevo.');
  priorProof138=localStorage.getItem(KEY+'_proof138');
  previous=db;stored=initial137;committing=true;
  localStorage.setItem(KEY+'_undo137',raw137);
  txAssert136(localStorage.getItem(KEY+'_undo137')===raw137,'No hay espacio para la copia anterior.');
  db=candidate;txCommit136();autoFeedToday();
  const after=localStorage.getItem(KEY);
  txAssert136(after===JSON.stringify(db),'No se pudo comprobar la copia restaurada.');
  const proof=JSON.stringify({before:check138(raw137),after});
  localStorage.setItem(KEY+'_proof138',proof);
  txAssert136(localStorage.getItem(KEY+'_proof138')===proof,'Falta espacio para deshacer la restauración.');
  render();syncHomeIcon(false);if(verified148)alert('Corrección de alimentación recibida y guardada. Puedes deshacerla antes del siguiente cambio.');else alert('Restauración completada. Puedes deshacerla antes del siguiente cambio.');return true;
 }catch(err){
  if(committing){
   db=previous;
   try{
    if(localStorage.getItem(KEY)!==stored){if(stored===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,stored)}
    if(localStorage.getItem(KEY+'_proof138')!==priorProof138){if(priorProof138===null)localStorage.removeItem(KEY+'_proof138');else localStorage.setItem(KEY+'_proof138',priorProof138)}
    if(localStorage.getItem(KEY+'_undo137')===priorUndo137){}else if(priorUndo137===null)localStorage.removeItem(KEY+'_undo137');else localStorage.setItem(KEY+'_undo137',priorUndo137)
   }catch{alert('Revisa la copia de recuperación antes de continuar.')}
   try{render()}catch{}
  }
  alert('No se pudo restaurar: '+err.message);
 }
}
// 1.11 candidata: proyección de raciones y registros sin mutación automática.