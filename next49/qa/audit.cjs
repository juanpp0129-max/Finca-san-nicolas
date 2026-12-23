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
function synthetic(empty=false,gap=false){
 const {base,now}=fixture('2026-12-22',gap);
 if(empty){for(const k of Object.keys(base))if(Array.isArray(base[k]))base[k]=[];base.openingCash=0;base.openingNequi=0;}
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
 }, synthetic(!!options.empty,!!options.gap));
 await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
 const pg=await ctx.newPage();
 pg.on('pageerror',e=>loadErrors.push({width,message:e.message,context:options.empty?'empty':'active'}));
 pg.on('dialog',d=>{dialogs.push({width,type:d.type(),message:d.message()});if(d.type()==='alert')d.accept();else d.dismiss();});
 await pg.goto(url+'index.html');await pg.waitForSelector('#view > *',{timeout:15000});
 return {ctx,pg};
}
async function render(pg,route,tab){await pg.evaluate(([r,t])=>{
 page=r;activeTab=t;render();window.scrollTo(0,0);
},[route,tab]);await pg.waitForTimeout(30);}
async function detailsOpen(pg){
 // Search is lazy: opening details.find141 runs filter141 on toggle and creates nested purchase details.
 // Wait for new DOM and continue until all visible details are open. Bound prevents an infinite accordion loop.
 for(let i=0;i<8;i++){
  await pg.evaluate(()=>{for(const d of document.querySelectorAll('#view details:not([open])'))d.open=true;});
  await pg.waitForTimeout(45);
  const left=await pg.locator('#view details:not([open])').count();
  if(left===0)break;
 }
 await pg.evaluate(()=>window.scrollTo(0,0));
 await pg.waitForTimeout(30);
}
async function auditScreen(pg){
 return pg.evaluate(()=>{
  const view=document.querySelector('#view'),issues=[],targets=[],texts=[],contrast=[],palette=[];
  function color(s){const n=String(s||'').match(/[\d.]+/g)?.map(Number);return n?.length>=3?[n[0],n[1],n[2],n[3]??1]:null}
  function bg(el){let c=[255,255,255,1],chain=[];for(let n=el;n;n=n.parentElement)chain.push(n);
    for(const n of chain.reverse()){const x=color(getComputedStyle(n).backgroundColor);if(x)c=[...x.slice(0,3).map((v,i)=>v*x[3]+c[i]*(1-x[3])),1]}return c.map(Math.round)}
  function lum(c){return c.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)}
  function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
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
    if(el.childElementCount===0&&label&&c.fontSize){
      texts.push({tag:el.tagName,cls,px:Math.round(parseFloat(c.fontSize)*10)/10});
      // Text only, excluding colored pictograms, SVG controls, native hidden options and disabled controls.
      if(/[A-Za-zÁÉÍÓÚáéíóúÑñ0-9]{2}/.test(label)&&!el.closest(':disabled,[aria-disabled=true],.f48-select-shell select')){
        const fgc=color(c.color),bgc=bg(el);if(fgc){const fg=[...fgc.slice(0,3).map((v,i)=>v*fgc[3]+bgc[i]*(1-fgc[3])),1],r=ratio(fg,bgc),font=parseFloat(c.fontSize),weight=parseFloat(c.fontWeight)||400,limit=(font>=24||(font>=18.66&&weight>=700))?3:4.5;
        if(r+0.02<limit)contrast.push({tag:el.tagName,cls,label,ratio:Number(r.toFixed(2)),limit,fg:c.color,bg:bgc.slice(0,3)});}
      }
    }
  }
  const formActions=[...view.querySelectorAll('form')].map(f=>{
    const fields=[...f.querySelectorAll('input,select,textarea')].map(i=>[i.name||'#'+i.id,i.tagName.toLowerCase(),i.type||'',i.required?'required':'',i.disabled?'disabled':''].join('|')).sort();
    return {action:f.dataset.action||f.getAttribute('action')||'(sin data-action)',fields};
  }).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const actions=[...view.querySelectorAll('[onclick]')].map(el=>el.getAttribute('onclick')).filter(Boolean);
  const selectLabels=[...view.querySelectorAll('select')].map(s=>({name:s.name,text:s.selectedOptions[0]?.textContent||'',width:Math.round(s.getBoundingClientRect().width),associated:!!s.labels?.length||s.hasAttribute('aria-label')||s.hasAttribute('aria-labelledby')}));
  const missingLabels=[...view.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(visible).filter(el=>!el.labels?.length&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')&&!el.placeholder).map(e=>e.name||e.id||e.type);
  const rootOverflow=document.documentElement.scrollWidth>document.documentElement.clientWidth+2;
  const first=visible(view.querySelector('.next-feed'))?Math.round(view.querySelector('.next-feed').getBoundingClientRect().top):null;
  const labels=(el)=>(el?.querySelector('h1,h2,h3,.module-head,.f49-product-heading')?.innerText||el?.innerText||'').trim().replace(/\s+/g,' ').slice(0,100);
  for(const el of view.querySelectorAll('.module-card[data-module],.dash-kpi,.f49-section,.f49-form-card,.f49-inventory-product,.f49-purchase,.f49-client-list,.f49-sale-history,.f49-sale-new')){
    if(!visible(el))continue;const c=getComputedStyle(el),r=el.getBoundingClientRect();
    palette.push({cls:String(el.className),module:el.dataset.module||null,label:labels(el),color:c.color,bg:bg(el).slice(0,3),border:c.borderLeftColor,borderWidth:c.borderLeftWidth,top:Math.round(r.top+window.scrollY),w:Math.round(r.width),h:Math.round(r.height)});
  }
  const top=(sel)=>{const el=[...document.querySelectorAll(sel)].find(visible);return el?Math.round(el.getBoundingClientRect().top+window.scrollY):null};
  const header=document.querySelector('.app-topbar');
  const details=[...view.querySelectorAll('details')];
  const scrollheight=document.scrollingElement.scrollHeight;
  function overlap(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))}
  function inRect(a,b,eps=2){return a.left>=b.left-eps&&a.right<=b.right+eps&&a.top>=b.top-eps&&a.bottom<=b.bottom+eps}
  const wordIssues=[],navIssues=[],separationIssues=[];
  function splitWords(el,output){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
    while(n=walker.nextNode()){
      if(!n.parentElement||!visible(n.parentElement))continue;
      for(const m of n.textContent.matchAll(/[\p{L}\p{N}]{3,}/gu)){
       const q=document.createRange();q.setStart(n,m.index);q.setEnd(n,m.index+m[0].length);
       const rects=[...q.getClientRects()].filter(r=>r.width>0.5&&r.height>0.5);
       const ys=new Set(rects.map(r=>Math.round(r.top/2)));
       if(ys.size>1)output.push({kind:'word-split',text:m[0],label:el.innerText?.trim(),lines:ys.size});
      }
    }
  }
  for(const el of view.querySelectorAll('.f49-module-directory .module-head h2,.f49-home-priority .module-head h2')){
    if(visible(el))splitWords(el,wordIssues);
  }
  const nav=document.querySelector('.mobile-bottom');
  if(nav&&visible(nav)){
   const nb=nav.getBoundingClientRect();
   if(nb.left< -2||nb.right>innerWidth+2||nb.bottom>innerHeight+2)navIssues.push({kind:'nav-outside',left:nb.left,right:nb.right,bottom:nb.bottom,viewport:[innerWidth,innerHeight]});
   const buttons=[...nav.querySelectorAll('button')].filter(visible);
   if(buttons.length!==5)navIssues.push({kind:'nav-button-count',count:buttons.length});
   const labels=[];
   for(const b of buttons){
    const br=b.getBoundingClientRect(),small=b.querySelector('small'),sym=b.querySelector('.nav-symbol');
    if(!small||!visible(small)){navIssues.push({kind:'missing-label',key:b.dataset.nav});continue;}
    const range=document.createRange();range.selectNodeContents(small);
    const rs=[...range.getClientRects()].filter(r=>r.width>0.5&&r.height>0.5);
    if(!rs.length){navIssues.push({kind:'label-empty',key:b.dataset.nav});continue;}
    if(sym&&visible(sym)){const sr=sym.getBoundingClientRect();if(rs.some(r=>overlap(r,sr)>2))navIssues.push({kind:'icon-label-overlap',key:b.dataset.nav});}
    if(rs.some(r=>!inRect(r,br)))navIssues.push({kind:'label-outside-button',key:b.dataset.nav,button:[br.left,br.top,br.right,br.bottom]});
    splitWords(small,navIssues);labels.push({key:b.dataset.nav,rects:rs,button:br});
   }
   for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
    const a=labels[i],b=labels[j];
    if(overlap(a.button,b.button)>2||a.rects.some(r=>b.rects.some(s=>overlap(r,s)>2)))navIssues.push({kind:'neighbor-overlap',keys:[a.key,b.key]});
   }
  }else navIssues.push({kind:'nav-hidden'});
  for(const tile of view.querySelectorAll('.f49-module-tile')){
   if(!visible(tile))continue;const box=tile.getBoundingClientRect(),head=tile.querySelector('.module-head'),body=tile.querySelector('.f49-module-body'),h=head?.getBoundingClientRect(),b=body?.getBoundingClientRect();
   if(!h||!b){separationIssues.push({kind:'missing-structure',key:tile.dataset.module});continue;}
   const parts=[...head.children].filter(visible).map(e=>({name:e.tagName,rect:e.getBoundingClientRect()}));
   if(parts.some(p=>!inRect(p.rect,box))||!inRect(h,box)||!inRect(b,box))separationIssues.push({kind:'tile-content-outside',key:tile.dataset.module});
   for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)if(overlap(parts[i].rect,parts[j].rect)>2)separationIssues.push({kind:'tile-head-overlap',key:tile.dataset.module,parts:[parts[i].name,parts[j].name]});
   if(b.height>0&&b.top-h.bottom<2)separationIssues.push({kind:'tile-head-body-gap',key:tile.dataset.module,gap:Number((b.top-h.bottom).toFixed(1))});
  }
  const dat={wordIssues,navIssues,separationIssues,height:scrollheight,viewport:window.innerHeight,details:details.length,detailsOpen:details.filter(d=>d.open).length,detailsVisible:details.filter(visible).length,
   palette,contrastCount:contrast.length,contrast:contrast.slice(0,120),headerHeight:header?Math.round(header.getBoundingClientRect().height):null,visibleControlCount: [...view.querySelectorAll('button,input,select,textarea,summary')].filter(visible).length,
   composition:{directoryTop:top('.f49-module-directory'),priorityTop:top('.f49-home-priority'),alertsTop:top('.f49-home-alerts'),financeTop:top('.f49-home-finance'),firstTileTop:top('.dash-shell .module-card'),firstKpiTop:top('.dash-kpi'),firstH2Top:top('#view h2'),firstFormTop:top('#view form'),firstEditTop:top('#view [onclick*="openEdit"], #view .edit-link'),firstClientTop:top('.record-card,.f49-client-list'),purchaseTop:top('.f49-purchase'),productTop:top('.f49-inventory-product')},
   forms:view.querySelectorAll('form').length,fields:view.querySelectorAll('input,select,textarea').length,formActions,actions:[...new Set(actions)].sort(),rootOverflow,
   rootScrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,
   issues:issues.slice(0,150),issueCount:issues.length,targets:targets.slice(0,150),targetCount:targets.length,missingLabels,
   selectLabels,firstRationTop:first,lessThan12px:texts.filter(x=>x.px<12).length};
  return dat;
 });
}
async function saveShot(pg,name){await pg.screenshot({path:path.join(out,name),fullPage:false,animations:'disabled'});}
const priorityView=(route,tab)=>['inicio','clientes','guia'].includes(route)||route==='inventario'&&['existencias','compras','plan'].includes(tab)||route==='ventas'&&['nueva','historial','cartera','clientes'].includes(tab)||route==='finanzas';
async function fullEvidence(pg,key,priority){
 const end=await pg.evaluate(()=>Math.max(0,document.scrollingElement.scrollHeight-innerHeight));
 const read=()=>pg.evaluate(()=>({y:Math.round(scrollY),height:document.scrollingElement.scrollHeight,view:innerHeight,bottom:Math.round(document.querySelector('#view').getBoundingClientRect().bottom),navTop:Math.round(document.querySelector('.mobile-bottom')?.getBoundingClientRect().top??innerHeight)}));
 // Long history still covered completely. If Chromium image cap would be exceeded, take continuous scroll tiles.
 const height=await pg.evaluate(()=>document.scrollingElement.scrollHeight);
 let full=[];
 if(height<=18000){const name=key+'-full.jpg';await pg.screenshot({path:path.join(out,name),fullPage:true,type:'jpeg',quality:75,animations:'disabled'});full.push(name);}
 else {
  for(let y=0,i=0;y<=end;y+=600,i++){
   await pg.evaluate(v=>scrollTo(0,v),Math.min(end,y));await pg.waitForTimeout(24);const name=key+'-tile-'+i+'.jpg';
   await pg.screenshot({path:path.join(out,name),type:'jpeg',quality:75,animations:'disabled'});full.push(name);
  }
 }
 const stops=priority?[0,Math.round(end/3),Math.round(end*2/3),end]:[0,end];const samples=[];
 for(const [i,y] of [...new Set(stops)].entries()){
  await pg.evaluate(v=>scrollTo(0,v),y);await pg.waitForTimeout(30);const rec=await read();
  if(priority||i>0){const name=key+'-scroll-'+i+'.jpg';await pg.screenshot({path:path.join(out,name),type:'jpeg',quality:75,animations:'disabled'});rec.file=name;}
  samples.push(rec);
 }
 await pg.evaluate(()=>scrollTo(0,0));
 return {full,samples,end,reachable:Math.abs((samples.at(-1)?.y||0)-end)<=3,valid:samples.every(s=>s.navTop>0&&s.navTop<=s.view+2)};
}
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
// Visual contract tests: actual geometry and color hierarchy, no inference from class names alone.
async function testVisual(pg){
 await render(pg,'inicio','');
 const m=await pg.evaluate(()=>{
   const box=e=>e?{top:Math.round(e.getBoundingClientRect().top+scrollY),h:Math.round(e.getBoundingClientRect().height),bg:getComputedStyle(e).backgroundColor}:null;
   const dir=document.querySelector('.f49-module-directory'),pri=document.querySelector('.f49-home-priority'),head=document.querySelector('.app-topbar');
   const tiles=[...(dir?.querySelectorAll('[data-module]')||[])].filter(e=>e.matches('button,[role=button],a'));
   return {head:box(head),priority:box(pri),directory:box(dir),alerts:box(document.querySelector('.f49-home-alerts')),
         contextOpen:!!head?.querySelector('.f48-context[open]'),
         tiles:tiles.map(e=>({key:e.dataset.module,label:e.innerText.trim(),bg:getComputedStyle(e).backgroundColor,outline:getComputedStyle(e).borderLeftColor,top:box(e)?.top}))};
 });
 checks.push({name:'inicio-composicion-medida',passed:!!m.head&&!!m.priority&&!!m.directory,detail:m,diagnostic:role==='base'});
 if(role!=='base'){
  check('inicio-cabecera-compacta-cerrada',m.head?.h<=125&&!m.contextOpen,m);
  const keys=new Set(m.tiles.map(x=>x.key)),colors=new Set(m.tiles.map(x=>x.bg)),tinted=m.tiles.filter(x=>!['rgb(255, 255, 255)','rgba(0, 0, 0, 0)','transparent'].includes(x.bg));
  check('inicio-directorio-modulos-diferenciado',keys.size>=10&&colors.size>=6&&tinted.length>=10,{tiles:m.tiles,colors:[...colors]});
  check('inicio-acceso-modulos-cerca-de-racion',m.priority?.top<m.directory?.top&&m.directory?.top<=1200,m);
  // A visible module action must actually navigate; not a decorative colored tile.
  const inv=pg.locator('.f49-module-directory [data-module="inventario"]').first();
  if(await inv.count()){await inv.click({timeout:5000});check('inicio-directorio-inventario-navega',await pg.evaluate(()=>page==='inventario'))}
  else check('inicio-directorio-inventario-navega',false);
 }
 if(role!=='base'){
  await render(pg,'inicio','');
  const finder=pg.locator('#view details.find141').first();const summary=finder.locator(':scope > summary');
  if(await summary.count()){
   await summary.click();await finder.locator('.hits141 details').first().waitFor({state:'visible',timeout:4000});
   const count=await finder.locator('.hits141 details').count(),purchase=finder.locator('.hits141 details').first();
   await purchase.locator(':scope > summary').click();const opened=await purchase.evaluate(e=>e.open&&e.getBoundingClientRect().height>0);
   check('buscar-inicio-despliega-ficha-real',count>=7&&opened,{count,opened});
   await saveShot(pg,'busqueda-inicio-ficha-expandida.png');
   await summary.click();
  }else check('buscar-inicio-despliega-ficha-real',false);
 }
 await render(pg,'clientes','');
 const customer=await pg.evaluate(()=>{
  const visible=e=>!!e&&e.getBoundingClientRect().height>0&&getComputedStyle(e).visibility!=='hidden';
  const list=document.querySelector('.f49-client-list'),form=document.querySelector('form[data-action="cliente"]'),search=document.querySelector('#view input[type=search]');
  return {list:!!list,search:visible(search),formVisible:visible(form),createCollapsed:!!form?.closest('details:not([open])'),firstListTop:list?Math.round(list.getBoundingClientRect().top):null};
 });
 if(role!=='base'){
  check('clientes-lista-busqueda-antes-alta',customer.list&&customer.search&&customer.createCollapsed&&(!customer.formVisible||customer.createCollapsed),customer);
  const add=pg.locator('button.f49-client-add').first();
  if(await add.count()){await add.click();check('nuevo-cliente-abre-y-enfoca',await pg.evaluate(()=>{const f=document.querySelector('form[data-action="cliente"]');return !!f&&!!f.closest('details[open]')&&f.contains(document.activeElement)}))}
  else check('nuevo-cliente-abre-y-enfoca',false);
 }
 await render(pg,'inventario','compras');
 const purchases=await pg.evaluate(()=>{
  const t=document.querySelector('.f49-inventory-transition'),first=document.querySelector('.f49-purchase'),head=document.querySelector('.module-tabs'),cta=[...document.querySelectorAll('#view button,#view summary')].find(e=>/registrar compra/i.test(e.innerText)&&e.getBoundingClientRect().height>0);
  return {transitionTop:t?Math.round(t.getBoundingClientRect().top):null,transitionVisible:!!t&&!t.closest('details:not([open])')&&t.getBoundingClientRect().height>0,firstPurchaseTop:first?Math.round(first.getBoundingClientRect().top):null,tabsTop:head?Math.round(head.getBoundingClientRect().top):null,ctaTop:cta?Math.round(cta.getBoundingClientRect().top):null};
 });
 if(role!=='base'){
  check('compras-sin-aviso-sustitucion-antes-datos',purchases.firstPurchaseTop!==null&&(!purchases.transitionVisible||purchases.firstPurchaseTop<=purchases.transitionTop)&&purchases.ctaTop!==null,purchases);
  await render(pg,'inicio','');
  const urgent=await pg.evaluate(()=>{const h=document.querySelector('.f49-home-alerts'),rail=document.querySelector('.f49-critical-rail');return {overdue:overdueAmount(),severity:h?.dataset.severity,summary:h?.querySelector('summary')?.innerText,open:h?.open,rail:rail?.innerText,visible:!!rail?.getBoundingClientRect().height}});
  check('inicio-aviso-urgente-cartera-visible',urgent.overdue>0&&urgent.severity==='danger'&&urgent.visible&&/cartera vencida/i.test(urgent.rail||''),urgent);
  // Click actual quick actions including those now disclosed in More actions.
  for(const [action,target] of [['compra','inventario'],['gasto-directo','finanzas']]){
   await render(pg,'inicio','');await detailsOpen(pg);
   const control=pg.locator('#view button[onclick*="goForm"][onclick*="\''+action+'\'"]').first();
   if(await control.count()&&await control.isVisible()){
    await control.click();const r=await pg.evaluate(([a,t])=>{const f=document.querySelector('form[data-action="'+a+'"]');return {page,activeTab,exists:!!f,visible:!!f&&!f.closest('details:not([open])')&&f.getBoundingClientRect().height>0,target:t}},[action,target]);
    check('inicio-acceso-form-'+action,r.page===target&&r.exists&&r.visible,r);
   }else check('inicio-acceso-form-'+action,false,'Acceso no localizado');
  }
 }
}
async function testBusiness(pg){
 await render(pg,'clientes','');await detailsOpen(pg);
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
   check('editor-cliente-abre',true);await saveShot(pg,'editor-cliente.png');
   const cancel=editor.locator('button').filter({hasText:/Cancelar|Cerrar/i}).first();
   if(await cancel.count())await cancel.click();else await pg.evaluate(()=>closeEdit());
   check('editar-cancelar-sin-escritura',await pg.evaluate(()=>!document.querySelector('.inline-edit')&&JSON.stringify(db))===before);
  }else check('editor-cliente-abre',false);
 }else check('editar-boton-cliente-visible',false);
 // Real commercial case; synthetic sale, test price and native selection, then save.
 await render(pg,'ventas','nueva');await detailsOpen(pg);
 const f=pg.locator('form[data-action="venta"]').first(),bird=f.locator('input[name="birds"]:not(:disabled)').first();
 if(await f.count()&&await bird.count()){
  const birdId=await bird.getAttribute('value');
  const expected=await pg.evaluate(id=>billAmount(grams(db.birds.find(b=>b.id===id)),9000,'lb','credito').total,birdId);
  await bird.check();await f.locator('[name="client"]').selectOption('C-DEMO');await f.locator('[name="price"]').fill('9000');await f.locator('[name="method"]').selectOption('credito');
  const preview=(await f.locator('output').textContent()||'').replace(/\s+/g,' ');
  check('venta-preview-calculada',preview.includes('Por cobrar')&&preview.includes(expected.toLocaleString('es-CO')),{preview,expected});
  await saveShot(pg,'venta-previsualizada.png');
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
 await detailsOpen(pg);
 const form=pg.locator('form[data-action="cliente"]').first();
 if(await form.count()){
  await form.locator('[name="name"]').fill('Cliente sintético QA 1490');
  await form.locator('[name="phone"]').fill('0000000000');
  await form.locator('button[type="submit"],button:not([type])').first().click();
  await pg.waitForTimeout(100);
  const found=await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1490'));
  check('cliente-sintetico-alta-real',found);
  if(found){await pg.reload();await pg.waitForSelector('#view > *');check('cliente-sintetico-persiste-recarga',await pg.evaluate(()=>db.clients.some(c=>c.name==='Cliente sintético QA 1490')));}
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
     const key=(width!==360?width+'-':'')+route+'-'+(tab||'main')+'-'+state;
     if(width===360){data.scrollEvidence=await fullEvidence(pg,key,priorityView(route,tab));result.at(-1).scrollEvidence=data.scrollEvidence;
      check('scroll-360-'+route+'-'+(tab||'main')+'-'+state,data.scrollEvidence.reachable&&data.scrollEvidence.valid,{end:data.scrollEvidence.end,samples:data.scrollEvidence.samples});
     } else if(state==='normal'&&priorityView(route,tab))await saveShot(pg,key+'.png');
    }
   }
  }
  if(width===360){
    // Validate representative data (not simply fields in an empty form).
    const fixtureState=await pg.evaluate(()=>({valid:txValidate136(structuredClone(db),structuredClone(db)),sales:db.sales.length,clients:db.clients.length,available:available().length,treatments:db.treatments.length,overdue:overdueAmount(),balances:[cash(),nequi(),receivable(),debt141()],inventory:['inicio','engorde','bolsa_grande','bolsa_visceras'].map(i=>stock(i))}));
    check('fixture-operativo-valido',fixtureState.valid&&fixtureState.sales===2&&fixtureState.clients===3&&fixtureState.available===3&&fixtureState.treatments===1&&fixtureState.overdue>0,fixtureState);
    await testNavigation(pg);await testVisual(pg);await testSpecific(pg);await testBusiness(pg);
  }
  await ctx.close();
  console.log(role,width,'renderizados',result.filter(x=>x.width===width).length);
 }
 // Fuente ampliada simulada con zoom del documento (no confundir con font_scale físico Android).
 const {ctx:zctx,pg:zpg}=await newContext(browser,url,412);
 for(const zoom of [1.3,2]){
  for(const [route,tab] of [['inicio',''],['guia',''],['inventario','existencias'],['finanzas','obligaciones'],['ventas','nueva'],['clientes','']]){
   await render(zpg,route,tab);await zpg.evaluate(z=>document.documentElement.style.zoom=z,zoom);
   const d=await auditScreen(zpg);await saveShot(zpg,'zoom-'+Math.round(zoom*100)+'-'+route+'-'+(tab||'main')+'.png');
   checks.push({name:'zoom-'+zoom+'-'+route+'-'+tab,passed:!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped')),detail:{rootOverflow:d.rootOverflow,issues:d.issues},diagnostic:zoom===2});
   check('zoom-nav-'+zoom+'-'+route+'-'+tab,!d.navIssues.length,{issues:d.navIssues});
   if(route==='inicio')check('zoom-titulo-modulos-'+zoom,!d.wordIssues.length&&!d.separationIssues.length,{words:d.wordIssues,separation:d.separationIssues});
  }
 }
 await zctx.close();
 const {ctx:ectx,pg:epg}=await newContext(browser,url,360,{empty:true});
 for(const [route,tab] of [['inicio',''],['guia',''],['inventario','existencias'],['finanzas','obligaciones'],['ventas','nueva'],['clientes','']]){
  await render(epg,route,tab);const d=await auditScreen(epg);
  checks.push({name:'empty-'+route+'-'+tab,passed:!d.rootOverflow&&!d.issues.some(x=>x.type.startsWith('clipped')),detail:{rootOverflow:d.rootOverflow,issues:d.issues}});
  await saveShot(epg,'empty-'+route+'-'+(tab||'main')+'.png');
 }
 await ectx.close();
 if(role!=='base'){
   const {ctx:gctx,pg:gpg}=await newContext(browser,url,360,{gap:true});
   const g=await gpg.evaluate(()=>{const gaps=feedGaps().filter(x=>x[0]<date());const rail=document.querySelector('.f49-critical-rail');const shortage=detailedFeedGaps().filter(x=>x.available<x.g&&x.day<date()).map(x=>({grams:x.g,available:x.available,reason:x.reason}));return {pastGaps:gaps.length,shortage,rail:rail?.innerText,visible:!!rail?.getBoundingClientRect().height}});
   check('inicio-aviso-consumo-faltante-visible',g.pastGaps>0&&g.shortage.some(x=>x.grams===1070&&x.available===500)&&g.visible&&/consumos anteriores|raciones por revisar/i.test(g.rail||''),g);
   await saveShot(gpg,'inicio-aviso-racion-faltante.png');
   const railButton=gpg.locator('.f49-critical-rail button[onclick*="openFeedGaps"]').first();
   if(await railButton.count()){
    await railButton.click();await gpg.waitForTimeout(80);
    check('inicio-aviso-consumo-abre-registros',await gpg.evaluate(()=>page==='consumos'&&activeTab==='registro'&&!!document.querySelector('#feed-gap-section')));
    await saveShot(gpg,'racion-faltante-registro.png');
   }else check('inicio-aviso-consumo-abre-registros',false);
   await gctx.close();
 }
 } finally {
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(result,null,2));
  fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,loadErrors,dialogs},null,2));
  await browser.close();server.close();
 }
 console.log(role,'screens',result.length,'checks',checks.length,'JS errors',loadErrors.length,'diagnostic/failing',checks.filter(x=>!x.passed).map(x=>x.name));
 if(result.length!==expectedViews*3*2||loadErrors.length)process.exitCode=1;
 // Comparisons (including base known failures) performed by compare.py.
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
