/* Gate de producto y regresión 1.52.0. Solo fixtures sintéticos, sin acceso externo.
 * node next52/qa/gate.cjs BASE_ASSETS CAND_ASSETS EVIDENCE BASE_RESULTS_JSON BASE_CHECKS_JSON
 */
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const fixture=require('../../next49/qa/fixture.cjs');
const auditScreen=require('../../next50/qa/geometry.cjs');
const [baseDir,candDir,out,baselineResults,baselineChecks]=process.argv.slice(2);
if(!baseDir||!candDir||!out||!baselineResults||!baselineChecks)throw Error('BASE_ASSETS CAND_ASSETS EVIDENCE BASE_RESULTS_JSON BASE_CHECKS_JSON');
const roots={base:path.resolve(baseDir),candidate:path.resolve(candDir)};
const routes={inicio:[''],lotes:['lotes','corrales','programacion','registro','mortalidad','traslados'],guia:[''],ambiente:[''],consumos:['resumen','registro'],inventario:['existencias','plan','compras','entradas','costos'],beneficio:[''],ventas:['historial','nueva','clientes','cartera','canjes'],clientes:[''],finanzas:['gastos','caja','nequi','efectivo','obligaciones','rentabilidad','compensaciones','saldos','historial'],tratamientos:[''],respaldo:['respaldo','referencia','uso','ubicacion','perfil']};
const allViews=Object.entries(routes).flatMap(([r,ts])=>ts.map(t=>[r,t]));
assert.equal(allViews.length,38);
const priority=[['inicio',''],['lotes','lotes'],['guia',''],['ambiente',''],['consumos','resumen'],['consumos','registro'],['inventario','existencias'],['inventario','plan'],['inventario','entradas'],['inventario','compras'],['beneficio',''],['ventas','historial'],['ventas','nueva'],['ventas','cartera'],['clientes',''],['finanzas','obligaciones'],['finanzas','compensaciones']];
const checks=[],results=[],errors=[],diagnostics=[],taskMetrics=[];
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const [_,role,...p]=decodeURIComponent(req.url.split('?')[0]).split('/');
 const root=roots[role];if(!root){res.writeHead(404);return res.end()}
 const file=path.resolve(root,p.join('/'));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');
 res.end(fs.readFileSync(file));
});
function check(name,passed,detail=null){const c={name,passed:!!passed,detail};checks.push(c);if(!passed)console.log('FALLÓ',name,JSON.stringify(detail).slice(0,700));}
async function guarded(name,fn){try{await fn()}catch(e){check(name,false,String(e?.stack||e).slice(0,1000))}}
function synthetic(mode){
 const f=fixture('2026-12-22',mode==='gap');
 if(mode==='empty'){for(const k of Object.keys(f.base))if(Array.isArray(f.base[k]))f.base[k]=[];f.base.openingCash=0;f.base.openingNequi=0;}
 if(mode==='cross'){
  // Compras atribuidas a lotes; misma existencia física que el fixture operativo.
  f.base.moves.find(m=>m.id==='I').originLot='A';f.base.moves.find(m=>m.id==='E').originLot='A';
  f.base.moves.find(m=>m.id==='QA-F1').originLot='B';
  // Venta real por despacho liquidado, junto con las dos ventas ordinarias y una reserva pendiente.
  const b=f.base.birds.find(b=>b.id==='QA-AVE-3');
  b.sold=true;
  f.base.reservations.push({id:'QA-R-SETTLED',birds:[b.id],client:'C-SEG',code:b.code,shippedGrams:b.grams,status:'settled',date:'2026-12-21',dispatchedAt:'2026-12-21',sale:'QA-V-DISPATCH'});
  f.base.sales.push({id:'QA-V-DISPATCH',birds:[b.id],code:b.code,client:'C-SEG',shippedGrams:b.grams,receivedGrams:1950,price:16000,unit:'kg',exact:31200,total:31200,rounding:0,method:'nequi',date:'2026-12-22'});
  f.base.payments.push({id:'QA-P-DISPATCH',kind:'cobro',method:'nequi',amount:31200,sale:'QA-V-DISPATCH',date:'2026-12-22',note:'Despacho de prueba'});
 }
 return f;
}
async function context(browser,origin,role='candidate',width=360,mode='normal'){
 const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/Bogota',isMobile:true,deviceScaleFactor:1,hasTouch:true,locale:'es-CO',serviceWorkers:'block'});
 await ctx.addInitScript(({base,now})=>{
  if(localStorage.getItem('qa52-init')!=='1'){localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));localStorage.setItem('qa52-init','1');}
  const D=Date;class Fixed extends D{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};window.Date=Fixed;
  const si=window.setInterval.bind(window);window.__qaIntervals=[];window.setInterval=(f,t,...args)=>{if(typeof f==='function')window.__qaIntervals.push({f,t,args});return si(f,t,...args)};
 },synthetic(mode));
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push({role,width,mode,message:String(e.message)}));pg.on('dialog',d=>{diagnostics.push({dialog:d.type(),text:d.message()});return d.type()==='alert'||(d.type()==='confirm'&&pg.__qaAllowConfirm)?d.accept():d.dismiss()});
 await pg.goto(origin+role+'/index.html',{waitUntil:'domcontentloaded'});await pg.waitForSelector('#view > *',{timeout:15000});
 return {pg,ctx};
}
// Navigation exclusively through rendered user controls. No evaluate(render/page=...) fallbacks.
const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const ctxSelector='select[data-f51-context],select[data-f50-context]';
const actionSignatures=d=>d.formActions.map(f=>JSON.stringify([f.action,f.fields.map(x=>x.startsWith('#')?'#'+x.slice(x.indexOf('|')):x).sort()])).sort();
const state=pg=>pg.evaluate(()=>({page,tab:activeTab,lot:typeof f50Selected==='function'?f50Selected():null,menu:document.body.classList.contains('menu-open')}));
async function visit(pg,r,t=''){
 let cur=await state(pg);
 if(cur.menu){await pg.locator('.mobile-bottom [data-nav="menu"]').click();cur=await state(pg);}
 if(cur.page!==r){
   const bottom=pg.locator('.mobile-bottom [data-nav="'+r+'"]:visible');
   if(await bottom.count()){await bottom.first().click({timeout:2500});pg.__clicks++;}
   else{
     await pg.locator('.mobile-bottom [data-nav="menu"]').click({timeout:2500});pg.__clicks++;
     const menu=pg.locator('aside [data-module="'+r+'"]:visible,aside [onclick*="go(\''+r+'\')"]:visible').first();
     if(!await menu.count())throw Error('Ruta no descubrible en menú: '+r);
     await menu.click({timeout:2500});pg.__clicks++;
   }
 }
 cur=await state(pg);
 if(cur.page!==r||cur.menu)throw Error('Navegación de módulo incorrecta: '+JSON.stringify({wanted:r,cur}));
 if(t&&cur.tab!==t){
   const dropdown=pg.locator('select[data-f51-section]:visible').first();
   if(await dropdown.count()){
    // Native selector is a user control; options are selected through Playwright.
    const val=await dropdown.locator('option[data-tab="'+t+'"]').count()?await dropdown.locator('option[data-tab="'+t+'"]').getAttribute('value'):t;
    await dropdown.selectOption(val,{timeout:2500});pg.__clicks++;
   }else{
   let tab=pg.locator('#view [data-tab="'+t+'"],#view .module-tabs button[onclick*="\''+t+'\'"]').first();
   if(!await tab.count())throw Error('Falta pestaña '+r+'/'+t);
   if(!await tab.isVisible()){
     // Open actual summary/button, not setting details.open from JS.
     const d=tab.locator('xpath=ancestor::details[1]/summary');
     if(await d.count()&&await d.isVisible()){await d.click({timeout:2000});pg.__clicks++;}
   }
   if(!await tab.isVisible())throw Error('Pestaña no alcanzable '+r+'/'+t);
   await tab.click({timeout:2500});pg.__clicks++;
   }
 }
 cur=await state(pg);
 if(cur.page!==r||(t&&cur.tab!==t))throw Error('Destino incorrecto: '+JSON.stringify({wanted:[r,t],cur}));
 await pg.evaluate(()=>window.scrollTo(0,0));await pg.waitForTimeout(30);
 return cur;
}
async function expose(pg,l){
 if(await l.isVisible())return;
 for(let i=0;i<6&&!await l.isVisible();i++){
  const target=await l.evaluate(e=>{
    let found=null;for(let n=e.parentElement;n;n=n.parentElement){if(n.matches('details:not([open])'))found=n;}
    if(found){const ix=[...document.querySelectorAll('#view details')].indexOf(found);return ix;}return -1;
  }).catch(()=>-1);
  if(target<0)break;
  await pg.locator('#view details').nth(target).locator(':scope > summary').click({timeout:2500});pg.__clicks++;
 }
 if(!await l.isVisible())throw Error('Control existente pero no alcanzable: '+l);
}
async function shot(pg,name,full=false){await pg.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:75,fullPage:full,animations:'disabled'});}
const beforeFold=async locator=>locator.evaluate(el=>{
 const r=el.getBoundingClientRect(),n=document.querySelector('.mobile-bottom')?.getBoundingClientRect().top||innerHeight;
 return {top:Math.round(r.top),bottom:Math.round(r.bottom),left:Math.round(r.left),right:Math.round(r.right),fold:Math.round(n),height:Math.round(r.height),shown:!!el.getClientRects().length&&r.height>0&&!el.closest('[hidden]'),inView:r.top>=0&&r.bottom<=n+2&&r.left>=0&&r.right<=innerWidth+2};
});
async function uxMetrics(pg){
 return pg.evaluate(()=>{
 const view=document.querySelector('#view'),fold=document.querySelector('.mobile-bottom')?.getBoundingClientRect().top||innerHeight;
 const visible=e=>!!e?.getClientRects()?.length&&e.getBoundingClientRect().height>0&&!e.closest('[hidden]')&&getComputedStyle(e).visibility!=='hidden';
 const headings=[...view.querySelectorAll('h2,h3')].filter(visible);
 const top=headings[0]?.getBoundingClientRect().top??null;
 const tabs=view.querySelector('.module-tabs'),tabBounds=tabs?.getBoundingClientRect();
 const ctx=view.querySelector('.f50-context,.f51-context');
 const act=[...view.querySelectorAll('[data-f51-cta],button[onclick*="goForm"],button[onclick*="openPackage"]')].filter(visible).map(e=>({label:e.textContent.trim(),kind:e.dataset.f51Cta||'',top:Math.round(e.getBoundingClientRect().top),bottom:Math.round(e.getBoundingClientRect().bottom)}));
 const broken=[];
 for(const el of view.querySelectorAll('button,summary,h2,h3,[data-f51-cta],.f50-stat-line,.f50-context .f48-select-value,.f51-section-selector .f48-select-value')){
  if(!visible(el))continue;
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
  while(n=walker.nextNode()){
   if(!visible(n.parentElement))continue;
   for(const m of n.textContent.matchAll(/[\p{L}]{4,}/gu)){
    const rg=document.createRange();rg.setStart(n,m.index);rg.setEnd(n,m.index+m[0].length);
    if(new Set([...rg.getClientRects()].filter(r=>r.width>.5&&r.height>.5).map(r=>Math.round(r.top/2))).size>1)broken.push({text:m[0],label:el.innerText?.trim().slice(0,80)});
   }
  }
 }
 const dateIssues=[];
 for(const el of view.querySelectorAll('.date144-control .date144')){
  if(!visible(el)||getComputedStyle(el).opacity==='0'||!el.textContent.trim())continue;
  const field=el.closest('.date144-control')?.querySelector('input[type=date]');
  if(!field||document.activeElement===field||!visible(field))continue;
  const range=document.createRange();range.selectNodeContents(el);
  const rects=[...range.getClientRects()].filter(r=>r.width>.5&&r.height>.5);
  const lines=new Set(rects.map(r=>Math.round(r.top/2)));
  const bounds=el.getBoundingClientRect(),input=field.getBoundingClientRect();
  if(!rects.length||lines.size!==1||rects.some(r=>r.left<bounds.left-2||r.right>bounds.right+2||r.top<input.top-2||r.bottom>input.bottom+2)){
   dateIssues.push({text:el.textContent,field:field.name||field.id||field.getAttribute('aria-label'),lines:lines.size,bounds:[bounds.left,bounds.top,bounds.right,bounds.bottom].map(Math.round),rects:rects.map(r=>[r.left,r.top,r.right,r.bottom].map(Math.round))});
  }
 }
 const glue=[...view.querySelectorAll('.bird-choice,.record-card,.f50-stat-line,.f50-kpi')].filter(visible).map(e=>e.innerText).filter(t=>/\d{2}\/\d{2}\/\d{4}Costo|\d{2}\/\d{2}\/\d{4}Precio|\d{4}Costo|[\p{L}\d]Beneficio:/iu.test(t));
 return {firstHeading:headings[0]?.innerText||null,firstHeadingTop:top===null?null:Math.round(top),fold:Math.round(fold),tabHeight:tabBounds?Math.round(tabBounds.height):null,contextHeight:ctx?Math.round(ctx.getBoundingClientRect().height):null,actions:act,broken:broken.slice(0,30),glue:glue.slice(0,10),dateIssues:dateIssues.slice(0,40)};
 });
}
const baseline=baselineResults&&fs.existsSync(baselineResults)?JSON.parse(fs.readFileSync(baselineResults,'utf8')):null;
const baselineTaskChecks=baselineChecks&&fs.existsSync(baselineChecks)?JSON.parse(fs.readFileSync(baselineChecks,'utf8'))?.checks:null;
const baseTaskClicks=name=>baselineTaskChecks?.find(c=>c.name===name&&c.passed)?.detail?.clicks;
const baseByRoute=r=>baseline?.find(x=>x.width===360&&x.state==='normal'&&x.route===r[0]&&x.tab===r[1]);
async function collect(pg,width,r,t,stateName='normal',screenshot=true){
 const a=await auditScreen(pg),ux=await uxMetrics(pg),key=width+'-'+r+'-'+(t||'main')+'-'+stateName;
 results.push({width,route:r,tab:t,state:stateName,...a,ux});
 check('layout-'+key,!a.rootOverflow&&!a.issueCount&&!a.navIssues.length&&!a.wordIssues.length&&!a.separationIssues.length,{issues:a.issues.slice(0,10),nav:a.navIssues,words:a.wordIssues,gap:a.separationIssues});
 check('touch-'+key,a.targetCount===0,a.targets.slice(0,8));
 check('labels-'+key,a.missingLabels.length===0,a.missingLabels);
 check('texto-'+key,ux.glue.length===0&&ux.broken.length===0,{glue:ux.glue,broken:ux.broken});
 check('fecha-completa-'+key,ux.dateIssues.length===0,ux.dateIssues);
 if(a.contrastCount)diagnostics.push({name:'contraste estimado '+key,count:a.contrastCount,examples:a.contrast.slice(0,5)});
 // Geometry of priority in the comparable fixture, not a claim about aesthetic taste.
 if(width===360&&stateName==='normal'&&['lotes','inventario','ventas','finanzas'].includes(r)){
  const old=baseByRoute([r,t]);const prev=old?.composition?.firstH2Top;
  // Older changed route may have different h2; still require real visible operational heading and no regression on previously short route.
  if(prev!==null&&prev!==undefined&&ux.firstHeadingTop!==null){
   const limit=prev>330?Math.min(330,prev-65):Math.max(300,prev+25);
   check('jerarquia-'+r+'-'+t,ux.firstHeadingTop<=limit,{previous:prev,now:ux.firstHeadingTop,limit,first:ux.firstHeading});
  }else diagnostics.push({name:'jerarquia-sin-h2-comparable-'+r+'-'+t,previous:prev,now:ux.firstHeadingTop});
 }
 if(screenshot)await shot(pg,key,false);
}
// Supplemental open-state coverage; not counted as a worker navigation path. No forced view rendering.
async function expandInspection(pg){
 await pg.evaluate(()=>{for(const d of document.querySelectorAll('#view details'))d.open=true;});
 await pg.waitForTimeout(20);await pg.evaluate(()=>window.scrollTo(0,0));
}
function compareCoverage(){
 check('baseline-151-valid',Array.isArray(baseline)&&baseline.filter(x=>x.width===360&&x.state==='normal').length===38);
 if(!Array.isArray(baseline))return;
 for(const a of results.filter(x=>x.width===360&&x.state==='open')){
  const b=baseline.find(x=>x.width===360&&x.state==='open'&&x.route===a.route&&x.tab===a.tab);
  if(!b){check('baseline-presente-'+a.route+'-'+a.tab,false);continue;}
  const old=actionSignatures(b),cur=actionSignatures(a),missing=[];
  for(const s of old){const i=cur.indexOf(s);if(i<0)missing.push(s);else cur.splice(i,1);}
  check('formularios-preservados-'+a.route+'-'+a.tab,missing.length===0,{missing,added:cur});
 }
}
function compareProduct(){
 const routes=[['inicio',''],['lotes','lotes'],['consumos','registro'],['inventario','entradas'],['beneficio',''],['finanzas','obligaciones']];
 const changes=routes.map(([route,tab])=>{
  const before=baseByRoute([route,tab]),after=results.find(x=>x.width===360&&x.state==='normal'&&x.route===route&&x.tab===tab);
  return {route,tab,old:before?.height??null,current:after?.height??null,change:before?.height&&after?.height?Math.round((after.height/before.height-1)*100):null};
 });
 const sum=key=>changes.reduce((n,x)=>n+(x[key]||0),0),valid=changes.every(x=>Number.isFinite(x.change));
 const reduction=valid?Math.round((1-sum('current')/sum('old'))*100):null;
 diagnostics.push({name:'altura-recorridos-largos-360-850',changes,reduction,note:'Altura no mide comprensión ni es una meta aislada; los historiales pueden desplazarse.'});
 // The redesigned long pathways should measurably reduce unused starting hierarchy on aggregate without clipping/losing fields.
 check('producto-reduccion-altura-vistas-largas',valid&&reduction>=10,{changes,reduction,target:10});
 const base=baseByRoute(['inicio','']),current=results.find(x=>x.width===360&&x.state==='normal'&&x.route==='inicio');
 const quick=(obj,label)=>obj?.ux.actions.find(a=>normalize(a.label)===label);
 const start=[['compra','purchase'],['venta','sale']].map(([label,kind])=>{
  const old=quick(base,label),now=current?.ux.actions.find(a=>a.kind===kind&&a.bottom<=current.ux.fold)||quick(current,label);
  return {label,old:old?.top??null,current:now?.top??null,fold:current?.ux.fold??null,visible:!!now&&now.top>=0&&now.bottom<=current.ux.fold+2};
 });
 check('inicio-compra-venta-dentro-primera-pantalla',start.every(x=>x.visible),start);
}
async function snapshot(pg){return pg.evaluate(()=>{
 const f=supplyForecast(),ledger=feedCostLedger();
 return {valid:txValidate136(structuredClone(db),structuredClone(db)),stock:['inicio','engorde','bolsa_grande','bolsa_visceras'].map(i=>[i,stock(i),['inicio','engorde'].includes(i)?stockForAuto(i,Date.now()):null]),cash:cash(),nequi:nequi(),receivable:receivable(),debt:debt141(),sales:db.sales.map(s=>({id:s.id,total:s.total,method:s.method,spent:spent(s)})),lots:db.lots.map(l=>({id:l.id,alive:alive(l),production:lotProduction(l.id),stages:['inicio','engorde'].map(i=>stageData145(l,i,f))})),cross:crossLotBalances(),crossLedger:ledger.filter(x=>x.sourceLot&&x.sourceLot!==x.lot).map(x=>({source:x.sourceLot,dest:x.lot,item:x.item,grams:x.grams,cents:x.cents})),birds:db.birds.map(b=>({id:b.id,weight:grams(b),cost:birdProduction(b)})),forecast:f,db:JSON.stringify(db)};
})}
async function compareModel(browser,origin,mode){
 const b=await context(browser,origin,'base',360,mode),c=await context(browser,origin,'candidate',360,mode);
 try{
  const a=await snapshot(b.pg),d=await snapshot(c.pg);
  const keys=Object.keys(a);
  const mismatches=keys.filter(k=>{try{assert.deepEqual(a[k],d[k]);return false}catch{return true}});
  check('modelo-identico-'+mode,a.valid&&d.valid&&mismatches.length===0,{valid:[a.valid,d.valid],mismatches,stock:d.stock,cross:d.cross,sales:d.sales.length});
 }finally{await b.ctx.close();await c.ctx.close();}
}
async function cta(pg,kind,{optional=false}={}){
 const ls=pg.locator('#view [data-f51-cta="'+kind+'"]:visible');
 const a=await ls.count();
 if(!a){if(optional)return null;throw Error('Falta acción primaria '+kind);}
 // Choose an accessible visible control already in the first viewport, not arbitrary first match.
 for(let i=0;i<a;i++){const l=ls.nth(i),box=await beforeFold(l);if(box.inView)return l;}
 return ls.first();
}
async function checkTopAction(pg,kind,name){
 const a=await cta(pg,kind),rect=await beforeFold(a);check('cta-primera-pantalla-'+name,rect.inView,rect);return a;
}
async function selectLot(pg,lotId){
 const pick=pg.locator(ctxSelector).first();if(!await pick.count())throw Error('Falta selector de lote');
 await pick.selectOption(lotId);pg.__clicks++;
 const actual=await state(pg);check('seleccion-lote-'+lotId,actual.lot===lotId,actual);
}
async function clickAction(pg,a){await a.click({timeout:2500});pg.__clicks++;await pg.waitForTimeout(45);}
async function submit(pg,f){await expose(pg,f.locator('button[type=submit],button:not([type])').last());await clickAction(pg,f.locator('button[type=submit],button:not([type])').last());await pg.waitForTimeout(100);}
async function scopeAudit(pg){
 return pg.locator('#view [data-f51-scope]').evaluateAll(els=>els.filter(e=>e.getClientRects().length).map(e=>({scope:e.dataset.f51Scope,label:e.innerText.trim().slice(0,300)})));
}
async function lotFlow(pg){
 await visit(pg,'lotes','lotes');await selectLot(pg,'B');
 await visit(pg,'guia');let v=await state(pg);check('contexto-lote-guia-barra',v.lot==='B',v);
 const guides=await pg.locator('.f48-guide-lot').allInnerTexts();
 check('guia-solo-lote-seleccionado',guides.length>0&&guides.join(' ').includes('Lote de prueba B')&&!guides.join(' ').includes('Lote de prueba A'),guides.map(x=>x.slice(0,90)));
 await visit(pg,'inventario','existencias');v=await state(pg);check('contexto-lote-inventario-menu',v.lot==='B',v);
 const first=await pg.evaluate(()=>['inicio','engorde'].map(i=>{const e=document.querySelector('[data-f50-stock="'+i+'"]');const r=e?.getBoundingClientRect(),fold=document.querySelector('.mobile-bottom')?.getBoundingClientRect().top||innerHeight;return {item:i,top:r?.top,bottom:r?.bottom,fold,text:e?.innerText,expected:feedWeight(stock(i))}}));
 check('stock-ambos-productos-primer-vistazo',first.every(x=>x.top>=0&&x.bottom<=x.fold&&normalize(x.text).includes(normalize(x.expected))),first);
 const invScope=await scopeAudit(pg);check('alcance-inventario-finca-expreso',invScope.some(x=>x.scope==='global'&&/finca|general|compartid/i.test(x.label)),invScope);
 await visit(pg,'inventario','entradas');
 const fin=pg.locator('form[data-action="compra"] [name=originLot]').first();
 check('contexto-no-preasigna-contabilidad',await fin.count()>0&&await fin.inputValue()==='',{selected:await state(pg),origin:await fin.inputValue().catch(()=>null)});
 const linked=pg.locator('[data-f51-lot-linked]').first();
 const filter=pg.locator('[data-f50-history="inventario"] [data-f50-lot-filter]').first();
 check('filtro-hereda-contexto-no-contradice',await linked.count()>0||await filter.count()>0&&await filter.inputValue()==='B',{linked:await linked.count(),filter:await filter.inputValue().catch(()=>null)});
 const hist=pg.locator('[data-f50-history="inventario"]').first();await expose(pg,hist);
 const rows=hist.locator('[data-f50-row]:visible');
 let texts=await rows.evaluateAll(es=>es.map(e=>({lot:e.dataset.f50Lots,text:e.innerText.slice(0,150)})));
 check('historial-solo-B',texts.length>0&&texts.every(x=>String(x.lot||'').split('|').includes('B')),texts);
 const date=hist.locator('[data-f50-date]').first();const prod=hist.locator('[data-f50-product]').first();
 await expose(pg,date);await expose(pg,prod);await date.fill('2026-12-22');await prod.selectOption('inicio');
 await date.press('Tab');
 const actualDate=await date.evaluate(el=>{const hint=el.closest('.date144-control')?.querySelector('.date144'),range=document.createRange();if(!hint)return {value:el.value,hint:null};range.selectNodeContents(hint);const rects=[...range.getClientRects()].filter(r=>r.width>.5&&r.height>.5),bounds=hint.getBoundingClientRect();return {value:el.value,hint:hint.textContent,lines:new Set(rects.map(r=>Math.round(r.top/2))).size,full:rects.length>0&&rects.every(r=>r.left>=bounds.left-2&&r.right<=bounds.right+2)}});
 check('fecha-real-filtrada-completa',actualDate.value==='2026-12-22'&&actualDate.hint==='22/12/2026'&&actualDate.lines===1&&actualDate.full,actualDate);
 const mov=hist.locator('[data-f50-move="B-2026-12-22"]');check('movimiento-contextual-iniciacion-fisica',await mov.count()>0&&await mov.first().isVisible()&&/producto f[ií]sico[\s\S]*iniciaci[oó]n/i.test(await mov.first().innerText())&&/etapa productiva:\s*engorde/i.test(await mov.first().innerText()));
 await prod.selectOption('engorde');check('no-duplica-engorde-fisico',!await mov.first().isVisible());await prod.selectOption('inicio');
 const edit=mov.first().locator('[data-kind="move"][data-key="B-2026-12-22"]').first();const before=await pg.evaluate(()=>JSON.stringify(db));await clickAction(pg,edit);const editor=pg.locator('.inline-edit').first();
 check('edicion-real-desde-historial',await editor.count()>0);
 if(await editor.count())await clickAction(pg,editor.getByRole('button',{name:/cancelar|cerrar/i}).first());
 check('cancelar-edicion-no-escribe',await pg.evaluate(()=>JSON.stringify(db))===before);
 await visit(pg,'ventas','historial');v=await state(pg);check('contexto-lote-ventas-barra',v.lot==='B',v);
 const scopes=await scopeAudit(pg);check('ventas-alcance-inequivoco',scopes.some(x=>['global','lot'].includes(x.scope)&&/finca|todos los lotes|lote de prueba B|lote seleccionado/i.test(x.label)),scopes);
 await visit(pg,'finanzas','rentabilidad');v=await state(pg);check('contexto-lote-finanzas-menu',v.lot==='B',v);
 const fs=await scopeAudit(pg);check('finanzas-alcance-inequivoco',fs.some(x=>x.scope==='global'&&/finca|todos los lotes|general/i.test(x.label)),fs);
 await visit(pg,'lotes','lotes');v=await state(pg);check('contexto-regresa-lote',v.lot==='B',v);
}
function metrics(name,pg,start,atForm,done){
 const previous=baseTaskClicks(name);
 const record={name,previous,current:done,navigation:atForm-start,relative:previous?Math.round((1-done/previous)*100):null,scope:'clics instrumentados; no incluye digitación ni confirmación del navegador'};
 taskMetrics.push(record);
 check('recorrido-no-aumenta-clics-'+name,Number.isInteger(previous)&&done<=previous,record);
 // 1–2 context-to-form interactions are the target; count nav and expansions, not filling fields.
 check('recorrido-contexto-formulario-'+name,record.navigation<=2,record);
}
async function taskFeed(pg){
 pg.__clicks=0;await visit(pg,'lotes','lotes');await selectLot(pg,'B');
 const start=pg.__clicks;
 const lotSummary=await pg.evaluate(()=>{
 const card=document.querySelector('[data-f50-lot="B"]'),fold=document.querySelector('.mobile-bottom')?.getBoundingClientRect().top||innerHeight;
 const vis=e=>{if(!e?.getClientRects().length)return false;const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=fold+2&&r.height>0&&getComputedStyle(e).visibility!=='hidden'};
 const expected=stageData145(lot('B'),'engorde',supplyForecast());
 const norm=s=>String(s||'').replace(/\s+/g,' ').trim();
 // An individual visible number suffices; optional details of a stage may legitimately extend below the fold.
 const textInFold=(root,value)=>[...root.querySelectorAll('*')].filter(e=>!e.childElementCount&&vis(e)).some(e=>norm(e.innerText).includes(norm(value)));
 const stages=[...card?.querySelectorAll('[data-stage]')||[]].map(e=>({stage:e.dataset.stage,visible:vis(e),logged:textInFold(e,gramText(expected.logged)),future:textInFold(e,gramText(expected.future)),text:e.innerText?.trim().slice(0,240)}));
 const shown=stages.some(x=>x.stage==='engorde'&&x.logged&&x.future);
 const meal=card?.querySelector('[data-f52-ration]');return {stages,shown,meal:vis(meal),expected:gramText(expected.logged)+' / '+gramText(expected.future)};
 });
 check('lote-etapa-activa-cantidades-prioritarias',lotSummary.shown,lotSummary);
 check('lote-racion-accionable-inicial',lotSummary.meal,lotSummary);
 let action=pg.locator('#view [data-f52-task="feed"]:visible,#view [data-f51-cta="feed"][data-f50-route="consumos"][data-f50-tab="registro"]:visible').first();
 if(!await action.count()){await visit(pg,'guia');action=await checkTopAction(pg,'feed','suministrar');}else check('cta-primera-pantalla-suministrar-desde-lote',(await beforeFold(action)).inView,await beforeFold(action));
 const before=await pg.evaluate(()=>{const m=db.moves.find(x=>x.id==='B-2026-12-22'),r=Object.values(m.mealRecords).find(x=>x.hour===6);return {grams:r.grams,item:r.item,moves:db.moves.length,init:stock('inicio'),eng:stock('engorde'),id:m.id}});
 const preOpen=await pg.evaluate(()=>({db:JSON.stringify(db),stored:localStorage.getItem(KEY)}));
 await clickAction(pg,action);
 const f=pg.locator('form[data-action="alimentacion"]').first();await expose(pg,f);const atForm=pg.__clicks;
 check('suministro-abre-contexto-correcto',await f.locator('[name=lot]').inputValue()==='B');
 const postOpen=await pg.evaluate(()=>({db:JSON.stringify(db),stored:localStorage.getItem(KEY)}));
 check('abrir-racion-contextual-no-escribe',JSON.stringify(preOpen)===JSON.stringify(postOpen),{dbSame:preOpen.db===postOpen.db,sameStorage:preOpen.stored===postOpen.stored});
 const pref=await f.evaluate(el=>Object.fromEntries(['lot','day','slotHour','item','foodKg','foodG'].map(n=>[n,el.elements.namedItem(n)?.value])));
 check('racion-contextual-preseleccion-real',pref.lot==='B'&&pref.day==='2026-12-22'&&pref.slotHour==='6'&&pref.item===before.item&&(Number(pref.foodKg||0)*1000+Number(pref.foodG||0))===before.grams,{pref,expected:{day:'2026-12-22',hour:'6',lot:'B',item:before.item,grams:before.grams}});
 await f.locator('[name=day]').fill('2026-12-22');
 await f.locator('[name=slotHour]').selectOption('6');
 await f.locator('[name=item]').selectOption(before.item);
 const g=before.grams+1;
 await f.locator('[name=foodKg]').fill(String(Math.floor(g/1000)));await f.locator('[name=foodG]').fill(String(g%1000));
 pg.__qaAllowConfirm=true;await submit(pg,f);pg.__qaAllowConfirm=false;
 const now=await pg.evaluate(()=>{const m=db.moves.find(x=>x.id==='B-2026-12-22'),r=Object.values(m.mealRecords).find(x=>x.hour===6);return {grams:r.grams,item:r.item,moves:db.moves.length,init:stock('inicio'),eng:stock('engorde'),id:m.id,valid:txValidate136(structuredClone(db),structuredClone(db))}});
 check('suministro-real-una-racion-sin-duplicar',now.valid&&now.grams===g&&now.id===before.id&&now.moves===before.moves&&Math.abs(before.init-now.init-.001)<1e-6&&Math.abs(before.eng-now.eng)<1e-6,{before,now,clicks:pg.__clicks});
 metrics('suministro-real-una-racion-sin-duplicar',pg,start,atForm,pg.__clicks);
 await shot(pg,'trabajador-alimentacion');
}
async function taskPurchase(pg){
 pg.__clicks=0;await visit(pg,'lotes','lotes');await selectLot(pg,'B');const start=pg.__clicks;
 let action=pg.locator('#view [data-f52-task="purchase"]:visible').first();
 if(!await action.count()){await visit(pg,'inicio');action=await checkTopAction(pg,'purchase','compra-desde-inicio');}else check('cta-primera-pantalla-compra-desde-lote',(await beforeFold(action)).inView,await beforeFold(action));
 await clickAction(pg,action);
 let f=pg.locator('form[data-action="compra"]').first();
 // Gate meaningful: if action leads to purchase list, receiving CTA must be present and require at most this one additional interaction.
 if(!await f.count()){const receive=await checkTopAction(pg,'receive','recepcion');await clickAction(pg,receive);f=pg.locator('form[data-action="compra"]').first();}
 await expose(pg,f);const atForm=pg.__clicks;
 const before=await pg.evaluate(()=>({stock:stock('inicio'),avail:stockForAuto('inicio',Date.now()),count:db.moves.length,debt:debt141()}));
 check('compra-contexto-no-asigna-lote',await f.locator('[name=originLot]').inputValue()==='');
 await f.locator('[name=purchaseDate]').fill('2026-12-22');await f.locator('[name=receivedTime]').fill('07:00');
 await f.locator('[name=item]').selectOption('inicio');await f.locator('[name=packState]').selectOption('closed');
 await f.locator('[name=packKg]').fill('40');await f.locator('[name=foodKg]').fill('40');await f.locator('[name=foodG]').fill('0');
 await f.locator('[name=cost]').fill('95123');await f.locator('[name=method]').selectOption('credito');
 pg.__qaAllowConfirm=true;await submit(pg,f);pg.__qaAllowConfirm=false;
 const now=await pg.evaluate(()=>{const p=db.moves.find(x=>x.type==='compra'&&x.cost===95123);return {purchase:p,stock:stock('inicio'),avail:stockForAuto('inicio',Date.now()),count:db.moves.length,debt:debt141(),valid:txValidate136(structuredClone(db),structuredClone(db))}});
 check('compra-real-cerrada-sin-duplicar',now.valid&&now.purchase?.item==='inicio'&&now.purchase?.qty===40&&!now.purchase.originLot&&now.purchase.packageInfo?.count===1&&now.count===before.count+1&&Math.abs(now.stock-before.stock-40)<1e-6&&now.avail===before.avail&&Math.abs(now.debt-before.debt-95123)<1e-6,{before,now,clicks:pg.__clicks});
 metrics('compra-real-cerrada-sin-duplicar',pg,start,atForm,pg.__clicks);
 if(!now.purchase)throw Error('No se guardó la compra sintética');
 await visit(pg,'inventario','existencias');
 const open=pg.locator('#view [data-f51-cta="open-bag"][data-id="'+now.purchase.id+'"],#view [onclick*="openPackage"][data-id="'+now.purchase.id+'"]:visible').first();
 if(!await open.count())throw Error('Apertura contextual no visible');
 const rect=await beforeFold(open);check('abrir-bulto-un-toque-primera-pantalla',rect.inView,rect);
 pg.__qaAllowConfirm=true;await clickAction(pg,open);pg.__qaAllowConfirm=false;
 const after=await pg.evaluate(id=>({opened:db.moves.find(x=>x.id===id)?.packageInfo.opened.length,stock:stock('inicio'),avail:stockForAuto('inicio',Date.now()),count:db.moves.length,valid:txValidate136(structuredClone(db),structuredClone(db))}),now.purchase.id);
 check('apertura-un-toque-sin-nueva-compra',after.valid&&after.opened===1&&after.count===now.count&&after.stock===now.stock&&after.avail-now.avail===40000,{now:{avail:now.avail,stock:now.stock,count:now.count},after});
 await pg.reload();await pg.waitForSelector('#view > *');check('compra-y-apertura-persiste',await pg.evaluate(id=>db.moves.find(x=>x.id===id)?.packageInfo.opened.length===1,now.purchase.id));
 await shot(pg,'trabajador-inventario');
}
async function taskSale(pg){
 pg.__clicks=0;await visit(pg,'lotes','lotes');await selectLot(pg,'A');const start=pg.__clicks;
 let action=pg.locator('#view [data-f52-task="sale"]:visible').first();
 if(!await action.count()){await visit(pg,'inicio');action=await checkTopAction(pg,'sale','venta-desde-inicio');}else check('cta-primera-pantalla-venta-desde-lote',(await beforeFold(action)).inView,await beforeFold(action));
 await clickAction(pg,action);
 const f=pg.locator('form[data-action="venta"]').first();await expose(pg,f);const atForm=pg.__clicks;
 const bird=f.locator('input[name=birds]:not(:disabled)').first();
 await expose(pg,bird);const birdId=await bird.getAttribute('value');
 const before=await pg.evaluate(id=>({sales:db.sales.length,expected:billAmount(grams(db.birds.find(b=>b.id===id)),9000,'lb','credito').total,lot:db.birds.find(b=>b.id===id).lot}),birdId);
 check('venta-contextual-solo-lote-A',before.lot==='A');
 await bird.check();await f.locator('[name=client]').selectOption('C-DEMO');await f.locator('[name=price]').fill('9000');await f.locator('[name=method]').selectOption('credito');
 const preview=await f.locator('output').innerText();const rectPreview=await beforeFold(f.locator('output'));check('venta-preview-visible-durante-registro',rectPreview.inView,rectPreview);
 const overlap=await f.evaluate(el=>{const out=el.querySelector('output').getBoundingClientRect(),m=el.elements.method.getBoundingClientRect();return {area:Math.max(0,Math.min(out.right,m.right)-Math.max(out.left,m.left))*Math.max(0,Math.min(out.bottom,m.bottom)-Math.max(out.top,m.top)),preview:[out.top,out.bottom],field:[m.top,m.bottom]}});
 check('venta-preview-no-tapa-forma-de-pago',overlap.area<=2,overlap);check('venta-preview-calculo-y-precio',preview.includes(before.expected.toLocaleString('es-CO'))&&/por cobrar/i.test(preview),{preview,before});
 const content=await f.innerText();check('venta-costo-precio-separados',/costo/i.test(content)&&/precio/i.test(content)&&!/\d{2}\/\d{2}\/\d{4}Costo/i.test(content));
 pg.__qaAllowConfirm=true;await submit(pg,f);pg.__qaAllowConfirm=false;
 const actual=await pg.evaluate(id=>({sales:db.sales.length,sold:!!db.birds.find(x=>x.id===id)?.sold,sale:db.sales.find(s=>s.birds?.includes(id)),valid:txValidate136(structuredClone(db),structuredClone(db))}),birdId);
 check('venta-real-un-registro-calculado',actual.valid&&actual.sales===before.sales+1&&actual.sold&&actual.sale?.total===before.expected&&actual.sale?.client==='C-DEMO',{actual,before,clicks:pg.__clicks});
 metrics('venta-real-un-registro-calculado',pg,start,atForm,pg.__clicks);
 await pg.reload();await pg.waitForSelector('#view > *');check('venta-persiste-recarga',await pg.evaluate(id=>db.sales.filter(s=>s.birds?.includes(id)).length===1,birdId));
 await shot(pg,'trabajador-venta');
}
async function taskPayment(pg){
 pg.__clicks=0;await visit(pg,'lotes','lotes');await selectLot(pg,'A');const start=pg.__clicks;
 let action=pg.locator('#view [data-f52-task="collection"]:visible').first();
 if(!await action.count()){await visit(pg,'ventas','cartera');action=await cta(pg,'collection',{optional:true})||await cta(pg,'payment');}
 const rect=await beforeFold(action);check('cta-abono-primera-pantalla',rect.inView,rect);await clickAction(pg,action);
 const f=pg.locator('form[data-action="abono"]').first();await expose(pg,f);const atForm=pg.__clicks;
 const before=await pg.evaluate(()=>({cash:nequi(),due:receivable(),pays:db.payments.length,sale:db.sales.find(x=>x.id==='QA-V-0')?.total-spent(db.sales.find(x=>x.id==='QA-V-0'))}));
 await f.locator('[name=sale]').selectOption('QA-V-0');await f.locator('[name=amount]').fill('1000');await f.locator('[name=method]').selectOption('nequi');
 pg.__qaAllowConfirm=true;await submit(pg,f);pg.__qaAllowConfirm=false;
 const actual=await pg.evaluate(()=>({cash:nequi(),due:receivable(),pays:db.payments.length,sale:db.sales.find(x=>x.id==='QA-V-0')?.total-spent(db.sales.find(x=>x.id==='QA-V-0')),match:db.payments.filter(p=>p.sale==='QA-V-0'&&p.amount===1000).length,valid:txValidate136(structuredClone(db),structuredClone(db))}));
 check('abono-real-caja-cartera-sin-duplicar',actual.valid&&actual.match===1&&actual.pays===before.pays+1&&actual.sale===before.sale-1000&&actual.due===before.due-1000&&actual.cash===before.cash+1000,{before,actual,clicks:pg.__clicks});
 metrics('abono-real-caja-cartera-sin-duplicar',pg,start,atForm,pg.__clicks);
 await shot(pg,'trabajador-abono');
}
async function salesClass(pg){
 await visit(pg,'ventas','historial');
 const data=await pg.evaluate(()=>['QA-V-0','QA-V-1','QA-V-DISPATCH'].map(id=>({id,ordinary:document.querySelectorAll('[data-f50-sale="'+id+'"]').length,dispatch:document.querySelectorAll('[data-f50-dispatch="'+id+'"]').length})));
 check('venta-directa-y-despacho-separados',data[0].ordinary===1&&data[0].dispatch===0&&data[1].ordinary===1&&data[1].dispatch===0&&data[2].ordinary===0&&data[2].dispatch===1,data);
}
async function runTask(browser,origin,mode,fn){
 const {ctx,pg}=await context(browser,origin,'candidate',360,mode);pg.__clicks=0;
 try{await fn(pg);}finally{await ctx.close();}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port+'/';
 let browser;
 try{
  browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
  // Two exact engine comparisons only. Existing installation proof and historic browser baseline not regenerated.
  await guarded('modelo-operativo',()=>compareModel(browser,origin,'normal'));
  await guarded('modelo-canje-y-despacho',()=>compareModel(browser,origin,'cross'));
  const {ctx,pg}=await context(browser,origin,'candidate');pg.__clicks=0;
  try{
   const beforeNavigation=await pg.evaluate(()=>({db:JSON.stringify(db),stored:localStorage.getItem(KEY)}));
   for(const [r,t] of allViews){await guarded('destino-'+r+'-'+t,async()=>{
    const cur=await visit(pg,r,t);check('ruta-ui-'+r+'-'+t,cur.page===r&&(!t||cur.tab===t),cur);
    await collect(pg,360,r,t,'normal',true);
    await expandInspection(pg);await collect(pg,360,r,t,'open',false);
   });}
   compareCoverage();
   const afterNavigation=await pg.evaluate(()=>({db:JSON.stringify(db),stored:localStorage.getItem(KEY)}));
   check('navegacion-38-vistas-no-modifica-registros',JSON.stringify(beforeNavigation)===JSON.stringify(afterNavigation),{databaseSame:beforeNavigation.db===afterNavigation.db,storageSame:beforeNavigation.stored===afterNavigation.stored});
  }finally{await ctx.close();}
  compareProduct();
  for(const [name,mode,fn] of [['contexto-y-edicion','cross',lotFlow],['suministrar','normal',taskFeed],['comprar-recibir-abrir','normal',taskPurchase],['vender','normal',taskSale],['registrar-abono','normal',taskPayment],['clasificar-venta-despacho','cross',salesClass]]){
   await guarded('recorrido-'+name,()=>runTask(browser,origin,mode,fn));
  }
  const prevClicks=taskMetrics.reduce((n,x)=>n+(x.previous||0),0),currentClicks=taskMetrics.reduce((n,x)=>n+x.current,0);
  const reduction=prevClicks?Math.round((1-currentClicks/prevClicks)*100):null;
  check('producto-reduccion-clics-medidos',taskMetrics.length===4&&Number.isFinite(reduction)&&reduction>=20,{previous:prevClicks,current:currentClicks,reduction,taskMetrics,scope:'clics instrumentados; no digitación'});
  for(const width of [320,412]){
   const {ctx,pg}=await context(browser,origin,'candidate',width);pg.__clicks=0;
   try{for(const [r,t] of priority)await guarded('ancho-'+width+'-'+r+'-'+t,async()=>{await visit(pg,r,t);await collect(pg,width,r,t,'normal',true);});}finally{await ctx.close();}
  }
  const z=await context(browser,origin,'candidate',412);z.pg.__clicks=0;
  try{for(const zoom of [1.3,2])for(const [r,t] of [['lotes','lotes'],['guia',''],['inventario','existencias'],['consumos','registro'],['ventas','nueva'],['finanzas','obligaciones']]){
   await guarded('zoom-'+zoom+'-'+r+'-'+t,async()=>{
    await z.pg.evaluate(()=>document.documentElement.style.zoom='1');
    await visit(z.pg,r,t);await z.pg.evaluate(v=>document.documentElement.style.zoom=v,zoom);
    const d=await auditScreen(z.pg),ux=await uxMetrics(z.pg);
    check('zoom-layout-'+zoom+'-'+r+'-'+t,!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped'))&&!d.navIssues.length&&!ux.broken.length&&!ux.glue.length&&!ux.dateIssues.length,{issues:d.issues.slice(0,10),nav:d.navIssues,word:ux.broken,glue:ux.glue,date:ux.dateIssues});
    await shot(z.pg,'zoom-'+zoom+'-'+r+'-'+(t||'main'));
   });
  }}finally{await z.ctx.close();}
  for(const mode of ['empty','gap']){
   const {ctx,pg}=await context(browser,origin,'candidate',360,mode);pg.__clicks=0;
   try{
    if(mode==='empty')for(const [r,t] of [['inicio',''],['lotes','lotes'],['guia',''],['inventario','existencias'],['ventas','nueva'],['finanzas','obligaciones']])await guarded('vacio-'+r+'-'+t,async()=>{await visit(pg,r,t);const d=await auditScreen(pg);check('vacio-layout-'+r+'-'+t,!d.rootOverflow&&!d.issues.length&&!d.navIssues.length,{issues:d.issues,nav:d.navIssues});await shot(pg,'vacio-'+r+'-'+(t||'main'));});
    else await guarded('alerta-racion-pendiente',async()=>{
     await visit(pg,'inicio');const gap=await pg.evaluate(()=>({past:feedGaps().filter(x=>x[0]<date()).length,shortage:detailedFeedGaps().filter(x=>x.available<x.g&&x.day<date()).map(x=>({grams:x.g,available:x.available}))}));
     check('alerta-no-retroactiva',gap.past>0&&gap.shortage.some(x=>x.grams===1070&&x.available===500),gap);
     const b=pg.locator('.f49-critical-rail button[onclick*="openFeedGaps"]').first();
     await clickAction(pg,b);const cur=await state(pg);check('alerta-abre-revision',cur.page==='consumos'&&cur.tab==='registro'&&await pg.locator('#feed-gap-section').count()>0,cur);
     await shot(pg,'alerta-registro');
    });
   }finally{await ctx.close();}
  }
 }catch(e){check('ejecucion-e2e',false,String(e?.stack||e));}
 finally{
  check('sin-errores-javascript',errors.length===0,errors);
  const routeCount=new Set(results.filter(x=>x.width===360&&x.state==='normal').map(x=>x.route+'|'+x.tab)).size;
  check('38-vistas-observadas-y-38-expandidas',routeCount===38&&results.filter(x=>x.width===360&&x.state==='open').length===38,{normal:routeCount,expanded:results.filter(x=>x.width===360&&x.state==='open').length});
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,loadErrors:errors,diagnostics,taskMetrics},null,2));
  const failed=checks.filter(x=>!x.passed);
  fs.writeFileSync(path.join(out,'verdict.txt'),['Vistas 360: '+routeCount,'Mediciones visuales: '+results.length,'Aprobadas: '+(checks.length-failed.length)+' / '+checks.length,'Errores JS: '+errors.length,...failed.map(x=>x.name+' : '+JSON.stringify(x.detail).slice(0,1800))].join('\n'));
  console.log('QA',checks.length-failed.length,'/',checks.length,'vistas',routeCount,'JS',errors.length,'fallos',failed.map(x=>x.name));
  if(failed.length)process.exitCode=1;
  if(browser)await browser.close();server.close();
 }
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
