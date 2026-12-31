#!/usr/bin/env python3
"""Pruebas del arreglo de sincronización con Drive (rama codex/fix-drive-sync).

Sin --assets construye los assets desde src/ y corre en Chromium/Playwright con
un puente FincaAndroid falso y datos sintéticos (nunca datos privados).

Comprueba:
  1. Al abrir la app con Drive conectado, inicializado y sin conflicto se reenvía
     la copia automáticamente aunque no haya registros nuevos (la 1.57.0 no lo
     hacía: solo enviaba tras guardar o al recuperar la conexión).
  2. Al guardar una ración se envía a Drive (syncDriveData) y, unos segundos
     después, la app lee el archivo de Drive y confirma que quedó la misma copia
     («Última copia confirmada en Drive»).
  3. Si el archivo de Drive NO quedó actualizado, la tarjeta «Sincronización con
     Drive» lo dice en claro.
  4. Con conflicto pendiente no se reenvía nada solo y la tarjeta muestra el
     aviso de cambios pendientes.
  5. Sin conexión, la tarjeta ofrece «Conectar Drive» y «Elegir el archivo que ya
     está en Drive»; elegir el archivo existente (reparación) deja el archivo
     conectado con los registros del celular tras confirmar.
  6. «Desconectar» pide confirmación: cancelar deja la conexión como estaba.
  7. Al volver del segundo plano (visibilitychange) se reenvía la copia.
  8. El código conserva las funciones que usan las otras suites y no se añadió
     ningún confirm nativo ni se reintrodujo recover148.

Uso:
  python3 qa/test_fix_drive_sync.py [--assets carpeta]
"""
import argparse, functools, http.server, json, shutil, socketserver, subprocess, sys, tempfile, threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'build' / 'build_apk.py'
VERSION_JSON = ROOT / 'version.json'
CHROME = '/usr/bin/google-chrome'
NOW_UTC = '2026-12-20T22:00:00Z'   # 5:00 p. m. en Bogotá
checks = []


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else (' :: ' + str(detail))))


def make_data(quiet=False):
    arrival_time = '16:50' if quiet else '05:00'
    day = '2026-12-20' if quiet else '2026-12-19'
    return {
        'lots': [{
            'id': 'L1', 'name': 'Lote de prueba A', 'birth': day, 'arrival': day,
            'arrivalAge': 0, 'arrivalTime': arrival_time, 'initial': 40, 'target': 42, 'corral': '1'
        }],
        'moves': [
            {'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': day, 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': day, 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


CLOCK = """
(()=>{
 const RealDate=Date;
 class FixedDate extends RealDate{
  constructor(...args){if(args.length===0){super(Number(localStorage.getItem('__qa_now')));}else super(...args);}
  static now(){return Number(localStorage.getItem('__qa_now'));}
 }
 window.Date=FixedDate;
})();
"""

BRIDGE = """
window.__calls=[];window.__bridge=__CFG__;
window.FincaAndroid={
 isDriveSyncConnected:()=>window.__bridge.connected,
 hasDriveSyncConflict:()=>window.__bridge.conflict,
 isDriveSyncInitialized:()=>window.__bridge.initialized,
 syncDriveData:(j)=>{window.__calls.push({n:'syncDriveData',len:(j||'').length});window.__lastPayload=j;if(window.__bridge.writeMode!=='stale')window.__bridge.file=j;},
 connectDriveSync:(j)=>{window.__calls.push({n:'connectDriveSync',len:(j||'').length});window.__bridge.connected=true;window.__bridge.initialized=true;window.__bridge.file=j;},
 disconnectDriveSync:()=>{window.__calls.push({n:'disconnectDriveSync'});window.__bridge.connected=false;},
 keepLocalDriveSync:(j)=>{window.__calls.push({n:'keepLocalDriveSync',len:(j||'').length});window.__bridge.connected=true;window.__bridge.conflict=false;window.__bridge.initialized=true;window.__bridge.file=j;},
 acknowledgeDriveSync:()=>{window.__calls.push({n:'acknowledgeDriveSync'});},
 readDriveSyncAsync:(id)=>{window.__calls.push({n:'readDriveSyncAsync'});setTimeout(()=>{if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,(window.__bridge.file||''),(window.__bridge.readError||''));},30);},
 repairDriveSyncAsync:(id)=>{window.__calls.push({n:'repairDriveSyncAsync'});setTimeout(()=>{if(window.__bridge.pickOk){window.__bridge.connected=true;window.__bridge.initialized=true;}if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,window.__bridge.pickOk?(window.__bridge.file||''):'',window.__bridge.pickOk?'':'No se seleccionó el archivo de Drive.');},30);},
 exportFile:(a,b,c)=>{window.__calls.push({n:'exportFile',file:a,len:(c||'').length});},
 setHomeIcon:()=>{}, update:()=>{}, print:()=>{}, readThermometer:()=>{}
};
window.__errs=[]; window.addEventListener('error',e=>window.__errs.push(String(e.message)));window.addEventListener('unhandledrejection',e=>window.__errs.push('rejection:'+String(e.reason&&e.reason.message||e.reason)));
"""


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def names(page):
    return page.evaluate("window.__calls.map(c=>c.n)")


def reset_calls(page):
    page.evaluate("window.__calls.length=0")


def save_ration(page):
    """Guarda una ración por el formulario real (Consumos → Alimentación)."""
    page.evaluate("goForm('consumos','alimentacion')")
    page.wait_for_timeout(500)
    page.select_option("select[name=lot]", 'L1')
    page.select_option("select[name=item]", 'inicio')
    page.select_option("select[name=slotHour]", '6')
    page.fill("input[name=foodKg]", '0')
    page.fill("input[name=foodG]", '300')
    page.wait_for_timeout(150)
    page.evaluate("document.querySelector('form[data-action=alimentacion] button').click()")
    page.wait_for_timeout(500)
    for _ in range(3):
        c = page.locator("dialog[open] button:has-text('Sí, continuar'), dialog[open] button:has-text('Confirmar')")
        if c.count():
            c.first.click()
            page.wait_for_timeout(300)
    page.wait_for_timeout(2200)


def new_page(browser, url, cfg, data):
    full = dict({'connected': True, 'conflict': False, 'initialized': True, 'file': None,
                 'writeMode': 'ok', 'readError': '', 'pickOk': False})
    full.update(cfg)
    ts = int(__import__('datetime').datetime.fromisoformat(NOW_UTC.replace('Z', '+00:00')).timestamp() * 1000)
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block')
    ctx.add_init_script(CLOCK)
    ctx.add_init_script(BRIDGE.replace('__CFG__', json.dumps(full)))
    page = ctx.new_page()
    page._errs = []
    page.on('pageerror', lambda e: page._errs.append(str(e)))
    page.on('dialog', lambda d: (page._errs.append('dialog:'+d.type+':'+d.message[:120]), d.accept()))
    page.goto(url + 'index.html')
    page.evaluate("([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));}", [data, ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(1200)
    return ctx, page


def card_text(page):
    page.evaluate("go('respaldo')")
    page.wait_for_timeout(500)
    return page.evaluate("(document.querySelector('#view')?.innerText||'')")


def state(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1_drivesync')||'null')")


def run(url):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # 1. Al abrir, con Drive conectado y sin registros nuevos, se reenvía la copia
        ctx, page = new_page(browser, url, {}, make_data(quiet=True))
        page.wait_for_timeout(800)
        calls = names(page)
        check('1.1 Al abrir la app se envía la copia a Drive (syncDriveData)', calls.count('syncDriveData') >= 1, calls)
        payload = page.evaluate("window.__lastPayload||''")
        check('1.2 El envío lleva los datos de la finca', '"format":"avicola_v3"' in payload and '"lots"' in payload, payload[:120])
        page.wait_for_timeout(3700)
        check('1.3 Tras enviar, la app lee el archivo de Drive para comprobarlo',
              'readDriveSyncAsync' in names(page), names(page))
        card = card_text(page)
        check('1.4 La tarjeta confirma la última copia en Drive', 'Última copia confirmada en Drive' in card, card[:300])
        st = state(page)
        check('1.5 El estado guardado de la sincronización es correcto', bool(st and st.get('ok')), st)
        check('1.6 Sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        # 2. Al guardar una ración se envía y se confirma
        ctx, page = new_page(browser, url, {}, make_data())
        page.wait_for_timeout(400)
        reset_calls(page)
        save_ration(page)
        check('2.1 Al guardar una ración se llama a syncDriveData', 'syncDriveData' in names(page), names(page))
        page.wait_for_timeout(3700)
        check('2.2 La comprobación posterior lee el archivo de Drive',
              'readDriveSyncAsync' in names(page), names(page))
        card = card_text(page)
        check('2.3 La tarjeta muestra la última copia confirmada', 'Última copia confirmada en Drive' in card, card[:300])
        ctx.close()

        # 3. Si el archivo de Drive no quedó actualizado, la tarjeta lo dice
        ctx, page = new_page(browser, url, {'writeMode': 'stale',
                                            'file': '{"format":"avicola_v3","exportedAt":"2026-12-26T11:37:58.585Z","data":{"lots":[{"id":"OTRO"}]}}'},
                              make_data())
        page.wait_for_timeout(400)
        reset_calls(page)
        save_ration(page)
        page.wait_for_timeout(3700)
        card = card_text(page)
        check('3.1 Aviso claro cuando la última actualización no llegó a Drive',
              'La última actualización no llegó al archivo de Drive' in card, card[:300])
        st = state(page)
        check('3.2 El estado guardado marca la falla', bool(st and st.get('ok') is False and st.get('reason') == 'sinCambios'), st)
        check('3.3 La tarjeta conserva las acciones de corrección',
              'Actualizar datos desde Drive' in card and 'Reenviar copia y comprobar' in card, card[:300])
        ctx.close()

        # 4. Con conflicto pendiente no se reenvía nada solo y se muestra el aviso
        ctx, page = new_page(browser, url, {'conflict': True}, make_data(quiet=True))
        page.wait_for_timeout(800)
        calls = names(page)
        check('4.1 Con conflicto no se reenvía la copia', 'syncDriveData' not in calls, calls)
        check('4.2 Con conflicto no se lee ni se da por buena la copia', 'readDriveSyncAsync' not in calls, calls)
        card = card_text(page)
        check('4.3 La tarjeta avisa cambios pendientes', 'Drive tiene cambios pendientes' in card, card[:300])
        check('4.4 Ofrece conservar los datos del celular', 'Conservar datos del celular' in card, card[:300])
        ctx.close()

        # 5. Desconectado: elegir el archivo que ya está en Drive
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False, 'pickOk': True,
                                            'file': '{"format":"avicola_v3","exportedAt":"2026-12-26T11:37:58.585Z","data":{}}'},
                              make_data(quiet=True))
        card = card_text(page)
        check('5.1 Sin conexión ofrece Conectar Drive', 'Conectar Drive' in card, card[:300])
        check('5.2 Sin conexión ofrece elegir el archivo que ya está en Drive',
              'Elegir el archivo que ya está en Drive' in card, card[:300])
        page.get_by_role("button", name="Elegir el archivo que ya está en Drive").click()
        page.wait_for_timeout(700)
        check('5.3 Al elegir se abre la selección de archivo (repairDriveSyncAsync)',
              'repairDriveSyncAsync' in names(page), names(page))
        dlg = page.locator("dialog[open]")
        check('5.4 Pide confirmación antes de reemplazar el archivo', dlg.count() == 1, dlg.count())
        if dlg.count():
            dlg.locator("button:has-text('Sí, continuar')").first.click()
        page.wait_for_timeout(600)
        check('5.5 Tras confirmar se escribe la copia del celular en el archivo (keepLocalDriveSync)',
              'keepLocalDriveSync' in names(page), names(page))
        page.wait_for_timeout(3900)
        st = state(page)
        check('5.6 Queda confirmada la copia en Drive', bool(st and st.get('ok')), st)
        ctx.close()

        # 6. Desconectar pide confirmación
        ctx, page = new_page(browser, url, {}, make_data(quiet=True))
        page.wait_for_timeout(800)
        card_text(page)
        reset_calls(page)
        page.get_by_role("button", name="Desconectar").click()
        page.wait_for_timeout(500)
        dlg = page.locator("dialog[open]")
        check('6.1 Desconectar pide confirmación', dlg.count() == 1, dlg.count())
        if dlg.count():
            dlg.locator("button:has-text('Cancelar')").first.click()
        page.wait_for_timeout(400)
        check('6.2 Cancelar no desconecta', 'disconnectDriveSync' not in names(page), names(page))
        ctx.close()

        # 7. Volver del segundo plano reenvía la copia
        ctx, page = new_page(browser, url, {}, make_data(quiet=True))
        page.wait_for_timeout(800)
        reset_calls(page)
        page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>'visible'});document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(1900)
        check('7.1 Volver del segundo plano reenvía la copia', 'syncDriveData' in names(page), names(page))
        ctx.close()

        browser.close()


def static_checks(assets_text):
    check('8.1 No se añadió confirm nativo (solo el de salir con Atrás)',
          assets_text.count('confirm(') == 1, assets_text.count('confirm('))
    for fn in ['function applyDriveSync()', 'function driveSyncCard()', 'function readDriveSyncAsync146(',
               'function keepLocalDriveData()', 'function queueDriveSync(']:
        check('8.2 Conserva ' + fn, fn in assets_text)
    check('8.3 No se reintroduce recover148',
          'recover148' not in assets_text and 'fingerprint148' not in assets_text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    args = ap.parse_args()
    tmp = None
    if args.assets:
        assets = Path(args.assets)
    else:
        tmp = Path(tempfile.mkdtemp(prefix='finca-fix-drive-'))
        version = json.loads(VERSION_JSON.read_text(encoding='utf-8'))['versionName']
        subprocess.run([sys.executable, str(BUILD), '--version', version, '--out', str(tmp / 'fix.apk'),
                        '--assets-dir', str(tmp / 'assets')], check=True, stdout=subprocess.DEVNULL)
        assets = tmp / 'assets'
    handler = functools.partial(Handler, directory=str(assets))
    socketserver.TCPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    try:
        run(url)
        static_checks((assets / 'index.html').read_text(encoding='utf-8'))
    finally:
        srv.shutdown()
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)
    ok = sum(1 for _, c, _ in checks if c)
    print(f'\n{ok}/{len(checks)} comprobaciones OK')
    sys.exit(0 if ok == len(checks) else 1)


if __name__ == '__main__':
    main()
