#!/usr/bin/env python3
"""Pruebas de la 1.59.0: correcciones desde Drive y cuadres desfasados.

Sin --assets construye los assets desde src/ y corre en Chromium/Playwright con
un puente FincaAndroid falso y datos sintéticos (nunca datos privados).

Comprueba:
  1. Inventario avisa «Cuadre desfasado de existencias» cuando el saldo previo
     guardado en un pesaje no coincide con el calculado, con el botón
     «Recalcular diferencias de los cuadres» (lo pesado no cambia).
  2. «Actualizar datos desde Drive» lee el archivo conectado, muestra la vista
     previa antes → después (registros, existencias y compensaciones) y, tras
     confirmar, deja los datos aplicados, confirma la copia en Drive y permite
     deshacer. Cancelar no cambia nada.
  3. Sin conexión, el mismo botón abre el selector de archivo
     (repairDriveSyncAsync), muestra la vista previa y aplica al confirmar.
  4. Si se cancela tras elegir archivo, la app desconecta Drive para no
     reemplazar el archivo elegido con los datos del celular.
  5. Un archivo igual a los datos del celular no cambia nada y lo avisa.
  6. Un archivo inválido se rechaza sin tocar los datos.
  7. Un archivo con menos registros lo advierte en la vista previa.
  8. Estático: funciones presentes, sin confirm nativo añadido y sin recover148.

Uso:
  python3 qa/test_drive_corregir_159.py [--assets carpeta]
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


def base_data():
    return {
        'lots': [{'id': 'L1', 'name': 'Lote de prueba A', 'birth': '2026-11-01', 'arrival': '2026-11-05',
                  'arrivalAge': 4, 'arrivalTime': '05:00', 'initial': 40, 'target': 42, 'corral': '1'}],
        'moves': [
            {'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': '2026-12-19', 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': '2026-12-19', 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'},
            # Cuadre con el saldo previo mal guardado (3.000 kg cuando eran 5.000 kg)
            {'id': 'CUADRE', 'type': 'conciliacion', 'item': 'engorde', 'qty': 100, 'direction': 1,
             'date': '2026-12-19', 'countedAt': '2026-12-19T23:00:00.000Z', 'priorGrams': 300000,
             'physicalGrams': 400000, 'description': 'Cuadre de prueba'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def corrected_data():
    """Copia corregida como la escribiría Spark: cuadre del 19 dic recalculado."""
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
 readDriveSyncAsync:(id)=>{window.__calls.push({n:'readDriveSyncAsync'});setTimeout(()=>{if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,(window.__bridge.file||''),(window.__bridge.readError||''));},30);},
 repairDriveSyncAsync:(id)=>{window.__calls.push({n:'repairDriveSyncAsync'});setTimeout(()=>{if(window.__bridge.pickOk){window.__bridge.connected=true;window.__bridge.initialized=false;}if(window.fincaDriveReadResult146)window.fincaDriveReadResult146(id,window.__bridge.pickOk?(window.__bridge.file||''):'',window.__bridge.pickOk?'':'No se seleccionó el archivo de Drive.');},30);},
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
    full = {'connected': True, 'conflict': False, 'initialized': True, 'file': '', 'readError': '', 'pickOk': True, 'hold': 0}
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
    page.wait_for_timeout(1000)
    return ctx, page


def aviso(page, wait=2500):
    """Lee el aviso de la app (toast o hoja con Entendido) y cierra la hoja si queda abierta."""
    txt = ''
    waited = 0
    while waited < wait:
        page.wait_for_timeout(200)
        waited += 200
        raw = page.evaluate("((document.getElementById('toast141')&&!document.getElementById('toast141').hidden)?document.getElementById('toast141').textContent:'')+' | '+Array.from(document.querySelectorAll('dialog[open]')).map(d=>d.innerText).join(' ')")
        if raw.strip(' |'):
            txt = raw
            break
    if page.locator("dialog[open] button:has-text('Entendido')").count():
        page.locator("dialog[open] button:has-text('Entendido')").first.click()
        page.wait_for_timeout(300)
    return txt.replace('\xa0', ' ')


def preview_text(page):
    return page.evaluate("document.querySelector('dialog[open] .p2-dialogo-texto')?.innerText||''").replace('\xa0', ' ')


def stored(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1'))")


def cuadre(page):
    return page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')).moves.find(m=>m.id==='CUADRE')")


def run(url):
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # 1. Aviso de cuadre desfasado y botón de recalcular
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False})
        page.evaluate("go('inventario')")
        page.wait_for_timeout(700)
        inv = page.evaluate("document.querySelector('#view').innerText").replace('\xa0', ' ')
        check('1.1 Inventario avisa «Cuadre desfasado de existencias»', 'Cuadre desfasado de existencias' in inv, inv[:300])
        check('1.2 Muestra saldo previo guardado (300 kg), actual (500 kg) y diferencia (+100 kg → −100 kg)',
              '300 kg' in inv and '500 kg' in inv and '+100 kg' in inv and '−100 kg' in inv, inv[300:1300])
        check('1.3 Ofrece el botón «Recalcular diferencias de los cuadres»',
              'Recalcular diferencias de los cuadres' in inv)
        reset_calls(page)
        page.get_by_role("button", name="Recalcular diferencias de los cuadres").click()
        page.wait_for_timeout(700)
        dlg = page.locator("dialog[open]")
        check('1.4 Pide confirmación antes de recalcular', dlg.count() == 1, dlg.count())
        if dlg.count():
            page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
        a = aviso(page)
        check('1.5 Avisa «Cuadres recalculados»', 'Cuadres recalculados' in a, a[:160])
        c = cuadre(page)
        check('1.6 El cuadre queda con saldo previo 500 kg y diferencia −100 kg',
              c['priorGrams'] == 500000 and c['physicalGrams'] == 400000 and c['qty'] == 100 and c['direction'] == -1, c)
        st = page.evaluate("({engorde: stock('engorde'), desf: cuadresDesfasados159().length, log: (db.correctionLog||[]).slice(-1)[0]})")
        check('1.7 Existencia de engorde 400 kg y sin cuadres desfasados', abs(st['engorde'] - 400) < 1e-9 and st['desf'] == 0, st)
        check('1.8 Queda en el historial de correcciones', st['log'].get('kind') == 'stock-count-recalc', st['log'].get('kind'))
        page.evaluate("go('inventario')")
        page.wait_for_timeout(600)
        inv2 = page.evaluate("document.querySelector('#view').innerText")
        check('1.9 Ya no muestra el aviso', 'Cuadre desfasado de existencias' not in inv2)
        check('1.10 Sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        # 2. «Actualizar datos desde Drive» con el archivo conectado (copia corregida de Spark)
        ctx, page = new_page(browser, url, {'file': doc(corrected_data()), 'hold': 1})
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        card = page.evaluate("document.querySelector('#view').innerText")
        check('2.1 La tarjeta muestra «Actualizar datos desde Drive»', 'Actualizar datos desde Drive' in card)
        check('2.2 La tarjeta muestra «Elegir archivo de correcciones en Drive»', 'Elegir archivo de correcciones en Drive' in card)
        check('2.3 La tarjeta indica el archivo de correcciones de Spark',
              'Finca_San_Nicolas_datos.json dentro de la carpeta «Finca San Nicolás»' in card, card[:400])
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(800)
        dlg = page.locator("dialog[open]")
        check('2.4 Pide confirmación con vista previa', dlg.count() == 1, dlg.count())
        txt = preview_text(page)
        check('2.5 Vista previa: cuadre del 19 dic con antes → después',
              'Cuadre de Italcol' in txt and '19/12/2026' in txt and 'diferencia: +100 kg → −100 kg' in txt and '300 kg → 500 kg' in txt, txt[:500])
        check('2.6 Vista previa: resultado en la app (engorde 600 kg → 400 kg)', 'Engorde disponible: 600 kg → 400 kg' in txt, txt[:700])
        if dlg.count():
            page.locator("dialog[open] button:has-text('Cancelar')").first.click()
        page.wait_for_timeout(500)
        c = cuadre(page)
        check('2.7 Cancelar no cambia los datos', c['priorGrams'] == 300000 and c['direction'] == 1, c)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(800)
        page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
        a = aviso(page)
        check('2.8 Avisa «Datos actualizados desde Drive»', 'Datos actualizados desde Drive' in a, a[:200])
        c = cuadre(page)
        check('2.9 El cuadre queda corregido (previo 500 kg, diferencia −100 kg)',
              c['priorGrams'] == 500000 and c['qty'] == 100 and c['direction'] == -1, c)
        st = page.evaluate("stock('engorde')")
        check('2.10 Existencia de engorde 400 kg', abs(st - 400) < 1e-9, st)
        calls = names(page)
        check('2.11 Confirma la copia en Drive tras aplicar (acknowledge + sync)',
              'acknowledgeDriveSync' in calls and 'syncDriveData' in calls, calls)
        page.wait_for_timeout(4200)
        estado = page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1_drivesync')||'null')")
        check('2.12 La tarjeta queda con la última copia confirmada', bool(estado and estado.get('ok')), estado)
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(500)
        card2 = page.evaluate("document.querySelector('#view').innerText")
        check('2.13 Ofrece deshacer la actualización', 'Deshacer última restauración' in card2, card2[:300])
        page.get_by_role("button", name="Deshacer última restauración").click()
        page.wait_for_timeout(600)
        page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
        aviso(page)
        c = cuadre(page)
        check('2.14 Deshacer devuelve el estado anterior', c['priorGrams'] == 300000 and c['direction'] == 1, c)
        check('2.15 Sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        # 3. Sin conexión: el botón abre el selector y aplica lo elegido
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False, 'file': doc(corrected_data()), 'pickOk': True})
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        card = page.evaluate("document.querySelector('#view').innerText")
        check('3.1 Sin conexión ofrece «Actualizar datos desde Drive»', 'Actualizar datos desde Drive' in card, card[:300])
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        check('3.2 Abre el selector de archivo (repairDriveSyncAsync)', 'repairDriveSyncAsync' in names(page), names(page))
        check('3.3 Muestra la vista previa', page.locator("dialog[open]").count() == 1)
        page.locator("dialog[open] button:has-text('Sí, continuar')").first.click()
        a = aviso(page)
        check('3.4 Avisa datos actualizados', 'Datos actualizados desde Drive' in a, a[:200])
        c = cuadre(page)
        check('3.5 Aplica la corrección del archivo elegido', c['priorGrams'] == 500000 and c['direction'] == -1, c)
        conn = page.evaluate("FincaAndroid.isDriveSyncConnected()")
        check('3.6 Queda conectado al archivo elegido', conn is True, conn)
        page.wait_for_timeout(4200)
        estado = page.evaluate("JSON.parse(localStorage.getItem('avicola_san_nicolas_v1_drivesync')||'null')")
        check('3.7 Copia confirmada en Drive', bool(estado and estado.get('ok')), estado)
        ctx.close()

        # 4. Elegir y cancelar: desconecta para no reemplazar el archivo
        ctx, page = new_page(browser, url, {'connected': False, 'initialized': False, 'file': doc(corrected_data()), 'pickOk': True})
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(900)
        page.locator("dialog[open] button:has-text('Cancelar')").first.click()
        a = aviso(page)
        check('4.1 Avisa que no se aplicó y que Drive quedó desconectado',
              'No se aplicó la corrección' in a and 'desconectado' in a, a[:240])
        st = page.evaluate("({c: JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')).moves.find(m=>m.id==='CUADRE'), conn: FincaAndroid.isDriveSyncConnected(), calls: window.__calls.map(c=>c.n)})")
        check('4.2 No cambia los datos', st['c']['priorGrams'] == 300000 and st['c']['direction'] == 1, st['c'])
        check('4.3 Desconecta y no escribe en el archivo elegido',
              st['conn'] is False and 'keepLocalDriveSync' not in st['calls'] and 'syncDriveData' not in st['calls'], st)
        ctx.close()

        # 5. Archivo igual a los datos del celular
        ctx, page = new_page(browser, url, {'file': ''})
        page.wait_for_timeout(300)
        same = page.evaluate("driveSyncPayload()")
        page.evaluate("raw=>{window.__bridge.file=raw;}", same)
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        reset_calls(page)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        a = aviso(page)
        check('5.1 Avisa que los datos ya son los mismos', 'ya son los mismos' in a, a[:200])
        c = cuadre(page)
        check('5.2 No cambia nada y acepta el archivo (acknowledge)', c['priorGrams'] == 300000 and 'acknowledgeDriveSync' in names(page), names(page))
        ctx.close()

        # 6. Archivo inválido
        bad = base_data()
        next(m for m in bad['moves'] if m['id'] == 'CUADRE').update({'qty': 50, 'priorGrams': 300000, 'physicalGrams': 400000})
        ctx, page = new_page(browser, url, {'file': doc(bad), 'hold': 1})
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        a = aviso(page)
        check('6.1 Rechaza el archivo inválido con un aviso claro', 'No se pudo actualizar desde Drive' in a, a[:240])
        c = cuadre(page)
        check('6.2 Los datos quedan intactos', c['priorGrams'] == 300000 and c['direction'] == 1, c)
        ctx.close()

        # 7. Archivo con menos registros: lo advierte en la vista previa
        fewer = base_data()
        fewer['moves'] = [m for m in fewer['moves'] if m['id'] != 'C-INICIO']
        ctx, page = new_page(browser, url, {'file': doc(fewer), 'hold': 1})
        page.evaluate("go('respaldo')")
        page.wait_for_timeout(600)
        page.get_by_role("button", name="Actualizar datos desde Drive").first.click()
        page.wait_for_timeout(800)
        txt = preview_text(page)
        title = page.evaluate("document.querySelector('dialog[open] .p2-dialogo-form h2')?.innerText||''")
        check('7.1 La vista previa advierte que el archivo trae menos registros',
              'menos registros' in txt and 'Se quitará' in txt and 'menos registros' in title, (title, txt[:400]))
        page.locator("dialog[open] button:has-text('Cancelar')").first.click()
        page.wait_for_timeout(500)
        n = len(stored(page)['moves'])
        check('7.2 Cancelar conserva todos los registros', n == 3, n)
        ctx.close()

        # 9. Tarjeta «Cuánto falta por lote para terminar la etapa»
        pd = base_data()
        pd['lots'].append({'id': 'L2', 'name': 'Lote de prueba B', 'birth': '2026-11-28', 'arrival': '2026-12-03',
                           'arrivalAge': 5, 'arrivalTime': '11:00', 'initial': 40, 'target': 42, 'corral': '2'})
        pd['moves'] = [m for m in pd['moves'] if m['id'] != 'CUADRE']
        pd['moves'][1] = {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 10, 'cost': 100000,
                          'date': '2026-12-19', 'receivedAt': '2026-12-19T09:30:00.000Z', 'method': 'efectivo'}
        ctx, page = new_page(browser, url, {}, pd)
        page.evaluate("go('inventario')")
        page.wait_for_timeout(700)
        page.evaluate("goTab('inventario','plan')")
        page.wait_for_timeout(800)
        falta = page.evaluate("document.querySelector('[data-falta-etapa159]')?.innerText||''").replace('\xa0', ' ')
        check('9.1 Inventario → Abastecimiento muestra «Cuánto falta por lote para terminar la etapa»',
              'Cuánto falta por lote para terminar la etapa' in falta, falta[:300])
        check('9.2 Por lote: le falta para terminar la etapa, cubierto, por comprar y costo a la fecha',
              'Lote de prueba B' in falta and 'Le falta para terminar la etapa' in falta
              and 'Cubierto por el inventario' in falta and 'Por comprar (de tu bolsillo, para el Lote de prueba B)' in falta
              and 'Costo acumulado a la fecha' in falta and 'Alimento consumido por el lote' in falta, falta[:900])
        check('9.3 Con inventario insuficiente indica por comprar, «Comprar antes de» y el lote que financia',
              'Por comprar' in falta and 'Comprar antes de' in falta and '«Lote que financia»: Lote de prueba B' in falta, falta[:1000])
        check('9.4 Resumen por producto: existencias y consumo previsto de los lotes',
              'Existencias de Italcol' in falta and 'Consumo previsto de los lotes hasta su meta' in falta, falta[-400:])
        check('9.5 Sin errores JavaScript', not page._errs, page._errs[:3])
        ctx.close()

        browser.close()


def static_checks(assets_text):
    for fn in ['function actualizarDatosDrive159()', 'function elegirArchivoCorrecciones159()',
               'function revisarCorreccionDrive159(', 'function driveCorrPreview159(', 'function driveCorrCandidato159(',
               'function cuadresDesfasados159()', 'function stockCountStale159()', 'function recalcularCuadres159()',
               'function driveSyncCard()', 'function applyDriveSync()', 'function faltaEtapaLotes159(']:
        check('8.1 Conserva/incluye ' + fn, fn in assets_text)
    check('8.2 La tarjeta usa «Actualizar datos desde Drive»', 'Actualizar datos desde Drive' in assets_text)
    check('8.3 No se añadió confirm nativo (solo el de salir con Atrás)',
          assets_text.count('confirm(') == 1, assets_text.count('confirm('))
    check('8.4 No se reintroduce recover148',
          'recover148' not in assets_text and 'fingerprint148' not in assets_text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    args = ap.parse_args()
    tmp = None
    if args.assets:
        assets = Path(args.assets)
    else:
        tmp = Path(tempfile.mkdtemp(prefix='finca-drive-159-'))
        version = json.loads(VERSION_JSON.read_text(encoding='utf-8'))['versionName']
        subprocess.run([sys.executable, str(BUILD), '--version', version, '--out', str(tmp / 'b.apk'),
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
