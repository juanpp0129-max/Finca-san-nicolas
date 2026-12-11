from pathlib import Path
import sys
p=Path(sys.argv[1])
s=p.read_text()
def rep(a,b):
 global s
 assert s.count(a)==1,(a,s.count(a))
 s=s.replace(a,b)
rep("m.qty=qty;if(m.date!==day)delete m.occurredAt;m.date=day;validateBirdTimeline", "m.qty=qty;if(m.date!==day&&m.occurredAt){const t=Date.parse(m.occurredAt);if(!Number.isFinite(t))throw Error('Hora de mortalidad inválida');const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'America/Bogota',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(t);m.occurredAt=new Date(day+'T'+clock+'-05:00').toISOString();if(Date.parse(m.occurredAt)>Date.now())throw Error('La mortalidad no puede estar en el futuro');}m.date=day;validateBirdTimeline")
rep("const paid=method==='efectivo'&&wanted===pending?Math.round(wanted/step)*step:wanted;", "const paid=method==='efectivo'&&wanted===pending?Math.max(step,Math.round(wanted/step)*step):wanted;")
rep("money=n=>new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',minimumFractionDigits:0,maximumFractionDigits:2}).format(n||0)","money=n=>n==null||!Number.isFinite(Number(n))?'No disponible':new Intl.NumberFormat('es-CO',{style:'currency',currency:'COP',minimumFractionDigits:0,maximumFractionDigits:2}).format(Number(n))")
rep("num=n=>new Intl.NumberFormat('es-CO',{maximumFractionDigits:2}).format(n||0)","num=n=>n==null||!Number.isFinite(Number(n))?'No disponible':new Intl.NumberFormat('es-CO',{maximumFractionDigits:2}).format(Number(n))")
rep("const now=Date.now();let startStock=Math.max(0,Math.round(stock('inicio')*1000));active.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.lot.localeCompare(b.lot));for(const m of active){const l=lot(m.lot),at=Date.parse(m.at);if(m.item==='inicio')startStock=Math.max(0,startStock-m.grams);else if(l&&at<=now+86400000&&physicalMeal(l,m.day,m.age,m.slot)==='inicio'&&startStock>=m.grams){m.item='inicio';startStock-=m.grams;}}return active;", "active.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.lot.localeCompare(b.lot));for(const m of active){const l=lot(m.lot);if(l)m.item=physicalMeal(l,m.day,m.age,m.slot);}return active;")
p.write_text(s)
