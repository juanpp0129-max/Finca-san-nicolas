"""Compare evidence, with hard requirements independent of base regressions."""
import json, pathlib, sys, collections
root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'evidence')
failures=[]; notes=[]
def load(k,n): return json.loads((root/k/n).read_text())
base, cand=load('base','results.json'),load('candidate','results.json')
checks={k:load(k,'checks.json') for k in ['base','candidate']}
def key(d): return (d['width'],d['route'],d['tab'],d['state'])
b,c=({key(d):d for d in ds} for ds in [base,cand])
print('Matriz completa base/candidato',len(b),len(c),'(esperadas 228 cada una)')
if len(b)!=228 or len(c)!=228 or set(b)!=set(c): failures.append('Matriz incompleta o incongruente')
for k,obj in checks.items():
    if obj['loadErrors']: failures.append(f'{k}: error de ejecución JS: {obj["loadErrors"]}')
    print(f'{k}: {sum(x["passed"] for x in obj["checks"])}/{len(obj["checks"])} comprobaciones correctas; errores JS: {len(obj["loadErrors"])}')
    for x in obj['checks']:
        if not x['passed']:
            info=f'{k}: {x["name"]} — {str(x.get("detail", ""))[:400]}'
            if k=='candidate' and not x.get('diagnostic'): failures.append(info)
            else: notes.append(info)
required=['abrir-menu-real','navegar-finanzas-menu','menu-cerrado-al-navegar','nav-lotes','nav-guia','nav-ventas','nav-inicio',
'obligacion-sin-vencimiento-no-critica','guia-racion-prioritaria','guia-un-control-por-lote',
'guia-bultos-preservados','selector-compras-fecha-DD-MM-AAAA','selector-largo-texto-integral',
'dialogo-stock-sin-desborde','dialogo-stock-foco-interno','dialogo-stock-cancelado-sin-escritura',
'refresco-guia-preserva-lectura','cliente-sintetico-alta-real','cliente-sintetico-persiste-recarga']
names={x['name'] for x in checks['candidate']['checks']}
for name in required:
    if name not in names: failures.append('No comprobado: '+name)
def canonical_fields(form):
    return tuple('|'.join(['(sin nombre)' if v.startswith('#') else v.split('|')[0],*v.split('|')[1:]]) for v in form['fields'])
def signature(d): return collections.Counter((f['action'],tuple(sorted(canonical_fields(f)))) for f in d['formActions'])
layout=[]
for k in sorted(set(b)&set(c)):
    x,y=b[k],c[k]
    prefix=' / '.join(map(str,k))
    if signature(x)!=signature(y):
        failures.append(f'{prefix}: diferencias en acción/campos de formularios: {list((signature(x)-signature(y)).elements())} -> {list((signature(y)-signature(x)).elements())}')
    missing=set(x['actions'])-set(y['actions'])
    if missing:
        # Action can be grouped or rephrased but old operational action should be preserved.
        notes.append(f'{prefix}: revisar acciones no literalmente iguales: {sorted(missing)}')
    if y['rootOverflow']: failures.append(f'{prefix}: desborde raíz {y["rootScrollWidth"]} > {y["clientWidth"]}')
    if y['issueCount']:
        layout.append({'width':k[0], 'route':k[1], 'tab':k[2], 'state':k[3], 'base':x['issueCount'], 'current':y['issueCount'], 'issues':y['issues']})
        failures.append(f'{prefix}: {y["issueCount"]} posibles desbordes o recortes (base {x["issueCount"]}); inspección requerida')
    if len(y['missingLabels'])>len(x['missingLabels']):
        failures.append(f'{prefix}: regresión de controles sin etiqueta asociada ({len(x["missingLabels"])} -> {len(y["missingLabels"])})')
print('Formularios/pantallas:',sum(d['forms'] for d in base),sum(d['forms'] for d in cand))
for metric in ['issueCount','targetCount','lessThan12px']:
    print(f'{metric}: {sum(d[metric] for d in base)} -> {sum(d[metric] for d in cand)}')
print('Desbordes raíz:',sum(bool(d['rootOverflow']) for d in base),'->',sum(bool(d['rootOverflow']) for d in cand))
print('Controles sin etiquetas semánticas:',sum(len(d['missingLabels']) for d in base),'->',sum(len(d['missingLabels']) for d in cand))
print('Zoom 200% simulado: diagnóstico de diseño, no certificación nativa.')
print('\nOBSERVACIONES:')
for n in notes: print('-', n)
print('\nBLOQUEADORES O HALLAZGOS A VALIDAR:')
for f in failures: print('-', f)
if not failures: print('NINGUNO automatizado. La inspección visual humana/de diseño sigue siendo obligatoria.')
(root/'comparison.json').write_text(json.dumps({'failures':failures,'notes':notes,'layout':layout},ensure_ascii=False,indent=2)+'\n')
sys.exit(bool(failures))
