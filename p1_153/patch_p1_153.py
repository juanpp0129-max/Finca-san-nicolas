#!/usr/bin/env python3
"""Cambios P1 de la auditoría (28 dic 2026) sobre Finca San Nicolás 1.52.0.

Produce los assets de la 1.53.0 (sin firmar) a partir de la base exacta 1.52.0:
  python3 p1_153/patch_p1_153.py --base Finca_San_Nicolas_Android_1_52_0.apk --out /tmp/finca/p1/assets
  python3 p1_153/patch_p1_153.py --base /ruta/assets_1_52_0 --out /tmp/finca/p1/assets

Qué cambia:
  P1-1  textos de la tabla de la auditoría, singular/plural, "· finca" repetido,
        nombres de producto en altas y bajas y pesos sin decimales.
  P1-2/P1-3/P1-4/P1-5  capa nueva ui153.js (barra única, Alimento para X días,
        barras de consumo y costo por libra, diagnóstico local y copia JSON).
No firma ni publica APK, no toca main, no cambia ROSS_MIXTA_2022 ni los horarios.
"""
import argparse, hashlib, shutil, zipfile
from pathlib import Path

BASE_INDEX_SHA = '2f39e22469ebb2aea594e0b7337a2c7401259e02fde047beb2d517f84c486605'
BASE_UI152_SHA = '59652591630460198e36ca3d97fd2a24708f56725f62fe9a924cae64bee0d4b0'
BASE_SW_SHA = '1f7b8c14110968574dc65de74a121f3450be7ec767cc4f084d64505c974c2fe8'
BASE_APK_SHA = '4d77c1627c5984f838dc967852299dfde57c34991b617c56647db6feffaa426e'

DIAG_SCRIPT = (
    '<script id="p1-diagnostico-153">(function(){try{var K=\'avicola_san_nicolas_diagnostico_v1\';'
    'function save(tipo,mensaje,extra){try{var rows=[];try{rows=JSON.parse(localStorage.getItem(K)||\'[]\')}catch(e){rows=[]}'
    'if(!Array.isArray(rows))rows=[];var item={at:new Date().toISOString(),tipo:tipo||\'error\',mensaje:String(mensaje||\'\').slice(0,400)};'
    'if(extra)for(var k in extra)if(extra[k]!==undefined&&extra[k]!==null&&extra[k]!==\'\')item[k]=String(extra[k]).slice(0,300);'
    'rows.push(item);while(rows.length>20)rows.shift();localStorage.setItem(K,JSON.stringify(rows))}catch(e){}}'
    'window.p1ErrorAyuda153=save;'
    'addEventListener(\'error\',function(e){var msg=(e&&(e.message||(e.error&&e.error.message)))||\'Error\';'
    'save(\'error\',msg,{archivo:(e&&e.filename)||\'\',linea:(e&&e.lineno)||\'\',pagina:(document.body&&document.body.dataset.page)||\'\'})});'
    'addEventListener(\'unhandledrejection\',function(e){var r=e&&e.reason;'
    'save(\'promesa\',(r&&r.message)||String(r||\'Rechazo sin mensaje\'),{pagina:(document.body&&document.body.dataset.page)||\'\'})});'
    'try{var ce=console.error.bind(console);console.error=function(){try{save(\'consola\',Array.prototype.map.call(arguments,function(x){return x&&x.message?x.message:String(x)}).join(\' \'),{pagina:(document.body&&document.body.dataset.page)||\'\'})}catch(e){}'
    'return ce.apply(console,arguments)}}catch(e){}}catch(e){}})();</script>'
)


def load_assets(base: Path, out: Path):
    if base.is_file() and base.suffix == '.apk':
        assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.52.0 exacta'
        if out.exists():
            shutil.rmtree(out)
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

    # ------------------------------------------------------------------
    # index.html
    # ------------------------------------------------------------------
    p = out / 'index.html'
    s = p.read_text(encoding='utf-8')
    assert hashlib.sha256(s.encode('utf-8')).hexdigest() == BASE_INDEX_SHA, 'index.html base no coincide con 1.52.0'

    def rep(a, b, n=1):
        nonlocal s
        c = s.count(a)
        assert c == n, (c, n, a[:160])
        s = s.replace(a, b)

    def rep_all(a, b, n):
        nonlocal s
        c = s.count(a)
        assert c == n, (c, n, a[:160])
        s = s.replace(a, b)

    # --- P1-5: captura temprana de errores en localStorage (cabeza) ---
    rep('<link rel="manifest" href="manifest.webmanifest">', DIAG_SCRIPT + '<link rel="manifest" href="manifest.webmanifest">')

    # --- P1-2..P1-5: cargar la capa ui153.js ---
    rep('<script src="ui152.js"></script><script id="finca-ui-137-script">',
        '<script src="ui152.js"></script><script src="ui153.js"></script><script id="finca-ui-137-script">')

    # --- P1-1: tabla de textos de la auditoría ---
    # Inicio: "1 críticas · 6 avisos" -> "1 alerta grave · 6 avisos" (singular/plural)
    rep("${criticalCount?criticalCount+' críticas · ':''}${alerts.length} avisos",
        "${criticalCount?criticalCount+(criticalCount===1?' alerta grave':' alertas graves')+' · ':''}${alerts.length} ${alerts.length===1?'aviso':'avisos'}")

    # Lotes: "Día 48 de 42 · Registro manual" -> "Día 48 · 6 días después de la meta"
    rep("<small>${living} aves · Día ${age} de ${goal}${living>0?' · '+((age>45&&!(typeof after45ActiveToday==='function'&&after45ActiveToday(l)))?'Registro manual':age<=21?'Iniciación':'Engorde'):''}</small>",
        "<small>${living} aves · Día ${age}${age>goal?' · '+(age-goal)+((age-goal)===1?' día después de la meta':' días después de la meta'):''}${living>0?' · '+(age<=21?'Iniciación':'Engorde'):''}</small>")

    # Lotes: "Para la meta: 0 días" -> "Días sobre la meta: 6" (oculto si es 0)
    rep("<div><small>Para la meta</small><b>${remaining} días</b></div>",
        "${age>goal?'<div><small>Días sobre la meta</small><b>'+(age-goal)+'</b></div>':''}")

    # Lotes: "Registro manual" (jerga restante en la ficha y la etapa)
    rep_all("?'Registro manual':", "?'Sin dosificación':", 1)

    # Lotes: "Meta revisada (registrado + pendiente): ..." -> "Consumo de la etapa: ..."
    rep("Meta revisada (registrado + pendiente): ", "Consumo de la etapa: ")
    rep("['Meta revisada',gramText(s.logged+(p?.need||0))]", "['Consumo de la etapa',gramText(s.logged+(p?.need||0))]")

    # Lotes: "Falta consumir · futuro" -> "Pendiente de consumir"
    rep_all("'Falta consumir · futuro'", "'Pendiente de consumir'", 2)

    # Lotes: estados de etapa
    rep("'Meta superada'", "'Consumo completo'")
    rep("'Etapa terminada'", "'Etapa cumplida'")

    # Lotes: "1 ave(s)" -> "1 ave" / "2 aves"
    rep("num(m.qty)+' ave(s) '", "num(m.qty)+(Number(m.qty)===1?' ave':' aves')+' '")
    rep("${num(m.qty)} ave(s)", "${num(m.qty)} ${Number(m.qty)===1?'ave':'aves'}")

    # Inicio · Alimentación: "Sin horarios posteriores hoy" -> "No hay más raciones hoy"
    rep_all("Sin horarios posteriores hoy", "No hay más raciones hoy", 2)

    # Inicio · Alimentación: "Revisar dosificación" -> "Registrar la ración de hoy"
    rep_all("Revisar dosificación", "Registrar la ración de hoy", 1)

    # Alimentación: aviso del día 45 y botón
    rep("'<p class=\"status-warn\">Las aves siguen necesitando alimento. La tabla aprobada termina el día 45; no se inventa una dosis posterior.</p><button class=\"btn\" onclick=\"goForm(\\'consumos\\',\\'alimentacion\\')\">Ajustar suministro excepcional</button>'",
        "'<p class=\"status-warn\">Van '+days(l.birth)+' días y la tabla llega hasta el día 45. Sigue con la ración del día 45 o anota la cantidad que les diste.</p><button class=\"btn\" onclick=\"goForm(\\'consumos\\',\\'alimentacion\\')\">Registrar ración de hoy</button>'")

    # Alimentación: tarjeta de producto
    rep("Producto físico programado: ", "Producto: ")

    # Alimentación: nota de producto según tabla
    rep("Producto de la etapa según tabla: ${feedName(feedStage(d))}. El producto físico aparece en cada horario.",
        "Según la tabla (día ${d}): ${feedName(feedStage(d))}.")

    # Inventario
    rep("'Existencias compartidas · finca'", "'Alimento de la finca'")
    rep("La asignación prevista no es una reserva física.", "Lo previsto no aparta alimento.")
    rep("'Reajuste físico de existencias'", "'Cuadre de inventario'")

    # Configuración
    rep("'Referencia técnica'", "'Tabla de alimentación'")
    rep(">Descargar copia JSON<", ">Guardar copia (.json)<")
    rep(">Restaurar copia JSON<", ">Recuperar desde una copia<")
    rep("Historial de seguridad · ${choices.length} copias", "Copias automáticas (${choices.length})")
    rep("se encuentran en Historial de seguridad y no deben", "se encuentran en Copias automáticas y no deben")

    # Errores con jerga de código
    rep("La base local está protegida; no se reemplazaron los registros",
        "No se pudo leer los datos guardados y no se cambió nada. Descarga los datos originales o recupera tu última copia.")
    rep("<h2>Registros protegidos</h2><p class=\"status-warn\">La base guardada no se puede leer. No se han reemplazado los datos ni iniciado operaciones automáticas.</p>",
        "<h2>Datos guardados</h2><p class=\"status-warn\">No se pudo leer los datos guardados y no se cambió nada. Descarga los datos originales o recupera tu última copia.</p>")
    rep("El registro pertenece a un período cerrado. Revisa el cierre aprobado antes de corregir sus valores.",
        "Este mes ya está cerrado. Para cambiarlo, reabre el cierre o anota el ajuste en el mes abierto.")
    rep("La sincronización con Drive está disponible en la aplicación Android",
        "La copia en Drive solo funciona en la app del celular.")

    # Ventas
    rep("'Apartar para liquidar por kilo'", "'Pesar al entregar y cobrar por kilo'")

    # Finanzas
    rep("row.growing?'En crianza':row.partial?'Estimado · beneficio parcial'",
        "row.growing?'En crianza · faltan pesos':row.partial?'Parcial: faltan aves por beneficiar'")

    # Dinero: pesos sin decimales
    rep("style:'currency',currency:'COP',minimumFractionDigits:0,maximumFractionDigits:2",
        "style:'currency',currency:'COP',minimumFractionDigits:0,maximumFractionDigits:0")
    rep("const pesos141=n=>'$ '+Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});",
        "const pesos141=n=>'$ '+Number(n).toLocaleString('de-DE',{maximumFractionDigits:0});")

    # Productos en altas y bajas: nombre comercial, no MAYÚSCULAS
    rep_all("ITALCOL · POLLITO INICIACIÓN", "Italcol Pollito Iniciación", s.count("ITALCOL · POLLITO INICIACIÓN"))
    rep_all("ITALCOL · SÚPER POLLO ENGORDE DORADO", "Italcol Súper Pollo Engorde Dorado", s.count("ITALCOL · SÚPER POLLO ENGORDE DORADO"))

    # Quitar el "· finca" repetido en rótulos de la finca
    rep_all(" · finca", "", s.count(" · finca"))

    p.write_text(s, encoding='utf-8')

    # ------------------------------------------------------------------
    # ui152.js (textos de la extensión del día 45)
    # ------------------------------------------------------------------
    u = out / 'ui152.js'
    ui = u.read_text(encoding='utf-8')
    assert hashlib.sha256(ui.encode('utf-8')).hexdigest() == BASE_UI152_SHA, 'ui152.js base no coincide con 1.52.0'

    def repu(a, b, n=1):
        nonlocal ui
        c = ui.count(a)
        assert c == n, (c, n, a[:160])
        ui = ui.replace(a, b)

    repu("'<p class=\"status-warn\">Las aves siguen necesitando alimento. La tabla aprobada termina en el día 45. Al seguir se usa la misma ración del día 45 ('+feed(45)+' g por ave al día, dos comidas '+timeLabel(6)+' y '+timeLabel(17)+') hasta que apagues la extensión o beneficies el lote.</p>'",
         "'<p class=\"status-warn\">Van '+days(l.birth)+' días y la tabla llega hasta el día 45. Sigue con la ración del día 45 o anota la cantidad que les diste.</p>'")
    repu(">Ajustar suministro excepcional<", ">Registrar ración de hoy<")
    repu("'Revisar dosificación'", "'Registrar la ración de hoy'")
    repu("Sin horarios posteriores hoy", "No hay más raciones hoy")
    u.write_text(ui, encoding='utf-8')

    # ------------------------------------------------------------------
    # sw.js: precachear ui153.js y rotar caché (build_apk153 la rota a 1.53.0)
    # ------------------------------------------------------------------
    sw = out / 'sw.js'
    w = sw.read_text(encoding='utf-8')
    assert hashlib.sha256(w.encode('utf-8')).hexdigest() == BASE_SW_SHA, 'sw.js base no coincide con 1.52.0'
    old_cache = "const CACHE='avicola-san-nicolas-v1-52-0-ext45';"
    assert w.count(old_cache) == 1
    w = w.replace(old_cache, "const CACHE='avicola-san-nicolas-v1-52-0-ext45-p1';")
    old_assets = "const ASSETS=['./','./index.html','./ui146.js','./ui152.js','./qr.js'"
    assert w.count(old_assets) == 1
    w = w.replace(old_assets, "const ASSETS=['./','./index.html','./ui146.js','./ui152.js','./ui153.js','./qr.js'")
    sw.write_text(w, encoding='utf-8')

    # ------------------------------------------------------------------
    # Capa nueva
    # ------------------------------------------------------------------
    shutil.copyfile(here / 'ui153.js', out / 'ui153.js')
    print('OK assets P1 parcheados en', out)
    for name in ('index.html', 'ui146.js', 'ui152.js', 'ui153.js', 'sw.js'):
        print(name, hashlib.sha256((out / name).read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
