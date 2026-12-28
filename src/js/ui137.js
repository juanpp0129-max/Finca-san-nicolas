
/* UI-only: decorates existing rendered states; never accesses business data or storage. */
(()=>{
 const view=document.getElementById('view'),aside=document.querySelector('body > aside'),main=document.querySelector('body > main'),bottom=document.querySelector('.mobile-bottom'),backdrop=document.querySelector('.farm-menu-backdrop');
 const mobile=matchMedia('(max-width: 850px)');let wasOpen=false;
 const norm=s=>(s||'').trim().toLocaleLowerCase('es-CO').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const amount=s=>{const v=String(s||'').trim();return /^\s*(?:[-−]\s*\$?|\$\s*[-−])\s*\d/.test(v)?'negative':/\d*[1-9]/.test(v)?'positive':'zero'};
 const debt=/^(?:cartera vencida|vencida|faltante total proyectado(?: · provisional)?|necesidad de abastecimiento|faltante|deficit)(?:\s*\([^)]*\))?$/;
 const pendingDebt=/^(?:obligaciones(?: pendientes)?|valor pendiente|por pagar|deuda(?: pendiente)?|saldo pendiente|saldo por pagar)(?:\s*\([^)]*\))?$/;
 function decorate(){
   decorate145(view);
   
   for(const el of view.querySelectorAll('.dash-kpi,.module-row,.record-line,.alert-detail-row,.summary-metrics > div,.grid > .card')){
     const label=el.querySelector(':scope > small,:scope > span,:scope > .muted,:scope > div > small'), val=el.querySelector(':scope > strong,:scope > b,:scope > .metric,:scope > div > strong');
     if(!label||!val)continue;const t=norm(label.textContent),v=amount(val.textContent);const critical=v==='negative'||(debt.test(t)&&v==='positive')||!!val.querySelector('.shortage')||val.classList.contains('shortage');el.classList.toggle('farm-critical',critical);el.classList.toggle('f48-state-danger',critical);el.classList.toggle('f48-state-warn',!critical&&pendingDebt.test(t)&&v==='positive');
   }
   for(const el of view.querySelectorAll('.module-card strong,.module-row strong,.record-line strong,.summary-metrics b,.metric,.result-line strong')){el.classList.toggle('farm-critical-value',amount(el.textContent)==='negative');}
   for(const el of view.querySelectorAll('.dash-alert')){const title=norm(el.querySelector('b')?.textContent);el.classList.toggle('farm-critical',el.classList.contains('supply-card-late')||/^(empaques|cartera vencida|recepcion vencida|consumos pendientes de registro|hora de recepcion pendiente|datos de recepcion pendientes)$/.test(title));el.classList.toggle('farm-soon',el.classList.contains('supply-card-soon')||/^(proxima recepcion|despachos|obligaciones(?: pendientes)?)$/.test(title));el.classList.toggle('f48-state-danger',el.classList.contains('farm-critical'));el.classList.toggle('f48-state-warn',!el.classList.contains('farm-critical')&&el.classList.contains('farm-soon'));el.classList.toggle('f48-state-ok',el.classList.contains('supply-card-ok'));}
   for(const el of view.querySelectorAll('.tablewrap tr')){const table=el.closest('table');if(!table||el.parentElement?.tagName==='THEAD')continue;const headers=[...table.querySelectorAll('thead th')].map(x=>norm(x.textContent));[...el.querySelectorAll('td')].forEach((td,i)=>{const v=amount(td.textContent);const critical=v==='negative'||(debt.test(headers[i]||'')&&v==='positive');td.classList.toggle('farm-critical-value',critical);td.classList.toggle('f48-state-warn',!critical&&pendingDebt.test(headers[i]||'')&&v==='positive');});}
 }
 function sync(){const open=mobile.matches&&document.body.classList.contains('menu-open');main.inert=open;bottom.inert=open;aside.inert=mobile.matches&&!open;backdrop.setAttribute('aria-hidden',String(!open));aside.setAttribute('aria-modal',String(open));aside.setAttribute('role',open?'dialog':'complementary');aside.setAttribute('aria-label','Menú de la finca');const menu=bottom.querySelector('[data-nav="menu"]');menu?.setAttribute('aria-expanded',String(open));if(open&&!wasOpen)aside.querySelector('.mobile-menu')?.focus({preventScroll:true});if(!open&&wasOpen&&(aside.contains(document.activeElement)||document.activeElement===document.body))menu?.focus({preventScroll:true});wasOpen=open;}
 backdrop.addEventListener('click',()=>{if(document.body.classList.contains('menu-open'))toggleMenu()});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mobile.matches&&document.body.classList.contains('menu-open')){e.preventDefault();e.stopPropagation();toggleMenu();}});
 new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:['class']});mobile.addEventListener('change',sync);new MutationObserver(decorate).observe(view,{childList:true,subtree:true,characterData:true});sync();decorate();
})();
