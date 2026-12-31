/* Finca San Nicolás 1.54.0 · cambios P2 de la auditoría (28 dic 2026).
   Capa aditiva sobre 1.53.0 (1.51.0 + extensión del día 45 + cambios P1):
   no cambia el motor de datos, no toca ROSS_MIXTA_2022, horarios ni historia.
   Incluye:
   P2-1  tokens y hoja de estilos única, letra mínima 12 px, una familia de iconos,
         avisos con el toast y la hoja (diálogo) de la app en vez de alert/confirm.
   P2-2  Lotes en tres bloques y ficha a demanda; una sola sustitución de iniciación;
         tarjeta de bienvenida del primer uso.
   P2-3  mecanismo de esquema local en el arranque (index.html), aviso de cuota llena
         (index.html), foto de perfil ≤150 KB, exportar CSV y aviso de Open-Meteo.
   P2-4  logo propio, un solo nombre, manifiesto corregido (archivos de assets).
   P2-5  reflejo de la CSP (index.html), enlaces externos bloqueados, novedades de
         versión leídas de version.json al buscar actualización. */
(()=>{
 'use strict';

 const P2_VERSION154='{{VERSION}}';
 window.P2_VERSION154=P2_VERSION154;
 window.P2_ESQUEMA154=154;

 const NOTAS154=[
  'Botón nuevo «Actualizar datos desde Drive» en la tarjeta «Sincronización con Drive»: lee el archivo conectado de Drive, muestra una vista previa de lo que cambia (registro por registro, antes → después, existencias y compensaciones entre lotes) y, tras confirmar, deja los datos aplicados. Se guarda una copia para deshacer el cambio.',
  'Botón «Elegir archivo de correcciones en Drive» para elegir la primera vez el archivo Finca_San_Nicolas_datos.json de la carpeta «Finca San Nicolás» (allí Spark publica las correcciones). Si no aplicas lo elegido, la app desconecta Drive para no reemplazar ese archivo con los datos del celular; después basta con pulsar «Actualizar datos desde Drive».',
  'Inventario avisa de un «Cuadre desfasado de existencias» cuando un cambio posterior en los registros deja un pesaje sin coincidir con el saldo calculado, con el botón «Recalcular diferencias de los cuadres» (lo pesado no cambia y la diferencia se corrige). Así se corrige el cuadre de engorde del 21 dic 4 p. m., que había quedado en −635 g en vez de +39,365 kg tras borrarse la compra duplicada del 26 dic, y la existencia del 30 dic vuelve a cuadrar (113,751 kg).',
  'En Inventario → Abastecimiento, tarjeta «Cuánto falta por lote para terminar la etapa»: por lote, cuánto alimento le falta para terminar su etapa, lo que cubre el inventario, lo que habría que comprar de tu bolsillo (con valor aproximado y la fecha de compra; al comprarlo se elige «Lote que financia» para acreditarlo a ese lote) y el costo acumulado del lote a la fecha; y por producto, existencias, consumo previsto de los lotes y lo que sobra o falta.',
  'Se conserva todo lo de la 1.58 (reenvío al abrir, copia confirmada en Drive, «Reenviar copia y comprobar» y «Elegir otro archivo de Drive») y los registros de la finca no cambian al actualizar.'
 ];
 window.P2_NOTAS154=NOTAS154;

 /* ------------------------------------------------------------------ */
 /* P2-1 · avisos con el toast y la hoja (diálogo) que ya existen        */
 /* ------------------------------------------------------------------ */
 function p2Esc154(v){return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

 function p2Dialogo154(titulo,texto,botones){
  return new Promise(resolve=>{
   const dlg=document.createElement('dialog');
   dlg.className='stock-count p2-dialogo';
   const cuerpo=p2Esc154(texto).replace(/\n/g,'<br>');
   const btns=botones.map((b,i)=>`<button type="button" class="${b.primary?'btn':'btn secondary'}" data-p2-valor="${i}">${p2Esc154(b.label)}</button>`).join('');
   dlg.innerHTML=`<form method="dialog" class="p2-dialogo-form"><h2>${p2Esc154(titulo)}</h2><p class="p2-dialogo-texto">${cuerpo}</p><div class="actions p2-dialogo-btns">${btns}</div></form>`;
   let listo=false;
   const cerrar=valor=>{ if(listo)return; listo=true; try{dlg.close()}catch(e){} dlg.remove(); resolve(valor); };
   dlg.querySelectorAll('[data-p2-valor]').forEach(b=>b.addEventListener('click',ev=>{ev.preventDefault();cerrar(botones[Number(b.dataset.p2Valor)].value);}));
   dlg.addEventListener('cancel',ev=>{ev.preventDefault();cerrar(botones[botones.length-1].value);});
   document.body.appendChild(dlg);
   try{dlg.showModal()}catch(e){dlg.setAttribute('open','');}
   const foco=dlg.querySelector('[data-p2-valor]'); if(foco)try{foco.focus({preventScroll:true})}catch(e){}
  });
 }
 window.p2Dialogo154=p2Dialogo154;
 function p2Confirmar154(msg,titulo='Confirmar'){
  return p2Dialogo154(titulo,msg,[{label:'Sí, continuar',value:true,primary:true},{label:'Cancelar',value:false}]);
 }
 window.p2Confirmar154=p2Confirmar154;
 function p2Texto154(msg,valor=''){
  return new Promise(resolve=>{
   const dlg=document.createElement('dialog');
   dlg.className='stock-count p2-dialogo';
   dlg.innerHTML=`<form method="dialog" class="p2-dialogo-form"><h2>Escribir un dato</h2><p class="p2-dialogo-texto">${p2Esc154(msg).replace(/\n/g,'<br>')}</p><label>Respuesta<input name="p2texto" type="text" value="${p2Esc154(valor)}" autocomplete="off"></label><div class="actions p2-dialogo-btns"><button type="button" class="btn" data-p2-ok>Aceptar</button><button type="button" class="btn secondary" data-p2-no>Cancelar</button></div></form>`;
   let listo=false;
   const cerrar=v=>{ if(listo)return; listo=true; try{dlg.close()}catch(e){} dlg.remove(); resolve(v); };
   dlg.querySelector('[data-p2-ok]').addEventListener('click',ev=>{ev.preventDefault();cerrar(dlg.querySelector('[name=p2texto]').value);});
   dlg.querySelector('[data-p2-no]').addEventListener('click',ev=>{ev.preventDefault();cerrar(null);});
   dlg.addEventListener('cancel',ev=>{ev.preventDefault();cerrar(null);});
   document.body.appendChild(dlg);
   try{dlg.showModal()}catch(e){dlg.setAttribute('open','');}
   const inp=dlg.querySelector('[name=p2texto]'); if(inp)try{inp.focus({preventScroll:true});}catch(e){}
  });
 }
 window.p2Texto154=p2Texto154;

 function p2Aviso154(msg){
  const texto=String(msg==null?'':msg);
  if(texto.length<=90&&!/\n/.test(texto)){ try{toast141(texto); return;}catch(e){} }
  const [titulo,...resto]=texto.split('\n');
  const cuerpo=resto.length?resto.join('\n'):texto;
  p2Dialogo154(titulo.length<=70&&resto.length?titulo:'Aviso',titulo.length<=70&&resto.length?cuerpo:texto,[{label:'Entendido',value:true,primary:true}]);
 }
 window.p2Aviso154=p2Aviso154;
 window.alert=function(m){ p2Aviso154(m); };
 window.open=function(){ p2Aviso154('La app no abre enlaces externos.'); return null; };

 /* ------------------------------------------------------------------ */
 /* P2-1 · una sola familia de iconos (SVG propia)                      */
 /* ------------------------------------------------------------------ */
 const P2_POLLO154='<g transform="scale(0.125)"><path d="M52 122c0-24 17-40 40-40 7 0 13 1 19 4l10-9 2 13c8 6 13 15 13 26 0 20-17 34-42 34-25 0-42-11-42-28z" fill="currentColor"/><path d="M112 70c0-13 10-22 22-22 12 0 21 8 21 20 0 4-1 7-3 10-3 8-10 13-19 13-11 0-21-9-21-21z" fill="currentColor"/><path d="M119 54c-3-9 2-17 10-18 0-8 9-12 15-7 4-6 13-5 16 1 5-2 10 2 9 8-4-3-9-2-12 2-4-4-10-4-14 1-5-5-13-2-14 5-4-1-8 3-10 8z" fill="currentColor" opacity=".7"/><circle cx="136" cy="70" r="4" fill="#203e30"/></g>';
 const P2_MARCA154={
  pollo:P2_POLLO154,
  bell:'<path d="M12 3a6 6 0 0 0-6 6v4l-2 3h16l-2-3V9a6 6 0 0 0-6-6zM10 19a2 2 0 0 0 4 0"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin:'<path d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/>',
  bolt:'<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
  check:'<path d="M5 12l5 5 9-10"/>',
  phone:'<path d="M7 3h10v18H7zM11 18h2"/>',
  users:'<path d="M9 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM3 21q1-7 6-7 5 0 6 7zM16 8a2.5 2.5 0 1 0 0 5M15 14q5 0 6 7"/>',
  target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>'
 };
 const P2_REUSO154={bell:'bell',clock:'clock',pin:'pin',bolt:'bolt',check:'check',phone:'phone',users:'users',target:'target',box:'box',sun:'sun',scale:'scale',calendar:'calendar',cash:'cash',chart:'chart',cart:'cart',list:'list',home:'home',farm:'farm',gear:'gear',health:'health',plus:'plus',edit:'edit',user:'user'};
 const P2_SIMBOLO154={'🐓':'pollo','🔔':'bell','📦':'box','🌤':'sun','⚖':'scale','📅':'calendar','💵':'cash','💳':'cash','💠':'phone','🤝':'users','📊':'chart','⚡':'bolt','🛒':'cart','👥':'users','📍':'pin','▤':'list','▣':'box','◈':'scale','♙':'user','₱':'cash','✚':'health','＋':'plus','⌂':'home','◷':'clock','☀':'sun','⚙':'gear','✓':'check','◉':'farm','▦':'chart','✎':'edit'};
 const P2_SIMBOLO_RE154=/[\u{1F300}-\u{1FAFF}\u{2300}-\u{23FF}\u{25A0}-\u{25FF}\u{2600}-\u{27BF}\u{20B1}\u{FF0B}\u{270E}\u{FE0F}]/u;
 function p2IconoSvg154(clave){
  let contenido='';
  if(P2_MARCA154[clave])contenido=P2_MARCA154[clave];
  else if(typeof paths141==='object'&&paths141[clave])contenido='<path d="'+paths141[clave]+'"/>';
  else if(P2_REUSO154[clave]&&typeof paths141==='object'&&paths141[clave])contenido='<path d="'+paths141[clave]+'"/>';
  return '<svg class="i141 p2-ico154" aria-hidden="true" viewBox="0 0 24 24">'+contenido+'</svg>';
 }
 window.p2IconoSvg154=p2IconoSvg154;
 function p2ReemplazarSimbolos154(node){
  const texto=node.nodeValue; const frag=document.createDocumentFragment(); let buf='';
  const tpl=document.createElement('template');
  for(const ch of texto){
   if(ch==='\uFE0F')continue;
   if(P2_SIMBOLO154[ch]||P2_SIMBOLO_RE154.test(ch)){
    if(buf){frag.appendChild(document.createTextNode(buf));buf='';}
    const clave=P2_SIMBOLO154[ch]||(P2_SIMBOLO_RE154.test(ch)?'check':'check');
    tpl.innerHTML=p2IconoSvg154(clave);
    const el=tpl.content.firstChild; if(el){el.setAttribute('data-p2-icono',clave);frag.appendChild(el);}
    continue;
   }
   buf+=ch;
  }
  if(buf)frag.appendChild(document.createTextNode(buf));
  node.parentNode.replaceChild(frag,node);
 }
 function p2IconosDom154(root){
  root=root||document.body; if(!root)return;
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(node){
   const p=node.parentElement; if(!p)return NodeFilter.FILTER_REJECT;
   if(/^(SCRIPT|STYLE|TEXTAREA|OPTION|INPUT|SELECT|NOSCRIPT|TITLE)$/.test(p.tagName))return NodeFilter.FILTER_REJECT;
   if(p.closest('[data-p2-sin-iconos],svg'))return NodeFilter.FILTER_REJECT;
   return node.nodeValue&&P2_SIMBOLO_RE154.test(node.nodeValue)?NodeFilter.FILTER_ACCEPT:NodeFilter.FILTER_REJECT;
  }});
  const nodos=[]; while(walker.nextNode())nodos.push(walker.currentNode);
  for(const n of nodos){ if(n.parentNode)try{p2ReemplazarSimbolos154(n);}catch(e){} }
 }
 window.p2IconosDom154=p2IconosDom154;

 /* ------------------------------------------------------------------ */
 /* P2-1 · una sola hoja de estilos                                     */
 /* ------------------------------------------------------------------ */
 const P2_CSS154=`
 /* P2-1: iconos de la misma familia, avisos y bienvenida */
 .p2-ico154{width:19px;height:19px;vertical-align:-.18em;margin-right:.35em;flex:none;color:currentColor}
 .kpi-icon .p2-ico154,.quick-grid .p2-ico154{margin-right:0}
 .p2-dialogo-form{display:block!important}
 .p2-dialogo-texto{white-space:normal;overflow-wrap:anywhere;line-height:1.45;margin:6px 0 10px}
 .p2-dialogo-btns{display:grid;grid-template-columns:1fr;gap:8px;margin:8px 0 0}
 .p2-dialogo-btns .btn{width:100%;min-height:48px}
 /* P2-2: bienvenida del primer uso */
 .p2-bienvenida{border-left:4px solid #2c8a57;background:#f4faf5!important;margin:0 0 12px}
 .p2-bienvenida h2{color:#245c40;margin:0 0 6px}
 .p2-bienvenida .actions{display:grid;grid-template-columns:1fr;gap:8px;margin:10px 0 2px}
 .p2-bienvenida .actions .btn{width:100%;min-height:48px}
 /* P2-2: Lotes en tres bloques */
 .p2-lot-card{padding:12px!important;display:grid;gap:8px}
 .p2-bloque{border:1px solid #dbe7ee;border-radius:12px;padding:10px 11px;background:#fbfdfe;min-width:0}
 .p2-bloque>h3{margin:0 0 6px;font-size:13px;color:#2c4a5c;letter-spacing:.01em}
 .p2-bloque-identidad .lot-head{margin-bottom:8px}
 .p2-bloque-identidad .lot-metrics{margin-bottom:4px}
 .p2-bloque-alimentacion .f50-stage{margin:6px 0}
 .p2-bloque-alimentacion .f50-stat-line,.p2-bloque-alimentacion .lot-cost-main{margin-top:4px}
 .p2-bloque-acciones .p2-acciones-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 8px}
 .p2-bloque-acciones .p2-acciones-grid .btn{width:100%;min-height:46px}
 .p2-mas-acciones,.p2-bloque-acciones .lot-section{margin:6px 0 0;border:1px solid #e1eaf0;border-radius:10px;padding:6px 9px;background:#fff}
 .p2-mas-acciones>summary,.p2-bloque-acciones .lot-section>summary{min-height:44px;display:flex;align-items:center;cursor:pointer;font-weight:650;color:#26455a}
 .p2-mas-acciones .f50-action-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:6px}
 .p2-mas-acciones .f50-action-grid .btn{width:100%}
 .p2-lazy{min-height:0}
 .p2-lazy-cargando{padding:10px 2px;color:#53665b;font-size:12px}
 .p2-prox{font-size:12px;color:#3c5868;margin:2px 0 6px}
 .p2-prox b{color:#233c50}
 /* P2-2: sustitución única */
 .f46-extra.p2-sub{border-left-color:#2d6847;background:#f4faf5;margin:8px 0}
 .f46-extra.p2-sub .p2-sub-rows{margin:6px 0 0;padding:0;list-style:none}
 .f46-extra.p2-sub .p2-sub-rows li{display:flex;justify-content:space-between;gap:8px;font-size:12px;color:#3c5868;padding:3px 0;border-bottom:1px solid #e1ede4}
 .f46-extra.p2-sub .p2-sub-rows li:last-child{border-bottom:0}
 .f46-extra.p2-sub .p2-sub-rows b{color:#233c50;white-space:nowrap}
 /* P2-3: datos, CSV y aviso del clima */
 .p2-datos .actions{display:grid;grid-template-columns:1fr;gap:8px}
 .p2-datos .actions .btn{width:100%;min-height:46px}
 .p2-datos .p2-uso{margin:6px 0 2px;font-size:12px;color:#53665b}
 .p2-meteo .hint{font-size:12px}
 .p2-novedades ul{margin:4px 0 6px;padding-left:18px;font-size:12px;color:#34495a}
 .p2-novedades li{margin:0 0 4px}
 /* P2-4: logo propio */
 .brand .brand-rooster{display:block;width:54px;height:54px;margin:0 auto 6px;font-size:0;line-height:0}
 .brand .brand-rooster svg{width:54px;height:54px;display:block}
 .profile-placeholder .p2-ico154,.profile-avatar .p2-ico154{width:24px;height:24px;margin:0}
 @media(min-width:640px){
  .p2-bienvenida .actions{grid-template-columns:repeat(2,minmax(0,1fr))}
  .p2-datos .actions{grid-template-columns:repeat(3,minmax(0,1fr))}
  .p2-dialogo-btns{grid-template-columns:repeat(2,minmax(0,1fr))}
 }
 `;
 function p2UnificarEstilos154(){
  const main=document.getElementById('p2-estilos-154');
  if(!main){ console.error('P2: falta la hoja de estilos única'); return; }
  document.querySelectorAll('style').forEach(st=>{
   if(st===main)return;
   main.textContent+='\n/* '+String(st.id||'capa').replace(/\*\//g,'')+' */\n'+st.textContent;
   st.remove();
  });
  if(main.dataset.p2Extra!=='1'){ main.dataset.p2Extra='1'; main.textContent+=P2_CSS154; }
 }
 window.p2UnificarEstilos154=p2UnificarEstilos154;

 /* ------------------------------------------------------------------ */
 /* P2-2 · tarjeta de bienvenida del primer uso                         */
 /* ------------------------------------------------------------------ */
 function p2PrimerLote154(){ try{goTab('lotes','registro');}catch(e){go('lotes');} }
 window.p2PrimerLote154=p2PrimerLote154;
 async function p2Restaurar154(){
  await goTab('respaldo','respaldo');
  setTimeout(()=>{ const el=document.getElementById('restore-json'); if(el)el.click(); },160);
 }
 window.p2Restaurar154=p2Restaurar154;
 function p2Bienvenida154(){
  return `<section class="card section p2-bienvenida" data-p2-welcome><h2>Bienvenido a Finca San Nicolás</h2><p class="hint">Todavía no hay lotes registrados. Empieza con tu primer lote para anotar aves, alimento y costos; si ya usabas la app en otro teléfono o tienes una copia guardada, restáurala primero.</p><div class="actions"><button class="btn" type="button" onclick="p2PrimerLote154()">Registrar primer lote</button><button class="btn secondary" type="button" onclick="p2Restaurar154()">Restaurar una copia</button></div></section>`;
 }
 const p2InicioPrev154=views.inicio;
 views.inicio=function(){
  let html='';
  try{ html=p2InicioPrev154(); }catch(e){ console.error('P2 inicio',e); return ''; }
  if(!db.lots.length&&html.indexOf('data-p2-welcome')<0){ try{ html=p2Bienvenida154()+html; }catch(e){} }
  return html;
 };

 /* ------------------------------------------------------------------ */
 /* P2-2 · Lotes en tres bloques y ficha armada al abrirla              */
 /* ------------------------------------------------------------------ */
 function p2FichaContenido154(lid){
  const l=lot(lid); if(!l)return '';
  const ledger=feedCostLedger(),forecast=supplyForecast();
  const age=days(l.birth),goal=Number(l.target||42),living=alive(l);
  const dead=db.moves.filter(m=>m.lot===l.id&&m.type==='muerte').reduce((a,m)=>a+Number(m.qty),0);
  const processed=db.moves.filter(m=>m.lot===l.id&&m.type==='beneficio').reduce((a,m)=>a+Number(m.qty),0);
  const arrivalAge=l.arrivalAge??Math.max(0,Math.round((new Date(l.arrival+'T12:00:00')-new Date(l.birth+'T12:00:00'))/86400000));
  const benefitDate=new Date(l.birth+'T12:00:00');benefitDate.setDate(benefitDate.getDate()+goal);
  const benefit=benefitDate.toLocaleDateString('es-CO',{day:'2-digit',month:'2-digit',year:'numeric'});
  return `<div class="lot-details"><div><span>Fecha de llegada</span><strong>${lotEditValue(l,'arrival',formatDateCO(l.arrival))}</strong></div><div><span>Proveedor</span><strong>${lotEditValue(l,'supplier',l.supplier||'Sin registrar',!l.supplier)}</strong></div><div><span>Edad al llegar</span><strong>${lotEditValue(l,'arrivalAge',arrivalAge+' días')}</strong></div><div><span>Recibidos</span><strong>${lotEditValue(l,'initial',l.initial)}</strong></div><div><span>Precio por pollito</span><strong>${chickUnitPrice(l)===null?'Sin registrar':money(chickUnitPrice(l))}</strong></div><div><span>Mortalidad</span><strong>${dead}</strong></div><div><span>Beneficiados</span><strong>${processed}</strong></div><div><span>Meta de beneficio</span><strong>${lotEditValue(l,'target',goal+' días')}</strong></div><div><span>Fecha estimada</span><strong>${benefit}</strong></div></div><div class="hint"><b>Historial de mortalidad:</b> ${db.moves.filter(m=>m.type==='muerte'&&m.lot===l.id).map(m=>'<div class="mortality-record">'+formatDateCO(m.date)+' · '+num(m.qty)+(Number(m.qty)===1?' ave':' aves')+' '+editBtn('move',m.id)+'</div>').join('')||'Sin registros'}</div>${f50Detail('Alimento utilizado entre lotes',f50LotSupply(l,forecast))}${lotDetailPanel(l,ledger,forecast)}${living>0||l.orderBookedFor?planPanel(l):''}${chickPanel(l)}`;
 }
 function p2CargarFicha154(details){
  if(!details||details.dataset.p2Cargada==='1')return;
  const lid=details.dataset.p2Ficha; const body=details.querySelector('.p2-lazy');
  details.dataset.p2Cargada='1';
  try{ if(body)body.innerHTML=p2FichaContenido154(lid); }
  catch(e){ if(body)body.innerHTML='<p class="hint">No se pudo abrir la ficha. Cierra y vuelve a intentar.</p>'; console.error('P2 ficha',e); }
 }
 document.addEventListener('toggle',e=>{
  const d=e.target&&e.target.closest?e.target.closest('details[data-p2-ficha]'):null;
  if(d&&d.open)p2CargarFicha154(d);
 },true);

 function p2LotCard154(l,ledger,forecast){
  const age=days(l.birth),goal=Number(l.target||42),living=alive(l);
  const next=living?scheduledNext(l,age):null;
  const primarias=living?[['guia','','Alimentación'],['consumos','registro','Registrar consumo'],['beneficio','','Beneficio'],['ventas','historial','Ventas']]:[['ventas','historial','Ventas'],['beneficio','','Beneficio']];
  const usadas=new Set(primarias.map(x=>x[0]));
  const otras=[['inventario','plan','Abastecimiento'],['ambiente','','Ambiente'],['tratamientos','','Sanidad'],['lotes','mortalidad','Mortalidad']].filter(([r])=>!usadas.has(r));
  const prox=next?`<p class="p2-prox">Próxima ración: <b>${safe((next.day!==date()?'Mañana · ':'')+timeLabel(next.hour))} · ${gramText(next.grams)}</b></p>`:'';
  return `<article class="lot-card f49-lot-card f50-lot-card p2-lot-card" data-f50-lot="${safe(l.id)}">
   <section class="p2-bloque p2-bloque-identidad" data-bloque="identidad" aria-label="Identidad y aves">
    <div class="lot-head f49-lot-heading"><div class="lot-identity"><img src="assets/pollo_1.png" alt="Pollos del lote" loading="lazy"><div><strong>${safe(l.name)}</strong><small>${living} aves · Día ${age}${age>goal?' · '+(age-goal)+((age-goal)===1?' día después de la meta':' días después de la meta'):''}${living>0?' · '+(age<=21?'Iniciación':'Engorde'):''}</small></div></div><span class="pill">${living>0?'Activo':'Sin aves vivas'}</span><div class="f49-lot-edit">${editBtn('lot',l.id)}</div></div>
    <div class="lot-progress"><span style="width:${Math.max(0,Math.min(100,age/goal*100))}%"></span></div>
    <div class="lot-metrics"><div><small>Edad actual</small><b>${age} días</b></div><div><small>Pollos vivos</small><b>${living}</b></div>${age>goal?'<div><small>Días sobre la meta</small><b>'+(age-goal)+'</b></div>':''}</div>
   </section>
   <section class="p2-bloque p2-bloque-alimentacion" data-bloque="alimentacion" aria-label="Alimentación y costos">
    <h3>Alimentación y costos</h3>
    ${prox}
    ${['inicio','engorde'].map(item=>f50StageCompact(l,item,forecast)).join('')}
    ${lotCostBanner(l,ledger)}
    ${f50Line('Costo por libra · '+(lotProduction(l.id).complete?'final':'provisional'),lotProduction(l.id).perLb===null?'Sin beneficio':money(lotProduction(l.id).perLb))}
   </section>
   <section class="p2-bloque p2-bloque-acciones" data-bloque="acciones" aria-label="Acciones">
    <h3>Acciones</h3>
    <div class="p2-acciones-grid">${primarias.map(([r,t,n])=>f50Link(l.id,r,t,n)).join('')}</div>
    ${otras.length?`<details class="p2-mas-acciones"><summary>Más acciones</summary><div class="f50-action-grid">${otras.map(([r,t,n])=>f50Link(l.id,r,t,n)).join('')}</div></details>`:''}
    <details class="lot-section" data-p2-ficha="${safe(l.id)}"><summary>Ficha del lote</summary><div class="p2-lazy"><p class="p2-lazy-cargando">Abriendo ficha…</p></div></details>
   </section>
  </article>`;
 }
 function p2ViewLotCards154(){
  const ledger=feedCostLedger(),forecast=supplyForecast();
  const cards=f50Lots().length?f50Lots().slice().sort((a,b)=>Number(alive(b)>0)-Number(alive(a)>0)).map(l=>p2LotCard154(l,ledger,forecast)).join(''):'<p class="hint">Todavía no hay lotes registrados.</p>';
  return `<div class="card section"><h2>Lotes</h2><div class="lot-list">${cards}</div></div><div class="two section">${form('Registrar lote',field('name','Nombre del lote')+field('arrival','Fecha de llegada','date',`value="${date()}"`)+field('arrivalTime','Hora de recepción','time',`value="${String(bogotaClock().hour).padStart(2,'0')}:${String(bogotaClock().minute).padStart(2,'0')}"`)+field('arrivalAge','Edad al llegar (días)','number','min="1" max="5" value="3"')+field('initial','Cantidad recibida','number','min="1"')+'<label>Proveedor / agropecuaria<input name="supplier"></label>'+choose('corral','Corral',[['','Pendiente de asignar'],['1','Corral 01'],['2','Corral 02']])+field('target','Edad objetivo para beneficio (días)','number','min="1" value="42"')+'<div><label>Precio por pollito (COP, opcional)<input name="unitCost" inputmode="decimal"></label></div>'+purchaseMethod()+(db.nextReceiptPlan?choose('plannedReceipt','Vincular recepción prevista',[['','No vincular'],['yes','Recepción prevista · '+displayDate(db.nextReceiptPlan.arrival)]]):''),'lot')}<div class="card"><h2>Registrar mortalidad</h2><form data-action="muerte">${choose('lot','Lote',db.lots.filter(l=>alive(l)>0).map(l=>[l.id,l.name]))}${field('qty','Número de aves','number','min="1"')}<div class="wide actions"><button class="btn">Guardar mortalidad</button></div></form></div></div>`;
 }
 viewLotCards=p2ViewLotCards154;

 /* ------------------------------------------------------------------ */
 /* P2-2 · una sola sustitución de iniciación                           */
 /* ------------------------------------------------------------------ */
 function p2Control154(lid){
  const c=db.feedControls146;
  return c&&typeof c==='object'&&!Array.isArray(c)&&c.lots&&typeof c.lots==='object'?c.lots[lid]||null:null;
 }
 function p2Legado154(lid){
  return (db.feedSubstitutions||[]).filter(x=>x&&x.lot===lid&&Number.isFinite(Date.parse(x.start))).map(x=>({startAt:new Date(Date.parse(x.start)).toISOString(),...(x.end?{endAt:new Date(Date.parse(x.end)).toISOString()}:{})}));
 }
 function p2Periodos154(c){
  if(!c)return [];
  if(Array.isArray(c.periods))return c.periods.map(p=>({...p}));
  if(c.managed===true&&Number.isFinite(Date.parse(c.startAt)))return [{startAt:new Date(Date.parse(c.startAt)).toISOString(),...(c.mode==='off'&&Number.isFinite(Date.parse(c.endAt))?{endAt:new Date(Date.parse(c.endAt)).toISOString()}:{})}];
  return [];
 }
 function p2LimpiarPeriodos154(rows){
  const out=rows.map(p=>({startAt:new Date(Date.parse(p.startAt)).toISOString(),...(p.endAt?{endAt:new Date(Date.parse(p.endAt)).toISOString()}:{})})).filter(p=>p.startAt).sort((a,b)=>Date.parse(a.startAt)-Date.parse(b.startAt));
  let prevEnd=-Infinity;
  for(const p of out){
   const s=Date.parse(p.startAt); let e=p.endAt?Date.parse(p.endAt):Infinity;
   if(s<prevEnd){ p.startAt=new Date(prevEnd).toISOString(); }
   const s2=Date.parse(p.startAt);
   if(p.endAt&&e<s2)return null;
   prevEnd=e;
  }
  return out;
 }
 function p2SubPanel154(l){
  if(!l||alive(l)<=0)return '';
  const age=days(l.birth); if(age<1)return '';
  const on=substitutionAt(l,Date.now()),used=substituteGrams(l);
  if(age<21&&!on&&!used)return '';
  const c=p2Control154(l.id), legado=db.feedSubstitutions||[];
  const tieneLegado=legado.some(x=>x&&x.lot===l.id);
  const estado=on?'ACTIVA · la etapa sigue siendo engorde y se descuenta iniciación':'Desactivada';
  const periodos=p2Periodos154(c);
   return `<div class="f46-control f46-extra p2-sub${on?' is-on':''}" data-f46-extra data-p2-sub data-lot="${safe(l.id)}"><h4>Iniciación física durante engorde</h4><span class="f46-lot-label">${safe(l.name)} · Día ${age}</span><p class="minor">La etapa y la dosificación siguen siendo de engorde. Mientras esté activa, la app descuenta iniciación del inventario y registra las próximas raciones con ese producto hasta que la desactives.</p><div class="f46-status ${on?'is-on':''}"><b>${estado}</b>${on?'<span>Inventario físico: iniciación · etapa cubierta: engorde</span>':''}</div><ul class="p2-sub-rows"><li><span>Iniciación usada en etapa engorde</span><b>${gramText(used)}</b></li><li><span>Iniciación disponible</span><b>${feedWeight(stock('inicio'))}</b></li><li><span>Engorde disponible</span><b>${feedWeight(stock('engorde'))}</b></li>${tieneLegado?'<li><span>Registros anteriores de sustitución</span><b>Conservados</b></li>':''}</ul><div class="actions f46-actions"><button type="button" class="btn ${on?'secondary':''}" onclick="p2ToggleInicio154(this.closest('[data-p2-sub]').dataset.lot,${!on})">${on?'Desactivar y continuar con engorde':'Activar iniciación durante engorde'}</button></div><small>Un solo control para todos los casos. Al desactivarla, las próximas raciones vuelven a engorde; las anteriores conservan su registro. El botón «Seguir con la ración del día 45» es otra opción y sigue igual.</small></div>`;
 }
 substitutionPanel=function(l,f=null){
  try{ return p2SubPanel154(l); }catch(e){ console.error('P2 sustitución',e); return ''; }
 };
 async function p2ToggleInicio154(lid,on){
  if(!(await leaveEditor()))return;
  const l=lot(lid); if(!l||alive(l)<=0){ p2Aviso154('El lote no tiene aves vivas.'); return; }
  autoFeedToday();
  const now=Date.now();
  const c=p2Control154(lid);
  const periodosActuales=c&&c.managed===true?p2Periodos154(c):p2Legado154(lid);
  const yaActivo=substitutionAt(l,now);
  if(!!on===!!yaActivo){ render(); return; }
  if(!on&&stockForAuto('engorde',now)<=0){ p2Aviso154('El engorde todavía no está disponible para uso. Registra la compra y abre el bulto si está cerrado.'); return; }
  let periodos=p2LimpiarPeriodos154(periodosActuales.map(p=>({...p})));
  if(!periodos){ p2Aviso154('Los registros de sustitución anteriores se cruzan y no se pueden unir. Revisa Alimentación antes de continuar.'); return; }
  const ahora=new Date(now).toISOString();
  if(on){
   const age=days(l.birth),day=date(),log=existingLog(lid,day);
   let start=now;
   if(age>=22&&!(log&&!log.mealRecords)){
    const due=receiptSlots(l,day,age).filter(i=>mealPending(l,day,age,i)&&slotGrams(l,day,age,i)>0);
    if(due.length){
     const si=await p2Confirmar154('¿También suministraste con iniciación las raciones pendientes de hoy? Acepta solo si realmente las diste.');
     if(si)start=slotAt(l,day,age,due[0]);
    }
   }else if(age<22){
    const futureDay=dayAt(l,22),scheduled=slotAt(l,futureDay,22,0);
    if(Number.isFinite(scheduled)&&scheduled>0)start=scheduled;
   }
   const cutoff=(db.approvedClosings||[]).map(x=>x.date).sort().at(-1);
   if(cutoff&&bogotaClock(new Date(start)).day<=cutoff){ p2Aviso154('El período está cerrado.'); return; }
   if(periodos.some(p=>!p.endAt||Date.parse(p.startAt)<=start&&(!p.endAt||start<Date.parse(p.endAt)))){ p2Aviso154('Existe una sustitución en ese intervalo.'); return; }
   periodos.push({startAt:new Date(start).toISOString()});
  }else{
   let index=-1;
   for(let i=periodos.length-1;i>=0;i--){ if(!periodos[i].endAt||Date.parse(periodos[i].endAt)>now){ index=i; break; } }
   if(index>=0){ if(Date.parse(periodos[index].startAt)>now) periodos.splice(index,1); else periodos[index]={...periodos[index],endAt:ahora}; }
  }
  periodos=p2LimpiarPeriodos154(periodos)||periodos;
  const abierto=periodos.some(p=>!p.endAt);
  const rec={ managed:true, mode:abierto?'on':'off', startAt:periodos[0]?periodos[0].startAt:ahora, managedFrom:periodos[0]?periodos[0].startAt:ahora, periods:periodos, source:'unificada-1.54' };
  if(abierto)rec.activatedAt=ahora; else { rec.endAt=ahora; rec.deactivatedAt=ahora; }
  const before=structuredClone(db),raw=localStorage.getItem(KEY);
  try{
   if(!db.feedControls146||typeof db.feedControls146!=='object'||Array.isArray(db.feedControls146))db.feedControls146={lots:{},packages:{}};
   if(!db.feedControls146.lots||typeof db.feedControls146.lots!=='object')db.feedControls146.lots={};
   if(!db.feedControls146.packages||typeof db.feedControls146.packages!=='object')db.feedControls146.packages={};
   db.feedControls146.lots[lid]=rec;
   validateExtension(db);
   txCommit136();
   autoFeedToday();
   render();
   toast141(on?'Iniciación física activada hasta que la desactives':'Engorde físico activado para las próximas raciones');
  }catch(e){
   db=before;
   try{ if(raw===null)localStorage.removeItem(KEY); else if(localStorage.getItem(KEY)!==raw)localStorage.setItem(KEY,raw); }catch(err){}
   p2Aviso154(e&&e.message?e.message:'No se pudo guardar el cambio');
  }
 }
 window.p2ToggleInicio154=p2ToggleInicio154;

 /* ------------------------------------------------------------------ */
 /* P2-3 · foto de perfil ≤150 KB                                        */
 /* ------------------------------------------------------------------ */
 const P2_FOTO_MAX154=150*1024;
 function p2FotoBytes154(dataUrl){
  const s=String(dataUrl||''); const i=s.indexOf(',');
  const b=i>=0?s.slice(i+1):s; const m=/=+$/.exec(b); const pad=m?m[0].length:0;
  return Math.floor(b.length*3/4)-pad;
 }
 window.p2FotoBytes154=p2FotoBytes154;
 function p2SetProfilePhoto154(input){
  const f=input&&input.files&&input.files[0]; if(!f)return;
  if(!String(f.type||'').startsWith('image/')){ p2Aviso154('Selecciona una imagen (JPG o PNG).'); return; }
  if(f.size>20000000){ p2Aviso154('Selecciona una imagen menor de 20 MB'); return; }
  const url=URL.createObjectURL(f),img=new Image();
  img.onload=()=>{ try{
   const lados=[320,280,240,200],calidades=[0.82,0.72,0.62,0.54,0.46];
   let photo='';
   for(const side of lados){
    const c=document.createElement('canvas');c.width=c.height=side;
    const n=Math.min(img.width,img.height);
    c.getContext('2d').drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,side,side);
    for(const q of calidades){
     const d=c.toDataURL('image/jpeg',q);
     if(p2FotoBytes154(d)<=P2_FOTO_MAX154){ photo=d; break; }
    }
    if(photo)break;
   }
   if(!photo)throw Error('No se pudo reducir la foto a 150 KB. Prueba con otra imagen.');
   if(!validProfilePhoto(photo))throw Error('No se pudo preparar la foto');
   const prior=db.profile; db.profile={...prior,photo};
   try{save()}catch(e){db.profile=prior;throw e}
   syncHomeIcon(false);
   try{toast141('Foto guardada ('+Math.max(1,Math.round(p2FotoBytes154(photo)/1024))+' KB)')}catch(e){}
  }catch(e){ p2Aviso154(e.message); } finally{ URL.revokeObjectURL(url); } };
  img.onerror=()=>{ URL.revokeObjectURL(url); p2Aviso154('No se pudo abrir la imagen'); };
  img.src=url;
 }
 setProfilePhoto=p2SetProfilePhoto154;
 profileAvatar=function(){
  return validProfilePhoto(db.profile?.photo)?`<img class="profile-avatar" src="${safe(db.profile.photo)}" alt="Foto de Finca San Nicolás">`:`<span class="profile-avatar profile-placeholder" aria-label="Perfil de la finca">${p2IconoSvg154('pollo')}</span>`;
 };
 const p2ProfilePanelPrev154=profilePanel;
 profilePanel=function(){
  const html=p2ProfilePanelPrev154();
  const extra='<p class="hint p2-foto-hint">La foto se guarda recortada y comprimida en hasta 150 KB para no llenar la memoria del teléfono.</p>';
  return html+extra;
 };

 /* ------------------------------------------------------------------ */
 /* P2-3 · exportar CSV (ventas, gastos y movimientos)                  */
 /* ------------------------------------------------------------------ */
 function p2CsvCampo154(v){
  const s=String(v==null?'':v);
  return /["\n\r,]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;
 }
 function p2CsvTextoCrudo154(filas){
  return '\ufeff'+filas.map(f=>f.map(p2CsvCampo154).join(',')).join('\r\n')+'\r\n';
 }
 function p2ClienteNombre154(id){ const c=db.clients.find(x=>x.id===id); return c?c.name:(id||''); }
 function p2CsvTabla154(tipo){
  const hoy=date();
  if(tipo==='ventas'){
   const rows=[['Fecha','Codigo','Cliente','Aves','Peso kg','Precio','Unidad','Total','Cobrado','Saldo','Forma de pago','Estado','Vence']];
   for(const s of db.sales.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))){
    const aves=(s.birds||(s.bird?[s.bird]:[])).length;
    const peso=Number.isFinite(Number(s.receivedGrams))?Number(s.receivedGrams)/1000:(Number(s.shippedGrams||0)/1000);
    const total=Number(s.total||0),cob=spent(s);
    rows.push([s.date||'',s.code||'',p2ClienteNombre154(s.client),aves,peso.toFixed(3),Number(s.price||0),s.unit==='kg'?'kg':'lb',Math.round(total),Math.round(cob),Math.round(Math.max(0,total-cob)),method141(s.method),s.dueDate&&s.dueDate<hoy&&Math.max(0,total-cob)>0?'Vencida':'',s.dueDate||'']);
   }
   return p2CsvTextoCrudo154(rows);
  }
  if(tipo==='gastos'){
   const rows=[['Fecha','Tipo','Categoria','Producto o concepto','Cantidad kg','Costo total','Pagado','Saldo','Forma de pago','Estado','Lote']];
   for(const m of db.moves.filter(x=>x.type==='compra').slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))){
    const pagado=db.payments.filter(p=>p.purchase===m.id).reduce((n,p)=>n+(p.applied??p.amount),0);
    const saldoG=Math.max(0,Number(m.cost||0)-pagado);
    rows.push([m.date||'', 'Compra', ['inicio','engorde'].includes(m.item)?'Alimento':'Insumos', title141(m), Number(m.qty||0), Math.round(Number(m.cost||0)), Math.round(pagado), Math.round(saldoG), method141(m.method), saldoG<0.01?'Pagada':pagado>0?'Parcial':'Pendiente', m.originLot&&lot(m.originLot)?lot(m.originLot).name:'']);
   }
   return p2CsvTextoCrudo154(rows);
  }
  if(tipo==='movimientos'){
   const rows=[['Fecha','Tipo','Lote','Destino','Producto o concepto','Cantidad','Costo','Nota']];
   const tipos={compra:'Compra',uso:'Uso',alimentacion:'Alimentación',muerte:'Mortalidad',beneficio:'Beneficio',traslado:'Traslado',conciliacion:'Cuadre'};
   for(const m of db.moves.slice().sort((a,b)=>String(a.date).localeCompare(String(b.date)))){
    rows.push([m.date||'', tipos[m.type]||m.type, m.lot&&lot(m.lot)?lot(m.lot).name:(m.type==='compra'?'Inventario general':''), m.to&&lot(m.to)?lot(m.to).name:'', title141(m), Number(m.qty||0), m.cost!==undefined?Math.round(Number(m.cost||0)):'', m.description||m.note||'']);
   }
   return p2CsvTextoCrudo154(rows);
  }
  throw Error('Tipo de exportación desconocido');
 }
 window.p2CsvTexto154=p2CsvTabla154;
 function p2GuardarArchivo154(name,mime,content){
  if(window.FincaAndroid&&typeof FincaAndroid.exportFile==='function'){FincaAndroid.exportFile(name,mime,content);return;}
  const b=new Blob([content],{type:mime}),u=URL.createObjectURL(b),a=document.createElement('a');
  a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1200);
 }
 window.p2ExportarCsv154=function(tipo){
  try{
   const tabla=tipo==='ventas'?'ventas':tipo==='gastos'?'gastos':'movimientos';
   const csv=p2CsvTabla154(tabla);
   p2GuardarArchivo154(tabla+'_'+date()+'.csv','text/csv;charset=utf-8',csv);
   try{toast141('Archivo '+tabla+'.csv preparado')}catch(e){}
  }catch(e){ p2Aviso154(e.message||'No se pudo exportar'); }
 };

 /* ------------------------------------------------------------------ */
 /* P2-3 · aviso de Open-Meteo en Configuración → Ubicación              */
 /* ------------------------------------------------------------------ */
 const p2LocPrev154=locationPanel;
 locationPanel=function(){
  const prev=p2LocPrev154();
  const aviso=`<section class="card section p2-meteo" data-p2-meteo><h2>Clima y conexión</h2><p class="hint">Para el manejo ambiental, la app consulta el clima en el servicio <b>Open-Meteo</b> (open-meteo.com) con la latitud y la longitud de la ubicación. Lo hace en internet cada 15 minutos mientras la app está abierta y se guarda el último dato para usarlo sin conexión.</p><p class="hint">Solo se envía esa ubicación aproximada; los registros de la finca, ventas, gastos y respaldos no salen del teléfono.</p></section>`;
  return prev+aviso;
 };

 /* ------------------------------------------------------------------ */
 /* P2-5 · notas de versión y buscar actualización                       */
 /* ------------------------------------------------------------------ */
 function p2VersionActual154(){
  const el=document.querySelector('.f49-version-card .f49-section-heading');
  const m=el&&/(\d+\.\d+\.\d+)/.exec(el.textContent||'');
  return m&&m[1]===P2_VERSION154?m[1]:P2_VERSION154;
 }
 async function p2LeerVersionJson154(){
  try{
   const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),5000);
   const r=await fetch('https://raw.githubusercontent.com/juanpp0129-max/Finca-san-nicolas/main/version.json',{cache:'no-store',signal:ctl.signal});
   clearTimeout(t);
   if(!r.ok)return null;
   const j=await r.json();
   return j&&typeof j==='object'?j:null;
  }catch(e){ return null; }
 }
 window.p2LeerVersionJson154=p2LeerVersionJson154;
 window.p2BuscarActualizacion154=async function(){
  const actual=p2VersionActual154();
  const info=await p2LeerVersionJson154();
  const notas=info&&Array.isArray(info.notes)?info.notes:[];
  const hayNueva=!!(info&&info.versionName&&String(info.versionName)!==actual);
  if(hayNueva){
   const ir=await p2Dialogo154('Nueva versión '+info.versionName,(notas.length?notas.map(n=>'• '+n).join('\n')+'\n\n':'')+'¿Instalar la actualización ahora?',[{label:'Instalar',value:true,primary:true},{label:'Ahora no',value:false}]);
   if(ir&&window.FincaAndroid&&typeof FincaAndroid.update==='function')FincaAndroid.update();
   return;
  }
  if(info){
   await p2Dialogo154('Tienes la última versión','Versión '+actual+'.'+(notas.length?'\n\n'+notas.map(n=>'• '+n).join('\n'):''),[{label:'Entendido',value:true,primary:true}]);
   return;
  }
  const ir=await p2Dialogo154('Actualización',(notas.length?notas.length?'No se pudo consultar internet ahora.\n\nNovedades de la versión '+actual+':\n'+notas.map(n=>'• '+n).join('\n'):'':'No se pudo consultar internet ahora.')+'\n\n¿Buscar la actualización en la app?',[{label:'Buscar actualización',value:true,primary:true},{label:'Ahora no',value:false}]);
  if(ir&&window.FincaAndroid&&typeof FincaAndroid.update==='function')FincaAndroid.update();
 };
 function p2DatosCard154(){
  let kb=0; try{kb=JSON.stringify(db).length/1024;}catch(e){}
  return `<section class="card section p2-datos"><h2 class="f49-section-heading">Tus datos</h2><p class="p2-uso">Tus registros ocupan aproximadamente ${Math.max(1,Math.round(kb))} KB en este teléfono (el espacio disponible ronda los 5 MB). Si tu teléfono se queda sin espacio, la app avisa y no cambia nada.</p><p class="hint">Exporta tablas para abrirlas en Excel o en Hojas de cálculo. Los archivos se descargan a tu teléfono.</p><div class="actions"><button class="btn secondary" type="button" onclick="p2ExportarCsv154('ventas')">Exportar ventas (CSV)</button><button class="btn secondary" type="button" onclick="p2ExportarCsv154('gastos')">Exportar gastos (CSV)</button><button class="btn secondary" type="button" onclick="p2ExportarCsv154('movimientos')">Exportar movimientos (CSV)</button></div></section>`;
 }
 function p2NovedadesCard154(){
  return `<section class="card section p2-novedades"><h2 class="f49-section-heading">Novedades de la versión ${safe(P2_VERSION154)}</h2><ul>${NOTAS154.map(n=>'<li>'+safe(n)+'</li>').join('')}</ul><p class="hint">También se muestran al tocar «Buscar actualizaciones» y están guardadas en version.json del repositorio.</p></section>`;
 }
 const p2RespaldoPrev154=viewRespaldo;
 viewRespaldo=function(){
  let html=p2RespaldoPrev154();
  try{
   html=html.replace('onclick="FincaAndroid.update()"','onclick="p2BuscarActualizacion154()"');
   html+=p2DatosCard154()+p2NovedadesCard154();
  }catch(e){ console.error('P2 respaldo',e); }
  return html;
 };

 /* ------------------------------------------------------------------ */
 /* P2-5 · enlaces externos no navegan                                   */
 /* ------------------------------------------------------------------ */
 document.addEventListener('click',e=>{
  try{
   const a=e.target&&e.target.closest?e.target.closest('a[href]'):null; if(!a)return;
   const href=a.getAttribute('href')||'';
   if(/^(https?:)?\/\//i.test(href)){
    const u=new URL(a.href,location.href);
    if(u.origin!==location.origin){ e.preventDefault(); p2Aviso154('La app no abre enlaces externos.'); }
   }
  }catch(err){}
 },true);

 /* ------------------------------------------------------------------ */
 /* P2-3 · copia JSON con el número de esquema y versión 1.54.0          */
 /* ------------------------------------------------------------------ */
 exportData=function(){
  if(loadError136)return exportUnreadable136();
  autoFeedToday();
  const config=fincaCoords();
  const data={...db,...(config.custom?{fincaLocation:{lat:config.lat,lon:config.lon}}:{}),schema:154};
  const errores=typeof p1DiagList153==='function'?p1DiagList153():[];
  const payload={format:'avicola_v3',schema:154,exportedAt:new Date().toISOString(),diagnostico:{app:'Finca San Nicolás · Android '+P2_VERSION154,momento:new Date().toISOString(),errores},data};
  if(window.FincaAndroid&&typeof FincaAndroid.exportFile==='function'){FincaAndroid.exportFile('respaldo-avicola-'+date()+'.json','application/json',JSON.stringify(payload,null,2));return;}
  const b=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=document.createElement('a');
  a.href=u;a.download='respaldo-avicola-'+date()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
 };

 /* ------------------------------------------------------------------ */
 /* Enganches: render, estilos, iconos y ficha                           */
 /* ------------------------------------------------------------------ */
 const p2RenderPrev154=render;
 render=function(){
  try{ if(!loadError136&&db&&db.schema!==P2_ESQUEMA154&&typeof window.p2MigrarEsquema154==='function')db=window.p2MigrarEsquema154(db); }catch(e){ console.error('P2 esquema',e); }
  p2RenderPrev154();
  try{ p2IconosDom154(); }catch(e){ console.error('P2 iconos',e); }
  try{
   document.querySelectorAll('#view details[data-p2-ficha][open]').forEach(d=>p2CargarFicha154(d));
  }catch(e){ console.error('P2 ficha abierta',e); }
 };
 try{ p2UnificarEstilos154(); }catch(e){ console.error('P2 estilos',e); }
 try{ render(); }catch(e){ console.error('P2 arranque',e); }
})();
