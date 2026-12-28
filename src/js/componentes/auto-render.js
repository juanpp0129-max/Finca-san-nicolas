function preview141(f,kind,r){
 if(!(kind==='payment'&&r.purchase||kind==='move'&&r.type==='compra'))return;
 const panel=document.createElement('div');panel.className='ex141';f.querySelector('.edit-actions').before(panel);
 const update=()=>{try{
 const v=normalize141(f,Object.fromEntries(new FormData(f))),m=kind==='move'?r:getEdit('move',r.purchase);
 if(kind==='move'){
 const original=db,old=[debt141(),nequi(),cash()];
 try{db=structuredClone(original);const updated=getEdit('move',m.id);editMove(updated,v);
 const lines=[title141(updated),'Costo '+pesos141(m.cost)+' → '+pesos141(updated.cost),'Pendiente '+pesos141(purchaseBalance(updated))];
 [debt141(),nequi(),cash()].forEach((n,i)=>{if(n!==old[i])lines.push(['Obligaciones','Nequi','Efectivo'][i]+' '+pesos141(old[i])+' → '+pesos141(n))});
 if(v.payment135==='credito'&&original.payments.some(p=>p.purchase===m.id))lines.push('Se retirará el pago registrado. Confirma solo si ese pago nunca ocurrió.');
 panel.textContent=lines.join('\n')
 }finally{db=original}return}
 const limit=purchaseBalance(m)+(r.applied??r.amount),p=paymentAmount(v.amount,limit,v.method);
 panel.textContent=[title141(m),'Pago '+pesos141(r.amount)+' → '+pesos141(p.amount),'Pendiente '+pesos141(limit-p.applied),'Obligaciones '+pesos141(debt141()+limit-p.applied-purchaseBalance(m)),...['nequi','efectivo'].filter(k=>[v.method,r.method].includes(k)).map(k=>method141(k)+' '+pesos141((k==='nequi'?nequi():cash())+(k===r.method?r.amount:0)-(k===v.method?p.amount:0)))].join('\n')
 }catch(e){panel.textContent=e.message}};
 f.addEventListener('input',update);f.addEventListener('change',update);update()
}

let autoPending148=false,autoRetry148=0,lastInput148=0,pointerBusy148=false;
function canAutoRender148(){
 if(document.hidden||pointerBusy148||document.body.classList.contains('menu-open')||document.querySelector('form[data-dirty="1"],.inline-edit,.find141[open],dialog[open]'))return false;
 const el=document.activeElement;if(el&&el!==document.body&&el.closest('input,select,textarea,[contenteditable]'))return false;
 if(window.getSelection?.()?.toString()||performance.now()-lastInput148<1500)return false;
 return true;
}
function stableKey148(el){return [el.tagName,el.getAttribute('name')||'',el.getAttribute('onclick')||'',el.getAttribute('data-key')||'',el.getAttribute('data-lot')||'',el.querySelector(':scope > h2,:scope > summary,:scope > b,:scope > span')?.textContent||el.textContent].join('|')}
function snapshot148(view,selector,filter=()=>true){
 const seen=new Map(),rows=[];for(const el of view.querySelectorAll(selector)){const key=stableKey148(el),n=seen.get(key)||0;seen.set(key,n+1);if(filter(el))rows.push({key,n,el})}return rows;
}
function restoreAutoView148(){
 const view=document.getElementById('view');if(!view)return render();
 const open=snapshot148(view,'details',el=>el.open);
 const tables=[...view.querySelectorAll('.tablewrap')].map(el=>[el.scrollLeft,el.scrollTop]);
 const active=document.activeElement,focus=snapshot148(view,'button,summary,a[href]',el=>el===active)[0];
 const bars=document.querySelectorAll('.app-topbar');let top=8;for(const e of bars){const r=e.getBoundingClientRect();if(r.top<=0&&r.bottom>0)top=Math.max(top,r.bottom+6)}
 const anchorEl=document.elementFromPoint(Math.max(2,innerWidth/2),Math.min(innerHeight-8,top))?.closest('.meal-row,.record-card,.dash-alert,.module-card,.card,section');
 const anchor=anchorEl&&snapshot148(view,'.meal-row,.record-card,.dash-alert,.module-card,.card,section',el=>el===anchorEl)[0];
 const pos=anchor?.el.getBoundingClientRect().top,scroll=window.scrollY;
 render();
 const find=(rows,row)=>row&&rows.find(x=>x.key===row.key&&x.n===row.n)?.el;
 const details=snapshot148(view,'details');for(const old of open){const el=find(details,old);if(el)el.open=true}
 const freshFocus=find(snapshot148(view,'button,summary,a[href]'),focus);freshFocus?.focus({preventScroll:true});
 [...view.querySelectorAll('.tablewrap')].forEach((el,i)=>{if(tables[i]){el.scrollLeft=tables[i][0];el.scrollTop=tables[i][1]}});
 const freshAnchor=find(snapshot148(view,'.meal-row,.record-card,.dash-alert,.module-card,.card,section'),anchor);
 window.scrollTo({top:freshAnchor?window.scrollY+freshAnchor.getBoundingClientRect().top-pos:scroll,behavior:'instant'});
}
function flushAuto148(){
 autoRetry148=0;if(!autoPending148||!canAutoRender148())return;
 autoPending148=false;restoreAutoView148();
}
function scheduleAuto148(){
 if(!autoPending148)return;clearTimeout(autoRetry148);autoRetry148=setTimeout(flushAuto148,1550);
}
function requestAuto148(){autoPending148=true;if(canAutoRender148())flushAuto148();else scheduleAuto148()}