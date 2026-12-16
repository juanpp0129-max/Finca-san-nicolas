// Finca San Nicolás: hierarchy and presentation only; no data writes.
function costStatus142(c){
 const lines=[]; const grouped={};
 for(const r of c.missing) grouped[r.item]=(grouped[r.item]||0)+r.grams;
 for(const [item,grams] of Object.entries(grouped))lines.push(gramText(grams)+' de '+({inicio:'iniciación',engorde:'engorde',bolsa_grande:'empaques',bolsa_visceras:'empaques'}[item]||'insumos')+' sin valorar');
 if(c.missingChicks)lines.push('Falta costo de pollitos');
 if(c.unvaluedTransfer)lines.push('Traslado sin valorar');
 if(c.gaps)lines.push(c.gaps+' fecha(s) con consumo por conciliar');
 return safe(lines.join(' · ')||'Revisar costos');
}
function lotOverview142(l,f){
 const aliveCount=alive(l),age=days(l.birth),left=Math.max(0,Number(l.target||42)-age),stage=feedStage(age);
 const remaining=stageRemaining(l,stage,f)+stagePendingPast(l,stage);
 const b=f.budget.lots[l.id]||{},deficit=['inicio','engorde'].reduce((n,k)=>n+(b[k]?.deficit||0),0);
 return `<div class="lot-metrics summary142"><div><small>Pollos vivos</small><b>${aliveCount}</b></div><div><small>Días para la meta</small><b>${left}</b></div><div><small>Resta en ${stage==='inicio'?'iniciación':'engorde'}</small><b>${gramText(remaining)}</b></div><div class="${deficit?'needs142':'covered142'}"><small>Por comprar · ciclo</small><b>${gramText(deficit)}</b></div></div>`;
}
function stageDetail142(l,item,f){
 const a=stageSummary(l,item),b=f.budget.lots[l.id]?.[item],actual=f.lots[l.id]?.[item],remaining=stageRemaining(l,item,f)+stagePendingPast(l,item),sub=item==='engorde'?substituteGrams(l):0;
 const today=feedLogs(l.id).filter(m=>stageOf(m)===item&&m.date===date()).reduce((n,m)=>n+Math.round(m.qty*1000),0);
 return `<section class="stage142"><h4>Etapa de ${item==='inicio'?'iniciación':'engorde'}</h4><div class="summary-metrics summary142"><div><small>Restante de etapa</small><b>${gramText(remaining)}</b></div><div class="${b?.deficit?'needs142':'covered142'}"><small>Por comprar de este alimento</small><b>${gramText(b?.deficit||0)}</b></div></div>${rowsR2([['Consumido en la etapa',gramText(a.logged)],...(item==='engorde'?[['Concentrado de engorde',gramText(Math.max(0,a.logged-sub))],['Iniciación usada en engorde',gramText(sub)]]:[]),['Asignación prevista de este alimento al lote',gramText(b?.covered||0)],['Existencia general · todos los lotes',gramText(Math.round(stock(item)*1000))]])}${alive(l)>0&&actual?.need?rowsR2(supplyDeadlineRows(actual)):''}<details class="detail142"><summary>Referencia y cálculo detallado</summary>${rowsR2([['Referencia inicial de etapa',gramText(a.baseline)],['Total registrado + proyectado',gramText(a.logged+remaining)],['Consumo registrado hoy',gramText(today)]])}</details></section>`;
}
function groupLot142(root){
 const panel=root.querySelector('.lot-integral');if(!panel)return;
 const doc=panel.ownerDocument, sections=[...panel.querySelectorAll(':scope > details')];
 const find=label=>sections.find(d=>d.querySelector('summary')?.textContent===label);
 const group=(label,nodes)=>{const d=doc.createElement('details');d.className='lot-section group142';const s=doc.createElement('summary');s.textContent=label;d.append(s,...nodes.filter(Boolean));return d;};
 const meta=[...panel.children].filter(x=>x.tagName!=='DETAILS');
 const feeding=find('Alimentación y abastecimiento');
 const costs=find('Costos del lote');
 const activity=group('Historial y registros',[find('Historial del lote'),find('Registros sanitarios'),find('Registros de beneficio'),find('Ventas, canjes y despachos')]);
 const management=group('Beneficio y otros detalles',[...meta,find('Beneficio y ventas'),find('Programar o modificar beneficio')]);
 const financial=group('Costos y rentabilidad',[costs,find('Compras y gastos asignados'),find('Detalle del costo de consumos y empaques')]);
 panel.append(...[feeding,financial,activity,management].filter(Boolean));
 // Unknown future original sections are retained as-is.
}
function lotEntries142(f){const entries=Object.entries(f.budget.lots);const order=db.lots.map(l=>l.id);return entries.sort(([a],[b])=>{const ai=order.indexOf(a),bi=order.indexOf(b);return (ai<0?order.length:ai)-(bi<0?order.length:bi);});}
function organize142(root){
 if(!root)return;
 document.body.dataset.screen142=page;
 if(page!=='inicio'){organizeOther142(root);return;}
 const dash=root.querySelector('.dash-shell');if(!dash)return;
 const doc=root.ownerDocument;
 const section=(title,children)=>{const s=doc.createElement('section');s.className='card section section-card organized142';const h=doc.createElement('h2');h.textContent=title;s.append(h,...children.filter(Boolean));return s;};
 const disclosure=(title,children)=>{const s=doc.createElement('details');s.className='card section detail142 organized142';const h=doc.createElement('summary');h.textContent=title;s.append(h,...children.filter(Boolean));return s;};
 const orig=[...dash.children];
 const alertSection=orig.find(e=>e.querySelector(':scope > h2')?.textContent==='Alertas y actividades');
 const grids=orig.filter(e=>e.classList.contains('module-grid'));
 if(!alertSection||grids.length<2)return;
 const alerts=[...alertSection.querySelectorAll(':scope > .dash-alert')];
 const supplies=alerts.filter(e=>/ITALCOL/.test(e.querySelector('b')?.textContent||''));
 const other=alerts.filter(e=>!supplies.includes(e));
 const f=supplyForecast(),active=db.lots.filter(l=>alive(l)>0);
 const status=doc.createElement('div');status.className='stock-overview142';
 status.innerHTML=['inicio','engorde'].map(item=>{const p=f.products[item],b=f.budget.products[item],name=item==='inicio'?'Iniciación':'Engorde';return `<div class="stock142"><div class="statusline142"><b>${name}</b><small class="${b.deficit?'need-text142':'ok-text142'}">${b.deficit?'Compra pendiente':'Cubierto'}</small></div>${rowsR2([['Existencia general',gramText(p.stock)],['Faltante total',gramText(b.deficit)]])}${p.limit?rowsR2([['Comprar antes de',dateTimeCO(p.limit)]]):''}<div class="lot-stock142">${lotEntries142(f).map(([id,products])=>{const a=products[item];return a?.need?`<div><span>${lotLabelR4(id)} · pendiente ${gramText(a.need)}</span><strong>${a.deficit?'Comprar '+gramText(a.deficit):'Cubierto'}</strong></div>`:''}).join('')}</div></div>`}).join('');
 const stockSection=section('Abastecimiento general',[status,disclosure('Ver planificación detallada',supplies)]);
 const feeding=grids[0].querySelector('.module-card');if(feeding){const head=feeding.querySelector('.module-head');const compact=doc.createElement('div');compact.className='feeding142';compact.innerHTML=active.map(l=>{const d=days(l.birth),n=scheduledNext(l,d),stage=feedStage(d)==='inicio'?'Iniciación':'Engorde';return `<div class="feedline142"><div><b>${safe(l.name)}</b><small>${stage} · ${d<=45?gramText(mealTotal(l,d))+' hoy':'Fuera de tabla'}${substitutionAt(l,Date.now())?' · Sustitución activa':''}</small></div><div><small>${n?(n.day===date()?'Próxima hoy':'Mañana'):'Sin próximo turno'}</small><b>${n?timeLabel(n.hour):'—'}</b>${n?'<small>'+gramText(n.grams)+'</small>':''}</div></div>`}).join('')||'<small>Sin lotes activos</small>';feeding.replaceChildren(...[head,compact].filter(Boolean));}

 const production=grids[1].querySelector('.module-card')||null;
 const quick=orig.find(e=>e.querySelector(':scope > h2')?.textContent==='Accesos rápidos');
 const expenses=orig.find(e=>e.classList.contains('expense-access'));
 const financial=orig.find(e=>e.classList.contains('dash-kpis'));
 const financeTitle=orig.find(e=>e.classList.contains('dashboard-group-label'));
 const transition=orig.find(e=>e.querySelector(':scope > summary')?.textContent==='Cambio de alimento por lote');
 const menu=orig.find(e=>e.classList.contains('module-card')&&e.querySelector('h2')?.textContent==='Configuración');
 const remainingModules=grids[1];
 const important=orig.filter(e=>e.classList.contains('warn137')||e.classList.contains('tip141')||e.classList.contains('find141'));
 const alertsNext=section('Pendientes y próximas actividades',other.length?other:[doc.createTextNode('Sin pendientes prioritarios')]);
 const nav=doc.createElement('div');nav.className='dashboard-links142';nav.append(remainingModules);
 // Existing elements are moved, not rebuilt; all navigation and controls remain intact.
 dash.replaceChildren(...important,grids[0],stockSection,...(production?[section('Lotes activos',[production])]:[]),alertsNext,...(quick?[quick]:[]),disclosure('Más áreas y operaciones',[nav,expenses,transition,menu]),disclosure('Resumen financiero',[financial]),...orig.filter(e=>![...important,grids[0],grids[1],alertSection,quick,expenses,financial,financeTitle,transition,menu].includes(e)));
}

function organizeOther142(root){
 const doc=root.ownerDocument;
 const disclose=(node,label,open=false)=>{
   const d=doc.createElement('details');d.className='card section detail142 organized142';d.open=open;
   const h=doc.createElement('summary');h.textContent=label;
   node.before(d);d.append(h,node);node.classList.add('inside-detail142');return d;
 };
 if(page==='inventario'&&activeTab==='plan'){
   const f=supplyForecast();
   const coverage=[...root.children].find(e=>e.querySelector(':scope > h2')?.textContent==='Asignación de alimento por lote');
   const transition=[...root.children].find(e=>e.querySelector(':scope > h2')?.textContent==='Cambio de alimento por lote');
   if(coverage){
     const overview=doc.createElement('section');overview.className='card section section-card organized142';
     overview.innerHTML='<h2>Necesidad individual por lote</h2>'+lotEntries142(f).map(([id,products])=>{
       const rows=['inicio','engorde'].filter(k=>products[k]?.need).map(k=>{
         const b=products[k];return `<div class="allocation142"><b>${k==='inicio'?'Iniciación':'Engorde'}</b>${rowsR2([['Pendiente',gramText(b.need)],['Cubierto por inventario',gramText(b.covered)],['Por comprar',redQty(b.deficit)]])}</div>`
       }).join('');
       return rows?`<div class="stock142"><h3>${lotLabelR4(id)}</h3>${rows}</div>`:'';
     }).join('');
     const tab=root.querySelector('.section-switch142,.module-tabs');if(tab)tab.after(overview);else root.prepend(overview);
     disclose(coverage,'Ver trazabilidad de asignaciones');
   }
   if(transition)disclose(transition,'Fechas de cambio de etapa');
 }
 if(page==='consumos'&&activeTab==='resumen'){
   const f=supplyForecast();
   const sections=[...root.querySelectorAll('.section-card')].filter(e=>e.querySelector(':scope > .stage-block'));
   sections.forEach((section,i)=>{
     const l=db.lots[i];if(!l)return;
     const d=days(l.birth),now=feedStage(d);
     [...section.querySelectorAll(':scope > .stage-block')].forEach((node,j)=>{
       const item=j===0?'inicio':'engorde';
       const p=f.budget.lots[l.id]?.[item],stage=item==='inicio'?'Iniciación':'Engorde';
       const pending=p?.deficit||0;
       disclose(node,stage+(pending?' · Por comprar '+gramText(pending):item===now?' · Etapa actual':' · Ver detalle'),item===now);
     });
   });
 }
 if(page==='guia'){
   for(const section of root.querySelectorAll('.section-card')){
     const details=section.querySelectorAll(':scope > details');
     details.forEach(d=>d.classList.add('detail142'));
   }
 }
 // Existing tabs and forms in financial, sales, health and settings views remain
 // unchanged. Their auxiliary panels use the shared compact navigation and typography.
}
