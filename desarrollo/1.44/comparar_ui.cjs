const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(process.argv[2]||'build');
const now=Date.parse('2026-12-16T22:56:52Z');
const base={lots:[{id:'A',name:'Lote de prueba A',birth:'2026-11-10',arrival:'2026-11-15',arrivalAge:5,arrivalTime:'06:00',initial:40,target:42,corral:'1',supplier:'Proveedor de prueba'},{id:'B',name:'Lote de prueba B',birth:'2026-11-28',arrival:'2026-12-03',arrivalAge:5,arrivalTime:'11:00',initial:40,target:42,corral:'2',supplier:'Proveedor de prueba'}],moves:[],clients:[],birds:[],sales:[],payments:[],reservations:[],exchanges:[],ownerOffsets:[],approvedClosings:[],household:[],treatments:[],trackedBirds:[],openingNequi:-12500,openingCash:50000};
for(const [id,item,qty,cost] of [['I','inicio',160,380000],['E','engorde',160,396000]])base.moves.push({id,type:'compra',item,qty,cost,date:'2026-11-15',receivedAt:'2026-11-15T10:00:00.000Z',method:'credito'});
const feed=[0,11,16,20,24,27,31,35,39,44,48,53,58,63,68,73,79,84,90,96,101,107,113,119,125,131,137,142,148,154,159,164,170,175,180,184,189,193,197,201,205,209,212,215,218,221];
for(const l of base.lots){
 for(let age=5;age<=Math.floor((new Date('2026-12-16T12:00:00Z')-new Date(l.birth+'T12:00:00Z'))/86400000);age++){
  const day=new Date(Date.parse(l.birth+'T12:00:00Z')+age*86400000).toISOString().slice(0,10), item=age<=21?'inicio':'engorde',hours=age<=21?[6,11,15,19]:[6,17],mealRecords={};
  for(let i=0;i<hours.length;i++){
   if(day===l.arrival&&l.id==='B'&&hours[i]<11)continue;
   const at=new Date(day+'T'+String(hours[i]).padStart(2,'0')+':00:00-05:00').toISOString();
   if(Date.parse(at)>now)continue;
   const grams=Math.floor(feed[age]*40/hours.length);mealRecords[i]={hour:hours[i],item,grams,scheduledAt:at,automatic:true,estimated:false};
  }
  if(Object.keys(mealRecords).length)base.moves.push({id:l.id+'-'+day,type:'alimentacion',date:day,item,qty:Object.values(mealRecords).reduce((n,r)=>n+r.grams/1000,0),lot:l.id,mealRecords,automatic:true,source:'ross-schedule'});
 }
 base.moves.push({id:'P'+l.id,type:'compra',item:'pollitos',date:l.arrival,qty:40,cost:160000,method:'credito',businessPurchase:true,allocations:[{lot:l.id,item:'pollitos',cents:16000000}]});
}
const server=http.createServer((req,res)=>{const name=decodeURIComponent(req.url.split('?')[0]).replace(/^\//,'');const file=path.resolve(root,name||'original/assets/index.html');if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file));});
const views=[['inicio',''],['lotes','lotes'],['lotes','corrales'],['lotes','programacion'],['lotes','registro'],['lotes','mortalidad'],['lotes','traslados'],['guia',''],['ambiente',''],['consumos','resumen'],['consumos','registro'],['inventario','existencias'],['inventario','plan'],['inventario','compras'],['inventario','entradas'],['inventario','costos'],['beneficio',''],['ventas','historial'],['ventas','nueva'],['ventas','clientes'],['ventas','cartera'],['clientes',''],['finanzas','gastos'],['finanzas','caja'],['finanzas','nequi'],['finanzas','efectivo'],['finanzas','obligaciones'],['finanzas','rentabilidad'],['finanzas','compensaciones'],['finanzas','saldos'],['finanzas','historial'],['tratamientos',''],['respaldo','respaldo'],['respaldo','referencia'],['respaldo','uso'],['respaldo','ubicacion'],['respaldo','perfil']];
const normalize=s=>s.replace(/Android 1\.4[34]/g,'Android VERSION').replace(/<span class="date144-control">(<input[^>]*>)<small class="hint141 date144" id="date-format-\d+">[^<]*<\/small><\/span>/g,'$1').replace(/ lang="es-CO" aria-describedby="date-format-\d+"/g,'').replace(/ · Total del día/g,' · Hoy').replace(/Cubierto por inventario(<\/span><strong>)/g,'Asignado a este lote$1');
const controls=page=>page.evaluate(()=>Array.from(document.querySelectorAll('#view button,#view input,#view select,#view textarea,#view summary')).map(el=>[el.tagName,el.getAttribute('onclick')||'',el.getAttribute('name')||'',el.tagName==='SUMMARY'?el.textContent.trim():'',el.getAttribute('type')||'']));
const containerOrder=p=>p.evaluate(()=>[...document.querySelector('.dash-shell').children].map(e=>[e.tagName,e.className,e.querySelector(':scope > h2,:scope > summary')?.textContent||'']));
async function init(browser,width,kind,errors){
 const ctx=await browser.newContext({viewport:{width,height:760},serviceWorkers:'block',locale:'es-CO',timezoneId:'America/Bogota'});
 await ctx.addInitScript(({base,now})=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));const OriginalDate=Date;class FixedDate extends OriginalDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}window.Date=FixedDate;},{base,now});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(kind+': '+e.message));await p.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
 await p.goto('http://127.0.0.1:'+server.address().port+'/'+kind+'/assets/index.html');await p.waitForSelector('.dash-shell');
 return {ctx,p};
}
async function shot(p,kind,name){await p.screenshot({path:`capturas/${kind}-${name}.png`,fullPage:true});}
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});let checks=0,equal=0;fs.mkdirSync('capturas',{recursive:true});
 try{
 for(const width of [320,360,412]){
  const errors=[],{ctx:oldCtx,p:old}=await init(browser,width,'original',errors),{ctx:newCtx,p:cur}=await init(browser,width,'candidate',errors);
  const before=await old.evaluate(()=>JSON.stringify(db));assert.equal(await cur.evaluate(()=>JSON.stringify(db)),before);
  for(const [v,t] of views){
   for(const p of [old,cur])await p.evaluate(([v,t])=>goTab(v,t),[v,t]);
   const d=await cur.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,view:!!document.querySelector('#view').textContent.trim()}));
   assert(d.view && d.body<=width+2,`${width} ${v}/${t} invalid layout ${d.body}`);
   assert.deepEqual(await controls(cur),await controls(old),`${v}/${t}: changed controls or order`);
   const dateControls=p=>p.evaluate(()=>[...document.querySelectorAll('#view input[type=date]')].map(i=>[i.name,i.value,i.min,i.max,i.required,i.disabled]));
   assert.deepEqual(await dateControls(cur),await dateControls(old),v+'/'+t+' dates changed');
   const dateReadings=await cur.evaluate(()=>[...document.querySelectorAll('#view input[type=date]')].map(i=>[i.value,i.nextElementSibling?.classList.contains('date144'),i.nextElementSibling?.textContent]));
   for(const [value,has,reading] of dateReadings){assert(has,'Missing localized date');assert.equal(reading,value?value.split('-').reverse().join('/'):'DD/MM/AAAA');}
   const dateVisual=await cur.evaluate(()=>[...document.querySelectorAll('#view input[type=date]')].filter(i=>i.getBoundingClientRect().width>0).map(i=>[getComputedStyle(i,'::-webkit-datetime-edit').opacity,getComputedStyle(i.nextElementSibling).position,getComputedStyle(i.nextElementSibling).pointerEvents]));
   for(const [opacity,pos,pointer] of dateVisual){assert.equal(pos,'absolute');assert.equal(pointer,'none');}
   if(v==='lotes'&&t==='registro'){
    assert(await cur.evaluate(()=>{const i=document.querySelector('input[type=date]'),old=i.value,form=i.closest('form'),dirty=form.getAttribute('data-dirty');i.value='2026-12-15';i.dispatchEvent(new Event('input',{bubbles:true}));const ok=i.nextElementSibling.textContent==='15/12/2026';i.focus();const focus=getComputedStyle(i.nextElementSibling).visibility==='hidden';i.blur();i.value=old;i.dispatchEvent(new Event('input',{bubbles:true}));if(dirty===null)form.removeAttribute('data-dirty');else form.setAttribute('data-dirty',dirty);return ok&&focus&&i.value===old;}),'Date selector or editing state broken');
   }
   const tabs=await cur.evaluate(()=>[...document.querySelectorAll('.module-tabs button')].filter(b=>!b.textContent.trim().includes(' ')).map(b=>{const r=document.createRange();r.selectNodeContents(b);return [b.textContent,r.getClientRects().length,r.getBoundingClientRect().width,b.clientWidth]}));
   for(const [title,lines,textWidth,buttonWidth] of tabs){assert(lines<=1 && textWidth<=buttonWidth+1,'Broken tab '+title+' '+width);}
   const changed=v==='inicio'||(v==='lotes'&&t==='lotes');
   if(!changed){
     assert.equal(normalize(await cur.locator('#view').innerHTML()),normalize(await old.locator('#view').innerHTML()),`${v}/${t}: unrelated module changed`);
     equal++;
   }
   if(v==='inicio'){
    assert.deepEqual(await containerOrder(cur),await containerOrder(old),'Home module order changed');
    assert(await cur.locator('.dash-shell > .dash-kpis').isVisible(),'Financial summary hidden');
    for(const title of ['Efectivo','Nequi','Caja total'])assert(await cur.locator('.dash-kpis .dash-kpi').filter({hasText:title}).first().isVisible(),title+' not visible');
    assert(await cur.locator('.dash-shell > .module-grid').count()===await old.locator('.dash-shell > .module-grid').count());
    const originalColor=await old.locator('.next-feed').first().evaluate(e=>getComputedStyle(e).backgroundColor);
    const nextColor=await cur.locator('.feeding143').first().evaluate(e=>getComputedStyle(e).backgroundColor);
    assert.equal(originalColor,nextColor,'Original feeding color changed');assert.notEqual(nextColor,'rgb(255, 255, 255)');
    const oldSup=await old.locator('.dash-alert').filter({hasText:'ITALCOL'}).evaluateAll(es=>es.map(e=>getComputedStyle(e).backgroundColor));
    const newSup=await cur.locator('.dash-alert').filter({hasText:'ITALCOL'}).evaluateAll(es=>es.map(e=>getComputedStyle(e).backgroundColor));
    assert.deepEqual(newSup,oldSup,'Supply card status color regression');
    assert.equal(await cur.locator('.supply143').count(),2);
    const visual=await cur.evaluate(()=>[...document.querySelectorAll('.dash-shell .module-grid .module-card')].map(el=>({color:getComputedStyle(el).backgroundColor,heading:Math.round(el.querySelector('.module-head').getBoundingClientRect().top-el.getBoundingClientRect().top),title:el.querySelector('h2').textContent})));
    assert(visual.every(x=>!['rgb(255, 254, 250)','rgb(255, 255, 255)'].includes(x.color)),'Untinted dashboard tile');
    assert(Math.max(...visual.map(x=>x.heading))-Math.min(...visual.map(x=>x.heading))<=2,'Module header misalignment');
    assert(new Set(visual.map(x=>x.color)).size>=2,'Palette not differentiated');
    assert(await cur.getByText('Engorde · Total del día',{exact:true}).count()===1,'Daily ration label missing');
    assert(await cur.locator('.supply143-lot').count()>0);
    assert(await cur.locator('.dash-kpis .dash-kpi.farm-critical').count()>=1,'Critical financial alerts missing');
    if(width===360){await shot(old,'original','inicio');await shot(cur,'candidate','inicio');for(const title of ['Caja total','Efectivo','Nequi']){
      await cur.locator('.dash-kpis .dash-kpi').filter({hasText:title}).first().click();
      assert(await cur.locator('.module-tabs').isVisible(),'Original financial navigation missing');
      assert(await cur.locator('#view h2').filter({hasText:title==='Caja total'?'Caja':title}).first().isVisible(),'Access not routed: '+title);
      await cur.evaluate(()=>goTab('inicio'));
    }}
   }
   if(v==='lotes'&&t==='lotes'){
    for(const p of [old,cur]){assert.equal(await p.locator('.lot-card').count(),2);assert.equal(await p.locator('.lot-card .lot-metrics > div').count(),6);assert.equal(await p.locator('.lot-card .actions button').filter({hasText:'Mortalidad'}).count(),2);await p.locator('.lot-card').first().locator('summary').filter({hasText:'Ficha del lote'}).click();await p.locator('.lot-card').first().locator('summary').filter({hasText:'Alimentación y abastecimiento'}).click();}
    const first=cur.locator('.lot-card').first();
    for(const label of ['Referencia original de la etapa','Total registrado + proyectado','Consumo de hoy','Consumo a la fecha','Cubierto con iniciación','Consumo restante de etapa','Alimento disponible (general)','Por abastecer','Cubierto por inventario'])assert(await first.getByText(label,{exact:false}).first().isVisible(),label+' missing/hidden');
    if(width===360){await shot(old,'original','lote-alimentacion');await shot(cur,'candidate','lote-alimentacion');}
    for(const p of [old,cur]){await p.locator('.lot-card').first().locator('summary').filter({hasText:'Alimentación y abastecimiento'}).click();await p.locator('.lot-card').first().locator('summary').filter({hasText:'Ficha del lote'}).click();}
   }
   if(width===360&&[['finanzas','gastos'],['lotes','registro'],['finanzas','compensaciones'],['finanzas','caja'],['ventas','historial'],['respaldo','respaldo']].some(x=>x[0]===v&&x[1]===t)){await shot(old,'original',v+'-'+t);await shot(cur,'candidate',v+'-'+t);}
   checks++;
  }
  assert.deepEqual(errors,[],width+' JS errors');assert.equal(await cur.evaluate(()=>JSON.stringify(db)),before,'Candidate navigation changed data');await oldCtx.close();await newCtx.close();
 }
 console.log('PASS: '+checks+' paired mobile views; '+equal+' unrelated views identical after normalizing approved date captions/version; controls, values, sequence, alert colors, dates and financial access preserved.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
