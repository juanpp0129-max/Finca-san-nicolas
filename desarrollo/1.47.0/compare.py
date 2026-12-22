import json,sys
from pathlib import Path
a,b=[json.loads(Path(p).read_text()) for p in sys.argv[1:3]]
key=lambda r:(r['width'],r['route'],r['tab'])
assert set(map(key,a))==set(map(key,b)), 'Cobertura diferente'
old={key(x):x for x in a}
reg=[]
for x in b:
 y=old[key(x)]
 if x['rootOverflow'] and not y['rootOverflow']:reg.append((key(x),'desborde nuevo'))
 if x['forms']!=y['forms'] or x['fields']!=y['fields']:reg.append((key(x),'formularios/campos cambiaron'))
 print(key(x),len(y['issues']),'->',len(x['issues']))
print('Total de pantallas y anchos:',len(b),'regresiones:',reg)
assert not reg
