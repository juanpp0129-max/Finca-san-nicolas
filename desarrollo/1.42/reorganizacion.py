"""Presentation-only redesign of exact Finca 1.41 assets. No private data."""
import hashlib, pathlib, sys, zipfile
BASE_SHA='5adc5b0eee34506c42dc796064d9e239618e932bfe053b8009cb23d5b59dd74b'
def apply(source):
    def one(a,b):
        nonlocal source
        assert source.count(a)==1, f"Expected exact original anchor, got {source.count(a)}: {a[:80]}"
        source=source.replace(a,b,1)
    # The application saves no new data as part of reorganizing the interface.
    one("$('#view').innerHTML=views[page]();", "$('#view').innerHTML=views[page]();organize142($('#view'));")
    one('function tabsR2(options){if(!options.some(x=>x[0]===activeTab))activeTab=options[0][0];return \'<div class="module-tabs">\'+options.map(([k,t])=>`<button type="button" class="${activeTab===k?\'selected\':\'\'}" onclick="goTab(\'${page}\',\'${k}\')">${t}</button>`).join(\'\')+\'</div>\'+options.find(x=>x[0]===activeTab)[2]();}', '''function tabsR2(options){if(!options.some(x=>x[0]===activeTab))activeTab=options[0][0];const current=options.find(x=>x[0]===activeTab);const nav=options.length>4?`<label class="section-switch142"><span>Sección</span><select aria-label="Cambiar sección" onchange="goTab('${page}',this.value)">${options.map(([k,t])=>`<option value="${k}"${k===activeTab?' selected':''}>${safe(t)}</option>`).join('')}</select></label>`:'<div class="module-tabs compact142">'+options.map(([k,t])=>`<button type="button" class="${activeTab===k?'selected':''}" onclick="goTab('${page}','${k}')">${t}</button>`).join('')+'</div>';return nav+current[2]();}''')
    one('<small>${living} aves · Día ${age} de ${goal}${living>0?\' · \'+(age>45?\'Registro manual\':age<=21?\'Iniciación\':\'Engorde\'):\'\'}</small>','<small>Día ${age} de ${goal}${living>0?\' · \'+(age>45?\'Registro manual\':age<=21?\'Iniciación\':\'Engorde\'):\'\'}</small>')
    one('<span class="pill">${living>0?\'Activo\':\'Sin aves vivas\'}</span>${editBtn(\'lot\',l.id)}','${editBtn(\'lot\',l.id)}')
    one('<div class="lot-metrics"><div><small>Edad actual</small><b>${age} días</b></div><div><small>Pollos vivos</small><b>${living}</b></div><div><small>Para la meta</small><b>${remaining} días</b></div></div>','${lotOverview142(l,forecast)}')
    one('<div class="actions"><button class="btn secondary" type="button" onclick="goTab(\'lotes\',\'mortalidad\')">Mortalidad</button></div><details class="lot-section"><summary>Ficha del lote</summary>','<details class="lot-section lot-ficha142"><summary>Ficha, mortalidad y programación</summary><div class="actions"><button class="btn secondary" type="button" onclick="goTab(\'lotes\',\'mortalidad\')">Registrar mortalidad</button></div>')
    one('${lotDetailPanel(l,ledger,forecast)}${living>0||l.orderBookedFor?planPanel(l):\'\'}${chickPanel(l)}</details></article>','${living>0||l.orderBookedFor?planPanel(l):\'\'}${chickPanel(l)}</details>${lotDetailPanel(l,ledger,forecast)}</article>')
    one("\'Costos pendientes\':c.estimated?\'Estimado\':\'Registrado\'", "costStatus142(c):c.estimated?'Estimado':'Registrado'")
    one('<small>Costo medio por pollo: ${productionCount(l)>0?money(c.total/100/productionCount(l)):\'—\'}</small>','<small>Por pollo: ${productionCount(l)>0?money(c.total/100/productionCount(l)):\'—\'}</small>')
    start=source.index(" const feedSection=['inicio','engorde'].map(")
    end=source.index('\n const records=',start)
    old=source[start:end]
    source=source[:start]+''' const feedSection=['inicio','engorde'].map(item=>stageDetail142(l,item,forecast)).join('');'''+source[end:]
    # Reuse the same card in Consumos, preserving inventory actions and historical review.
    start=source.index('function stageCardR4(l,item,f){')
    end=source.index('function viewFeedNeeds()',start)
    source=source[:start]+"""function stageCardR4(l,item,f){
 const remaining=stageRemaining(l,item,f)+stagePendingPast(l,item);
 const reserve=f.reserves.some(x=>x.lot===l.id&&x.item===item);
 return `<div class="stage-block">${stageDetail142(l,item,f)}${alive(l)>0&&remaining?stockCountPanel(item):''}${reserve?`<button class="btn secondary" onclick="goTab('consumos','registro')">Revisar consumos pendientes</button>`:''}</div>`;
}
"""+source[end:]
    # A recorded ration already has its actual grams as the main number.
    one("${r?(r.correctedAt?'Ajuste: ':r.estimated?'Estimado: ':'Según horario: ')+gramText(r.grams):''}", "${r&&(r.correctedAt||r.estimated)?(r.correctedAt?'Ajuste: ':'Estimado: ')+gramText(r.grams):''}")
    # Group related sections and retain every original child panel and action.
    one("const t=document.createElement('template');t.innerHTML=markup;for(const d of t.content.querySelectorAll('.lot-integral > details'))", "const t=document.createElement('template');t.innerHTML=markup;groupLot142(t.content);for(const d of t.content.querySelectorAll('.lot-integral details.lot-section'))")
    one("d.matches?.('.lot-integral > details')", "d.matches?.('.lot-integral details.lot-section')")
    # Give the inventory plan the lot breakdown before advanced traces.
    # Identical calculated quantities come from the existing forecast object.
    source=source.replace('<h2>Cobertura por lote</h2>', '<h2>Asignación de alimento por lote</h2>',1)
    # Preserve current business logic; additional implementation is purely presentation.
    marker='function render(){'
    one(marker, pathlib.Path(__file__).with_name('ui142.js').read_text()+ '\n'+marker)
    one('</head>', '<style id="organizacion142">\n'+pathlib.Path(__file__).with_name('ui142.css').read_text()+'\n</style></head>')
    return source

if __name__=='__main__':
    apk=pathlib.Path(sys.argv[1])
    assert hashlib.sha256(apk.read_bytes()).hexdigest()==BASE_SHA,'Base incorrecta'
    with zipfile.ZipFile(apk) as z: html=z.read('assets/index.html').decode()
    out=pathlib.Path(sys.argv[2]);out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(apply(html))
    print('Candidate HTML:',out)
