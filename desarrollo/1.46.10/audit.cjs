const { chromium }=require('playwright');
const fs=require('fs');const path=require('path');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const dir=process.argv[2]||'base/assets';const out=process.argv[3]||'audit';fs.mkdirSync(out,{recursive:true});
const result=[];
for(const width of [320,360,412]){
const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/Bogota',isMobile:true,deviceScaleFactor:1,hasTouch:true});
await ctx.route('**/*',route=>/^(file:|data:|blob:)/.test(route.request().url())?route.continue():route.abort());
const pg=await ctx.newPage();await pg.clock.install({time:new Date('2026-12-22T11:33:00Z')});
const errors=[];pg.on('pageerror',e=>errors.push(e.message));pg.on('dialog',d=>d.dismiss());
await pg.goto('file://'+path.resolve(dir,'index.html'));await pg.waitForTimeout(250);
await pg.evaluate(()=>{db.lots=[{id:'test1',name:'Lote de prueba 1',birth:'2026-11-10',arrival:'2026-11-15',arrivalTime:'11:00',arrivalAge:5,initial:39,corral:'1',target:42},{id:'test2',name:'Lote de prueba 2 con nombre largo para validar lectura',birth:'2026-11-28',arrival:'2026-12-03',arrivalTime:'11:00',arrivalAge:5,initial:40,corral:'2',target:42}];db.clients=[{id:'c1',name:'Cliente ficticio con nombre y apellidos muy largos',phone:'3000000000'}];db.moves=[{id:'p1',type:'compra',item:'inicio',date:'2026-12-03',qty:40,cost:95000,method:'credito',supplier:'Distribuidor de prueba con nombre largo'},{id:'p2',type:'compra',item:'engorde',date:'2026-12-03',qty:40,cost:99000,method:'credito'}];db.openingCash=1234567;db.openingNequi=2345678;render()});
const routes=await pg.evaluate(()=>pages.map(x=>x[0]));
for(const route of routes){
await pg.evaluate(r=>{page=r;activeTab='';render()},route);
const tabs=await pg.locator('.module-tabs button').evaluateAll(els=>els.map(e=>e.getAttribute('onclick')?.match(/goTab\('[^']*','([^']*)'\)/)?.[1]).filter(Boolean));
for(const tab of tabs.length?tabs:['']){
await pg.evaluate(([r,t])=>{page=r;activeTab=t;render();document.querySelectorAll('#view details').forEach(d=>d.open=true);window.scrollTo(0,0)},[route,tab]);
await pg.waitForTimeout(50);
const data=await pg.evaluate(()=>{let view=document.querySelector('#view');let issues=[];for(const el of view.querySelectorAll('*')){
const r=el.getBoundingClientRect(),c=getComputedStyle(el);if(!r.width||!r.height||c.visibility==='hidden'||c.display==='none'||el.closest('.tablewrap,table,svg,canvas'))continue;
if(r.right>innerWidth+2||r.left< -2)issues.push({type:'horizontal',tag:el.tagName,cls:el.className.toString().slice(0,100),text:(el.innerText||'').slice(0,95),right:Math.round(r.right)});
if(['INPUT','SELECT','TEXTAREA'].includes(el.tagName))continue;
if(el.childElementCount===0&&el.innerText?.trim()&&el.scrollWidth>el.clientWidth+2&&['hidden','clip'].includes(c.overflowX))issues.push({type:'clipped',tag:el.tagName,cls:el.className,text:el.innerText.slice(0,95)});
if(el.tagName==='BUTTON'&&r.height<35)issues.push({type:'small-button',cls:el.className,text:el.innerText.slice(0,60),height:Math.round(r.height)});
}
return {forms:view.querySelectorAll('form').length,fields:view.querySelectorAll('input,select,textarea').length,details:view.querySelectorAll('details').length,issues:issues.slice(0,60),rootOverflow:document.documentElement.scrollWidth>innerWidth+1};});
result.push({width,route,tab,...data});if(width===360)await pg.screenshot({path:out+'/'+route+'-'+(tab||'main')+'.png',fullPage:false});
}
}
console.log(width,'views',result.filter(r=>r.width===width).length,'errors',errors);if(errors.length)throw Error(errors.join('; '));await ctx.close();
}
fs.writeFileSync(out+'/results.json',JSON.stringify(result,null,2));console.log('total',result.length,'issues',result.reduce((a,r)=>a+r.issues.length,0));await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
