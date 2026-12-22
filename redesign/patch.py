"""Deterministic UI-only update: extract trusted 1.47.0, update renderer and styles."""
import hashlib, re, sys, zipfile
from pathlib import Path
base,dest=map(Path,sys.argv[1:3])
assert hashlib.sha256(base.read_bytes()).hexdigest()=='368c8e36f7ebded65d02e2ebd6c97731615b852afed11599a40abeb0fd582933'
dest.mkdir(parents=True,exist_ok=True)
with zipfile.ZipFile(base) as z:
    assert z.testzip() is None
    z.extractall(dest)
p=dest/'assets/index.html'
s=p.read_text()
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(a[:160],s.count(a),n)
    s=s.replace(a,b)
def span(start,end,fn):
    global s
    i=s.index(start);j=s.index(end,i+len(start))
    s=s[:i]+fn(s[i:j])+s[j:]
rep('<body><div id="toast141"','<body class="f48" data-page="inicio"><div id="toast141"')
rep('<div class="top-meta">','<details class="f48-context" open><summary>Ubicación, clima y hora</summary><div class="top-meta">')
rep('<span id="top-clock"></span></div></header>','<span id="top-clock"></span></div></details></header>')
rep('>Guía</small>','>Alimento</small>')
rep('▤ Comercial','▤ Ventas')
rep("tileR2('Comercial',","tileR2('Ventas',")
rep('Android 1.47.0','Android 1.48.0')
rep('function render(){const sector=',"""function render(){autoPending148=false;const changedPage148=document.body.dataset.page!==page;document.body.dataset.page=page;if(changedPage148){const ctx=document.querySelector('.f48-context');if(ctx)ctx.open=page==='inicio';}const sector=""")
rep('function sectionR2(title,body){return `<section class="card section section-card">','function sectionR2(title,body,classes=""){return `<section class="card section section-card${classes?" "+classes:""}">')
rep('function tabsR2(options){','function tabsR2(options,before=""){')
rep('return \'<div class="module-tabs">\'+options.map','return \'<div class="module-tabs" role="group" aria-label="Secciones del módulo">\'+options.map')
rep("+'</div>'+options.find(x=>x[0]===activeTab)[2]();}","+'</div>'+before+options.find(x=>x[0]===activeTab)[2]();}")
# Dashboard first shows operative rations and urgent tasks, with all original actions preserved.
def dashboard(f):
    f=f.replace("['Obligaciones',ob,'finanzas','obligaciones','coral']","['Obligaciones',ob,'finanzas','obligaciones','amber']")
    f=f.replace("alerts.push(['Obligaciones',money(ob),'finanzas','obligaciones']);","alerts.push(['Obligaciones pendientes',money(ob),'finanzas','obligaciones','soon']);")
    f=f.replace('${notice141()}${search141()}','${notice141()}')
    start=f.index("${sectionR2('Alertas y actividades'")
    stop=f.index('<h2 class="dashboard-group-label">',start)
    alert=f[start:stop];f=f[:start]+f[stop:]
    start=f.index("${sectionR2('Accesos rápidos'")
    stop=f.index("${tileR2('Configuración'",start)
    quick=f[start:stop];f=f[:start]+f[stop:]
    assert f.count('${expenseAccess132()}')==1
    f=f.replace('${expenseAccess132()}',alert+quick+'${search141()}${expenseAccess132()}')
    return f
span('function dashboardR2(){','function reconcileMeals',dashboard)
# Guide: next feed first, then the day's totals and rations. One lot control, one shared package panel.
def guide(f):
    assert f.count('${pending137(l)}${nextFeed132(l,n)}')==1
    f=f.replace('${pending137(l)}${nextFeed132(l,n)}','')
    f=f.replace('aves`,`<div class="stage-transition">','aves`,`${nextFeed132(l,n)}${pending137(l)}<div class="stage-transition">')
    f=f.replace('Ajustar suministro excepcional</button>\');','Ajustar suministro excepcional</button>\',\'f48-guide-lot\');')
    assert f.count('${stageTransition(l)}</details>`);')==1
    return f.replace('${stageTransition(l)}</details>`);','${stageTransition(l)}</details>`,\'f48-guide-lot\');')
span('function guideR2(){','function consumptionR2',guide)
def inventory(f):
    f=f.replace('function inventoryR2(){return ','function inventoryR2(){const transition=')
    f=f.replace('<div class="card section"><b>Engorde disponible','<div class="card section f48-inventory-transition f48-state-info"><b>Engorde disponible')
    f=f.replace("+'</div>').join('')+tabsR2([","+'</div>').join('');return tabsR2([") if False else f.replace("</button></div>').join('')+tabsR2([","</button></div>').join('');return tabsR2([")
    assert 'return tabsR2' in f
    assert f.count("['costos','Costos por lote',viewLotFeedCosts]]);}") == 1
    return f.replace("['costos','Costos por lote',viewLotFeedCosts]]);}","['costos','Costos por lote',viewLotFeedCosts]],transition);}")
span('function inventoryR2(){','function accountsR2',inventory)
# Finance tabs stay above data, secondary shortcuts follow the selected section.
def finance(f):
    a="'<details class=\"card operacion-detail\"><summary>Acciones rápidas de la finca</summary>'+expenseAccess132()+'</details>'"
    assert f.count(a)==1
    f=f.replace(a+'+','')
    i=f.rindex(']]);}')
    return f[:i]+f[i:].replace(']]);}',']])+'+a+';}',1)
span('function financeR2(){','\n',finance)
rep("pending.map(p=>[p.id,p.date+' · '","pending.map(p=>[p.id,displayDate(p.date)+' · '")
# Native controls stay native; expanded captions only for labels that cannot reliably fit.
rep(""" for(const el of root.querySelectorAll('form select')){
 if(el.dataset.selectHint14610)continue;el.dataset.selectHint14610='1';
 const hint=document.createElement('small');hint.className='hint141';el.after(hint);
 const sync=()=>{hint.textContent=el.selectedOptions[0]?.textContent||'';hint.hidden=hint.textContent.length<25};el.addEventListener('change',sync);sync()
 }
}""",""" for(const el of root.querySelectorAll('select')){
 if(el.dataset.selectHint14610)continue;el.dataset.selectHint14610='1';
 if(el.multiple||el.size>1)continue;
 const shell=document.createElement('span');shell.className='f48-select-shell';
 const hint=document.createElement('span');hint.className='f48-select-hint f48-select-value';hint.setAttribute('aria-hidden','true');
 el.before(shell);shell.append(el,hint);
 const sync=()=>{const t=el.selectedOptions[0]?.textContent||'';if(hint.textContent!==t)hint.textContent=t};
 el.addEventListener('change',sync);el.addEventListener('input',sync);el._f48Hint=sync;sync();
 new MutationObserver(sync).observe(el,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['selected','label']})
 }
 for(const label of root.querySelectorAll('label')){
 if(label.htmlFor||label.querySelector('input,select,textarea'))continue;
 const sibling=label.nextElementSibling,control=sibling?.matches('input:not([type=hidden]),select,textarea')?sibling:sibling?.querySelector('input:not([type=hidden]),select,textarea');
 if(!control||control.labels?.length)continue;if(!control.id)control.id='f48-field-'+(++dateHintSeq144);label.htmlFor=control.id;
 }
}
function syncSelects148(root=document){root.querySelectorAll('select[data-select-hint14610]').forEach(el=>el._f48Hint?.())}
for(const event of ['input','change','focusin','reset'])document.addEventListener(event,e=>{if(e.target.closest?.('form,dialog,#view'))queueMicrotask(()=>syncSelects148(e.target.closest('form')||document))});
""")
rep('document.body.append(dlg);','document.body.append(dlg);enhance141(dlg);decorate145(dlg);',3)
# Do not interrupt interaction, text selection, expanded details or reading during clock ticks.
guard="""let autoPending148=false,autoRetry148=0,lastInput148=0,pointerBusy148=false;
function canAutoRender148(){
 if(document.hidden||pointerBusy148||document.body.classList.contains('menu-open')||document.querySelector('form[data-dirty="1"],.inline-edit,.find141[open],dialog[open]'))return false;
 const el=document.activeElement;if(el&&el!==document.body&&el.closest('input,select,textarea,[contenteditable]'))return false;
 if(window.getSelection?.()?.toString()||performance.now()-lastInput148<1500)return false;
 return true;
}
function stableKey148(el){return [el.tagName,el.getAttribute('name')||'',el.getAttribute('onclick')||'',el.getAttribute('data-key')||'',el.getAttribute('data-lot')||'',el.querySelector(':scope > h2,:scope > summary,:scope > b,:scope > span')?.textContent||el.textContent].join('|')}
function snapshot148(view,selector,filter=()=>true){
 const seen=new Map(),rows=[];for(const el of view.querySelectorAll(selector)){const key=stableKey148(el),n=seen.get(key)||0;seen.set(key,n+1);if(filter(el))rows.push({key,n,el})}return rows;
}
function restoreAutoView148(){
 const view=document.getElementById('view');if(!view)return render();
 const open=snapshot148(view,'details',el=>el.open);
 const tables=[...view.querySelectorAll('.tablewrap')].map(el=>[el.scrollLeft,el.scrollTop]);
 const active=document.activeElement,focus=snapshot148(view,'button,summary,a[href]',el=>el===active)[0];
 const bars=document.querySelectorAll('.app-topbar');let top=8;for(const e of bars){const r=e.getBoundingClientRect();if(r.top<=0&&r.bottom>0)top=Math.max(top,r.bottom+6)}
 const anchorEl=document.elementFromPoint(Math.max(2,innerWidth/2),Math.min(innerHeight-8,top))?.closest('.meal-row,.record-card,.dash-alert,.module-card,.card,section');
 const anchor=anchorEl&&snapshot148(view,'.meal-row,.record-card,.dash-alert,.module-card,.card,section',el=>el===anchorEl)[0];
 const pos=anchor?.el.getBoundingClientRect().top,scroll=window.scrollY;
 render();
 const find=(rows,row)=>row&&rows.find(x=>x.key===row.key&&x.n===row.n)?.el;
 const details=snapshot148(view,'details');for(const old of open){const el=find(details,old);if(el)el.open=true}
 const freshFocus=find(snapshot148(view,'button,summary,a[href]'),focus);freshFocus?.focus({preventScroll:true});
 [...view.querySelectorAll('.tablewrap')].forEach((el,i)=>{if(tables[i]){el.scrollLeft=tables[i][0];el.scrollTop=tables[i][1]}});
 const freshAnchor=find(snapshot148(view,'.meal-row,.record-card,.dash-alert,.module-card,.card,section'),anchor);
 window.scrollTo({top:freshAnchor?window.scrollY+freshAnchor.getBoundingClientRect().top-pos:scroll,behavior:'instant'});
}
function flushAuto148(){
 autoRetry148=0;if(!autoPending148||!canAutoRender148())return;
 autoPending148=false;restoreAutoView148();
}
function scheduleAuto148(){
 if(!autoPending148)return;clearTimeout(autoRetry148);autoRetry148=setTimeout(flushAuto148,1550);
}
function requestAuto148(){autoPending148=true;if(canAutoRender148())flushAuto148();else scheduleAuto148()}
for(const name of ['pointerdown','pointerup','pointercancel','scroll','wheel','keydown','keyup','focusout','change','click','toggle','selectionchange','close']){
 document.addEventListener(name,e=>{if(name==='pointerdown')pointerBusy148=true;if(name==='pointerup'||name==='pointercancel')pointerBusy148=false;if(name!=='toggle')lastInput148=performance.now();scheduleAuto148()},{capture:true,passive:true});
}
window.addEventListener('blur',()=>{pointerBusy148=false;scheduleAuto148()});
"""
rep("window.addEventListener('popstate',onHistoryBack);",guard+"window.addEventListener('popstate',onHistoryBack);")
rep("document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(autoFeedToday()&&!document.querySelector('form[data-dirty=\"1\"],.inline-edit,.find141[open]'))render();refreshClimatePanels();updateWeather()}});","document.addEventListener('visibilitychange',()=>{if(!document.hidden){const changed=autoFeedToday();if(changed||['inicio','guia'].includes(page))requestAuto148();refreshClimatePanels();updateWeather()}});")
rep("""setInterval(()=>{if(!document.hidden){if(autoFeedToday()&&!document.querySelector('form[data-dirty="1"],.inline-edit,.find141[open]'))render();refreshClimatePanels();const clk=document.getElementById('top-clock');if(clk)clk.textContent='📅 '+dateTimeCO(Date.now());if(['inicio','guia'].includes(page)&&!document.body.classList.contains('menu-open')&&!document.querySelector('form[data-dirty="1"],.inline-edit,.find141[open]'))render();}},60000);""","""setInterval(()=>{if(!document.hidden){const changed=autoFeedToday();refreshClimatePanels();const clk=document.getElementById('top-clock');if(clk)clk.textContent='📅 '+dateTimeCO(Date.now());if(changed||['inicio','guia'].includes(page))requestAuto148();}},60000);""")
# Distinguish pending obligations from overdue debts or actual shortages; never change amounts.
rep("""class="badge141 ${bal>0?'amber141':''}">${state}""","""class="badge141 ${state==='Pagado'?'f48-state-ok':m.method==='heredado'?'f48-state-neutral':m.method==='prestado'?'f48-state-info':'f48-state-warn'}">${state}""")
rep(r'const debt=/^(?:obligaciones(?: pendientes)?|cartera vencida|vencida|valor pendiente|por pagar|deuda(?: pendiente)?|saldo pendiente|saldo por pagar|faltante total proyectado(?: · provisional)?|necesidad de abastecimiento|faltante|deficit)(?:\s*\([^)]*\))?$/;',r'''const debt=/^(?:cartera vencida|vencida|faltante total proyectado(?: · provisional)?|necesidad de abastecimiento|faltante|deficit)(?:\s*\([^)]*\))?$/;
 const pendingDebt=/^(?:obligaciones(?: pendientes)?|valor pendiente|por pagar|deuda(?: pendiente)?|saldo pendiente|saldo por pagar)(?:\s*\([^)]*\))?$/;''')
rep("el.classList.toggle('farm-critical',critical);","el.classList.toggle('farm-critical',critical);el.classList.toggle('f48-state-danger',critical);el.classList.toggle('f48-state-warn',!critical&&pendingDebt.test(t)&&v==='positive');")
rep("empaques|cartera vencida|obligaciones|recepcion","empaques|cartera vencida|recepcion")
rep("proxima recepcion|despachos)$/.test(title));}","proxima recepcion|despachos|obligaciones(?: pendientes)?)$/.test(title));el.classList.toggle('f48-state-danger',el.classList.contains('farm-critical'));el.classList.toggle('f48-state-warn',!el.classList.contains('farm-critical')&&el.classList.contains('farm-soon'));el.classList.toggle('f48-state-ok',el.classList.contains('supply-card-ok'));}")
rep("td.classList.toggle('farm-critical-value',v==='negative'||(debt.test(headers[i]||'')&&v==='positive'));","const critical=v==='negative'||(debt.test(headers[i]||'')&&v==='positive');td.classList.toggle('farm-critical-value',critical);td.classList.toggle('f48-state-warn',!critical&&pendingDebt.test(headers[i]||'')&&v==='positive');")
rep("if(tone)e.classList.add('state145','tone145-'+tone);","if(tone){e.classList.add('state145','tone145-'+tone);if(![...e.classList].some(k=>k.startsWith('f48-state-')))e.classList.add('f48-state-'+(tone==='soon'?'warn':tone));}")
# Styles appended last in HTML; selectors intentionally scope to body.f48 to beat older injected UI styles.
css=Path(__file__).with_name('visual.css')
if '--layout-only' not in sys.argv:
    assert css.exists()
    rep('</head>','<style id="finca-ui-148">\n'+css.read_text()+'\n</style></head>')
p.write_text(s)
p=dest/'assets/ui146.js';s=p.read_text()
span(' function guideControls146(){',' function packageQuickPanel146',lambda f:""" function guideControls146(){
  const active=db.lots.some(l=>alive(l)>0&&days(l.birth)<=45);
  return active?`<details class="card section f46-guide-controls f48-guide-controls"><summary>Controles de alimento · apertura de bultos</summary>${packageQuickPanel146('inicio')}${packageQuickPanel146('engorde')}</details>`:'';
 }
""")
rep('return guideControls146()+oldGuideR2_146();','return oldGuideR2_146()+guideControls146();')
p.write_text(s)
p=dest/'assets/sw.js';s=p.read_text();rep('avicola-san-nicolas-v1-47-0-integral','avicola-san-nicolas-v1-48-0-redesign');p.write_text(s)
# Source checksum of every unmodified original entry, including DEX and manifest (patched by build.py only).
with zipfile.ZipFile(base) as z:
    for n in z.namelist():
        if n not in ['assets/index.html','assets/ui146.js','assets/sw.js']:
            assert z.read(n)==(dest/n).read_bytes(),n
