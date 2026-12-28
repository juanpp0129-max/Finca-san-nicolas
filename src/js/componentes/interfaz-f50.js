let f50ContextLot='', f50Histories={};

// 1.51: task navigation and explicit consultation scope.
function f51Scope(kind,text=''){
 const caption=text||(kind==='lot'&&f50Selected()?'Lote · '+(lot(f50Selected())?.name||''):'Finca · total general');
 return '<p class="f51-scope" data-f51-scope="'+kind+'">'+safe(caption)+'</p>';
}
function f51Action(label,action,cta='',secondary=false){
 return '<button type="button" class="btn'+(secondary?' secondary':'')+'"'+(cta?' data-f51-cta="'+cta+'"':'')+' onclick="'+action.replace(/"/g,'&quot;')+'">'+safe(label)+'</button>';
}
function f51Task(actions){return '<div class="f51-primary-actions">'+actions.join('')+'</div>';}
function f51RevealForm(form,control){
 if(!form)return false;
 for(let el=form.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true;
 form.scrollIntoView?.({block:'start'});
 if(control)form.elements.namedItem(control)?.focus({preventScroll:true});
 return true;
}
async function f51RecordAbono(btn){
 const key=btn.dataset.key;
 if(!(await goTab('ventas','cartera')))return;
 const f=document.querySelector('form[data-action="abono"]');
 if(!f||!Array.from(f.elements.sale.options).some(o=>o.value===key))return;
 if(f.dataset.dirty==='1'){f.reset();delete f.dataset.dirty;f.querySelectorAll('input[data-cop]').forEach(i=>i.dispatchEvent(new Event('input')))}
 f.elements.sale.value=key;
 f.elements.sale.dispatchEvent(new Event('change',{bubbles:true}));
 f51RevealForm(f,'amount');
}
async function f51OpenReceive(){
 if(!(await goTab('inventario','entradas')))return;
 f51RevealForm(document.querySelector('form[data-action="compra"]'),'item');
}
function f51LotSales(){
 const lid=f50Selected();
 return lid?db.sales.map(s=>({s,share:lotSaleShare(s,lid)})).filter(x=>x.share):[];
}
function f51SaleSummary(){
 const lid=f50Selected(),all=db.sales;
 if(!lid)return f51Scope('global')+'<div class="f50-kpis">'+f50Kpi('Facturado',money(all.reduce((n,s)=>n+Number(s.total||0),0)))+f50Kpi('Cartera',money(receivable()))+f50Kpi('Despachos pendientes',num(db.reservations.filter(r=>['pending','dispatched'].includes(r.status)).length))+'</div>';
 const linked=f51LotSales(),fact=linked.reduce((n,x)=>n+x.share.total,0),bal=linked.reduce((n,x)=>n+x.share.balance,0);
 const pending=db.reservations.filter(r=>['pending','dispatched'].includes(r.status)&&(r.birds||[]).some(id=>db.birds.find(b=>b.id===id)?.lot===lid));
 return f51Scope('lot')+'<div class="f50-kpis">'+f50Kpi('Facturado · parte del lote',money(fact/100))+f50Kpi('Cartera · parte del lote',money(bal/100))+f50Kpi('Despachos vinculados',num(pending.length))+'</div><p class="minor">Valores atribuidos por peso conforme al cálculo existente; las fichas muestran operaciones completas. Selecciona todos los lotes para el total de la finca.</p>';
}
function f51LotTask(l){
 const living=alive(l)>0,d=days(l.birth),next=living?scheduledNext(l,d):null;
 const pending=next?'<div class="f51-task"><small>Próxima ración programada</small><b>'+safe((next.day!==date()?'Mañana · ':'')+timeLabel(next.hour))+' · '+gramText(next.grams)+'</b><span>'+safe(feedName(next.item))+'</span></div>':'';
 const a=living?f50Link(l.id,'guia','','Alimentación'):f50Link(l.id,'ventas','historial','Ventas');
 const b=living?f50Link(l.id,'consumos','registro','Registrar consumo'):f50Link(l.id,'beneficio','','Beneficio');
 return '<div class="f51-lot-focus">'+f51Task([a,b])+pending+'</div>';
}

function f50Selected(){return db.lots.some(l=>l.id===f50ContextLot)?f50ContextLot:'';}
function f50Lots(){const chosen=f50Selected();return chosen?db.lots.filter(l=>l.id===chosen):db.lots;}
function f50Link(id,route,tab,label){
 const cta=route==='guia'||route==='consumos'&&tab==='registro'?' data-f51-cta="feed"':route==='ventas'&&tab==='nueva'?' data-f51-cta="sale"':'';
 return '<button type="button" class="btn secondary"'+cta+' data-f50-lot="'+safe(id)+'" data-f50-route="'+safe(route)+'" data-f50-tab="'+safe(tab)+'" onclick="f50GoLot(this)">'+safe(label)+'</button>';
}

function f50GoLot(b){navigateRecord(b.dataset.f50Route,b.dataset.f50Tab,b.dataset.f50Lot);}
async function f50SetContext(el){
 if(!(await leaveEditor())){el.value=f50Selected();try{el._f48Hint&&el._f48Hint()}catch(e){}return false}
 f50ContextLot=el.value;f50Histories={};render();return true;
}

function f50Context(){
 if(!db.lots.length)return '';
 const lid=f50Selected();
 return '<div class="f50-context" data-f51-scope="'+(lid?'lot':'global')+'"><label><span>Lote de consulta</span><select data-f50-context data-f51-context onchange="f50SetContext(this)"><option value="">Todos los lotes</option>'+db.lots.map(l=>'<option value="'+safe(l.id)+'"'+(l.id===lid?' selected':'')+'>'+safe(l.name)+'</option>').join('')+'</select></label>'+(lid&&page!=='lotes'?f50Link(lid,'lotes','lotes','Ver lote'):'')+'</div>';
}

function f50Detail(label,html,classes=''){return '<details class="f50-details '+classes+'"><summary>'+safe(label)+'</summary>'+html+'</details>';}
function f50Kpi(label,value,note=''){return '<div class="f50-kpi"><small>'+safe(label)+'</small><b>'+value+'</b>'+(note?'<small>'+safe(note)+'</small>':'')+'</div>';}
function f50Line(label,value){return '<div class="f50-stat-line"><span>'+safe(label)+'</span><b>'+value+'</b></div>';}
function f50MoveInfo(m){
 if(m.type!=='alimentacion')return {product:feedNameForPurchase(m.item||'')||(m.type==='muerte'||m.type==='traslado'||m.type==='beneficio'?'Aves':'Cantidad'),physical:[{item:m.item||'',qty:m.qty}],stage:''};
 const physical=['inicio','engorde'].map(item=>({item,qty:physicalQty(m,item)})).filter(a=>a.qty!==0);
 // Zero-quantity suspended rations still identify their recorded physical type.
 if(!physical.length){const items=[...new Set(Object.values(m.mealRecords||{}).map(r=>r.item||m.item))];for(const item of items.length?items:[m.item])physical.push({item,qty:0});}
 const name=item=>item==='inicio'?'Iniciación':item==='engorde'?'Engorde':feedNameForPurchase(item);
 return {product:physical.map(p=>name(p.item)).join(' + '),physical,stage:name(stageOf(m))};
}
function f50MoveRecord(m,details=true){
 const info=f50MoveInfo(m),type=({alimentacion:'Alimentación',compra:'Entrada',uso:'Uso',muerte:'Mortalidad',beneficio:'Beneficio',traslado:'Traslado'})[m.type]||m.type;
 const names=[...new Set([m.lot,m.to,m.originLot,...(m.allocations||[]).map(a=>a.lot)].filter(Boolean))];
 const label=names.map(id=>lot(id)?.name||id).join(m.type==='traslado'?' → ':' · ')||'Inventario general';
 const dateText=displayDate(m.date)+(m.type==='compra'&&['inicio','engorde'].includes(m.item)?m.receivedAt?' · '+new Intl.DateTimeFormat('es-CO',{timeZone:'America/Bogota',hour:'numeric',minute:'2-digit'}).format(new Date(m.receivedAt))+(m.receivedAtEstimated?' (estimada)':''):' · Hora pendiente':'');
 const values=m.type==='alimentacion'?f50Line('Total de ración registrada',feedWeight(m.qty))+info.physical.map(p=>f50Line('Producto físico · '+(p.item==='inicio'?'Iniciación':p.item==='engorde'?'Engorde':p.item),feedWeight(p.qty))).join(''):f50Line(info.product,inventoryQuantity(m.item,m.qty));
 const stage=info.stage?'<small>Etapa productiva: '+safe(info.stage)+'</small>':'';
 const meals=details&&m.mealRecords?f50Detail('Horarios y producto suministrado',Object.values(m.mealRecords).sort((a,b)=>a.hour-b.hour).map(r=>f50Line(timeLabel(r.hour)+' · '+feedName(r.item||m.item),gramText(r.grams))).join('')):'';
 return '<article class="record-card f50-record" data-f50-move="'+safe(m.id)+'" data-f50-row data-f50-lots="'+safe(names.map(encodeURIComponent).join('|'))+'" data-f50-products="'+safe(info.physical.map(p=>p.item).join('|'))+'" data-f50-date-val="'+safe(m.date)+'"><div class="f50-record-head"><b>'+safe(dateText)+'</b><span class="f50-chip f50-neutral">'+safe(type)+'</span></div><div class="f50-record-meta"><span>'+safe(label)+'</span>'+stage+(m.estimated?'<small>Estimado</small>':'')+'</div>'+values+meals+'<div class="f50-record-actions">'+(['compra','uso','alimentacion','muerte'].includes(m.type)?editBtn('move',m.id):'')+'</div></article>';
}
function f50Text(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
function f50PurchaseRow(m){return '<div data-f50-row data-f50-move="'+safe(m.id)+'" data-f50-lots="'+safe([m.originLot,...(m.allocations||[]).map(a=>a.lot)].filter(Boolean).map(encodeURIComponent).join('|'))+'" data-f50-products="'+safe(m.item)+'" data-f50-date-val="'+safe(m.date)+'">'+card141(m)+'</div>';}
function f50History(key,markup,opts={}){
 const linked=opts.lots!==false&&['lotes','guia','ambiente','consumos','inventario','beneficio','ventas','tratamientos','finanzas'].includes(page),ctx=linked?f50Selected():'',state=f50Histories[key]||{q:'',lot:ctx,product:'',date:'',page:0};state.lot=ctx;
 f50Histories[key]=state;
 const lotFilter=''; // The contextual selector above is the single source of consultation scope.
 const product=opts.products?'<label>Producto<select data-f50-product onchange="f50Filter(this,true)"><option value="">Todos</option>'+[['inicio','Iniciación'],['engorde','Engorde'],['bolsa_grande','Bolsas grandes'],['bolsa_visceras','Bolsas vísceras']].map(([k,l])=>'<option value="'+k+'"'+(state.product===k?' selected':'')+'>'+l+'</option>').join('')+'</select></label>':'';
 return '<div class="f50-history" data-f50-history="'+safe(key)+'" data-f51-lot-linked="'+(linked?'1':'0')+'">'+(linked?f51Scope(ctx?'lot':'global',ctx?'Registros vinculados a '+(lot(ctx)?.name||'lote'):'Todos los lotes · registros de la finca'):'')+'<div class="f50-filter"><label>Buscar registro<input type="search" data-f50-query value="'+safe(state.q)+'" placeholder="Nombre, ID, concepto" oninput="f50Filter(this,true)"></label>'+lotFilter+product+(opts.date===false?'':'<label>Fecha exacta<input type="date" data-f50-date value="'+safe(state.date)+'" onchange="f50Filter(this,true)"></label>')+'</div><div class="f50-list">'+(markup||'<p class="hint">No hay registros.</p>')+'</div><p data-f50-empty class="hint" hidden>Sin coincidencias. Cambia los filtros para ver otros registros.</p><div class="f50-page-controls"><button type="button" class="btn secondary" data-f50-prev onclick="f50Page(this,-1)">Anterior</button><span data-f50-count aria-live="polite"></span><button type="button" class="btn secondary" data-f50-next onclick="f50Page(this,1)">Siguiente</button></div></div>';
}
function f50Filter(el,reset=false){
 const root=el.matches('[data-f50-history]')?el:el.closest('[data-f50-history]');if(!root)return;
 const state=f50Histories[root.dataset.f50History]||{};
 const query=root.querySelector('[data-f50-query]')?.value||'',lotFilter=root.dataset.f51LotLinked==='1'?f50Selected():'',product=root.querySelector('[data-f50-product]')?.value||'',day=root.querySelector('[data-f50-date]')?.value||'';
 Object.assign(state,{q:query,lot:lotFilter,product,date:day});if(reset)state.page=0;
 const rows=[...root.querySelectorAll(':scope > .f50-list > [data-f50-row]')];
 const matches=rows.filter(e=>(!query||f50Text(e.textContent+' '+(e.dataset.f50Move||'')).includes(f50Text(query)))&&(!lotFilter||String(e.dataset.f50Lots||'').split('|').includes(encodeURIComponent(lotFilter)))&&(!product||String(e.dataset.f50Products||'').split('|').includes(product))&&(!day||e.dataset.f50DateVal===day));
 const size=8,max=Math.max(0,Math.ceil(matches.length/size)-1);state.page=Math.max(0,Math.min(state.page||0,max));const visible=new Set(matches.slice(state.page*size,(state.page+1)*size));
 for(const row of rows){const hide=!visible.has(row);row.hidden=hide;row.classList.toggle('f50-hide-record',hide);}
 root.querySelector('[data-f50-prev]').disabled=state.page===0;root.querySelector('[data-f50-next]').disabled=state.page>=max;root.querySelector('[data-f50-count]').textContent=matches.length?(state.page*size+1)+'–'+Math.min((state.page+1)*size,matches.length)+' de '+matches.length:'0 registros';root.querySelector('[data-f50-empty]').hidden=matches.length>0||rows.length===0;f50Histories[root.dataset.f50History]=state;
}
function f50Page(el,delta){const root=el.closest('[data-f50-history]');f50Histories[root.dataset.f50History].page+=delta;f50Filter(el);}
function f50Init(root){
 const lid=f50Selected(), operational=new Set(['alimentacion','muerte','mortalidad','beneficio-grupo','tratamiento']);
 if(lid)for(const form of root.querySelectorAll('form[data-action]')){
  if(!operational.has(form.dataset.action))continue;
  const control=form.elements.namedItem('lot');
  if(control?.tagName==='SELECT'&&[...control.options].some(o=>o.value===lid))control.value=lid;
 }
 for(const h of root.querySelectorAll('[data-f50-history]'))f50Filter(h);
}

function f50StageCompact(l,item,f){
 const st=stageData145(l,item,f),other=item==='inicio'?'engorde':'inicio',name=item==='inicio'?'Iniciación':'Engorde',all=st.logged+st.future+st.past;
 const pct=all?Math.max(0,Math.min(100,st.logged/all*100)):0;
 return '<div class="f50-stage" data-stage="'+item+'"><div class="f50-stage-head"><b>'+name+'</b><span class="f50-chip f50-'+(st.past?'warning':st.tone==='ok'?'ok':'info')+'">'+safe(st.state)+'</span></div><small>Consumo de la etapa: '+gramText(all)+'</small><div class="f50-progress" role="progressbar" aria-valuenow="'+Math.round(pct)+'" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso de consumo registrado"><span style="width:'+pct+'%"></span></div><div class="f50-kpis">'+f50Kpi('Suministrado (etapa)',gramText(st.logged))+f50Kpi('Pendiente de consumir',gramText(st.future))+'</div>'+(st.past?f50Line('Pendiente de registrar · pasado',gramText(st.past)):'')+(st.used[other]?f50Line('Cubierto con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.used[other])):'')+(st.planned[other]?f50Line('Futuro con '+(other==='inicio'?'iniciación':'engorde'),gramText(st.planned[other])):'')+'</div>';
}
function f50LotSupply(l,f){
 const cross=feedCostLedger().filter(x=>['inicio','engorde'].includes(x.item)&&x.sourceLot&&x.lot&&x.sourceLot!==x.lot&&(x.lot===l.id||x.sourceLot===l.id));
 const groups=new Map();for(const r of cross){const k=JSON.stringify([r.sourceLot,r.lot,r.item]),g=groups.get(k)||{item:r.item,source:r.sourceLot,to:r.lot,grams:0,cents:0,unvalued:false};g.grams+=r.grams;g.cents+=r.cents||0;g.unvalued||=r.cents===null;groups.set(k,g);}
 const future=new Map();for(const r of f.allocations||[]){if(!r.sourceLot||r.sourceLot===r.lot||!['inicio','engorde'].includes(r.item)||(r.lot!==l.id&&r.sourceLot!==l.id))continue;const k=JSON.stringify([r.sourceLot,r.lot,r.item]),g=future.get(k)||{item:r.item,source:r.sourceLot,to:r.lot,grams:0};g.grams+=r.grams;future.set(k,g);}
 const row=g=>f50Line((lot(g.source)?.name||g.source)+' → '+(lot(g.to)?.name||g.to)+' · '+(g.item==='inicio'?'Iniciación':'Engorde'),gramText(g.grams)+(g.cents!==undefined?' · '+money(g.cents/100)+(g.unvalued?' · Parte sin valorar':''):''));
 const balances=crossLotBalances().filter(b=>b.creditor===l.id||b.debtor===l.id);
 return '<section class="f50-overview" data-f50-shared-lot="'+safe(l.id)+'"><h4>Alimento entre lotes</h4><small>Consumos físicos registrados · origen → consumidor</small>'+([...groups.values()].map(row).join('')||'<p class="minor">Sin consumos cruzados registrados.</p>')+'<small>Cobertura prevista · no es consumo registrado</small>'+([...future.values()].map(row).join('')||'<p class="minor">Sin asignaciones previstas de otro lote.</p>')+(balances.length?'<small>Saldo interno pendiente</small>'+balances.map(b=>f50Line((lot(b.debtor)?.name||b.debtor)+' → '+(lot(b.creditor)?.name||b.creditor),money(b.cents/100))).join(''):'')+(page==='finanzas'?'':f50Link(l.id,'finanzas','compensaciones','Compensaciones y detalle'))+'</section>';
}
function f50LotActions(l){
 const used=alive(l)>0?new Set(['guia','consumos']):new Set(['ventas','beneficio']);
 return '<div class="f50-action-grid">'+[['guia','','Alimentación'],['consumos','registro','Registrar consumo'],['inventario','plan','Abastecimiento'],['ambiente','','Ambiente'],['beneficio','','Beneficio'],['ventas','historial','Ventas'],['tratamientos','','Sanidad'],['lotes','mortalidad','Mortalidad']].filter(([route])=>!used.has(route)).map(([route,tab,name])=>f50Link(l.id,route,tab,name)).join('')+'</div>';
}
