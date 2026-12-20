/* Motor de proyección 1.46.
   Separa producto físico (item) y etapa productiva cubierta (stage).
   item descuenta existencias reales; stage acredita la demanda de la etapa.
   La sustitución no consume inventario del producto de la etapa. */
(function(root){
'use strict';
function grams(n,label){if(!Number.isSafeInteger(n)||n<0)throw new Error(label+' inválido');return n;}
function forecast({entries,meals,noticeHours=24}){
 if(!Number.isFinite(noticeHours)||noticeHours<24)throw new Error('Anticipación mínima: 24 horas');
 const balances=entries.map((e,i)=>({id:e.id,lot:e.lot||null,item:e.item,at:e.at,left:grams(e.grams,'Existencias'),i}));
 const seen=new Set();
 for(const b of balances){if(!b.id||seen.has(b.id)||!['inicio','engorde'].includes(b.item)||!Number.isFinite(Date.parse(b.at)))throw new Error('Entrada inválida o duplicada');seen.add(b.id);}
 balances.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.i-b.i);
 const pending=meals.map(m=>({...m,grams:grams(m.grams,'Ración'),stage:m.stage||m.item}));seen.clear();
 for(const m of pending){if(!m.id||seen.has(m.id)||!m.lot||!['inicio','engorde'].includes(m.item)||!['inicio','engorde'].includes(m.stage)||!Number.isFinite(Date.parse(m.at)))throw new Error('Ración inválida o duplicada');seen.add(m.id);}
 pending.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||String(a.lot).localeCompare(String(b.lot))||String(a.id).localeCompare(String(b.id)));
 const make=()=>({stock:0,need:0,covered:0,deficit:0,firstShortage:null,limit:null,firstDayDeficit:0,physicalNeed:0,physicalCovered:0,physicalDeficit:0});
 const products={inicio:make(),engorde:make()},lots={},allocations=[];
 for(const b of balances)products[b.item].stock+=b.left;
 const lotProduct=(lot,item)=>((lots[lot]??={inicio:make(),engorde:make()})[item]);
 const shortage=(s,m,missing)=>{s.deficit+=missing;s.physicalDeficit+=missing;if(!s.firstShortage){s.firstShortage={at:m.at,lot:m.lot,meal:m.id,missing};s.limit=new Date(Date.parse(m.at)-noticeHours*3600000).toISOString();}if(Date.parse(m.at)<Date.parse(s.firstShortage.at)+86400000)s.firstDayDeficit+=missing;};
 for(const m of pending){
  const physical=m.item,stage=m.stage,substitute=physical!==stage;
  const p=products[physical],pl=lotProduct(m.lot,physical);
  p.physicalNeed+=m.grams;pl.physicalNeed+=m.grams;
  // Physical product demand always follows the food actually supplied.
  p.need+=m.grams;pl.need+=m.grams;
  let left=m.grams;
  for(const b of balances){
   if(!left)break;
   if(b.item!==physical||!b.left||Date.parse(b.at)>Date.parse(m.at))continue;
   const take=Math.min(left,b.left);b.left-=take;left-=take;
   p.physicalCovered+=take;pl.physicalCovered+=take;p.covered+=take;pl.covered+=take;
   allocations.push({meal:m.id,at:m.at,item:physical,stage,lot:m.lot,source:b.id,sourceLot:b.lot,grams:take});
  }
  if(left){
   if(!substitute){shortage(p,m,left);shortage(pl,m,left);}
   else{
    // A shortfall remains a physical initiation shortage, never an engorde purchase.
    const mark=s=>{s.deficit+=left;if(!s.firstShortage){s.firstShortage={at:m.at,lot:m.lot,meal:m.id,missing:left};s.limit=new Date(Date.parse(m.at)-noticeHours*3600000).toISOString();}if(Date.parse(m.at)<Date.parse(s.firstShortage.at)+86400000)s.firstDayDeficit+=left;};
    mark(p);mark(pl);
   }
  }
  if(substitute){
   // La sustitución solo cubre la etapa por la cantidad físicamente suministrada.
   // El faltante de iniciación se repone como iniciación y también deja visible
   // la cobertura de etapa que realmente falta; no se descuenta inventario de engorde.
   const supplied=m.grams-left;
   const sp=products[stage],sl=lotProduct(m.lot,stage);
   sp.need+=m.grams;sl.need+=m.grams;sp.covered+=supplied;sl.covered+=supplied;
   if(left){const markStage=s=>{s.deficit+=left;if(!s.firstShortage){s.firstShortage={at:m.at,lot:m.lot,meal:m.id,missing:left};s.limit=new Date(Date.parse(m.at)-noticeHours*3600000).toISOString();}if(Date.parse(m.at)<Date.parse(s.firstShortage.at)+86400000)s.firstDayDeficit+=left;};markStage(sp);markStage(sl);}
   if(supplied)allocations.push({meal:m.id,at:m.at,item:stage,physicalItem:physical,stage,lot:m.lot,source:null,sourceLot:null,grams:supplied,coverageOnly:true});
  }
 }
 for(const p of Object.values(products)){p.excess=p.stock-p.physicalCovered;p.physicalDeficit=Math.max(0,p.physicalNeed-p.physicalCovered);}
 for(const group of Object.values(lots))for(const p of Object.values(group)){p.excess=p.stock-p.physicalCovered;p.physicalDeficit=Math.max(0,p.physicalNeed-p.physicalCovered);}
 return {products,lots,allocations,remaining:balances.map(b=>({id:b.id,grams:b.left}))};
}
if(typeof module!=='undefined')module.exports={forecast};else root.Abastecimiento={forecast};
})(typeof globalThis!=='undefined'?globalThis:this);
