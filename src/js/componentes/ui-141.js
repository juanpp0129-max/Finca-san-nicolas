const paths141={
 calendar:'M4 5h16v16H4zM4 10h16M8 3v5m8-5v5M8 15h3',
 box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M8 5l9 5',
 cash:'M2 5h20v14H2zM15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0M5 12h.1m13.8 0h.1',
 plus:'M12 4v16M4 12h16',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',bin:'M3 6h18M6 6l1 15h10l1-15M9 6V3h6v3M10 10v7m4-7v7',
 list:'M5 4h14v17H5zM9 9h6m-6 4h6m-6 4h4',search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0M15 15l6 6',
 home:'M2 11L12 3l10 8M5 9v12h14V9M10 21v-7h4v7',farm:'M2 10l10-7 10 7M4 9v12h16V9M8 21v-8h8v8m-8-8 8 8m0-8-8 8M12 8v1',
 leaf:'M3 21L16 8M6 18C-1 6 14 5 21 3c-1 14-5 19-15 15z',sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 chart:'M4 3v17h17M8 16v-4m5 4V6m5 10V9',scale:'M4 6h16l2 15H2zM12 13l3-4M7 10q5-6 10 0',cart:'M2 4h3l3 12h11l3-9H6M9 20h1m7 0h1',
 user:'M16 7a4 4 0 1 0-8 0 4 4 0 1 0 8 0M4 21q1-13 16 0z',health:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',gear:'M3 7h4m4 0h10M3 17h10m4 0h4M7 4h4v6H7zM13 14h4v6h-4z',
 arrow:'M9 6l6 6-6 6',undo:'M9 4L3 10l6 6M4 10h10q7 0 7 10'};
function ico141(k){return '<svg class="i141" aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths141[k]+'"/></svg>'}
const icons141={inicio:'home',lotes:'farm',guia:'leaf',ambiente:'sun',consumos:'chart',inventario:'box',beneficio:'scale',ventas:'cart',clientes:'user',finanzas:'cash',tratamientos:'health',respaldo:'gear'};
const pesos141=n=>'$ '+Number(n).toLocaleString('de-DE',{maximumFractionDigits:0});
const linked141=m=>db.payments.filter(p=>p.purchase===m.id);
const debt141=()=>pendingPurchases().reduce((v,m)=>v+Math.round(purchaseBalance(m)*100),0)/100;
const title141=m=>['inicio','engorde'].includes(m.item)?feedName(m.item):(m.description||lotCostLabel(m.item)||m.item);
const method141=m=>({nequi:'Nequi',efectivo:'Efectivo',credito:'Crédito',heredado:'Heredado',prestado:'Prestado'})[m]||m;
function partial141(m){
 const ps=linked141(m);return m.method==='credito'&&ps.length===1&&ps[0].method==='nequi'&&!m.barter&&purchaseBalance(m)>0&&purchaseBalance(m)<=m.cost*.1&&['inicio','engorde'].includes(m.item)
}
function notice141(){
 const m=pendingPurchases().find(partial141);if(!m)return '';
 return `<button type="button" class="tip141" onclick="show141(this)" data-key="${safe(m.id)}">${ico141('cash')}<span><b>Revisar pago de alimento</b><small>${safe(title141(m))} · ${displayDate(m.date)}<br>Quedan ${pesos141(purchaseBalance(m))} por justificar</small></span>${ico141('arrow')}</button>`
}
async function show141(b){
 const key=b.dataset.key;await goTab('finanzas','obligaciones');
 const card=[...document.querySelectorAll('.buy141')].find(e=>e.dataset.key===key);
 if(card){card.open=true;card.scrollIntoView({block:'start'})}
}
function action141(icon,text,act,k,key,cls=''){
 return `<button class="act141 ${cls}" type="button" data-kind="${k}" data-key="${safe(key)}" onclick="${act}">${ico141(icon)}${safe(text)}</button>`
}
function row141(icon,t,v){return `<div class="r141">${ico141(icon)}<span>${t}</span><b>${safe(v)}</b></div>`}
function card141(m){
 const ps=linked141(m), bal=purchaseBalance(m), special=['prestado','heredado'].includes(m.method);
 const state=special?method141(m.method):!m.cost?'Revisar valor':bal>0?(bal<m.cost?'Abono parcial':'Por pagar'):'Pagado';
 const q=['inicio','engorde'].includes(m.item)?feedWeight(m.qty):num(m.qty)+' '+(m.supplyUnit||'unid.');
 const details=[m.supplier,m.description!==title141(m)?m.description:'',...(m.allocations||[]).map(a=>lot(a.lot)?.name)].filter(Boolean).join(' · ');
 return `<div class="f51-purchase"><details class="buy141 f49-purchase" data-key="${safe(m.id)}"><summary><div class="f49-purchase-heading"><strong>${safe(title141(m))}</strong><span class="badge141 ${state==='Pagado'?'f48-state-ok':m.method==='heredado'?'f48-state-neutral':m.method==='prestado'?'f48-state-info':'f48-state-warn'}">${state}</span></div><div class="f49-purchase-meta"><small>${ico141('calendar')}${displayDate(m.date)}</small><small>${ico141('box')}${safe(q)}</small></div><div class="bar141 f49-purchase-total"><b>${bal>0?'Pendiente '+pesos141(bal):pesos141(m.cost)}</b><span class="f49-purchase-expand">Ver ficha ${ico141('arrow')}</span></div></summary>
 <div class="body141">${details?'<p>'+safe(details)+'</p>':''}
 ${row141('cash','Valor total',pesos141(m.cost))}
 ${m.barter?row141('box','Canje',pesos141(m.barter)):''}
 ${ps.length?row141('cash','Total pagado',pesos141(ps.reduce((n,p)=>n+p.amount,0))):''}${ps.map(p=>row141('cash',method141(p.method)+' · '+displayDate(p.date),pesos141(p.amount))+(p.rounding?row141('list','Aplicado',pesos141(p.applied)):'')).join('')}
 ${!special?row141('list','Pendiente',pesos141(bal)):''}
 ${!special&&m.cost>0?`<progress aria-label="Valor cubierto" value="${Math.max(0,m.cost-bal)}" max="${m.cost}"></progress>`:''}
 ${partial141(m)?'<p class="ex141">Si ya pagaste el total por Nequi, corrige el pago original. Si es una deuda real, registra el abono solo cuando pagues.</p>'+action141('cash','Revisar pago completo','complete141(this)','payment',ps[0].id,'go141'):''}
 ${ps.map(p=>action141('cash','Modificar pago'+(ps.length>1?' · '+displayDate(p.date)+' · '+pesos141(p.amount):''),'openEdit(this)','payment',p.id)).join('')}
 ${action141('list','Ver historial','history141(this)','move',m.id)}
 ${action141('bin','Anular compra equivocada','void141(this.dataset.key)','move',m.id,'del141')}
 <div class="slot141"></div></div></details><div class="f51-purchase-actions">${action141('edit','Modificar compra','openEdit(this)','move',m.id)}${bal>0?action141('plus','Registrar abono','pay141(this)','move',m.id).replace('<button ','<button data-f51-cta="payment" '): ''}</div></div>`
}
async function pay141(b){
 const key=b.dataset.key;if(!(await goTab('finanzas','obligaciones')))return;
 const f=document.querySelector('form[data-action="pago-compra"]');
 if(!f||!Array.from(f.elements.purchase.options).some(o=>o.value===key))return;
 if(f.dataset.dirty==='1'){f.reset();delete f.dataset.dirty;f.querySelectorAll('input[data-cop]').forEach(i=>i.dispatchEvent(new Event('input')))}
 f.elements.purchase.value=key;f.elements.purchase.dispatchEvent(new Event('change',{bubbles:true}));f51RevealForm(f,'amount');
}

function backup141(){
 const data=JSON.stringify(db),key=KEY+'_before141';
 if(loadError136)throw Error('Datos protegidos. Revisa el respaldo.');
 try{localStorage.setItem(key,data);if(localStorage.getItem(key)!==data)throw Error()}catch{throw Error('Falta espacio para la copia de seguridad. No se guardó la corrección.')}
}
function previous141(){
 const raw=localStorage.getItem(KEY+'_before141');if(!raw)return;
 const data=JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:JSON.parse(raw)});
 if(window.FincaAndroid)return FincaAndroid.exportFile('antes-de-corregir-'+date()+'.json','application/json',data);
 const a=document.createElement('a');a.download='antes-de-corregir.json';a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}
function finish141(msg){render();toast141(msg)}
function toast141(msg){const t=document.getElementById('toast141');if(!t)return;t.textContent=msg;t.hidden=false;clearTimeout(t.timer);t.timer=setTimeout(()=>t.hidden=true,2100)}
async function complete141(b){
 if(!(await leaveEditor()))return;
 try{
 const p=getEdit('payment',b.dataset.key),m=p&&getEdit('move',p.purchase);
 if(!m||!partial141(m))throw Error('El pago cambió o ya fue corregido.');
 const diff=purchaseBalance(m);
 if(!(await p2Confirmar154([title141(m)+' · '+displayDate(m.date),'Pago de Nequi del '+displayDate(p.date),pesos141(p.amount)+' → '+pesos141(m.cost),'Saldo de la compra → $ 0','Obligaciones '+pesos141(debt141())+' → '+pesos141(debt141()-diff),'Saldo contable de Nequi '+pesos141(nequi())+' → '+pesos141(nequi()-diff),'Solo modifica el registro. No envía dinero.','¿Confirmas que pagaste el total en ese mismo pago?'].join('\n'))))return;
 backup141();applyEdit('payment',p.id,{method:p.method,date:p.date,amount:String(m.cost),reason141:'Corrección del pago completo confirmado'});finish141('Pago corregido · Obligaciones '+pesos141(debt141()))
 }catch(e){alert(e.message)}
}
async function void141(key){
 if(!(await leaveEditor()))return;
 try{
 const m=getEdit('move',key);if(!m||m.type!=='compra')throw Error('La compra ya no está disponible.');
 const ps=linked141(m),refs=[];
 cashLocked(m.date);ps.forEach(p=>cashLocked(p.date));
 if(m.barter||db.exchanges.some(x=>x.purchase===key))refs.push('Canje vinculado · revisa Comercial → Canjes.');
 if(m.packageInfo?.opened?.length)refs.push('Bulto abierto · revisa Inventario → Existencias.');
 if(m.supplyUses?.length)refs.push('Insumo usado · revisa los usos en Compras y gastos.');
 if(m.equipmentAllocations?.length)refs.push('Equipo distribuido · revisa los costos asignados.');
 if(refs.length)throw Error(refs.join('\n')+'\nSi solo falló el importe, modifica el pago o la compra.');
 const before=structuredClone(db),next=structuredClone(db);
 next.moves=next.moves.filter(x=>x.id!==key);next.payments=next.payments.filter(x=>x.purchase!==key);
 try{db=next;validateMovementChanges(before,next)}finally{db=before}
 const lines=[title141(m)+' · '+displayDate(m.date),'Costo '+pesos141(m.cost)+' · Cantidad '+num(m.qty),'Obligaciones '+pesos141(debt141())+' → '+pesos141(debt141()-purchaseBalance(m))];
 if(['inicio','engorde','bolsa_grande','bolsa_visceras'].includes(m.item))lines.push('Existencias '+num(stock(m.item))+' → '+num(stock(m.item)-m.qty)+(['inicio','engorde'].includes(m.item)?' kg':' unidades'));
 for(const a of m.allocations||[])lines.push((lot(a.lot)?.name||'Lote')+' · retirar '+pesos141(a.cents/100));
 for(const method of ['nequi','efectivo']){
 const sum=ps.filter(p=>p.method===method).reduce((n,p)=>n+p.amount,0),old=method==='nequi'?nequi():cash();
 if(sum)lines.push(method141(method)+' '+pesos141(old)+' → '+pesos141(old+sum))}
 if(ps.length&&!(await p2Confirmar154('También se anularían estos pagos registrados:\n'+ps.map(p=>displayDate(p.date)+' · '+method141(p.method)+' '+pesos141(p.amount)).join('\n')+'\nSi hubo un pago real, cancela. ¿Confirmas que TODOS estos pagos son registros equivocados?')))return;
 const reason=(await p2Confirmar154('Motivo de la anulación de '+title141(m)));if(reason===null)return;
 if(!reason.trim())throw Error('Escribe el motivo de la anulación.');
 if(!(await p2Confirmar154(lines.join('\n')+'\n¿Anular la compra'+(ps.length?' y sus pagos':'')+' y guardar el historial?')))return;
 backup141();
 (next.correctionLog??=[]).push({kind:'reversal',collection:'move',key,at:new Date().toISOString(),reason:reason.trim(),before:structuredClone(m),removedPayments:structuredClone(ps)});
 db=next;try{txCommit136()}catch(e){db=before;throw e}
 finish141('Compra anulada · Obligaciones '+pesos141(debt141()))
 }catch(e){alert(e.message)}
}

function journal141(key){
 const describe=r=>r?[r.description||r.note||r.name||r.item||'',r.date?displayDate(r.date):'',method141(r.method),r.qty!=null?'Cantidad '+num(r.qty):'',(r.amount??r.cost??r.total)!=null?pesos141(r.amount??r.cost??r.total):''].filter(Boolean).join(' · '):'Sin registro';
 return (db.correctionLog||[]).slice().reverse().filter(c=>!key||c.key===key||c.before?.purchase===key||c.after?.purchase===key||c.linkedChanges?.some(x=>x.id===key)).map(c=>'<article class="hist141"><b>'+safe(({payment:'Pago',move:'Movimiento',reversal:'Anulación',sale:'Venta',lot:'Lote'})[c.kind]||'Corrección')+' · '+safe(new Date(c.at).toLocaleString('es-CO'))+'</b><p>'+safe(c.reason||'')+'</p>Antes · '+safe(describe(c.before))+'<br>Después · '+safe(describe(c.after))+(c.removedPayments||[]).map(p=>'<br>Pago anulado · '+safe(describe(p))).join('')+(c.linkedChanges||[]).filter(x=>x.collection==='payments'&&x.id!==c.key).map(x=>'<br>Pago · '+safe(describe(x.before)+' → '+describe(x.after))).join('')+'</article>').join('')||'Sin correcciones registradas.'
}
function history141(b){const slot=b.closest('.buy141').querySelector('.slot141');slot.innerHTML=slot.innerHTML?'':journal141(b.dataset.key);b.innerHTML=ico141('list')+(slot.innerHTML?'Ocultar historial':'Ver historial')}
function search141(all=true){return `<details class="find141" ontoggle="if(this.open)filter141(this)"><summary>${ico141('search')}${all?'Buscar en la finca':'Buscar compras y pagos'}</summary><div class="filters141"><label>Nombre, producto o valor<input type="search" placeholder="Ej. Engorde" oninput="filter141(this)"></label><label>Fecha del registro<input type="date" onchange="filter141(this)"></label>${page==='inicio'?'<label>Lote de búsqueda<select onchange="filter141(this)"><option value="">Todos</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'">'+safe(l.name)+'</option>').join('')+'</select></label>':'<input type="hidden" value="'+safe(f50Selected())+'">'+f51Scope(f50Selected()?'lot':'global',f50Selected()?'Búsqueda del lote consultado':'Búsqueda general de la finca')}<label>Estado<select onchange="filter141(this)"><option value="">${all?'Todos los registros':'Todas las compras'}</option><option value="due">Compras pendientes</option><option value="ok">Compras pagadas</option></select></label></div><div class="hits141"></div></details>`}
async function filter141(t){
 const d=t.closest('details');if(d.querySelector('.edit-form[data-dirty="1"]')&&!(await leaveEditor()))return;const [q,day,l,s]=d.querySelectorAll('.filters141 input,.filters141 select'),norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),hits=[];
 for(const [group,label] of Object.entries({moves:'Movimiento',payments:'Pago',sales:'Venta',clients:'Cliente',lots:'Lote',treatments:'Tratamiento',birds:'Beneficio',reservations:'Reserva'})){
 for(const r of [...(db[group]||[])].reverse()){
 const buy=group==='moves'&&r.type==='compra',m=buy?r:db.moves.find(x=>x.id===r.purchase),dt=r.date||r.arrival||r.arrivalDate||r.start;
 if((s.value||page!=='inicio')&&!buy||s.value==='due'&&purchaseBalance(r)<=0||s.value==='ok'&&(!r.cost||purchaseBalance(r)>0||['heredado','prestado'].includes(r.method))||day.value&&day.value!==dt)continue;
 const ids=[r.id,r.lot,r.originLot,m?.originLot,...(m?.allocations||[]).map(a=>a.lot)];
 if(l.value&&!ids.includes(l.value))continue;
 const value=r.cost??r.amount??r.total;
 const info=[buy?'Compra':label,r.name,r.description,r.note,r.item,r.type,r.supplier,db.clients.find(c=>c.id===r.client)?.name,dt&&displayDate(dt),method141(r.method),value!=null?pesos141(value):'',...ids.map(i=>i&&lot(i)?.name)].filter(Boolean).join(' · ');
 if(!norm(info+' '+(value??'')+' '+(m?title141(m):'')).replace(/(\d)\.(?=\d{3})/g,'$1').includes(norm(q.value.trim()).replace(/(\d)\.(?=\d{3})/g,'$1')))continue;
 hits.push(buy?card141(r):'<div class="hist141">'+safe(info)+'</div>')
 }}
 d.querySelector('.hits141').innerHTML='<p>'+hits.length+' resultados</p>'+hits.join('')
}
function moneyInput141(i){return i.dataset?.cop?parsePurchaseCost(i.value||'0'):Number(i.value)}
function normalize141(f,v){
 if(!f.querySelectorAll)return v;
 for(const i of f.querySelectorAll('input[data-cop]')){
 if(i.disabled||!i.value||!(i.name in v))continue;
 const n=moneyInput141(i);
 if(i.min!==''&&n<Number(i.min)||i.max!==''&&n>Number(i.max))throw Error('Valor fuera del rango permitido.');
 if(i.step&&i.step!=='any'&&Math.abs((n-Number(i.min||0))/Number(i.step)-Math.round((n-Number(i.min||0))/Number(i.step)))>1e-6)throw Error('Revisa los decimales del valor.');
 v[i.name]=String(n)
 }return v
}
let dateHintSeq144=0;
function enhance141(root){
 for(const i of root.querySelectorAll('input[type=date]')){
  i.lang='es-CO';
  if(i.closest('.date144-control'))continue;
  const wrap=document.createElement('span');wrap.className='date144-control';
  const hint=document.createElement('small');hint.className='hint141 date144';hint.id='date-format-'+(++dateHintSeq144);
  i.before(wrap);wrap.append(i,hint);
  const describedBy=i.getAttribute('aria-describedby');i.setAttribute('aria-describedby',[describedBy,hint.id].filter(Boolean).join(' '));
  const sync=()=>{hint.textContent=i.value?displayDate(i.value):'DD/MM/AAAA'};
  i.addEventListener('input',sync);i.addEventListener('change',sync);sync();
 }

 for(const i of root.querySelectorAll('form input[name=description],form input[name=name],form input[name=supplier]')){
 if(i.dataset.textHint14610)continue;i.dataset.textHint14610='1';
 const hint=document.createElement('small');hint.className='hint141';i.after(hint);
 const sync=()=>{hint.textContent=i.value;hint.hidden=i.value.length<22};i.addEventListener('input',sync);sync()
 }
 for(const i of root.querySelectorAll('form[data-action] input,.edit-form input')){
 if(!['price','cost','amount','cash','nequi','paid','unitCost'].includes(i.name)||!['number','text'].includes(i.type)||i.dataset.done)continue;
 i.dataset.done='1';
 if(i.type==='number'){
 const val=i.value;i.type='text';i.inputMode='decimal';i.dataset.cop='1';if(val)i.value=Number(val).toLocaleString('de-DE',{maximumFractionDigits:2})
 }
 const out=document.createElement('small');out.className='hint141';i.after(out);
 const sync=()=>{out.hidden=i.disabled||!i.value;try{const n=parsePurchaseCost(i.value||'0');out.textContent=pesos141(n)+' COP';if(document.activeElement!==i&&i.value&&!i.disabled)i.value=n.toLocaleString('de-DE',{maximumFractionDigits:2})}catch{out.textContent='Usa puntos para miles y coma para centavos.'}};
 i.addEventListener('input',sync);i.addEventListener('blur',sync);sync()
 }
 for(const el of root.querySelectorAll('select')){
 if(el.dataset.selectHint14610)continue;el.dataset.selectHint14610='1';
 if(el.multiple||el.size>1)continue;
 const shell=document.createElement('span');shell.className='f48-select-shell';
 const hint=document.createElement('span');hint.className='f48-select-hint f48-select-value';hint.setAttribute('aria-hidden','true');
 el.before(shell);shell.append(el,hint);
 const sync=()=>{const t=el.selectedOptions[0]?.textContent||'';if(hint.textContent!==t)hint.textContent=t};
 el.addEventListener('change',sync);el.addEventListener('input',sync);el._f48Hint=sync;sync();
 new MutationObserver(sync).observe(el,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['selected','label']})
 }
 for(const label of root.querySelectorAll('label')){
 if(label.htmlFor||label.querySelector('input,select,textarea'))continue;
 const sibling=label.nextElementSibling,control=sibling?.matches('input:not([type=hidden]),select,textarea')?sibling:sibling?.querySelector('input:not([type=hidden]),select,textarea');
 if(!control||control.labels?.length)continue;if(!control.id)control.id='f48-field-'+(++dateHintSeq144);label.htmlFor=control.id;
 }
}
function syncSelects148(root=document){root.querySelectorAll('select[data-select-hint14610]').forEach(el=>el._f48Hint?.())}
for(const event of ['input','change','focusin','reset'])document.addEventListener(event,e=>{if(e.target.closest?.('form,dialog,#view'))queueMicrotask(()=>syncSelects148(e.target.closest('form')||document))});
