/* Motor puro de proyección. No modifica registros ni contabiliza consumos.
   Las raciones se entregan ya calculadas por el módulo de alimentación.
   Las existencias son exclusivamente saldos reales por entrada de origen. */
(function(root){
'use strict';
function grams(n,label){if(!Number.isSafeInteger(n)||n<0)throw new Error(label+' inválido');return n;}
function forecast({entries,meals,noticeHours=24}){
 if(!Number.isFinite(noticeHours)||noticeHours<24)throw new Error('Anticipación mínima: 24 horas');
 const balances=entries.map((e,i)=>({id:e.id,lot:e.lot||null,item:e.item,at:e.at,left:grams(e.grams,'Existencias'),i}));
 const seen=new Set();
 for(const b of balances){if(!b.id||seen.has(b.id)||!['inicio','engorde'].includes(b.item)||!Number.isFinite(Date.parse(b.at)))throw new Error('Entrada inválida o duplicada');seen.add(b.id);}
 balances.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.i-b.i);
 const pending=meals.map(m=>({...m,grams:grams(m.grams,'Ración')}));seen.clear();
 for(const m of pending){if(!m.id||seen.has(m.id)||!m.lot||!['inicio','engorde'].includes(m.item)||!Number.isFinite(Date.parse(m.at)))throw new Error('Ración inválida o duplicada');seen.add(m.id);}
 pending.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||String(a.lot).localeCompare(String(b.lot))||String(a.id).localeCompare(String(b.id)));
 const make=()=>({stock:0,need:0,covered:0,deficit:0,firstShortage:null,limit:null,firstDayDeficit:0});
 const products={inicio:make(),engorde:make()},lots={},allocations=[];
 for(const b of balances)products[b.item].stock+=b.left;
 const shortage=(s,m,missing)=>{s.deficit+=missing;if(!s.firstShortage){s.firstShortage={at:m.at,lot:m.lot,meal:m.id,missing};s.limit=new Date(Date.parse(m.at)-noticeHours*3600000).toISOString();}if(Date.parse(m.at)<Date.parse(s.firstShortage.at)+86400000)s.firstDayDeficit+=missing;};
 for(const m of pending){
  const p=products[m.item],l=(lots[m.lot]??={inicio:make(),engorde:make()})[m.item];p.need+=m.grams;l.need+=m.grams;let left=m.grams;
  for(const b of balances){if(!left)break;if(b.item!==m.item||!b.left||Date.parse(b.at)>Date.parse(m.at))continue;const take=Math.min(left,b.left);b.left-=take;left-=take;p.covered+=take;l.covered+=take;allocations.push({meal:m.id,at:m.at,item:m.item,lot:m.lot,source:b.id,sourceLot:b.lot,grams:take});}
  if(left){shortage(p,m,left);shortage(l,m,left);}
 }
 for(const p of Object.values(products))p.excess=p.stock-p.covered;
 return {products,lots,allocations,remaining:balances.map(b=>({id:b.id,grams:b.left}))};
}
if(typeof module!=='undefined')module.exports={forecast};else root.Abastecimiento={forecast};
})(typeof globalThis!=='undefined'?globalThis:this);
