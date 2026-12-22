"""Build the visual candidate only from the exact published APK; does not sign/publish."""
from pathlib import Path
import zipfile,hashlib,re,sys
p=Path(sys.argv[1]);out=Path(sys.argv[2])
assert hashlib.sha256(p.read_bytes()).hexdigest()=='1384b747dabb639ac126ec752efc03cb8dfcc32d75b11537f9672161f9f276fe'
with zipfile.ZipFile(p) as z:
 assert z.testzip() is None
 z.extractall(out)
h=out/'assets/index.html'; j=out/'assets/ui146.js'
s=h.read_text(); t=j.read_text()
def once(src,a,b):
 assert src.count(a)==1, a[:100]
 return src.replace(a,b,1)
# CSS shared across all modules, not an isolated dashboard fix.
css=(Path(__file__).parent/'shared.css').read_text()
s=once(s,'</head>','<style id="finca-ui-shared-14610">\n'+css+'\n</style></head>')
# Native date field wrapper must not be applied twice; other selector hints need to be idempotent.
s=once(s,"if(i.nextElementSibling?.classList.contains('date144'))continue;","if(i.closest('.date144-control'))continue;")
s=once(s,"for(const i of root.querySelectorAll('form input[name=description],form input[name=name],form input[name=supplier]')){","for(const i of root.querySelectorAll('form input[name=description],form input[name=name],form input[name=supplier]')){\n if(i.dataset.textHint14610)continue;i.dataset.textHint14610='1';")
s=once(s,"for(const el of root.querySelectorAll('form select')){","for(const el of root.querySelectorAll('form select')){\n if(el.dataset.selectHint14610)continue;el.dataset.selectHint14610='1';")
# Keep the approved advanced historical action for old periods; direct managed periods to the canonical switch.
t=once(t,"const oldPhysicalMeal146=physicalMeal;","const oldPhysicalMeal146=physicalMeal;\n const oldSetSubstitution146=setSubstitution;")
t=once(t,"window.f46SetExtra=setExtra146;","""window.f46SetExtra=setExtra146;
 setSubstitution=function(lid,on){
  if(lotControl146(lid)?.managed===true)return setExtra146(lid,on);
  return oldSetSubstitution146(lid,on);
 };""")
t=once(t,"active=extensionActive146(l),current=","active=extensionActive146(l)||(!c?.managed&&substitutionAt146(l,Date.now())),current=")
# Establish one action per lot, one package panel per product, keep historical advanced records.
t=once(t,"return panels?`<div class=\"card section f46-guide-controls\"><h2>Control rápido de alimento</h2>${panels}</div>`:'';",
"return panels?`<div class=\"card section f46-guide-controls\"><h2>Control rápido de alimento</h2>${panels}${packageQuickPanel146('inicio')}${packageQuickPanel146('engorde')}</div>`:'';")
t=once(t,"return packageQuickPanel146('inicio')+packageQuickPanel146('engorde')+(legacy?`<details class=\"f46-advanced\"><summary>Registro avanzado de sustitución</summary>${legacy}</details>`:'');",
"return extraPanel146(l)+(legacy?`<details class=\"f46-advanced\"><summary>Registro avanzado de sustitución</summary>${legacy}</details>`:'');")
# Remove misleading legacy instruction from a managed switch; access remains in the guide.
s=once(s,"available?'Engorde disponible: finalizar sustitución':'Sustitución activa · '+safe(l.name),available?'Abre Alimentación para comenzar a descontar engorde.'",
"available?'Engorde disponible · '+safe(l.name):'Sustitución activa · '+safe(l.name),available?'Puedes continuar con iniciación o finalizar la sustitución desde Alimentación.'")
# Label lot-specific controls and avoid overlapping periods on repeated activation.
t=once(t,'<h4>Iniciación física durante engorde</h4>','<h4>Iniciación física durante engorde</h4><span class="f46-lot-label">${safe(l.name)}</span>')
t=once(t,"if(on){\n    const startAt=new Date(extensionStart146(l)).toISOString();","if(on){\n    if(old.managed===true&&old.mode==='on'&&periods.some(p=>parseAt146(p.endAt)===null||parseAt146(p.endAt)>Date.now()))return;\n    const startAt=new Date(extensionStart146(l)).toISOString();")
# Keep each measurement attached to its unit in all layout surfaces, without changing numeric data.
s=once(s,"parts.push(num(kilos)+' kg');","parts.push(num(kilos)+'\\u00a0kg');")
s=once(s,"parts.push(num(grams)+' g');","parts.push(num(grams)+'\\u00a0g');")
# The export checksum namespace is intentionally unchanged for existing backups.
s=once(s,'<h2>Android 1.46.9</h2>','<h2>Android 1.47.0</h2>')
h.write_text(s);j.write_text(t)
sw=out/'assets/sw.js'
sw.write_text(once(sw.read_text(),"avicola-san-nicolas-v1-46-1-control-continuo","avicola-san-nicolas-v1-47-0-integral"))
