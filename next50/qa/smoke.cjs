/* QA focal de la actualización 1.50.0. Solo fixtures sintéticos, sin acceso externo.
 * node next50/qa/smoke.cjs BASE_ASSETS CAND_ASSETS EVIDENCE [BASE_RESULTS_JSON]
 */
const {chromium}=require('playwright');
const fs=require('fs'),path=require('path'),http=require('http'),assert=require('node:assert/strict');
const fixture=require('../../next49/qa/fixture.cjs');
const auditScreen=require('./geometry.cjs');
const [baseDir,candDir,out,baselineResults]=process.argv.slice(2);
if(!baseDir||!candDir||!out)throw Error('BASE_ASSETS CAND_ASSETS EVIDENCE [BASE_RESULTS_JSON]');
const roots={base:path.resolve(baseDir),candidate:path.resolve(candDir)};
const routes={inicio:[''],lotes:['lotes','corrales','programacion','registro','mortalidad','traslados'],guia:[''],ambiente:[''],consumos:['resumen','registro'],inventario:['existencias','plan','compras','entradas','costos'],beneficio:[''],ventas:['historial','nueva','clientes','cartera','canjes'],clientes:[''],finanzas:['gastos','caja','nequi','efectivo','obligaciones','rentabilidad','compensaciones','saldos','historial'],tratamientos:[''],respaldo:['respaldo','referencia','uso','ubicacion','perfil']};
const allViews=Object.entries(routes).flatMap(([r,ts])=>ts.map(t=>[r,t]));
assert.equal(allViews.length,38);
const priority=[['inicio',''],['lotes','lotes'],['guia',''],['ambiente',''],['consumos','resumen'],['consumos','registro'],['inventario','existencias'],['inventario','plan'],['inventario','entradas'],['inventario','compras'],['beneficio',''],['ventas','historial'],['ventas','nueva'],['ventas','cartera'],['clientes',''],['finanzas','obligaciones'],['finanzas','compensaciones']];
const checks=[],results=[],errors=[],diagnostics=[];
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
  if(localStorage.getItem('qa50-init')!=='1'){localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));localStorage.setItem('qa50-init','1');}
  const D=Date;class Fixed extends D{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}};window.Date=Fixed;
  const si=window.setInterval.bind(window);window.__qaIntervals=[];window.setInterval=(f,t,...args)=>{if(typeof f==='function')window.__qaIntervals.push({f,t,args});return si(f,t,...args)};
 },synthetic(mode));
 await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort());
 const pg=await ctx.newPage();pg.on('pageerror',e=>errors.push({role,width,mode,message:String(e.message)}));pg.on('dialog',d=>{diagnostics.push({dialog:d.type(),text:d.message()});return d.type()==='alert'?d.accept():d.dismiss()});
 await pg.goto(origin+role+'/index.html',{waitUntil:'domcontentloaded'});await pg.waitForSelector('#view > *',{timeout:15000});
 return {pg,ctx};
}
async function render(pg,r,t){await pg.evaluate(([r,t])=>{page=r;activeTab=t;render();scrollTo(0,0)},[r,t]);await pg.waitForTimeout(30);}
async function openDetails(pg){for(let i=0;i<7;i++){await pg.evaluate(()=>{for(const d of document.querySelectorAll('#view details:not([open])'))d.open=true});await pg.waitForTimeout(35);if(!(await pg.locator('#view details:not([open])').count()))break;}await pg.evaluate(()=>scrollTo(0,0));}
async function shot(pg,name,full=false){await pg.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:74,fullPage:full,animations:'disabled'});}
const normalize=s=>String(s||'').trim().replace(/\s+/g,' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const visibleRowSelector=':visible';
const actionSignatures=d=>d.formActions.map(f=>JSON.stringify([f.action,f.fields.map(x=>x.startsWith('#')?'#'+x.slice(x.indexOf('|')):x).sort()])).sort();
async function collect(pg,width,r,t,state,shotAll){
 const a=await auditScreen(pg),key=width+'-'+r+'-'+(t||'main')+'-'+state;
 results.push({width,route:r,tab:t,state,...a});
 check('layout-'+key,!a.rootOverflow&&!a.issueCount&&!a.navIssues.length&&!a.wordIssues.length&&!a.separationIssues.length,{root:a.rootOverflow,issues:a.issues.slice(0,8),nav:a.navIssues,words:a.wordIssues,gap:a.separationIssues});
 check('touch-'+key,a.targetCount===0,a.targets.slice(0,8));
 check('labels-'+key,a.missingLabels.length===0,a.missingLabels);
 if(a.contrastCount)diagnostics.push({name:'contraste estimado '+key,count:a.contrastCount,examples:a.contrast.slice(0,4)});
 if(state==='open')check('detalle-'+key,a.detailsOpen===a.details,{open:a.detailsOpen,all:a.details});
 if(shotAll||width===360&&state==='normal')await shot(pg,key,a.height<=11000&&width===360);
 if(width===360&&state==='normal'&&a.height>11000){const max=a.height-a.viewport;for(const [i,y] of [max/2,max].entries()){await pg.evaluate(y=>scrollTo(0,y),Math.round(y));await shot(pg,key+'-scroll'+i)}await pg.evaluate(()=>scrollTo(0,0));}
}
function compareCoverage(baseRows){
 const ix=new Map(baseRows.map(x=>[[x.width,x.route,x.tab,x.state].join('|'),x]));
 for(const a of results){
  if(a.width!==360)continue;
  const b=ix.get([a.width,a.route,a.tab,a.state].join('|'));
  if(!b){check('baseline-presente-'+a.route+'-'+a.tab+'-'+a.state,false);continue;}
  const old=actionSignatures(b),cur=actionSignatures(a);
  // Nueva interfaz puede añadir formularios operativos; cada anterior debe conservar campos y acción.
  const remaining=[...cur];const missing=[];
  for(const sig of old){const i=remaining.indexOf(sig);if(i<0)missing.push(sig);else remaining.splice(i,1);}
  check('formularios-preservados-'+a.route+'-'+a.tab+'-'+a.state,missing.length===0,{missing,added:remaining});
 }
 for(const route of Object.keys(routes)){
  const old=[...new Set(baseRows.filter(x=>x.route===route&&x.width===360).flatMap(x=>x.actions||[]))];
  const cur=new Set(results.filter(x=>x.route===route&&x.width===360).flatMap(x=>x.actions||[]));
  const missing=old.filter(a=>!cur.has(a)&&!/^go(?:Tab|Form)?\(/.test(a));
  check('acciones-preservadas-'+route,missing.length===0,missing);
 }
}
async function snapshot(pg){return pg.evaluate(()=>{
 const f=supplyForecast(),ledger=feedCostLedger();
 return {valid:txValidate136(structuredClone(db),structuredClone(db)),stock:['inicio','engorde','bolsa_grande','bolsa_visceras'].map(i=>[i,stock(i),['inicio','engorde'].includes(i)?stockForAuto(i,Date.now()):null]),cash:cash(),nequi:nequi(),receivable:receivable(),debt:debt141(),sales:db.sales.map(s=>({id:s.id,total:s.total,method:s.method,spent:spent(s)})),lots:db.lots.map(l=>({id:l.id,alive:alive(l),production:lotProduction(l.id),stages:['inicio','engorde'].map(i=>stageData145(l,i,f))})),cross:crossLotBalances(),crossLedger:ledger.filter(x=>x.sourceLot&&x.sourceLot!==x.lot).map(x=>({source:x.sourceLot,dest:x.lot,item:x.item,grams:x.grams,cents:x.cents})),birds:db.birds.map(b=>({id:b.id,weight:grams(b),cost:birdProduction(b)})),forecast:f,db:JSON.stringify(db)};
})}
async function realTab(pg,r,t){
 if(!t){await render(pg,r,t);return;}
 await render(pg,r,'');
 const b=pg.locator('.module-tabs button[onclick*="\''+t+'\'"]').first();
 if(await b.count()&&!await b.isVisible()){await b.evaluate(e=>{const d=e.closest('details');if(d)d.open=true;});}
 if(await b.count()&&await b.isVisible()){await b.click({timeout:2500});check('tab-real-'+r+'-'+t,await pg.evaluate(([r,t])=>page===r&&activeTab===t,[r,t]));}
 else check('tab-real-'+r+'-'+t,false,'control de pestaña no localizado');
 // La excepción no elimina evidencia de la ruta.
 await render(pg,r,t);
}
async function navReal(pg){
 await render(pg,'inicio','');
 await pg.locator('.mobile-bottom [data-nav="menu"]').click();
 check('menu-real-abierto',await pg.evaluate(()=>document.body.classList.contains('menu-open')));
 const f=pg.locator('aside [onclick*="go(\'finanzas\')"]').first();await f.click({timeout:3000});
 check('menu-finanzas-real',await pg.evaluate(()=>page==='finanzas'&&!document.body.classList.contains('menu-open')));
 for(const r of ['lotes','guia','ventas','inicio']){await pg.locator('.mobile-bottom [data-nav="'+r+'"]').click();check('barra-'+r,await pg.evaluate(r=>page===r,r))}
}
async function testStocks(pg){
 await render(pg,'inventario','existencias');
 const a=await pg.evaluate(()=>{
  const nav=document.querySelector('.mobile-bottom')?.getBoundingClientRect().top||innerHeight;
  return ['inicio','engorde'].map(i=>{const e=document.querySelector('[data-f50-stock="'+i+'"]');return {item:i,text:e?.innerText||'',visible:!!e?.getClientRects().length,top:e?.getBoundingClientRect().top,bottom:e?.getBoundingClientRect().bottom,nav,expected:feedWeight(stock(i)),controls:document.querySelector('#view [onclick*="f46TogglePackage"]')?.getBoundingClientRect().top??null}})
 });
 check('existencias-simultaneas-primera-pantalla',a.every(x=>x.visible&&x.top>=0&&x.bottom<=x.nav&&normalize(x.text).includes(normalize(x.expected))),a);
 check('existencias-antes-de-manejo-bultos',a.every(x=>x.controls===null||x.bottom<=x.controls),a);
 await shot(pg,'stock-simultaneo');
}
async function testMoves(pg,r,t,kind){
 await render(pg,r,t);
 const h=pg.locator('[data-f50-history="'+kind+'"]').first();
 if(!await h.count()){check('historial-filtros-'+kind,false,'contenedor no presente');return;}
 if(!await h.isVisible()){const p=await h.evaluate(e=>{for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;return true});}
 const rows=h.locator('[data-f50-move]');
 const count=await rows.count(),shown=await rows.filter({visible:true}).count();
 check('historial-compacto-'+kind,count>12&&shown>0&&shown<=12,{count,shown});
 const next=h.locator('[data-f50-next]').first(),prev=h.locator('[data-f50-prev]').first();
 if(await next.count()&&await next.isEnabled()){
  const first=await rows.filter({visible:true}).first().getAttribute('data-f50-move');
  await next.click();const second=await rows.filter({visible:true}).first().getAttribute('data-f50-move');
  await prev.click();const back=await rows.filter({visible:true}).first().getAttribute('data-f50-move');
  check('historial-paginacion-'+kind,first!==second&&back===first,{first,second,back});
 }else check('historial-paginacion-'+kind,false,'no permite avanzar');
 const filter=h.locator('[data-f50-lot-filter]').first();
 if(await filter.count()){await filter.selectOption('B');}
 else check('historial-filtro-lote-'+kind,false,'filtro no presente');
 const product=h.locator('[data-f50-product]').first();if(await product.count())await product.selectOption('inicio');
 const day=h.locator('[data-f50-date]').first();
 if(await day.count()){
  const type=await day.getAttribute('type');
  if(type==='date')await day.fill('2026-12-22');
  else if(await day.locator('option').count())await day.selectOption('2026-12-22');
  else await day.fill('2026-12-22');
 }else{
  const q=h.locator('[data-f50-query]').first();if(await q.count())await q.fill('22/12/2026');
 }
 const row=h.locator('[data-f50-move="B-2026-12-22"]').first();
 const present=await row.count()&&await row.isVisible();
 const txt=present?await row.innerText():'';
 const exp=await pg.evaluate(()=>{const m=db.moves.find(m=>m.id==='B-2026-12-22');return {physical:gramText(Math.round(physicalQty(m,'inicio')*1000)),engorde:physicalQty(m,'engorde'),stage:stageOf(m)}});
 check('sustitucion-producto-fisico-etapa-'+kind,present&&exp.stage==='engorde'&&exp.engorde===0&&/producto f[ií]sico[^\n]*iniciaci[oó]n/i.test(txt)&&/etapa productiva:\s*engorde/i.test(txt)&&normalize(txt).includes(normalize(exp.physical)),{txt,exp,present});
 const visibleIds=await rows.filter({visible:true}).evaluateAll(els=>els.map(e=>e.dataset.f50Move));
 const lots=await pg.evaluate(ids=>ids.map(id=>db.moves.find(x=>x.id===id)?.lot??null),visibleIds);
 check('historial-filtro-efectivo-'+kind,visibleIds.length>0&&lots.every(x=>x==='B'),{visibleIds,lots});
 if(await product.count()){await product.selectOption('engorde');check('historial-filtro-producto-fisico-'+kind,!await row.isVisible(),'sustitución de inicio no debe aparecer como engorde físico');await product.selectOption('inicio');}
 await shot(pg,'historial-'+kind+'-filtrado');
}
async function testSales(pg){
 await render(pg,'ventas','historial');
 const direct=['QA-V-0','QA-V-1'],settled='QA-V-DISPATCH';
 const probe=await pg.evaluate(({direct,settled})=>{
  const h=document.querySelector('[data-f50-history="ventas"]');
  const find=(id,attr)=>[...document.querySelectorAll('['+attr+']')].filter(e=>e.getAttribute(attr)===id).map(e=>({text:e.innerText||e.textContent,visible:!!e.getClientRects().length}));
  return {direct:direct.map(id=>({id,sales:find(id,'data-f50-sale'),dispatch:find(id,'data-f50-dispatch')})),settled:{sales:find(settled,'data-f50-sale'),dispatch:find(settled,'data-f50-dispatch'),ordinary:h?.querySelectorAll('[data-f50-sale="'+settled+'"]').length||0,unique:document.querySelectorAll('[data-f50-sale="'+settled+'"],[data-f50-dispatch="'+settled+'"]').length},body:document.querySelector('#view').innerText,expected:db.sales.map(s=>({id:s.id,p:money(s.price),total:money(s.total)}))};
 },{direct,settled});
 check('ventas-directas-no-despacho',probe.direct.every(v=>v.sales.length===1&&v.dispatch.length===0),probe.direct);
 check('despacho-real-clasificado-una-vez',probe.settled.dispatch.length===1&&probe.settled.ordinary===0&&probe.settled.unique===1,probe.settled);
 check('ventas-sin-peso-no-disponible-espurio',!/No disponible\s*kg/i.test(probe.body),probe.body.slice(0,1200));
 check('venta-identifica-precio-y-total',probe.direct.every(v=>{const s=probe.expected.find(x=>x.id===v.id),t=normalize(v.sales[0]?.text);return t.includes(normalize(s.p))&&t.includes(normalize(s.total))&&/precio|tarifa/.test(t)&&/total/.test(t)}),probe.direct);
 await shot(pg,'ventas-separadas');
 await render(pg,'ventas','nueva');
 const info=await pg.locator('#view').innerText();
 check('nueva-venta-costo-vs-precio',/costo/i.test(info)&&/precio/i.test(info)&&/libra|lb/i.test(info),info.slice(0,1600));
 await shot(pg,'nueva-venta-costos');
}
async function testContext(pg){
 await render(pg,'lotes','lotes');
 const card=pg.locator('.f50-lot-card[data-f50-lot="B"]').first();
 if(!await card.count()){check('ficha-lote-B-existe',false);return}
 const stages=await card.locator('.f50-stage[data-stage]').evaluateAll(els=>els.map(e=>({stage:e.dataset.stage,text:e.textContent})));
 const expected=await pg.evaluate(()=>['inicio','engorde'].map(i=>{const d=stageData145(lot('B'),i,supplyForecast());return {i,logged:gramText(d.logged),future:gramText(d.future)}}));
 check('ficha-lote-etapas-cantidades',expected.every(x=>stages.some(y=>y.stage===x.i&&normalize(y.text).includes(normalize(x.logged))&&normalize(y.text).includes(normalize(x.future)))),{stages,expected});
 await shot(pg,'ficha-lote');
 const shared=card.locator('[data-f50-shared-lot="B"]');if(await shared.count()){await shared.evaluate(e=>{for(let d=e.parentElement;d;d=d.parentElement)if(d.tagName==='DETAILS')d.open=true});const q=await shared.innerText();const expected=await pg.evaluate(()=>{const ledger=feedCostLedger().filter(x=>x.lot==='B'&&x.sourceLot==='A'&&x.item==='inicio'),future=supplyForecast().allocations.filter(x=>x.lot==='B'&&x.sourceLot==='A'&&x.item==='inicio');return {real:gramText(ledger.reduce((s,x)=>s+x.grams,0)),future:gramText(future.reduce((s,x)=>s+x.grams,0))}});check('lote-compensacion-real-vs-prevista',/consumos f[ií]sicos registrados/i.test(q)&&/cobertura prevista/i.test(q)&&normalize(q).includes(normalize(expected.real))&&normalize(q).includes(normalize(expected.future)),{q,expected});}else check('lote-compensacion-real-vs-prevista',false);
 const targets=['consumos','inventario','ambiente','beneficio'];
 for(const target of targets){
  await render(pg,'lotes','lotes');
  let b=card.locator('button[data-f50-lot="B"][data-f50-route="'+target+'"]').first();
  if(!await b.count())b=pg.locator('button[data-f50-lot="B"][data-f50-route="'+target+'"]').first();
  if(await b.count()&&!await b.isVisible())await b.evaluate(e=>{for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true});
  if(await b.count()&&await b.isVisible()){
   await b.click();
   const x=await pg.evaluate(()=>({page,tab:activeTab,lot:document.querySelector('[data-f50-context]')?.value,body:document.querySelector('#view').innerText.slice(0,650)}));
   check('lote-contexto-'+target,x.page===target&&x.lot==='B',x);
   if(target==='consumos'){const chosen=await pg.locator('form[data-action="alimentacion"] [name=lot]').first().inputValue();check('lote-contexto-formulario-preseleccionado',chosen==='B',chosen);}
   await shot(pg,'contexto-'+target);
   const backBtn=pg.locator('.f50-context button[data-f50-route="lotes"]').first();await backBtn.click();
   const back=await pg.evaluate(()=>({page,lot:document.querySelector('[data-f50-context]')?.value}));
   check('lote-contexto-vuelta-'+target,back.page==='lotes'&&back.lot==='B',back);
  }else check('lote-acceso-contextual-'+target,false,'no hay acción directa desde ficha');
 }
}
async function testCross(pg){
 await render(pg,'finanzas','compensaciones');
 const model=await pg.evaluate(()=>({balance:crossLotBalances(),ledger:feedCostLedger().filter(x=>x.lot==='B'&&x.sourceLot==='A'&&x.item==='inicio').reduce((a,x)=>a+x.grams,0),projected:supplyForecast().allocations.filter(x=>x.lot==='B'&&x.sourceLot==='A'&&x.item==='inicio').reduce((n,x)=>n+x.grams,0)}));
 const t=await pg.locator('#view').innerText();
 check('compensacion-origen-destino-real',model.ledger>0&&model.balance.some(x=>x.creditor==='A'&&x.debtor==='B'&&x.cents>0)&&/Lote de prueba A/.test(t)&&/Lote de prueba B/.test(t),{model,t:t.slice(0,1000)});
 const reg=pg.locator('form[data-action="internal-settlement"]').first();check('compensacion-registro-preservado',await reg.count()>0);
 await shot(pg,'compensacion-lotes');
 await render(pg,'inventario','plan');
 const plan=await pg.locator('#view').innerText();
 check('cobertura-proyectada-no-reserva-fisica',model.projected>0&&/previst|proyect/i.test(plan)&&/Lote de prueba A/.test(plan)&&/Lote de prueba B/.test(plan),{model,plan:plan.slice(0,1600)});
 await shot(pg,'cobertura-lotes');
}
async function testTemperature(pg){
 await render(pg,'ambiente','');
 const s=await pg.evaluate(()=>({weather:sectorWeather(),wanted:tempRange(days(lot('B').birth)),text:document.querySelector('#view').innerText}));
 check('temperatura-exterior-referencia-sin-sensor',/exterior/i.test(s.text)&&/objetivo|referencia/i.test(s.text)&&normalize(s.text).includes(normalize(s.wanted))&&/sin dato|sin medici[oó]n|no medid|sin sensor|term[oó]metro/i.test(s.text)&&/cortina|ventilaci[oó]n/i.test(s.text),s);
 await shot(pg,'ambiente-sin-sensor');
}
async function testSeparated(pg){
 await render(pg,'consumos','resumen');await openDetails(pg);
 const a=await pg.evaluate(()=>{
  const els=[...document.querySelectorAll('.stage143-purchase')].filter(e=>e.getClientRects().length);
  return els.map(e=>{const a=e.querySelector('span,small'),b=e.querySelector('strong,b');if(!a||!b)return {text:e.innerText,ok:false};const r=a.getBoundingClientRect(),s=b.getBoundingClientRect();const gx=Math.max(s.left-r.right,r.left-s.right),gy=Math.max(s.top-r.bottom,r.top-s.bottom);return {text:e.innerText,ok:Math.max(gx,gy)>=2,gx,gy}})
 });
 check('separacion-etiqueta-importe-consumos',a.length>0&&a.every(x=>x.ok),a);
}

// Pruebas funcionales de 1.49 aún pertinentes (venta, cliente, control de ración, cancelación).
async function testBusiness(pg){
 await render(pg,'clientes','');await openDetails(pg);
 const search=pg.locator('#view input[type=search]').first();
 if(await search.count()&&await search.isVisible()){
  await search.fill('sin operaciones');await pg.waitForTimeout(30);
  const f=await pg.evaluate(()=>[...document.querySelectorAll('#view [data-kind="client"]')].filter(e=>e.getClientRects().length&&e.getBoundingClientRect().height>0).map(e=>e.dataset.key));
  check('clientes-busqueda-real',f.length===1&&f[0]==='C-TER',f);
  await search.fill('');
 } else check('clientes-busqueda-real',false);
 const edit=pg.locator('#view [data-kind="client"][data-key="C-DEMO"]').first();
 const before=await pg.evaluate(()=>JSON.stringify(db));
 if(await edit.count()&&await edit.isVisible()){
  const size=await edit.boundingBox();check('editar-objetivo-48',Math.min(size.width,size.height)>=47.5,size);
  await edit.click();const editor=pg.locator('.inline-edit').first();
  if(await editor.count()){
   check('editor-cliente-abre',true);await shot(pg,'editor-cliente.png');
   const cancel=editor.locator('button').filter({hasText:/Cancelar|Cerrar/i}).first();
   if(await cancel.count())await cancel.click();else await pg.evaluate(()=>closeEdit());
   check('editar-cancelar-sin-escritura',await pg.evaluate(()=>!document.querySelector('.inline-edit')&&JSON.stringify(db))===before);
  }else check('editor-cliente-abre',false);
 }else check('editar-boton-cliente-visible',false);
 // Real commercial case; synthetic sale, test price and native selection, then save.
 await render(pg,'ventas','nueva');await openDetails(pg);
 const f=pg.locator('form[data-action="venta"]').first(),bird=f.locator('input[name="birds"]:not(:disabled)').first();
 if(await f.count()&&await bird.count()){
  const birdId=await bird.getAttribute('value');
  const expected=await pg.evaluate(id=>billAmount(grams(db.birds.find(b=>b.id===id)),9000,'lb','credito').total,birdId);
  await bird.check();await f.locator('[name="client"]').selectOption('C-DEMO');await f.locator('[name="price"]').fill('9000');await f.locator('[name="method"]').selectOption('credito');
  const preview=(await f.locator('output').textContent()||'').replace(/\s+/g,' ');
  check('venta-preview-calculada',preview.includes('Por cobrar')&&preview.includes(expected.toLocaleString('es-CO')),{preview,expected});
  await shot(pg,'venta-previsualizada.png');
  await f.locator('button[type="submit"],button:not([type])').first().click();await pg.waitForTimeout(120);
  const actual=await pg.evaluate(id=>({sales:db.sales.length,sold:!!db.birds.find(x=>x.id===id)?.sold,sale:db.sales.find(s=>s.birds?.includes(id)),validated:txValidate136(structuredClone(db),structuredClone(db))}),birdId);
  check('venta-sintetica-registro-calculo',actual.sales===3&&actual.sold&&actual.sale?.total===expected&&actual.sale?.client==='C-DEMO'&&actual.validated,actual);
  if(actual.sales===3){await pg.reload();await pg.waitForSelector('#view > *');check('venta-sintetica-persiste-recarga',await pg.evaluate(id=>db.sales.some(s=>s.birds?.includes(id)),birdId));}
 }else check('venta-sintetica-registro-calculo',false);
}
async function testSpecific(pg){
 await render(pg,'inicio','');
 await pg.waitForTimeout(60);
 let o=await pg.evaluate(()=>{
  const norm=t=>String(t||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const matches=[...document.querySelectorAll('.dash-kpi,.dash-alert')].filter(el=>[...el.querySelectorAll('small,b,strong,span,h2,h3,h4')].some(e=>/^obligaciones(?: pendientes)?$/.test(norm(e.textContent))));
  return {count:matches.length,crit:matches.filter(el=>el.classList.contains('farm-critical')||el.classList.contains('supply-card-late')).length,labels:matches.map(e=>({text:e.innerText,cls:e.className}))};
 });
 check('obligacion-sin-vencimiento-no-critica',o.count>0&&o.crit===0,o);
 await render(pg,'guia','');
 const guide=await pg.evaluate(()=>{
  const controls=[...document.querySelectorAll('#view [data-f46-extra]')];
  const rations=[...document.querySelectorAll('#view .meal-row')].filter(e=>e.getBoundingClientRect().height>0);
  const priority=(document.querySelector('#view .next-feed')||rations[0]);
  const initial=priority?.getBoundingClientRect().top??null;
  return {controls:controls.length,active:db.lots.filter(l=>alive(l)>0&&days(l.birth)<=45).length,priorityTop:initial,visibleRations:rations.length,visibleFirstControl:controls[0]?.getBoundingClientRect().height>0,controlTop:controls[0]?.getBoundingClientRect().top??null,packageControls:document.querySelectorAll('#view [onclick*="f46TogglePackage"]').length};
 });
 check('guia-racion-prioritaria',guide.priorityTop!==null&&guide.priorityTop<850&&(guide.controlTop===null||!guide.visibleFirstControl||guide.priorityTop<guide.controlTop),guide);
 check('guia-un-control-por-lote',guide.active>0&&guide.controls===guide.active,guide);
 check('guia-bultos-preservados',guide.packageControls>=2,guide);
 await render(pg,'finanzas','obligaciones');await openDetails(pg);
 const pd=await pg.evaluate(()=>{
  const s=document.querySelector('select[name="purchase"]');
  const options=[...(s?.options||[])].map(o=>o.textContent);
  return {count:options.length,iso:options.filter(x=>/^\d{4}-\d{2}-\d{2}\b/.test(x)),correct:options.filter(x=>/^\d{2}\/\d{2}\/\d{4}\b/.test(x))};
 });
 check('selector-compras-fecha-DD-MM-AAAA',pd.count>0&&pd.iso.length===0&&pd.count===pd.correct.length,pd);
 // Long purchase descriptions are tested via the actual selected option, not merely a heading.
 const sel=pg.locator('select[name="purchase"]').first();
 if(await sel.count()){
  const long=await sel.evaluate(s=>[...s.options].sort((a,b)=>b.textContent.length-a.textContent.length)[0]?.value);
  if(long!==undefined)await sel.selectOption(long);
  await pg.waitForTimeout(30);
  const ls=await sel.evaluate(s=>{
    const t=s.selectedOptions[0]?.textContent.trim()||'';
    const parent=s.parentElement;
    const shell=s.closest('.f48-select-shell');
    const matches=[...(shell?.querySelectorAll('.f48-select-value')||[])].filter(el=>el.textContent.trim()===t);
    const tips=matches.filter(e=>e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden');
    return {selected:t,valueApplied:!!s.form&&new FormData(s.form).get(s.name)===s.value,visibleFullText:tips.some(e=>{const r=e.getBoundingClientRect(),sr=s.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(e);const tr=range.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+3&&e.scrollHeight<=e.clientHeight+3&&tr.left>=sr.left-2&&tr.right<=sr.right+2&&tr.top>=sr.top-2&&tr.bottom<=sr.bottom+2&&r.top>=sr.top-2&&r.bottom<=sr.bottom+2}),labels:tips.map(e=>({className:e.className,width:e.clientWidth,scrollWidth:e.scrollWidth,height:e.clientHeight,scrollHeight:e.scrollHeight}))};
  });
  check('selector-largo-texto-integral',ls.selected.length>=35&&ls.valueApplied&&ls.visibleFullText,ls);
 }
 // Modal generado fuera de #view. Abrir desde el botón existente, cancelar, datos intactos.
 await render(pg,'inventario','existencias');await openDetails(pg);
 const before=await pg.evaluate(()=>JSON.stringify(db));
 const open=pg.locator('button[onclick*="openStockCount"]').first();
 if(await open.count()&&await open.isVisible()){
  await open.click();
  let dlg=pg.locator('dialog[open]').first();
  if(await dlg.count()){
   await shot(pg,'modal-stock.png');
   const modal=await auditScreen(pg);
   check('dialogo-stock-sin-desborde',!modal.rootOverflow&&!modal.issues.some(i=>/dialog|stock-count/.test(i.cls)),{issues:modal.issues});
   const focus=await pg.evaluate(()=>!!document.activeElement?.closest('dialog[open]'));
   check('dialogo-stock-foco-interno',focus);
   const cancel=dlg.locator('button').filter({hasText:/Cancelar|Cerrar/i}).first();
   if(await cancel.count())await cancel.click();else await pg.keyboard.press('Escape');
   check('dialogo-stock-cancelado-sin-escritura',!await pg.locator('dialog[open]').count()&&await pg.evaluate(()=>JSON.stringify(db))===before);
  } else check('dialogo-stock-visible',false);
 } else check('dialogo-stock-boton-disponible',false);
 // Recuperar estado de foco y expansión al refrescar reloj automático cuando está visible.
 await render(pg,'guia','');
 let s=pg.locator('#view details > summary').first();
 if(await s.count()&&await s.isVisible()){
  if(await s.evaluate(e=>!e.parentElement.open))await s.click();
  const timerCheck=await pg.evaluate(async()=>{
    const d=document.querySelector('#view details[open]');if(!d)return {executed:false};
    const summary=d.querySelector('summary');summary?.focus();
    const y=window.scrollY,stored=JSON.stringify(db);
    const beforeId=[...document.querySelectorAll('#view details')].indexOf(d);
    const timers=window.__qaIntervals.filter(x=>typeof x.f==='function'&&x.t===60000);
    if(!timers.length)return {executed:false};
    for(const t of timers)t.f(...t.args);
    await new Promise(r=>setTimeout(r,2200));
    const fresh=[...document.querySelectorAll('#view details')][beforeId];
    const freshSummary=fresh?.querySelector('summary');
    return {executed:true,rendered:!d.isConnected,open:!!fresh?.open,focus:document.activeElement===freshSummary||freshSummary?.contains(document.activeElement),scroll:Math.abs(window.scrollY-y)<30,dataSame:JSON.stringify(db)===stored};
  });
  check('refresco-guia-preserva-lectura',timerCheck.executed&&timerCheck.rendered&&timerCheck.open&&timerCheck.focus&&timerCheck.scroll&&timerCheck.dataSame,timerCheck);
 }
 // Creación real de registro sintético, y persistencia local al recargar.
 await render(pg,'clientes','');
 await openDetails(pg);
 const form=pg.locator('form[data-action="cliente"]').first();
 if(await form.count()){
  await form.locator('[name="name"]').fill('Cliente sintético QA 1500');
  await form.locator('[name="phone"]').fill('0000000000');
  await form.locator('button[type="submit"],button:not([type])').first().click();
  await pg.waitForTimeout(100);
  const found=await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1500'));
  check('cliente-sintetico-alta-real',found);
  if(found){await pg.reload();await pg.waitForSelector('#view > *');check('cliente-sintetico-persiste-recarga',await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1500')));}
 }
}

async function editFilteredMove(pg){
 await render(pg,'inventario','entradas');
 const h=pg.locator('[data-f50-history="inventario"]').first();
 // Solo lectura: dejar el historial en condiciones de hallar un movimiento real.
 await h.locator('[data-f50-lot-filter]').selectOption('B');await h.locator('[data-f50-date]').fill('2026-12-22');
 const row=h.locator('[data-f50-move="B-2026-12-22"]').first();
 const b=row.locator('[data-kind="move"][data-key="B-2026-12-22"]').first();
 const before=await pg.evaluate(()=>JSON.stringify(db));
 await b.click({timeout:4000});
 const edit=pg.locator('.inline-edit').first();
 check('editar-movimiento-filtrado-abre',await edit.count()>0);
 if(await edit.count()){
  await shot(pg,'edicion-mov-filtrado');await edit.getByRole('button',{name:/cancelar|cerrar/i}).first().click();
  check('editar-movimiento-filtrado-cancelado-datos-iguales',await pg.evaluate(()=>JSON.stringify(db))===before);
 }
}
async function compareModel(browser,origin,mode){
 const b=await context(browser,origin,'base',360,mode),c=await context(browser,origin,'candidate',360,mode);
 try{
  const a=await snapshot(b.pg),d=await snapshot(c.pg);
  const keys=Object.keys(a);
  const mismatches=keys.filter(k=>{try{assert.deepEqual(a[k],d[k]);return false}catch{return true}});
  check('modelo-identico-'+mode,a.valid&&d.valid&&mismatches.length===0,{valid:[a.valid,d.valid],mismatches,stock:d.stock,cross:d.cross,sales:d.sales.length});
 }finally{await b.ctx.close();await c.ctx.close();}
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
  // Exacta base previa en navegador solo para instantáneas matemáticas (dos fixtures).
  await guarded('modelo-operativo',()=>compareModel(browser,origin,'normal'));
  await guarded('modelo-canje-y-despacho',()=>compareModel(browser,origin,'cross'));
  const {ctx,pg}=await context(browser,origin,'candidate');
  try{
   await guarded('navegacion-global',()=>navReal(pg));
   for(const [r,t] of allViews){
    await guarded('vista-'+r+'-'+t,async()=>{
     await realTab(pg,r,t);
     await collect(pg,360,r,t,'normal',true);
     await openDetails(pg);
     await collect(pg,360,r,t,'open',priority.some(x=>x[0]===r&&x[1]===t));
    });
   }
   // La evidencia exacta previa evita repetir todas las vistas de 1.49.
   if(!baselineResults||!fs.existsSync(baselineResults))check('baseline-formas-acciones',false,'Falta results.json del APK 1.49.0 exacto');
   else compareCoverage(JSON.parse(fs.readFileSync(baselineResults,'utf8')));
   await guarded('separacion-producto-lote',()=>testSeparated(pg));
   await guarded('pruebas-funcionales-conservadas',()=>testBusiness(pg));
  }finally{await ctx.close()}
  const standard=await context(browser,origin,'candidate');
  try{await guarded('regresiones-criticas-1.49',()=>testSpecific(standard.pg));}
  finally{await standard.ctx.close();}
  const cross=await context(browser,origin,'candidate',360,'cross');
  try{
   await guarded('stock-en-vista',()=>testStocks(cross.pg));
   await guarded('consumos-filtrables',()=>testMoves(cross.pg,'consumos','registro','consumos'));
   await guarded('inventario-filtrable',()=>testMoves(cross.pg,'inventario','entradas','inventario'));
   await guarded('editar-historial-filtrado',()=>editFilteredMove(cross.pg));
   await guarded('clasificacion-ventas',()=>testSales(cross.pg));
   await guarded('compensacion',()=>testCross(cross.pg));
   await guarded('temperatura',()=>testTemperature(cross.pg));
   await guarded('integracion-lote',()=>testContext(cross.pg));
  }finally{await cross.ctx.close()}
  for(const width of [320,412]){
   const {ctx,pg}=await context(browser,origin,'candidate',width);
   try{for(const [r,t] of priority)await guarded('ancho-'+width+'-'+r+'-'+t,async()=>{await render(pg,r,t);await collect(pg,width,r,t,'normal',width===320);});}
   finally{await ctx.close()}
  }
  const z=await context(browser,origin,'candidate',412);
  try{
   for(const zoom of [1.3,2]){
    for(const [r,t] of [['inicio',''],['lotes','lotes'],['guia',''],['inventario','existencias'],['consumos','registro'],['ventas','nueva'],['finanzas','obligaciones']]){
     await guarded('zoom-'+zoom+'-'+r+'-'+t,async()=>{await render(z.pg,r,t);await z.pg.evaluate(v=>document.documentElement.style.zoom=v,zoom);const d=await auditScreen(z.pg);check('zoom-'+zoom+'-'+r+'-'+t,!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped'))&&!d.navIssues.length&&!d.wordIssues.length&&!d.separationIssues.length,{overflow:d.rootOverflow,issues:d.issues.slice(0,8),nav:d.navIssues,word:d.wordIssues,gap:d.separationIssues});await shot(z.pg,'zoom-'+zoom+'-'+r+'-'+(t||'main'))});
    }
   }
  }finally{await z.ctx.close()}
  for(const mode of ['empty','gap']){
   const {ctx,pg}=await context(browser,origin,'candidate',360,mode);
   try{
    if(mode==='empty')for(const [r,t] of [['inicio',''],['lotes','lotes'],['guia',''],['inventario','existencias'],['consumos','registro'],['ventas','nueva'],['clientes',''],['finanzas','obligaciones']])await guarded('vacio-'+r+'-'+t,async()=>{await render(pg,r,t);const d=await auditScreen(pg);check('vacio-'+r+'-'+t,!d.rootOverflow&&!d.issues.length&&!d.navIssues.length,{issues:d.issues,nav:d.navIssues});await shot(pg,'vacio-'+r+'-'+(t||'main'))});
    else await guarded('racion-faltante',async()=>{
     const g=await pg.evaluate(()=>{const gaps=feedGaps().filter(x=>x[0]<date()),rail=document.querySelector('.f49-critical-rail');return {past:gaps.length,rail:rail?.innerText,visible:!!rail?.getBoundingClientRect().height,shortage:detailedFeedGaps().filter(x=>x.available<x.g&&x.day<date()).map(x=>({grams:x.g,available:x.available}))}});
     check('alerta-faltante-no-retroactiva',g.past>0&&g.shortage.some(x=>x.grams===1070&&x.available===500)&&g.visible&&/consumos anteriores|raciones por revisar/i.test(g.rail||''),g);
     const b=pg.locator('.f49-critical-rail button[onclick*="openFeedGaps"]').first();await b.click();check('alerta-abre-registro',await pg.evaluate(()=>page==='consumos'&&activeTab==='registro'&&!!document.querySelector('#feed-gap-section')));await shot(pg,'alerta-registro');
    });
   }finally{await ctx.close()}
  }
 }finally{
  check('sin-errores-javascript',errors.length===0,errors);
  const routeCount=new Set(results.filter(x=>x.width===360&&x.state==='normal').map(x=>x.route+'|'+x.tab)).size;
  check('38-vistas-normales-y-expandidas',routeCount===38&&results.filter(x=>x.width===360&&x.state==='open').length===38,{routeCount,expanded:results.filter(x=>x.width===360&&x.state==='open').length});
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,loadErrors:errors,diagnostics},null,2));
  const failed=checks.filter(x=>!x.passed);fs.writeFileSync(path.join(out,'verdict.txt'),['Vistas 360: '+routeCount,'Mediciones visuales: '+results.length,'Aprobadas: '+(checks.length-failed.length)+' / '+checks.length,'Errores JS: '+errors.length,...failed.map(x=>x.name+' : '+JSON.stringify(x.detail).slice(0,900))].join('\n'));
  console.log('QA',checks.length-failed.length,'/',checks.length,'vistas',routeCount,'JS',errors.length,'fallos',failed.map(x=>x.name));
  if(failed.length)process.exitCode=1;
  await browser.close();server.close();
 }
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
