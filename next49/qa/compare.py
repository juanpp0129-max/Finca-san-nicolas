"""Auditoría 1.49.0: evidencia técnica y visual separadas.
No certifica estética por el simple éxito de pruebas DOM.
"""
import json, pathlib, sys, collections, hashlib
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'evidence')
failures=[]; notes=[]; visual=[]; layout=[]
def load(k,n): return json.loads((root/k/n).read_text())
base,cand=load('base','results.json'),load('candidate','results.json')
checks={k:load(k,'checks.json') for k in ['base','candidate']}
def key(d): return (d['width'],d['route'],d['tab'],d['state'])
b,c=({key(d):d for d in ds} for ds in [base,cand])
print('Matriz base/candidato:',len(b),len(c),'(228 esperadas por binario)')
if len(b)!=228 or len(c)!=228 or set(b)!=set(c): failures.append('Matriz incompleta o incongruente')
for role,obj in checks.items():
    if obj['loadErrors']: failures.append(f'{role}: errores JS: {obj["loadErrors"]}')
    print(f'{role}: {sum(x["passed"] for x in obj["checks"])}/{len(obj["checks"])} comprobaciones correctas, JS {len(obj["loadErrors"])}')
    for x in obj['checks']:
        if not x['passed']:
            info=f'{role}: {x["name"]} — {str(x.get("detail", ""))[:500]}'
            if role=='candidate' and not x.get('diagnostic'): failures.append(info)
            elif role=='candidate': visual.append(info)
            else: notes.append(info)
required=[
 'abrir-menu-real','navegar-finanzas-menu','menu-cerrado-al-navegar','nav-lotes','nav-guia','nav-ventas','nav-inicio',
 'obligacion-sin-vencimiento-no-critica','guia-racion-prioritaria','guia-un-control-por-lote','guia-bultos-preservados',
 'selector-compras-fecha-DD-MM-AAAA','selector-largo-texto-integral','dialogo-stock-sin-desborde','dialogo-stock-foco-interno',
 'dialogo-stock-cancelado-sin-escritura','refresco-guia-preserva-lectura','cliente-sintetico-alta-real','cliente-sintetico-persiste-recarga',
 'fixture-operativo-valido','inicio-composicion-medida','inicio-cabecera-compacta-cerrada','inicio-directorio-modulos-diferenciado',
 'inicio-acceso-modulos-cerca-de-racion','inicio-directorio-inventario-navega','clientes-lista-busqueda-antes-alta',
 'compras-sin-aviso-sustitucion-antes-datos','clientes-busqueda-real','editar-objetivo-48','editor-cliente-abre','editar-cancelar-sin-escritura',
 'venta-preview-calculada','venta-sintetica-registro-calculo','venta-sintetica-persiste-recarga','nuevo-cliente-abre-y-enfoca','inicio-aviso-urgente-cartera-visible','inicio-acceso-form-compra','inicio-acceso-form-gasto-directo','inicio-aviso-consumo-faltante-visible','inicio-aviso-consumo-abre-registros','buscar-inicio-despliega-ficha-real'
]
required.extend([f'zoom-nav-{z}-{r}-{t}' for z in ('1.3','2') for r,t in [('inicio',''),('guia',''),('inventario','existencias'),('finanzas','obligaciones'),('ventas','nueva'),('clientes','')]])
required.extend(['zoom-titulo-modulos-1.3','zoom-titulo-modulos-2'])
for name in required:
    if not any(x['name']==name for x in checks['candidate']['checks']): failures.append('No comprobado: '+name)
# Baseline and candidate synthetic math snapshots must agree exactly.
def detail(role,name):return next((x['detail'] for x in checks[role]['checks'] if x['name']==name),None)
if detail('base','fixture-operativo-valido')!=detail('candidate','fixture-operativo-valido'): failures.append('Valores calculados de fixture operativo diferentes')
def canonical_fields(form):
    return tuple('|'.join(['(sin nombre)' if v.startswith('#') else v.split('|')[0],*v.split('|')[1:]]) for v in form['fields'])
def signature(d): return collections.Counter((f['action'],tuple(sorted(canonical_fields(f)))) for f in d['formActions'])
def screenshots(role,row):
    return row.get('scrollEvidence',{}).get('full',[])
for k in sorted(set(b)&set(c)):
    x,y=b[k],c[k];prefix=' / '.join(map(str,k))
    if signature(x)!=signature(y):
        failures.append(f'{prefix}: diferencias en acción/campos formularios: {list((signature(x)-signature(y)).elements())} -> {list((signature(y)-signature(x)).elements())}')
    for metric in ['wordIssues','navIssues','separationIssues']:
        if metric not in y:failures.append(f'{prefix}: no se midió {metric}')
        elif y[metric]:failures.append(f'{prefix}: {metric}: {y[metric][:5]}')
    if y['rootOverflow']: failures.append(f'{prefix}: desborde raíz {y["rootScrollWidth"]} > {y["clientWidth"]}')
    if y['issueCount']:
        layout.append({'width':k[0], 'route':k[1], 'tab':k[2], 'state':k[3], 'base':x['issueCount'], 'current':y['issueCount'], 'issues':y['issues']})
        failures.append(f'{prefix}: {y["issueCount"]} posibles desbordes/recortes, inspeccionar')
    if len(y['missingLabels'])>len(x['missingLabels']):
        failures.append(f'{prefix}: regresión de controles sin etiqueta asociada ({len(x["missingLabels"])} -> {len(y["missingLabels"])})')
    edits=[z for z in y['targets'] if 'edit-record' in z['cls'] or 'Editar' in z['label']]
    if edits: failures.append(f'{prefix}: Editar inferior a 48 px: {edits[:3]}')
    if y['contrastCount'] and k[0]==360:
        # Estimated from computed solid colors. Gradients and opaque overlays require screenshot review;
        # this is an objective warning, not blind proof of failure.
        visual.append(f'{prefix}: contraste estimado insuficiente ({y["contrastCount"]}); {y["contrast"][:2]}')
    if k[3]=='open' and y['detailsOpen']!=y['details']:
        failures.append(f'{prefix}: detalles incompletos ({y["detailsOpen"]}/{y["details"]})')
    if k[0]==360:
        for role,row in [('base',x),('candidate',y)]:
            ev=row.get('scrollEvidence',{})
            if not ev.get('reachable') or not ev.get('full'):failures.append(f'{role} {prefix}: falta evidencia de recorrido completo')
            for f in ev.get('full',[])+[s['file'] for s in ev.get('samples',[]) if s.get('file')]:
                if not (root/role/f).is_file():failures.append(f'{role} {prefix}: evidencia inexistente {f}')
# Compare action coverage in every route. Navigation shortcut rearrangements permitted;
# application actions disappearing from an entire module require explicit disposition.
for route in sorted({k[1] for k in b}):
    base_a={a for k,d in b.items() if k[1]==route for a in d['actions']}
    cand_a={a for k,d in c.items() if k[1]==route for a in d['actions']}
    missing=base_a-cand_a
    for a in sorted(missing):
        if a.startswith(('go(', 'goTab(', 'goForm(')):
            notes.append(f'{route}: acceso de navegación reorganizado: {a}')
        else:
            failures.append(f'{route}: acción anterior ausente del módulo: {a}')
# State captures are not assumed distinct merely because they have different names.
for role,data in [('base',b),('candidate',c)]:
    same=0;expanded=0;applicable=0
    for k,n in sorted(data.items()):
        if k[0]!=360 or k[3]!='normal':continue
        e=data[(k[0],k[1],k[2],'open')]
        if n['details']>n['detailsOpen']: applicable+=1
        ng=screenshots(role,n);eg=screenshots(role,e)
        if not ng or not eg: continue
        nh=[hashlib.sha256((root/role/f).read_bytes()).hexdigest() for f in ng]
        eh=[hashlib.sha256((root/role/f).read_bytes()).hexdigest() for f in eg]
        if nh==eh:
            same+=1
            if n['details']>n['detailsOpen']:
                visual.append(f'{role}: {k[1]}/{k[2]} foto normal/expandida idéntica aunque existan detalles cerrados; verificar')
        else: expanded+=1
    print(f'{role}: pares full-page diferentes={expanded}, idénticos={same}, expansión aplicable={applicable}')
print('Formularios en toda la matriz:',sum(d['forms'] for d in base),'→',sum(d['forms'] for d in cand))
for metric in ['issueCount','targetCount','lessThan12px','contrastCount']:
    print(f'{metric}: {sum(d[metric] for d in base)} → {sum(d[metric] for d in cand)}')
print('Desbordes raíz:',sum(bool(d['rootOverflow']) for d in base),'→',sum(bool(d['rootOverflow']) for d in cand))
print('Controles sin etiquetas semánticas:',sum(len(d['missingLabels']) for d in base),'→',sum(len(d['missingLabels']) for d in cand))
# Composition summary and color evidence are saved for independent human inspection.
comp=[]
for k,y in sorted(c.items()):
    if k[0]!=360 or k[3]!='normal':continue
    x=b[k]
    comp.append({'route':k[1],'tab':k[2],'base':x['composition'],'candidate':y['composition'],'heightBefore':x['height'],'heightAfter':y['height'],'palette':y['palette'],'wordIssues':y['wordIssues'],'navIssues':y['navIssues'],'separationIssues':y['separationIssues'],'headerBefore':x['headerHeight'],'headerAfter':y['headerHeight']})
print('Composición 360: raíz, jerarquía, tarjetas y colores en composition.json')
print('\nOBSERVACIONES Y CAMBIOS DE NAVEGACIÓN')
for n in notes:print('-',n)
print('\nHALLAZGOS VISUALES PENDIENTES DE INSPECCIÓN')
for v in visual:print('-',v)
print('\nBLOQUEADORES AUTOMATIZADOS')
for f in failures:print('-',f)
if not failures:print('Ninguno en comprobaciones automáticas. No implica aprobación de rediseño: revisar composición, imágenes completas, contraste, estados.')
(root/'composition.json').write_text(json.dumps(comp,ensure_ascii=False,indent=2)+'\n')
(root/'comparison.json').write_text(json.dumps({'failures':failures,'notes':notes,'visual':visual,'layout':layout},ensure_ascii=False,indent=2)+'\n')
sys.exit(bool(failures))
