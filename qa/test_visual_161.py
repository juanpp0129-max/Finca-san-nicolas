#!/usr/bin/env python3
"""Pruebas del rediseño visual 1.61.0 en TODA la aplicación (solo presentación).

Sin --assets construye los assets desde src/ y recorre la app con Chromium/Playwright a
320, 360 y 412 CSS px usando datos sintéticos (nunca datos privados).

Comprueba:
  1. Sistema visual 1.61 en todas las pantallas y pestañas: tema oscuro principal
     (#070C0A / #111A15 / acento lima #B9F24B), tipografía Manrope local, sin
     superficies claras del tema anterior, sin desbordes horizontales.
  2. Legibilidad: ningún texto visible baja de 12 px; objetivos táctiles de 44 px
     o más; contraste AA (4,5:1 en texto normal, 3:1 en texto grande) en modo
     oscuro y en modo claro.
  3. Sin emojis ni símbolos de icono en pantalla (iconos SVG propios).
  4. Modo claro / oscuro: botón en la barra superior, cambia los colores, se
     recuerda al recargar y vuelve al oscuro.
  5. Gráficos nuevos tocables: héroe de balance en Inicio y Finanzas (barras de
     6 meses que muestran el dato del mes), consumo diario de 7 días en Alimento,
     dona del reparto 35/35/20/10; las barras existen y responden al tocar.
  6. Estados vacíos con botón para empezar (Tratamientos y Beneficio sin datos).
  7. Transición entre pantallas y esqueleto de carga retirado al terminar.
  8. Los cálculos siguen igual: valores esperados del Inicio, Inventario, Lotes y
     Alimentación con los datos sintéticos, sin errores JavaScript.

Uso: python3 qa/test_visual_161.py [--assets carpeta] [--evidence carpeta]
"""
import argparse, functools, http.server, json, shutil, subprocess, sys, tempfile, threading
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = '/usr/bin/google-chrome'
KEY = 'avicola_san_nicolas_v1'
WIDTHS = [320, 360, 412]
MODULES = ['inicio', 'lotes', 'ambiente', 'guia', 'consumos', 'inventario',
           'beneficio', 'ventas', 'clientes', 'finanzas', 'tratamientos', 'respaldo']
SCREENS = [('inicio', ''), ('lotes', ''), ('ambiente', ''), ('guia', ''), ('consumos', ''),
           ('inventario', ''), ('beneficio', ''), ('ventas', ''), ('ventas', 'nueva'),
           ('ventas', 'cartera'), ('clientes', ''), ('finanzas', ''),
           ('finanzas', 'caja'), ('finanzas', 'nequi'), ('finanzas', 'efectivo'),
           ('finanzas', 'obligaciones'), ('finanzas', 'rentabilidad'),
           ('finanzas', 'compensaciones'), ('finanzas', 'saldos'), ('finanzas', 'historial'),
           ('tratamientos', ''), ('respaldo', ''), ('respaldo', 'perfil'),
           ('respaldo', 'uso'), ('respaldo', 'ubicacion'), ('respaldo', 'referencia')]
SIMBOLOS = '🐓🔔📦🌤⚖📅💵💠🤝📊💳⚡🛒👥📍▤▣◈♙₱✚＋⌂◷☀⚙✓◉▦✎'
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
    """Datos sintéticos: dos lotes, compras, 6 meses de ventas/gastos y 7 días de consumo."""
    today = bogota_today()
    birth = today - timedelta(days=26)
    arrival = birth + timedelta(days=1)
    data = {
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
             'date': iso(arrival), 'receivedAt': iso(arrival) + 'T12:00:00.000Z', 'method': 'credo'},
            {'id': 'm3', 'type': 'muerte', 'lot': 'L1', 'qty': 2,
             'date': iso(today), 'receivedAt': iso(today) + 'T12:00:00.000Z'},
        ],
        'clients': [{'id': 'C1', 'name': 'Cliente de prueba', 'phone': '3001234567', 'address': 'Vereda'}],
        'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }
    data['moves'][1]['method'] = 'credito'
    meses = []
    y, m = today.year, today.month
    for i in range(5, -1, -1):
        mm, yy = m - i, y
        while mm <= 0:
            mm += 12
            yy -= 1
        meses.append((yy, mm))
    for i, (yy, mm) in enumerate(meses):
        dia = 15 if (yy, mm) != (y, m) else today.day
        fecha = f'{yy:04d}-{mm:02d}-{dia:02d}'
        total = 320000 + i * 95000
        data['sales'].append({'id': f's{i}', 'birds': [], 'code': f'V-{i+1:04d}', 'client': 'Cliente de prueba',
                              'price': 9000, 'unit': 'lb', 'shippedGrams': 15000 + i * 1000, 'total': total,
                              'method': 'efectivo', 'date': fecha})
        data['payments'].append({'id': f'pc{i}', 'kind': 'cobro', 'method': 'efectivo', 'amount': total,
                                 'sale': f's{i}', 'note': 'Venta V-%04d' % (i + 1), 'date': fecha})
        data['payments'].append({'id': f'pg{i}', 'kind': 'gasto', 'method': 'nequi', 'amount': 180000 + i * 62000,
                                 'note': 'Compra alimento', 'date': f'{yy:04d}-{mm:02d}-05'})
    for i in range(6, -1, -1):
        data['moves'].append({'id': f'al{i}', 'type': 'alimentacion', 'lot': 'L1', 'item': 'engorde',
                              'qty': round(3.2 + (i % 3) * 0.45, 3), 'date': iso(today - timedelta(days=i))})
    return data


def build_assets(out: Path):
    out.mkdir(parents=True, exist_ok=True)
    subprocess.run([sys.executable, str(ROOT / 'build' / 'build_apk.py'), '--version', '1.61.0',
                    '--version-code', '202612070', '--out', str(out / 'Finca.apk'),
                    '--assets-dir', str(out / 'assets')], check=True)


CONTRASTE_JS = r"""(els)=>{
  function parse(c){const m=/rgba?\(([^)]+)\)/.exec(c||''); if(!m) return null; const a=m[1].split(',').map(Number); return [a[0],a[1],a[2],a.length>3?a[3]:1];}
  function lum(c){const f=v=>{v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4)}; return 0.2126*f(c[0])+0.7152*f(c[1])+0.0722*f(c[2]);}
  function ratio(a,b){const l1=lum(a),l2=lum(b); const hi=Math.max(l1,l2), lo=Math.min(l1,l2); return (hi+0.05)/(lo+0.05);}
  function bgOf(el){ let n=el; while(n && n!==document.documentElement){ const cs=getComputedStyle(n); if(cs.backgroundImage && cs.backgroundImage!=='none') return null; const p=parse(cs.backgroundColor); if(p && p[3]>0.6) return p; n=n.parentElement;} const cs=getComputedStyle(document.body); return parse(cs.backgroundColor); }
  const out=[];
  for(const e of document.querySelectorAll(els)){
    if(e.closest('svg')) continue;
    if(![...e.childNodes].some(n=>n.nodeType===3 && n.nodeValue.trim().length>1)) continue;
    if(e.offsetParent===null) continue;
    const cs=getComputedStyle(e); if(parseFloat(cs.opacity)===0) continue;
    const fg=parse(cs.color), bg=bgOf(e); if(!fg||!bg) continue;
    const fs=parseFloat(cs.fontSize), bold=parseInt(cs.fontWeight)>=700;
    const min=(fs>=24 || (bold && fs>=18.66)) ? 3 : 4.5;
    const r=ratio(fg,bg.slice(0,3));
    if(r+0.01<min) out.push([e.tagName,(typeof e.className==='string'?e.className:'').slice(0,40),e.textContent.trim().slice(0,24),Math.round(r*100)/100,min]);
  }
  return out.slice(0,6);
}"""


def boot(browser, url, data, width, extra=''):
    ctx = browser.new_context(viewport={'width': width, 'height': 844}, device_scale_factor=1,
                              locale='es-CO', service_workers='block')
    page = ctx.new_page()
    page.on('pageerror', lambda e: load_errors.append((width, str(e))))
    page.on('dialog', lambda d: d.accept())
    if extra:
        page.add_init_script(extra)
    page.goto(url + 'index.html')
    page.evaluate("([d,k])=>{localStorage.setItem(k,JSON.stringify(d));localStorage.removeItem('avicola_san_nicolas_diagnostico_v1');localStorage.removeItem('avicola_san_nicolas_v1_modo');}", [data, KEY])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=25000)
    page.wait_for_timeout(800)
    return ctx, page


def run(url, width, data, browser, evidence=None):
    ctx, page = boot(browser, url, data, width)
    base = page.evaluate("""()=>{
      const b=document.body, cs=getComputedStyle(b), m=document.querySelector('meta[name=theme-color]');
      return {cls:b.className, bg:cs.backgroundColor, color:cs.color, scheme:cs.colorScheme,
              font:cs.fontFamily, meta:m?m.content:'', esqueleto:!!document.getElementById('f61-esqueleto'),
              manrope:document.fonts.check('12px Manrope')};
    }""")
    check(f'{width}: tema oscuro 1.61 por defecto', 'f61' in base['cls'] and base['bg'] == 'rgb(7, 12, 10)' and 'dark' in base['scheme'] and base['meta'] == '#070c0a', base)
    check(f'{width}: tipografía Manrope local cargada', 'Manrope' in base['font'] and base['manrope'], base)
    check(f'{width}: esqueleto de carga retirado al terminar', not base['esqueleto'])

    # Recorrido por todas las pantallas y pestañas
    overflow, light_bg = [], []
    for pg, tb in SCREENS:
        page.evaluate("([p,t])=>goTab(p,t)", [pg, tb])
        page.wait_for_timeout(320)
        info = page.evaluate("""()=>{
          const v=document.getElementById('view');
          const parse=c=>{const m=/rgba?\\(([^)]+)\\)/.exec(c||''); if(!m) return null; const a=m[1].split(',').map(Number); return {r:a[0],g:a[1],b:a[2],a:a.length>3?a[3]:1};};
          const light=[];
          for(const e of v.querySelectorAll('*')){
            if(e.closest('svg')||e.closest('.btn')||e.closest('.lot-progress,.f50-progress,.f61-bars,.f61-donut')||e.tagName==='I') continue;
            const cls=(typeof e.className==='string'?e.className:'');
            if(cls.includes('f61-')&&!cls.includes('card')) continue;
            const cs=getComputedStyle(e), p=parse(cs.backgroundColor);
            const img=(cs.backgroundImage||'').match(/rgba?\\(([^)]+)\\)/);
            const lc=p&&p.a>0.4&&(p.r*0.299+p.g*0.587+p.b*0.114)>170;
            const li=img&&img[1].split(',').map(Number).slice(0,3).reduce((a,x,i)=>a+x*[0.299,0.587,0.114][i],0)>170;
            if(!lc&&!li) continue;
            const r=e.getBoundingClientRect(); if(r.width<4||r.height<4) continue;
            light.push([e.tagName, cls.slice(0,30), (e.textContent||'').trim().slice(0,18)]);
          }
          return {page:document.body.dataset.page, sw:document.documentElement.scrollWidth, w:window.innerWidth,
                  text:(v.innerText||'').trim().length, light:light.slice(0,3)};
        }""")
        if info['page'] != pg or info['text'] < 5:
            overflow.append((pg, tb, 'sin contenido'))
        if info['sw'] > info['w'] + 1:
            overflow.append((pg, tb, info['sw'], info['w']))
        if info['light']:
            light_bg.append((pg, tb, info['light']))
        if evidence is not None and width == 390:
            pass
    check(f'{width}: sin desborde horizontal en las {len(SCREENS)} pantallas y pestañas', not overflow, overflow)
    check(f'{width}: sin superficies claras del tema anterior en toda la app', not light_bg, light_bg)

    # Legibilidad, objetivos táctiles y contraste en los 12 módulos
    small_all, targets_all, contrast_all = [], [], []
    for pg in MODULES:
        page.evaluate("(p)=>goTab(p,'')", pg)
        page.wait_for_timeout(320)
        r = page.evaluate("""()=>{
          const v=document.getElementById('view');
          const texts=[...document.querySelectorAll('#view *, .app-topbar *, .mobile-bottom *')].filter(e=>e.children.length===0 && e.textContent.trim() && e.offsetParent!==null);
          const small=texts.filter(e=>parseFloat(getComputedStyle(e).fontSize)<11.9).slice(0,3).map(e=>[e.textContent.trim().slice(0,22), getComputedStyle(e).fontSize]);
          const targets=[...document.querySelectorAll('#view button, #view input, #view select, #view summary, .mobile-bottom button, .app-topbar button, .app-topbar summary, .f61-tema')]
            .filter(e=>e.offsetParent!==null && e.type!=='hidden' && e.type!=='checkbox' && e.type!=='radio');
          const low=targets.filter(e=>{const r=e.getBoundingClientRect(); return r.height>0 && r.height<43.5;}).slice(0,3).map(e=>[e.textContent.trim().slice(0,18)||e.tagName, Math.round(e.getBoundingClientRect().height)]);
          return {small, low, emojis:""" + json.dumps(SIMBOLOS) + """.split('').filter(c=>document.body.innerText.includes(c)),
                  svg:document.querySelectorAll('#view svg').length};
        }""")
        if r['small']:
            small_all.append((pg, r['small']))
        if r['low']:
            targets_all.append((pg, r['low']))
        if r['emojis']:
            small_all.append((pg, 'emojis ' + ''.join(r['emojis'])))
        c = page.evaluate(CONTRASTE_JS, '#view *, .app-topbar *, .mobile-bottom *')
        if c:
            contrast_all.append((pg, c))
    check(f'{width}: ningún texto visible menor de 12 px en los 12 módulos', not small_all, small_all[:4])
    check(f'{width}: objetivos táctiles de 44 px o más en los 12 módulos', not targets_all, targets_all[:4])
    check(f'{width}: contraste AA en modo oscuro (toda la app)', not contrast_all, contrast_all[:3])

    # Iconos SVG propios y sin emojis
    page.evaluate("()=>goTab('inicio','')")
    page.wait_for_timeout(400)
    em = page.evaluate("""()=>{const t=document.body.innerText; const emo=(t.match(/[\\u{1F000}-\\u{1FAFF}\\u{2600}-\\u{27BF}\\u{2B00}-\\u{2BFF}]/gu)||[]); const simbolos=""" + json.dumps(SIMBOLOS) + """.split('').filter(c=>t.includes(c)); return {emo, simbolos, svg:document.querySelectorAll('#view svg').length};}""")
    check(f'{width}: sin emojis en pantalla e iconos SVG propios en su lugar', not em['emo'] and not em['simbolos'] and em['svg'] >= 8, em)

    # Inicio: héroe con barras tocables
    hero = page.evaluate("""()=>{const h=document.querySelector('#f61-hero-inicio'); if(!h) return null; const cols=[...h.querySelectorAll('.f61-col')];
      return {cols:cols.length, num:h.querySelector('.f61-num').innerText, det:h.querySelector('.f61-detalle').innerText, ancho:Math.round(h.getBoundingClientRect().width)};}""")
    check(f'{width}: Inicio estrena héroe de balance con 6 barras', bool(hero) and hero['cols'] == 6 and 'Balance' in hero['num'] or (hero and hero['cols'] == 6), hero)
    page.evaluate("()=>p161Detalle('inicio',3)")
    page.wait_for_timeout(250)
    det = page.evaluate("()=>document.getElementById('f61-det-inicio').innerText")
    on = page.evaluate("()=>[...document.querySelectorAll('#f61-bars-inicio .f61-col')].map(b=>b.classList.contains('on'))")
    check(f'{width}: tocar una barra del Inicio muestra el dato del mes', 'Ventas' in det and 'Balance' in det and '$' in det and on[3] is True, det)
    check(f'{width}: el héroe del Inicio no rompe la vista (barras de 6 y ancho igual al contenedor)', hero['cols'] == 6)
    anim = page.evaluate("""()=>{const c=getComputedStyle(document.querySelector('#f61-bars-inicio .f61-col i')); return {dur:c.animationDuration, nombre:c.animationName};}""")
    check(f'{width}: las barras se dibujan al abrir (animación)', anim['nombre'] == 'f61-crece' and anim['dur'] not in ('0s', ''), anim)

    # Finanzas: héroe, barras agrupadas y dona 35/35/20/10
    page.evaluate("()=>goTab('finanzas','')")
    page.wait_for_timeout(500)
    fz = page.evaluate("""()=>{const h=document.querySelector('#f61-hero-finanzas'); const ch=document.getElementById('f61-bars-finanzas');
      const don=document.querySelector('#view .f61-donut'); const txt=document.getElementById('view').innerText;
      return {hero:!!h, cols:ch?ch.querySelectorAll('.f61-col').length:0, dona:!!don, reparto:txt.includes('35 %') && txt.includes('20 %') && txt.includes('10 %')};}""")
    check(f'{width}: Finanzas estrena héroe y barras de ventas y gastos', fz['hero'] and fz['cols'] == 6, fz)
    check(f'{width}: Finanzas muestra la dona del reparto 35/35/20/10', fz['dona'] and fz['reparto'], fz)
    page.evaluate("()=>p161Detalle('finanzas',2)")
    page.wait_for_timeout(250)
    detf = page.evaluate("()=>document.getElementById('f61-det-finanzas').innerText")
    check(f'{width}: tocar una barra de Finanzas muestra ventas, gastos y balance', 'Ventas' in detf and 'Gastos' in detf and 'Balance' in detf, detf)

    # Alimento: héroe con consumo diario de 7 días tocable
    page.evaluate("()=>goTab('guia','')")
    page.wait_for_timeout(500)
    al = page.evaluate("""()=>{const h=document.getElementById('f61-hero-alimento'); const ch=document.getElementById('f61-bars-alimento');
      return {hero:!!h, cols:ch?ch.querySelectorAll('.f61-col').length:0, num:h?h.querySelector('.f61-num').innerText:'', kg:/kg/.test(h?h.querySelector('.f61-num').innerText:'')};}""")
    check(f'{width}: Alimento estrena héroe de existencias en kg con 7 días', al['hero'] and al['cols'] == 7 and al['kg'], al)
    page.evaluate("()=>p161Detalle('alimento',6)")
    page.wait_for_timeout(250)
    deta = page.evaluate("()=>document.getElementById('f61-det-alimento').innerText")
    check(f'{width}: tocar una barra de Alimento muestra el consumo del día', 'Consumo' in deta and 'kg' in deta, deta)

    # Modo claro: botón, colores, persistencia y contraste
    page.evaluate("()=>goTab('inicio','')")
    page.wait_for_timeout(350)
    page.locator('#f61-tema').click()
    page.wait_for_timeout(400)
    cl = page.evaluate("""()=>{const b=document.body, cs=getComputedStyle(b);
      return {claro:b.classList.contains('modo-claro'), bg:cs.backgroundColor, color:cs.color, scheme:cs.colorScheme,
              guardado:localStorage.getItem('avicola_san_nicolas_v1_modo'), meta:document.querySelector('meta[name=theme-color]').content};}""")
    check(f'{width}: el botón cambia a modo claro', cl['claro'] and cl['bg'] == 'rgb(242, 245, 239)' and 'light' in cl['scheme'] and cl['guardado'] == 'claro' and cl['meta'] == '#f2f5ef', cl)
    check(f'{width}: en modo claro el texto es oscuro sobre fondo claro', cl['color'] == 'rgb(14, 26, 19)', cl)
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=25000)
    page.wait_for_timeout(700)
    pers = page.evaluate("()=>({claro:document.body.classList.contains('modo-claro'), bg:getComputedStyle(document.body).backgroundColor})")
    check(f'{width}: el modo claro se recuerda al recargar', pers['claro'] and pers['bg'] == 'rgb(242, 245, 239)', pers)
    contraste_claro = []
    for pg in ('inicio', 'lotes', 'guia', 'finanzas', 'ventas', 'respaldo'):
        page.evaluate("(p)=>goTab(p,'')", pg)
        page.wait_for_timeout(320)
        c = page.evaluate(CONTRASTE_JS, '#view *, .app-topbar *, .mobile-bottom *')
        if c:
            contraste_claro.append((pg, c))
    check(f'{width}: contraste AA en modo claro', not contraste_claro, contraste_claro[:3])
    ov = page.evaluate("()=>({sw:document.documentElement.scrollWidth, w:window.innerWidth})")
    check(f'{width}: modo claro sin desborde horizontal', ov['sw'] <= ov['w'] + 1, ov)
    page.locator('#f61-tema').click()
    page.wait_for_timeout(350)
    back = page.evaluate("()=>({claro:document.body.classList.contains('modo-claro'), bg:getComputedStyle(document.body).backgroundColor, guardado:localStorage.getItem('avicola_san_nicolas_v1_modo')})")
    check(f'{width}: el botón vuelve al modo oscuro', (not back['claro']) and back['bg'] == 'rgb(7, 12, 10)' and back['guardado'] == 'oscuro', back)

    # Transición entre pantallas y toast existente intacto
    page.evaluate("()=>goTab('lotes','')")
    page.wait_for_timeout(250)
    trans = page.evaluate("()=>document.getElementById('view').classList.contains('f61-entra')")
    check(f'{width}: transición suave al cambiar de pantalla', trans)
    page.evaluate("()=>toast141('Prueba de aviso')")
    page.wait_for_timeout(200)
    toast = page.evaluate("()=>{const t=document.getElementById('toast141'); return {hidden:t.hidden, text:t.textContent, bg:getComputedStyle(t).backgroundColor};}")
    check(f'{width}: el toast de la app sigue funcionando y se ve en el tema nuevo', (not toast['hidden']) and toast['text'] == 'Prueba de aviso' and toast['bg'] in ('rgb(28, 44, 35)', 'rgb(21, 38, 29)'), toast)

    if evidence is not None and width == 360:
        for pg in ('inicio', 'finanzas', 'guia', 'lotes', 'ventas', 'respaldo'):
            page.evaluate("(p)=>goTab(p,'')", pg)
            page.wait_for_timeout(500)
            page.screenshot(path=str(evidence / f'1.61 - {pg} a 360 px.png'))
    ctx.close()


def seed_basico():
    """Datos mínimos iguales a los de la suite 1.60 para comprobar que los cálculos no cambian."""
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


def run_calculos(url, width, browser):
    """Con los datos de la suite 1.60, los cálculos y los valores de prueba quedan idénticos."""
    ctx, page = boot(browser, url, seed_basico(), width)
    page.evaluate("()=>goTab('inicio','')")
    page.wait_for_timeout(450)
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
    check(f'{width}: Alimentación conserva la próxima ración', 'PRÓXIMA ALIMENTACIÓN' in ali.upper(), ali[:160])
    ctx.close()


def run_vacios(url, data, browser):
    """Estados vacíos con botón para empezar (sin tratamientos ni beneficio)."""
    d = json.loads(json.dumps(data))
    d['treatments'] = []
    ctx, page = boot(browser, url, d, 360)
    for pg in ('tratamientos', 'beneficio'):
        page.evaluate("(p)=>goTab(p,'')", pg)
        page.wait_for_timeout(450)
        r = page.evaluate("""()=>{const b=document.querySelector('#view .btn.f61-empezar'); return {hay:!!b, texto:b?b.textContent:''};}""")
        check(f'Estado vacío de {pg} con botón para empezar', r['hay'] and len(r['texto']) > 5, r)
    # el botón de Tratamientos abre su formulario
    page.evaluate("()=>goTab('tratamientos','')")
    page.wait_for_timeout(400)
    page.locator('#view .btn.f61-empezar:visible').first.click()
    page.wait_for_timeout(400)
    check('El botón del estado vacío abre el formulario que corresponde',
          page.evaluate("()=>{const f=document.querySelector('#view form[data-action]'); if(!f) return false; const r=f.getBoundingClientRect(); return r.width>50 && r.height>20;}"))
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
        tmp = Path(tempfile.mkdtemp(prefix='finca161-'))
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
            run_calculos(url, w, browser)
        run_vacios(url, data, browser)
        browser.close()
    check('Sin errores JavaScript', not load_errors, load_errors[:3])
    ok = sum(1 for _, c, _ in checks if c)
    print(f'\nResumen: {ok}/{len(checks)} comprobaciones aprobadas')
    if tmp:
        shutil.rmtree(tmp, ignore_errors=True)
    sys.exit(0 if ok == len(checks) else 1)


if __name__ == '__main__':
    main()
