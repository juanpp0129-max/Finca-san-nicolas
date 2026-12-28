function viewFinanzas(){return viewCrossLotCosts()+viewOwnerBalance()+viewHousehold()+viewBusinessPurchase()+viewSupplyEdit()+sharedCostTrace()+viewDistribution()+`<div class="card section"><h2>Rentabilidad según registros</h2><p>Resultado provisional: <strong>${money(currentResult())}</strong></p>${costSummary()}</div>`+`<div class="grid">${metric('Nequi del negocio',money(nequi()),'Saldo contable')}${metric('Efectivo del negocio',money(cash()),'Saldo contable')}${metric('Cartera',money(receivable()),'Pendiente de cobrar')}${metric('Ventas registradas',money(db.sales.reduce((a,s)=>a+s.total,0)),'No equivale a utilidad')}</div><div class="two section">${form('Registrar abono de cliente',choose('sale','Venta con saldo registrado',db.sales.filter(s=>Math.round((s.total-spent(s))*100)/100>0).map(s=>[s.id,`${s.code} · saldo ${money(Math.round((s.total-spent(s))*100)/100)}`]))+field('amount','Abono (COP)','number','min="0.01" step="0.01"')+choose('method','Recibido en',[['nequi','Nequi'],['efectivo','Efectivo']]),'abono')}<div class="card"><h2>Configuración inicial de saldos</h2><form data-action="saldos">${field('nequi','Saldo inicial reservado en Nequi','number',`min="0" value="${db.openingNequi}"`)}${field('cash','Efectivo inicial del negocio','number',`min="0" value="${db.openingCash}"`)}<div class="wide actions"><button class="btn secondary" ${db.payments.length?"disabled":""}>Actualizar saldos iniciales</button></div></form></div></div><div class="card section"><h2>Canjes</h2><p>Canjes personales registrados: ${money(db.exchanges.filter(x=>x.kind==='personal').reduce((n,x)=>n+x.total,0))}</p>${table(['Fecha','Pollos','Tipo','Valor'],db.exchanges.map(x=>[displayDate(x.date),safe(x.code),x.kind==='personal'?'Personal':'Del negocio',money(x.total)]))}</div><div class="card section"><h2>Compras por pagar</h2>${table(['Fecha','Insumo','Valor pendiente',''],pendingPurchases().map(m=>[displayDate(m.date),safe(m.description||feedNameForPurchase(m.item)),money(purchaseBalance(m)),editBtn('move',m.id)]))}${viewPurchasePayment()}</div><div class="card section"><h2>Movimientos de dinero</h2>${table(['Fecha','Concepto','Medio','Movimiento'],db.payments.slice().reverse().map(p=>[p.date,safe(p.note),p.method,(['cobro','reintegro'].includes(p.kind)?'+':'−')+money(p.amount)+(p.rounding?' · Ajuste '+money(p.rounding):'')]))}</div>`}
function treatmentEnd(start,duration){
 const end=new Date(Date.parse(start+'T12:00:00Z')+(duration-1)*86400000);
 return Number.isFinite(end.getTime())?end.toISOString().slice(0,10):'';
}
function withdrawal136(v){if(v===undefined||v==='')return null;return checkNum(v,0,true,365);}function withdrawalConflict136(lid,day){return db.treatments.filter(t=>t.lot===lid&&Number.isSafeInteger(t.withdrawalDays)&&t.withdrawalDays>=0&&day>=t.start&&day<advanceDay(t.end,t.withdrawalDays+1));}function assertWithdrawal136(lid,day){const rows=withdrawalConflict136(lid,day);if(rows.length)throw Error('Retiro del producto indicado en el envase aún vigente. Revisa el tratamiento antes del beneficio: '+rows.map(t=>t.product+' hasta '+advanceDay(t.end,t.withdrawalDays)).join(', '));}
function end140(t){return advanceDay(t.end,t.withdrawalDays)}
function withdrawalLabel140(t){
 if(!Number.isSafeInteger(t.withdrawalDays))return '<span class="missing140">Retiro sin registrar</span>';
 const end=end140(t);
 if(date()<t.start)return 'Previsto hasta '+displayDate(end);
 if(date()>end)return 'Finalizado el '+displayDate(end);
 return '<strong class="risk140">Vigente hasta '+displayDate(end)+'</strong>';
}
function notice140(){
 const rows=db.treatments.filter(t=>lot(t.lot)&&alive(lot(t.lot))>0&&t.start<=date()&&(t.withdrawalDays==null||date()<=end140(t)));
 return rows.length?'<div class="card section"><h2>Revisar antes del beneficio</h2>'+rows.map(t=>'<p>'+safe(lot(t.lot).name)+' · '+safe(t.product)+'<br>'+withdrawalLabel140(t)+'</p>').join('')+'<button type="button" class="btn secondary" onclick="go(&quot;tratamientos&quot;)">Ver Sanidad</button></div>':''
}
function viewTratamientos(){
 const fields=choose('lot','Lote',db.lots.map(l=>[l.id,l.name]))+
 field('product','Producto')+field('instruction','Indicación del envase')+
 field('dose','Cantidad indicada','number','min="0.001" step="any"')+
 choose('unit','Unidad',[['g','Gramos'],['ml','Mililitros']])+
 field('labelLiters','Agua indicada (L)','number','min="0.001" step="any"')+
 field('drinkLiters','Agua del bebedero (L)','number','min="0.001" step="any"')+
 field('start','Fecha de inicio','date','value="'+date()+'"')+
 field('duration','Días de aplicación indicados','number','min="1" max="365" step="1"')+'<label>Retiro indicado en el envase (días, opcional)<input name="withdrawalDays" type="number" min="0" max="365" step="1"></label>';
 const rows=db.treatments.filter(t=>!f50Selected()||t.lot===f50Selected()).slice().reverse().map(t=>[safe(lot(t.lot)?.name||''),safe(t.product),safe(t.instruction),new Intl.NumberFormat('es-CO',{maximumSignificantDigits:8}).format(t.amount)+' '+t.unit,displayDate(t.start),displayDate(t.end),date()<t.start?'Programada':date()>t.end?'Finalizada':'Día '+(Math.round((new Date(date()+'T12:00:00')-new Date(t.start+'T12:00:00'))/86400000)+1)+' de '+t.duration,withdrawalLabel140(t),editBtn('treatment',t.id)]);
 return '<div class="card section f49-treatment-history"><h2 class="f49-section-heading">Aplicaciones por lote</h2>'+table(['Lote','Producto','Envase','Cantidad por bebedero','Inicio','Último día','Aplicación','Retiro',''],rows)+'</div>'+'<details class="card f49-create-panel" data-create="tratamiento"><summary>Registrar aplicación</summary>'+(db.lots.length?form('Registrar aplicación',fields,'tratamiento'):'<p>Registra un lote para agregar una aplicación.</p>')+'</details>';
}
