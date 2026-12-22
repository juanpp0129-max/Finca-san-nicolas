/*
 * QA independiente. Los datos proceden EXCLUSIVAMENTE del generador sintético.
 * Renderiza los APK descomprimidos sin utilizar Internet ni copias de producción.
 * No afirma equivalencia entre Chromium móvil y WebView del teléfono.
 */
const {chromium}=require('playwright');
const fs=require('fs');const path=require('path');const http=require('http');
const fixture=require('./fixture.cjs');
const assert=require('node:assert/strict');
const routeMatrix={
 inicio:[''],lotes:['lotes','corrales','programacion','registro','mortalidad','traslados'],guia:[''],ambiente:[''],
 consumos:['resumen','registro'],inventario:['existencias','plan','compras','entradas','costos'],beneficio:[''],
 ventas:['historial','nueva','clientes','cartera','canjes'],clientes:[''],
 finanzas:['gastos','caja','nequi','efectivo','obligaciones','rentabilidad','compensaciones','saldos','historial'],
 tratamientos:[''],respaldo:['respaldo','referencia','uso','ubicacion','perfil']
};
const expectedViews=Object.values(routeMatrix).flat().length;
assert.equal(expectedViews,38);
const dir=process.argv[2];const out=process.argv[3];const role=process.argv[4]||'candidate';
if(!dir||!out)throw Error('Uso: node audit.cjs ASSETS_DIR EVIDENCE_DIR base|candidate');
fs.mkdirSync(out,{recursive:true});
const rpath=path.resolve(dir);
const server=http.createServer((req,res)=>{
 const file=path.resolve(rpath,decodeURIComponent(req.url.split('?')[0]).replace(/^\//,''));
 if(!file.startsWith(rpath+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'application/octet-stream');
 res.end(fs.readFileSync(file));
});
const result=[], checks=[],loadErrors=[],dialogs=[];
function check(name,passed,detail=null){checks.push({name,passed:!!passed,detail});}
function synthetic(empty=false){const {base,now}=fixture('2026-12-22',true,false);
 if(empty){for(const k of Object.keys(base))if(Array.isArray(base[k]))base[k]=[];base.openingCash=0;base.openingNequi=0;}
 else {
  base.lots[1].name='Lote de prueba B con nombre largo para validar lectura';
  base.clients=[{id:'C-DEMO',name:'Cliente ficticio con nombre y apellidos muy largos para probar el selector',phone:'0000000000'}];base.openingCash=1234567;base.openingNequi=2345678;
  // Fecha sin vencimiento, etiqueta y valor grandes (compra existente).
  base.moves.find(m=>m.id==='I').description='Iniciación por bultos · proveedor ficticio con una descripción de compra muy extensa';
 }
 return {base,now};
}
async function newContext(browser,url,width,options={}){
 const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/Bogota',isMobile:true,deviceScaleFactor:1,hasTouch:true,locale:'es-CO',serviceWorkers:'block'});
 await ctx.addInitScript(({base,now})=>{
  if(localStorage.getItem('qa-initialized')!=='1'){
   localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));
   localStorage.setItem('qa-initialized','1');
  }
  const RealDate=Date;class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}window.Date=FixedDate;
  const originals={setInterval:window.setInterval.bind(window)};
  window.__qaIntervals=[];
  window.setInterval=(f,t,...args)=>{if(typeof f==='function')window.__qaIntervals.push({f,t,args});return originals.setInterval(f,t,...args);};
 }, synthetic(!!options.empty));
 await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 const pg=await ctx.newPage();
 pg.on('pageerror',e=>loadErrors.push({width,message:e.message,context:options.empty?'empty':'active'}));
 pg.on('dialog',d=>{dialogs.push({width,type:d.type(),message:d.message()});if(d.type()==='alert')d.accept();else d.dismiss();});
 await pg.goto(url+'index.html');await pg.waitForSelector('#view .dash-shell',{timeout:15000});
 return {ctx,pg};
}
async function render(pg,route,tab){await pg.evaluate(([r,t])=>{
 page=r;activeTab=t;render();window.scrollTo(0,0);
},[route,tab]);await pg.waitForTimeout(30);}
async function detailsOpen(pg){await pg.evaluate(()=>{
 for(const d of document.querySelectorAll('#view details'))d.open=true;
 window.scrollTo(0,0);
});await pg.waitForTimeout(25);}
async function auditScreen(pg){
 return pg.evaluate(()=>{
  const view=document.querySelector('#view'),issues=[],targets=[],texts=[];
  const visible=el=>{
    if(!el||!el.isConnected||!el.getClientRects().length||el.closest('[hidden],[inert]'))return false;
    const c=getComputedStyle(el),r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&Number(c.opacity)!==0;
  };
  const scrolling=el=>{
    if(el.closest('.tablewrap,table,[data-qa-allow-scroll]'))return true;
    for(let n=el.parentElement;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      if(['auto','scroll'].includes(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth+2)return true;
    }
    return false;
  };
  const items=[...document.querySelectorAll('main *,.mobile-bottom *,dialog[open] *')];
  for(const el of items){
    if(!visible(el)||el.closest('svg,canvas,select>option'))continue;
    const r=el.getBoundingClientRect(),c=getComputedStyle(el);
    const cls=typeof el.className==='string'?el.className.slice(0,100):'';
    const label=(el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,100);
    if(!scrolling(el)&&(r.right>innerWidth+2||r.left< -2))issues.push({type:'horizontal',tag:el.tagName,cls,label,left:Math.round(r.left),right:Math.round(r.right)});
    if(el.matches('button, summary, a[href], [role=button], input:not([type=checkbox]):not([type=radio]), select, textarea')){
      const interactive= !el.matches(':disabled')&&c.pointerEvents!=='none';
      if(interactive&&r.width>0&&r.height>0&&Math.min(r.width,r.height)<47){targets.push({tag:el.tagName,cls,label,width:Math.round(r.width),height:Math.round(r.height)});}
    }
    if(el.matches('INPUT,SELECT,TEXTAREA')||scrolling(el)||!label)continue;
    // scrollWidth detects overflow even where nested spans own the actual text.
    if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3&&['hidden','clip'].includes(c.overflowX)&&!el.matches('main, #view, .mobile-bottom'))issues.push({type:'clipped-width',tag:el.tagName,cls,label,width:el.clientWidth,scrollWidth:el.scrollWidth});
    // Text range extents: truncated glyphs/lines inside explicitly clipped boxes.
    if(el.childElementCount===0&&el.textContent.trim()&&(['hidden','clip'].includes(c.overflowX)||['hidden','clip'].includes(c.overflowY))){
      const range=document.createRange();range.selectNodeContents(el);
      const tr=range.getBoundingClientRect();
      if(tr.width>0&&tr.height>0&&(tr.right>r.right+3||tr.left<r.left-3||tr.bottom>r.bottom+3||tr.top<r.top-3))issues.push({type:'clipped-text',tag:el.tagName,cls,label});
    }
    if(el.childElementCount===0&&label&&c.fontSize)texts.push({tag:el.tagName,cls,px:Math.round(parseFloat(c.fontSize)*10)/10});
  }
  const formActions=[...view.querySelectorAll('form')].map(f=>{
    const fields=[...f.querySelectorAll('input,select,textarea')].map(i=>[i.name||'#'+i.id,i.tagName.toLowerCase(),i.type||'',i.required?'required':''].join('|')).sort();
    return {action:f.dataset.action||f.getAttribute('action')||'(sin data-action)',fields};
  }).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const actions=[...view.querySelectorAll('[onclick]')].map(el=>el.getAttribute('onclick')).filter(Boolean);
  const selectLabels=[...view.querySelectorAll('select')].map(s=>({name:s.name,text:s.selectedOptions[0]?.textContent||'',width:Math.round(s.getBoundingClientRect().width),associated:!!s.labels?.length||s.hasAttribute('aria-label')||s.hasAttribute('aria-labelledby')}));
  const missingLabels=[...view.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(visible).filter(el=>!el.labels?.length&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')&&!el.placeholder).map(e=>e.name||e.id||e.type);
  const rootOverflow=document.documentElement.scrollWidth>document.documentElement.clientWidth+2;
  const first=visible(view.querySelector('.next-feed'))?Math.round(view.querySelector('.next-feed').getBoundingClientRect().top):null;
  const dat={forms:view.querySelectorAll('form').length,fields:view.querySelectorAll('input,select,textarea').length,formActions,actions:[...new Set(actions)].sort(),rootOverflow,
   rootScrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,
   issues:issues.slice(0,150),issueCount:issues.length,targets:targets.slice(0,150),targetCount:targets.length,missingLabels,
   selectLabels,firstRationTop:first,lessThan12px:texts.filter(x=>x.px<12).length};
  return dat;
 });
}
async function saveShot(pg,name){await pg.screenshot({path:path.join(out,name),fullPage:false,animations:'disabled'});}
async function testNavigation(pg){
 await render(pg,'inicio','');
 let nav=pg.locator('.mobile-bottom [data-nav="menu"]');
 await nav.click();
 check('abrir-menu-real',await pg.locator('body').evaluate(el=>el.classList.contains('menu-open')));
 const financial=pg.locator('aside [onclick*="go(\'finanzas\')"]').first();
 if(await financial.count()&&await financial.isVisible()){
  await financial.click();check('navegar-finanzas-menu',await pg.evaluate(()=>page==='finanzas'));
 } else check('navegar-finanzas-menu',false,'No se accede con el botón del menú visible');
 check('menu-cerrado-al-navegar',!await pg.locator('body').evaluate(el=>el.classList.contains('menu-open')));
 // Botones inferiores reales, evitando cambiar estado de datos.
 for(const [navKey,dest] of [['lotes','lotes'],['guia','guia'],['ventas','ventas'],['inicio','inicio']]){
  const b=pg.locator('.mobile-bottom [data-nav="'+navKey+'"]');
  if(await b.count()&&await b.isVisible()){await b.click();check('nav-'+dest,await pg.evaluate(r=>page===r,dest));}else check('nav-'+dest,false,'Sin botón accesible');
 }
}
async function testSpecific(pg){
 await render(pg,'inicio','');
 await pg.waitForTimeout(60);
 let o=await pg.evaluate(()=>{
  const norm=t=>String(t||'').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const matches=[...document.querySelectorAll('.dash-kpi,.dash-alert')].filter(el=>/^obligaciones(?: pendientes)?$/.test(norm(el.querySelector(':scope > small,:scope > div > small,:scope > b')?.textContent)));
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
 await render(pg,'finanzas','obligaciones');await detailsOpen(pg);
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
 await render(pg,'inventario','existencias');await detailsOpen(pg);
 const before=await pg.evaluate(()=>JSON.stringify(db));
 const open=pg.locator('button[onclick*="openStockCount"]').first();
 if(await open.count()&&await open.isVisible()){
  await open.click();
  let dlg=pg.locator('dialog[open]').first();
  if(await dlg.count()){
   await saveShot(pg,'modal-stock.png');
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
 const form=pg.locator('form[data-action="cliente"]').first();
 if(await form.count()){
  await form.locator('[name="name"]').fill('Cliente sintético QA 1480');
  await form.locator('[name="phone"]').fill('0000000000');
  await form.locator('button[type="submit"],button:not([type])').first().click();
  await pg.waitForTimeout(100);
  const found=await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1480'));
  check('cliente-sintetico-alta-real',found);
  if(found){await pg.reload();await pg.waitForSelector('.dash-shell');check('cliente-sintetico-persiste-recarga',await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1480')));}
 }
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
 try{
 for(const width of [320,360,412]){
  const {ctx,pg}=await newContext(browser,url,width);
  const actualRoutes=await pg.evaluate(()=>pages.map(p=>p[0]).sort());
  check('rutas-'+width,JSON.stringify(actualRoutes)===JSON.stringify(Object.keys(routeMatrix).sort()),actualRoutes);
  for(const [route,tabs] of Object.entries(routeMatrix)){
   await render(pg,route,'');
   const actualTabs=await pg.locator('.module-tabs button').evaluateAll(els=>els.map(e=>e.getAttribute('onclick')?.match(/goTab\('[^']*','([^']*)'\)/)?.[1]).filter(Boolean));
   check('tabs-'+width+'-'+route,JSON.stringify([...actualTabs].sort())===JSON.stringify(tabs[0]===''?[]:[...tabs].sort()),actualTabs);
   for(const tab of tabs){
    if(tab){const current=pg.locator('.module-tabs button[onclick*="\''+tab+'\'"]').first();
     if(await current.count()&&!await current.isVisible())await current.evaluate(e=>{const p=e.closest('details');if(p)p.open=true;});
     if(await current.count()&&await current.isVisible()){
      try{await current.click({timeout:3000});check('click-'+width+'-'+route+'-'+tab,await pg.evaluate(([r,t])=>page===r&&activeTab===t,[route,tab]));}
      catch(e){check('click-'+width+'-'+route+'-'+tab,false,e.message.slice(0,300));}
     } else check('click-'+width+'-'+route+'-'+tab,false,'No hay botón visible');
    }
    await render(pg,route,tab);
    for(const state of ['normal','open']){
     if(state==='open')await detailsOpen(pg);
     const data=await auditScreen(pg);result.push({width,route,tab,state,...data});
     if(width===360||state==='normal'&&(['inicio','guia'].includes(route)||['existencias','obligaciones','nueva'].includes(tab)))await saveShot(pg,(width!==360?width+'-':'')+route+'-'+(tab||'main')+'-'+state+'.png');
    }
   }
  }
  if(width===360){await testNavigation(pg);await testSpecific(pg);}
  await ctx.close();
  console.log(role,width,'renderizados',result.filter(x=>x.width===width).length);
 }
 // Fuente ampliada simulada con zoom del documento (no confundir con font_scale físico Android).
 const {ctx:zctx,pg:zpg}=await newContext(browser,url,412);
 for(const zoom of [1.3,2]){
  for(const [route,tab] of [['inicio',''],['guia',''],['inventario','existencias'],['finanzas','obligaciones'],['ventas','nueva']]){
   await render(zpg,route,tab);await zpg.evaluate(z=>document.documentElement.style.zoom=z,zoom);
   const d=await auditScreen(zpg);await saveShot(zpg,'zoom-'+Math.round(zoom*100)+'-'+route+'-'+(tab||'main')+'.png');
   checks.push({name:'zoom-'+zoom+'-'+route+'-'+tab,passed:!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped')),detail:{rootOverflow:d.rootOverflow,issues:d.issues},diagnostic:zoom===2});
  }
 }
 await zctx.close();
 const {ctx:ectx,pg:epg}=await newContext(browser,url,360,{empty:true});
 for(const [route,tab] of [['inicio',''],['guia',''],['inventario','existencias'],['finanzas','obligaciones'],['ventas','nueva']]){
  await render(epg,route,tab);const d=await auditScreen(epg);
  checks.push({name:'empty-'+route+'-'+tab,passed:!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped')),detail:{rootOverflow:d.rootOverflow,issues:d.issues}});
  await saveShot(epg,'empty-'+route+'-'+(tab||'main')+'.png');
 }
 await ectx.close();
 } finally {
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,loadErrors,dialogs},null,2));
  await browser.close();server.close();
 }
 console.log(role,'screens',result.length,'checks',checks.length,'JS errors',loadErrors.length,'diagnostic/failing',checks.filter(x=>!x.passed).map(x=>x.name));
 if(result.length!==expectedViews*3*2||loadErrors.length)process.exitCode=1;
 // Comparisons (including base known failures) performed by compare.py.
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
