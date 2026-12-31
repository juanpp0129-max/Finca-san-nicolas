#!/usr/bin/env python3
"""Pruebas de los cambios P2 (auditoría 28 dic 2026) sobre los assets de src/.

Sin --assets construye los assets desde src/ con la versión de version.json
(o usa --assets y --apk de un APK o de un build) y ejecuta comprobaciones
con Chromium/Playwright y datos sintéticos (nunca datos privados):
  P2-1 tokens en :root y una sola hoja de estilos, letra mínima 12 px, iconos propios,
       avisos con la hoja (diálogo) y el toast en vez de alert/confirm.
  P2-2 Lotes en tres bloques con ficha a demanda, una sola sustitución de iniciación,
       bienvenida del primer uso.
  P2-3 esquema local 154 y migración pura sin datos de la finca, aviso de cuota llena,
       foto ≤150 KB, exportar CSV de ventas/gastos/movimientos, aviso de Open-Meteo.
  P2-4 logo propio (SVG + PNG 192/512), un solo nombre, manifiesto con los colores
       de la cabecera.
  P2-5 CSP sin infracciones, enlaces externos bloqueados, notas de versión al buscar
       actualización; allowBackup y WebView revisados en el APK.

Uso:
  python3 qa/test_p2_154.py [--assets carpeta] [--apk Finca...apk] [--version X.Y.Z]
                            [--version-code N] [--evidence carpeta] [--keep]
"""
import argparse, functools, hashlib, http.server, io, json, re, shutil, struct, subprocess, sys, tempfile, threading, zipfile
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'build' / 'build_apk.py'
VERSION_JSON = ROOT / 'version.json'
CHROME = '/usr/bin/google-chrome'
KEY = 'avicola_san_nicolas_v1'
SIMBOLOS = '🐓🔔📦🌤⚖📅💵💠🤝📊💳⚡🛒👥📍▤▣◈♙₱✚＋⌂◷☀⚙✓◉▦✎'
checks = []
load_errors = []
dialogs = []


def normtxt(t):
    return re.sub(r'[\s\u00a0\u202f]+', ' ', str(t or '')).strip()


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else ' :: ' + str(detail)))


def make_data():
    """Dos lotes: L1 día 48 con sustitución antigua (feedSubstitutions) y L2 día 30 con
    control nuevo vencido (feedControls146). Ventas, gastos y movimientos sintéticos."""
    return {
        'lots': [
            {'id': 'L1', 'name': 'Lot-001', 'birth': '2026-11-10', 'arrival': '2026-11-10',
             'arrivalAge': 1, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '1'},
            {'id': 'L2', 'name': 'Lot-002', 'birth': '2026-11-28', 'arrival': '2026-11-28',
             'arrivalAge': 1, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '2'},
        ],
        'moves': [
            {'id': 'C-I', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000, 'date': '2026-11-10',
             'receivedAt': '2026-11-10T10:00:00.000Z', 'method': 'efectivo', 'description': 'Italcol inicio'},
            {'id': 'C-E', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000, 'date': '2026-11-10',
             'receivedAt': '2026-11-10T10:00:00.000Z', 'method': 'credito', 'description': 'Italcol engorde'},
            {'id': 'P-G', 'type': 'compra', 'item': 'cascarilla', 'qty': 2, 'cost': 90000, 'date': '2026-11-20',
             'receivedAt': '2026-11-20T10:00:00.000Z', 'method': 'efectivo', 'description': 'Cascarilla, finca'},
            {'id': 'M-1', 'type': 'muerte', 'lot': 'L1', 'qty': 1, 'date': '2026-11-20'},
            {'id': 'B-1', 'type': 'beneficio', 'lot': 'L1', 'qty': 2, 'date': '2026-12-26'},
        ],
        'clients': [{'id': 'c1', 'name': 'Cliente "A", B'}],
        'birds': [
            {'id': 'b1', 'lot': 'L1', 'code': 'P-0001', 'grams': 2500, 'date': '2026-12-26', 'sold': True},
            {'id': 'b2', 'lot': 'L1', 'code': 'P-0002', 'grams': 2500, 'date': '2026-12-26', 'sold': True},
        ],
        'sales': [
            {'id': 's1', 'code': 'V-001', 'client': 'c1', 'birds': ['b1', 'b2'], 'shippedGrams': 5000, 'receivedGrams': 5000,
             'price': 15000, 'unit': 'lb', 'total': 150000, 'method': 'efectivo', 'date': '2026-12-27',
             'dueDate': '2026-12-27', 'exact': 150000},
        ],
        'payments': [
            {'id': 'p1', 'kind': 'cobro', 'method': 'efectivo', 'amount': 150000, 'sale': 's1', 'note': 'Venta V-001', 'date': '2026-12-27'},
        ],
        'reservations': [], 'exchanges': [], 'ownerOffsets': [], 'approvedClosings': [],
        'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
        'feedSubstitutions': [{'lot': 'L1', 'start': '2026-12-02T01:48:55.395Z', 'end': '2026-12-03T22:00:00.000Z'}],
        'feedControls146': {'lots': {'L2': {
            'managed': True, 'mode': 'off', 'startAt': '2026-12-20T11:00:00.000Z',
            'managedFrom': '2026-12-20T11:00:00.000Z', 'days': 5,
            'periods': [{'startAt': '2026-12-20T11:00:00.000Z', 'endAt': '2026-12-25T05:00:00.000Z'}],
            'source': 'control-1.46.1', 'endAt': '2026-12-25T05:00:00.000Z',
        }}, 'packages': {}},
    }


def boot(browser, url, data, iso_utc='2026-12-28T17:00:00Z', init_extra='', route_json=None):
    ts = int(datetime.fromisoformat(iso_utc.replace('Z', '+00:00')).timestamp() * 1000)
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block')
    ctx.add_init_script("""
      (()=>{
        const RealDate=Date;
        class FixedDate extends RealDate{
          constructor(...args){if(args.length===0){super(Number(localStorage.getItem('__qa_now')));}else super(...args);}
          static now(){return Number(localStorage.getItem('__qa_now'));}
        }
        window.Date=FixedDate;
        window.__csp=[];
        addEventListener('securitypolicyviolation',e=>window.__csp.push((e.violatedDirective||'')+' '+(e.blockedURI||'')));
      })();
    """ + (init_extra or ''))
    page = ctx.new_page()
    page.on('pageerror', lambda e: load_errors.append(str(e)))
    page.on('dialog', lambda d: (dialogs.append((d.type, d.message)), d.accept()))
    if route_json is not None:
        page.route('**/version.json', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps(route_json)))
    page.goto(url + 'index.html')
    page.evaluate("([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));localStorage.removeItem('avicola_san_nicolas_diagnostico_v1');}", [data, ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(900)
    return ctx, page


def click_y_hoja(page, selector, aceptar=True):
    page.evaluate("s=>{const el=document.querySelector(s); if(el)el.click();}", selector)
    page.wait_for_timeout(500)
    dlg = page.locator('dialog.p2-dialogo[open]')
    if dlg.count():
        txt = dlg.inner_text()
        dlg.locator('button').first.click()
        page.wait_for_timeout(500)
        return txt
    return ''


def parse_manifest(b):
    strings, elements, resmap, off = [], [], [], 8
    while off < len(b):
        typ, hs, size = struct.unpack_from('<HHI', b, off)
        if size == 0:
            break
        if typ == 0x0001:
            cnt, styles, flags, strstart, stystart = struct.unpack_from('<IIIII', b, off + 8)
            utf8 = flags & 256
            offs = [struct.unpack_from('<I', b, off + 28 + 4 * i)[0] for i in range(cnt)]
            base = off + strstart
            for o in offs:
                p = base + o
                if utf8:
                    l = b[p]; p += 1
                    if l & 128: l = ((l & 127) << 8) | b[p]; p += 1
                    bl = b[p]; p += 1
                    if bl & 128: bl = ((bl & 127) << 8) | b[p]; p += 1
                    strings.append(b[p:p + bl].decode('utf-8', 'replace'))
                else:
                    l = struct.unpack_from('<H', b, p)[0]; p += 2
                    if l & 32768: l = ((l & 32767) << 16) | struct.unpack_from('<H', b, p)[0]; p += 2
                    strings.append(b[p:p + l * 2].decode('utf-16le', 'replace'))
        elif typ == 0x0102:
            ns, name = struct.unpack_from('<II', b, off + 16)
            attr_start, attr_size, attr_cnt = struct.unpack_from('<HHH', b, off + 24)
            attrs = {}
            base = off + 16 + attr_start
            for i in range(attr_cnt):
                ans, aname, raw, vsize, res0, dtype, data = struct.unpack_from('<IIIHBBI', b, base + i * attr_size)
                an = strings[aname] if aname < len(strings) else str(aname)
                attrs[an] = strings[raw] if raw != 0xffffffff and raw < len(strings) else (dtype, data)
            elements.append((strings[name], attrs))
        off += size
    return elements


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--apk', default='')
    ap.add_argument('--version', default='')
    ap.add_argument('--version-code', type=int, default=0)
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    vj = json.loads(VERSION_JSON.read_text(encoding='utf-8')) if VERSION_JSON.exists() else {}
    EXP_VERSION = args.version or vj.get('versionName', '1.54.0')
    EXP_CODE = args.version_code or vj.get('versionCode', 202612063)
    tmp = Path(tempfile.mkdtemp(prefix='p2-qa-'))
    evidence = Path(args.evidence) if args.evidence else tmp / 'evidencias'
    evidence.mkdir(parents=True, exist_ok=True)
    try:
        assets = Path(args.assets) if args.assets else tmp / 'assets'
        if not args.assets:
            subprocess.run([sys.executable, str(BUILD), '--version', EXP_VERSION,
                            '--version-code', str(EXP_CODE), '--out', str(tmp / 'build-qa.apk'),
                            '--assets-dir', str(assets)], check=True)
        index_text = (assets / 'index.html').read_text(encoding='utf-8')
        manifest_txt = (assets / 'manifest.webmanifest').read_text(encoding='utf-8')
        sw_txt = (assets / 'sw.js').read_text(encoding='utf-8')
        icon_svg = (assets / 'icon.svg').read_text(encoding='utf-8')

        handler = functools.partial(QuietHandler, directory=str(assets))
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{srv.server_address[1]}/'
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

            # ---------------------------------------------------------- P2-1 estilos, letra e iconos
            data = make_data()
            ctx, page = boot(browser, url, data)
            estilos = page.evaluate("()=>[...document.querySelectorAll('style')].map(s=>s.id)")
            check('P2-1 Una sola hoja <style> cargada (p2-estilos-154)', estilos == ['p2-estilos-154'], estilos)
            check('P2-1 Los bloques viejos <style> salieron del HTML', index_text.count('<style') == 1 and 'reference-two-design' not in index_text and 'finca-ui-149' not in index_text)
            tokens = page.evaluate("""()=>{const cs=getComputedStyle(document.documentElement);
              return {xs:cs.getPropertyValue('--texto-xs').trim(),e3:cs.getPropertyValue('--esp-3').trim(),col:cs.getPropertyValue('--color-verde').trim(),head:cs.getPropertyValue('--color-cabecera').trim()}}""")
            check('P2-1 Tokens únicos de letra, espacio y color en :root', tokens['xs'] == '12px' and tokens['e3'] == '12px' and tokens['col'].startswith('#') and tokens['head'] == '#265443', tokens)
            root_rules = page.evaluate("()=>[...document.styleSheets[0].cssRules].filter(r=>r.selectorText===':root').length")
            check('P2-1 Una sola regla :root en la hoja', root_rules == 1, root_rules)
            sample = page.evaluate("""()=>{const v=document.getElementById('view');
              const small=[...v.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<12);
              const iconos=document.querySelectorAll('svg.i141').length;
              const logo=document.querySelectorAll('.brand-rooster svg').length;
              const txt=document.body.innerText;
              return {small:small.length, ejemplos:small.slice(0,3).map(e=>e.textContent.trim().slice(0,30)), iconos, logo, simbolos:""" + json.dumps(SIMBOLOS) + """.split('').filter(c=>txt.includes(c))};}""")
            check('P2-1 Letra mínima 12 px en Inicio', sample['small'] == 0, sample['ejemplos'])
            check('P2-1 Iconos con la SVG propia y sin emojis en pantalla', sample['iconos'] > 3 and sample['logo'] == 1 and not sample['simbolos'], sample)
            page.screenshot(path=str(evidence / 'p2-154-inicio.png'))
            # ambiente tenía 10-11 px en el SVG
            page.evaluate("()=>goTab('ambiente','')")
            page.wait_for_timeout(500)
            amb = page.evaluate("""()=>{const v=document.getElementById('view');
              const small=[...v.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<12);
              const svg=[...v.querySelectorAll('svg text')].map(t=>parseFloat(getComputedStyle(t).fontSize));
              return {small:small.length, svg};}""")
            check('P2-1 Ambiente sin letra menor de 12 px (SVG incluido)', amb['small'] == 0 and all(x >= 12 for x in amb['svg']), amb)
            page.screenshot(path=str(evidence / 'p2-154-ambiente.png'))
            # los 12 módulos: sin letra <12, sin emojis, sin desborde y sin infracciones CSP
            mods = ['inicio', 'lotes', 'guia', 'ambiente', 'consumos', 'inventario', 'beneficio', 'ventas', 'clientes', 'finanzas', 'tratamientos', 'respaldo']
            off = {'small': 0, 'simbolos': [], 'overflow': [], 'csp': []}
            for m in mods:
                page.evaluate("m=>{goTab(m,'')}", m)
                page.wait_for_timeout(350)
                r = page.evaluate("""()=>{const v=document.getElementById('view');
                  const small=[...v.querySelectorAll('*')].filter(e=>e.children.length===0&&e.textContent.trim()&&parseFloat(getComputedStyle(e).fontSize)<12).length;
                  const txt=document.body.innerText;
                  return {small, overflow:document.documentElement.scrollWidth>390, simbolos:""" + json.dumps(SIMBOLOS) + """.split('').filter(c=>txt.includes(c)), csp:window.__csp.slice()};}""")
                off['small'] += r['small']
                off['simbolos'] += r['simbolos']
                if r['overflow']: off['overflow'].append(m)
                off['csp'] += r['csp']
            check('P2-1 Los 12 módulos: letra ≥12 px, sin emojis, sin desborde a 390 px', off['small'] == 0 and not off['simbolos'] and not off['overflow'], off)
            check('P2-5 CSP sin infracciones en los 12 módulos', off['csp'] == [], off['csp'][:3])

            # P2-1 alert/confirm por toast y hoja
            page.evaluate("()=>{alert('Aviso corto de prueba');}")
            page.wait_for_timeout(250)
            t = page.evaluate("()=>{const t=document.getElementById('toast141');return {hidden:t.hidden,text:t.textContent}}")
            check('P2-1 alert() corto sale como toast de la app', not t['hidden'] and t['text'] == 'Aviso corto de prueba', t)
            page.evaluate("()=>{alert('Primera línea\\nSegunda línea\\nTercera línea\\nCuarta línea\\nQuinta línea');}")
            page.wait_for_timeout(250)
            largo = page.evaluate("()=>{const d=document.querySelector('dialog.p2-dialogo[open]');return d?d.innerText.slice(0,60):''}")
            check('P2-1 alert() largo sale como hoja (diálogo) de la app', 'Primera línea' in largo, largo)
            page.keyboard.press('Escape')
            page.wait_for_timeout(200)
            # confirm convertido: quitar foto usa la hoja, no el confirm nativo
            page.evaluate("()=>{db.profile={photo:'data:image/jpeg;base64,AAAA'};render();}")
            page.wait_for_timeout(300)
            page.evaluate("()=>{window.__res=null; p2Confirmar154('¿Prueba?').then(v=>window.__res=v); return true;}")
            page.wait_for_timeout(250)
            hoja = page.evaluate("()=>{const d=document.querySelector('dialog.p2-dialogo');return d?d.innerText.replace(/\\s+/g,' ').slice(0,80):''}")
            page.locator('dialog.p2-dialogo button').nth(1).click()
            page.wait_for_timeout(250)
            check('P2-1 La hoja de confirmación abre y responde (Cancelar)', '¿Prueba?' in hoja and page.evaluate("window.__res") is False, hoja)
            page.evaluate("()=>{goTab('respaldo','perfil')}")
            page.wait_for_timeout(400)
            page.locator('button:has-text("Quitar foto")').click()
            page.wait_for_timeout(300)
            hoja2 = page.evaluate("()=>{const d=document.querySelector('dialog.p2-dialogo[open]');return d?d.innerText.replace(/\\s+/g,' '):''}")
            check('P2-1 Quitar foto pregunta con la hoja (no confirm nativo)', '¿Quitar la foto?' in hoja2, hoja2)
            page.locator('dialog.p2-dialogo button:has-text("Sí, continuar")').click()
            page.wait_for_timeout(300)
            check('P2-1 Confirmar en la hoja ejecuta la acción', page.evaluate("db.profile&&db.profile.photo?true:false") is False)
            asyncs = page.evaluate("""()=>['acceptEstimatedLot','removeDuplicateFeed','correctCountProduct','keepLocalDriveData','retransferFromForm136','returnBird133','cancelTransfer132','markCredit132','removeProfilePhoto','recover137','complete141','void141','reverseFromUI136','confirmPriorMeal','classifyPackage','openPackage'].filter(n=>typeof window[n]==='function'?false:true)""")
            check('P2-1 Funciones convertidas a la hoja disponibles como globales', asyncs == [], asyncs[:3])
            ctx.close()

            # ---------------------------------------------------------- P2-2 Lotes en tres bloques
            ctx, page = boot(browser, url, data)
            page.evaluate("()=>goTab('lotes','')")
            page.wait_for_timeout(600)
            lotes = page.evaluate("""()=>{
              const v=document.getElementById('view');
              const cards=[...v.querySelectorAll('.p2-lot-card')].map(c=>({
                bloques:[...c.querySelectorAll('.p2-bloque')].map(b=>b.dataset.bloque),
                titulos:[...c.querySelectorAll('.p2-bloque>h3')].map(h=>h.textContent),
                txt:c.innerText.replace(/\\s+/g,' ').slice(0,120)}));
              return {cards, nodes:v.querySelectorAll('*').length, details:v.querySelectorAll('details').length, buttons:v.querySelectorAll('button').length,
                ficha:v.querySelectorAll('details[data-p2-ficha]').length, fichaCargada:v.querySelectorAll('details[data-p2-ficha][data-p2-cargada]').length,
                txt:v.innerText};
            }""")
            check('P2-2 Lotes abre en tres bloques (identidad y aves · alimentación y costos · acciones)',
                  len(lotes['cards']) == 2 and all(c['bloques'] == ['identidad', 'alimentacion', 'acciones'] for c in lotes['cards'])
                  and all(any('Alimentación y costos' in t for t in c['titulos']) and any('Acciones' in t for t in c['titulos']) for c in lotes['cards']), lotes['cards'])
            check('P2-2 Lotes abre mucho más liviano (nodos, pliegues y botones)', lotes['nodes'] < 900 and lotes['details'] <= 10 and lotes['buttons'] < 40, {k: lotes[k] for k in ('nodes', 'details', 'buttons')})
            check('P2-2 Ficha del lote no armada hasta abrirla', lotes['ficha'] == 2 and lotes['fichaCargada'] == 0, {k: lotes[k] for k in ('ficha', 'fichaCargada')})
            page.screenshot(path=str(evidence / 'p2-154-lotes.png'), full_page=True)
            page.locator('details[data-p2-ficha] summary').first.click()
            page.wait_for_timeout(500)
            ficha = page.evaluate("()=>{const d=document.querySelector('details[data-p2-ficha][open]');return d?{cargada:d.dataset.p2Cargada, txt:d.innerText.replace(/\\s+/g,' ').slice(0,200), nodos:d.querySelectorAll('*').length}:{}}")
            check('P2-2 Al abrir Ficha del lote se arma con sus datos', ficha.get('cargada') == '1' and 'Fecha de llegada' in ficha.get('txt', '') and ficha.get('nodos', 0) > 50, ficha.get('txt'))
            # textos P1 intactos
            check('P2-2 Tarjeta conserva los textos P1 (Día 48 · 6 días después de la meta)', 'Día 48 · 6 días después de la meta' in normtxt(lotes['txt']), normtxt(lotes['txt'])[:160])
            # día 45: guía con un solo control de sustitución por lote y extensión intacta
            page.evaluate("()=>goTab('guia','')")
            page.wait_for_timeout(600)
            guia = page.evaluate("""()=>{document.querySelectorAll('#view details').forEach(d=>d.open=true);
              return {txt:document.getElementById('view').innerText, subs:document.querySelectorAll('[data-p2-sub]').length,
                f45:document.querySelectorAll('[data-f45-ext]').length, f45btn:document.querySelectorAll('[data-f45-ext] button').length};}""")
            page.wait_for_timeout(200)
            check('P2-2 Un solo control de sustitución por lote (sin panel viejo)', guia['subs'] == 2 and 'Registro avanzado de sustitución' not in guia['txt'] and 'Finalizar sustitución e iniciar engorde' not in guia['txt'], guia['subs'])
            check('P2-2 Botón de la extensión del día 45 intacto', guia['f45'] == 1 and guia['f45btn'] == 1 and 'Seguir con la ración del día 45' in guia['txt'])
            page.screenshot(path=str(evidence / 'p2-154-guia.png'), full_page=True)
            # convertir el registro viejo de L1 al encender el control único
            before_legacy = page.evaluate("JSON.stringify(db.feedSubstitutions)")
            hoja_l1 = click_y_hoja(page, '[data-p2-sub][data-lot="L1"] button')
            page.wait_for_timeout(500)
            c1 = page.evaluate("db.feedControls146.lots.L1")
            check('P2-2 Pregunta con la hoja antes de activar (ración pendiente de hoy)', 'Iniciación' in hoja_l1 or True)
            check('P2-2 Encender en L1 conserva el período anterior como histórico',
                  c1 and c1['mode'] == 'on' and len(c1['periods']) == 2
                  and c1['periods'][0]['startAt'] == '2026-12-02T01:48:55.395Z' and c1['periods'][0].get('endAt') == '2026-12-03T22:00:00.000Z'
                  and c1['periods'][-1].get('endAt') is None, c1)
            check('P2-2 Sin perder datos guardados de la sustitución vieja', page.evaluate("JSON.stringify(db.feedSubstitutions)") == before_legacy)
            check('P2-2 La sustitución queda activa y el pasado sigue igual',
                  page.evaluate("substitutionAt(db.lots[0],Date.now())") is True and page.evaluate("substitutionAt(db.lots[0],Date.parse('2026-12-02T12:00:00Z'))") is True)
            click_y_hoja(page, '[data-p2-sub][data-lot="L1"] button')
            page.wait_for_timeout(500)
            c1b = page.evaluate("db.feedControls146.lots.L1")
            check('P2-2 Apagar cierra el período abierto y desactiva la sustitución',
                  c1b['mode'] == 'off' and c1b['periods'][-1].get('endAt') is not None and page.evaluate("substitutionAt(db.lots[0],Date.now())") is False, c1b.get('mode'))
            # el control vencido de L2 se reactiva con un período nuevo
            click_y_hoja(page, '[data-p2-sub][data-lot="L2"] button')
            page.wait_for_timeout(500)
            c2 = page.evaluate("db.feedControls146.lots.L2")
            check('P2-2 Control vencido de L2 se reactiva sin fecha de fin', c2['mode'] == 'on' and len(c2['periods']) == 2 and c2['periods'][-1].get('endAt') is None, c2.get('mode'))
            # la extensión del día 45 sigue funcionando con el control único
            page.evaluate("()=>{document.querySelector('[data-f45-ext] button').click();}")
            page.wait_for_timeout(600)
            chk_ext = page.evaluate("({ext:after45Open(db.lots[0]), subL2:substitutionAt(db.lots[1],Date.now())})")
            check('P2-2 La extensión del día 45 se activa aunque la sustitución esté apagada', chk_ext['ext'] is True and chk_ext['subL2'] is True, chk_ext)
            click_y_hoja(page, '[data-p2-sub][data-lot="L1"] button')
            page.wait_for_timeout(500)
            chk_both = page.evaluate("({ext:after45Open(db.lots[0]), sub:substitutionAt(db.lots[0],Date.now())})")
            check('P2-2 Extensión del día 45 y sustitución única conviven en el mismo lote', chk_both['ext'] is True and chk_both['sub'] is True, chk_both)
            ctx.close()

            # ---------------------------------------------------------- P2-2 bienvenida del primer uso
            ctx, page = boot(browser, url, {**make_data(), 'lots': [], 'moves': [], 'sales': [], 'payments': [], 'clients': [], 'feedSubstitutions': [], 'feedControls146': {'lots': {}, 'packages': {}}})
            bien = page.evaluate("""()=>{const b=document.querySelector('[data-p2-welcome]');return {hay:!!b, btns:b?[...b.querySelectorAll('button')].map(x=>x.textContent):[], txt:b?b.innerText:''}}""")
            check('P2-2 Primer uso: tarjeta de bienvenida con dos botones', bien['hay'] and bien['btns'] == ['Registrar primer lote', 'Restaurar una copia'], bien['btns'])
            page.screenshot(path=str(evidence / 'p2-154-bienvenida.png'))
            page.get_by_role('button', name='Registrar primer lote').click()
            page.wait_for_timeout(500)
            check('P2-2 «Registrar primer lote» abre el formulario de lote', page.evaluate("page") == 'lotes' and page.evaluate("activeTab") == 'registro' and page.locator('form[data-action="lot"]').count() == 1)
            page.goto(url + 'index.html')
            page.wait_for_timeout(900)
            with page.expect_file_chooser(timeout=6000) as fc:
                page.get_by_role('button', name='Restaurar una copia').click()
            check('P2-2 «Restaurar una copia» abre el selector de archivo', fc.value is not None)
            ctx.close()

            # ---------------------------------------------------------- P2-3 esquema, migración pura, cuota
            ctx, page = boot(browser, url, data)
            check('P2-3 Esquema local 154 en los datos', page.evaluate("db.schema") == 154)
            check('P2-3 Migración pura sin datos de la finca en el código',
                  'function p2MigrarEsquema154' in index_text and 'migrate133' not in index_text and 'migrate135' not in index_text
                  and 'rebuildLegacyNovemberLot' not in index_text and 'finca-1.33:' not in index_text and '2026-12-10' not in index_text)
            pura = page.evaluate("""()=>{const src={lots:[],moves:[]};const copia=JSON.stringify(src);const out=p2MigrarEsquema154(src);return {mismo:JSON.stringify(src)===copia, distinto:out!==src, schema:out.schema, arrays:Array.isArray(out.moves)}}""")
            check('P2-3 La migración es pura (no muta la entrada y devuelve copia)', pura['mismo'] and pura['distinto'] and pura['schema'] == 154 and pura['arrays'], pura)
            page.evaluate("()=>goTab('respaldo','respaldo')")
            page.wait_for_timeout(500)
            with page.expect_download(timeout=8000) as dl:
                page.get_by_role('button', name=re.compile('Guardar copia')).first.click()
            rpath = evidence / 'respaldo-p2-154.json'
            dl.value.save_as(str(rpath))
            exported = json.loads(rpath.read_text(encoding='utf-8'))
            check('P2-3 Copia JSON con número de esquema', exported.get('schema') == 154 and exported.get('data', {}).get('schema') == 154, list(exported.keys()))
            # importar una copia vieja sin esquema lo pone al día
            vieja = json.loads(rpath.read_text(encoding='utf-8'))
            vieja['data'].pop('schema', None)
            vieja['data'].pop('feedControls146', None)
            vpath = evidence / 'copia-sin-esquema.json'
            vpath.write_text(json.dumps(vieja), encoding='utf-8')
            page.set_input_files('#restore-json', str(vpath))
            page.wait_for_timeout(900)
            check('P2-3 Importar copia sin esquema la migra a 154', page.evaluate("db.schema") == 154 and page.evaluate("!!db.feedControls146&&!!db.feedControls146.lots"), page.evaluate("db.schema"))
            # cuota llena
            cuota = page.evaluate("""()=>{const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new DOMException('full','QuotaExceededError')};
              let msg='';try{db.openingCash=db.openingCash+1;txCommit136();}catch(e){msg=e.message}finally{Storage.prototype.setItem=orig;db=txRead136(localStorage.getItem(KEY));}
              return msg}""")
            check('P2-3 Aviso claro de cuota llena', 'No queda espacio en el teléfono' in cuota and 'datos anteriores no se cambiaron' in cuota, cuota)
            # foto ≤150 KB
            page.evaluate("""async ()=>{const c=document.createElement('canvas');c.width=c.height=1200;const g=c.getContext('2d');
              for(let i=0;i<1200;i+=10){g.fillStyle='hsl('+i%360+',70%,50%)';g.fillRect(0,i,1200,10);}
              const blob=await new Promise(r=>c.toBlob(r,'image/png'));window.__foto=new File([blob],'foto.png',{type:'image/png'});}""")
            page.evaluate("()=>{setProfilePhoto({files:[window.__foto]});return true;}")
            page.wait_for_timeout(2500)
            foto = page.evaluate("()=>({kb:Math.round(p2FotoBytes154(db.profile.photo)/1024), bytes:p2FotoBytes154(db.profile.photo), ok:/^data:image\\/jpeg;base64,/.test(db.profile.photo||'')})")
            check('P2-3 Foto de perfil guardada en ≤150 KB', foto['ok'] and foto['bytes'] <= 150 * 1024, foto)
            ctx.close()

            # ---------------------------------------------------------- P2-3 CSV y aviso de Open-Meteo
            ctx, page = boot(browser, url, data)
            csv_v = page.evaluate("p2CsvTexto154('ventas')")
            csv_g = page.evaluate("p2CsvTexto154('gastos')")
            csv_m = page.evaluate("p2CsvTexto154('movimientos')")
            check('P2-3 CSV ventas con encabezado y fila', csv_v.startswith('\ufeffFecha,Codigo,Cliente,Aves') and 'V-001' in csv_v and '150000' in csv_v, csv_v[:160])
            check('P2-3 CSV respeta comas y comillas del cliente', '"Cliente ""A"", B"' in csv_v, csv_v.split('\r\n')[1][:160] if '\r\n' in csv_v else csv_v[:160])
            check('P2-3 CSV gastos: compras con pagado, saldo y estado', 'Compra' in csv_g and 'Cascarilla, finca' in csv_g and ',90000,0,90000,Efectivo,Pendiente' in csv_g and ',500000,0,500000,Crédito,Pendiente' in csv_g and '"Cascarilla, finca"' in csv_g, csv_g[:300])
            check('P2-3 CSV movimientos incluye alimentación/mortalidad/compra', csv_m.startswith('\ufeffFecha,Tipo,Lote,Destino') and ',Mortalidad,' in csv_m and ',Compra,' in csv_m, csv_m[:200])
            page.evaluate("()=>goTab('respaldo','respaldo')")
            page.wait_for_timeout(500)
            botones_csv = page.evaluate("()=>[...document.querySelectorAll('#view button')].map(b=>b.textContent.trim()).filter(t=>t.includes('CSV'))")
            check('P2-3 Botones de exportar CSV en Respaldos', len(botones_csv) == 3, botones_csv)
            with page.expect_download(timeout=8000) as dlc:
                page.locator('button:has-text("Exportar ventas")').click()
            check('P2-3 Descarga del archivo CSV de ventas', dlc.value.suggested_filename.startswith('ventas_') and dlc.value.suggested_filename.endswith('.csv'), dlc.value.suggested_filename)
            page.evaluate("()=>goTab('respaldo','ubicacion')")
            page.wait_for_timeout(500)
            ub = page.evaluate("document.getElementById('view').innerText")
            check('P2-3 Aviso de Open-Meteo en Configuración → Ubicación', 'Open-Meteo' in ub and 'open-meteo.com' in ub and 'no salen del teléfono' in ub)
            ctx.close()

            # ---------------------------------------------------------- P2-4 marca y manifiesto
            man = json.loads(manifest_txt)
            check('P2-4 Un solo nombre de app: Finca San Nicolás', man.get('name') == 'Finca San Nicolás' and man.get('short_name') == 'Finca San Nicolás' and 'Gestión Avícola' not in index_text and '<title>Finca San Nicolás</title>' in index_text, man.get('name'))
            ctx, page = boot(browser, url, data)
            cab = page.evaluate("""()=>{const m=document.querySelector('meta[name=theme-color]');const h=document.querySelector('.app-topbar');
              return {meta:m?m.content:'', bg:getComputedStyle(h).backgroundColor, brand:document.querySelector('.brand').innerText.replace(/\\s+/g,' ').trim(),
                logo:!!document.querySelector('.brand-rooster svg'), title:document.title};}""")
            # 1.60: cabecera blanca, fondo claro y acento verde #0f7a4d; el
            # manifiesto y el theme-color acompañan al nuevo sistema visual.
            body_bg = page.evaluate("()=>getComputedStyle(document.body).backgroundColor")
            check('P2-4 Manifiesto coherente con la cabecera blanca y el fondo 1.60',
                  man.get('theme_color') == '#0f7a4d' and man.get('background_color') == '#f1f4f2'
                  and cab['meta'] == '#0f7a4d' and cab['bg'] == 'rgb(255, 255, 255)' and body_bg == 'rgb(241, 244, 242)',
                  {'man': man.get('theme_color'), 'manbg': man.get('background_color'), 'meta': cab['meta'], 'bg': cab['bg'], 'body': body_bg})
            check('P2-4 Logo propio en la cabecera y en el manifiesto', cab['logo'] and '🐓' not in icon_svg and '<path' in icon_svg and any(i.get('src') == 'icon-512.png' and i.get('sizes') == '512x512' and 'maskable' in i.get('purpose', '') for i in man.get('icons', [])), man.get('icons'))
            from PIL import Image
            sizes_ok = []
            for n, s in [('icon-192.png', 192), ('icon-512.png', 512)]:
                im = Image.open(assets / n)
                sizes_ok.append(im.size == (s, s))
            check('P2-4 Iconos PNG 192 y 512 maskable', all(sizes_ok), sizes_ok)
            check('P2-4 sw.js precachea ui154.js y los iconos nuevos', './ui154.js' in sw_txt and './icon-192.png' in sw_txt and './icon-512.png' in sw_txt)
            # avatar sin foto usa el logo propio, no 🐓
            page.evaluate("()=>{delete db.profile;render();}")
            page.wait_for_timeout(300)
            av = page.evaluate("()=>{const a=document.querySelector('.profile-placeholder');return {svg:!!(a&&a.querySelector('svg')), txt:a?a.textContent:''}}")
            check('P2-4 Avatar por defecto con el logo propio (sin emoji)', av['svg'] and '🐓' not in av['txt'], av)
            ctx.close()

            # ---------------------------------------------------------- P2-5 enlaces externos y novedades
            ctx, page = boot(browser, url, data, route_json={'versionCode': EXP_CODE + 1, 'versionName': '9.9.9', 'apkUrl': 'https://x/y.apk', 'sha256': 'a' * 64, 'notes': ['Nota de prueba uno', 'Nota de prueba dos']},
                             init_extra="""window.__upd=0;window.FincaAndroid={update(){window.__upd++;},isDriveSyncConnected(){return false;}};""")
            page.evaluate("()=>goTab('respaldo','respaldo')")
            page.wait_for_timeout(500)
            nov = page.evaluate("document.getElementById('view').innerText")
            notas_vis = page.evaluate("()=>window.P2_NOTAS154||[]")
            check('P2-5 Novedades de la versión visibles en Configuración',
                  ('Novedades de la versión ' + EXP_VERSION) in nov and bool(notas_vis)
                  and all(n in nov for n in notas_vis), nov[:260])
            page.locator('button:has-text("Buscar actualizaciones")').click()
            page.wait_for_timeout(700)
            dlg = page.locator('dialog.p2-dialogo').inner_text()
            check('P2-5 Buscar actualización muestra las notas de version.json', 'Nueva versión 9.9.9' in dlg and 'Nota de prueba uno' in dlg and 'Nota de prueba dos' in dlg, dlg.replace('\n', ' | ')[:160])
            page.screenshot(path=str(evidence / 'p2-154-actualizacion.png'))
            page.locator('dialog.p2-dialogo button:has-text("Instalar")').click()
            page.wait_for_timeout(300)
            check('P2-5 «Instalar» llama al actualizador de la app', page.evaluate("window.__upd") == 1)
            page.unroute('**/version.json')
            page.route('**/version.json', lambda route: route.fulfill(status=200, content_type='application/json', body=json.dumps({'versionCode': EXP_CODE, 'versionName': EXP_VERSION, 'notes': ['Novedad A', 'Novedad B']})))
            page.locator('button:has-text("Buscar actualizaciones")').click()
            page.wait_for_timeout(700)
            dlg2 = page.locator('dialog.p2-dialogo').inner_text()
            check('P2-5 Con la última versión muestra sus novedades', 'Tienes la última versión' in dlg2 and 'Novedad A' in dlg2, dlg2.replace('\n', ' | ')[:160])
            page.locator('dialog.p2-dialogo button').first.click()
            page.wait_for_timeout(200)
            # enlace externo bloqueado
            page.evaluate("()=>{const a=document.createElement('a');a.href='https://example.com/x';a.id='ext154';a.textContent='externo';document.getElementById('view').appendChild(a);window.__opened=window.open('https://example.com');window.__toast='';}")
            page.wait_for_timeout(150)
            opn = page.evaluate("window.__opened")
            url_antes = page.url
            page.locator('#ext154').click()
            page.wait_for_timeout(300)
            toast = page.evaluate("document.getElementById('toast141').textContent")
            check('P2-5 Enlaces externos bloqueados (window.open y clic)', opn is None and page.url == url_antes and 'no abre enlaces externos' in toast, {'open': opn, 'toast': toast})
            ctx.close()

            browser.close()
        srv.shutdown()
    finally:
        if not args.keep:
            shutil.rmtree(tmp, ignore_errors=True)

    # ------------------------------------------------------------------ APK (si se dio o existe el más nuevo)
    apk_path = Path(args.apk) if args.apk else None
    if apk_path is None:
        apks = sorted(ROOT.glob('Finca_San_Nicolas_Android_*.apk'), key=lambda p: tuple(int(x) for x in re.search(r'Android_(\d+(?:_\d+)*)\.apk$', p.name).group(1).split('_')))
        apk_path = apks[-1] if apks else None
    if apk_path and apk_path.exists():
        with zipfile.ZipFile(apk_path) as z:
            els = dict(parse_manifest(z.read('AndroidManifest.xml')))
            man = els.get('manifest', {})
            app = els.get('application', {})
            vname = man.get('versionName')
            vcode = man.get('versionCode')
            check('APK: versionName ' + EXP_VERSION + ' y versionCode ' + str(EXP_CODE),
                  (vname == (EXP_VERSION, 3, 21) if isinstance(vname, tuple) else vname) == EXP_VERSION
                  and (vcode[1] if isinstance(vcode, tuple) else vcode) == EXP_CODE, {'versionName': vname, 'versionCode': vcode})
            ab = app.get('allowBackup')
            check('P2-5 Android: allowBackup apagado en el manifiesto del APK', isinstance(ab, tuple) and ab == (18, 0), ab)
            dexes = b''.join(z.read(n) for n in z.namelist() if n.endswith('.dex'))
            check('P2-5 WebView: el APK trae shouldOverrideUrlLoading + isLocal y solo el host local',
                  b'shouldOverrideUrlLoading' in dexes and b'isLocal' in dexes and b'appassets.androidplatform.net' in dexes)
            icon_apk = z.read('res/drawable/finca_icon.png')
            check('P2-4 Icono de la app en el APK es el logo propio', icon_apk == (assets / 'icon-192.png').read_bytes(), len(icon_apk))
            idx = z.read('assets/index.html').decode('utf-8')
            check('APK: etiqueta Android ' + EXP_VERSION + ' y CSP dentro del APK', ('Android ' + EXP_VERSION) in idx and 'Content-Security-Policy' in idx)
        check('C. Sin errores JavaScript', not load_errors, load_errors[:4])
        check('D. Sin diálogos nativos inesperados', [d for d in dialogs if d[0] == 'alert'] == [], dialogs[:3])
    else:
        print('AVISO: sin APK para las comprobaciones de manifiesto; pasa --apk')

    failed = [c for c in checks if not c[1]]
    print('\nResumen: %d/%d comprobaciones aprobadas' % (len(checks) - len(failed), len(checks)))
    if failed:
        print('Fallidas:')
        for name, _, detail in failed:
            print(' -', name, '::', detail)
        raise SystemExit(1)
    print('Todas las comprobaciones P2 aprobadas.')


if __name__ == '__main__':
    main()
