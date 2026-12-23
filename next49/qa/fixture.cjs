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

// Perfil operativo completamente ficticio. Identificadores QA no proceden del respaldo.
function operational(day='2026-12-22',gap=false){
 const {base,now}=fixture(day,true,gap);
 base.lots[1].name='Lote de prueba B con nombre largo para validar lectura';
 base.clients=[
  {id:'C-DEMO',name:'Cliente ficticio con nombre y apellidos muy largos para probar lectura',phone:'0000000000'},
  {id:'C-SEG',name:'Cliente sintético de la vereda de ejemplo',phone:'0000000001'},
  {id:'C-TER',name:'Cliente QA sin operaciones',phone:'0000000002'}
 ];
 base.openingCash=1234567;base.openingNequi=2345678;
 base.moves.find(m=>m.id==='I').description='Iniciación por bultos · proveedor ficticio con una descripción de compra muy extensa';
 base.moves.push(
  {id:'QA-B1',type:'compra',item:'bolsa_grande',date:'2026-12-18',qty:60,cost:24000,method:'credito'},
  {id:'QA-B2',type:'compra',item:'bolsa_visceras',date:'2026-12-18',qty:60,cost:12000,method:'credito'},
  {id:'QA-F1',type:'compra',item:'inicio',date:'2026-12-18',receivedAt:'2026-12-18T12:00:00Z',qty:40,cost:95000,method:'nequi',description:'Compra sintética adicional'},
  {id:'QA-BC',type:'beneficio',lot:'A',date:'2026-12-19',qty:6,operation:'QA-BEN',occurredAt:'2026-12-19T15:30:00Z'},
  {id:'QA-USE1',type:'uso',item:'bolsa_grande',date:'2026-12-19',qty:6,operation:'QA-BEN'},
  {id:'QA-USE2',type:'uso',item:'bolsa_visceras',date:'2026-12-19',qty:6,operation:'QA-BEN'}
 );
 base.payments.push({id:'QA-PC',kind:'gasto',method:'nequi',amount:95000,purchase:'QA-F1',date:'2026-12-18',note:'Pago de prueba'});
 // Antes del beneficio permanecen las 40 aves; desde el beneficio quedan 34.
 for(const m of base.moves.filter(m=>m.type==='alimentacion'&&m.lot==='A')){
  for(const r of Object.values(m.mealRecords||{})){
   if(r.scheduledAt>='2026-12-19T15:30:00Z')r.grams=Math.round(r.grams*34/40);
  }
  m.qty=Object.values(m.mealRecords||{}).reduce((n,r)=>n+r.grams,0)/1000;
 }
 const weights=[1750,1800,1675,2000,1950,1875];
 for(let i=0;i<weights.length;i++)base.birds.push({id:'QA-AVE-'+i,code:'QA-'+(i+1),lot:'A',grams:weights[i],weight:weights[i]/500,date:'2026-12-19',sold:i<2,benefitOperation:'QA-BEN',...(i===2?{reservation:'QA-R'}:{})});
 base.reservations.push({id:'QA-R',birds:['QA-AVE-2'],client:'C-DEMO',code:'QA-3',shippedGrams:1675,status:'pending',date:'2026-12-21'});
 const makeSale=(i,client,price,method,date,extra={})=>{
  const g=weights[i],total=g*price/500;
  return {id:'QA-V-'+i,birds:['QA-AVE-'+i],bird:'QA-AVE-'+i,code:'QA-'+(i+1),client,price,unit:'lb',shippedGrams:g,exact:total,total,rounding:0,method,date,...extra};
 };
 base.sales.push(makeSale(0,'C-DEMO',9000,'credito','2026-12-20',{dueDate:'2026-12-21'}),makeSale(1,'C-SEG',8500,'nequi','2026-12-21'));
 base.payments.push(
 {id:'QA-PV-1',kind:'cobro',method:'nequi',amount:5000,sale:'QA-V-0',date:'2026-12-21',note:'Abono sintético'},
 {id:'QA-PV-2',kind:'cobro',method:'nequi',amount:base.sales[1].total,sale:'QA-V-1',date:'2026-12-21',note:'Venta sintética'}
 );
 base.treatments.push({id:'QA-T1',lot:'B',product:'Producto ficticio QA para comprobar lectura de texto largo',instruction:'Instrucción ficticia de prueba; no usar como receta',dose:1,labelLiters:1,drinkLiters:2,unit:'ml',amount:2,start:'2026-12-20',duration:2,end:'2026-12-21',withdrawalDays:2});
 // Isolated shortage: the omitted 1.070 kg ration on Dec 19 has only 0.500 kg
 // available at its timestamp. A later receipt cannot justify retroactive reconstruction.
 // Valid in both engines; autoFeedToday must leave it pending.
 if(gap){
  base.moves.find(m=>m.id==='I').qty=84.7;
  Object.assign(base.moves.find(m=>m.id==='QA-F1'),{date:'2026-12-19',receivedAt:'2026-12-19T17:30:00Z'});
  base.payments.find(p=>p.id==='QA-PC').date='2026-12-19';
 }
 return {base,now};
}
module.exports=operational;
