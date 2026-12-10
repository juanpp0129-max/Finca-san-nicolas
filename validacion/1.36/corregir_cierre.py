from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
mark='function guardClosedChanges(before,after)'
helper="""function closedLotSnapshot136(l,cutoff){
 const end=Date.parse(cutoff+'T00:00:00-05:00')+86400000;
 const {harvestPlan,harvestHistory,feedPauses,feedOverrides,...historical}=l;
 const clip=(v,start,finish)=>{if(!Number.isFinite(start))throw Error('Fecha histórica de programación inválida');if(start>=end)return null;const x={...v};if(!finish||Date.parse(finish)>=end)delete x.endedAt;return x;};
 const plans=[...(harvestHistory||[]),...(harvestPlan?[harvestPlan]:[])].map(v=>clip(v,Math.max(Date.parse(v.day+'T'+v.time+':00-05:00')-v.hours*3600000,Date.parse(v.createdAt||'')||-Infinity),v.endedAt)).filter(Boolean);
 const pauses=(feedPauses||[]).map(v=>{const start=Date.parse(v.start);if(!Number.isFinite(start))throw Error('Fecha histórica de pausa inválida');if(start>=end)return null;const x={...v};if(!v.end||Date.parse(v.end)>=end)delete x.end;return x;}).filter(Boolean);
 const overrides=Object.fromEntries(Object.entries(feedOverrides||{}).filter(([day])=>day<=cutoff).sort(([a],[b])=>a.localeCompare(b)));
 return {...historical,harvestPlans:plans,feedPauses:pauses,feedOverrides:overrides};
}
"""
old="if(dates.some(d=>!d||d<=cutoff))throw Error('La corrección afectaría un registro de un período cerrado');"
new="if(dates.some(d=>!d||d<=cutoff)){if(name==='lots'&&a&&b&&JSON.stringify(closedLotSnapshot136(a,cutoff))===JSON.stringify(closedLotSnapshot136(b,cutoff)))continue;throw Error('La corrección afectaría un registro de un período cerrado');}"
assert s.count(mark)==1 and s.count(old)==1 and 'function closedLotSnapshot136(' not in s
p.write_text(s.replace(mark,helper+mark).replace(old,new))
