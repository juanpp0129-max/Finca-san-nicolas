function negativeTimeline(data){
 const result={};for(const item of ['inicio','engorde','bolsa_grande','bolsa_visceras']){let balance=0;const daily={};for(const m of data.moves){const n=Math.round(physicalQty(m,item)*1000);if(!Number.isSafeInteger(n)||n<0)continue;daily[m.date]=(daily[m.date]||0)+Math.round(stockDelta({...m,qty:n/1000})*1000);}
 result[item]={};for(const d of Object.keys(daily).sort()){balance+=daily[d];result[item][d]=Math.min(0,balance);}}return result;
}
function validateMovementChanges(before,after){
 if(after===db){for(const m of db.moves.filter(x=>x.type==='conciliacion'&&!x.confirmedMeal).sort((a,b)=>Date.parse(a.countedAt)-Date.parse(b.countedAt))){const prior=stockAt(m.item,Date.parse(m.countedAt),m.id),delta=m.physicalGrams-prior;m.priorGrams=prior;m.direction=delta<0?-1:1;m.qty=Math.abs(delta)/1000;}}
 txValidate136(before,after);
}
