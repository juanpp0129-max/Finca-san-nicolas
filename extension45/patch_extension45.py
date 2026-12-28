#!/usr/bin/env python3
"""Extensión después del día 45 sobre Finca San Nicolás 1.51.0.

Uso:
  python3 extension45/patch_extension45.py --base Finca_San_Nicolas_Android_1_51_0.apk --out /tmp/finca/ext45/assets
  python3 extension45/patch_extension45.py --base /ruta/assets_1_51_0 --out /tmp/finca/ext45/assets

No firma ni publica APK: solo produce los assets corregidos (index.html, ui146.js,
ui152.js y sw.js) a partir de la base exacta 1.51.0. No cambia la tabla de
alimentación ni los horarios, no reescribe historia y no toca main.
"""
import argparse, hashlib, shutil, zipfile
from pathlib import Path

BASE_INDEX_SHA='34eea578a9e6a94a9bcfe471ef7e667b2312042f96e99fdee4496e53bc59b60c'
BASE_UI146_SHA='1a3bbc54648ab84a7aafd566cf677685665a54323f905509dc36d5e4e24e6993'
BASE_APK_SHA='a04b2e620b403ceb3646903ff4e888918ee3576e1249bccb35f73b2f083ff1d6'


def load_assets(base: Path, out: Path):
    if base.is_file() and base.suffix == '.apk':
        assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.51.0 exacta'
        out.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(base) as z:
            assert z.testzip() is None
            for name in z.namelist():
                if name.startswith('assets/'):
                    rel = name[len('assets/'):]
                    if not rel or rel.endswith('/'):
                        continue
                    dest = out / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(z.read(name))
    else:
        assert (base / 'index.html').is_file(), 'Falta index.html en la carpeta base'
        if out.exists():
            shutil.rmtree(out)
        shutil.copytree(base, out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    here = Path(__file__).resolve().parent
    base, out = Path(args.base), Path(args.out)
    load_assets(base, out)
    p = out / 'index.html'
    s = p.read_text(encoding='utf-8')
    assert hashlib.sha256(s.encode('utf-8')).hexdigest() == BASE_INDEX_SHA, 'index.html base no coincide con 1.51.0'

    def rep(a, b, n=1):
        nonlocal s
        c = s.count(a)
        assert c == n, (c, n, a[:180])
        s = s.replace(a, b)

    # 1) Sustitución de iniciación en engorde: disponible y persistente también después del día 45.
    rep("if(age>45||age<1||!alive(l))return '';", "if(age<1||!alive(l))return '';")
    rep("if(!l||!alive(l)||days(l.birth)>45)return;", "if(!l||!alive(l))return;")
    rep("if(age>=22&&age<=45&&!(log&&!log.mealRecords)){", "if(age>=22&&!(log&&!log.mealRecords)){")

    # 2) autoFeedToday: permite edades >45 cuando la extensión cubre el horario.
    rep("for(let age=first;age<=45;age++){const day=dayAt(l,age);if(day>today)break;",
        "for(let age=first;age<=Math.max(45,(typeof after45MaxAge==='function'?after45MaxAge(l):45));age++){const day=dayAt(l,age);if(day>today)break;")
    rep("for(const i of receiptSlots(l,day,age)){const at=slotAt(l,day,age,i);if(at>now||reconciledSlot(physicalMeal(l,day,age,i),at)||Object.hasOwn(log?.mealRecords||{},i))continue;",
        "for(const i of receiptSlots(l,day,age)){const at=slotAt(l,day,age,i);if(age>45&&!(typeof after45CoversSlot==='function'&&after45CoversSlot(l,at)))continue;if(at>now||reconciledSlot(physicalMeal(l,day,age,i),at)||Object.hasOwn(log?.mealRecords||{},i))continue;")

    # 3) Guía/alimentación: tarjeta de extensión al día 45+ y guía normal cuando está activa.
    rep("function guideR2(){return",
        "function after45GuideCard(l){return sectionR2(safe(l.name),'<p class=\"status-warn\">Las aves siguen necesitando alimento. La tabla aprobada termina el día 45; no se inventa una dosis posterior.</p><button class=\"btn\" onclick=\"goForm(\\'consumos\\',\\'alimentacion\\')\">Ajustar suministro excepcional</button>','f48-guide-lot');}\nfunction after45Panel(l){return '';}\nfunction guideR2(){return")
    rep("if(d>45)return sectionR2(safe(l.name),'<p class=\"status-warn\">Las aves siguen necesitando alimento. La tabla aprobada termina el día 45; no se inventa una dosis posterior.</p><button class=\"btn\" onclick=\"goForm(\\'consumos\\',\\'alimentacion\\')\">Ajustar suministro excepcional</button>','f48-guide-lot');",
        "if(d>45&&!(typeof after45ActiveToday==='function'&&after45ActiveToday(l)))return after45GuideCard(l);")
    rep("`${nextFeed132(l,n)}${f51Task([f50Link(l.id,'consumos','registro','Registrar o corregir suministro')])}",
        "`${after45Panel(l)}${nextFeed132(l,n)}${f51Task([f50Link(l.id,'consumos','registro','Registrar o corregir suministro')])}")

    # 4) Validaciones de registro y edición para días >45 cubiertos por la extensión.
    rep("||g<0||d<1||d>45)throw Error('Revisa cantidad y horario');",
        "||g<0||d<1||(d>45&&!(typeof after45CoversSlot==='function'&&after45CoversSlot(l,slotAt(l,day,d,i)))))throw Error('Revisa cantidad y horario');")
    rep("if(d<1||d>45){if(v.slotHour)throw Error('Fuera de la tabla: registra el suministro excepcional del día');return false;}",
        "if(d<1||(d>45&&!(v.slotHour&&typeof after45ValidSlot==='function'&&after45ValidSlot(l,day,d,v.slotHour)))){if(v.slotHour)throw Error('Fuera de la tabla: registra el suministro excepcional del día');return false;}")
    rep("const age=ageOn(l,day);if(age<1||age>45){if(defaultSlot)slotInput.value='';hint.textContent='Fuera de la tabla de raciones. Registra el total excepcional del día.';return;}",
        "const age=ageOn(l,day);if(age<1||(age>45&&!(typeof after45DayCovered==='function'&&after45DayCovered(l,day)))){if(defaultSlot)slotInput.value='';hint.textContent='Fuera de la tabla de raciones. Registra el total excepcional del día.';return;}")

    # 5) Resto de cálculos que cortaban en 45: pendientes, proyección, tarjetas, conciliación.
    rep("function historicalStageGap(l,item){let total=0;const last=Math.min(45,days(l.birth));",
        "function historicalStageGap(l,item){let total=0;const last=Math.min(typeof after45MaxAge==='function'?after45MaxAge(l):45,days(l.birth));")
    rep("for(let a=Math.max(1,ageOn(l,l.arrival));a<=Math.min(45,days(l.birth));a++){",
        "for(let a=Math.max(1,ageOn(l,l.arrival));a<=Math.min(typeof after45MaxAge==='function'?after45MaxAge(l):45,days(l.birth));a++){")
    rep("if(age>45){if(countAt(l,Date.parse(day+'T23:59:59-05:00'))>0&&!log)rows.push([day,safe(l.name),'Fuera de tabla · ajustar dosificación']);continue;}",
        "if(age>45&&!(typeof after45DayCovered==='function'&&after45DayCovered(l,day))){if(countAt(l,Date.parse(day+'T23:59:59-05:00'))>0&&!log)rows.push([day,safe(l.name),'Fuera de tabla · ajustar dosificación']);continue;}")
    rep("for(let age=first;age<=Math.min(last,45);age++){",
        "for(let age=first;age<=Math.min(last,(typeof after45MaxAge==='function'?after45MaxAge(l):45));age++){")
    rep("for(let age=first;age<=45;age++){const d=dayAt(l,age);",
        "for(let age=first;age<=Math.max(45,(typeof after45MaxAge==='function'?after45MaxAge(l):45));age++){const d=dayAt(l,age);")
    rep("const d=days(l.birth);if(d<1||d>45)return '';return `<details><summary>Conciliar una ración",
        "const d=days(l.birth);if(d<1||(d>45&&!(typeof after45ActiveToday==='function'&&after45ActiveToday(l))))return '';return `<details><summary>Conciliar una ración")
    rep("if(!origin||!Number.isInteger(a)||a<1||a>45)return 0;",
        "if(!origin||!Number.isInteger(a)||a<1||(a>45&&!(typeof after45DayCovered==='function'&&after45DayCovered(origin,day))))return 0;")
    rep("const living=alive(l)>0,d=days(l.birth),next=living&&d<=45?scheduledNext(l,d):null;",
        "const living=alive(l)>0,d=days(l.birth),next=living?scheduledNext(l,d):null;")
    rep("strong>${d<=45?gramText(mealTotal(l,d)):'Revisar dosificación'}</strong>",
        "strong>${d<=45||(typeof after45ActiveToday==='function'&&after45ActiveToday(l))?gramText(mealTotal(l,d)):'Revisar dosificación'}</strong>")
    assert s.count("age>45?'Registro manual':") == 2
    s = s.replace("age>45?'Registro manual':",
                  "(age>45&&!(typeof after45ActiveToday==='function'&&after45ActiveToday(l)))?'Registro manual':")

    # 6) Cargar la capa nueva después de ui146.js.
    rep('</script><script src="ui146.js"></script><script id="finca-ui-137-script">',
        '</script><script src="ui146.js"></script><script src="ui152.js"></script><script id="finca-ui-137-script">')
    p.write_text(s, encoding='utf-8')

    # 7) ui146.js: el control de iniciación durante engorde ya no desaparece al día 45.
    u = out / 'ui146.js'
    ui = u.read_text(encoding='utf-8')
    assert hashlib.sha256(ui.encode('utf-8')).hexdigest() == BASE_UI146_SHA, 'ui146.js base no coincide con 1.51.0'
    old = "if(!l||alive(l)<=0||days(l.birth)>45)return '';"
    assert ui.count(old) == 1
    ui = ui.replace(old, "if(!l||alive(l)<=0)return '';")
    u.write_text(ui, encoding='utf-8')

    # 8) Service worker: precachear la capa nueva y rotar caché.
    sw = out / 'sw.js'
    w = sw.read_text(encoding='utf-8')
    old_cache = "const CACHE='avicola-san-nicolas-v1-51-0-operativa';"
    assert w.count(old_cache) == 1
    w = w.replace(old_cache, "const CACHE='avicola-san-nicolas-v1-51-0-ext45';")
    old_assets = "const ASSETS=['./','./index.html','./ui146.js','./qr.js'"
    assert w.count(old_assets) == 1
    w = w.replace(old_assets, "const ASSETS=['./','./index.html','./ui146.js','./ui152.js','./qr.js'")
    sw.write_text(w, encoding='utf-8')

    # 9) Copiar la capa de extensión.
    shutil.copyfile(here / 'ui152.js', out / 'ui152.js')
    print('OK assets parcheados en', out)
    for name in ('index.html', 'ui146.js', 'ui152.js', 'sw.js'):
        print(name, hashlib.sha256((out / name).read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
