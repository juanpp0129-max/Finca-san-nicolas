function fixture(day,sub=false,gap=false){const now=Date.parse(day+'T12:10:00Z');
const base={lots:[{id:'A',name:'Lote de prueba A',birth:'2026-11-10',arrival:'2026-11-15',arrivalAge:5,arrivalTime:'06:00',initial:40,target:42,corral:'1',supplier:'Proveedor de prueba'},{id:'B',name:'Lote de prueba B',birth:'2026-11-28',arrival:'2026-12-03',arrivalAge:5,arrivalTime:'11:00',initial:40,target:42,corral:'2',supplier:'Proveedor de prueba'}],moves:[],clients:[],birds:[],sales:[],payments:[],reservations:[],exchanges:[],ownerOffsets:[],approvedClosings:[],household:[],treatments:[],trackedBirds:[],openingNequi:-12500,openingCash:50000};
for(const [id,item,qty,cost] of [['I','inicio',160,380000],['E','engorde',160,396000]])base.moves.push({id,type:'compra',item,qty,cost,date:'2026-11-15',receivedAt:'2026-11-15T10:00:00.000Z',method:'credito'});
const feed=[0,11,16,20,24,27,31,35,39,44,48,53,58,63,68,73,79,84,90,96,101,107,113,119,125,131,137,142,148,154,159,164,170,175,180,184,189,193,197,201,205,209,212,215,218,221];
for(const l of base.lots){
 for(let age=5;age<=Math.floor((new Date(day+'T12:00:00Z')-new Date(l.birth+'T12:00:00Z'))/86400000);age++){
  const day=new Date(Date.parse(l.birth+'T12:00:00Z')+age*86400000).toISOString().slice(0,10), item=age<=21?'inicio':'engorde',hours=age<=21?[6,11,15,19]:[6,17],mealRecords={};
  for(let i=0;i<hours.length;i++){
   if(day===l.arrival&&l.id==='B'&&hours[i]<11)continue;
   const at=new Date(day+'T'+String(hours[i]).padStart(2,'0')+':00:00-05:00').toISOString();
   if(Date.parse(at)>now)continue;
   const grams=Math.floor(feed[age]*40/hours.length)+(i===hours.length-1?feed[age]*40%hours.length:0);if(gap&&l.id==='B'&&age===21&&i===1)continue;mealRecords[i]={hour:hours[i],item:sub&&l.id==='B'&&age>=22?'inicio':item,grams,scheduledAt:at,automatic:true,estimated:false};
  }
  if(Object.keys(mealRecords).length)base.moves.push({id:l.id+'-'+day,type:'alimentacion',date:day,item,qty:Object.values(mealRecords).reduce((n,r)=>n+r.grams/1000,0),lot:l.id,mealRecords,automatic:true,source:'ross-schedule'});
 }
 base.moves.push({id:'P'+l.id,type:'compra',item:'pollitos',date:l.arrival,qty:40,cost:160000,method:'credito',businessPurchase:true,allocations:[{lot:l.id,item:'pollitos',cents:16000000}]});
}
if(sub)base.feedSubstitutions=[{id:'SUB-B',lot:'B',start:'2026-12-20T11:00:00Z'}];
return {base,now};}

module.exports=fixture;
