function mortalityPanel134(){
 const available=db.lots.filter(l=>alive(l)>0).map(l=>[l.id,l.name]);
 const records=db.moves.filter(m=>m.type==='muerte'&&(!f50Selected()||m.lot===f50Selected())).slice().sort((a,b)=>b.date.localeCompare(a.date));
 const totals=f50Lots().map(l=>`<div class="record-card"><b>${safe(l.name)}</b><div class="record-line"><span>Aves vivas</span><strong>${num(alive(l))}</strong></div><div class="record-line"><span>Mortalidad acumulada</span><strong>${num(records.filter(m=>m.lot===l.id).reduce((n,m)=>n+Number(m.qty),0))}</strong></div></div>`).join('');
 const create=available.length?form('Registrar mortalidad',choose('lot','Lote',available)+field('qty','Número de aves','number','min="1" step="1"'),'muerte'):sectionR2('Registrar mortalidad','No hay lotes con aves vivas.');
 const history=sectionR2('Historial de mortalidad',records.length?records.map(m=>`<div class="record-card mortality-record"><div><b>${safe(lot(m.lot)?.name||'Lote')}</b><p>${displayDate(m.date)} · ${num(m.qty)} ${Number(m.qty)===1?'ave':'aves'}</p></div>${m.trackingId?'':editBtn('move',m.id)}</div>`).join(''):'Sin registros de mortalidad');
 return sectionR2('Resumen por lote',totals||'Sin lotes registrados')+create+history;
}
function productionR3(){
 const fragments=()=>{const t=document.createElement('template');t.innerHTML=viewLotCards();return Array.from(t.content.children).map(e=>e.outerHTML)};
 return tabsR2([
 ['lotes','Lotes',()=>{const t=document.createElement('template');t.innerHTML=fragments()[0];t.content.querySelectorAll('section.section').forEach(e=>{if(e.querySelector('h3')?.textContent==='Salida y próximo pedido')e.remove()});return t.innerHTML+`<button class="btn" onclick="goTab('lotes','registro')">Nuevo lote</button>`}],
 ['corrales','Corrales',corralPanel],
 ['programacion','Programación',()=>receiptForecastPanel()+f50Lots().filter(l=>alive(l)>0||l.orderBookedFor).map(l=>sectionR2(safe(l.name),f50Detail('Pedido, salida y confirmación',planPanel(l)))).join('')],
 ['registro','Nuevo lote',()=>{const t=document.createElement('template');t.innerHTML=fragments().slice(1).join('');const f=t.content.querySelector('form[data-action="lot"]');return f?f.parentElement.outerHTML:'';}],
 ['mortalidad','Mortalidad',mortalityPanel134],
 ['traslados','Traslados',()=>{const t=document.createElement('template');t.innerHTML=viewLotes();return Array.from(t.content.children).slice(3).map(e=>e.outerHTML).join('')+rezagados133()+retransferPanel136()+transferCorrection132()||sectionR2('Traslados','Sin traslados disponibles')}]
 ]);
}

