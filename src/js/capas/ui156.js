/* Finca San Nicolás 1.56.0 · lector de QR y exportar PDF (29 dic 2026).
   Capa aditiva sobre 1.55.0: no cambia el manejo, la tabla de alimentación,
   los horarios ni los registros guardados.

   - Lector de QR: toma una foto o elige una imagen del teléfono y decodifica
     el QR en el propio teléfono (jsQR embebido, sin conexión). Abre la ficha
     del pollo, la venta, el apartado o el ave de seguimiento que corresponde;
     si el código no es de la finca avisa «Ese código no es de esta finca».
   - Exportar PDF: desde Finanzas → Rentabilidad, Ventas y Respaldos. Genera
     un PDF legible sin conexión (encabezado, período, resumen, tabla, pesos
     sin decimales, fechas locales y fecha/hora de generación) y lo guarda con
     el mismo mecanismo que la copia JSON (FincaAndroid.exportFile; en
     navegador se descarga el archivo). */
(()=>{
 'use strict';

 const P156_VERSION = '1.61.0';
 const P156_ESCUELA = 'Ese código no es de esta finca';

 /* ================================================================== */
 /* Utilidades generales                                                */
 /* ================================================================== */
 function p156Esc(v){ return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
 function p156Norm(v){ return String(v==null?'':v).trim().toUpperCase().replace(/\s+/g,' '); }
 function p156Peso(v){
  const n=Number(v);
  if(!Number.isFinite(n)) return 'No disponible';
  const neg=n<0, abs=Math.round(Math.abs(n));
  return (neg?'-$ ':'$ ')+String(abs).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
 }
 function p156FechaCorta(v){
  const s=String(v==null?'':v).slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(s)) return s||'—';
  return s.slice(8)+'/'+s.slice(5,7)+'/'+s.slice(0,4);
 }
 function p156Num(v,dec=0){
  const n=Number(v); if(!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat('es-CO',{minimumFractionDigits:dec,maximumFractionDigits:dec}).format(n);
 }
 function p156PesoKg(g){ const n=Number(g); if(!Number.isFinite(n)||n<=0) return '—'; return p156Num(n/1000,3)+' kg'; }
 /* Fecha y hora local de Bogotá (UTC-5 todo el año, sin horario de verano). */
 function p156Sello(d){
  const t=new Date((d?d.getTime():Date.now())-5*3600000);
  const dd=String(t.getUTCDate()).padStart(2,'0'), mm=String(t.getUTCMonth()+1).padStart(2,'0'), yy=t.getUTCFullYear();
  const h=t.getUTCHours(), mi=String(t.getUTCMinutes()).padStart(2,'0');
  const h12=(h%12)||12, ampm=h<12?'a. m.':'p. m.';
  return dd+'/'+mm+'/'+yy+', '+String(h12).padStart(2,'0')+':'+mi+' '+ampm+' (Bogotá)';
 }
 function p156SelloPdf(d){
  const t=new Date((d?d.getTime():Date.now())-5*3600000);
  const pad=n=>String(n).padStart(2,'0');
  return 'D:'+t.getUTCFullYear()+pad(t.getUTCMonth()+1)+pad(t.getUTCDate())+pad(t.getUTCHours())+pad(t.getUTCMinutes())+'00-05\'00\'';
 }
 function p156DiaArchivo(){ return date().split('-').reverse().join('-'); }

 /* ================================================================== */
 /* Estilos (se suman a la hoja única de la app, sin crear otra)        */
 /* ================================================================== */
 const P156_CSS=`
 /* 1.56 · lector QR y PDF */
 .p156-acciones{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 8px}
 .p156-acciones .btn{min-height:44px}
 .p156-archivo{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;overflow:hidden!important}
 .p156-lector-botones{display:grid;grid-template-columns:1fr;gap:8px;margin:8px 0}
 .p156-lector-botones .btn{width:100%;min-height:48px}
 .p156-estado{min-height:20px;font-size:13px;color:#831c24;margin:6px 0;line-height:1.35}
 .p156-estado.ok{color:#14532d}
 .p156-lector-vista{margin:6px 0}
 .p156-lector-vista img{display:block;max-width:100%;max-height:170px;border-radius:8px;border:1px solid #cbd5e1}
 .p156-manual{margin:8px 0 2px}
 .p156-manual-fila{display:flex;gap:6px}
 .p156-manual-fila input{flex:1;min-width:0}
 .p156-ficha-codigo{font-size:20px;font-weight:800;letter-spacing:.02em;margin:2px 0 8px;color:#1f3d2e}
 .p156-ficha-datos{display:grid;gap:6px;margin:6px 0 10px}
 .p156-ficha-datos>div{display:flex;justify-content:space-between;gap:10px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;font-size:13px;line-height:1.35}
 .p156-ficha-datos span{color:#475569}
 .p156-ficha-datos strong{text-align:right;overflow-wrap:anywhere}
 .p156-aviso-codigo{margin:4px 0 8px;color:#831c24;font-weight:650}
 .p156-pdf-card .actions{display:grid;grid-template-columns:1fr;gap:8px}
 .p156-pdf-card .actions .btn{width:100%;min-height:46px}
 @media(min-width:640px){
  .p156-lector-botones,.p156-pdf-card .actions{grid-template-columns:repeat(2,minmax(0,1fr))}
 }
`;
 function p156AgregarEstilos(){
  try{
   const main=document.getElementById('p2-estilos-154');
   if(main){ if(main.dataset.p156!=='1'){ main.dataset.p156='1'; main.textContent+='\n'+P156_CSS; } return; }
   const st=document.createElement('style'); st.id='p156-estilos'; st.textContent=P156_CSS; document.head.appendChild(st);
  }catch(e){ console.error('1.56 estilos',e); }
 }

 /* ================================================================== */
 /* LECTOR DE QR                                                        */
 /* ================================================================== */
 function p156LeerCanvas(img, maxDim){
  const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
  if(!w||!h) return null;
  const scale=Math.min(1, maxDim/Math.max(w,h));
  const cw=Math.max(1,Math.round(w*scale)), chh=Math.max(1,Math.round(h*scale));
  const c=document.createElement('canvas'); c.width=cw; c.height=chh;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  if(!ctx) return null;
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,cw,chh);
  ctx.drawImage(img,0,0,cw,chh);
  try{
   const data=ctx.getImageData(0,0,cw,chh);
   if(typeof window.jsQR!=='function') return null;
   const res=window.jsQR(data.data,cw,chh,{inversionAttempts:'attemptBoth'});
   return res&&res.data?String(res.data).trim():null;
  }catch(e){ console.error('1.56 decode',e); return null; }
 }
 function p156DecodificarImagen(img){
  if(typeof window.jsQR!=='function') throw Error('El lector no está disponible en esta versión');
  const w=img.naturalWidth||img.width, h=img.naturalHeight||img.height;
  const maxBase=Math.max(w,h);
  const intentos=[];
  if(maxBase>1600) intentos.push(1600);
  intentos.push(Math.min(maxBase,1200), Math.min(maxBase,800), Math.min(maxBase,500));
  const vistos=new Set();
  for(const dim of intentos){
   const key=Math.max(1,Math.round(dim));
   if(vistos.has(key)) continue; vistos.add(key);
   const texto=p156LeerCanvas(img,key);
   if(texto) return texto;
  }
  return null;
 }
 function p156LeerArchivo(file){
  return new Promise((resolve,reject)=>{
   if(!file) return resolve(null);
   const url=URL.createObjectURL(file);
   const img=new Image();
   img.onload=()=>{
    try{ const texto=p156DecodificarImagen(img); resolve(texto); }
    catch(e){ reject(e); }
    finally{ try{URL.revokeObjectURL(url);}catch(e){} }
   };
   img.onerror=()=>{ try{URL.revokeObjectURL(url);}catch(e){} reject(Error('No se pudo abrir la imagen')); };
   img.src=url;
  });
 }
 function p156LeerArchivoDataUrl(dataUrl){
  return new Promise((resolve,reject)=>{
   const img=new Image();
   img.onload=()=>{ try{ resolve(p156DecodificarImagen(img)); }catch(e){ reject(e); } };
   img.onerror=()=>reject(Error('No se pudo abrir la imagen'));
   img.src=dataUrl;
  });
 }

 /* --- búsqueda del código en los registros de la finca --- */
 function p156BuscarCodigo(texto){
  const cod=p156Norm(texto);
  if(!cod) return null;
  const bird=db.birds.find(b=>p156Norm(b.code)===cod);
  if(bird) return {tipo:'pollo', bird};
  const tracked=db.trackedBirds.find(t=>p156Norm(t.code)===cod);
  if(tracked) return {tipo:'ave', tracked};
  const sale=db.sales.find(s=>p156Norm(s.code)===cod);
  if(sale) return {tipo:'venta', sale};
  const res=db.reservations.find(r=>p156Norm(r.code)===cod);
  if(res) return {tipo:'apartado', reservation:res};
  // Un código de seguimiento ya beneficiado guarda su código de beneficio (P-XXXX).
  const benef=db.trackedBirds.find(t=>t.benefitCode&&p156Norm(t.benefitCode)===cod);
  if(benef) return {tipo:'ave', tracked:benef};
  return null;
 }
 function p156DetallePorCodigo(texto){ return p156BuscarCodigo(texto); }

 /* --- diálogos --- */
 function p156CerrarDialogo(sel){ const d=document.querySelector(sel); if(d){ try{d.close();}catch(e){} d.remove(); } }
 function p156CerrarLector(){ p156CerrarDialogo('#p156-lector'); }
 function p156CerrarFicha(){ p156CerrarDialogo('#p156-ficha'); }
 function p156LimpiarLector(){
  const estado=document.getElementById('p156-estado'); if(estado){ estado.textContent=''; estado.className='p156-estado'; }
  const vista=document.getElementById('p156-lector-vista'); if(vista){ vista.hidden=true; vista.innerHTML=''; }
  const man=document.getElementById('p156-manual-codigo'); if(man) man.value='';
 }
 function p156AbrirLector(){
  try{ p156CerrarFicha(); }catch(e){}
  p156CerrarLector(); p156LimpiarLector();
  const dlg=document.createElement('dialog');
  dlg.className='stock-count p2-dialogo p156-lector'; dlg.id='p156-lector';
  dlg.innerHTML=`<form method="dialog" class="p2-dialogo-form p156-lector-form">
   <h2>Leer código QR</h2>
   <p class="p2-dialogo-texto">Toma una foto de la etiqueta o elige una imagen del teléfono. El código se lee en el teléfono, sin conexión.</p>
   <div class="p156-lector-botones">
    <button type="button" class="btn" data-p156-accion="camara" onclick="document.getElementById('p156-camara').click()">Tomar foto</button>
    <button type="button" class="btn secondary" data-p156-accion="galeria" onclick="document.getElementById('p156-galeria').click()">Elegir imagen</button>
   </div>
   <input class="p156-archivo" id="p156-camara" type="file" accept="image/*" capture="environment" aria-label="Tomar foto de la etiqueta QR" onchange="p156AlCambiarArchivo(event)">
   <input class="p156-archivo" id="p156-galeria" type="file" accept="image/*" aria-label="Elegir imagen de la etiqueta QR" onchange="p156AlCambiarArchivo(event)">
   <div class="p156-lector-vista" id="p156-lector-vista" hidden></div>
   <p class="p156-estado" id="p156-estado" role="status" aria-live="polite"></p>
   <div class="p156-manual">
    <label for="p156-manual-codigo">O escribe el código</label>
    <div class="p156-manual-fila"><input id="p156-manual-codigo" type="text" autocomplete="off" placeholder="P-0001" aria-label="Código de la etiqueta"><button type="button" class="btn secondary" onclick="p156BuscarManual()">Buscar</button></div>
   </div>
   <div class="actions p2-dialogo-btns"><button type="button" class="btn secondary" data-p156-accion="cerrar" onclick="p156CerrarLector()">Cerrar</button></div>
  </form>`;
  document.body.appendChild(dlg);
  try{ dlg.showModal(); }catch(e){ dlg.setAttribute('open',''); }
 }
 function p156Estado(texto, ok){
  const el=document.getElementById('p156-estado');
  if(el){ el.textContent=texto||''; el.className='p156-estado'+(ok?' ok':''); }
  if(texto) try{ toast141(texto); }catch(e){}
 }
 function p156Preview(file){
  const vista=document.getElementById('p156-lector-vista');
  if(!vista) return;
  try{
   const url=URL.createObjectURL(file);
   vista.hidden=false;
   vista.innerHTML='<img alt="Etiqueta QR elegida" src="'+url+'">';
   setTimeout(()=>{ try{URL.revokeObjectURL(url);}catch(e){} }, 30000);
  }catch(e){}
 }
 async function p156AlCambiarArchivo(ev){
  const inp=ev&&ev.target; const file=inp&&inp.files&&inp.files[0];
  if(inp) inp.value='';
  if(!file) return;
  try{
   p156Estado('Leyendo la imagen…', true);
   p156Preview(file);
   let texto=null;
   try{ texto=await p156LeerArchivo(file); }catch(e){ p156Estado(e.message||'No se pudo abrir la imagen'); return; }
   if(!texto){ p156Estado('No se encontró un código QR en la imagen. Acerca la cámara o usa una foto más nítida.'); return; }
   await p156ProcesarTexto(texto);
  }catch(e){ console.error('1.56 lector',e); p156Estado('No se pudo leer la imagen: '+(e.message||e)); }
 }
 async function p156BuscarManual(){
  const inp=document.getElementById('p156-manual-codigo');
  const texto=inp?String(inp.value||'').trim():'';
  if(!texto){ p156Estado('Escribe el código de la etiqueta.'); return; }
  await p156ProcesarTexto(texto);
 }
 function p156NoReconocido(){
  const msg=P156_ESCUELA;
  const estado=document.getElementById('p156-estado');
  if(estado){ estado.textContent=msg; estado.className='p156-estado'; }
  try{ toast141(msg); }catch(e){}
  if(!estado){
   if(typeof window.p2Dialogo154==='function') window.p2Dialogo154('Código no reconocido',msg,[{label:'Entendido',value:true,primary:true}]);
   else alert(msg);
  }
  return null;
 }
 async function p156ProcesarTexto(texto){
  const r=p156BuscarCodigo(texto);
  if(!r) return p156NoReconocido();
  p156CerrarLector();
  await p156AbrirResultado(r);
  return r;
 }
 async function p156AbrirResultado(r){
  try{
   if(r.tipo==='pollo'){ await goTab('beneficio'); p156MostrarFichaPollo(r.bird); }
   else if(r.tipo==='venta'){ await goTab('ventas','historial'); p156MostrarFichaVenta(r.sale); }
   else if(r.tipo==='apartado'){ await goTab('ventas','historial'); p156MostrarFichaApartado(r.reservation); }
   else if(r.tipo==='ave'){ await goTab('lotes'); p156MostrarFichaAve(r.tracked); }
  }catch(e){ console.error('1.56 resultado',e); }
 }

 /* --- fichas de resultado --- */
 function p156Dato(etiqueta,valor){ return '<div><span>'+p156Esc(etiqueta)+'</span><strong>'+p156Esc(valor==null?'—':valor)+'</strong></div>'; }
 function p156AbrirFicha(tipo,codigo,html,botones){
  p156CerrarFicha();
  const dlg=document.createElement('dialog');
  dlg.className='stock-count p2-dialogo p156-ficha'; dlg.id='p156-ficha';
  dlg.dataset.p156Tipo=tipo; dlg.dataset.p156Codigo=codigo||'';
  dlg.innerHTML=`<form method="dialog" class="p2-dialogo-form"><h2>${p156Esc(tipo==='pollo'?'Ficha del pollo':tipo==='venta'?'Detalle de la venta':tipo==='apartado'?'Detalle del apartado':tipo==='ave'?'Ficha del ave':'Detalle')}</h2>
   <p class="p156-ficha-codigo">${p156Esc(codigo||'')}</p>
   <div class="p156-ficha-datos">${html}</div>
   <div class="actions p2-dialogo-btns p156-ficha-btns">${botones}</div></form>`;
  document.body.appendChild(dlg);
  try{ dlg.showModal(); }catch(e){ dlg.setAttribute('open',''); }
 }
 function p156PolloVentaDe(b){
  return db.sales.find(s=>(s.birds||[s.bird]).includes(b.id))||db.sales.find(s=>String(s.code||'').split(',').map(x=>p156Norm(x)).includes(p156Norm(b.code)));
 }
 function p156MostrarFichaPollo(b){
  if(!b) return;
  const l=lot(b.lot);
  let costoLibra='—', costo='Sin costo', provisional='';
  try{
   const cp=birdProduction(b), g=grams(b);
   if(cp!==null){ costo=p156Peso(cp); if(g) costoLibra=p156Peso(cp*500/g); const lp=lotProduction(b.lot); if(lp&&!lp.complete) provisional=' · Provisional'; }
  }catch(e){}
  const res=b.reservation?db.reservations.find(r=>r.id===b.reservation):null;
  const estado=b.sold?'Vendido':res?(res.status==='dispatched'?'Despachado':'Apartado'):'Disponible';
  let html=p156Dato('Lote',l?l.name:'—')+
   p156Dato('Fecha de beneficio',p156FechaCorta(b.date||'Sin fecha'))+
   p156Dato('Peso',fmtWeight(grams(b)))+
   p156Dato('Costo por libra',costoLibra)+
   p156Dato('Costo del pollo',costo+provisional)+
   p156Dato('Estado',estado);
  const trk=db.trackedBirds.find(t=>t.id===(b.trackingId||b.homeTrackingId));
  if(trk) html+=p156Dato('Ave de seguimiento',trk.code||'—');
  const venta=p156PolloVentaDe(b);
  if(venta){
   const cli=db.clients.find(c=>c.id===venta.client);
   html+=p156Dato('Venta',venta.code||'—')+
    p156Dato('Cliente',cli?cli.name:'Ocasional')+
    p156Dato('Fecha de venta',p156FechaCorta(venta.date))+
    p156Dato('Total de la venta',p156Peso(venta.total))+
    p156Dato('Saldo pendiente',p156Peso(Math.max(0,Math.round((venta.total-spent(venta))*100)/100)));
  }
  let botones='';
  botones+='<button type="button" class="btn secondary" data-p156-ir="beneficio" onclick="p156IrBeneficio()">Ver en Beneficio</button>';
  if(venta) botones+='<button type="button" class="btn secondary" data-p156-ir="venta" onclick="p156IrVenta('+JSON.stringify(venta.id).replace(/"/g,'&quot;')+')">Ver venta</button>';
  botones+='<button type="button" class="btn" data-p156-leer-otro="1" onclick="p156AbrirLector()">Leer otro QR</button>';
  botones+='<button type="button" class="btn secondary" data-p156-cerrar="1" onclick="p156CerrarFicha()">Cerrar</button>';
  p156AbrirFicha('pollo',b.code,html,botones);
 }
 function p156MostrarFichaVenta(s){
  if(!s) return;
  const cli=db.clients.find(c=>c.id===s.client);
  const bs=(s.birds||(s.bird?[s.bird]:[])).map(id=>db.birds.find(b=>b.id===id)).filter(Boolean);
  const peso=Number.isFinite(Number(s.receivedGrams))&&Number(s.receivedGrams)>0?Number(s.receivedGrams):(Number(s.shippedGrams||0)||bs.reduce((n,b)=>n+grams(b),0));
  const cobrado=spent(s), saldo=Math.max(0,Math.round((s.total-cobrado)*100)/100);
  const html=p156Dato('Cliente',cli?cli.name:'Ocasional')+
   p156Dato('Fecha',p156FechaCorta(s.date))+
   p156Dato('Pollos',bs.length?bs.map(b=>b.code).join(', '):(s.code||'—'))+
   p156Dato('Peso',p156PesoKg(peso))+
   p156Dato('Precio',p156Peso(s.price)+(s.unit==='kg'?' / kg':' / libra'))+
   p156Dato('Total',p156Peso(s.total))+
   p156Dato('Cobrado',p156Peso(cobrado))+
   p156Dato('Saldo pendiente',p156Peso(saldo))+
   p156Dato('Forma de pago',({nequi:'Nequi',efectivo:'Efectivo',credito:'Crédito'})[s.method]||s.method||'—')+
   (s.dueDate?p156Dato('Vence',p156FechaCorta(s.dueDate)):'');
  const botones='<button type="button" class="btn secondary" data-p156-ir="ventas" onclick="p156IrVentas()">Ver en Ventas</button>'+
   '<button type="button" class="btn" data-p156-leer-otro="1" onclick="p156AbrirLector()">Leer otro QR</button>'+
   '<button type="button" class="btn secondary" data-p156-cerrar="1" onclick="p156CerrarFicha()">Cerrar</button>';
  p156AbrirFicha('venta',s.code||'Venta',html,botones);
 }
 function p156MostrarFichaApartado(r){
  if(!r) return;
  const cli=db.clients.find(c=>c.id===r.client);
  const html=p156Dato('Cliente',cli?cli.name:'Ocasional')+
   p156Dato('Fecha',p156FechaCorta(r.date))+
   p156Dato('Pollos',r.code||'—')+
   p156Dato('Peso de finca',p156PesoKg(r.shippedGrams))+
   p156Dato('Estado',r.status==='dispatched'?'Despachado · pendiente de peso':'Apartado en nevera');
  const botones='<button type="button" class="btn secondary" data-p156-ir="ventas" onclick="p156IrVentas()">Ver en Ventas</button>'+
   '<button type="button" class="btn" data-p156-leer-otro="1" onclick="p156AbrirLector()">Leer otro QR</button>'+
   '<button type="button" class="btn secondary" data-p156-cerrar="1" onclick="p156CerrarFicha()">Cerrar</button>';
  p156AbrirFicha('apartado',r.code||'Apartado',html,botones);
 }
 function p156MostrarFichaAve(t){
  if(!t) return;
  const o=lot(t.origin), c=lot(t.currentLot);
  const est=t.status==='vivo'?'Vivo':t.status==='muerte'?'Baja':t.status==='regresado'?'Regresó al origen':t.status==='beneficiado'?'Beneficiado':t.status||'—';
  const html=p156Dato('Lote de origen',o?o.name:'—')+
   p156Dato('Lote actual',c?c.name:'—')+
   p156Dato('Estado',est)+
   (t.benefitCode?p156Dato('Código de beneficio',t.benefitCode):'')+
   (Number.isFinite(Number(t.priorGrams))&&Number(t.priorGrams)>0?p156Dato('Alimento acumulado',p156Num(t.priorGrams)+' g'):'');
  const botones='<button type="button" class="btn secondary" data-p156-ir="lotes" onclick="p156IrLotes()">Ver en Lotes</button>'+
   '<button type="button" class="btn" data-p156-leer-otro="1" onclick="p156AbrirLector()">Leer otro QR</button>'+
   '<button type="button" class="btn secondary" data-p156-cerrar="1" onclick="p156CerrarFicha()">Cerrar</button>';
  p156AbrirFicha('ave',t.code||'Ave',html,botones);
 }
 async function p156IrBeneficio(){ p156CerrarFicha(); await goTab('beneficio'); }
 async function p156IrVenta(id){ p156CerrarFicha(); await goTab('ventas','historial'); const s=db.sales.find(x=>x.id===id); if(s) p156MostrarFichaVenta(s); }
 async function p156IrVentas(){ p156CerrarFicha(); await goTab('ventas','historial'); }
 async function p156IrLotes(){ p156CerrarFicha(); await goTab('lotes'); }
 function p156VerDetallePollo(id){
  const b=db.birds.find(x=>x.id===id);
  if(!b){ try{ toast141('No se encontró el pollo'); }catch(e){} return; }
  p156MostrarFichaPollo(b);
 }
 function p156BotonLeerQr(extra){
  return '<button type="button" class="btn secondary p156-leer-btn" data-p156-accion="leer-qr" onclick="p156AbrirLector()">Leer QR</button>';
 }
 function p156Acciones(extraHtml){
  return '<div class="p156-acciones">'+p156BotonLeerQr()+ (extraHtml||'') +'</div>';
 }
 function p156BotonPdf(tipo){
  return '<button type="button" class="btn p156-pdf-btn" data-p156-pdf="'+tipo+'" onclick="p156DescargarPdf(\''+tipo+'\')">Descargar PDF</button>';
 }

 window.p156AbrirLector=p156AbrirLector;
 window.p156CerrarLector=p156CerrarLector;
 window.p156CerrarFicha=p156CerrarFicha;
 window.p156AlCambiarArchivo=p156AlCambiarArchivo;
 window.p156BuscarManual=p156BuscarManual;
 window.p156ProcesarTexto=p156ProcesarTexto;
 window.p156LeerArchivo=p156LeerArchivo;
 window.p156LeerArchivoDataUrl=p156LeerArchivoDataUrl;
 window.p156BuscarCodigo=p156BuscarCodigo;
 window.p156DetallePorCodigo=p156DetallePorCodigo;
 window.p156VerDetallePollo=p156VerDetallePollo;
 window.p156IrBeneficio=p156IrBeneficio;
 window.p156IrVenta=p156IrVenta;
 window.p156IrVentas=p156IrVentas;
 window.p156IrLotes=p156IrLotes;
 window.p156MostrarFichaPollo=p156MostrarFichaPollo;

 /* ================================================================== */
 /* GENERADOR DE PDF (escritura propia, sin librerías, 100% ASCII)      */
 /* ================================================================== */
 const P156_WINANSI={'á':0xe1,'é':0xe9,'í':0xed,'ó':0xf3,'ú':0xfa,'ü':0xfc,'ñ':0xf1,'Á':0xc1,'É':0xc9,'Í':0xcd,'Ó':0xd3,'Ú':0xda,'Ü':0xdc,'Ñ':0xd1,'¿':0xbf,'¡':0xa1,'°':0xb0,'·':0xb7,'—':0x97,'–':0x96,'…':0x85,'“':0x93,'”':0x94,'‘':0x91,'’':0x92,'•':0x95,'€':0x80};
 function p156Ansi(ch){
  if(P156_WINANSI[ch]!==undefined) return P156_WINANSI[ch];
  const c=ch.codePointAt(0);
  if(c>=32&&c<=126) return c;
  if(c<256) return c;
  return 63;
 }
 function p156PdfTexto(s){
  let out='';
  for(const ch of String(s==null?'':s)){
   const code=p156Ansi(ch);
   if(ch==='\\') out+='\\\\';
   else if(ch==='(') out+='\\(';
   else if(ch===')') out+='\\)';
   else if(code>=32&&code<=126) out+=ch;
   else out+='\\'+code.toString(8).padStart(3,'0');
  }
  return out;
 }
 function p156AnchoTexto(txt,size,bold){
  let w=0;
  for(const ch of String(txt)){
   if('ijlI.,:;!|\'`'.includes(ch)) w+=0.28;
   else if('mwMW@'.includes(ch)) w+=0.86;
   else if(ch===' ') w+=0.28;
   else if(/[0-9]/.test(ch)) w+=0.556;
   else if(/[A-ZÁÉÍÓÚÜÑ]/.test(ch)) w+=0.72;
   else w+=0.55;
  }
  return w*size*(bold?1.05:1);
 }
 function p156Recortar(txt,ancho,size,bold){
  let t=String(txt==null?'':txt);
  if(p156AnchoTexto(t,size,bold)<=ancho) return t;
  while(t.length>1&&p156AnchoTexto(t+'…',size,bold)>ancho) t=t.slice(0,-1);
  return t+'…';
 }
 class P156Pdf{
  constructor(){
   this.ancho=595; this.alto=842; this.margen=36; this.abajo=54;
   this.paginas=[]; this.nuevaPagina();
  }
  nuevaPagina(){
   this.actual={ops:[],y:this.alto-44};
   this.paginas.push(this.actual);
   return this.actual;
  }
  espacio(h){
   if(this.actual.y-h<this.abajo) return this.nuevaPagina();
   return this.actual;
  }
  op(s){ this.actual.ops.push(s); }
  texto(txt,x,y,size,bold,color,align){
   const t=String(txt==null?'':txt);
   const w=p156AnchoTexto(t,size,bold);
   let px=x;
   if(align==='right') px=x-w;
   else if(align==='center') px=x-w/2;
   const col=color||[0.08,0.1,0.12];
   this.op('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+col[0]+' '+col[1]+' '+col[2]+' rg '+px.toFixed(2)+' '+y.toFixed(2)+' Td ('+p156PdfTexto(t)+') Tj ET');
   return w;
  }
  linea(x1,y1,x2,y2,color,grosor){
   const c=color||[0.78,0.82,0.8], g=grosor||0.5;
   this.op('q '+c[0]+' '+c[1]+' '+c[2]+' RG '+g+' w '+x1.toFixed(2)+' '+y1.toFixed(2)+' m '+x2.toFixed(2)+' '+y2.toFixed(2)+' l S Q');
  }
  rect(x,y,w,h,color){
   const c=color||[0.92,0.94,0.92];
   this.op('q '+c[0]+' '+c[1]+' '+c[2]+' rg '+x.toFixed(2)+' '+y.toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2)+' re f Q');
  }
  encabezado(titulo,periodo,hoy){
   const p=this.actual;
   p.y=this.alto-50;
   this.texto('Finca San Nicolás',this.margen,p.y,18,true,[0.12,0.33,0.26]);
   this.texto(titulo,this.margen,p.y-22,13,true,[0.08,0.1,0.12]);
   this.texto(periodo,this.margen,p.y-40,9.5,false,[0.3,0.35,0.33]);
   this.texto('Generado: '+p156Sello(hoy?new Date(hoy):undefined),this.margen,p.y-53,9,false,[0.3,0.35,0.33]);
   this.linea(this.margen,p.y-61,this.ancho-this.margen,p.y-61,[0.15,0.33,0.26],1.1);
   p.y=p.y-78;
  }
  seccion(titulo,txt){
   const p=this.espacio(24);
   this.texto(titulo,this.margen,p.y+(p===this.actual?24:0),11,true,[0.12,0.33,0.26]);
   // El título va arriba de la siguiente cosa: reubicamos y.
   return p;
  }
  tituloSeccion(titulo){
   const p=this.espacio(30);
   p.y-=19;
   this.texto(titulo,this.margen,p.y,11,true,[0.12,0.33,0.26]);
   p.y-=10;
   return p;
  }
  resumen(filas){
   for(const [etiqueta,valor] of filas){
    const p=this.espacio(19);
    const y=p.y-13;
    p.y-=17;
    this.texto(etiqueta,this.margen+2,p.y,9.2,false,[0.22,0.27,0.25]);
    this.texto(valor,this.ancho-this.margen-2,p.y,9.2,true,[0.08,0.1,0.12],'right');
   }
  }
  tabla(cabeceras,filas,anchos,alineaciones,opciones){
   opciones=opciones||{};
   const size=opciones.size||8.2, headSize=opciones.headSize||8.2;
   const rowH=opciones.rowH||15, headH=opciones.headH||17;
   const x0=this.margen;
   const dibujarCabecera=(p)=>{
    p.y-=headH;
    this.rect(x0,p.y,anchos.reduce((a,b)=>a+b,0),headH,[0.9,0.93,0.9]);
    let x=x0;
    cabeceras.forEach((h,i)=>{
     const al=alineaciones[i]||'left';
     const tx=al==='right'?x+anchos[i]-3:al==='center'?x+anchos[i]/2:x+3;
     this.texto(p156Recortar(h,anchos[i]-6,headSize,true),tx,p.y+5,headSize,true,[0.1,0.16,0.13],al);
     x+=anchos[i];
    });
    this.linea(x0,p.y,x0+anchos.reduce((a,b)=>a+b,0),p.y,[0.55,0.62,0.58],0.6);
   };
   let p=this.espacio(headH+rowH+4);
   dibujarCabecera(p);
   for(const fila of filas){
    if(p.y-rowH<this.abajo){ p=this.nuevaPagina(); dibujarCabecera(p); }
    p.y-=rowH;
    let x=x0;
    const yTexto=p.y+4.8;
    fila.forEach((celda,i)=>{
     const al=alineaciones[i]||'left';
     const tx=al==='right'?x+anchos[i]-3:al==='center'?x+anchos[i]/2:x+3;
     this.texto(p156Recortar(celda,anchos[i]-6,size,false),tx,yTexto,size,false,[0.1,0.12,0.13],al);
     x+=anchos[i];
    });
    this.linea(x0,p.y,x0+anchos.reduce((a,b)=>a+b,0),p.y,[0.86,0.9,0.87],0.4);
   }
   if(filas.length&&opciones.totales){
    if(p.y-rowH<this.abajo){ p=this.nuevaPagina(); dibujarCabecera(p); }
    p.y-=rowH+1;
    let x=x0;
    opciones.totales.forEach((celda,i)=>{
     const al=alineaciones[i]||'left';
     const tx=al==='right'?x+anchos[i]-3:al==='center'?x+anchos[i]/2:x+3;
     this.texto(p156Recortar(celda,anchos[i]-6,size+0.4,true),tx,p.y+5,size+0.4,true,[0.08,0.1,0.12],al);
     x+=anchos[i];
    });
    this.linea(x0,p.y-1,x0+anchos.reduce((a,b)=>a+b,0),p.y-1,[0.4,0.5,0.44],0.8);
   }
   p.y-=10;
  }
  parrafo(texto){
   const anchoMax=this.ancho-2*this.margen;
   const palabras=String(texto==null?'':texto).split(/\s+/);
   const lineas=[]; let linea='';
   for(const palabra of palabras){
    const prueba=linea?linea+' '+palabra:palabra;
    if(linea&&p156AnchoTexto(prueba,8.5,false)>anchoMax){ lineas.push(linea); linea=palabra; }
    else linea=prueba;
   }
   if(linea) lineas.push(linea);
   for(const l of lineas){
    const p=this.espacio(13);
    this.texto(l,this.margen,p.y-=11,8.5,false,[0.3,0.35,0.33]);
    p.y-=2;
   }
   const p=this.actual; p.y-=4;
  }
  salida(){
   const total=this.paginas.length;
   this.paginas.forEach((p,i)=>{
    const pie='Finca San Nicolás · Documento generado por la app de la finca';
    this.linea(this.margen,40,this.ancho-this.margen,40,[0.7,0.76,0.72],0.5);
    this.texto(pie,this.margen,28,7.5,false,[0.35,0.4,0.37]);
    this.texto('Página '+(i+1)+' de '+total,this.ancho-this.margen,28,7.5,false,[0.35,0.4,0.37],'right');
   });
   const objs=[];
   objs[1]='<< /Type /Catalog /Pages 2 0 R >>';
   const refs=[];
   for(let i=0;i<this.paginas.length;i++) refs.push((5+2*i)+' 0 R');
   objs[2]='<< /Type /Pages /Kids ['+refs.join(' ')+'] /Count '+this.paginas.length+' >>';
   objs[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
   objs[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
   for(let i=0;i<this.paginas.length;i++){
    const pageId=5+2*i, contId=6+2*i;
    const contenido=this.paginas[i].ops.join('\n');
    objs[pageId]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+this.ancho+' '+this.alto+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+contId+' 0 R >>';
    objs[contId]='<< /Length '+contenido.length+' >>\nstream\n'+contenido+'\nendstream';
   }
   const infoId=5+2*this.paginas.length;
   objs[infoId]='<< /Title ('+p156PdfTexto('Finca San Nicolás')+') /Producer ('+p156PdfTexto('Finca San Nicolás '+P156_VERSION)+') /CreationDate ('+p156SelloPdf()+') >>';
   let out='%PDF-1.4\n';
   const offsets=[0];
   for(let i=1;i<objs.length;i++){
    offsets[i]=out.length;
    out+=(i+' 0 obj\n'+objs[i]+'\nendobj\n');
   }
   const xref=out.length;
   out+='xref\n0 '+objs.length+'\n0000000000 65535 f \n';
   for(let i=1;i<objs.length;i++){
    out+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
   }
   out+='trailer\n<< /Size '+objs.length+' /Root 1 0 R /Info '+infoId+' 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';
   return out;
  }
 }

 /* --- datos y reportes --- */
 function p156RangoRegistros(){
  const ds=[];
  for(const s of db.sales) if(s.date) ds.push(String(s.date).slice(0,10));
  for(const m of db.moves) if(m.date) ds.push(String(m.date).slice(0,10));
  for(const l of db.lots) if(l.arrival) ds.push(String(l.arrival).slice(0,10));
  for(const b of db.birds) if(b.date) ds.push(String(b.date).slice(0,10));
  ds.sort();
  return ds.length?{desde:ds[0],hasta:date()}:null;
 }
 function p156EstadoLote(row){
  if(row.complete) return 'Lote cerrado · según registros';
  if(row.growing) return 'En crianza · faltan pesos';
  if(row.partial) return 'Parcial: faltan aves por beneficiar';
  return 'Provisional · costos pendientes';
 }
 function p156PdfRentabilidad(){
  const hoy=date();
  const rango=p156RangoRegistros();
  const periodo=rango?'Período: del '+p156FechaCorta(rango.desde)+' al '+p156FechaCorta(rango.hasta)+' (todo el registro)':'Período: sin registros · corte al '+p156FechaCorta(hoy);
  const pdf=new P156Pdf();
  pdf.encabezado('Rentabilidad',periodo);
  const res=currentResult();
  const ventas=db.sales.reduce((n,s)=>n+Number(s.total||0),0);
  const rows=f50Lots().map(l=>{ let row; try{row=lotProduction(l.id);}catch(e){row={cost:0,perLb:null};} return {l,row}; });
  const costoTotal=rows.reduce((n,x)=>n+Number(x.row.cost||0),0);
  pdf.tituloSeccion('Resumen');
  pdf.resumen([
   ['Resultado provisional',p156Peso(res)],
   ['Ventas registradas',p156Peso(ventas)],
   ['Costo registrado de los lotes',p156Peso(costoTotal)],
   ['Nequi del negocio',p156Peso(nequi())],
   ['Efectivo del negocio',p156Peso(cash())],
   ['Cartera por cobrar',p156Peso(receivable())],
   ['Lotes registrados',String(db.lots.length)]
  ]);
  pdf.tituloSeccion('Costos por lote');
  const anchos=[120,100,100,207];
  const filas=rows.map(({l,row})=>[
   l.name,
   p156Peso(row.cost),
   row.perLb===null?'Sin beneficio':p156Peso(row.perLb),
   p156EstadoLote(row)
  ]);
  pdf.tabla(['Lote','Costo registrado','Costo por libra','Estado'],filas,anchos,['left','right','right','left']);
  if(!filas.length) pdf.parrafo('Todavía no hay lotes registrados.');
  pdf.parrafo('Cifras tomadas de los registros de la app al momento de generar este documento. Los costos marcados como provisionales o en crianza pueden cambiar cuando se completen los pesos o los costos.');
  return pdf.salida();
 }
 function p156PdfVentas(){
  const hoy=date();
  const ventas=db.sales.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)));
  let periodo;
  if(ventas.length){
   const fechas=ventas.map(s=>String(s.date||'').slice(0,10)).filter(Boolean).sort();
   periodo='Período: del '+p156FechaCorta(fechas[0])+' al '+p156FechaCorta(fechas[fechas.length-1])+' · corte al '+p156FechaCorta(hoy);
  }else periodo='Período: sin ventas registradas · corte al '+p156FechaCorta(hoy);
  const pdf=new P156Pdf();
  pdf.encabezado('Ventas',periodo);
  const total=ventas.reduce((n,s)=>n+Number(s.total||0),0);
  const cobrado=ventas.reduce((n,s)=>n+spent(s),0);
  const cartera=ventas.reduce((n,s)=>n+Math.max(0,Math.round((Number(s.total||0)-spent(s))*100)/100),0);
  pdf.tituloSeccion('Resumen');
  pdf.resumen([
   ['Ventas registradas',String(ventas.length)],
   ['Total vendido',p156Peso(total)],
   ['Cobrado',p156Peso(cobrado)],
   ['Por cobrar',p156Peso(cartera)]
  ]);
  pdf.tituloSeccion('Detalle de ventas');
  const anchos=[54,76,84,44,46,52,50,50,67];
  const alin=['left','left','left','right','right','right','right','right','left'];
  const filas=ventas.map(s=>{
   const cli=db.clients.find(c=>c.id===s.client);
   const bs=(s.birds||(s.bird?[s.bird]:[])).map(id=>db.birds.find(b=>b.id===id)).filter(Boolean);
   const peso=Number.isFinite(Number(s.receivedGrams))&&Number(s.receivedGrams)>0?Number(s.receivedGrams):(Number(s.shippedGrams||0)||bs.reduce((n,b)=>n+grams(b),0));
   const saldo=Math.max(0,Math.round((Number(s.total||0)-spent(s))*100)/100);
   return [
    p156FechaCorta(s.date),
    cli?cli.name:'Ocasional',
    s.code||bs.map(b=>b.code).join(', ')||'—',
    p156Num(peso/1000,3)+' kg',
    p156Peso(s.price),
    p156Peso(s.total),
    p156Peso(spent(s)),
    p156Peso(saldo),
    ({nequi:'Nequi',efectivo:'Efectivo',credito:'Crédito'})[s.method]||s.method||'—'
   ];
  });
  pdf.tabla(
   ['Fecha','Cliente','Código','Peso','Precio','Total','Cobrado','Saldo','Pago'],
   filas,anchos,alin,
   {size:7.6,headSize:7.6,rowH:14,headH:16,totales:filas.length?['Totales','','','','',p156Peso(total),p156Peso(cobrado),p156Peso(cartera),'']:null}
  );
  if(!filas.length) pdf.parrafo('Todavía no hay ventas registradas.');
  pdf.parrafo('Pesos en pesos colombianos sin decimales. Fechas en hora local de Colombia. El saldo es lo que falta por cobrar de cada venta.');
  return pdf.salida();
 }
 function p156PdfResumen(){
  const hoy=date();
  const rango=p156RangoRegistros();
  const periodo='Período: al '+p156FechaCorta(hoy)+(rango?' (registros desde el '+p156FechaCorta(rango.desde)+')':'');
  const pdf=new P156Pdf();
  pdf.encabezado('Resumen de la finca',periodo);
  const activos=db.lots.filter(l=>alive(l)>0);
  pdf.tituloSeccion('Resumen');
  pdf.resumen([
   ['Lotes registrados',String(db.lots.length)],
   ['Lotes activos',String(activos.length)],
   ['Aves vivas',String(activos.reduce((n,l)=>n+alive(l),0))],
   ['Pollos disponibles',String(available().length)],
   ['Alimento inicio',fmtWeight(Math.round(stock('inicio')))],
   ['Alimento engorde',fmtWeight(Math.round(stock('engorde')))],
   ['Ventas registradas',p156Peso(db.sales.reduce((n,s)=>n+Number(s.total||0),0))],
   ['Caja total',p156Peso(cash()+nequi())],
   ['Cartera por cobrar',p156Peso(receivable())],
   ['Resultado provisional',p156Peso(currentResult())]
  ]);
  pdf.tituloSeccion('Lotes');
  const anchos=[130,58,80,85,82,88];
  const filas=f50Lots().map(l=>[
   l.name,
   'Día '+days(l.birth),
   String(alive(l))+' aves',
   String(Number(l.initial||0))+' iniciales',
   l.corral?('Corral '+l.corral):'Sin corral',
   'Meta '+String(l.target||42)+' días'
  ]);
  pdf.tabla(['Lote','Edad','Aves vivas','Recibidas','Corral','Meta'],filas,anchos,['left','left','right','right','left','left']);
  if(!filas.length) pdf.parrafo('Todavía no hay lotes registrados.');
  pdf.tituloSeccion('Alimento y existencias');
  const inv=[
   ['Alimento inicio',fmtWeight(Math.round(stock('inicio')))],
   ['Alimento engorde',fmtWeight(Math.round(stock('engorde')))],
   ['Bolsas grandes',String(stock('bolsa_grande'))],
   ['Bolsas para vísceras',String(stock('bolsa_visceras'))]
  ];
  pdf.resumen(inv);
  pdf.parrafo('Resumen tomado de los registros de la app al momento de generar este documento.');
  return pdf.salida();
 }
 function p156GuardarArchivo(nombre,mime,contenido){
  if(window.FincaAndroid&&typeof FincaAndroid.exportFile==='function'){ FincaAndroid.exportFile(nombre,mime,contenido); return; }
  const b=new Blob([contenido],{type:mime});
  const u=URL.createObjectURL(b), a=document.createElement('a');
  a.href=u; a.download=nombre; a.style.display='none';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>{ try{URL.revokeObjectURL(u);}catch(e){} },1500);
 }
 function p156DescargarPdf(tipo){
  try{
   let contenido, nombre;
   if(tipo==='rentabilidad'){ contenido=p156PdfRentabilidad(); nombre='Rentabilidad Finca San Nicolas '+p156DiaArchivo()+'.pdf'; }
   else if(tipo==='ventas'){ contenido=p156PdfVentas(); nombre='Ventas Finca San Nicolas '+p156DiaArchivo()+'.pdf'; }
   else { contenido=p156PdfResumen(); nombre='Resumen Finca San Nicolas '+p156DiaArchivo()+'.pdf'; }
   p156GuardarArchivo(nombre,'application/pdf',contenido);
   try{ toast141(window.FincaAndroid?'Elige dónde guardar el PDF':'PDF descargado'); }catch(e){}
   return contenido;
  }catch(e){ console.error('1.56 PDF',e); try{ window.p2Aviso154(e.message||'No se pudo generar el PDF'); }catch(_){} return null; }
 }
 window.p156PdfRentabilidad=p156PdfRentabilidad;
 window.p156PdfVentas=p156PdfVentas;
 window.p156PdfResumen=p156PdfResumen;
 window.p156DescargarPdf=p156DescargarPdf;

 /* ================================================================== */
 /* Enganches en las vistas: botones de leer QR y descargar PDF         */
 /* ================================================================== */
 function p156TarjetaPdfRespaldo(){
  return `<section class="card section p156-pdf-card" data-p156-pdf-card="resumen"><h2 class="f49-section-heading">Resumen en PDF</h2><p class="hint">Descarga un resumen legible de la finca: lotes, aves, alimento, caja y resultado. Se genera en el teléfono, sin conexión.</p><div class="actions">${p156BotonPdf('resumen')}</div></section>`;
 }
 try{
  if(typeof views==='object'&&views){
   const p156OrigBeneficio=views.beneficio;
   views.beneficio=function(){
    let h=p156OrigBeneficio();
    try{
     h=h.replace('<h2 class="f49-section-heading">Existencias de pollo entero</h2>','<h2 class="f49-section-heading">Existencias de pollo entero</h2>'+p156Acciones());
     h=h.replace(/<button type="button" class="edit-record" data-kind="bird" data-key="([^"]+)" onclick="openEdit\(this\)">[^<]*<\/button>/g,
      (m,id)=>m+'<button type="button" class="btn secondary p156-ver-ficha" data-id="'+id+'" onclick="p156VerDetallePollo(this.getAttribute(\'data-id\'))">Ver ficha</button>');
    }catch(e){ console.error('1.56 beneficio',e); }
    return h;
   };
   const p156OrigVentas=views.ventas;
   views.ventas=function(){
    let h=p156OrigVentas();
    try{
     const extra=p156Acciones(p156BotonPdf('ventas'));
     h=h.replace('<h2 class="f49-section-heading">Ventas</h2>','<h2 class="f49-section-heading">Ventas</h2>'+extra);
     const extraCli=p156Acciones();
     h=h.replace('<h2 class="f49-section-heading">Clientes registrados</h2>','<h2 class="f49-section-heading">Clientes registrados</h2>'+extraCli);
    }catch(e){ console.error('1.56 ventas',e); }
    return h;
   };
   const p156OrigClientes=views.clientes;
   views.clientes=function(){
    let h=p156OrigClientes();
    try{ h=h.replace('<h2 class="f49-section-heading">Clientes registrados</h2>','<h2 class="f49-section-heading">Clientes registrados</h2>'+p156Acciones()); }catch(e){ console.error('1.56 clientes',e); }
    return h;
   };
   const p156OrigFinanzas=views.finanzas;
   views.finanzas=function(){
    let h=p156OrigFinanzas();
    try{
     if(typeof activeTab!=='undefined'&&activeTab==='rentabilidad'){
      h=h.replace('<h2 class="f49-section-heading">Rentabilidad</h2>','<h2 class="f49-section-heading">Rentabilidad</h2><div class="p156-acciones">'+p156BotonPdf('rentabilidad')+'</div>');
     }
    }catch(e){ console.error('1.56 finanzas',e); }
    return h;
   };
  }
  if(typeof viewRespaldo==='function'){
   const p156OrigRespaldo=viewRespaldo;
   viewRespaldo=function(){
    let h=p156OrigRespaldo();
    try{ h+=p156TarjetaPdfRespaldo(); }catch(e){ console.error('1.56 respaldo',e); }
    return h;
   };
  }
 }catch(e){ console.error('1.56 enganches',e); }

 /* ================================================================== */
 /* Arranque                                                            */
 /* ================================================================== */
 p156AgregarEstilos();
 try{
  if(typeof render==='function'&&document.body&&document.querySelector('#view')){
   // Re-render suave para que los botones nuevos aparezcan ya en la vista actual.
   render();
  }
 }catch(e){ console.error('1.56 arranque',e); }
})();
