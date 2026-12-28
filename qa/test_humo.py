#!/usr/bin/env python3
"""Test de humo único y estable de Finca San Nicolás (P1-5).

No usa SHA, run-id ni versión fijos: toma el APK más reciente de la raíz del repositorio
(o --assets una carpeta de assets), lo sirve en local y recorre la app con Chromium/Playwright
a 390x844 con datos sintéticos (nunca datos privados).

Comprueba:
  1. Abre los 12 módulos sin errores JavaScript y sin desborde horizontal.
  2. Guarda un registro real (mortalidad por el formulario) y lo relee tras recargar.
  3. Exporta la copia JSON (con diagnóstico) y la reimporta tras cambiar los datos.
  4. La pantalla de Respaldos muestra el diagnóstico y el botón "Copiar diagnóstico".

Uso:
  python3 qa/test_humo.py [--apk Finca_San_Nicolas_Android_X_Y_Z.apk] [--assets carpeta]
                          [--evidence carpeta] [--chrome /usr/bin/google-chrome]
"""
import argparse, functools, hashlib, http.server, json, re, shutil, sys, tempfile, threading, zipfile
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

ROOT = Path(__file__).resolve().parents[1]
CHROME = '/usr/bin/google-chrome'
KEY = 'avicola_san_nicolas_v1'
MODULES = ['inicio', 'lotes', 'guia', 'ambiente', 'consumos', 'inventario', 'beneficio', 'ventas', 'clientes', 'finanzas', 'tratamientos', 'respaldo']
checks = []
load_errors = []
dialogs = []


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else ' :: ' + str(detail)))


def latest_apk():
    files = list(ROOT.glob('Finca_San_Nicolas_Android_*.apk'))

    def ver(p):
        m = re.search(r'Android_(\d+(?:_\d+)*)\.apk$', p.name)
        return tuple(int(x) for x in m.group(1).split('_')) if m else (0,)

    return max(files, key=ver) if files else None


def extract_assets(apk: Path, out: Path):
    out.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(apk) as z:
        assert z.testzip() is None, 'APK dañado'
        for name in z.namelist():
            if name.startswith('assets/'):
                rel = name[len('assets/'):]
                if not rel or rel.endswith('/'):
                    continue
                dest = out / rel
                dest.parent.mkdir(parents=True, exist_ok=True)
                dest.write_bytes(z.read(name))
    assert (out / 'index.html').is_file(), 'El APK no trae assets/index.html'


def bogota_today():
    return datetime.now(ZoneInfo('America/Bogota')).date()


def iso(d):
    return d.isoformat()


def seed_data():
    today = bogota_today()
    birth = today - timedelta(days=20)
    arrival = birth + timedelta(days=2)
    return {
        'lots': [{
            'id': 'humo-lote-1', 'name': 'Lote humo', 'birth': iso(birth), 'arrival': iso(arrival),
            'arrivalAge': 2, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '1',
        }],
        'moves': [
            {'id': 'humo-buy-inicio', 'type': 'compra', 'item': 'inicio', 'qty': 200, 'cost': 300000,
             'date': iso(arrival), 'receivedAt': iso(arrival) + 'T12:00:00.000Z', 'method': 'credito'},
            {'id': 'humo-buy-engorde', 'type': 'compra', 'item': 'engorde', 'qty': 300, 'cost': 450000,
             'date': iso(arrival), 'receivedAt': iso(arrival) + 'T12:00:00.000Z', 'method': 'credito'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def run(url: str, evidence: Path):
    evidence.mkdir(parents=True, exist_ok=True)
    data = seed_data()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])
        ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block')
        page = ctx.new_page()
        page.on('pageerror', lambda e: load_errors.append(str(e)))
        page.on('dialog', lambda d: (dialogs.append((d.type, d.message)), d.accept()))
        page.goto(url + 'index.html')
        page.evaluate("""([d,k])=>{localStorage.setItem(k,JSON.stringify(d));localStorage.removeItem('avicola_san_nicolas_diagnostico_v1');}""", [data, KEY])
        page.reload()
        page.wait_for_selector('#view .dash-shell', timeout=20000)
        page.wait_for_timeout(900)

        # 1) Abrir los 12 módulos
        opened = 0
        overflow = []
        for pg in MODULES:
            page.evaluate("(pg)=>goTab(pg,'')", pg)
            page.wait_for_timeout(450)
            info = page.evaluate("""()=>({page:document.body.dataset.page, text:(document.querySelector('#view')?.innerText||'').trim().length, sw:document.documentElement.scrollWidth, w:window.innerWidth})""")
            if info['page'] == pg and info['text'] > 10:
                opened += 1
            if info['sw'] > info['w'] + 1:
                overflow.append((pg, info['sw'], info['w']))
            if pg in ('inicio', 'lotes', 'guia', 'finanzas'):
                page.screenshot(path=str(evidence / ('humo-' + pg + '.png')))
        check('1. Los 12 módulos abren con contenido', opened == len(MODULES), f'{opened}/{len(MODULES)}')
        check('2. Sin desborde horizontal a 390 px', not overflow, overflow)

        # 2) Guardar y releer: registrar una mortalidad con el formulario de Lotes
        page.evaluate("()=>goTab('lotes','mortalidad')")
        page.wait_for_timeout(500)
        form = page.locator('form[data-action="muerte"]').first
        check('3. Formulario de mortalidad disponible en Lotes', form.count() == 1)
        if form.count() != 1:
            raise SystemExit('sin formulario de mortalidad')
        form.locator('select[name="lot"]').select_option('humo-lote-1')
        form.locator('input[name="qty"]').fill('1')
        form.locator('button[type="submit"], button').first.click()
        page.wait_for_timeout(700)
        saved = page.evaluate("""()=>({moves:db.moves.filter(m=>m.type==='muerte').length, alive:alive(db.lots[0]), stored:JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')||'{}').moves?.filter(m=>m.type==='muerte').length})""")
        check('4. Guardado: mortalidad registrada y persistida', saved.get('moves') == 1 and saved.get('alive') == 39 and saved.get('stored') == 1, saved)
        page.reload()
        page.wait_for_selector('#view .dash-shell', timeout=20000)
        page.wait_for_timeout(900)
        reread = page.evaluate("""()=>({moves:db.moves.filter(m=>m.type==='muerte').length, alive:alive(db.lots[0])})""")
        check('5. Relectura tras recargar conserva el registro', reread.get('moves') == 1 and reread.get('alive') == 39, reread)

        # 3) Exportar la copia JSON
        page.evaluate("()=>goTab('respaldo','respaldo')")
        page.wait_for_timeout(600)
        has_diag = page.evaluate("""()=>({btn:[...document.querySelectorAll('.p1-diag button')].some(b=>/Copiar diagnóstico/.test(b.textContent)), fn:typeof p1CopiarDiagnostico153==='function'})""")
        check('6. Respaldos muestra Diagnóstico y el botón Copiar diagnóstico', has_diag.get('btn') and has_diag.get('fn'), has_diag)
        with page.expect_download(timeout=10000) as dl:
            page.get_by_role('button', name=re.compile('Guardar copia')).first.click()
        backup_path = evidence / 'copia-humo.json'
        dl.value.save_as(str(backup_path))
        backup = json.loads(backup_path.read_text(encoding='utf-8'))
        check('7. Copia exportada con datos y diagnóstico', backup.get('format') == 'avicola_v3' and len(backup.get('data', {}).get('lots', [])) == 1 and isinstance(backup.get('diagnostico'), dict) and isinstance(backup['diagnostico'].get('errores'), list), list(backup.keys()))

        # 4) Cambiar los datos y reimportar la copia
        page.evaluate("()=>goTab('lotes','mortalidad')")
        page.wait_for_timeout(500)
        form = page.locator('form[data-action="muerte"]').first
        form.locator('select[name="lot"]').select_option('humo-lote-1')
        form.locator('input[name="qty"]').fill('1')
        form.locator('button[type="submit"], button').first.click()
        page.wait_for_timeout(700)
        changed = page.evaluate("()=>db.moves.filter(m=>m.type==='muerte').length")
        check('8. Cambio posterior a la copia registrado (2 muertes)', changed == 2, changed)
        page.evaluate("()=>goTab('respaldo','respaldo')")
        page.wait_for_timeout(600)
        page.set_input_files('#restore-json', str(backup_path))
        page.wait_for_selector('dialog.p2-dialogo[open]', timeout=5000)
        hoja = page.locator('dialog.p2-dialogo[open]').inner_text()
        assert '¿Reemplazar todos los datos?' in hoja and 'Sí, continuar' in hoja, hoja
        page.locator('dialog.p2-dialogo[open] button:has-text("Sí, continuar")').click()
        page.wait_for_timeout(1400)
        restored = page.evaluate("""()=>({moves:db.moves.filter(m=>m.type==='muerte').length, alive:alive(db.lots[0]), stored:JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')||'{}').moves?.filter(m=>m.type==='muerte').length})""")
        check('9. Importar la copia restaura el estado exportado', restored.get('moves') == 1 and restored.get('alive') == 39 and restored.get('stored') == 1, restored)

        browser.close()

    check('10. Cero errores JavaScript en todo el recorrido', not load_errors, load_errors[:5])
    unexpected = [d for d in dialogs if not ('Restauración completada' in d[1] or 'Revisar restauración' in d[1] or 'La copia contiene menos' in d[1])]
    check('11. Sin alertas inesperadas', not unexpected, unexpected[:3])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--apk', default='')
    ap.add_argument('--assets', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='humo-finca-'))
    evidence = Path(args.evidence) if args.evidence else tmp / 'evidencias'
    try:
        assets = Path(args.assets) if args.assets else tmp / 'assets'
        apk = Path(args.apk) if args.apk else latest_apk()
        if not args.assets:
            if not apk or not apk.exists():
                raise SystemExit('No hay APK en la raíz del repositorio (Finca_San_Nicolas_Android_*.apk)')
            print('APK:', apk.name, hashlib.sha256(apk.read_bytes()).hexdigest())
            extract_assets(apk, assets)
        handler = functools.partial(QuietHandler, directory=str(assets))
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        port = srv.server_address[1]
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        print('Evidencias:', evidence)
        try:
            run(f'http://127.0.0.1:{port}/', evidence)
        finally:
            srv.shutdown()
    finally:
        if not args.keep and not args.evidence:
            shutil.rmtree(tmp, ignore_errors=True)
    failed = [c for c in checks if not c[1]]
    print('\nResumen: %d/%d comprobaciones aprobadas' % (len(checks) - len(failed), len(checks)))
    if failed:
        print('Fallidas:')
        for name, _, detail in failed:
            print(' -', name, '::', detail)
        raise SystemExit(1)
    print('Humo OK: la app abre, guarda, relee, exporta e importa sin errores JavaScript.')


if __name__ == '__main__':
    main()
