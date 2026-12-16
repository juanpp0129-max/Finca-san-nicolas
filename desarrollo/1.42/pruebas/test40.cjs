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
const birds="db.lots=[{id:'L',birth:'2026-11-10',arrival:'2026-11-15',initial:1,corral:'1'}];db.moves=[{id:'BENE',type:'beneficio',lot:'L',qty:1,date:'2026-12-09',operation:'OP'}];for(const item of ['bolsa_grande','bolsa_visceras'])db.moves.push({id:'P'+item,type:'compra',item,qty:2,date:'2026-12-08',cost:100,method:'credito'},{id:'U'+item,type:'uso',item,operation:'OP',qty:1,date:'2026-12-09'});db.birds=[{id:'B',code:'P-0001',lot:'L',date:'2026-12-09',grams:1000,weight:2,sold:false,benefitOperation:'OP'}];";
const sales="db.birds[0].sold=true;db.sales=[{id:'S',birds:['B'],date:'2026-12-10',unit:'lb',price:7000,total:14000,method:'credito',shippedGrams:1000}];";
const treatment="db.treatments=[{id:'T',lot:'L',product:'Prueba',instruction:'Ejemplo',start:'2026-12-07',end:'2026-12-08',duration:2,dose:1,labelLiters:1,drinkLiters:1,amount:1,unit:'g',withdrawalDays:5}]";
(async()=>{
function pass(name,t){assert.ok(t,name);console.log('PASS',name)}
init(birds+treatment);
pass('Retiro visible tras finalizar',run("viewTratamientos().includes('Vigente hasta 13/12/2026')&&viewTratamientos().includes('Finalizada')"));
pass('Sin fecha no se indica fin de retiro', run("withdrawalLabel140({}).includes('sin registrar')"));
let data=JSON.parse(storage.getItem(key));init(L+P);let before=storage.getItem(key);ctx.ev={target:{files:[{text:async()=>JSON.stringify({format:'avicola_v3',data})}]}};
await run('importData(ev)');untouched(before);pass('Importación incompatible rechazada',alerts.join(' ').includes('retiro'));
init(birds);before=storage.getItem(key);rejects(treatment+';txCommit136()',/retiro/);untouched(before);pass('Tratamiento incompatible bloqueado',true)
init(birds+treatment+";db.treatments[0].withdrawalDays=0");run('txRestoreCheck136(db)');pass('Beneficio día posterior con retiro 0',true);
init(birds+"db.lots[0].initial=2;");pass('Beneficio parcial',run("lotProduction('L').partial===true"));
init(L);pass('Crianza sin beneficio',run("lotProduction('L').growing&&!lotProduction('L').partial"));
init(birds);rejects("db.moves.pop();txCommit136()",/Bolsas/);pass('Validación de bolsas',true);
})()
