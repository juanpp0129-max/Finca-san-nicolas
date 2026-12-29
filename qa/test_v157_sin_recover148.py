#!/usr/bin/env python3
"""Pruebas de la 1.57.0: fuera recover148 (corrección antigua incrustada).

Comprueba:
  1. Los assets construidos no llevan recover148, _received148, fingerprint148,
     las huellas fijas de la 1.48 (816de9ef… / d1b3cf7a…), el paquete cifrado
     ni la clave 'Finca|1.46.9|'. Tampoco el archivo viejo v157/recover148_antiguo.js.
  2. El flujo de Drive que sigue haciendo falta (applyDriveSync manual,
     driveSyncCard, readDriveSyncAsync146, keepLocalDriveData, queueDriveSync)
     sigue presente en los assets.
  3. La app arranca sin errores JavaScript en tres casos: datos vacíos, copia
     con los datos actuales y copia en el estado viejo (la que corregía la 1.48).
     En los dos últimos, los datos guardados quedan intactos: no se aplica nada
     automáticamente y no aparece la marca _received148.
  4. (Opcional, validación local) --real-data y --old-data aceptan copias JSON
     reales (formato avicola_v3 o datos sueltos): con --old-data comprueba que la
     huella es 816de9ef… y que tras arrancar sigue en 816de9ef…; con --real-data
     comprueba que la corrección de la 1.48 ya está en los datos.

Uso:
  python3 qa/test_v157_sin_recover148.py --assets /tmp/build-a/assets [--apk APK]
      [--real-data datos.json] [--old-data copia_vieja.json]
      [--evidence carpeta] [--chrome /usr/bin/google-chrome]
"""
import argparse, functools, hashlib, http.server, json, socketserver, threading
import zipfile
from datetime import datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = '/usr/bin/google-chrome'
KEY = 'avicola_san_nicolas_v1'
OLD_HASH = '816de9efcb3d343438abba6bc850386d7d3b27a35a36793dd2e424c702ade0a5'
NEW_HASH = 'd1b3cf7aaef32d4c005f412ad27b51d40c8a52326c6289994c9012baad3d91ef'
# El paquete AES-GCM de la 1.48 y su prefijo de clave; no deben estar en los assets.
PACKET_PREFIX = '3VppB3wCRizok30RSiYC'
FORBIDDEN = ['recover148', '_received148', 'received148', 'fingerprint148',
             'localFingerprint148', '816de9ef', 'd1b3cf7a', 'Finca|1.46.9|',
             'No coincide la corrección', PACKET_PREFIX]
REQUIRED = ['function applyDriveSync()', 'function driveSyncCard()',
            'function readDriveSyncAsync146(', 'function keepLocalDriveData()',
            'function queueDriveSync(']

checks = []


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else ' :: ' + str(detail)))


def canonical(x):
    if isinstance(x, list):
        return [canonical(v) for v in x]
    if isinstance(x, dict):
        return {k: canonical(x[k]) for k in sorted(x)}
    return x


def fingerprint(data):
    raw = json.dumps(canonical(data), separators=(',', ':'), ensure_ascii=False)
    return hashlib.sha256(raw.encode('utf-8')).hexdigest()


def unwrap(path: Path):
    obj = json.loads(path.read_text(encoding='utf-8'))
    if isinstance(obj, dict) and isinstance(obj.get('data'), dict):
        return obj['data']
    return obj


def scan_files(files):
    hits = {}
    for name, data in files:
        if isinstance(data, bytes):
            try:
                text = data.decode('utf-8')
            except UnicodeDecodeError:
                continue
        else:
            text = data
        for token in FORBIDDEN:
            if token in text:
                hits.setdefault(token, []).append(name)
    return hits


def asset_files(assets: Path, apk: Path | None):
    files = []
    for p in sorted(assets.rglob('*')):
        if p.is_file():
            files.append(('assets/' + p.relative_to(assets).as_posix(), p.read_bytes()))
    if apk and apk.is_file():
        with zipfile.ZipFile(apk) as z:
            for n in z.namelist():
                if n.startswith('assets/') and not n.endswith('/'):
                    files.append((n, z.read(n)))
    return files


def bogota_today():
    return datetime.now(ZoneInfo('America/Bogota')).date()


def iso(d):
    return d.isoformat()


def base_fixture():
    today = bogota_today()
    return {
        'schema': 154,
        'lots': [{
            'id': '157-lote-1', 'name': 'Lot-001', 'birth': iso(today - timedelta(days=2)),
            'arrival': iso(today), 'arrivalAge': 0, 'arrivalTime': '06:00',
            'initial': 40, 'target': 42, 'corral': '1',
        }],
        'moves': [
            {'id': '157-buy-inicio', 'type': 'compra', 'item': 'inicio', 'qty': 40, 'cost': 95000,
             'date': iso(today), 'receivedAt': iso(today) + 'T11:30:00.000Z', 'method': 'nequi',
             'packageInfo': {'grams': 40000, 'count': 1, 'opened': []}},
            {'id': '157-buy-engorde', 'type': 'compra', 'item': 'engorde', 'qty': 40, 'cost': 99000,
             'date': iso(today), 'receivedAt': iso(today) + 'T11:30:00.000Z', 'method': 'credito'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 200000, 'openingCash': 0,
        'correctionLog': [{'kind': 'lot', 'key': '157-lote-1', 'at': '2026-12-20T10:00:00.000Z'}],
        'feedControls146': {'lots': {}, 'packages': {}},
    }


def modern_fixture():
    """Parece una copia actual: con correcciones y feedControls146."""
    d = base_fixture()
    d['feedControls146'] = {'lots': {'157-lote-1': {
        'managed': True, 'mode': 'off', 'startAt': '2026-12-20T11:00:00.000Z',
        'managedFrom': '2026-12-20T11:00:00.000Z', 'days': 5,
        'periods': [{'startAt': '2026-12-20T11:00:00.000Z', 'endAt': '2026-12-25T05:00:00.000Z'}],
        'source': 'control-1.46.1', 'endAt': '2026-12-25T05:00:00.000Z',
    }}, 'packages': {}}
    return d


def old_fixture():
    """Estado viejo: sin feedControls146 ni la nota de la 1.48 y con la ración anterior."""
    today = bogota_today()
    d = base_fixture()
    d['correctionLog'] = []
    d.pop('feedControls146', None)
    d['moves'].append({
        'id': 'auto-ross-157-lote-1-' + iso(today), 'type': 'alimentacion', 'lot': '157-lote-1',
        'item': 'engorde', 'qty': 4.075, 'date': iso(today), 'automatic': True,
        'source': 'ross-schedule',
        'mealRecords': {'0': {'item': 'engorde', 'hour': 6, 'grams': 4075,
                              'scheduledAt': iso(today) + 'T11:00:00.000Z', 'automatic': True,
                              'estimated': False, 'source': 'ross-schedule'}},
    })
    return d


def freeze_script(moment: str):
    return """(()=>{const fixed=%s;const RealDate=Date;const F=Date.parse(fixed);
class D extends RealDate{constructor(...a){if(a.length===0)super(F);else super(...a)}static now(){return F}}
window.Date=D;})()""" % json.dumps(moment)


def start_case(browser, url, data, moment, evidence=None, shot_name=None):
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block')
    ctx.add_init_script(freeze_script(moment))
    page = ctx.new_page()
    errs, console_errs = [], []
    page.on('pageerror', lambda e: errs.append(str(e)))
    page.on('console', lambda m: console_errs.append(m.text[:200]) if m.type == 'error' else None)
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url + 'index.html')
    pre = None
    if data is not None:
        page.evaluate("([d,k])=>{localStorage.removeItem(k+'_received148');localStorage.setItem(k,JSON.stringify(d));}", [data, KEY])
        pre = page.evaluate("(k)=>localStorage.getItem(k)", KEY)
        page.reload()
    page.wait_for_function("()=>document.querySelector('#view') && (document.querySelector('#view').innerText||'').trim().length>10", timeout=20000)
    page.wait_for_timeout(1200)
    info = page.evaluate("""()=>({page:document.body.dataset.page,
        view:(document.querySelector('#view')?.innerText||'').trim(),
        keys:Object.keys(localStorage),
        stored:localStorage.getItem('avicola_san_nicolas_v1')})""")
    if evidence is not None and shot_name:
        page.screenshot(path=str(evidence / shot_name))
    ctx.close()
    return {'errs': errs, 'console_errs': console_errs, 'page': info['page'],
            'text': info['view'], 'keys': info['keys'], 'stored': info['stored'], 'pre': pre}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--apk', default='')
    ap.add_argument('--real-data', default='')
    ap.add_argument('--old-data', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--chrome', default=CHROME)
    args = ap.parse_args()
    assets = Path(args.assets) if args.assets else ROOT / 'src'
    apk = Path(args.apk) if args.apk else None
    evidence = Path(args.evidence) if args.evidence else None
    if evidence:
        evidence.mkdir(parents=True, exist_ok=True)
    if not args.assets:
        print('AVISO: sin --assets se revisan los fuentes de src/, no los assets construidos')

    # ---------- 1. Assets sin rastros de recover148 ----------
    files = asset_files(assets, apk)
    hits = scan_files(files)
    check('1. Assets sin recover148, _received148, fingerprint148 ni hashes de la 1.48',
          not hits, hits)
    old_material = ROOT / 'v157' / 'recover148_antiguo.js'
    old_text = old_material.read_text(encoding='utf-8') if old_material.is_file() else ''
    check('2. Material viejo guardado fuera del runtime y documentado (v157/recover148_antiguo.js)',
          old_material.is_file() and 'async function recover148' in old_text and OLD_HASH in old_text
          and NEW_HASH in old_text and 'CÓMO SE USARÍA' in old_text, 'falta v157/recover148_antiguo.js')
    check('3. Assets sin el archivo v157/recover148_antiguo.js',
          not any('recover148_antiguo' in n for n, _ in files))
    index = next((d.decode('utf-8', 'ignore') for n, d in files if n.endswith('assets/index.html') or n == 'assets/index.html'), '')
    if not index:
        index = next((d.decode('utf-8', 'ignore') for n, d in files if n.endswith('index.html')), '')
    missing = [t for t in REQUIRED if t not in index]
    check('4. El flujo de Drive manual sigue en los assets', not missing, missing)
    check('5. applyDriveSync ya no recibe el modo automático de la 1.48',
          'applyDriveSync(automatic=false)' not in index and 'applyDriveSync(automatic' not in index)
    check('6. assets/ui146.js, ui152.js, ui156.js y build/ siguen presentes (sin carga del archivo viejo)',
          all(any(n.endswith('/' + f) or n == f for n, _ in files) for f in ('ui146.js', 'ui152.js', 'ui156.js')))
    if apk and apk.is_file():
        with zipfile.ZipFile(apk) as z:
            entradas = [(n, z.read(n)) for n in z.namelist() if n.startswith('assets/') and not n.endswith('/')]
        hits_apk = scan_files(entradas)
        check('7. APK: assets limpios de recover148, _received148, hashes y paquete', not hits_apk, hits_apk)
        check('8. APK: trae index.html actualizado (ui156 y applyDriveSync)',
              any(n == 'assets/index.html' and 'function applyDriveSync()' in d.decode('utf-8', 'ignore') for n, d in entradas)
              and any(n == 'assets/ui156.js' for n, _ in entradas))

    real_data = unwrap(Path(args.real_data)) if args.real_data else modern_fixture()
    old_data = unwrap(Path(args.old_data)) if args.old_data else old_fixture()
    if args.old_data:
        check('9. Copia vieja real con huella 816de9ef…', fingerprint(old_data) == OLD_HASH, fingerprint(old_data)[:12])
    if args.real_data:
        fc = real_data.get('feedControls146') or {}
        has148 = bool((fc.get('lots') or {}).get('ecdea3df-439a-44b3-9c94-a9c4d717387a')) or any(
            e.get('at') == '2026-12-22T12:52:25.814Z' for e in real_data.get('correctionLog', []))
        check('10. Copia real: la corrección de la 1.48 ya está aplicada',
              has148 and fingerprint(real_data) != OLD_HASH,
              {'feedControls': list((fc.get('lots') or {}).keys()), 'hash': fingerprint(real_data)[:12]})

    # Servidor local de assets
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a):
            pass

    handler = functools.partial(H, directory=str(assets))
    srv = socketserver.TCPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    today = bogota_today()
    dawn = datetime.combine(today, time(5, 0), tzinfo=timezone.utc).isoformat().replace('+00:00', 'Z')

    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=args.chrome if Path(args.chrome).exists() else None,
                                        args=['--no-sandbox'])
            # ---------- vacío ----------
            r0 = start_case(browser, url, None, dawn, evidence, 'v157 - arranque con datos vacios.png')
            check('11. Arranque con datos vacíos: sin errores JavaScript', not r0['errs'], r0['errs'])
            check('12. Arranque con datos vacíos: muestra Inicio/bienvenida',
                  r0['page'] == 'inicio' and ('Bienvenido' in r0['text'] or 'no hay lotes' in r0['text']),
                  r0['text'][:120])
            check('13. Arranque con datos vacíos: no crea marca _received148',
                  not any('received148' in k for k in r0['keys']), r0['keys'])

            # ---------- datos actuales ----------
            r1 = start_case(browser, url, real_data, dawn if not args.real_data else '2026-12-26T10:00:00Z',
                            evidence, 'v157 - arranque con datos actuales.png')
            check('14. Arranque con datos actuales: sin errores JavaScript', not r1['errs'], r1['errs'])
            check('15. Arranque con datos actuales: muestra Inicio con contenido',
                  r1['page'] == 'inicio' and len(r1['text']) > 20, r1['text'][:120])
            check('16. Arranque con datos actuales: datos guardados intactos', r1['stored'] == r1['pre'],
                  'los datos cambiaron al arrancar')
            check('17. Arranque con datos actuales: no crea marca _received148',
                  not any('received148' in k for k in r1['keys']), r1['keys'])

            # ---------- estado viejo ----------
            freeze_old = '2026-12-22T05:00:00Z' if args.old_data else dawn
            r2 = start_case(browser, url, old_data, freeze_old, evidence,
                            'v157 - arranque con copia en estado viejo.png')
            check('18. Arranque con copia en estado viejo: sin errores JavaScript', not r2['errs'], r2['errs'])
            check('19. Arranque con copia en estado viejo: muestra Inicio con contenido',
                  r2['page'] == 'inicio' and len(r2['text']) > 20, r2['text'][:120])
            check('20. Copia en estado viejo: no se aplica nada automáticamente (datos intactos)',
                  r2['stored'] == r2['pre'], 'los datos cambiaron al arrancar')
            check('21. Copia en estado viejo: no crea marca _received148',
                  not any('received148' in k for k in r2['keys']), r2['keys'])
            if r2['stored']:
                stored2 = json.loads(r2['stored'])
                if args.old_data:
                    check('22. Copia vieja real: sigue con huella 816de9ef… tras arrancar',
                          fingerprint(stored2) == OLD_HASH, fingerprint(stored2)[:12])
                    check('23. Copia vieja real: sin feedControls146 de la 1.48 ni notas nuevas',
                          not (stored2.get('feedControls146') or {}).get('lots')
                          and stored2.get('correctionLog') == old_data.get('correctionLog')
                          and not any(e.get('at') == '2026-12-22T12:52:25.814Z'
                                      for e in stored2.get('correctionLog', [])),
                          {'lots': list(((stored2.get('feedControls146') or {}).get('lots') or {}).keys()),
                           'log': len(stored2.get('correctionLog', []))})
                else:
                    mov = next((m for m in stored2.get('moves', []) if m.get('id', '').startswith('auto-ross-157-lote-1-')), {})
                    check('22. Copia vieja sintética: conserva la ración anterior y el historial vacío',
                          mov.get('qty') == 4.075 and stored2.get('correctionLog') == []
                          and not (stored2.get('feedControls146') or {}).get('lots')
                          and fingerprint(stored2) != NEW_HASH,
                          {'qty': mov.get('qty'), 'log': stored2.get('correctionLog')})
            browser.close()
    finally:
        srv.shutdown()

    fails = [c for c in checks if not c[1]]
    print('\n%d/%d comprobaciones correctas' % (len(checks) - len(fails), len(checks)))
    if fails:
        print('FALLAN:')
        for name, _, detail in fails:
            print(' -', name, '::', detail)
        raise SystemExit(1)


if __name__ == '__main__':
    main()
