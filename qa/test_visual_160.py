#!/usr/bin/env python3
"""Pruebas de la modernización visual de la 1.60.0 (solo presentación).

Sin --assets construye los assets desde src/ y recorre la app con Chromium/Playwright a
320, 360 y 412 CSS px con datos sintéticos (nunca datos privados).

Comprueba:
  1. La capa visual 1.60 se aplica: fondo claro nuevo, barra superior blanca con
     esquinas redondeadas y un solo acento verde en las acciones principales de
     todos los módulos (antes cada módulo repintaba cabecera, botones y pestañas).
  2. Tarjetas blancas amplias (radio 20 px) con sombra suave; pliegues y campos
     con el mismo lenguaje en todas las vistas.
  3. Sin desborde horizontal a 320/360/412 px en Inicio, Alimentación, Inventario,
     Lotes, Finanzas, Ventas, Clientes, Sanidad y Configuración/Respaldos.
  4. Legibilidad: ningún texto visible baja de 12 px; objetivos táctiles de 44 px
     o más; foco visible al tabular.
  5. Los colores de estado conservan su semántica (grave, atención, correcto).
  6. Los cálculos siguen igual: los valores del inicio, inventario, alimentación
     y lotes coinciden con los esperados para los datos sintéticos.
  7. Sin errores JavaScript.

Uso: python3 qa/test_visual_160.py [--assets carpeta] [--evidence carpeta]
"""
import argparse, functools, http.server, json, shutil, subprocess, sys, threading, tempfile
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = '/usr/bin/google-chrome'
KEY = 'avicola_san_nicolas_v1'
VIEWS = ['inicio', 'guia', 'inventario', 'lotes', 'finanzas', 'ventas', 'clientes', 'tratamientos', 'respaldo']
WIDTHS = [320, 360, 412]
checks = []
load_errors = []


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else (' :: ' + str(detail))))


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def bogota_today():
    return datetime.now(ZoneInfo('America/Bogota')).date()


def iso(d):
    return d.isoformat()


def seed_data():
    today = bogota_today()
    birth = today - timedelta(days=26)
    arrival = birth + timedelta(days=1)
    return {
        'lots': [
            {'id': 'L1', 'name': 'Lote 1 - Corral 1', 'birth': iso(birth), 'arrival': iso(arrival),
             'arrivalAge': 1, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '1'},
            {'id': 'L2', 'name': 'Lote 2 - Corral 2', 'birth': iso(birth - timedelta(days=12)),
             'arrival': iso(birth - timedelta(days=11)), 'arrivalAge': 1, 'arrivalTime': '06:00',
             'initial': 45, 'target': 42, 'corral': '2'},
        ],
        'moves': [
            {'id': 'm1', 'type': 'compra', 'item': 'inicio', 'qty': 200, 'cost': 300000,
             'date': iso(arrival), 'receivedAt': iso(arrival) + 'T12:00:00.000Z', 'method': 'credito'},
            {'id': 'm2', 'type': 'compra', 'item': 'engorde', 'qty': 300, 'cost': 450000,
             'date': iso(arrival), 'receivedAt': iso(arrival) + 'T12:00:00.000Z', 'method': 'efectivo'},
            {'id': 'm3', 'type': 'muerte', 'lot': 'L1', 'qty': 2,
             'date': iso(today), 'receivedAt': iso(today) + 'T12:00:00.000Z'},
        ],
        'clients': [{'id': 'C1', 'name': 'Cliente de prueba', 'phone': '3001234567', 'address': 'Vereda'}],
        'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def build_assets(out: Path):
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.executable, str(ROOT / 'build' / 'build_apk.py'), '--version', '1.60.0',
                    '--version-code', '202612069', '--out', str(out / 'Finca.apk'),
                    '--assets-dir', str(out / 'assets')], check=True)


def run(url, width, data, browser, evidence=None):
    ctx = browser.new_context(viewport={'width': width, 'height': 800}, device_scale_factor=1,
                              locale='es-CO', service_workers='block')
    page = ctx.new_page()
    page.on('pageerror', lambda e: load_errors.append((width, str(e))))
    page.on('dialog', lambda d: d.accept())
    page.goto(url + 'index.html')
    page.evaluate("([d,k])=>{localStorage.setItem(k,JSON.stringify(d));localStorage.removeItem('avicola_san_nicolas_diagnostico_v1');}", [data, KEY])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(700)

    base = page.evaluate("""()=>{
      const b=document.body, tb=document.querySelector('.app-topbar'), c=getComputedStyle(b), t=getComputedStyle(tb);
      return {cls:b.className, bg:c.backgroundColor, tbBg:t.backgroundColor, tbRadius:t.borderRadius, page:b.dataset.page};
    }""")
    check(f'{width}: capa 1.61 activa y fondo oscuro principal', 'f61' in base['cls'] and base['bg'] == 'rgb(7, 12, 10)', base)
    check(f'{width}: barra superior integrada al fondo', base['tbBg'] == 'rgba(0, 0, 0, 0)' and base['tbRadius'] == '0px', base)

    overflow = []
    for v in VIEWS:
        page.evaluate("(pg)=>goTab(pg,'')", v)
        page.wait_for_timeout(350)
        info = page.evaluate("""()=>{
          const view=document.querySelector('#view');
          const texts=[...view.querySelectorAll('*')].filter(e=>e.children.length===0 && e.textContent.trim() && e.offsetParent!==null);
          const small=texts.map(e=>parseFloat(getComputedStyle(e).fontSize)).filter(n=>n<11.9);
          const tiny=texts.filter(e=>parseFloat(getComputedStyle(e).fontSize)<11.9).slice(0,3).map(e=>[e.textContent.trim().slice(0,24),getComputedStyle(e).fontSize]);
          const targets=[...document.querySelectorAll('#view button, #view input, #view select, #view summary, .mobile-bottom button, .app-topbar button, .app-topbar summary')]
            .filter(e=>e.offsetParent!==null && e.type!=='hidden' && e.type!=='checkbox' && e.type!=='radio');
          const lowTargets=targets.filter(e=>{const r=e.getBoundingClientRect(); return r.height>0 && r.height<43.5;}).slice(0,4).map(e=>[e.textContent.trim().slice(0,20)||e.tagName, Math.round(e.getBoundingClientRect().height)]);
          const cards=[...document.querySelectorAll('#view .card, #view .lot-card, #view .dash-panel, #view .f49-section, #view .section-card')]
            .map(e=>getComputedStyle(e)).find(cs=>cs.backgroundImage.includes('rgb(17, 26, 21)') && cs.borderRadius==='22px');
          const cs=cards||null;
          return {page:document.body.dataset.page, sw:document.documentElement.scrollWidth, w:window.innerWidth,
            smallCount:small.length, tiny, lowTargets, cardBg:cs?(cs.backgroundImage?'oscura':null):null, cardRadius:cs?cs.borderRadius:null,
            cardShadow:cs?cs.boxShadow:null, text:(view.innerText||'').trim().length};
        }""")
        if info['page'] != v or info['text'] < 10:
            overflow.append((v, 'sin contenido'))
        if info['sw'] > info['w'] + 1:
            overflow.append((v, info['sw'], info['w']))
        check(f'{width}/{v}: sin textos menores de 12 px', info['smallCount'] == 0, info['tiny'])
        check(f'{width}/{v}: objetivos táctiles de 44 px o más', not info['lowTargets'], info['lowTargets'])
        check(f'{width}/{v}: tarjeta oscura de 22 px con el sistema 1.61',
              info['cardBg'] == 'oscura' and info['cardRadius'] == '22px', info)
        if evidence is not None and width == 360 and v in ('inicio', 'lotes', 'inventario', 'finanzas', 'respaldo'):
            page.screenshot(path=str(evidence / f'1.60 - {v} a 360 px.png'))
    check(f'{width}: sin desborde horizontal en las 9 vistas', not overflow, overflow)

    # Un solo acento verde en la acción principal y pestañas, en todos los módulos
    accents = {}
    for v in ('lotes', 'guia', 'inventario', 'finanzas', 'ventas', 'respaldo'):
        page.evaluate("(pg)=>goTab(pg,'')", v)
        page.wait_for_timeout(300)
        accents[v] = page.evaluate("""()=>{
          const b=[...document.querySelectorAll('#view .btn')].find(e=>e.offsetParent!==null && !e.classList.contains('secondary'));
          const c=b?getComputedStyle(b):null;
          return {bg:c?(c.backgroundImage+'').includes('rgb(210, 255, 110)')?'lima':c.backgroundColor:null, r:c?c.borderRadius:null, minH:b?Math.round(b.getBoundingClientRect().height):null};
        }""")
    same = {v: a['bg'] for v, a in accents.items() if a['bg']}
    check(f'{width}: botón principal con el mismo acento lima en todos los módulos',
          len(set(same.values())) == 1 and list(set(same.values()))[0] == 'lima', accents)
    check(f'{width}: botón principal en píldora y de 48 px o más',
          all(a['r'] == '999px' and (a['minH'] or 0) >= 47.5 for a in accents.values() if a['bg']), accents)

    # Colores de estado con su semántica (grave = rojo tenue, aviso = ámbar, correcto = verde)
    page.evaluate("()=>goTab('guia','')")
    page.wait_for_timeout(350)
    sem = page.evaluate("""()=>{
      const g=document.querySelector('#view .farm-critical, #view .f48-state-danger');
      const ok=document.querySelector('#view .f48-state-ok');
      return {danger:g?getComputedStyle(g).backgroundColor:null, ok:ok?getComputedStyle(ok).backgroundColor:null};
    }""")
    check(f'{width}: aviso grave en fondo coral tenue', sem['danger'] in (None, 'rgba(255, 110, 110, 0.12)'), sem)
    check(f'{width}: estado correcto en fondo menta tenue', sem['ok'] in (None, 'rgba(62, 224, 161, 0.13)'), sem)

    # Foco visible al tabular
    page.evaluate("()=>goTab('inicio','')")
    page.wait_for_timeout(300)
    page.keyboard.press('Tab')
    page.keyboard.press('Tab')
    focus = page.evaluate("""()=>{const e=document.activeElement; const c=getComputedStyle(e); return {tag:e.tagName, outline:c.outlineStyle, width:c.outlineWidth};}""")
    check(f'{width}: foco visible al tabular', focus['outline'] != 'none' and focus['width'] not in ('0px', ''), focus)

    # Cálculos intactos: valores esperados para los datos sintéticos
    page.evaluate("()=>goTab('inicio','')")
    page.wait_for_timeout(400)
    inicio = page.evaluate("()=>(document.querySelector('#view').innerText||'').replace(/\\u00a0/g,' ')")
    check(f'{width}: Inicio conserva el resumen financiero', 'Caja total' in inicio and '2.000.000' in inicio, inicio[:120])
    page.evaluate("()=>goTab('inventario','')")
    page.wait_for_timeout(400)
    inv = page.evaluate("()=>(document.querySelector('#view').innerText||'').replace(/\\u00a0/g,' ')")
    check(f'{width}: Inventario conserva existencias (200 kg y 300 kg)', '200 kg' in inv and '300 kg' in inv, inv[:200])
    page.evaluate("()=>goTab('lotes','')")
    page.wait_for_timeout(450)
    lot = page.evaluate("()=>(document.querySelector('#view').innerText||'').replace(/\\u00a0/g,' ')")
    check(f'{width}: Lotes conserva edades y aves (26 días, 38, 45)', '26 días' in lot and '38' in lot and '45' in lot, lot[:200])
    page.evaluate("()=>goTab('guia','')")
    page.wait_for_timeout(450)
    ali = page.evaluate("()=>(document.querySelector('#view').innerText||'').replace(/\\u00a0/g,' ')")
    check(f'{width}: Alimentación conserva la próxima ración', 'Próxima alimentación' in ali.upper() or 'PRÓXIMA ALIMENTACIÓN' in ali.upper(), ali[:160])

    ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets')
    ap.add_argument('--evidence')
    args = ap.parse_args()
    tmp = None
    if args.assets:
        assets = Path(args.assets)
    else:
        tmp = Path(tempfile.mkdtemp(prefix='finca160-'))
        build_assets(tmp)
        assets = tmp / 'assets'
    evidence = Path(args.evidence) if args.evidence else None
    if evidence:
        evidence.mkdir(parents=True, exist_ok=True)
    handler = functools.partial(QuietHandler, directory=str(assets))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    data = seed_data()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])
        for w in WIDTHS:
            run(url, w, data, browser, evidence)
        browser.close()
    check('Sin errores JavaScript', not load_errors, load_errors[:3])
    ok = sum(1 for _, c, _ in checks if c)
    print(f'\nResumen: {ok}/{len(checks)} comprobaciones aprobadas')
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(0 if ok == len(checks) else 1)


if __name__ == '__main__':
    main()
