/* Finca San Nicolás · correcciones antiguas de una finca concreta (1.33 / 1.35 y
   reconstrucción del lote de noviembre). SACADO DEL CÓDIGO DE LA APP en la 1.54.0
   como parte de P2-3: la app ya no lleva estos datos ni las funciones migrate133,
   migrate135 ni rebuildLegacyNovemberLot.

   QUÉ ES: el payload cifrado y las reglas que aplicaban correcciones puntuales a
   los registros de la finca San Nicolás (entrega del 15/11, compra del 10/12,
   reconstrucción del lote 01). Solo se aplicaba una vez y quedaba marcado con
   appliedDelivery133 / noTransferCorrection133 / feedPurchaseCorrection135 /
   feedRebuilds, que los datos de Juan ya tienen puestos; por eso quitarlo del
   código no cambia ningún registro guardado.

   CÓMO SE USA (solo si algún día hay que recuperar una copia anterior a esas
   correcciones): abrir la app en el mismo origen (o la consola del navegador con
   la app abierta y una copia cargada), pegar este archivo y llamar a
   migrate133(), migrate135() o rebuildLegacyNovemberLot() según falte cada marca.
   Contiene datos privados de la finca: no publicar fuera de este repositorio
   privado ni cargarlo en la app.
*/
function correctNoTransfer133(obj){const l=db.lots.find(x=>x.name.toLowerCase()===obj.transition.lot.toLowerCase()),other=db.lots.find(x=>x.arrival===obj.transition.day&&x.id!==l?.id);if(!l||!other)return false;const rows=db.moves.filter(x=>x.type==='traslado'&&x.date===obj.transition.day&&x.lot===l.id&&x.to===other.id&&!x.returnOf);if(!rows.length)return false;if(rows.length!==1||rows[0].qty!==1)throw Error('Existe un traslado diferente al que se autorizó corregir.');return cancelWrongTransfer133(rows[0].id);}

function applyDelivery133(obj){
 const t=obj.transition,day=t.day,at=Date.parse(day+'T'+String(t.hour).padStart(2,'0')+':00:00-05:00');
 const l=db.lots.find(x=>x.name.toLowerCase()===t.lot.toLowerCase());if(!l||date()<day||Date.now()<at)throw Error('Recepción o lote no disponible');
 const eng=db.moves.filter(m=>m.type==='compra'&&m.item===t.item&&m.date===day&&m.qty===t.qty&&m.cost===t.cost);
 if(eng.length!==1||!eng[0].receivedAt||receiptTimestamp(eng[0])>at)throw Error('Revisar recepción de engorde');
 const p=eng[0];cashLocked(day);
 const starter=obj.credit[0],rows=db.moves.filter(m=>m.type==='compra'&&m.item===starter.item&&m.date===day&&m.qty===starter.qty&&m.cost===starter.cost);
 if(rows.length>1)throw Error('Más de una compra de iniciación coincide');
 if(!rows.length)db.moves.push({id:id(),type:'compra',item:starter.item,qty:starter.qty,cost:starter.cost,date:day,receivedAt:p.receivedAt,packageInfo:{grams:starter.qty*1000,count:1,opened:[]},description:'Compra de iniciación',method:'credito'});
 const before=structuredClone(db);
 if(p.packageInfo){if(p.packageInfo.opened.length===0)p.packageInfo.opened.push(new Date(at).toISOString());else if(Date.parse(p.packageInfo.opened[0])>at){p.packageInfo.opened[0]=new Date(at).toISOString();if(p.packageInfo.estimatedOpenings)p.packageInfo.estimatedOpenings=p.packageInfo.estimatedOpenings.filter(x=>p.packageInfo.opened.includes(x));}}
 else p.packageInfo={grams:t.qty*1000,count:1,opened:[new Date(at).toISOString()]};
 for(const x of db.feedSubstitutions||[]){if(x.lot===l.id&&Date.parse(x.start)<=at&&(!x.end||Date.parse(x.end)>at))x.end=new Date(at).toISOString();}
 const age=ageOn(l,day),i=feedHours(age).indexOf(t.hour),m=existingLog(l.id,day),r=m?.mealRecords?.[i];
 if(i<0)throw Error('Horario de engorde no identificado');
 if(r&&r.item==='inicio'&&r.grams>0){if(!r.automatic||r.correctedAt||r.source==='ajuste-programado')throw Error('Ración ya ajustada: revisar producto físico');if(lastStockCount('inicio')>=at||lastStockCount('engorde')>=at)throw Error('Hay pesaje posterior al suministro');r.item='engorde';(db.correctionLog??=[]).push({kind:'feed-product',at:new Date().toISOString(),move:m.id,slot:i,before:'inicio',after:'engorde'});}
 validateMovementChanges(before,db);
}
function applyAuthorized133(obj){if(db.appliedDelivery133&&db.noTransferCorrection133)return false;return transaction132(()=>{if(!db.appliedDelivery133){applyDelivery133(obj);purchaseMerge132(obj);db.appliedDelivery133=true;}if(!db.noTransferCorrection133){correctNoTransfer133(obj);db.noTransferCorrection133=true;}return true;});}
async function migrate133(){if(db.appliedDelivery133&&db.noTransferCorrection133||db.lots.length<2)return;const bytes=Uint8Array.from(atob('qltL/wpQ1SmjEicQC9ejtAIus+O02XZFQ8TkGOGrSESFx1q0XkqANbQKaFJF+GBQLgHVocssCLELdKBaNOuPvZiISG/Wg8hY/fKq9/JqrzG8V48c2GNEdj0wwqPaYNAlnbFjXvMn6INtJjvH9H6bCleOxnopOPVmhRO6Tc7fBCIPtkApOFKXiqsjZHNOzMHURi5ff4q7dOqXqLGZGUQBJpYPc9QABjYnK8WrHpzL+1OjZgf6D2krijeLaJSOquzD1SIl1lD30040W61Yrv08p8HLjAMpq8576EBGEmX/RXtCg4WY9SbjCRbSs81sYR1ZIgm65rkoG1nLFbJpkONtvZsjnvMOWxZzZRABd7bmqZ4a7sBNKVBNK/uvfPuXC8Iv1lYoAqPa1RMQ1qWCT5sNpyRCtjY4enH26uNl9/Ud/D4zOW3H0jhkhoQEujL1HGF6npDgVKBmJ8ONM4AqMPggvB+kDWJm5Jl6omxlUV451mbGGBI96RARMZ9N13YtF4xsoqqr4FrGmUIpSh340rOVr7nOXpW89CP0vy+ZoktB2F4FH1CMGTMjVyOGF1R841nic5iaNa0ht3KUZuYjWxIrAr0iQnak8xLDC4U7oXlJ4WaynfDPIl/BAnBO4BL3Cl3b2ZclJJMeJclz/Kt7AXMGiDbBzfeKXL+ilgsvo18Lp/18zeFMq6QN1A/76sO/xoxTOcSMZA2wIVXLQi7pTTKA2xPDx9TLKZPBxxk0GpyG1YginD1LftyYadzFISd9NumTjOSs7e9Qmhz6EylhBvjhQBRiN8oYNUdxWExinPcxb6Izd+mfuFGyz28ZRZn5A3U7+DIc9Z8ApNRLp6SMy5CCQRQclImUEgV+bhxTH6YOVJp964DwpJUtAIj8oyU2fcFoWGyeSGqjJ7/y4M9Ze1ilsBaiV+Lgjp+PnHq6gz0WAehM7Qrz236gFtwUBew7ZBIl5fTFQusiRtk9A5q6G5TqiNtlMV1EkhTs2Sdf1AZfuz1rTcGGwZellg1Qf7UPDd1f5ZBe2v2igTbQU8TEcfGoUsQlH9D0OrkfBZ1cUIl/ZklteXUfXhi0VgfeJ4V+dRWsjlFOyHNLf2O9Sfsz9Y4yDZ9oNrfx41dfzfjcxKVwavbNxgPJWt9RsSW8JU/8O0UZJOMl2Ouq7sVwjLl2vCmY4ezYHRILjZrKy8iCrd6v6EabA1qKYsgIPicffGvsf6ahhHSiz4CPKmIhcNaPZBe2pGxXuIyd6YvScYAJbQ=='),c=>c.charCodeAt(0));let obj=null;for(const a of db.lots)for(const b of db.lots){if(a===b)continue;try{const k=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('finca-1.33:'+a.id+':'+b.id));const key=await crypto.subtle.importKey('raw',k,'AES-GCM',false,['decrypt']);obj=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},key,bytes.slice(12))));break;}catch(e){if(!crypto.subtle){migrationNotice133='No se pudo aplicar la actualización de registros de forma segura.';return;}}if(obj)break;}if(!obj)return;try{applyAuthorized133(obj);}catch(e){migrationNotice133=e.message;}}

async function migrate135(){
 if(db.feedPurchaseCorrection135)return;
 try{const target='b6c3fdacf653c105c660013b16ca8fffb189fa822c14e79defed395c5d8c4baa';for(const m of db.moves){if(m.type!=='compra'||m.item!=='inicio'||m.date!=='2026-12-10'||m.qty!==40||m.cost!==95000||m.method!=='credito'||m.packageInfo?.opened?.length||db.payments.some(p=>p.purchase===m.id))continue;const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(m.id))),x=>x.toString(16).padStart(2,'0')).join('');if(hash!==target)continue;
  transaction132(()=>{const before=structuredClone(db);m.item='engorde';if(m.allocations?.length)m.allocations=m.allocations.map(a=>({...a,item:'engorde'}));validateMovementChanges(before,db);(db.correctionLog??=[]).push({kind:'feed-purchase-product',key:m.id,at:new Date().toISOString(),before:'inicio',after:'engorde'});db.feedPurchaseCorrection135=true;});return;
 }}catch(e){migrationNotice133='Compra de alimento pendiente de revisión: '+e.message;}
}

async function rebuildLegacyNovemberLot(){
 const cutoff=Math.min(Date.now(),Date.parse('2026-11-24T18:47:00-05:00'));
 if(cutoff<Date.parse('2026-11-15T06:00:00-05:00'))return;
 const candidates=db.lots.filter(l=>l.arrival==='2026-11-15'&&ageOn(l,l.arrival)===5&&Number(l.initial)===40&&/^lot[- ]?0*1$/i.test(l.name||''));
 if(candidates.length!==1)return;
 const l=candidates[0];if(!globalThis.crypto?.subtle)return;const fingerprint=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('finca-legacy-nov24:'+l.id))),x=>x.toString(16).padStart(2,'0')).join('');if(fingerprint!=="e6faf91e1f09a85c3dfcc89cb542b19d84e61a3a40b1c401b002a98265aab723")return;if((db.feedRebuilds||[]).some(x=>x.lot===l.id&&x.key==='nov24-ross-v1'))return;
 const old=structuredClone(db), originals=[],generated=[];let retained=0;
 try{
  for(let d=5;d<=14;d++){
   const day=dayAt(l,d);if(day>date())break;
   const logs=db.moves.filter(m=>m.type==='alimentacion'&&m.lot===l.id&&m.date===day);
   // Preserve actual per-meal entries and explicit manual corrections. Reconstruct old automatic/day-only records only.
   if(logs.some(m=>m.mealRecords||(!m.automatic&&m.updatedAt))){retained++;continue;}
   const changes=db.moves.filter(m=>m.date<day&&((m.lot===l.id&&['muerte','beneficio','traslado'].includes(m.type))||(m.type==='traslado'&&m.to===l.id)));
   const count=Math.max(0,Number(l.initial)-changes.reduce((n,m)=>n+(m.type==='traslado'&&m.to===l.id?-Number(m.qty):Number(m.qty)),0));
   if(db.moves.some(m=>m.date===day&&((m.lot===l.id&&['muerte','beneficio','traslado'].includes(m.type))||(m.type==='traslado'&&m.to===l.id))))throw Error('Existe una variación de aves en el día; no se ha reconstruido automáticamente.');
   const portions=feedPortions(d,count),hs=feedHours(d),slots=receiptSlots(l,day,d),records={};
   for(const i of slots){const hour=hs[i],clock=String(hour).padStart(2,'0')+':00';const at=day+'T'+(day===l.arrival&&l.arrivalTime&&i===slots[0]&&l.arrivalTime>clock?l.arrivalTime:clock)+':00-05:00';if(Date.parse(at)>cutoff)continue;records[i]={hour,grams:portions[i],estimated:true,source:'ross-reconstruction'};}
   if(!Object.keys(records).length)continue;
   const qty=Object.values(records).reduce((n,r)=>n+r.grams,0)/1000;
   originals.push(...structuredClone(logs));generated.push({id:'rebuild-nov24-'+l.id+'-'+day,type:'alimentacion',lot:l.id,item:'inicio',qty,date:day,automatic:false,estimated:true,source:'ross-reconstruction',mealRecords:records});
  }
  const remove=new Set(originals.map(m=>m.id));db.moves=db.moves.filter(m=>!remove.has(m.id)).concat(generated);
  const balance=stock('inicio');if(!Number.isFinite(balance)||balance< -1e-8)throw Error('La reconstrucción supera las existencias registradas.');
  // Validate dated stock, including other lots; do not create impossible historical consumption.
  let running=0;for(const m of db.moves.filter(m=>m.item==='inicio'&&m.date<='2026-11-24').slice().sort((a,b)=>a.date.localeCompare(b.date)||Number(b.type==='compra')-Number(a.type==='compra'))){running+=(m.type==='compra'?1:['uso','alimentacion'].includes(m.type)?-1:0)*Number(m.qty);if(running< -1e-8)throw Error('Existencias históricas insuficientes.');}
  const raw=localStorage.getItem(KEY);if(raw!==null&&localStorage.getItem(KEY+'_pre_1_15')===null)localStorage.setItem(KEY+'_pre_1_15',raw);
  db.feedRebuilds=[...(db.feedRebuilds||[]),{key:'nov24-ross-v1',lot:l.id,cutoff:new Date(cutoff).toISOString(),originals,generated:generated.map(m=>m.id),retained}];
  txCommit136();
 }catch(e){db=old;console.warn('Reconstrucción no aplicada:',e.message);db.feedRebuildWarning=e.message;}
}
