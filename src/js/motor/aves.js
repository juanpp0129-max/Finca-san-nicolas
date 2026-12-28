function homeTracked136(lid,at=Date.now()){return db.trackedBirds.filter(b=>b.origin===lid&&b.returnedAt&&Date.parse(b.returnedAt)<=at&&(!b.retransferAt||Date.parse(b.retransferAt)>at)&&(!b.homeEndedAt||Date.parse(b.homeEndedAt)>at));}
function trackedIn(lid){return [...db.trackedBirds.filter(b=>b.currentLot===lid&&b.status==='vivo'),...homeTracked136(lid)]}
function trackedOptions(lid,name){
 return choose(name,'Identidad del pollo',[['','Del lote receptor'],...trackedIn(lid).map(b=>[b.id,b.code+' · '+(lot(b.origin)?.name||'Lote de origen')])]);
}
function mealRecordAt136(m,r){return Date.parse(r.suppliedAt||r.scheduledAt||'')||Date.parse(m.date+'T'+String(r.hour).padStart(2,'0')+':00:00-05:00');}
function servedBefore(lid,at){
 const log=feedToday(lid);
 if(!log)return 0;
 if(log.mealRecords)return Object.values(log.mealRecords).reduce((n,x)=>n+(mealRecordAt136(log,x)<=at?x.grams:0),0);if(!log.automatic)return Math.round(log.qty*1000);
 if(!log.portions)return null;
 const hours=feedHours(days(lot(lid).birth));
 return Math.min(Math.round(log.qty*1000),log.portions.reduce((n,g,i)=>n+(Date.parse(log.date+'T'+String(hours[i]).padStart(2,'0')+':00:00-05:00')<=at?g:0),0));
}
function feedShare(lid,at){
 const log=feedToday(lid);
 const already=servedBefore(lid,at);
 const entries=feedCostLedger(log?{id:log.id,qty:(already??0)/1000,at}:null).filter(x=>x.lot===lid&&['inicio','engorde'].includes(x.item));
 const current=alive(lot(lid)),prior=db.moves.filter(m=>m.type==='traslado'&&m.lot===lid).reduce((n,m)=>n+Number(m.qty),0);
 const basis=Math.max(1,current+prior+db.moves.filter(m=>m.lot===lid&&['muerte','beneficio'].includes(m.type)).reduce((n,m)=>n+Number(m.qty),0));
 const outgoing=db.trackedBirds.filter(b=>b.origin===lid&&!b.returnedAt);
 const usedGrams=entries.reduce((n,x)=>n+x.grams,0);
 const usedCents=entries.reduce((n,x)=>n+(x.cents??0),0);
 return {grams:Math.min(Math.floor(usedGrams/basis),Math.max(0,usedGrams-outgoing.reduce((n,b)=>n+b.priorGrams,0))),
 cents:Math.min(Math.floor(usedCents/basis),Math.max(0,usedCents-outgoing.reduce((n,b)=>n+b.priorCents,0))),unvalued:already===null||entries.some(x=>x.cents===null)};
}
function receivingFeed(bird){
 if(bird.returnedAt)return Number(bird.returnGrams||0);
 const target=lot(bird.currentLot);
 if(!target)return 0;
 const rows=db.moves.filter(m=>m.lot===target.id&&m.type==='alimentacion'&&(m.date>bird.transferredAt||(m.date===bird.transferredAt&&Number.isFinite(bird.destinationBeforeGrams)))&&(!bird.endedAt||m.date<=bird.endedAt));
 return rows.reduce((sum,m)=>{
  if(m.date===bird.transferredAt){
   const gramsAfter=Math.max(0,Math.round(Number(m.qty)*1000)-bird.destinationBeforeGrams);
   return sum+Math.floor(gramsAfter/bird.destinationCount);
  }
  const changes=db.moves.filter(x=>x.date<m.date);
  const count=Number(target.initial)+changes.reduce((n,x)=>n+(x.type==='traslado'&&x.to===target.id?Number(x.qty):0)-(x.lot===target.id&&['muerte','beneficio','traslado'].includes(x.type)?Number(x.qty):0),0);
  return sum+(count>0?Math.floor(Number(m.qty)*1000/count):0);
 },0);
}