const { chromium }=require('playwright');
const fs=require('fs');const path=require('path');const http=require('http');const fixture=require('./fixture.cjs');
(async()=>{
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox','--disable-dev-shm-usage']});
const dir=process.argv[2]||'base/assets';const out=process.argv[3]||'audit';fs.mkdirSync(out,{recursive:true});
const result=[];const root=path.resolve(dir);const server=http.createServer((req,res)=>{const file=path.resolve(root,decodeURIComponent(req.url.split('?')[0]).replace(/^\//,''));if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);return res.end()}res.setHeader('Content-Type',({'.html':'text/html','.js':'application/javascript','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'})[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file))});await new Promise(r=>server.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+server.address().port+'/';
for(const width of [320,360,412]){
const ctx=await browser.newContext({viewport:{width,height:850},timezoneId:'America/Bogota',isMobile:true,deviceScaleFactor:1,hasTouch:true,locale:'es-CO',serviceWorkers:'block'});
const {base,now}=fixture('2026-12-22',true,false);base.lots[1].name='Lote de prueba B con nombre largo para validar lectura';base.clients=[{id:'C-DEMO',name:'Cliente ficticio con nombre y apellidos muy largos',phone:'0000000000'}];base.openingCash=1234567;base.openingNequi=2345678;
await ctx.addInitScript(({base,now})=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(base));const RealDate=Date;class FixedDate extends RealDate{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}window.Date=FixedDate;},{base,now});
await ctx.route('**/*',route=>route.request().url().startsWith(url)?route.continue():route.abort());
const pg=await ctx.newPage();const errors=[];pg.on('pageerror',e=>errors.push(e.message));pg.on('dialog',d=>d.dismiss());await pg.goto(url+'index.html');await pg.waitForSelector('.dash-shell');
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
fs.writeFileSync(out+'/results.json',JSON.stringify(result,null,2));console.log('total',result.length,'issues',result.reduce((a,r)=>a+r.issues.length,0));await browser.close();server.close();
})().catch(e=>{console.error(e);process.exit(1)});
