const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(process.argv[2]||'build');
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
const server=http.createServer((req,res)=>{const name=decodeURIComponent(req.url.split('?')[0]).replace(/^\//,'');const file=path.resolve(root,name||'assets/index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file));});
const views=[['inicio',''],['lotes','lotes'],['lotes','corrales'],['lotes','programacion'],['lotes','registro'],['lotes','mortalidad'],['lotes','traslados'],['guia',''],['ambiente',''],['consumos','resumen'],['consumos','registro'],['inventario','existencias'],['inventario','plan'],['inventario','compras'],['inventario','entradas'],['inventario','costos'],['beneficio',''],['ventas','historial'],['ventas','nueva'],['ventas','clientes'],['ventas','cartera'],['ventas','canjes'],['clientes',''],['finanzas','gastos'],['finanzas','caja'],['finanzas','nequi'],['finanzas','efectivo'],['finanzas','obligaciones'],['finanzas','rentabilidad'],['finanzas','compensaciones'],['finanzas','saldos'],['finanzas','historial'],['tratamientos',''],['respaldo','respaldo'],['respaldo','referencia'],['respaldo','uso'],['respaldo','ubicacion'],['respaldo','perfil']];
const dir='evidencia';fs.mkdirSync(dir,{recursive:true});
const report={version:'1.45',data:'Datos completamente ficticios; no corresponden a los registros de la finca.',views:[],scenarios:[],errors:[],assertions:[]};
async function open(browser,width,day,sub=false,gap=false,commerce=false,kind='candidate'){
 const {base,now}=fixture(day,sub,gap);
 if(commerce){
  base.clients=[{id:'C-DEMO',name:'Cliente de prueba',phone:'0000000000'}];
  base.moves.push({id:'BENE-T',type:'beneficio',lot:'A',qty:1,date:'2026-12-18',operation:'OP-TEST'});
  for(const item of ['bolsa_grande','bolsa_visceras'])base.moves.push({id:'PACK-'+item,type:'compra',item,qty:2,date:'2026-12-17',cost:1000,method:'credito'},{id:'USE-'+item,type:'uso',item,operation:'OP-TEST',qty:1,date:'2026-12-18'});
  base.birds=[{id:'B-DEMO',code:'P-0001',lot:'A',date:'2026-12-18',grams:1000,weight:2,sold:true,benefitOperation:'OP-TEST'}];
  base.sales=[{id:'S-DEMO',code:'V-0001',client:'C-DEMO',birds:['B-DEMO'],date:'2026-12-18',unit:'lb',price:7000,total:14000,method:'credito',shippedGrams:1000,dueDate:'2026-12-23'}];
 }
 const ctx=await browser.newContext({viewport:{width,height:780},serviceWorkers:'block',locale:'es-CO',timezoneId:'America/Bogota'});
 await ctx.addInitScript(({base,now})=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));const RealDate=Date;class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}window.Date=FixedDate;},{base,now});
 const p=await ctx.newPage();p.on('pageerror',e=>report.errors.push({width,day,message:e.message}));await p.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.continue():r.abort());await p.goto('http://127.0.0.1:'+server.address().port+'/'+kind+'/assets/index.html');await p.waitForSelector('.dash-shell');
 return {p,ctx};
}
async function goto(p,v,t){await p.evaluate(([v,t])=>{goTab(v,t);window.scrollTo(0,0)},[v,t]);await p.waitForTimeout(40);}
const controls=p=>p.evaluate(()=>[...document.querySelectorAll('#view button,#view input,#view select,#view textarea,#view summary')].map(el=>[el.tagName,el.getAttribute('onclick')||'',el.getAttribute('name')||'',el.tagName==='SUMMARY'?el.textContent.trim():'',el.getAttribute('type')||'']));
const order=p=>p.evaluate(()=>[...document.querySelector('.dash-shell').children].map(e=>[e.tagName,e.className,e.querySelector(':scope > h2,:scope > summary')?.textContent||'']));
async function metrics(p){return p.evaluate(()=>{
 const visible=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none';};
 const txt=e=>e.textContent.replace(/\s+/g,' ').trim().slice(0,120);
 const style=e=>getComputedStyle(e), rect=e=>e.getBoundingClientRect(), root=document.querySelector('#view');
 const cards=[...root.querySelectorAll('.card,.section-card,.module-card,.dash-panel,.dash-kpi,.lot-card,.stage-block,.stage143,.stage-transition,.record-card,.summary-metrics>div,.lot-metrics>div,.dash-alert,.supply-highlight,.stage143-purchase,.module-row')].filter(visible);
 const group={};for(const e of cards){const c=style(e).backgroundColor,k=e.className?.toString().split(' ').filter(Boolean).slice(0,3).join('.')||e.tagName;const key=k+'|'+c;group[key]=(group[key]||0)+1;}
 const controls=[...root.querySelectorAll('button,input,select,textarea,summary')].filter(visible);
 const small=controls.filter(e=>rect(e).height<40&&e.tagName!=='INPUT'&&e.tagName!=='SUMMARY').slice(0,18).map(e=>({text:txt(e),h:Math.round(rect(e).height),class:e.className}));
 const overflow=[...root.querySelectorAll('button,summary,h2,h3,h4,.module-row>strong,.module-row>span,.record-line>strong,.record-line>span,.summary-metrics b,.lot-metrics b,.lot-details strong,.lot-details span')].filter(visible).filter(e=>e.scrollWidth>e.clientWidth+3&&e.clientWidth>0).slice(0,20).map(e=>({text:txt(e),width:e.clientWidth,scroll:e.scrollWidth,class:e.className}));
 const tabs=[...root.querySelectorAll('.module-tabs button')].map(e=>({label:txt(e),active:e.classList.contains('selected'),height:Math.round(rect(e).height),bg:style(e).backgroundColor,ons:e.getAttribute('onclick')}));
 const headings=[...root.querySelectorAll('h2,h3,h4')].filter(visible).map(txt).slice(0,40);
 const details=[...root.querySelectorAll('details')].map(e=>({title:txt(e.querySelector('summary')),open:e.open,visible:visible(e.querySelector('summary'))}));
 return {page,activeTab,width:innerWidth,scrollWidth:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,groups:group,small,overflow,tabs,headings,details,controls:controls.length};
})}
async function capture(p,name,full=false){const h=await p.evaluate(()=>document.documentElement.scrollHeight);await p.screenshot({path:dir+'/'+name+'.png',fullPage:full&&h<=13000,animations:'disabled'});}
async function stages(p,name){
 await goto(p,'lotes','lotes');
 const data=await p.evaluate(()=>{
  const l=db.lots.find(x=>x.id==='B'),f=supplyForecast();
  const metrics=['inicio','engorde'].map(item=>{const stage=stageSummary(l,item),future=stageRemaining(l,item,f),past=stagePendingPast(l,item),product=f.budget.lots[l.id]?.[item]||{};return {item,baseline:stage.baseline,registered:stage.logged,future,past,remaining:future+past,productNeed:product.need||0,covered:product.covered||0,deficit:product.deficit||0,physicalUsed:feedLogs(l.id).reduce((n,m)=>n+Math.round(physicalQty(m,item)*1000),0)}});
  const cards=[...document.querySelectorAll('.lot-card')],c=cards.find(e=>e.querySelector('.lot-identity strong')?.textContent==='Lote de prueba B');const outer=c.querySelector('details.lot-section');const inner=[...outer.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Alimentación y abastecimiento');
  return {day:date(),age:days(l.birth),alive:alive(l),stage:feedStage(days(l.birth)),metrics,substituted:substituteGrams(l),next:scheduledNext(l,days(l.birth)),sf:inner.innerText,outerOpen:outer.open,innerOpen:inner.open,defaultVisible:inner.getBoundingClientRect().height>0&&outer.open};
 });
 report.scenarios.push({name,...data});
 const c=p.locator('.lot-card').filter({has:p.locator('.lot-identity strong',{hasText:'Lote de prueba B'})});
 await p.evaluate(()=>{const card=[...document.querySelectorAll('.lot-card')].find(e=>e.querySelector('.lot-identity strong')?.textContent==='Lote de prueba B');card.querySelector('details.lot-section').open=true;[...card.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent==='Alimentación y abastecimiento').open=true});
 const f=c.locator('.lot-integral > details').filter({has:p.locator('summary',{hasText:'Alimentación y abastecimiento'})});
 await f.screenshot({path:dir+'/'+name+'-etapas.png',animations:'disabled'});
 await goto(p,'guia','');await capture(p,name+'-guia',true);
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r)); const browser=await chromium.launch({headless:true});
 try{
  for(const width of [320,360,412]){
   const {p,ctx}=await open(browser,width,'2026-12-19',false,false,true);const {p:old,ctx:oldCtx}=await open(browser,width,'2026-12-19',false,false,true,'original');
   const before=await p.evaluate(()=>JSON.stringify(db));assert.equal(await old.evaluate(()=>JSON.stringify(db)),before);
   for(const [v,t] of views){
    const name=v+'-'+(t||'principal');await goto(p,v,t);await goto(old,v,t);
    assert.deepEqual(await controls(p),await controls(old),name+' '+width+' controls changed');
    const dateValues=q=>q.evaluate(()=>[...document.querySelectorAll('#view input[type=date]')].map(i=>[i.name,i.value,i.min,i.max,i.required,i.disabled]));
    assert.deepEqual(await dateValues(p),await dateValues(old),name+' date values changed');
    if(v==='inicio'){assert.deepEqual(await order(p),await order(old),'Home order changed');for(const title of ['Caja total','Efectivo','Nequi'])assert(await p.locator('.dash-kpis .dash-kpi').filter({hasText:title}).first().isVisible(),title+' hidden');}
    if(v==='finanzas'&&t==='caja'){assert(await p.locator('.cash-total145').isVisible());assert.equal(await p.locator('.cash-total145 b').innerText(),await p.evaluate(()=>money(cash()+nequi())));}
    if(v==='ventas'&&t==='cartera'){assert(await p.locator('.receivable145').count()>0,'Non-overdue receivable unmarked');assert.equal(await p.locator('.receivable145.farm-critical').count(),0);}
    if(v==='lotes'&&t==='corrales'){assert(await p.locator('td.state145.tone145-info').count()>=2,'Occupied corrals need info tone');}
    if(v==='consumos'&&t==='registro'){const actual=await p.evaluate(()=>{const f=document.querySelector('form[data-action="alimentacion"]');return {item:f.elements.namedItem('item').value,slot:f.elements.slotHour.value,hint:f.querySelector('.feed-hint145')?.textContent,selected:f.elements.namedItem('item').selectedOptions[0].textContent,reading:f.elements.namedItem('item').nextElementSibling.textContent}});assert.equal(actual.item,'engorde');assert.equal(actual.slot,'6');assert(actual.hint.includes('Ración seleccionada'));assert(actual.selected.includes('ENGORDE'));assert.equal(actual.reading,actual.selected);const change=await p.evaluate(()=>{const f=document.querySelector('form[data-action=alimentacion]'),l=f.elements.lot,dirty=f.getAttribute('data-dirty'); l.value='B';l.dispatchEvent(new Event('change',{bubbles:true}));const first=[f.elements.namedItem('item').value,f.elements.namedItem('item').nextElementSibling.textContent];l.value='A';l.dispatchEvent(new Event('change',{bubbles:true}));if(dirty===null)f.removeAttribute('data-dirty');else f.setAttribute('data-dirty',dirty);return {first,last:[f.elements.namedItem('item').value,f.elements.namedItem('item').nextElementSibling.textContent]};});assert.equal(change.first[0],'inicio');assert(change.first[1].includes('INICIACIÓN'));assert.equal(change.last[0],'engorde');assert(change.last[1].includes('ENGORDE'));}
    const m=await metrics(p);
    if(m.tabs.length&&t&&!m.tabs.some(x=>x.active&&x.ons.includes("\x27"+t+"\x27")))report.errors.push({view:name,width,message:'Pestaña solicitada no activa'});
    if(width===360){await capture(p,name,true);await capture(old,'antes-'+name,true);}
    await p.evaluate(()=>document.querySelectorAll('#view details').forEach(d=>d.open=true));await p.waitForTimeout(30);
    const expanded=await metrics(p);assert(m.scrollWidth<=width+2,name+' collapsed horizontal overflow');assert(expanded.scrollWidth<=width+2,name+' expanded horizontal overflow');report.assertions.push({name,width,controls:'same',dates:'same',widths:'pass'});
    if(width===360&&['lotes-lotes','inventario-existencias','inventario-plan','inventario-compras','finanzas-gastos','finanzas-obligaciones','ventas-historial','beneficio-principal','consumos-registro','respaldo-respaldo'].includes(name))await capture(p,name+'-abierto',false);
    report.views.push({name,width,closed:m,expanded});
    await p.evaluate(()=>document.querySelectorAll('#view details').forEach(d=>d.open=false));
   }
   await goto(p,'inicio','');await p.evaluate(()=>toggleMenu());await p.waitForTimeout(200);
   const menu=await p.evaluate(()=>({width:innerWidth,scrollWidth:document.documentElement.scrollWidth,items:[...document.querySelectorAll('aside .nav')].map(x=>({text:x.innerText,h:Math.round(x.getBoundingClientRect().height),bg:getComputedStyle(x).backgroundColor})),visible:document.body.classList.contains('menu-open')}));
   report.views.push({name:'menu-principal',width,closed:menu,expanded:null});if(width===360)await capture(p,'menu-principal',false);await p.evaluate(()=>toggleMenu());
   report.errors.push(...await p.evaluate(before=>JSON.stringify(db)===before?[]:[{message:'La navegación modificó datos del fixture'}],before));
   await ctx.close();await oldCtx.close();
  }
  for(const [name,day,sub,gap] of [['dia21','2026-12-19',false,false],['dia22','2026-12-20',false,false],['dia22-sustitucion','2026-12-20',true,false],['dia22-pendiente','2026-12-20',false,true]]){
   const {p,ctx}=await open(browser,360,day,sub,gap,false);const {p:old,ctx:oldCtx}=await open(browser,360,day,sub,gap,false,'original');await goto(p,'lotes','lotes');await goto(old,'lotes','lotes');
   if(gap){for(const q of [p,old])await q.evaluate(()=>{const m=existingLog('B','2026-12-19');if(m?.mealRecords){const idx=Object.keys(m.mealRecords).find(k=>m.mealRecords[k].hour===11);if(idx!==undefined){delete m.mealRecords[idx];m.qty=Object.values(m.mealRecords).reduce((n,r)=>n+r.grams/1000,0);}}render();});}
   const calc=q=>q.evaluate(()=>{const l=lot('B'),f=supplyForecast();return ['inicio','engorde'].map(item=>({stage:stageSummary(l,item),remaining:stageRemaining(l,item,f),past:stagePendingPast(l,item),product:f.budget.lots[l.id]?.[item]}))});
   const candidateCalc=await calc(p),referenceCalc=await calc(old);
   const normalize=x=>{if(Array.isArray(x))return x.map(normalize);if(x&&typeof x==='object')return Object.fromEntries(Object.entries(x).filter(([k])=>!['excess','physicalNeed','physicalCovered','physicalDeficit'].includes(k)).map(([k,v])=>[k,normalize(v)]));return x;};
   if(!sub)assert.deepEqual(normalize(candidateCalc),normalize(referenceCalc),name+' non-substitution calculations changed');
   else {assert(candidateCalc[1].product.need>0,'Substitution stage demand missing');assert(candidateCalc[1].product.covered>0,'Substitution stage coverage missing');assert(candidateCalc[1].product.deficit>=0,'Invalid substitution stage deficit');}
   const overview=p.locator('.lot-card').filter({has:p.locator('.lot-identity strong',{hasText:'Lote de prueba B'})}).locator('.stage-overview145');
   assert(await overview.isVisible(),name+' overview hidden');
   assert.equal(await overview.locator('.stage-mini145').count(),2);
   const expected=await p.evaluate(()=>{const l=lot('B'),f=supplyForecast();return ['inicio','engorde'].map(item=>({item,logged:gramText(stageSummary(l,item).logged),future:gramText(stageRemaining(l,item,f)),past:stagePendingPast(l,item),data:stageData145(l,item,f)}))});
   for(const x of expected){const box=overview.locator('[data-stage="'+x.item+'"]');assert((await box.innerText()).includes(x.logged));assert((await box.innerText()).includes(x.future));if(x.past)assert((await box.innerText()).includes('Pendiente de registrar'));}
   if(gap)assert(expected[0].past>0,'Historical gap fixture must actually have a past pending ration');
   if(name==='dia21')assert((await overview.innerText()).includes('Comienza mañana'));
   if(sub){assert(expected[1].data.planned.inicio>0);assert.equal(expected[1].data.planned.engorde,0);assert((await overview.innerText()).includes('Futuro con iniciación'));}
   await overview.screenshot({path:dir+'/'+name+'-visible.png'});
   await stages(p,name);const products=p.locator('.product-supply145');await goto(p,'lotes','lotes');const c=p.locator('.lot-card').filter({has:p.locator('.lot-identity strong',{hasText:'Lote de prueba B'})});
   await c.locator('details.lot-section').first().evaluate(d=>d.open=true);await c.locator('.lot-integral > details').filter({has:p.locator('summary',{hasText:'Alimentación y abastecimiento'})}).evaluate(d=>d.open=true);
   const supply=c.locator('.product-supply145');assert(await supply.isVisible());if(sub){const init=await supply.locator('[data-product="inicio"]').innerText();const eng=await supply.locator('[data-product="engorde"]').innerText();assert(init.includes('Por abastecer'));assert(eng.includes('Sin demanda prevista'));}
   report.assertions.push({scenario:name,stageVisible:true,motorIdentical:true,verified:expected});
   await ctx.close();await oldCtx.close();await oldCtx.close();
  }
   assert.equal(report.errors.length,0,JSON.stringify(report.errors));
 }finally{await browser.close();server.close();fs.writeFileSync(dir+'/resultado.json',JSON.stringify(report,null,2));console.log('AUDIT',report.views.length,'vistas medidas;',report.scenarios.length,'escenarios;',report.errors.length,'incidencias de ejecución');}
})().catch(e=>{console.error(e);process.exitCode=1});
