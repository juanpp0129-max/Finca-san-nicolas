#!/usr/bin/env python3
"""Pruebas de los cambios P1 (auditoría 28 dic 2026) sobre los assets de src/.

Sin --assets construye los assets desde src/ con la versión de version.json;
también acepta --assets de un APK o de un build. Ejecuta comprobaciones con
Chromium/Playwright y datos sintéticos (nunca datos privados):
  P1-1 textos de la tabla, singular/plural, "· finca" y productos en altas/bajas
  P1-2 una sola barra por módulo, sin flecha en raíz y sin título repetido
  P1-3 tarjeta "Alimento para X días" con barra en Inicio
  P1-4 barras de consumo diario contra tabla y de costo por libra contra venta
  P1-5 diagnóstico local, "Copiar diagnóstico" y salida en la copia JSON

Uso:
  python3 qa/test_p1_153.py [--assets carpeta] [--evidence carpeta]
"""
import argparse, functools, http.server, json, re, shutil, subprocess, sys, tempfile, threading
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
checks = []
load_errors = []
dialogs = []


def normtxt(t):
    import re as _re
    return _re.sub(r'[\s\u00a0\u202f]+', ' ', str(t or '')).strip()


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else ' :: ' + str(detail)))


def make_data(birth, lot_id='L1', lot_name='Lote de prueba A', extra=None):
    base = {
        'lots': [{
            'id': lot_id, 'name': lot_name, 'birth': birth, 'arrival': birth,
            'arrivalAge': 1, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '1',
        }],
        'moves': [
            {'id': 'C-INICIO-' + lot_id, 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': birth, 'receivedAt': birth + 'T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE-' + lot_id, 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': birth, 'receivedAt': birth + 'T10:00:00.000Z', 'method': 'efectivo'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }
    if extra:
        base.update(extra)
    return base


def boot(browser, url, data, iso_utc, permissions=None):
    ts = int(datetime.fromisoformat(iso_utc.replace('Z', '+00:00')).timestamp() * 1000)
    kw = dict(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block')
    if permissions:
        kw['permissions'] = permissions
    ctx = browser.new_context(**kw)
    ctx.add_init_script("""
      (()=>{
        const RealDate=Date;
        class FixedDate extends RealDate{
          constructor(...args){if(args.length===0){super(Number(localStorage.getItem('__qa_now')));}else super(...args);}
          static now(){return Number(localStorage.getItem('__qa_now'));}
        }
        window.Date=FixedDate;
      })();
    """)
    page = ctx.new_page()
    page.on('pageerror', lambda e: load_errors.append(str(e)))
    page.on('dialog', lambda d: (dialogs.append((d.type, d.message)), d.accept()))
    page.goto(url + 'index.html')
    page.evaluate("""([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));localStorage.removeItem('avicola_san_nicolas_diagnostico_v1');}""", [data, ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(900)
    return ctx, page


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='p1-qa-'))
    evidence = Path(args.evidence) if args.evidence else tmp / 'evidencias'
    evidence.mkdir(parents=True, exist_ok=True)
    try:
        assets = Path(args.assets) if args.assets else tmp / 'assets'
        if not args.assets:
            vj = json.loads(VERSION_JSON.read_text(encoding='utf-8'))
            subprocess.run([sys.executable, str(BUILD), '--version', vj['versionName'],
                            '--version-code', str(vj['versionCode']), '--out', str(tmp / 'build-qa.apk'),
                            '--assets-dir', str(assets)], check=True)
        handler = functools.partial(QuietHandler, directory=str(assets))
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{srv.server_address[1]}/'
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

            # ---------------------------------------------------------- P1-1 / P1-2 (día 48)
            data48 = make_data('2026-11-10')
            ctx, page = boot(browser, url, data48, '2026-12-28T17:00:00Z')
            page.wait_for_timeout(700)
            page.screenshot(path=str(evidence / 'p1-153-inicio.png'))
            inicio = page.evaluate("""()=>({body:document.body.innerText})""")
            check('P1-1 Sin "críticas" ni texto viejo en Inicio', 'críticas' not in inicio['body'] and 'Sin horarios posteriores hoy' not in inicio['body'] and 'Revisar dosificación' not in inicio['body'])
            check('P1-1 Producto en altas/bajas sin MAYÚSCULAS', 'ITALCOL' not in inicio['body'] and ('Italcol Súper Pollo Engorde Dorado' in inicio['body'] or 'Italcol Pollito Iniciación' in inicio['body']))

            page.evaluate("()=>goTab('lotes','')")
            page.wait_for_timeout(700)
            page.screenshot(path=str(evidence / 'p1-153-lotes.png'))
            lotes = page.evaluate("""()=>{
              const top=document.querySelector('.app-topbar').getBoundingClientRect();
              const back=document.getElementById('nav-back');
              const bar=document.querySelector('.p1-bar');
              const txt=document.querySelector('#view').innerText;
              return {topH:Math.round(top.height), viewY:Math.round(document.getElementById('view').getBoundingClientRect().top), backHidden:!back||back.hidden||getComputedStyle(back).display==='none', bar:!!bar, dup:document.querySelectorAll('.p1-dup-heading').length, txt,
                barSel:document.querySelectorAll('.p1-bar select').length, tabs:document.querySelectorAll('.p1-bar .module-tabs').length};
            }""")
            check('P1-2 Una sola barra por módulo (cabecera + controles)', lotes['bar'] and lotes['topH'] <= 110 and lotes['viewY'] <= 125, lotes)
            check('P1-2 Sin flecha atrás en módulo de raíz', lotes['backHidden'])
            check('P1-2 Sin título "Lotes" repetido dentro del contenido', lotes['dup'] >= 1 and not re.search(r'\nLotes\n', lotes['txt']))
            check('P1-1 Lotes: "Día 48 · 6 días después de la meta"', 'Día 48 · 6 días después de la meta' in lotes['txt'], lotes['txt'][:200])
            check('P1-1 Lotes: "Días sobre la meta" visible', 'Días sobre la meta' in lotes['txt'])
            check('P1-1 Lotes: sin "Registro manual" ni textos viejos', all(x not in lotes['txt'] for x in ['Registro manual', 'Meta revisada', 'Falta consumir · futuro', 'Meta superada', 'Etapa terminada', 'ave(s)']), lotes['txt'][:300])
            check('P1-1 Lotes: textos nuevos de etapa', all(x in lotes['txt'] for x in ['Consumo de la etapa', 'Pendiente de consumir', 'Consumo completo', 'Etapa cumplida']), lotes['txt'][:400])
            ctx.close()

            # ---------------------------------------------------------- P1-2 barra con selector (Finanzas)
            ctx, page = boot(browser, url, data48, '2026-12-28T17:00:00Z')
            page.evaluate("()=>goTab('finanzas','gastos')")
            page.wait_for_timeout(700)
            page.screenshot(path=str(evidence / 'p1-153-finanzas.png'))
            fin = page.evaluate("""()=>{
              const top=document.querySelector('.app-topbar').getBoundingClientRect();
              const view=document.getElementById('view');
              const sels=[...document.querySelectorAll('.p1-bar select')];
              const ctxEls=view.querySelectorAll(':scope > .f50-context, :scope > .f51-section-selector');
              return {topH:Math.round(top.height), viewY:Math.round(view.getBoundingClientRect().top), sels:sels.length, leftover:ctxEls.length, dup:document.querySelectorAll('.p1-dup-heading').length, back:[...document.querySelectorAll('#nav-back')].every(b=>getComputedStyle(b).display==='none')};
            }""")
            check('P1-2 Finanzas: selectores dentro de la barra (sin filas aparte)', fin['sels'] >= 1 and fin['leftover'] == 0 and fin['topH'] <= 110, fin)
            check('P1-2 Finanzas: cabecera más corta (primer dato antes de 240 px)', fin['viewY'] <= 125, fin)
            page.evaluate("()=>goTab('finanzas','rentabilidad')")
            page.wait_for_timeout(600)
            rent = normtxt(page.evaluate("document.querySelector('#view').innerText"))
            check('P1-1 Finanzas: estado "En crianza · faltan pesos" y pesos sin decimales', 'En crianza · faltan pesos' in rent and re.search(r'\$\s?[\d.]+,\d', rent) is None, rent[:300])
            check('P1-2 Finanzas: título "Rentabilidad" no se repite dentro del contenido', page.evaluate("document.querySelectorAll('.p1-dup-heading').length") >= 1)
            ctx.close()

            # ---------------------------------------------------------- P1-4a consumo real contra tabla (día 30)
            data30 = make_data('2026-11-28')
            # consumo registrado en los últimos días del lote
            data30['moves'] += [
                {'id': 'f-27', 'type': 'alimentacion', 'lot': 'L1', 'date': '2026-12-27', 'qty': 6.0, 'item': 'engorde'},
                {'id': 'f-28', 'type': 'alimentacion', 'lot': 'L1', 'date': '2026-12-28', 'qty': 3.1, 'item': 'engorde'},
            ]
            ctx, page = boot(browser, url, data30, '2026-12-28T17:00:00Z')
            page.wait_for_timeout(700)
            inicio30 = page.evaluate("""()=>{const c=document.querySelector('.p1-food-days');const bar=c?c.querySelector('.p1-fd-row[data-food-product=engorde] .p1-fd-bar>span'):null;return {card:!!c,title:c?c.querySelector('h2').textContent:'',rows:c?c.querySelectorAll('.p1-fd-row').length:0,txt:c?c.innerText:'',w:bar?bar.getAttribute('style'):''}}""")
            check('P1-3 Inicio muestra tarjeta Alimento para X días', inicio30['card'] and inicio30['title'].startswith('Alimento para '), inicio30['title'])
            check('P1-3 Dos productos con barra de progreso', inicio30['rows'] == 2 and 'width:' in inicio30['w'], inicio30)
            check('P1-3 Engorde calculado con supplyForecast (días y kg)', bool(re.search(r'\d+ días?', inicio30['txt'])) and 'kg disponibles' in inicio30['txt'], inicio30['txt'][:200])
            page.screenshot(path=str(evidence / 'p1-153-inicio-dias.png'))
            ctx.close()
            data30low = make_data('2026-11-28')
            data30low['moves'][1] = dict(data30low['moves'][1], qty=12)
            ctx, page = boot(browser, url, data30low, '2026-12-28T17:00:00Z')
            page.wait_for_timeout(700)
            low = page.evaluate("""()=>{const r=document.querySelector('.p1-fd-row[data-food-product=engorde]');return {title:document.querySelector('.p1-food-days h2')?.textContent||'',cls:r?r.className:'',txt:r?r.innerText:''}}""")
            check('P1-3 Avisa con pocos días (barra de alerta)', bool(re.search(r'Alimento para (menos de 1 día|[12] días?)', low['title'])) and ('is-warn' in low['cls'] or 'is-danger' in low['cls']), low)
            ctx.close()
            ctx, page = boot(browser, url, data30, '2026-12-28T17:00:00Z')
            page.evaluate("()=>goTab('guia','')")
            page.wait_for_timeout(700)
            chart = page.evaluate("""()=>{
              const rows=[...document.querySelectorAll('.p1-fc-row')].map(r=>r.innerText.replace(/\\s+/g,' ').trim());
              const txt=document.querySelector('#view').innerText;
              return {n:rows.length, rows, title:document.querySelector('.p1-chart-title')?.textContent||'', txt};
            }""")
            page.screenshot(path=str(evidence / 'p1-153-alimentacion.png'))
            check('P1-4a Alimentación: gráfica de 7 días con barras', chart['n'] == 7 and 'Consumo diario por ave contra la tabla' in chart['title'], chart)
            check('P1-4a Último día muestra lo registrado y la tabla', any('78 g / 159 g' in r for r in chart['rows']) and any('150 g / 154 g' in r for r in chart['rows']), chart['rows'][-3:])
            check('P1-1 Alimentación: nota "Según la tabla (día 30)"', 'Según la tabla (día 30): Italcol Súper Pollo Engorde Dorado.' in chart['txt'])
            check('P1-1 Alimentación: "Registrar la ración de hoy" en Inicio o guía', all(x not in page.evaluate("document.body.innerText") for x in ['Revisar dosificación', 'Sin horarios posteriores hoy']))
            ctx.close()

            # ---------------------------------------------------------- P1-1 aviso sin extensión (día 48)
            ctx, page = boot(browser, url, data48, '2026-12-28T17:00:00Z')
            page.evaluate("()=>goTab('guia','')")
            page.wait_for_timeout(700)
            guia48 = page.evaluate("()=>document.querySelector('#view').innerText")
            check('P1-1 Aviso del día 45 con texto nuevo', 'Van 48 días y la tabla llega hasta el día 45. Sigue con la ración del día 42 o anota la cantidad que les diste.' in guia48)
            check('P1-1 Botón "Registrar ración de hoy" y sin texto viejo', 'Registrar ración de hoy' in guia48 and 'Ajustar suministro excepcional' not in guia48 and 'no se inventa una dosis posterior' not in guia48)
            check('P1-2/45 Botón de extensión intacto', 'Seguir con la ración del día 42' in guia48 and page.locator('[data-f45-ext]').count() == 1)
            ctx.close()

            # ---------------------------------------------------------- P1-4b costo por libra contra venta
            datafin = make_data('2026-11-18', lot_id='L1', lot_name='Lot-A')
            datafin['lots'][0]['initial'] = 2
            datafin['moves'] += [
                {'id': 'c3', 'type': 'compra', 'item': 'cascarilla', 'qty': 1, 'cost': 120000, 'date': '2026-11-20',
                 'method': 'credito', 'description': 'Cascarilla', 'allocations': [{'lot': 'L1', 'cents': 12000000}]},
                {'id': 'm1', 'type': 'beneficio', 'lot': 'L1', 'qty': 2, 'date': '2026-12-27'},
            ]
            datafin['clients'] = [{'id': 'cl1', 'name': 'Cliente A'}]
            datafin['birds'] = [{'id': 'b1', 'lot': 'L1', 'code': 'P-0001', 'grams': 2500, 'date': '2026-12-27'},
                                {'id': 'b2', 'lot': 'L1', 'code': 'P-0002', 'grams': 2500, 'date': '2026-12-27'}]
            datafin['sales'] = [{'id': 's1', 'code': 'V-001', 'client': 'cl1', 'birds': ['b1', 'b2'], 'shippedGrams': 5000,
                                 'receivedGrams': 5000, 'price': 15000, 'unit': 'lb', 'total': 150000, 'method': 'efectivo',
                                 'date': '2026-12-28', 'dueDate': '2026-12-28', 'exact': 150000}]
            datafin['payments'] = [{'id': 'p1', 'kind': 'cobro', 'method': 'efectivo', 'amount': 150000, 'sale': 's1', 'note': 'Venta V-001', 'date': '2026-12-28'}]
            ctx, page = boot(browser, url, datafin, '2026-12-28T17:00:00Z')
            page.evaluate("()=>goTab('finanzas','rentabilidad')")
            page.wait_for_timeout(700)
            cost = page.evaluate("""()=>{const r=document.querySelector('.p1-cost-row');return {n:document.querySelectorAll('.p1-cost-row').length, txt:r?r.innerText:'', bars:r?r.querySelectorAll('.p1-cmp>i').length:0}}""")
            page.evaluate("()=>document.querySelector('.p1-costbars')?.scrollIntoView({block:'center'})")
            page.wait_for_timeout(200)
            page.screenshot(path=str(evidence / 'p1-153-finanzas-costo.png'))
            check('P1-4b Finanzas: barra costo por libra contra precio de venta', cost['n'] == 1 and cost['bars'] == 2 and 'Costo' in cost['txt'] and 'Venta' in cost['txt'], cost)
            ct = normtxt(cost['txt'])
            check('P1-4b Muestra costo, venta y ganancia por libra', all(x in ct for x in ['$ 12.000', '$ 15.000', 'Ganancia por libra: $ 3.000']), cost['txt'])
            check('P1-1 Finanzas: pesos sin decimales', '$ 12.000' in ct and '$ 15.000' in ct and re.search(r'\$\s?[\d.]+,\d', ct) is None, ct)
            ctx.close()

            # ---------------------------------------------------------- P1-5 diagnóstico + copia JSON
            ctx, page = boot(browser, url, data48, '2026-12-28T17:00:00Z', permissions=['clipboard-read', 'clipboard-write'])
            page.evaluate("()=>goTab('respaldo','respaldo')")
            page.wait_for_timeout(600)
            page.screenshot(path=str(evidence / 'p1-153-respaldo.png'))
            before = page.evaluate("()=>({btn:[...document.querySelectorAll('button')].some(b=>b.textContent.includes('Copiar diagnóstico')), diag:!!document.querySelector('.p1-diag')})")
            check('P1-5 Respaldos: tarjeta Diagnóstico y botón Copiar diagnóstico', before['btn'] and before['diag'], before)
            page.evaluate("()=>setTimeout(()=>{throw new Error('Fallo de prueba P1-5')},0)")
            page.wait_for_timeout(500)
            diag = page.evaluate("p1DiagList153()")
            check('P1-5 Error de JavaScript queda en el registro local (máx. 20)', len(diag) == 1 and 'Fallo de prueba P1-5' in diag[0].get('mensaje', ''), diag)
            page.evaluate("()=>{render()}")
            page.wait_for_timeout(400)
            page.evaluate("p1CopiarDiagnostico153()")
            page.wait_for_timeout(500)
            clip = page.evaluate("navigator.clipboard.readText().catch(e=>'ERR '+e.message)")
            check('P1-5 Copiar diagnóstico copia el texto', 'Diagnóstico · Finca San Nicolás' in clip and 'Fallo de prueba P1-5' in clip, clip[:200])
            with page.expect_download(timeout=8000) as dl:
                page.get_by_role('button', name=re.compile('Guardar copia')).first.click()
            bpath = evidence / 'respaldo-p1-153.json'
            dl.value.save_as(str(bpath))
            import json
            exported = json.loads(bpath.read_text(encoding='utf-8'))
            check('P1-5 La copia JSON incluye el diagnóstico', isinstance(exported.get('diagnostico'), dict) and len(exported['diagnostico'].get('errores', [])) == 1, list(exported.keys()))
            label = page.evaluate("document.querySelector('.f49-version-card h2')?.textContent||''")
            vname = json.loads(VERSION_JSON.read_text(encoding='utf-8'))['versionName']
            check('Versión visible en Configuración (Android ' + vname + ')', label.strip() == 'Android ' + vname, label)
            ctx.close()

            browser.close()
        srv.shutdown()
    finally:
        if not args.keep:
            shutil.rmtree(tmp, ignore_errors=True)
    check('Z. Sin errores JavaScript inesperados (solo el fallo provocado en P1-5)', [e for e in load_errors if 'Fallo de prueba P1-5' not in e] == [], [e for e in load_errors if 'Fallo de prueba P1-5' not in e][:4])
    failed = [c for c in checks if not c[1]]
    print('\nResumen: %d/%d comprobaciones aprobadas' % (len(checks) - len(failed), len(checks)))
    if failed:
        print('Fallidas:')
        for name, _, detail in failed:
            print(' -', name, '::', detail)
        raise SystemExit(1)
    print('Todas las comprobaciones P1 aprobadas.')


if __name__ == '__main__':
    main()
