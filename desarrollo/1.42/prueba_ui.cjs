const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(process.argv[2]||'build/assets');
const now=Date.parse('2026-12-16T22:56:52Z');
const base={lots:[{id:'A',name:'Lote de prueba A',birth:'2026-11-10',arrival:'2026-11-15',arrivalAge:5,arrivalTime:'06:00',initial:40,target:42,corral:'1',supplier:'Proveedor de prueba'},{id:'B',name:'Lote de prueba B',birth:'2026-11-28',arrival:'2026-12-03',arrivalAge:5,arrivalTime:'11:00',initial:40,target:42,corral:'2',supplier:'Proveedor de prueba'}],moves:[],clients:[],birds:[],sales:[],payments:[],reservations:[],exchanges:[],ownerOffsets:[],approvedClosings:[],household:[],treatments:[],trackedBirds:[],openingNequi:0,openingCash:0};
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
const server=http.createServer((req,res)=>{const name=decodeURIComponent(req.url.split('?')[0]).replace(/^\//,'')||'index.html';const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file));});
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=await chromium.launch({headless:true});
 let count=0;
 try{
  for(const width of [320,360,412]){
   const ctx=await browser.newContext({viewport:{width,height:760},serviceWorkers:'block',locale:'es-CO',timezoneId:'America/Bogota'});
   await ctx.addInitScript(({base,now})=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));const OriginalDate=Date;class FixedDate extends OriginalDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}window.Date=FixedDate;},{base,now});
   const p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.route('**/*',route=>route.request().url().startsWith('http://127.0.0.1:')?route.continue():route.abort());
   await p.goto('http://127.0.0.1:'+server.address().port+'/');await p.waitForSelector('.stock-overview142');
   const original=await p.evaluate(()=>JSON.stringify(db));const views=[['inicio',''],['lotes','lotes'],['lotes','corrales'],['lotes','programacion'],['lotes','registro'],['lotes','mortalidad'],['lotes','traslados'],['guia',''],['ambiente',''],['consumos','resumen'],['consumos','registro'],['inventario','existencias'],['inventario','plan'],['inventario','compras'],['inventario','entradas'],['inventario','costos'],['beneficio',''],['ventas','historial'],['ventas','nueva'],['ventas','clientes'],['ventas','cartera'],['clientes',''],['finanzas','gastos'],['finanzas','caja'],['finanzas','nequi'],['finanzas','efectivo'],['finanzas','obligaciones'],['finanzas','rentabilidad'],['finanzas','compensaciones'],['finanzas','saldos'],['finanzas','historial'],['tratamientos',''],['respaldo','respaldo'],['respaldo','referencia'],['respaldo','uso'],['respaldo','ubicacion'],['respaldo','perfil']];
   fs.mkdirSync('capturas',{recursive:true});
   for(const [view,tab] of views){
    await p.evaluate(([v,t])=>goTab(v,t),[view,tab]);
    const dims=await p.evaluate(()=>({body:document.documentElement.scrollWidth,viewport:innerWidth,view:!!document.querySelector('#view').textContent.trim()}));
    assert(dims.view,`${view}/${tab}: empty view`);
    assert(dims.body<=width+2,`${view}/${tab} at ${width}: overflow ${dims.body}`);
    if(view==='inicio'){assert(await p.locator('.stock-overview142 .stock142').count()===2);assert(await p.locator('.dash-alert').count()>0);}
    if(view==='lotes'&&tab==='lotes'){
     assert(await p.locator('.lot-card').count()===2);
     assert(await p.locator('.lot-card .lot-metrics.summary142').count()===2);
     const first=p.locator('.lot-card').first();
     await first.getByText('Alimentación y abastecimiento',{exact:true}).click();
     assert(await first.locator('.stage142:visible').count()===2);
     await first.getByText('Alimentación y abastecimiento',{exact:true}).click();
     await first.getByText('Costos y rentabilidad',{exact:true}).click();
     assert(await first.getByText('Costos del lote',{exact:true}).isVisible());
     await first.getByText('Costos y rentabilidad',{exact:true}).click();
    }
    if(view==='inventario'&&tab==='plan')assert(await p.getByText('Necesidad individual por lote',{exact:true}).isVisible());
    if(view==='finanzas'&&tab==='gastos'){assert(await p.locator('.section-switch142 select').isVisible());await p.locator('.section-switch142 select').selectOption('caja');assert(await p.locator('.section-switch142 select').inputValue()==='caja');}
    if(width===360&&[['inicio',''],['lotes','lotes'],['inventario','plan'],['consumos','resumen'],['guia',''],['finanzas','caja'],['ventas','historial'],['respaldo','respaldo']].some(x=>x[0]===view&&x[1]===tab))await p.screenshot({path:`capturas/${view}-${tab||'principal'}.png`,fullPage:true});
    count++;
   }
   assert.deepEqual(errors,[],width+' JS errors');assert.equal(await p.evaluate(()=>JSON.stringify(db)),original,'Navigation changed records');
   await ctx.close();
  }
  console.log('PASS',count,'mobile view checks; read-only navigation preserved the synthetic records.');
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
