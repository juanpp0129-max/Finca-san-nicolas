/* Finca San Nicolás 1.61.0 · rediseño moderno e interacción (31 dic 2026).
   Capa solo visual e interactiva: no cambia cálculos, datos, textos
   semánticos ni nombres de acciones.

   - Modo claro / oscuro (el oscuro es el principal), persistente, con su
     botón en la barra superior (sol / luna).
   - Iconos SVG propios en lugar de emojis o símbolos.
   - Gráficos nuevos del Inicio, Finanzas y Alimento: barras que se dibujan
     al abrir y responden al tocar (muestran el dato de ese mes / día).
   - Cifras del héroe que suben al aparecer.
   - Estados vacíos con un botón para empezar (acciones que ya existen).
   - Transición suave entre pantallas y esqueleto al cargar. */
(()=>{
 'use strict';

 const P161_VERSION = '1.61.0';
 const P161_CLAVE = 'avicola_san_nicolas_v1_modo';
 const P161_MESES = ['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
 const P161_MESES_L = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

 /* ================================================================== */
 /* Iconos SVG propios (24x24, trazo redondeado)                        */
 /* ================================================================== */
 const P161_TRAZOS = {
  '🐓':'M5 14a7 7 0 0 1 12-5l4-2-1 4c1 1 1 2 1 3a8 8 0 0 1-8 8H9a4 4 0 0 1-4-4z M15 10.5h.01',
  '🐔':'M5 14a7 7 0 0 1 12-5l4-2-1 4c1 1 1 2 1 3a8 8 0 0 1-8 8H9a4 4 0 0 1-4-4z M15 10.5h.01',
  '📦':'M3 8l9-5 9 5v8l-9 5-9-5z M3 8l9 5 9-5 M12 13v8',
  '💳':'M3 6h18v12H3z M3 10h18 M7 15h4',
  '💵':'M3 6h18v12H3z M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  '💠':'M12 3l7 9-7 9-7-9z M12 8l3 4-3 4-3-4z',
  '🤝':'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20a5 5 0 0 1 10 0 M11 20a5 5 0 0 1 10 0',
  '🔔':'M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6z M10 19a2 2 0 0 0 4 0',
  '📊':'M4 20V11 M10 20V4 M16 20v-6 M2.5 20h19',
  '🛒':'M3 4h2l3 11h10l3-8H6 M9 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z M18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z',
  '📅':'M4 6h16v15H4z M4 10h16 M8 3v4 M16 3v4',
  '🌤':'M7 16a4 4 0 0 1 .4-8 5 5 0 0 1 9.5 1.6A3.5 3.5 0 0 1 16.5 16z M3 8l1-2 M12 2v2 M20 8l-1.5-1.5',
  '⚖':'M12 4v16 M7 20h10 M5 8h14 M5 8l-2.5 5.2a3 3 0 0 0 5 0z M19 8l2.5 5.2a3 3 0 0 1-5 0z',
  '⚡':'M13 3L5 14h6l-1 7 8-11h-6z',
  '✓':'M5 13l4 4 10-10',
  '✚':'M12 5v14 M5 12h14',
  '＋':'M12 5v14 M5 12h14',
  '✎':'M4 20h4L18.5 9.5a2 2 0 0 0-4-4L4 16z M14 6l4 4',
  '☀':'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z M12 2v2 M12 20v2 M4 12H2 M22 12h-2 M5 5l1.5 1.5 M17.5 17.5L19 19 M19 5l-1.5 1.5 M6.5 17.5L5 19',
  '⚙':'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  '👥':'M8 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M16 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M3 20a5 5 0 0 1 10 0 M11 20a5 5 0 0 1 10 0',
  '📍':'M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12z M12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  '♙':'M12 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6z M9 11h6l1 7H8z M6 21h12',
  '▤':'M5 6h14 M5 12h14 M5 18h10',
  '▦':'M4 4h7v7H4z M13 4h7v7h-7z M4 13h7v7H4z M13 13h7v7h-7z',
  '▣':'M6 3h12v18H6z M9 8h6 M9 12h6 M9 16h3',
  '◉':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  '◈':'M12 3l9 9-9 9-9-9z M12 8l4 4-4 4-4-4z',
  '₱':'M7 20V4h6a4 4 0 0 1 0 8H7 M5 8h12 M5 12h12',
  '⌂':'M3 11l9-8 9 8v9h-6v-6H9v6H3z',
  '◷':'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z M12 7v5l3 2'
 };
 function p161Svg(clave){
  const d = P161_TRAZOS[clave];
  if(!d) return '';
  return '<svg class="f61-svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
 }
 const P161_RE = /[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u2B00-\u2BFF\u25A4\u25A6\u25A3\u25C9\u25C8\u20B1\u2669\u2302\u25F7\uFF0B]\uFE0F?/gu;
 function p161Iconos(root){
  if(!root || !root.ownerDocument) return;
  try{
   const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
   const nodos = [];
   while(walker.nextNode()) nodos.push(walker.currentNode);
   for(const n of nodos){
    const t = n.nodeValue || '';
    if(!t) continue;
    P161_RE.lastIndex = 0;
    if(!P161_RE.test(t)) continue;
    if(n.parentElement && n.parentElement.closest('script,style,textarea,svg')) continue;
    const frag = document.createDocumentFragment();
    let last = 0, m, hay = false;
    P161_RE.lastIndex = 0;
    while((m = P161_RE.exec(t))){
     const base = m[0].replace(/\uFE0F/g,'');
     const clave = P161_TRAZOS[base] ? base : (P161_TRAZOS[m[0]] ? m[0] : '');
     if(!clave) continue;
     hay = true;
     if(m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
     const sp = document.createElement('span');
     sp.className = 'f61-ico'; sp.setAttribute('aria-hidden','true');
     sp.innerHTML = p161Svg(clave);
     frag.appendChild(sp);
     last = m.index + m[0].length;
    }
    if(!hay) continue;
    if(last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
    if(n.parentNode) n.parentNode.replaceChild(frag, n);
   }
  }catch(e){ console.error('1.61 iconos', e); }
 }

 /* ================================================================== */
 /* Formato y fechas                                                    */
 /* ================================================================== */
 function p161Esc(v){ return String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
 function p161Money(v){
  try{ if(typeof money==='function'){ const s=money(v); if(s && s!=='—') return s; } }catch(e){}
  const n = Number(v); if(!Number.isFinite(n)) return '—';
  const neg = n < 0, abs = Math.round(Math.abs(n));
  return (neg?'-$ ':'$ ') + String(abs).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
 }
 function p161Kg(v){
  try{ if(typeof feedWeight==='function'){ const s=feedWeight(v); if(s) return s; } }catch(e){}
  const n = Number(v); if(!Number.isFinite(n)) return '—';
  return String(Math.round(n*100)/100).replace('.',',') + ' kg';
 }
 function p161Fmt(v, tipo){
  if(tipo === 'num') return String(Math.round(v));
  if(tipo === 'kg') return p161Kg(v);
  return p161Money(v);
 }
 /* Fecha de hoy en Bogotá (UTC-5 todo el año), como fecha UTC para hacer cuentas. */
 function p161HoyCO(){
  const t = new Date(Date.now() - 5*3600000);
  return new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()));
 }
 function p161Iso(d){ return d.toISOString().slice(0,10); }

 /* ================================================================== */
 /* Modo claro / oscuro                                                 */
 /* ================================================================== */
 const P161_SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 2.6v2.2M12 19.2v2.2M4.4 12H2.2M21.8 12h-2.2M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
 const P161_LUNA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.2 8.2 0 0 1 9.5 4a8.2 8.2 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 function p161Modo(){
  try{ return localStorage.getItem(P161_CLAVE) === 'claro' ? 'claro' : 'oscuro'; }catch(e){ return 'oscuro'; }
 }
 function p161AplicarModo(m){
  if(!document.body) return;
  document.body.classList.toggle('modo-claro', m === 'claro');
  const b = document.getElementById('f61-tema');
  if(b){
   b.setAttribute('aria-label', m === 'claro' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
   b.setAttribute('title', m === 'claro' ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
   b.setAttribute('aria-pressed', m === 'claro' ? 'true' : 'false');
   b.innerHTML = m === 'claro' ? P161_SOL : P161_LUNA;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if(meta) meta.setAttribute('content', m === 'claro' ? '#f2f5ef' : '#070c0a');
 }
 function p161AlternarModo(){
  const n = p161Modo() === 'claro' ? 'oscuro' : 'claro';
  try{ localStorage.setItem(P161_CLAVE, n); }catch(e){}
  p161AplicarModo(n);
  try{ toast141(n === 'claro' ? 'Modo claro activado' : 'Modo oscuro activado'); }catch(e){}
 }
 window.p161AlternarModo = p161AlternarModo;
 window.p161Modo = p161Modo;
 function p161BotonTema(){
  const g = document.querySelector('.app-topbar .app-greeting');
  if(!g) return;
  let b = document.getElementById('f61-tema');
  if(!b){
   b = document.createElement('button');
   b.type = 'button'; b.id = 'f61-tema'; b.className = 'f61-tema';
   b.setAttribute('aria-label', 'Cambiar a modo claro');
   b.addEventListener('click', p161AlternarModo);
   g.appendChild(b);
  }
  p161AplicarModo(p161Modo());
 }

 /* ================================================================== */
 /* Datos de los gráficos (solo lectura de lo que ya está guardado)     */
 /* ================================================================== */
 function p161ResumenMeses(n){
  const hoy = p161HoyCO(), out = [], idx = {};
  for(let i = n-1; i >= 0; i--){
   const d = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - i, 1));
   const clave = d.getUTCFullYear() + '-' + String(d.getUTCMonth()+1).padStart(2,'0');
   const fila = {clave, anio: d.getUTCFullYear(), mes: d.getUTCMonth(), ventas:0, gastos:0, ganancia:0};
   out.push(fila); idx[clave] = fila;
  }
  try{
   for(const s of (db.sales || [])){
    const k = String(s.date || '').slice(0,7);
    if(idx[k]) idx[k].ventas += Number(s.total || 0);
   }
   for(const p of (db.payments || [])){
    if(p.kind !== 'gasto') continue;
    const k = String(p.date || '').slice(0,7);
    if(idx[k]) idx[k].gastos += Number(p.amount || 0);
   }
  }catch(e){ console.error('1.61 resumen', e); }
  for(const f of out) f.ganancia = f.ventas - f.gastos;
  return out;
 }
 function p161ConsumoDias(n){
  const hoy = p161HoyCO(), out = [], idx = {};
  for(let i = n-1; i >= 0; i--){
   const d = new Date(hoy.getTime() - i*86400000);
   const clave = p161Iso(d);
   const fila = {clave, dia: d.getUTCDate(), mes: d.getUTCMonth(), kg: 0};
   out.push(fila); idx[clave] = fila;
  }
  try{
   for(const m of (db.moves || [])){
    if(m.type !== 'alimentacion') continue;
    const k = String(m.date || '').slice(0,10);
    if(idx[k]) idx[k].kg += Number(m.qty || 0);
   }
  }catch(e){ console.error('1.61 consumo', e); }
  return out;
 }

 /* ================================================================== */
 /* Gráficos tocables                                                   */
 /* ================================================================== */
 window.p161Datos = window.p161Datos || {};
 function p161Registrar(id, filas){ window.p161Datos[id] = filas; }
 function p161Detalle(id, i){
  const filas = (window.p161Datos || {})[id];
  if(!filas || !filas[i]) return;
  const f = filas[i];
  const barra = document.querySelectorAll('#f61-bars-' + id + ' .f61-col');
  barra.forEach((b, k)=>{ b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
  const det = document.getElementById('f61-det-' + id);
  if(!det) return;
  if(id === 'inicio' || id === 'finanzas'){
   det.innerHTML = '<span class="f61-pill ' + (f.ganancia >= 0 ? 'up' : 'down') + '">' + P161_MESES_L[f.mes] + ' ' + f.anio + '</span>'
    + ' Ventas <b>' + p161Money(f.ventas) + '</b> · Gastos <b>' + p161Money(f.gastos) + '</b> · Balance <b>' + p161Money(f.ganancia) + '</b>';
  }else if(id === 'alimento'){
   det.innerHTML = '<span class="f61-pill up">Día ' + f.dia + '/' + (f.mes+1) + '</span> Consumo registrado <b>' + p161Kg(f.kg) + '</b>';
  }
 }
 window.p161Detalle = p161Detalle;

 /* ================================================================== */
 /* Cifras que suben                                                    */
 /* ================================================================== */
 function p161Contar(el){
  if(!el || el.dataset.f61Count === '1') return;
  el.dataset.f61Count = '1';
  const valor = Number(el.getAttribute('data-f61-val')), tipo = el.getAttribute('data-f61-fmt') || 'money';
  if(!Number.isFinite(valor)) return;
  let reducido = false;
  try{ reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches; }catch(e){}
  if(reducido) return;
  const inicio = performance.now(), dur = 420;
  const paso = ahora=>{
   const k = Math.min(1, (ahora - inicio)/dur), e = 1 - Math.pow(1 - k, 3);
   el.textContent = p161Fmt(valor*e, tipo);
   if(k < 1) requestAnimationFrame(paso); else el.textContent = p161Fmt(valor, tipo);
  };
  el.textContent = p161Fmt(0, tipo);
  requestAnimationFrame(paso);
 }

 /* ================================================================== */
 /* Inicio: héroe de balance + barras de 6 meses + accesos              */
 /* ================================================================== */
 function p161HeroBalance(id, conGrid){
  const filas = p161ResumenMeses(6);
  p161Registrar(id, filas);
  const act = filas[filas.length-1], prev = filas[filas.length-2];
  const max = Math.max(1, ...filas.map(f=>Math.abs(f.ganancia)));
  let vari = null;
  if(prev && Math.abs(prev.ganancia) > 0) vari = Math.round((act.ganancia - prev.ganancia) / Math.abs(prev.ganancia) * 100);
  const cols = filas.map((f,i)=>{
   const alto = Math.max(4, Math.round(Math.abs(f.ganancia)/max*100));
   return '<button type="button" class="f61-col' + (i === filas.length-1 ? ' on' : '') + '" style="--i:' + i + '" aria-pressed="' + (i === filas.length-1 ? 'true' : 'false') + '" aria-label="' + P161_MESES_L[f.mes] + ' ' + f.anio + ': balance ' + p161Esc(p161Money(f.ganancia)) + '" onclick="p161Detalle(\'' + id + '\',' + i + ')">'
    + '<i class="' + (f.ganancia < 0 ? 'neg' : '') + '" style="height:' + alto + '%"></i><small>' + P161_MESES[f.mes] + '</small></button>';
  }).join('');
  const pill = vari === null ? '<span class="f61-pill neutral">Últimos 6 meses</span>'
   : '<span class="f61-pill ' + (vari >= 0 ? 'up' : 'down') + '">' + (vari >= 0 ? '▲' : '▼') + ' ' + Math.abs(vari) + ' % vs ' + P161_MESES[prev.mes] + '</span>';
  const grid = conGrid ? '<div class="f61-hero-grid"><div><small><i class="f61-dot lime"></i>Ventas</small><b>' + p161Money(act.ventas) + '</b></div><div><small><i class="f61-dot orange"></i>Gastos</small><b>' + p161Money(act.gastos) + '</b></div></div>' : '';
  return '<div class="f61-hero' + (conGrid ? ' f61-hero-fz' : '') + '" id="f61-hero-' + id + '">'
   + '<div class="f61-hero-top"><span class="f61-eyebrow">Balance de ' + P161_MESES_L[act.mes] + '</span>' + pill + '</div>'
   + '<div class="f61-num" data-f61-fmt="money" data-f61-val="' + act.ganancia + '">' + p161Esc(p161Money(act.ganancia)) + '</div>'
   + (conGrid ? '' : '<div class="f61-sub">Ventas ' + p161Esc(p161Money(act.ventas)) + ' · Gastos ' + p161Esc(p161Money(act.gastos)) + '</div>')
   + grid
   + '<div class="f61-bars" id="f61-bars-' + id + '" role="group" aria-label="Balance de los últimos 6 meses">' + cols + '</div>'
   + '<div class="f61-detalle" id="f61-det-' + id + '" aria-live="polite">Toca una barra para ver el mes.</div>'
   + '</div>';
 }
 function p161Inicio(v){
  const shell = v.querySelector('.dash-shell');
  if(!shell || v.querySelector('#f61-hero-inicio')) return;
  const acciones = '<div class="f61-quick" role="group" aria-label="Acciones frecuentes">'
   + '<button type="button" onclick="goForm(\'ventas\',\'venta\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>Venta</button>'
   + '<button type="button" onclick="goForm(\'finanzas\',\'compra-mixta\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-2-1.4L14 21l-2-1.4L10 21l-2-1.4L6 21z M9 8h6 M9 12h6"/></svg>Gasto</button>'
   + '<button type="button" onclick="go(\'guia\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3h10l-1.5 3.1c2.2 1.6 3.7 4.1 3.7 7.4V19a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-5.5c0-3.3 1.5-5.8 3.7-7.4z M8 6.1h8"/></svg>Alimento</button>'
   + '<button type="button" onclick="goForm(\'beneficio\',\'beneficio-grupo\')"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v16 M7 20h10 M5 8h14 M5 8l-2.5 5.2a3 3 0 0 0 5 0z M19 8l2.5 5.2a3 3 0 0 1-5 0z"/></svg>Beneficio</button>'
   + '</div>';
  shell.insertAdjacentHTML('afterbegin', p161HeroBalance('inicio', false) + acciones);
  const num = shell.querySelector('.f61-num');
  if(num) p161Contar(num);
 }
 function p161Finanzas(v){
  if(v.querySelector('#f61-hero-finanzas')) return;
  const filas = p161ResumenMeses(6);
  const max = Math.max(1, ...filas.map(f=>Math.max(f.ventas, f.gastos)));
  const cols = filas.map((f,i)=>{
   const vh = Math.max(f.ventas > 0 ? 4 : 0, Math.round(f.ventas/max*100));
   const gh = Math.max(f.gastos > 0 ? 4 : 0, Math.round(f.gastos/max*100));
   return '<button type="button" class="f61-col' + (i === filas.length-1 ? ' on' : '') + '" style="--i:' + i + '" aria-pressed="' + (i === filas.length-1 ? 'true' : 'false') + '" aria-label="' + P161_MESES_L[f.mes] + ' ' + f.anio + ': ventas ' + p161Esc(p161Money(f.ventas)) + ', gastos ' + p161Esc(p161Money(f.gastos)) + '" onclick="p161Detalle(\'finanzas\',' + i + ')">'
    + '<span class="f61-col-pair"><i style="height:' + vh + '%"></i><i class="gasto" style="height:' + gh + '%"></i></span><small>' + P161_MESES[f.mes] + '</small></button>';
  }).join('');
  const grafico = '<section class="f61-chartcard" aria-label="Ventas y gastos por mes">'
   + '<div class="f61-chart-head"><div><h3 class="f61-chart-title">Ventas y gastos por mes</h3><span class="f61-chart-sub">Últimos 6 meses · toca un mes para ver el dato</span></div>'
   + '<div class="f61-legend"><span><i class="f61-dot lime"></i>Ventas</span><span><i class="f61-dot orange"></i>Gastos</span></div></div>'
   + '<div class="f61-bars" id="f61-bars-finanzas" role="group" aria-label="Ventas y gastos por mes">' + cols + '</div>'
   + '<div class="f61-detalle" id="f61-det-finanzas" aria-live="polite">Toca una barra para ver el mes.</div></section>';
  const dona = '<section class="f61-chartcard" aria-label="Reparto de utilidad">'
   + '<div class="f61-chart-head"><div><h3 class="f61-chart-title">Reparto de utilidad</h3><span class="f61-chart-sub">Porcentajes del manejo</span></div></div>'
   + '<div class="f61-donut-wrap"><div class="f61-donut" role="img" aria-label="Reparto: dueño 35 %, crecimiento 35 %, mantenimiento 20 %, emergencias 10 %"><b>100 %</b></div>'
   + '<div class="f61-dleg"><span><i class="f61-dot lime"></i>Dueño <b>35 %</b></span><span><i class="f61-dot mint"></i>Crecimiento <b>35 %</b></span>'
   + '<span><i class="f61-dot blue"></i>Mantenimiento <b>20 %</b></span><span><i class="f61-dot amber"></i>Emergencias <b>10 %</b></span></div></div></section>';
  v.insertAdjacentHTML('afterbegin', p161HeroBalance('finanzas', true) + grafico + dona);
  p161Registrar('finanzas', filas);
  const num = v.querySelector('.f61-num');
  if(num) p161Contar(num);
 }
 function p161Alimento(v){
  if(v.querySelector('#f61-hero-alimento')) return;
  const dias = p161ConsumoDias(7);
  p161Registrar('alimento', dias);
  const max = Math.max(0.001, ...dias.map(d=>d.kg));
  const cols = dias.map((d,i)=>{
   const alto = Math.max(4, Math.round(d.kg/max*100));
   return '<button type="button" class="f61-col' + (i === dias.length-1 ? ' on' : '') + '" style="--i:' + i + '" aria-pressed="' + (i === dias.length-1 ? 'true' : 'false') + '" aria-label="Día ' + d.dia + ': ' + p161Esc(p161Kg(d.kg)) + '" onclick="p161Detalle(\'alimento\',' + i + ')">'
    + '<i class="mint" style="height:' + alto + '%"></i><small>' + d.dia + '</small></button>';
  }).join('');
  let engorde = 0, inicio = 0;
  try{ engorde = typeof stock === 'function' ? stock('engorde') : 0; inicio = typeof stock === 'function' ? stock('inicio') : 0; }catch(e){}
  const html = '<div class="f61-hero f61-hero-al" id="f61-hero-alimento">'
   + '<div class="f61-hero-top"><span class="f61-eyebrow">Engorde disponible</span><span class="f61-pill neutral">Inicio ' + p161Esc(p161Kg(inicio)) + '</span></div>'
   + '<div class="f61-num" data-f61-fmt="kg" data-f61-val="' + engorde + '">' + p161Esc(p161Kg(engorde)) + '</div>'
   + '<div class="f61-sub">Consumo diario registrado · últimos 7 días</div>'
   + '<div class="f61-bars" id="f61-bars-alimento" role="group" aria-label="Consumo diario de los últimos 7 días">' + cols + '</div>'
   + '<div class="f61-detalle" id="f61-det-alimento" aria-live="polite">Toca una barra para ver el día.</div>'
   + '</div>';
  v.insertAdjacentHTML('afterbegin', html);
  const num = v.querySelector('.f61-num');
  if(num){ p161Contar(num); }
 }

 /* ================================================================== */
 /* Estados vacíos con botón para empezar                               */
 /* ================================================================== */
 function p161AbrirFormulario(){
  const v = document.getElementById('view'); if(!v) return;
  let f = v.querySelector('form[data-action]');
  if(!f) return;
  let el = f.parentElement;
  while(el){ if(el.tagName === 'DETAILS') el.open = true; el = el.parentElement; }
  f.scrollIntoView?.({block:'start'});
  const campo = f.querySelector('input:not([type=hidden]),select,textarea');
  if(campo) try{ campo.focus({preventScroll:true}); }catch(e){}
 }
 function p161AccionVacio(pg){
  if(pg === 'inicio') return ['Crear lote', 'go(\'lotes\')'];
  if(pg === 'lotes') return ['Crear el primer lote', 'goForm(\'lotes\',\'lot\')'];
  if(pg === 'ventas') return ['Registrar venta', 'goForm(\'ventas\',\'venta\')'];
  if(pg === 'clientes') return ['Agregar cliente', 'goForm(\'clientes\',\'cliente\')'];
  if(pg === 'inventario') return ['Registrar compra', 'goForm(\'inventario\',\'compra\')'];
  if(pg === 'consumos') return ['Registrar consumo', 'goForm(\'consumos\',\'alimentacion\')'];
  if(pg === 'beneficio') return ['Registrar beneficio', 'goForm(\'beneficio\',\'beneficio-grupo\')'];
  if(pg === 'finanzas') return ['Registrar gasto', 'goForm(\'finanzas\',\'compra-mixta\')'];
  if(pg === 'tratamientos') return ['Registrar aplicación', 'p161AbrirFormulario()'];
  return null;
 }
 window.p161AbrirFormulario = p161AbrirFormulario;
 function p161Vacios(v, pg){
  const acc = p161AccionVacio(pg);
  if(!acc) return;
  let vacios = [...v.querySelectorAll('.empty, .empty-dash, .f49-empty')];
  v.querySelectorAll('p.hint, .hint').forEach(h=>{
   const t = (h.textContent || '').trim();
   if(/^Todavía no hay/i.test(t) && !vacios.includes(h)) vacios.push(h);
  });
  vacios.forEach(el=>{
   if(el.querySelector('button, a, .btn, .f61-empezar')) return;
   if(el.closest('[data-p2-welcome], .p2-bienvenida')) return;
   const b = document.createElement('button');
   b.type = 'button'; b.className = 'btn f61-empezar';
   b.textContent = acc[0];
   b.setAttribute('data-f61-empezar', pg);
   b.addEventListener('click', ()=>{ try{ new Function(acc[1])(); }catch(e){ console.error('1.61 vacio', e); } });
   el.appendChild(b);
  });
 }

 /* ================================================================== */
 /* Enganche por cada render                                            */
 /* ================================================================== */
 function p161PaginaActual(){
  try{ if(typeof page !== 'undefined' && page) return page; }catch(e){}
  return (document.body && document.body.dataset.page) || 'inicio';
 }
 function p161QuitarEsqueleto(){
  const e = document.getElementById('f61-esqueleto');
  if(e){ e.hidden = true; if(e.parentNode) e.parentNode.removeChild(e); }
 }
 function p161DespuesDeRender(){
  try{
   const pg = p161PaginaActual();
   p161BotonTema();
   const v = document.getElementById('view');
   if(v){
    p161Iconos(v);
    p161Vacios(v, pg);
    if(pg === 'inicio') p161Inicio(v);
    else if(pg === 'finanzas') p161Finanzas(v);
    else if(pg === 'guia') p161Alimento(v);
    v.querySelectorAll('.f61-num[data-f61-val]').forEach(p161Contar);
    v.classList.remove('f61-entra'); void v.offsetWidth; v.classList.add('f61-entra');
   }
   const t = document.getElementById('toast141'); if(t) p161Iconos(t);
  }catch(e){ console.error('1.61 render', e); }
  p161QuitarEsqueleto();
 }
 (function p161Enganchar(){
  try{
   if(typeof window.render === 'function' && !window.render.f61){
    const orig = window.render;
    const envuelto = function(){ const r = orig.apply(this, arguments); p161DespuesDeRender(); return r; };
    envuelto.f61 = true;
    window.render = envuelto;
   }
  }catch(e){ console.error('1.61 enganche', e); }
 })();

 /* Iconos también en los diálogos y hojas que se abren después */
 (function p161Observador(){
  try{
   if(!window.MutationObserver) return;
   const ob = new MutationObserver(lista=>{
    for(const m of lista){
     for(const n of m.addedNodes){
      if(n.nodeType !== 1) continue;
      if(n.closest && n.closest('#view')) continue;
      if(n.tagName === 'DIALOG' || (n.classList && (n.classList.contains('stock-count') || n.tagName === 'FORM'))) p161Iconos(n);
     }
    }
   });
   ob.observe(document.body, {childList:true, subtree:true});
  }catch(e){}
 })();

 /* Arranque */
 try{
  p161AplicarModo(p161Modo());
  p161BotonTema();
  if(document.body && document.body.dataset.page && typeof render === 'function'){
   // El arranque de la app ya renderizó o está por renderizar; si ya hay vista, reforzar.
   const v = document.getElementById('view');
   if(v && v.innerHTML.trim()) p161DespuesDeRender();
  }
  setTimeout(p161QuitarEsqueleto, 2500);
 }catch(e){ console.error('1.61 arranque', e); }
})();
