function tempRange(d){const [lo,hi]=tempBounds(d);return (lo===hi?lo:lo+'–'+hi)+' °C'}
const weatherKey='avicola_sardina_grande_clima_v2';
const locationKey='avicola_finca_coordenadas';
function fincaCoords(){try{const p=db.fincaLocation||JSON.parse(localStorage.getItem(locationKey));if(p&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180)return {...p,custom:true}}catch{}return {lat:6.16811,lon:-74.95370,custom:false}}
function setFincaCoords(){const a=document.getElementById('finca-lat'),b=document.getElementById('finca-lon');if(!a||!b||!a.value.trim()||!b.value.trim())return alert('Ingresa las dos coordenadas');const lat=Number(a.value),lon=Number(b.value);if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>90||Math.abs(lon)>180)return alert('Coordenadas inválidas');localStorage.setItem(locationKey,JSON.stringify({lat,lon}));db.fincaLocation={lat,lon};localStorage.removeItem(weatherKey);save();updateWeather()}
function locationPanel(){const c=fincaCoords();return '<details class="card section"><summary>Ubicación de la finca</summary><label>Vereda<input id="sector137" maxlength="60" value="'+safe(place137())+'"></label><button class="btn secondary" type="button" onclick="saveSector137()">Guardar nombre</button><p class="hint">El nombre no modifica las coordenadas del clima.</p><p class="hint">'+(c.custom?'Coordenadas configuradas':'Referencia del sector; no corresponde a una ubicación GPS verificada')+'</p><label>Latitud<input id="finca-lat" type="number" step="any" value="'+c.lat+'"></label><label>Longitud<input id="finca-lon" type="number" step="any" value="'+c.lon+'"></label><button type="button" class="btn secondary" onclick="setFincaCoords()">Guardar ubicación</button></details>'}

let climateBusy=false,climateFailed=false;
function sectorWeather(){
 try{const w=JSON.parse(localStorage.getItem(weatherKey));const c=bogotaClock();if(w&&Date.now()>=w.at&&Date.now()-w.at<3*3600000&&[w.current,w.max,w.min,w.rain,w.wind].every(Number.isFinite)&&w.day===c.day)return w}catch{}
 return null;
}
function climateSummary(w){return w?safe(place137())+' · '+num(w.current)+' °C exteriores · consulta '+safe(w.time.slice(11,16))+' h. Máx. '+num(w.max)+' °C · mín. '+num(w.min)+' °C. '+(climateFailed?'Último dato disponible.':''):climateBusy?'Consultando el clima…':'Clima exterior sin dato reciente. Consulta el termómetro.'}
function ambientDrawing(p,d){
 const y=a=>52+Math.round(64*a/100),panel=(x,a)=>`<rect x="${x}" y="${y(a)}" width="18" height="${Math.max(1,116-y(a))}" fill="#5796dc" stroke="#9ccfff"/><rect x="${x}" y="115" width="18" height="4" rx="2" fill="#5796dc"/>`;
 const air=(a,left)=>`<path d="${left?'M5':'M280'} ${Math.max(45,y(a)-7)} h${left?69:55} l-7 -4 m7 4 -7 4" stroke="#7dd3fc" stroke-width="2.3" fill="none"/>`;
 const chicks=[83,126,170,214,257].map((x,i)=>`<ellipse cx="${x}" cy="${164-i%2*6}" rx="${d>21?14:10}" ry="${d>21?10:7}" fill="#f2dfba"/><circle cx="${x+8}" cy="${154-i%2*6}" r="${d>21?6:5}" fill="#f7e8cc"/><path d="M${x+13} ${154-i%2*6} l6 2 -6 2" fill="#e6a23d"/>`).join('');
 return `<svg class="ambient-drawing" viewBox="0 0 340 218" role="img" aria-label="${p.lamp?'Bombillo y ':''}cortinas con abertura superior y protección inferior permanente"><rect width="340" height="218" rx="10" fill="#101e30"/><path d="M25 43 L170 8 L315 43" fill="#41536c" stroke="#94a3b8" stroke-width="4"/><path d="M43 43 V179 H303 V43" fill="#1b314b" stroke="#72869f" stroke-width="2"/>${p.night?'<path d="M309 8 A11 11 0 1 0 319 23 A11 11 0 0 1 309 8" fill="#dbeafe"/>':'<circle cx="311" cy="17" r="10" fill="#fbbf24"/>'}<rect x="40" y="119" width="18" height="60" fill="#8392a5"/><rect x="289" y="119" width="18" height="60" fill="#8392a5"/>${panel(40,p.other)}${panel(289,p.opening)}${air(p.other,true)}${air(p.opening,false)}${p.lamp?'<path d="M170 10 V63" stroke="#cbd5e1" stroke-width="2"/><path d="M159 63 H181 L192 77 H148 Z" fill="#b5bcc7"/><ellipse cx="170" cy="80" rx="9" ry="5" fill="#f59e0b"/><path d="M151 85 L113 172 H227 L189 85 Z" fill="#f59e0b" opacity=".13"/><text x="170" y="101" text-anchor="middle" fill="#fcd34d" font-size="12">Bombillo · según termómetro</text>':''}${chicks}<path d="M37 179 H309" stroke="#9b8061" stroke-width="8"/><text x="170" y="198" text-anchor="middle" fill="#dbeafe" font-size="12">Protección inferior fija</text><text x="170" y="211" text-anchor="middle" fill="#7dd3fc" font-size="12">Aire por arriba · nunca directo a las aves</text></svg>`;
}
function envPanel(l){
 const d=days(l.birth),w=sectorWeather(),p=ambientPlan(d,w),range=tempRange(d);
 const curtain=p.exposed?'Proteger el costado por donde entra viento o lluvia: subir la cortina sin sellar el galpón. Mantener ventilación alta por el lado protegido. ':'';
 const action=p.night&&!p.hot?'Conservar calor con cortinas mayormente cerradas y abertura alta. ':p.hot?'Empezar con mayor abertura superior para disipar calor. ':'Abrir desde arriba, gradualmente, sin corriente directa. ';
 const lamp=d<=14?'Si el termómetro está por debajo de '+p.lo+' °C, encender o aumentar el calor; si supera '+p.hi+' °C o las aves jadean, reducirlo.':d<=21?'Probar sin bombillo durante las horas cálidas; conservar apoyo nocturno si hace falta. Si baja de '+p.lo+' °C, volver a dar apoyo.':'Bombillo normalmente retirado. Si el galpón baja de '+p.lo+' °C, proteger del frío, sin sellar, y considerar apoyo térmico excepcional.';
 return `<section class="manage-panel ambient-panel" data-environment="${safe(l.id)}"><h3>${safe(l.name)} · Día ${d} · ${p.period}</h3><p class="ambient-phase">${p.stage.phase}</p><section class="ambient-temps"><section><small>Exterior</small><strong>${p.outside===null?'Sin dato':num(p.outside)+' °C'}</strong></section><section><small>Objetivo del galpón</small><strong>${range}</strong></section></section><p>${p.risk}${p.nightMin===null?'':' · Mínima prevista próxima noche/madrugada: '+num(p.nightMin)+' °C'+(p.nightMin<p.lo?' · Preparar protección nocturna y revisar el termómetro antes de dormir.':'')}</p><details class="f50-details"><summary>Diagrama de ventilación</summary>${ambientDrawing(p,d)}</details><p><b>Cortinas · apertura orientativa ${p.opening} %${p.exposed?' (lado expuesto '+p.other+' %)':''}</b><br>${curtain+action}Si el termómetro marca menos de ${p.lo} °C, reducir abertura sin eliminar renovación. Si supera ${p.hi} °C, aumentar ventilación. Vigilar jadeo, amontonamiento y cama húmeda.</p><p><b>${d<=14?'Calefacción':d<=21?'Retiro de calefacción':'Calefacción habitual retirada'}</b><br>${lamp}</p><section class="ambient-check"><b>Consulta tu termómetro digital</b><br>Compara con ${range}. No necesitas registrar lecturas. La app no mide el interior sin un sensor compatible.</section><p><b>Iluminación:</b> 6 p. m. – 10 p. m.</p></section>`;
}
function envCalendar(l){
 const start=Math.max(0,Number(l.arrivalAge)||0),rows=[];
 for(let age=start;age<=guideLimit(l);age++){
  rows.push([displayDate(treatmentEnd(l.birth,age+1)),String(age),tempRange(age)]);
 }
 return '<details><summary>Temperatura por fecha y edad del lote</summary>'+table(['Fecha','Edad (días)','Referencia del corral'],rows)+'</details>';
}
function optionalSensor(){return window.FincaAndroid&&typeof FincaAndroid.readThermometer==='function'?'<details class="card section"><summary>Termómetro Bluetooth (opcional)</summary><p>Para un termómetro ambiental BLE vinculado en Android.</p><button type="button" class="btn secondary" onclick="FincaAndroid.readThermometer()">Leer termómetro</button></details>':''}
function weatherPanel(){return '<div class="card section f49-weather"><h2 class="f49-section-heading">Clima exterior · ' +safe(place137())+'</h2><p id="weather-status">'+climateSummary(sectorWeather())+'</p><small>Open-Meteo · '+(fincaCoords().custom?'Coordenadas configuradas':'Referencia regional · Sardina Grande')+'.</small> <button type="button" class="btn secondary" onclick="updateWeather()">Actualizar clima</button></div>'}
function refreshClimatePanels(){
 const w=sectorWeather(),top=document.getElementById('top-weather'),status=document.getElementById('weather-status');
 if(top)top.textContent=w?num(w.current)+' °C · Exterior':'Clima exterior sin dato reciente';
 if(status)status.textContent=climateSummary(w);
 document.querySelectorAll('[data-environment]').forEach(el=>{const l=lot(el.dataset.environment);if(l)el.outerHTML=envPanel(l)});
 const summary=document.getElementById('sector-summary');if(summary)summary.textContent=w?num(w.current)+' °C':'Sin dato reciente';
}
async function updateWeather(){
 if(climateBusy)return;
 climateBusy=true;refreshClimatePanels();
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
 try{
  const loc=fincaCoords();const r=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+encodeURIComponent(loc.lat)+'&longitude='+encodeURIComponent(loc.lon)+'&current=temperature_2m,wind_speed_10m&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&timezone=America%2FBogota&hourly=temperature_2m,precipitation_probability,wind_speed_10m&forecast_days=2',{signal:controller.signal,cache:'no-store'});
  if(!r.ok)throw Error();
  const {current:c,daily:v,hourly:h}=await r.json();
  const w={day:v.time[0],at:Date.now(),time:c.time,current:c.temperature_2m,wind:c.wind_speed_10m,min:v.temperature_2m_min[0],max:v.temperature_2m_max[0],rain:v.precipitation_probability_max[0]};
  if(w.day!==bogotaClock().day||typeof w.time!=='string'||!w.time.startsWith(w.day+'T')||![w.current,w.wind,w.min,w.max,w.rain].every(Number.isFinite))throw Error();
  w.hourly=Array.isArray(h?.time)?h.time.map((time,i)=>({time,temp:h.temperature_2m?.[i],rain:h.precipitation_probability?.[i],wind:h.wind_speed_10m?.[i]})).filter(x=>typeof x.time==='string'&&[x.temp,x.rain,x.wind].every(Number.isFinite)):[];
  localStorage.setItem(weatherKey,JSON.stringify(w));climateFailed=false;
 }catch{climateFailed=true}finally{clearTimeout(timer);climateBusy=false;refreshClimatePanels();
 if(climateFailed&&sectorWeather()){const msg=document.getElementById('weather-status');if(msg)msg.textContent+=' Última consulta disponible.'}}
}