"""1.49.0 deterministically redesigns published 1.48.0 presentation only."""
import hashlib,re,sys,zipfile
from pathlib import Path
base,dest=map(Path,sys.argv[1:3])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='c3c5d0bf7a7aeb03af52396efebd983013476d388ff2cd33a9777ba031d17a71'
dest.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    z.extractall(dest)
p=dest/'assets/index.html'; s=p.read_text()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:100],s.count(a),n)
    s=s.replace(a,b)
def span(a,b,fn):
    global s
    i=s.index(a);j=s.index(b,i+len(a))
    s=s[:i]+fn(s[i:j])+s[j:]
def replace_in(block,a,b,n=1):
    assert block.count(a)==n,(a[:100],block.count(a),n)
    return block.replace(a,b)

# Header: page identity, contextual accent and metadata disclosure, not a giant repeated block.
rep('<body class="f48" data-page="inicio">','<body class="f48 f49" data-page="inicio">')
rep('<header class="app-topbar">','<header class="app-topbar" data-module="inicio">')
rep('aria-label="Volver">← Atrás</button>','aria-label="Volver">‹</button>')
rep('<button id="profile-top" class="profile-button" onclick="goTab(\'respaldo\',\'perfil\')" aria-label="Perfil de la finca"></button><h1 id="title">¡Hola! · Panel avícola</h1><p class="sub" id="subtitle"></p></div><details class="f48-context" open><summary>Ubicación, clima y hora</summary>', '<div class="f49-page-heading"><h1 id="title">Finca San Nicolás</h1><p class="sub" id="subtitle"></p></div><button id="profile-top" class="profile-button" onclick="goTab(\'respaldo\',\'perfil\')" aria-label="Perfil de la finca"></button></div><details class="f48-context"><summary aria-label="Ubicación, clima y hora">Contexto</summary>')
rep('<div id="view"></div>','<div id="view" data-module="inicio"></div>')
for slug in ['inicio','lotes','guia','ventas','menu']:
    rep('<button type="button" data-nav="'+slug+'"','<button type="button" data-nav="'+slug+'" data-module="'+slug+'"')
rep("const ctx=document.querySelector('.f48-context');if(ctx)ctx.open=page==='inicio';","const ctx=document.querySelector('.f48-context');if(ctx)ctx.open=false;")
rep("const sector=document.getElementById('sector-name137');if(sector)sector.textContent=place137();","const head=document.querySelector('.app-topbar');if(head)head.dataset.module=page;const region=document.getElementById('view');if(region)region.dataset.module=page;const sector=document.getElementById('sector-name137');if(sector)sector.textContent=place137();")
rep('<button class="nav ${k===page?\'active\':\'\'}" onclick="go(\'${k}\')">','<button class="nav ${k===page?\'active\':\'\'}" data-module="${k}" ${k===page?\'aria-current="page"\':\'\'} onclick="go(\'${k}\')">')
rep("beneficio:'Procesamiento y trazabilidad',ventas:", "beneficio:'Procesamiento y trazabilidad',ambiente:'Clima y manejo de corrales',consumos:'Consumo y conciliación',tratamientos:'Aplicaciones y retiro',ventas:")
rep('Android 1.48.0','Android 1.49.0')
# Shared display components. Keep names, IDs, handlers and exact form fields.
rep('function form(title,body,action){return `<div class="card"><h2>${title}</h2><form data-action=', 'function form(title,body,action){return `<div class="card f49-form-card" data-form="${safe(action)}"><h2 class="f49-section-heading">${title}</h2><form data-action=')
rep('function sectionR2(title,body,classes=""){return `<section class="card section section-card${classes?" "+classes:""}"><h2>${title}</h2>${body}</section>`}', 'function sectionR2(title,body,classes=""){return `<section class="card section section-card f49-section${classes?" "+classes:""}"><h2 class="f49-section-heading">${title}</h2>${body}</section>`}')
rep('function table(headers,rows){return `<div class="tablewrap"><table>', 'function table(headers,rows){return `<div class="tablewrap f49-table"><table>')
rep("""function recordCards(headers,rows){return '<div class="records">'+(rows.length?rows.map(r=>'<div class="record-card">'+headers.map((h,i)=>'<div class="record-line"><span>'+h+'</span><strong>'+showValue(r[i])+'</strong></div>').join('')+'</div>').join(''):'<p class="hint">Todavía no hay registros.</p>')+'</div>'}""","""function recordCards(headers,rows){return '<div class="records f49-records">'+(rows.length?rows.map(r=>'<div class="record-card f49-record">'+headers.map((h,i)=>h?'<div class="record-line"><span>'+h+'</span><strong>'+showValue(r[i])+'</strong></div>':'<div class="record-line f49-record-action"><strong>'+showValue(r[i])+'</strong></div>').join('')+'</div>').join(''):'<p class="hint f49-empty">Todavía no hay registros.</p>')+'</div>'}""")
rep('<div class="card"><div class="muted">${name}</div><div class="metric">', '<div class="card f49-metric-card"><div class="muted">${name}</div><div class="metric">')
rep('<div class="module-tabs" role="group" aria-label="Secciones del módulo">','<div class="module-tabs f49-tabs" role="group" aria-label="Secciones del módulo">')
rep('class="${activeTab===k?\'selected\':\'\'}" onclick="goTab(\'${page}\',\'${k}\')">','class="${activeTab===k?\'selected\':\'\'}" data-tab="${k}" data-module="${page}" onclick="goTab(\'${page}\',\'${k}\')">')
rep("""function tileR2(title,body,dest,tab='',wide=false){return `<button type="button" class="module-card${wide?' wide':''}" onclick="goTab('${dest}','${tab}')"><div class="module-head"><h2>${title}</h2><span aria-hidden="true">›</span></div>${body}</button>`}""","""function tileR2(title,body,dest,tab='',wide=false){return `<button type="button" class="module-card f49-module-tile${wide?' wide':''}" data-module="${dest}" onclick="goTab('${dest}','${tab}')"><div class="module-head"><span class="f49-module-icon" aria-hidden="true">${ico141(icons141[dest])}</span><h2>${title}</h2><span class="f49-module-arrow" aria-hidden="true">›</span></div><div class="f49-module-body">${body}</div></button>`}""")
# Homepage: full current feeding first, concise critical summary, operational directory before long alerts.
def dashboard(f):
    f=replace_in(f,"alerts.push(['Cartera vencida',money(overdueAmount()),'ventas','cartera']);","alerts.push(['Cartera vencida',money(overdueAmount()),'ventas','cartera','late']);")
    start=f.index(' return `<div class="dash-shell">')
    end=f.index('`;',start)+2
    old=f[start:end]
    a=old.index("${sectionR2('Alertas y actividades'")
    b=old.index("${sectionR2('Accesos rápidos'",a)
    # Reuse original alert/button actions exactly.
    alert=old[a:b]
    alert=alert.removeprefix("${sectionR2('Alertas y actividades',").removesuffix(")}")
    quick=old[b:old.index('${search141()}',b)]
    quick=quick.replace("<button onclick=\"goForm('${p}','${a}')\"><span>${i}</span>","<button type=\"button\" data-module=\"${a==='cliente'?'clientes':p}\" onclick=\"goForm('${p}','${a}')\"><span aria-hidden=\"true\">${ico141(icons141[a==='cliente'?'clientes':p])}</span>")
    qstart=old.index('<div class="module-grid">',old.index('${expenseAccess132()}'))
    qend=old.index('</div>',qstart)+6
    mod=old[qstart:qend]
    # Template expressions include nested HTML; split at tile starts (not markup delimiters).
    mod=mod.removeprefix('<div class="module-grid">').removesuffix('</div>')
    parts=re.split(r"(?=\$\{tileR2\(')",mod)
    parts=[x for x in parts if x]
    assert len(parts)==8,[x[:60] for x in parts]
    mapping={re.match(r"\$\{tileR2\('([^']+)'",x).group(1):x for x in parts}
    order=['Inventario','Ventas','Producción','Manejo ambiental','Consumos','Beneficio','Sanidad','Finanzas']
    # Original directory eight entries; preserve each one.
    assert set(mapping)==set(order),set(mapping)
    directory=''.join(mapping[t].replace(",'existencias',true)",",'existencias')").replace(",'',true)",",'')") for t in order)
    # Add only an access to the existing Clients route, not a new capability.
    i=directory.index(mapping['Ventas'])+len(mapping['Ventas'])
    directory=directory[:i]+"${tileR2('Clientes',`<strong>${db.clients.length} registrados</strong><small>Consulta y registro</small>`,'clientes') }"+directory[i:]
    critical=old[old.index('${active.map(pending137)'):old.index('<div class="module-grid">')]
    critical=critical.removeprefix('${active.map(pending137).join("")}')
    critical=critical.replace('class="warn137"','class="warn137 f48-state-danger"')
    rail="""${urgentToday?'<button type="button" class="warn137 f48-state-danger" onclick="openFeedGaps()">Raciones de hoy por revisar ›</button>':''}"""+critical
    tail=old[qend:old.index('<h2 class="dashboard-group-label">',qend)]
    fin=old[old.index('<h2 class="dashboard-group-label">'):old.index("${tileR2('Configuración'")]
    config=old[old.index("${tileR2('Configuración'"):].removesuffix('</div>`;')
    replacement=""" const criticalCount=alerts.filter(a=>a[4]==='late').length,attentionCount=alerts.filter(a=>a[4]!=='late'&&a[4]!=='ok'&&a[4]!=='info').length;
 const urgentToday=active.map(pending137).join("");
 return `<div class="dash-shell f49-home">${notice141()}
 <section class="f49-home-priority module-grid" aria-label="Alimentación de hoy">${tileR2('Alimentación',feedBody,'guia','',true)}</section>
 <div class="f49-critical-rail">"""+rail+"""</div>
 <details class="card f49-home-alerts" data-severity="${criticalCount||urgentToday?'danger':attentionCount?'warn':'ok'}"><summary><span>Alertas y actividades</span><span class="f49-alert-count ${criticalCount||urgentToday?'f48-state-danger':attentionCount?'f48-state-warn':'f48-state-ok'}">${criticalCount?criticalCount+' críticas · ':''}${alerts.length} avisos${urgentToday?' · Raciones por revisar':''}</span></summary><div class="f49-alert-list">${urgentToday}""" + "${"+alert+"}"+"""</div></details>
 <section class="f49-home-directory"><h2 class="f49-section-heading">Módulos de la finca</h2><div class="module-grid f49-module-directory">"""+directory+config+"""</div></section>
 <section class="f49-home-actions">"""+quick+"${search141()}<details class=\"card operacion-detail f49-settings-panel\"><summary>Más acciones de la finca</summary>${expenseAccess132()}</details></section>"+tail+"""<section class="f49-home-finance">"""+fin+"</section></div>`;"
    return f[:start]+replacement+f[end:]
# Directory extraction expects eight modules; keep explicit assertion after extraction.
span('function dashboardR2(){','function reconcileMeals',dashboard)
# Clients: search and existing records first, streamlined detail and separate editing target.
def clients(f):
    f=replace_in(f,"return `<div class=\"two\">${form('Nuevo cliente',field('name','Nombre del cliente')+`<div><label>Teléfono (opcional)</label><input name=\"phone\"></div>`,'cliente')}<div class=\"card\"><h2>Clientes registrados</h2>","return `<div class=\"f49-clients\"><div class=\"card f49-client-list\"><h2 class=\"f49-section-heading\">Clientes registrados</h2><button type=\"button\" class=\"btn f49-client-add\" onclick=\"openCreate149('cliente')\">Nuevo cliente</button>")
    f=replace_in(f,'<div class="record-card"><h3>${safe(c.name)} ${editBtn("client",c.id)}</h3>','<article class="record-card f49-client-card"><div class="f49-client-heading"><h3>${safe(c.name)}</h3><div class="f49-client-edit">${editBtn("client",c.id)}</div></div>')
    f=replace_in(f,'</p>${table([\'Fecha\',\'Pollos\',\'Venta\',\'Saldo\']','</p><details class="f49-client-history"><summary>Compras y abonos</summary>${table([\'Fecha\',\'Pollos\',\'Venta\',\'Saldo\']')
    f=replace_in(f,"editBtn('payment',v.id)]))}</div>`}).join('')||'<p class=\"hint\">No hay clientes registrados.</p>'}</div></div>`}","editBtn('payment',v.id)]))}</details></article>`}).join('')||'<p class=\"hint f49-empty\">No hay clientes registrados.</p>'}</div><details class=\"card f49-create-panel\" data-create=\"cliente\"><summary>Registrar nuevo cliente</summary>${form('Nuevo cliente',field('name','Nombre del cliente')+`<div><label>Teléfono (opcional)</label><input name=\"phone\"></div>`,'cliente')}</details></div>`}")
    return f
span('function viewClientes(){','\nfunction ',clients)
rep('function search137(el){','function openCreate149(action){const f=document.querySelector(\'form[data-action="\'+action+\'"]\');if(!f)return;for(let el=f.parentElement;el;el=el.parentElement)if(el.tagName===\'DETAILS\')el.open=true;f.scrollIntoView?.({block:"start"});f.querySelector(\'input:not([type=hidden]),select,textarea\')?.focus({preventScroll:true});}\nfunction search137(el){')
# Sales: explicit view builders instead of brittle HTML string slicing. Preserve all inputs/handlers.
def sales(f):
    prefix="function viewVentas(){let birds=available();return `<div class=\"two\">"
    divider='</div><div class="card section"><h2>Ventas</h2>'
    assert f.startswith(prefix) and divider in f
    start=f.index('${form(')
    stop=f.index('<div class="card"><h2>Regla de cobro',start)
    form=f[start:stop]
    form=form.replace('<p class="hint">No hay pollos beneficiados disponibles para vender.</p>','<div class="hint f49-sale-empty"><p>No hay pollos beneficiados disponibles para vender.</p><button type="button" class="btn secondary" onclick="go(\\\'beneficio\\\')">Consultar beneficio</button></div>')
    hist=f[f.index(divider)+len(divider):].removesuffix('}\n')
    # Original return's table expression, then viewDispatch; keep the original full dispatch operations.
    assert hist.endswith('`+viewDispatch()}') or hist.endswith('`+viewDispatch()')
    hist=hist.removesuffix('}').removesuffix('`+viewDispatch()')
    return """function saleNew149(){const birds=available();return `<div class="f49-sale-new">"""+form+"""</div>`;}
function saleHistory149(){return `<div class="f49-sale-history"><section class="card f49-section f49-sale-summary"><div><h2 class="f49-section-heading">Ventas</h2><small>${db.sales.length} registros</small></div><button class="btn" type="button" onclick="goTab('ventas','nueva')">Nueva venta</button></section>${viewDispatch()}<div class="card section f49-sale-ledger"><h2 class="f49-section-heading">Historial de ventas</h2>"""+hist+"""</div>`;}
function viewVentas(){return saleNew149()+saleHistory149()}
"""
span('function viewVentas(){','\nfunction ',sales)
start="['historial','Ventas y despachos',()=>{const full=viewVentas();"
end="['clientes','Clientes',viewClientes]"
span(start,end,lambda _: "['historial','Ventas y despachos',saleHistory149],['nueva','Nueva venta',saleNew149],")
# Inventory: product hierarchy and local transition warning; every legacy action remains present.
def inventory(f):
    f=replace_in(f,'class="card section f48-inventory-transition f48-state-info"><b>Engorde disponible · \'+safe(l.name)+\'</b>','class="card section f48-inventory-transition f49-inventory-transition f48-state-info"><div><b>Engorde disponible</b><small>\'+safe(l.name)+\'</small></div>')
    f=replace_in(f,'sectionR2(feedName(item),`<div class="summary-metrics">','sectionR2(`<span class="f49-product-heading"><img src="assets/${item===\'inicio\'?\'saco_inicio.png\':\'saco_engorde.png\'}" alt="" loading="lazy"><span>${safe(feedName(item))}</span></span>`,`<div class="summary-metrics">',2)
    f=replace_in(f,'<div><small>Existencias totales</small><b class="${stock(item)<0?\'shortage\':\'\'}">${feedWeight(stock(item))}</b></div>','<div class="f49-stock-main"><small>Existencias totales</small><b class="${stock(item)<0?\'shortage\':\'\'}">${feedWeight(stock(item))}</b></div>')
    f=replace_in(f,'<div><small>Disponible para raciones</small>','<div class="f49-stock-available"><small>Disponible para raciones</small>')
    f=replace_in(f,'</details>`)).join(\'\')+stockCountHistory()','</details>`,\'f49-inventory-product f49-product-\'+item)).join(\'\')+stockCountHistory()')
    f=replace_in(f,'${stockCountPanel(item)}`)}).join(\'\')','${stockCountPanel(item)}`,\'f49-inventory-product f49-product-\'+item)}).join(\'\')')
    f=replace_in(f,"['costos','Costos por lote',viewLotFeedCosts]],transition);}", "['costos','Costos por lote',viewLotFeedCosts]],(!activeTab||['existencias','plan'].includes(activeTab))?transition:transition?'<details class=\"card f49-settings-panel\"><summary>Transición de alimento por lote</summary>'+transition+'</details>':'');}")
    return f
span('function inventoryR2(){','\nfunction accountsR2',inventory)
# Purchase summaries: named product, state, date/quantity, amount, disclosure. Actions remain exactly in details.
rep('class="buy141" data-key="${safe(m.id)}"><summary><span class="badge141','class="buy141 f49-purchase" data-key="${safe(m.id)}"><summary><div class="f49-purchase-heading"><strong>${safe(title141(m))}</strong><span class="badge141')
rep('">${state}</span><strong>${safe(title141(m))}</strong><small>${ico141(\'calendar\')}${displayDate(m.date)}　${ico141(\'box\')}${safe(q)}</small><div class="bar141"><b>${bal>0?\'Pendiente \'+pesos141(bal):pesos141(m.cost)}</b><span>Ver ficha ${ico141(\'arrow\')}</span></div></summary>', '">${state}</span></div><div class="f49-purchase-meta"><small>${ico141(\'calendar\')}${displayDate(m.date)}</small><small>${ico141(\'box\')}${safe(q)}</small></div><div class="bar141 f49-purchase-total"><b>${bal>0?\'Pendiente \'+pesos141(bal):pesos141(m.cost)}</b><span class="f49-purchase-expand">Ver ficha ${ico141(\'arrow\')}</span></div></summary>')
# Finance: amount first; balance and pending obligations differ visually, not mathematically.
def accounts(f):
    a=f.index('${!method?`<div class="cash-total145">')
    # Locate closing fragment via the exact first closing template expression.
    end=f.index('}`+table',a)+1
    total=f[a:end];f=f[:a]+f[end:]
    f=replace_in(f,'`<div class="summary-metrics">','`'+total+'<div class="summary-metrics">')
    return f.replace('editBtn(\'payment\',p.id)])));}','editBtn(\'payment\',p.id)])),\'f49-finance-balance\');}')
span('function accountsR2(method){','\nfunction obligationsR2',accounts)
rep("sectionR2('Compras por pagar · '+pesos141(debt141()),(pendingPurchases().map(card141).join('')||'Al día')+viewPurchasePayment())","sectionR2('Compras por pagar',`<div class=\"f49-obligation-total ${debt141()>0?'f48-state-warn':'f48-state-ok'}\"><small>Saldo pendiente</small><b>${pesos141(debt141())}</b></div>`+(pendingPurchases().map(card141).join('')||'Al día')+viewPurchasePayment(),'f49-finance-obligations')")
# Lots and feeding: separate actions from names, retain every operational field.
rep('<article class="lot-card">','<article class="lot-card f49-lot-card">')
rep('<div class="lot-head"><div class="lot-identity">','<div class="lot-head f49-lot-heading"><div class="lot-identity">')
rep('</span>${editBtn(\'lot\',l.id)}</div><div class="lot-progress">','</span><div class="f49-lot-edit">${editBtn(\'lot\',l.id)}</div></div><div class="lot-progress">')
rep('sectionR2(`${safe(l.name)} · Día ${d} · ${alive(l)} aves`,','sectionR2(`<span class="f49-guide-heading"><span>${safe(l.name)}</span><small>Día ${d} · ${alive(l)} aves</small></span>`,')
# Climate and environmental controls first, configuration stays available at end.
rep("""function viewAmbiente(){return weatherPanel()+locationPanel()+optionalSensor()+db.lots.filter(l=>alive(l)>0).map(l=>'<div class="card section"><h2>'+safe(l.name)+'</h2>'+envPanel(l)+envCalendar(l)+'</div>').join('');}""","""function viewAmbiente(){return weatherPanel()+db.lots.filter(l=>alive(l)>0).map(l=>'<section class="card section f49-environment-lot"><h2 class="f49-section-heading">'+safe(l.name)+'</h2>'+envPanel(l)+envCalendar(l)+'</section>').join('')+(db.lots.some(l=>alive(l)>0)?'':'<p class="hint f49-empty">Sin lotes activos.</p>')+'<details class="card f49-settings-panel"><summary>Ubicación y termómetro</summary>'+locationPanel()+optionalSensor()+'</details>';}""")
rep("return '<div class=\"card section\"><h2>Clima exterior · '","return '<div class=\"card section f49-weather\"><h2 class=\"f49-section-heading\">Clima exterior · '")
rep("+productSupply145(l,f))).join('')||sectionR2('Consumos'","+productSupply145(l,f),'f49-consumption-lot')).join('')||sectionR2('Consumos'")
# Benefit: existing available number first, then harvesting actions and history.
def benefit(f):
    block='<div class="card"><h2>Existencias de pollo entero</h2><div class="metric green">${available().length} pollos</div></div>'
    assert f.count(block)==1
    f=f.replace(block,'')
    f=replace_in(f,"return notice140()+db.lots","return `<div class=\"card f49-harvest-stock\"><h2 class=\"f49-section-heading\">Existencias de pollo entero</h2><div class=\"metric green\">${available().length} pollos</div></div>`+notice140()+db.lots")
    f=f.replace('<div class="card"><h2>Beneficio por grupo</h2>','<div class="card f49-form-card"><h2 class="f49-section-heading">Beneficio por grupo</h2>')
    return f
span('function viewBeneficio(){','\nfunction ',benefit)
# Sanidad: historical/status display first, registration stays one tap away.
def health(f):
    a=f.index(' return (db.lots.length?form(');b=f.index("'<div class=\"card section\"><h2>Aplicaciones por lote",a)
    # Keep exact form (and no-lot warning) available as disclosure.
    form=f[a:b].strip().removeprefix('return ').removesuffix('+')
    history=f[b:].strip().removesuffix('}').strip().removesuffix(';')
    history=history.replace('<div class="card section"><h2>Aplicaciones por lote','<div class="card section f49-treatment-history"><h2 class="f49-section-heading">Aplicaciones por lote')
    return f[:a]+" return "+history+"+'<details class=\"card f49-create-panel\" data-create=\"tratamiento\"><summary>Registrar aplicación</summary>'+"+form+"+'</details>';\n}\n"
span('function viewTratamientos(){','\nfunction ',health)
# Settings: provide clear distinction between update, backup/restore, and optional settings.
rep('<div class="card section"><h2>Android 1.49.0</h2>','<div class="card section f49-version-card"><h2 class="f49-section-heading">Android 1.49.0</h2>')
rep('<div class="card section"><h2>Respaldo de tus registros</h2>','<div class="card section f49-backup-card"><h2 class="f49-section-heading">Respaldo de tus registros</h2>')
# Classify legacy panels using their existing children for coherent layout, without moving or cloning fields.
# This bridge is explicit and limited; markup-specific components above control important flows.
marker='function render(){autoPending148=false;'
rep(marker,"""function markLayout149(root){
 for(const node of root.querySelectorAll('.card,.section-card')) {
  if(node.querySelector(':scope > form[data-action]'))node.classList.add('f49-form-card');
  if(node.querySelector(':scope > .tablewrap,:scope > .records'))node.classList.add('f49-list-panel');
 }
 for(const n of root.querySelectorAll('.f49-inventory-product')){n.dataset.product=n.classList.contains('f49-product-inicio')?'inicio':'engorde'}
}
"""+marker)
rep("setupTabs();syncExpense132();manualFeed145($(\"#view\"));","setupTabs();markLayout149($(\"#view\"));syncExpense132();manualFeed145($(\"#view\"));")
# Preserve every legacy protection except the 148 visual override. Designer replaces that layer in full.
css=Path(__file__).with_name('design.css')
m=re.search(r'<style id="finca-ui-148">[\s\S]*?</style>',s)
assert m
if '--layout-only' not in sys.argv:
    assert css.exists()
    s=s[:m.start()]+'<style id="finca-ui-149">\n'+css.read_text()+'\n</style>'+s[m.end():]
p.write_text(s)
p=dest/'assets/sw.js';s=p.read_text();rep('avicola-san-nicolas-v1-48-0-redesign','avicola-san-nicolas-v1-49-0-unified');p.write_text(s)
with zipfile.ZipFile(base) as z:
    for n in z.namelist():
        if n not in ['assets/index.html','assets/sw.js']:
            assert z.read(n)==(dest/n).read_bytes(),n
