function viewInicio(){
 const active=db.lots.filter(l=>alive(l)>0), live=active.reduce((a,l)=>a+alive(l),0);
 const today=date(); const salesToday=db.sales.filter(s=>s.date===today);
 const paymentsToday=db.payments.filter(p=>p.date===today&&p.kind==='cobro');
 const received=method=>paymentsToday.filter(p=>p.method===method).reduce((a,p)=>a+Number(p.amount),0);
 const todayCash=received('efectivo'),todayNequi=received('nequi');
 const todaySales=salesToday.reduce((sum,s)=>sum+s.total,0);
 const pending=db.sales.filter(s=>Math.round((s.total-spent(s))*100)/100>0).length;
 const current=active.find(l=>l.id===dashboardLot)||active[0],d=current?days(current.birth):0,q=current?alive(current):0,g=current?feed(d):0,stage=current?feedStage(d):'inicio';
 const times=d<=21?['6:00 a. m.','11:00 a. m.','3:00 p. m.','7:00 p. m.']:['6:00 a. m.','5:00 p. m.'];
 const total=current?(feedToday(current.id)?.portions?.reduce((a,b)=>a+b,0)??mealTotal(current,d)):0;
 const weather=sectorWeather();
 const lotCards=active.map((l,i)=>{const age=days(l.birth),percent=Math.min(100,Math.round(age/Math.max(1,Number(l.target||42))*100));return `<button class="dashboard-lot" onclick="go('lotes')"><img src="assets/pollo_${i%2+1}.png" alt="Pollo de engorde"><span class="lot-info"><strong>${safe(l.name)}</strong><small>Ross 308 · ${alive(l)} aves vivas</small><small>Edad: ${age} días</small><span class="progress-track"><span style="width:${percent}%"></span></span></span><span class="stage-pill">${age<=21?'Inicio':'Engorde'}<small>${percent}%</small></span></button>`}).join('')||'<div class="empty-dash">Sin lotes activos. <button class="btn" onclick="go(\'lotes\')">Crear lote</button></div>';
 const alerts=[];
 for(const l of active){
  const p=replacementPlan(l);
  if(l.orderBookedFor&&(l.orderBookedFor<p.window[0]||l.orderBookedFor>p.window[1]))alerts.push(l.name+' · Reprogramar entrega · '+displayDate(p.delivery));
  else if(!l.orderBookedFor&&today>=p.order)alerts.push(l.name+' · Pedido pendiente · '+displayDate(p.order));
 }
 for(const [item,label,unit] of [
  ['bolsa_grande','Bolsas grandes','bolsas'],
  ['bolsa_visceras','Bolsas para vísceras','bolsas'],
  ['inicio','Alimento de inicio','kg'],
  ['engorde','Alimento de engorde','kg']
 ]){
  const remaining=Math.round(stock(item)*1000)/1000;
  if(remaining<=10)alerts.push('Comprar '+label.toLowerCase()+' · Nivel bajo · '+new Intl.NumberFormat('es-CO',{maximumFractionDigits:3}).format(remaining)+' '+unit+' disponibles');
 }
 const packagingNeeded=active.filter(l=>days(l.birth)+7>=Number(l.target||42)).reduce((n,l)=>n+alive(l),0);
 if(packagingNeeded>0){
  for(const [item,label] of [['bolsa_grande','bolsas grandes'],['bolsa_visceras','bolsas para vísceras']]){
   const available=Math.max(0,Math.floor(stock(item)));
   const shortage=packagingNeeded-available;
   if(shortage>0)alerts.push('Beneficio próximo · Comprar '+shortage+' '+(shortage===1?label.replace('bolsas','bolsa').replace('grandes','grande'):label)+' · '+available+' de '+packagingNeeded+' disponibles');
  }
 }
 const missing={inicio:0,engorde:0};
 for(const l of active){
  const age=days(l.birth);
  if(age>guideLimit(l)){
   if(!feedToday(l.id))alerts.push(l.name+' · Registrar alimento de hoy');
   continue;
  }
  if(age<1)continue;
  const log=feedToday(l.id);
  const planned=log?.portions?.reduce((sum,g)=>sum+g,0)??mealTotal(l,age);
  missing[feedStage(age)]+=Math.max(0,planned-Math.round((log?.qty||0)*1000));
 }
 for(const item of ['inicio','engorde']){
  const deficit=missing[item]-Math.max(0,Math.round(stock(item)*1000));
  if(deficit>0)alerts.push('Faltante de '+item+' para hoy · '+feedAmount(deficit));
 }
 if(pending)alerts.push(`${pending} venta(s) con saldo pendiente`);
 const purchases=pendingPurchases();
 if(purchases.length)alerts.push(purchases.length+' compra(s) por pagar · '+money(purchases.reduce((n,p)=>n+purchaseBalance(p),0)));
 const dispatched=db.reservations.filter(r=>r.status==='dispatched');
 if(dispatched.length)alerts.push(dispatched.length+' despacho(s) pendiente(s) de confirmar peso');
 const overdue=overdueAmount();
 if(overdue>0)alerts.push('Cartera vencida · '+money(overdue));
 const alertHtml=alerts.length?alerts.map(a=>`<button type="button" class="dash-alert" onclick="go('${alertPage(a)}')">${safe(a)} ›</button>`).join(''):'<div class="dash-ok">✓ Sin pendientes prioritarios</div>';
 const allSales=db.sales.reduce((a,s)=>a+Number(s.total||0),0);
 const costs=db.payments.filter(p=>p.kind==='gasto').reduce((a,p)=>a+Number(p.amount||0),0);
 return `<div class="dash-shell">${notice141()}${search141()}${active.map(pending137).join("")}${gaps.some(r=>r[0]<date())?'<button class="warn137" onclick="openFeedGaps()">Hay consumos anteriores por revisar ›</button>':''}${overdueAmount()>0?`<button class="warn137" onclick="goTab('ventas','cartera')">Cartera vencida · ${money(overdueAmount())} ›</button>`:''}
 <div class="dash-kpis">
  <button class="dash-kpi green-kpi" onclick="go('ventas')"><span class="kpi-icon">▤</span><div><small>Ventas acumuladas</small><strong>${money(allSales)}</strong><small>${db.sales.length} registros</small></div></button>
  <button class="dash-kpi green-kpi" onclick="go('finanzas')"><span class="kpi-icon">💵</span><div><small>Efectivo</small><strong>${money(cash())}</strong><small>${paymentsToday.filter(p=>p.method==='efectivo').length} cobros</small></div></button>
  <button class="dash-kpi purple-kpi" onclick="go('finanzas')"><span class="kpi-icon">💠</span><div><small>Nequi</small><strong>${money(nequi())}</strong><small>${paymentsToday.filter(p=>p.method==='nequi').length} cobros</small></div></button>
  <button class="dash-kpi blue-kpi" onclick="go('clientes')"><span class="kpi-icon">🤝</span><div><small>Cuentas por cobrar</small><strong>${money(receivable())}</strong><small>${pending} ventas pendientes</small></div></button>
  <button class="dash-kpi coral-kpi" onclick="go('clientes')"><span class="kpi-icon">🔔</span><div><small>Cartera vencida</small><strong>${money(overdueAmount())}</strong><small>Por cobrar vencido</small></div></button>
  <button class="dash-kpi blue-kpi" onclick="go('finanzas')"><span class="kpi-icon">▤</span><div><small>Caja total</small><strong>${money(cash()+nequi())}</strong></div></button><button class="dash-kpi blue-kpi" onclick="go('finanzas')"><span class="kpi-icon">₱</span><div><small>Obligaciones</small><strong>${money(pendingPurchases().reduce((n,p)=>n+purchaseBalance(p),0))}</strong></div></button>
  <button class="dash-kpi blue-kpi" onclick="go('finanzas')"><span class="kpi-icon">▤</span><div><small>Rentabilidad registrada</small><strong>${money(currentResult())}</strong></div></button>
 </div>
 <div class="dash-primary">
  <section class="dash-panel"><div class="dash-panel-title"><h2>🐓 Lotes activos (${active.length})</h2><button class="small-green" onclick="go('lotes')">+ Nuevo lote</button></div>${lotCards}</section>
  <section class="dash-panel"><div class="dash-panel-title"><h2>▦ Guía de hoy</h2><button class="tiny-link" onclick="go('guia')">Ver guía completa ›</button></div>${current?`${active.length>1?`<label for="dashboard-lot">Lote de la guía</label><select id="dashboard-lot" onchange="dashboardLot=this.value;render()">${active.map(l=>`<option value="${safe(l.id)}" ${l.id===current.id?'selected':''}>${safe(l.name)}</option>`).join('')}</select>`:''}${d>guideLimit(current)?'<p>Guía del lote finalizada. Consulta la dosificación con el responsable técnico y registra el alimento en Consumos.</p>'+envPanel(current):`<div class="guide-grid"><div class="guide-main"><span class="day-stage">Día ${d} · ${d<=21?'Inicio':'Engorde'} · ${safe(current.name)}</span><div class="feed-inline"><img src="assets/saco_${stage}.png" alt="Concentrado"><div><small>Concentrado</small><strong>${feedName(stage)}</strong></div></div><div class="feed-total"><span>Dosificación del día</span><strong>${feedWeight(total/1000)}</strong><small>${g} g por pollo · ${q} aves</small></div><h3>Próximo suministro</h3>${nextMealText(current,d)}<h3>Horarios de alimentación</h3><div class="meal-grid">${times.map((t,i)=>`<div class="meal-pill"><small>${t}</small><strong>${feedWeight((feedToday(current.id)?.portions?.[i]??plannedMeals(current,d)[i])/1000)}</strong></div>`).join('')}</div></div>${envPanel(current)}</div>`}`:'<div class="empty-dash">Sin lote activo.</div>'}</section>
 </div>
 <div class="dash-secondary">
  <section class="dash-panel"><div class="dash-panel-title"><h2>▣ Inventario de alimento</h2><button class="tiny-link" onclick="go('inventario')">Ver inventario ›</button></div><div class="inventory-line"><img class="stock-photo" src="assets/saco_inicio.png" alt="Alimento iniciación"><div><strong>Italcol Pollito Iniciación</strong><small>Disponible</small></div><b>${feedWeight(stock('inicio'))}</b></div><div class="inventory-line"><img class="stock-photo" src="assets/saco_engorde.png" alt="Alimento engorde"><div><strong>Italcol Súper Pollo Engorde Dorado</strong><small>Disponible</small></div><b>${feedWeight(stock('engorde'))}</b></div></section>
  <section class="dash-panel"><div class="dash-panel-title"><h2>📊 Finanzas del negocio</h2><button class="tiny-link" onclick="go('finanzas')">Ver finanzas ›</button></div><div class="result-line"><span>Ventas registradas</span><strong>${money(allSales)}</strong></div><div class="result-line"><span>Gastos pagados</span><strong>${money(costs)}</strong></div><div class="result-line"><span>Saldo Nequi</span><strong>${money(nequi())}</strong></div><div class="result-line"><span>Saldo efectivo</span><strong>${money(cash())}</strong></div></section>
  <section class="dash-panel"><div class="dash-panel-title"><h2>◉ Resumen general del negocio</h2></div><div class="summary-count"><span>🐓 Pollos vivos</span><b>${live}</b></div><div class="summary-count"><span>📦 Beneficiados disponibles</span><b>${available().length}</b></div><div class="summary-count"><span>💳 Cartera pendiente</span><b>${money(receivable())}</b></div><div class="summary-count"><span>🌤️ Clima exterior</span><b id="sector-summary">${weather?num(weather.current)+' °C':'Sin dato reciente'}</b></div></section>
 </div>
 <div class="grid">${[['consumos','Consumos'],['ambiente','Manejo ambiental'],['beneficio','Beneficio'],['ventas','Comercial'],['tratamientos','Sanidad'],['finanzas','Finanzas'],['respaldo','Configuración']].map(([p,t])=>`<button class="btn secondary" onclick="go('${p}')">${t} ›</button>`).join('')}</div>${viewForecastCompact()}<div class="dash-bottom"><section class="dash-panel"><div class="dash-panel-title"><h2>⚡ Accesos rápidos</h2></div><div class="quick-grid"><button onclick="goForm('ventas','venta')"><span>✚</span>Registrar venta</button><button onclick="goForm('beneficio','beneficio-grupo')"><span>⚖</span>Registrar beneficio</button><button onclick="goForm('inventario','compra')"><span>🛒</span>Registrar compra</button><button onclick="goForm('finanzas','compra-mixta')"><span>▤</span>Registrar gasto</button><button onclick="goForm('consumos','alimentacion')"><span>📦</span>Registrar consumo</button><button onclick="goForm('clientes','cliente')"><span>👥</span>Nuevo cliente</button></div></section><section class="dash-panel"><div class="dash-panel-title"><h2>🔔 Alertas y pendientes (${alerts.length})</h2></div>${alertHtml}</section></div>
 </div>`}