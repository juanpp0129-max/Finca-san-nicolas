const views={inicio:dashboardR2,lotes:productionR3,guia:guideR2,ambiente:viewAmbiente,consumos:consumptionR2,inventario:inventoryR2,beneficio:viewBeneficio,ventas:commercialR2,clientes:viewClientes,finanzas:financeR2,tratamientos:viewTratamientos,respaldo:settingsR2};function toggleMenu(){document.body.classList.toggle('menu-open');const b=document.querySelector('.mobile-menu');if(b)b.setAttribute('aria-expanded',document.body.classList.contains('menu-open')?'true':'false')}function go(p){navigateRecord(p,'')}function markLayout149(root){
 for(const node of root.querySelectorAll('.card,.section-card')) {
  if(node.querySelector(':scope > form[data-action]'))node.classList.add('f49-form-card');
  if(node.querySelector(':scope > .tablewrap,:scope > .records'))node.classList.add('f49-list-panel');
 }
 for(const n of root.querySelectorAll('.f49-inventory-product')){n.dataset.product=n.classList.contains('f49-product-inicio')?'inicio':'engorde'}
}