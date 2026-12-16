/* Pruebas de aceptación con datos sintéticos, sin datos reales. */
const fs=require('fs'),vm=require('vm'),crypto=require('crypto'),assert=require('node:assert/strict'),path=require('path');
const p=process.argv[2]||path.join(__dirname,'assets/index.html');
const html=fs.readFileSync(p,'utf8'),js=html.match(/<script>\s*([\s\S]*?)<\/script>/)[1].split("window.addEventListener('popstate',onHistoryBack);")[0];
const now=Date.parse('2026-12-10T17:49:00Z');class FixedDate extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
const store=new Map(),alerts=[];let failWrite=false;const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(failWrite&&k==='avicola_san_nicolas_v1')throw Error('QUOTA_TEST');store.set(k,v)},removeItem:k=>store.delete(k)};
const ctx=vm.createContext({Date:FixedDate,Intl,structuredClone,crypto:crypto.webcrypto,TextEncoder,TextDecoder,atob,btoa,localStorage:storage,document:{addEventListener(){},querySelector(){return null}},window:{},alert:x=>alerts.push(String(x)),confirm:()=>true,FormData:class{constructor(f){return Object.entries(f.values)}},console});
vm.runInContext(fs.readFileSync(path.join(path.dirname(p),'abastecimiento.js'),'utf8'),ctx);vm.runInContext(js,ctx);const run=x=>vm.runInContext(x,ctx);run('render=()=>{}');
const tests=[];const key='avicola_san_nicolas_v1';function json(x){return JSON.parse(JSON.stringify(x))}function init(expr=''){store.clear();alerts.length=0;failWrite=false;run('db=structuredClone(defaults);'+expr);storage.setItem(key,run('JSON.stringify(db)'));}
function check(name,fn){try{fn();tests.push({name,status:'PASS'})}catch(e){tests.push({name,status:'FAIL',error:e.message})}}
function rejects(expr,pattern){assert.throws(()=>run(expr),pattern)}function untouched(before){assert.equal(storage.getItem(key),before);assert.equal(run('JSON.stringify(db)'),before)}
const L="db.lots=[{id:'L',name:'Lote sintético',birth:'2026-12-05',arrival:'2026-12-10',arrivalTime:'05:00',initial:40,corral:'1',target:42}];";
const P="db.moves.push({id:'P',type:'compra',item:'inicio',qty:40,cost:95000,method:'credito',date:'2026-12-10',receivedAt:'2026-12-10T10:00:00Z'});";
const M="db.moves.push({id:'M',type:'alimentacion',item:'inicio',lot:'L',date:'2026-12-10',qty:1,mealRecords:{0:{hour:6,grams:1000,item:'inicio',scheduledAt:'2026-12-10T11:00:00Z'}}});";
const closed="db.approvedClosings=[{id:'C',date:'2026-12-09',reference:'C',parts:[100,35,35,20,10]}];";
const birds="db.lots=[{id:'L',birth:'2026-11-10',arrival:'2026-11-15',initial:1,corral:'1'}];db.moves=[{id:'BENE',type:'beneficio',lot:'L',qty:1,date:'2026-12-09',operation:'OP'}];db.birds=[{id:'B',code:'P-0001',lot:'L',date:'2026-12-09',grams:1000,weight:2,sold:false,benefitOperation:'OP'}];";
const sales="db.birds[0].sold=true;db.sales=[{id:'S',birds:['B'],date:'2026-12-10',unit:'lb',price:7000,total:14000,method:'credito',shippedGrams:1000}];";
(async()=>{
const load=async data=>{ctx.ev={target:{files:[{text:async()=>JSON.stringify({format:'avicola_v3',data})}]}};await run('importData(ev)')};
for(const mode of ['empty','closed','cancel','edit','damaged','quota','write','existing']){
 init(L+P+closed);const target=JSON.parse(storage.getItem(key));init(mode==='empty'?'':mode==='existing'?L+closed:L+P);let initial=storage.getItem(key);
 ctx.confirm=()=>true;const set=storage.setItem;
 if(mode==='quota')storage.setItem=(k,v)=>{if(k.endsWith('_proof138'))throw Error('quota');set(k,v)};
 await load(target);storage.setItem=set;
 if(mode==='quota'){untouched(initial);assert(!storage.getItem(key+'_undo137'));console.log(mode,'PASS');continue}
 assert.equal(JSON.parse(storage.getItem(key)).approvedClosings.length,1);
 if(mode==='edit')run("db.clients.push({id:'ABC',name:'Ana'});save()");
 if(mode==='damaged')storage.setItem(key+'_undo137','{}');
 if(mode==='cancel')ctx.confirm=()=>false;
 if(mode==='write')failWrite=true;
 const current=storage.getItem(key);await run('recover137()');
 untouched(['empty','closed','existing'].includes(mode)?initial:current);
 console.log(mode,'PASS');
}
init(L+P+closed);const before=storage.getItem(key);let bad=JSON.parse(before);bad.approvedClosings=[];await load(bad);untouched(before);console.log('closed import protection PASS')
})();
