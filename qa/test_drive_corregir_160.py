#!/usr/bin/env python3
"""Pruebas de la 1.60.0: actualizar desde Drive sin quedar trabada.

Sin --assets construye los assets desde src/ y corre en Chromium/Playwright con
un puente FincaAndroid falso y datos sintéticos (nunca datos privados).

Comprueba:
  1. Con Drive conectado pero el archivo borrado (error «FileNotFoundException», sin permiso,
     vacío, error de red o cualquier otro mensaje), «Actualizar datos desde Drive» abre de
     inmediato el selector de correcciones (repairDriveSyncAsync) en vez de quedarse solo
     con la alerta; al elegir un archivo bueno muestra la vista previa y aplica al confirmar.
  2. Si el usuario cancela el selector, no se cambia nada (ni datos, ni conexión, ni envíos).
  3. Al aplicar la corrección: el archivo elegido queda conectado, la app escribe de
     inmediato su estado actual en ese archivo (antes de cerrar el aviso) y la tarjeta
     muestra «Última copia confirmada en Drive»; deshacer sigue funcionando.
  4. Si el archivo elegido no trae cambios respecto al celular, la app mantiene la conexión
     a ese archivo, escribe el estado actual, avisa claro «ya son los mismos datos» y deja
     la última copia confirmada en la tarjeta.
  5. El nombre con «(1)» (o sufijos) se acepta: el nativo cambia equals por startsWith de
     «Finca_San_Nicolas_datos» y la app no rechaza ese archivo.
  6. Se conserva lo de la 1.59 (vista previa, deshacer, botones de la tarjeta, cuadres
     desfasados y tarjeta «Cuánto falta por lote para terminar la etapa») y no se añadió
     confirm nativo ni se reintrodujo recover148.

Uso:
  python3 qa/test_drive_corregir_160.py [--assets carpeta] [--apk ruta.apk]
"""
import argparse, functools, http.server, json, shutil, socketserver, subprocess, sys, tempfile, threading, zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUILD = ROOT / 'build' / 'build_apk.py'
BASE_APK = ROOT / 'build' / 'base' / 'Finca_San_Nicolas_base.apk'
VERSION_JSON = ROOT / 'version.json'
CHROME = '/usr/bin/google-chrome'
NOW_UTC = '2026-12-20T22:00:00Z'   # 5:00 p. m. en Bogotá
checks = []


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else (' :: ' + str(detail))))


def base_data():
    return {
        'lots': [{'id': 'L1', 'name': 'Lote de prueba A', 'birth': '2026-11-01', 'arrival': '2026-11-05',
                  'arrivalAge': 4, 'arrivalTime': '05:00', 'initial': 40, 'target': 42, 'corral': '1'}],
        'moves': [
            {'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': '2026-12-19', 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': '2026-12-19', 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
            {'id': 'CUADRE', 'type': 'conciliacion', 'item': 'engorde', 'qty': 100, 'direction': 1,
             'date': '2026-12-19', 'countedAt': '2026-12-19T23:00:00.000Z', 'priorGrams': 300000,
             'physicalGrams': 400000, 'description': 'Cuadre de prueba'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def corrected_data():
    d = base_data()
    c = next(m for m in d['moves'] if m['id'] == 'CUADRE')
    c.update({'qty': 100, 'direction': -1, 'priorGrams': 500000, 'physicalGrams': 400000})
    return d


def doc(data):
    return json.dumps({'format': 'avicola_v3', 'exportedAt': '2026-12-31T02:15:00.000Z', 'data': data}, ensure_ascii=False)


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
 syncDriveData:(j)=>{window.__calls.push({n:'syncDriveData',len:(j||'').length});window.__lastPayload=j;if(window.__bridge.hold>0){window.__bridge.hold--;}else{window.__bridge.file=j;}},
 connectDriveSync:(j)=>{window.__calls.push({n:'connectDriveSync',len:(j||'').length});window.__bridge.connected=true;window.__bridge.initialized=true;window.__bridge.file=j;},
 disconnectDriveSync:()=>{window.__calls.push({n:'disconnectDriveSync'});window.__bridge.connected=false;},
 keepLocalDriveSync:(j)=>{window.__calls.push({n:'keepLocalDriveSync',len:(j||'').length});window.__bridge.connected=true;window.__bridge.conflict=false;window.__bridge.initialized=true;window.__bridge.file=j;},
 acknowledgeDriveSync:()=>{window.__calls.push({n:'acknowledgeDriveSync'});window.__bridge.conflict=false;window.__bridge.initialized=true;},
 readDriveSyncAsync:(id)=>{window.__calls.push({n:'readDriveSyncAsync'});setTimeout(()=>{const b=window.__bridge;const err=b.readError||'';if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,err?'':(b.file||''),err);},30);},
 repairDriveSyncAsync:(id)=>{window.__calls.push({n:'repairDriveSyncAsync'});setTimeout(()=>{const b=window.__bridge;if(!b.pickOk){if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,'','No se seleccionó el archivo de Drive.');return;}b.connected=true;b.initialized=false;b.readError='';if(b.pickFile!==undefined)b.file=b.pickFile;window.__bridge.pickedName=b.pickName||'Finca_San_Nicolas_datos.json';if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,b.file||'',b.pickError||'');},30);},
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


def new_page(browser, url, cfg, data=None):
    full = {'connected': True, 'conflict': False, 'initialized': True, 'file': '', 'readError': '',
            'pickOk': True, 'pickFile': '', 'pickError': '', 'pickName': '', 'hold': 1}
    full.update(cfg)
    ts = int(__import__('datetime').datetime.fromisoformat(NOW_UTC.replace('Z', '+00:00')).timestamp() * 1000)
    ctx = browser.new_context(viewport={'width': 390, 'height': 900}, locale='es-CO', service_workers='block')
    ctx.add_init_script(CLOCK)
    ctx.add_init_script(BRIDGE.replace('__CFG__', json.dumps(full)))
    page = ctx.new_page()
    page._errs = []
    page.on('pageerror', lambda e: page._errs.append(str(e)))
    page.goto(url + 'index.html')
    page.evaluate("([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));}",
                  [data if data is not None else base_data(), ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(1200)
    return ctx, page


def aviso(page, wait=3000, cerrar=True):
    txt = ''
    waited = 0
    while waited < wait:
        page.wait_for_timeout(150)
        waited += 150
        raw = page.evaluate("((document.getElementById('toast141')&&!document.getElementById('toast141').hidden)?document.getElementById('toast141').textContent:'')+' | '+Array.from(document.querySelectorAll('dialog[open]')).map(d=>d.innerText).join(' ')")
        if raw.strip(' |'):
            txt = raw
            break
    if cerrar and page.locator("dialog[open] button:has-text('Entendido'), dialog[open] button:has-text('Aceptar')").count():
        page.locator("dialog[open] button:has-text('Entendido'), dialog[open] button:has-text('Aceptar')").first.click()
        page.wait_for_timeout(300)
    return txt.replace('\xa0', ' ')


def preview_text(page):
    return page.evaluate("document.querySelector('dialog[open] .p2-dialogo-texto')?.innerText||''").replace('\xa0', ' ')


def stored(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1'))")


def cuadre(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')).moves.find(m=>m.id==='CUADRE')")


def estado(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1_drivesync')||'null')")


def card(page):
    page.evaluate("go('respaldo')")
    page.wait_for_timeout(500)
    return page.evaluate("document.querySelector('#view')?.innerText||''").replace('\xa0', ' ')


def run(url):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # 1. Cualquier fallo al leer el archivo conectado abre el selector y permite aplicar
        errores = [
            ('archivo borrado', 'Drive no entregó el archivo. Revisa la conexión y el permiso de acceso.', ''),
            ('FileNotFoundException', 'No se pudo leer el archivo de Drive (FileNotFoundException).', ''),
            ('sin permiso', 'Android perdió el permiso para leer el archivo de Drive. Vuelve a conectar el mismo archivo.', ''),
            ('vacío', '', ''),
            ('error de red', 'No se pudo leer el archivo de Drive (IOException).', ''),
        ]
        for i, (nombre, read_error, empty) in enumerate(errores, 1):
            cfg = {'connected': True, 'initialized': True, 'readError': read_error,
                   'pickOk': True, 'pickFile': '' if empty else doc(corrected_data()),
                   'pickName': 'Finca_San_Nicolas_datos(1).json'}
            if empty:
                cfg['file'] = ''
            ctx, page = new_page(browser, url, cfg)
            card(page)
            reset_calls(page)
            page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
            page.wait_for_timeout(900)
            calls = names(page)
            check(f'1.{i}a ({nombre}) abre de una el selector de archivo',
                  'repairDriveSyncAsync' in calls, calls)
            check(f'1.{i}b ({nombre}) muestra la vista previa del archivo elegido',
                  page.locator("dialog[open]").count() == 1 and 'Cuadre de Italcol' in preview_text(page), preview_text(page)[:240])
            reset_calls(page)
            page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
            page.wait_for_timeout(450)
            hecho = page.evaluate("({calls:window.__calls.map(c=>c.n),conn:FincaAndroid.isDriveSyncConnected(),file:window.__bridge.file||'',dlg:Array.from(document.querySelectorAll('dialog[open]')).map(d=>d.innerText).join(' '),name:window.__bridge.pickedName})")
            c = cuadre(page)
            check(f'1.{i}c ({nombre}) aplica la corrección', c['priorGrams'] == 500000 and c['direction'] == -1, c)
            check(f'1.{i}d ({nombre}) alerta antes de cerrar el aviso y deja el archivo elegido conectado',
                  'Datos actualizados desde Drive' in hecho['dlg'] and 'El archivo quedó conectado' in hecho['dlg']
                  and hecho['conn'] is True and '(1)' in (hecho['name'] or ''), hecho)
            check(f'1.{i}e ({nombre}) escribe de inmediato su estado en ese archivo (antes de cerrar el aviso)',
                  'syncDriveData' in hecho['calls'] and 'acknowledgeDriveSync' in hecho['calls']
                  and '"CUADRE"' in hecho['file'] and '"priorGrams":500000' in hecho['file'], hecho['file'][:160])
            aviso(page)
            page.wait_for_timeout(1500)
            st = estado(page)
            cardt = card(page)
            check(f'1.{i}f ({nombre}) la tarjeta muestra «Última copia confirmada en Drive»',
                  bool(st and st.get('ok')) and 'Última copia confirmada en Drive' in cardt, (st, cardt[:260]))
            check(f'1.{i}g ({nombre}) sin errores JavaScript', not page._errs, page._errs[:3])
            if i == 1:
                check('1.1h Al aplicar queda disponible «Deshacer última restauración»',
                      'Deshacer última restauración' in cardt, cardt[:300])
                page.get_by_role("button", name="Deshacer última restauración").click()
                page.wait_for_timeout(600)
                page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
                aviso(page)
                c2 = cuadre(page)
                check('1.1i Deshacer devuelve el estado anterior', c2['priorGrams'] == 300000 and c2['direction'] == 1, c2)
            ctx.close()

        # 2. Cancelar el selector no cambia nada
        ctx, page = new_page(browser, url, {'connected': True, 'initialized': True,
                                            'readError': 'Drive no entregó el archivo. Revisa la conexión y el permiso de acceso.',
                                            'pickOk': False})
        card(page)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        a = aviso(page)
        st = page.evaluate("({calls:window.__calls.map(c=>c.n),conn:FincaAndroid.isDriveSyncConnected()})")
        c = cuadre(page)
        check('2.1 Al cancelar el selector avisa que no se eligió archivo', 'No se eligió archivo' in a, a[:200])
        check('2.2 Cancelar el selector no cambia los datos', c['priorGrams'] == 300000 and c['direction'] == 1, c)
        check('2.3 Cancelar el selector no desconecta ni envía nada',
              st['conn'] is True and 'disconnectDriveSync' not in st['calls']
              and 'syncDriveData' not in st['calls'] and 'keepLocalDriveSync' not in st['calls'], st)
        ctx.close()

        # 3. Archivo elegido igual a los datos del celular: mantiene conexión, escribe estado y avisa
        ctx, page = new_page(browser, url, {'connected': True, 'initialized': True,
                                            'readError': 'Drive no entregó el archivo. Revisa la conexión y el permiso de acceso.',
                                            'pickOk': True, 'pickFile': ''})
        same = page.evaluate("driveSyncPayload()")
        page.evaluate("s=>{window.__bridge.pickFile=s;window.__bridge.pickName='Finca_San_Nicolas_datos.json';}", same)
        card(page)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        check('3.1 Archivo igual: abre el selector al fallar el conectado',
              'repairDriveSyncAsync' in names(page), names(page))
        a = aviso(page)
        check('3.2 Archivo igual: avisa claro que ya son los mismos datos', 'ya son los mismos' in a, a[:220])
        st = page.evaluate("({calls:window.__calls.map(c=>c.n),conn:FincaAndroid.isDriveSyncConnected(),file:window.__bridge.file||''})")
        c = cuadre(page)
        check('3.3 Archivo igual: no cambia los datos', c['priorGrams'] == 300000 and c['direction'] == 1, c)
        check('3.4 Archivo igual: mantiene la conexión a ese archivo y lo escribe con el estado actual',
              st['conn'] is True and 'syncDriveData' in st['calls'] and 'acknowledgeDriveSync' in st['calls']
              and '"format":"avicola_v3"' in st['file'], st)
        page.wait_for_timeout(1500)
        e = estado(page)
        cardt = card(page)
        check('3.5 Archivo igual: la tarjeta queda con la última copia confirmada',
              bool(e and e.get('ok')) and 'Última copia confirmada en Drive' in cardt, (e, cardt[:260]))
        check('3.6 Archivo igual: sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        # 4. Sin conexión: «Actualizar datos desde Drive» sigue abriendo el selector y aplicando
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False, 'hold': 0,
                                            'pickOk': True, 'pickFile': doc(corrected_data())})
        card(page)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        check('4.1 Sin conexión abre el selector', 'repairDriveSyncAsync' in names(page), names(page))
        check('4.2 Sin conexión muestra la vista previa', page.locator("dialog[open]").count() == 1)
        page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
        page.wait_for_timeout(400)
        check('4.3 Sin conexión escribe de inmediato el estado en el archivo elegido',
              '"priorGrams":500000' in page.evaluate("window.__bridge.file||''")
              and 'syncDriveData' in names(page), names(page))
        aviso(page)
        check('4.4 Sin conexión queda conectado al archivo elegido',
              page.evaluate("FincaAndroid.isDriveSyncConnected()") is True)
        page.wait_for_timeout(1500)
        e = estado(page)
        check('4.5 Sin conexión la tarjeta confirma la copia', bool(e and e.get('ok')), e)
        ctx.close()

        # 5. Cancelar la vista previa tras elegir archivo desconecta (comportamiento 1.59)
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False, 'hold': 0,
                                            'pickOk': True, 'pickFile': doc(corrected_data())})
        card(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        page.locator("dialog[open] button:has-text('Cancelar')").first.click()
        a = aviso(page)
        st = page.evaluate("({c: JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')).moves.find(m=>m.id==='CUADRE'),conn:FincaAndroid.isDriveSyncConnected(),calls:window.__calls.map(c=>c.n)})")
        check('5.1 Cancelar la vista previa avisa y desconecta para no reemplazar el archivo',
              'No se aplicó la corrección' in a and 'desconectado' in a and st['conn'] is False, a[:240])
        check('5.2 Cancelar la vista previa no cambia los datos ni escribe en el archivo',
              st['c']['priorGrams'] == 300000 and 'syncDriveData' not in st['calls'] and 'keepLocalDriveSync' not in st['calls'], st)
        ctx.close()

        # 6. Archivo inválido: se rechaza con aviso sin abrir otro selector ni tocar los datos
        bad = base_data()
        next(m for m in bad['moves'] if m['id'] == 'CUADRE').update({'qty': 50, 'priorGrams': 300000, 'physicalGrams': 400000})
        ctx, page = new_page(browser, url, {'file': doc(bad), 'hold': 1})
        card(page)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        a = aviso(page)
        c = cuadre(page)
        check('6.1 Archivo inválido: aviso claro', 'No se pudo actualizar desde Drive' in a, a[:240])
        check('6.2 Archivo inválido: datos intactos y sin abrir selector',
              c['priorGrams'] == 300000 and c['direction'] == 1 and 'repairDriveSyncAsync' not in names(page), (c, names(page)))
        ctx.close()

        # 7. Se conserva lo de 1.59: botones de la tarjeta, cuadres desfasados y falta por lote
        ctx, page = new_page(browser, url, {}, base_data())
        ct = card(page)
        check('7.1 Tarjeta conserva botones de 1.59',
              'Elegir archivo de correcciones en Drive' in ct and 'Actualizar datos desde Drive' in ct
              and 'Reenviar copia y comprobar' in ct and 'Conectar Drive' not in ct, ct[:360])
        check('7.2 La tarjeta menciona que se acepta cualquier nombre que empiece por Finca_San_Nicolas_datos',
              'empiece por Finca_San_Nicolas_datos' in ct and 'Finca_San_Nicolas_datos.json dentro de la carpeta «Finca San Nicolás»' in ct, ct[:500])
        page.evaluate("go('inventario')")
        page.wait_for_timeout(700)
        inv = page.evaluate("document.querySelector('#view').innerText").replace('\xa0', ' ')
        check('7.3 Inventario conserva «Cuadre desfasado de existencias» y su botón',
              'Cuadre desfasado de existencias' in inv and 'Recalcular diferencias de los cuadres' in inv, inv[:300])
        page.evaluate("goTab('inventario','plan')")
        page.wait_for_timeout(800)
        falta = page.evaluate("document.querySelector('[data-falta-etapa159]')?.innerText||''").replace('\xa0', ' ')
        check('7.4 Inventario → Abastecimiento conserva «Cuánto falta por lote para terminar la etapa»',
              'Cuánto falta por lote para terminar la etapa' in falta, falta[:300])
        check('7.5 Sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        browser.close()


def dex_strings(data):
    header = data[:112]
    return data


def static_checks(assets_text, apk_path=None):
    for fn in ['function actualizarDatosDrive159()', 'function elegirArchivoCorrecciones159()',
               'function revisarCorreccionDrive159(', 'function driveCorrPreview159(',
               'function driveCorrCandidato159(', 'function cuadresDesfasados159()',
               'function recalcularCuadres159()', 'function driveSyncCard()',
               'function applyDriveSync()', 'function driveElegirYRevisar160(',
               'function driveEnviarYConfirmar160(']:
        check('8.1 Conserva/incluye ' + fn, fn in assets_text)
    check('8.2 No se añadió confirm nativo (solo el de salir con Atrás)',
          assets_text.count('confirm(') == 1, assets_text.count('confirm('))
    check('8.3 No se reintroduce recover148',
          'recover148' not in assets_text and 'fingerprint148' not in assets_text)
    java = (ROOT / 'DriveSync.java').read_text(encoding='utf-8')
    check('8.4 DriveSync.java acepta nombres que empiezan por Finca_San_Nicolas_datos',
          'startsWith("Finca_San_Nicolas_datos")' in java and '"Finca_San_Nicolas_datos.json".equals(displayName' not in java, java[:0])
    with zipfile.ZipFile(BASE_APK) as z:
        d = z.read('classes2.dex')
    check('8.5 La base fija (classes2.dex) usa startsWith y no el filtro exacto anterior',
          b'startsWith' in d and b'Finca_San_Nicolas_datos' in d
          and b'Selecciona el archivo Finca_San_Nicolas_datos.json.' not in d, len(d))
    if apk_path and Path(apk_path).is_file():
        with zipfile.ZipFile(apk_path) as z:
            da = z.read('classes2.dex')
            assets = z.read('assets/index.html').decode('utf-8', 'ignore')
        check('8.6 El APK construido trae el filtro startsWith y la app 1.60',
              b'startsWith' in da and b'Finca_San_Nicolas_datos' in da
              and 'function driveElegirYRevisar160(' in assets and 'function actualizarDatosDrive159()' in assets, len(da))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--apk', default='')
    args = ap.parse_args()
    tmp = None
    if args.assets:
        assets = Path(args.assets)
    else:
        tmp = Path(tempfile.mkdtemp(prefix='finca-drive-160-'))
        version = json.loads(VERSION_JSON.read_text(encoding='utf-8'))['versionName']
        subprocess.run([sys.executable, str(BUILD), '--version', version, '--out', str(tmp / 'b.apk'),
                        '--assets-dir', str(tmp / 'assets')], check=True, stdout=subprocess.DEVNULL)
        assets = tmp / 'assets'
        args.apk = args.apk or str(tmp / 'b.apk')
    handler = functools.partial(Handler, directory=str(assets))
    socketserver.TCPServer.allow_reuse_address = True
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    try:
        run(url)
        static_checks((assets / 'index.html').read_text(encoding='utf-8'), args.apk)
    finally:
        srv.shutdown()
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)
    ok = sum(1 for _, c, _ in checks if c)
    print(f'\n{ok}/{len(checks)} comprobaciones OK')
    sys.exit(0 if ok == len(checks) else 1)


if __name__ == '__main__':
    main()
