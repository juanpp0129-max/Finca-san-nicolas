function ambientStage(d){
 if(d<=3)return {opening:10,phase:'Recepción'};
 if(d<=7)return {opening:25,phase:'Primera semana'};
 if(d<=14)return {opening:50,phase:'Crecimiento'};
 if(d<=21)return {opening:75,phase:'Retiro progresivo'};
 return {opening:100,phase:'Engorde · manejo de cortinas'};
}
function tempBounds(d){return d<=2?[32,32]:d<=7?[29,29]:d<=10?[27,28]:d<=14?[25,27]:d<=18?[24,25]:d<=21?[22,24]:d<=27?[20,22]:[20,22]}
function bogotaClock(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bogota',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 return {day:parts.year+'-'+parts.month+'-'+parts.day,hour:+parts.hour,minute:+parts.minute,key:parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':00'};
}
function ambientPlan(d,w,clock=bogotaClock()){
 const stage=ambientStage(d),[lo,hi]=tempBounds(d),night=clock.hour<6||clock.hour>=18;
 const hour=w?.hourly?.find(h=>h.time===clock.key),outside=Number.isFinite(w?.current)?w.current:null;
 const rain=Number.isFinite(hour?.rain)&&hour.rain>=50,wind=Number.isFinite(hour?.wind)?hour.wind:w?.wind;
 const exposed=rain||(Number.isFinite(wind)&&wind>=20);
 const cold=outside!==null&&outside<lo,hot=outside!==null&&outside>hi;
 let opening=night?(d<=7?10:d<=14?15:20):stage.opening;
 if(!night&&cold)opening=Math.min(opening,d<=7?10:25);
 if(night&&hot)opening=Math.max(opening,stage.opening);
 if(!night&&hot)opening=Math.max(opening,d<=3?25:d<=7?50:d<=14?75:100);
 let other=opening;
 if(exposed)other=Math.min(opening, d<=7?10:25);
 const nextNight=w?.hourly?.filter(h=>h.time>=clock.key&&h.time<(clock.hour<6?clock.day+'T06:00':nextBogotaDay(clock.day)+'T06:00')&&(+h.time.slice(11,13)>=18||+h.time.slice(11,13)<6))||[];
 const nightMin=nextNight.length?Math.min(...nextNight.map(h=>h.temp)):null;
 const period=clock.hour<6?'Madrugada':night?'Noche':'Día';
 const risk=outside===null?'Sin clima reciente':cold?'Exterior por debajo del objetivo':hot?'Exterior por encima del objetivo':'Exterior dentro de la referencia';
 return {stage,lo,hi,night,period,opening,other,cold,hot,rain,exposed,nightMin,risk,outside,lamp:d<=21};
}
function nextBogotaDay(day){const t=new Date(day+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+1);return t.toISOString().slice(0,10)}
function curtainPlan(d,w){const c=bogotaClock(),day=ambientPlan(d,w,{...c,hour:12}),night=ambientPlan(d,w,{...c,hour:21});return {day:'Apertura superior orientativa '+day.opening+' %; ajustar con el termómetro',night:'Conservar calor y renovación superior; apertura orientativa '+night.opening+' %'}}
function curtainTip(d,w){const p=curtainPlan(d,w);return 'Día: '+p.day+' · Noche: '+p.night}
function formatDateCO(v){if(!v)return '—';const m=String(v).match(/^(\d{4})-(\d{2})-(\d{2})$/);return m?m[3]+'/'+m[2]+'/'+m[1]:String(v)}
function exactGrams(n){return new Intl.NumberFormat('es-CO',{maximumFractionDigits:0}).format(n)+' g'}