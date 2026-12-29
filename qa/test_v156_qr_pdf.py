#!/usr/bin/env python3
"""Pruebas de la 1.56.0: lector de QR y exportar PDF.

Lector (1.56):
  - Botón «Leer QR» en Beneficio, Ventas/Clientes y en la ficha del pollo.
  - Decodifica en el teléfono (sin conexión) imágenes QR generadas por el
    `qr.js` de la propia app y abre la ficha del pollo, la venta, el apartado
    o el ave de seguimiento que corresponde; si no reconoce el código muestra
    «Ese código no es de esta finca». Incluye la entrada manual del código y
    los dos campos <input type=file accept="image/*"> (cámara y galería).
PDF (1.56):
  - Botón «Descargar PDF» en Finanzas → Rentabilidad, Ventas y Respaldos.
  - El archivo descargado es un PDF 1.4 válido, 100 % ASCII, con encabezado
    «Finca San Nicolás», período, resumen, tabla, pesos sin decimales, fechas
    locales y fecha/hora de generación; varias páginas con numeración.
  - Con el puente Android (`FincaAndroid.exportFile`) entrega nombre .pdf,
    mime application/pdf y el mismo PDF por el selector de archivos.
  - Si se pasa --apk comprueba el parche de 2 bytes de classes.dex que permite
    exportar .pdf con exportFile y que los assets nuevos están en el APK.

Uso:
  python3 qa/test_v156_qr_pdf.py [--assets carpeta] [--apk archivo.apk]
                                 [--evidence carpeta]
"""
import argparse, base64, functools, http.server, json, os, re, shutil, struct, sys, tempfile, threading, zipfile
from datetime import datetime, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
CHROME = '/usr/bin/google-chrome'
BUILD = ROOT / 'build' / 'build_apk.py'
VERSION_JSON = ROOT / 'version.json'
checks = []
load_errors = []
dialogs = []


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else ' :: ' + str(detail)))


def normtxt(t):
    return re.sub(r'[\s\u00a0\u202f]+', ' ', str(t or '')).strip()


def seed_data():
    return {
        'lots': [{
            'id': 'L1', 'name': 'Lot-001', 'birth': '2026-11-10', 'arrival': '2026-11-10',
            'arrivalAge': 0, 'arrivalTime': '06:00', 'initial': 40, 'target': 42, 'corral': '1'
        }],
        'moves': [
            {'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': '2026-11-10', 'receivedAt': '2026-11-10T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': '2026-11-10', 'receivedAt': '2026-11-10T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'B-1', 'type': 'beneficio', 'lot': 'L1', 'qty': 4, 'date': '2026-12-27'},
        ],
        'clients': [{'id': 'c1', 'name': 'Cliente prueba'}],
        'birds': [
            {'id': 'b1', 'lot': 'L1', 'code': 'P-0001', 'grams': 900, 'weight': 1.8, 'date': '2026-12-27', 'sold': False},
            {'id': 'b2', 'lot': 'L1', 'code': 'P-0002', 'grams': 900, 'weight': 1.8, 'date': '2026-12-27', 'sold': True},
            {'id': 'b3', 'lot': 'L1', 'code': 'P-0003', 'grams': 1000, 'weight': 2.0, 'date': '2026-12-27', 'sold': False, 'reservation': 'r1'},
            {'id': 'b4', 'lot': 'L1', 'code': 'P-0004', 'grams': 800, 'weight': 1.6, 'date': '2026-12-27', 'sold': True},
            {'id': 'b5', 'lot': 'L1', 'code': 'P-0005', 'grams': 800, 'weight': 1.6, 'date': '2026-12-27', 'sold': True},
        ],
        'sales': [
            {'id': 's1', 'birds': ['b2'], 'bird': 'b2', 'code': 'P-0002', 'client': 'c1', 'price': 15000,
             'unit': 'lb', 'shippedGrams': 900, 'total': 27000, 'method': 'efectivo', 'date': '2026-12-27'},
            {'id': 's2', 'birds': ['b4', 'b5'], 'bird': 'b4', 'code': 'P-0004, P-0005', 'client': 'c1', 'price': 20000,
             'unit': 'lb', 'shippedGrams': 1600, 'total': 64000, 'method': 'credito', 'date': '2026-12-28', 'dueDate': '2027-01-05'},
        ],
        'payments': [
            {'id': 'pay1', 'kind': 'cobro', 'method': 'efectivo', 'amount': 27000, 'sale': 's1', 'date': '2026-12-27'},
            {'id': 'pay2', 'kind': 'cobro', 'method': 'nequi', 'amount': 20000, 'sale': 's2', 'date': '2026-12-28'},
        ],
        'reservations': [
            {'id': 'r1', 'birds': ['b3'], 'code': 'P-0003', 'client': 'c1', 'shippedGrams': 1000, 'status': 'pending', 'date': '2026-12-27'}
        ],
        'exchanges': [], 'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [],
        'trackedBirds': [
            {'id': 't1', 'code': 'R-0001', 'origin': 'L1', 'currentLot': 'L1', 'status': 'beneficiado', 'benefitCode': 'P-0001', 'priorGrams': 1234}
        ],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def pesitos(n):
    n = round(float(n))
    txt = f'{abs(n):,}'.replace(',', '.')
    return ('-$ ' if n < 0 else '$ ') + txt


def pdf_cadenas(data: bytes):
    """Devuelve todas las cadenas literales PDF ( ) ya decodificadas."""
    out = []
    i = 0
    n = len(data)
    while i < n:
        if data[i:i+1] == b'(':
            i += 1
            buf = bytearray()
            depth = 1
            while i < n and depth:
                c = data[i]
                if c == 0x5c:  # barra
                    nxt = data[i+1]
                    if 0x30 <= nxt <= 0x37:
                        j = i + 1
                        digs = b''
                        while j < n and len(digs) < 3 and 0x30 <= data[j] <= 0x37:
                            digs += bytes([data[j]]); j += 1
                        buf.append(int(digs, 8) & 0xff); i = j; continue
                    mapa = {ord('n'): 10, ord('r'): 13, ord('t'): 9, ord('b'): 8, ord('f'): 12,
                            ord('('): 40, ord(')'): 41, ord('\\'): 92}
                    buf.append(mapa.get(nxt, nxt)); i += 2; continue
                if c == 0x28:
                    depth += 1; i += 1; continue
                if c == 0x29:
                    depth -= 1; i += 1; continue
                buf.append(c); i += 1
            out.append(buf.decode('cp1252', 'replace'))
            continue
        i += 1
    return out


def pdf_texto(data: bytes):
    return '\n'.join(pdf_cadenas(data))


def pdf_valido(data: bytes):
    """Comprueba cabecera, xref, offsets de objetos, trailer y %%EOF."""
    try:
        text = data.decode('ascii')
    except UnicodeDecodeError:
        return False, 'no es ASCII'
    if not text.startswith('%PDF-1.4'):
        return False, 'cabecera'
    if not text.rstrip().endswith('%%EOF'):
        return False, 'sin %%EOF'
    m = re.search(r'startxref\s+(\d+)\s', text)
    if not m:
        return False, 'sin startxref'
    xref_off = int(m.group(1))
    if text[xref_off:xref_off+4] != 'xref':
        return False, 'startxref no apunta a xref'
    tabla = re.match(r'xref\s+0\s+(\d+)\s*\n', text[xref_off:])
    if not tabla:
        return False, 'tabla xref'
    n = int(tabla.group(1))
    pos = xref_off + tabla.end() + 20  # entrada libre del objeto 0
    for i in range(1, n):
        linea = text[pos:pos+20]
        off = int(linea[:10])
        if not text.startswith(f'{i} 0 obj', off):
            return False, f'offset de objeto {i} no coincide'
        pos += 20
    if '/Type /Catalog' not in text or 'trailer' not in text:
        return False, 'catalog/trailer'
    return True, 'ok'


def qr_png(page, code: str, path: Path):
    dataurl = page.evaluate("""code=>{
      const qr=new BirdQRCode(1,1); qr.addData(code); qr.make();
      const n=qr.getModuleCount(), scale=8, q=4, size=(n+q*2)*scale;
      const c=document.createElement('canvas'); c.width=size; c.height=size;
      const ctx=c.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,size,size); ctx.fillStyle='#000';
      for(let y=0;y<n;y++) for(let x=0;x<n;x++) if(qr.isDark(y,x)) ctx.fillRect((x+q)*scale,(y+q)*scale,scale,scale);
      return c.toDataURL('image/png');
    }""", code)
    path.write_bytes(base64.b64decode(dataurl.split(',')[1]))
    return path


def boot(browser, url, data, iso_utc='2026-12-28T15:00:00Z'):
    ts = int(datetime.fromisoformat(iso_utc.replace('Z', '+00:00')).timestamp() * 1000)
    ctx = browser.new_context(viewport={'width': 390, 'height': 844}, locale='es-CO', service_workers='block', accept_downloads=True)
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
    page.evaluate("""([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));}""", [data, ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(700)
    return ctx, page


def go(page, mod, tab=''):
    page.evaluate("([m,t])=>{goTab(m,t);return true}", [mod, tab])
    page.wait_for_timeout(450)


def abrir_lector(page, selector='#view button[data-p156-accion="leer-qr"]'):
    page.locator(selector).first.click()
    page.wait_for_selector('#p156-lector[open]', timeout=4000)
    page.wait_for_timeout(120)


def ficha_texto(page):
    page.wait_for_selector('#p156-ficha[open]', timeout=5000)
    page.wait_for_timeout(120)
    return normtxt(page.locator('#p156-ficha').inner_text())


def run(browser, url: str, evidence: Path, apk: Path | None):
    data = seed_data()
    ctx, page = boot(browser, url, data)
    tmp = Path(tempfile.mkdtemp(prefix='finca-qr-'))

    # ---------- LECTOR QR ----------
    check('1.1 jsQR cargado en la app', page.evaluate("typeof window.jsQR==='function'"))
    check('1.2 qr.js de la app sigue disponible', page.evaluate("typeof BirdQRCode==='function'"))
    qr1 = qr_png(page, 'P-0001', tmp / 'P-0001.png')
    qr2 = qr_png(page, 'P-0002', tmp / 'P-0002.png')
    qru = qr_png(page, 'X-9999', tmp / 'X-9999.png')
    qrs = qr_png(page, 'P-0004, P-0005', tmp / 'venta.png')

    go(page, 'beneficio')
    check('2.1 Beneficio tiene botón «Leer QR»', page.locator('#view button[data-p156-accion="leer-qr"]').count() >= 1)
    abrir_lector(page)
    attrs = page.evaluate("""()=>{const c=document.getElementById('p156-camara'),g=document.getElementById('p156-galeria');return {ca:c.accept,cc:c.getAttribute('capture'),ga:g.accept,gc:g.getAttribute('capture')};}""")
    check('2.2 Entrada de cámara accept=image/* capture=environment', attrs['ca'] == 'image/*' and attrs['cc'] == 'environment', attrs)
    check('2.3 Entrada de galería accept=image/* sin capture', attrs['ga'] == 'image/*' and attrs['gc'] is None, attrs)
    page.set_input_files('#p156-galeria', str(qr1))
    t = ficha_texto(page)
    check('2.4 QR P-0001 abre la ficha del pollo', page.locator('#p156-ficha').get_attribute('data-p156-tipo') == 'pollo' and 'P-0001' in t and 'Lot-001' in t, t[:240])
    check('2.5 La ficha muestra estado Disponible y el peso', 'Disponible' in t and '1 lb + 400 g' in t, t[:240])
    check('2.6 Al leer el código navega a Beneficio', page.evaluate('page') == 'beneficio' and page.locator('#p156-lector').count() == 0)
    check('2.7 La ficha trae «Leer otro QR» y «Cerrar»', page.locator('#p156-ficha button[data-p156-leer-otro]').count() == 1 and page.locator('#p156-ficha button[data-p156-cerrar]').count() == 1)
    page.locator('#p156-ficha button[data-p156-cerrar]').click()
    page.wait_for_timeout(250)

    abrir_lector(page)
    page.set_input_files('#p156-camara', str(qr2))
    t = ficha_texto(page)
    check('2.8 QR de pollo vendido muestra estado Vendido y la venta', 'Vendido' in t and 'P-0002' in t and 'Cliente prueba' in t and '$ 27.000' in t, t[:300])
    page.locator('#p156-ficha button[data-p156-ir="venta"]').click()
    page.wait_for_timeout(700)
    t2 = ficha_texto(page)
    check('2.9 «Ver venta» abre la venta en Ventas → historial', page.evaluate('page') == 'ventas' and page.evaluate('activeTab') == 'historial' and page.locator('#p156-ficha').get_attribute('data-p156-tipo') == 'venta' and 'Cliente prueba' in t2 and '$ 27.000' in t2, t2[:300])
    page.locator('#p156-ficha button[data-p156-cerrar]').click()
    page.wait_for_timeout(200)

    # Ventas / Clientes: acceso al lector y PDF
    check('2.10 Ventas tiene «Leer QR» y «Descargar PDF»', page.locator('#view button[data-p156-accion="leer-qr"]').count() >= 1 and page.locator('#view button[data-p156-pdf="ventas"]').count() == 1)
    go(page, 'clientes')
    check('2.11 Clientes tiene «Leer QR»', page.locator('#view button[data-p156-accion="leer-qr"]').count() >= 1)
    go(page, 'ventas', 'historial')
    abrir_lector(page)
    page.set_input_files('#p156-galeria', str(qru))
    page.wait_for_timeout(900)
    estado = normtxt(page.locator('#p156-estado').inner_text())
    check('2.12 Código desconocido avisa «Ese código no es de esta finca»', estado == 'Ese código no es de esta finca', estado)
    check('2.13 Con código desconocido no abre ficha y el lector sigue abierto', page.locator('#p156-ficha').count() == 0 and page.locator('#p156-lector[open]').count() == 1)
    # entrada manual
    page.fill('#p156-manual-codigo', 'P-0003')
    page.locator('#p156-lector button:has-text("Buscar")').click()
    t = ficha_texto(page)
    check('2.14 Código manual P-0003 (apartado) abre su ficha', 'P-0003' in t and 'Apartado' in t, t[:240])
    page.locator('#p156-ficha button[data-p156-cerrar]').click()
    page.wait_for_timeout(200)

    # código de una venta de varias aves
    abrir_lector(page)
    page.set_input_files('#p156-galeria', str(qrs))
    t = ficha_texto(page)
    check('2.15 QR con código de venta (P-0004, P-0005) abre la venta', page.locator('#p156-ficha').get_attribute('data-p156-tipo') == 'venta' and 'P-0004, P-0005' in t and '$ 64.000' in t and '$ 44.000' in t, t[:300])
    check('2.16 La venta muestra fechas locales y forma de pago', '28/12/2026' in t and 'Crédito' in t, t[:300])
    page.locator('#p156-ficha button[data-p156-cerrar]').click()
    page.wait_for_timeout(200)

    # ave de seguimiento
    abrir_lector(page)
    page.fill('#p156-manual-codigo', 'R-0001')
    page.locator('#p156-lector button:has-text("Buscar")').click()
    t = ficha_texto(page)
    check('2.17 Código de ave de seguimiento (R-0001) abre su ficha', page.locator('#p156-ficha').get_attribute('data-p156-tipo') == 'ave' and 'R-0001' in t and 'P-0001' in t and page.evaluate('page') == 'lotes', t[:240])
    page.locator('#p156-ficha button[data-p156-cerrar]').click()
    page.wait_for_timeout(200)

    # detalle del pollo (Beneficio) → «Ver ficha» → «Leer otro QR»
    go(page, 'beneficio')
    check('2.18 Beneficio tiene botones «Ver ficha» por pollo', page.locator('#view button.p156-ver-ficha').count() >= 1)
    page.locator('#view button.p156-ver-ficha:visible').first.click()
    t = ficha_texto(page)
    check('2.19 «Ver ficha» abre el detalle del pollo', 'Ficha del pollo' in t and re.search(r'P-00\d\d', t) is not None, t[:200])
    page.locator('#p156-ficha button[data-p156-leer-otro]').click()
    page.wait_for_selector('#p156-lector[open]', timeout=4000)
    check('2.20 Desde el detalle del pollo se abre el lector', page.locator('#p156-lector[open]').count() == 1 and page.locator('#p156-ficha').count() == 0)
    page.locator('#p156-lector button[data-p156-accion="cerrar"]').click()
    page.wait_for_timeout(200)

    # ---------- EXPORTAR PDF ----------
    go(page, 'finanzas', 'rentabilidad')
    check('3.1 Finanzas → Rentabilidad tiene «Descargar PDF»', page.locator('#view button[data-p156-pdf="rentabilidad"]').count() == 1)
    with page.expect_download(timeout=15000) as di:
        page.locator('#view button[data-p156-pdf="rentabilidad"]').click()
    d = di.value
    rent_path = evidence / 'Prueba - Rentabilidad 1.56.0.pdf'
    d.save_as(str(rent_path))
    raw = rent_path.read_bytes()
    txt = pdf_texto(raw)
    ok, msg = pdf_valido(raw)
    check('3.2 PDF de Rentabilidad es un PDF 1.4 válido', ok, msg)
    check('3.3 Nombre del archivo de Rentabilidad', d.suggested_filename == 'Rentabilidad Finca San Nicolas 28-12-2026.pdf', d.suggested_filename)
    check('3.4 Encabezado Finca San Nicolás y título Rentabilidad', 'Finca San Nicolás' in txt and 'Rentabilidad' in txt, txt[:200])
    check('3.5 Período local del registro (10/11/2026 al 28/12/2026)', 'Período: del 10/11/2026 al 28/12/2026' in txt, [l for l in txt.split('\n') if 'Período' in l])
    check('3.6 Fecha y hora de generación local', 'Generado: 28/12/2026, 10:00 a. m. (Bogotá)' in txt, [l for l in txt.split('\n') if 'Generado' in l])
    check('3.7 Resumen con resultado, ventas y caja', 'Resultado provisional' in txt and 'Ventas registradas' in txt and pesitos(91000) in txt and pesitos(1027000) in txt and pesitos(1020000) in txt, txt[:600])
    check('3.8 Tabla Costos por lote con Lot-001 y estado', 'Costos por lote' in txt and 'Lot-001' in txt and 'Estado' in txt, txt[:800])
    check('3.9 Pesos sin decimales en el PDF', re.search(r'\$\s?-?[0-9][0-9.]*,[0-9]', txt) is None, re.findall(r'\$\s?-?[0-9][0-9.,]*', txt))
    check('3.10 Pie con paginación', 'Página 1 de 1' in txt and 'Finca San Nicolás · Documento generado' in txt)

    go(page, 'ventas', 'historial')
    with page.expect_download(timeout=15000) as di:
        page.locator('#view button[data-p156-pdf="ventas"]').click()
    d = di.value
    vent_path = evidence / 'Prueba - Ventas 1.56.0.pdf'
    d.save_as(str(vent_path))
    raw = vent_path.read_bytes()
    txt = pdf_texto(raw)
    ok, msg = pdf_valido(raw)
    check('3.11 PDF de Ventas es válido', ok, msg)
    check('3.12 Nombre del archivo de Ventas', d.suggested_filename == 'Ventas Finca San Nicolas 28-12-2026.pdf', d.suggested_filename)
    check('3.13 Ventas: encabezado, período y resumen', 'Finca San Nicolás' in txt and 'Ventas' in txt and 'Período: del 27/12/2026 al 28/12/2026' in txt and 'Total vendido' in txt and pesitos(91000) in txt and pesitos(47000) in txt and pesitos(44000) in txt, txt[:600])
    check('3.14 Ventas: filas con cliente, códigos, fechas locales y pago', 'Cliente prueba' in txt and 'P-0002' in txt and 'P-0004, P-0005' in txt and '27/12/2026' in txt and '28/12/2026' in txt and 'Crédito' in txt and 'Efectivo' in txt, txt[:900])
    check('3.15 Ventas: fila de totales y sin decimales en pesos', 'Totales' in txt and re.search(r'\$\s?-?[0-9][0-9.]*,[0-9]', txt) is None)
    check('3.16 Ventas: fecha/hora de generación y pie', 'Generado: 28/12/2026, 10:00 a. m. (Bogotá)' in txt and 'Página 1 de 1' in txt)

    go(page, 'respaldo', 'respaldo')
    check('3.17 Respaldos tiene tarjeta «Resumen en PDF» con «Descargar PDF»', page.locator('[data-p156-pdf-card="resumen"] button[data-p156-pdf="resumen"]').count() == 1)
    with page.expect_download(timeout=15000) as di:
        page.locator('button[data-p156-pdf="resumen"]').click()
    d = di.value
    res_path = evidence / 'Prueba - Resumen 1.56.0.pdf'
    d.save_as(str(res_path))
    raw = res_path.read_bytes()
    txt = pdf_texto(raw)
    ok, msg = pdf_valido(raw)
    check('3.18 PDF de Resumen es válido', ok, msg)
    check('3.19 Nombre del archivo de Resumen', d.suggested_filename == 'Resumen Finca San Nicolas 28-12-2026.pdf', d.suggested_filename)
    check('3.20 Resumen: encabezado, período, lotes y alimento', 'Finca San Nicolás' in txt and 'Resumen de la finca' in txt and 'Período: al 28/12/2026' in txt and 'Lot-001' in txt and 'Aves vivas' in txt and 'Alimento inicio' in txt and 'Generado: 28/12/2026, 10:00 a. m. (Bogotá)' in txt, txt[:600])

    # Mecanismo Android: FincaAndroid.exportFile('.pdf', 'application/pdf', contenido)
    page.evaluate("""()=>{window._p156Descargas=[];window.FincaAndroid={exportFile:(n,m,d)=>{window._p156Descargas.push({n,m,len:(d||'').length,head:(d||'').slice(0,8),ascii:!/[^\\x00-\\x7f]/.test(d||''),hasHeader:(d||'').indexOf('Finca San Nicol')>=0});}};}""")
    go(page, 'finanzas', 'rentabilidad')
    page.locator('#view button[data-p156-pdf="rentabilidad"]').click()
    page.wait_for_timeout(500)
    exp = page.evaluate("window._p156Descargas||[]")
    check('3.21 En Android llama a FincaAndroid.exportFile con .pdf', len(exp) == 1 and exp[0]['n'] == 'Rentabilidad Finca San Nicolas 28-12-2026.pdf' and exp[0]['m'] == 'application/pdf', exp)
    check('3.22 El PDF para Android es ASCII y empieza por %PDF-1.4', len(exp) == 1 and exp[0]['head'] == '%PDF-1.4' and exp[0]['ascii'] and exp[0]['len'] > 1000 and exp[0]['hasHeader'], exp)
    page.evaluate("()=>{delete window.FincaAndroid;window._p156Descargas=[];}")

    # PDF de varias páginas (muchas ventas)
    many = page.evaluate("""()=>{
      const orig=structuredClone(db);
      db.sales=[];
      for(let i=0;i<70;i++) db.sales.push({id:'ms'+i,birds:['b2'],bird:'b2',code:'P-'+String(1000+i),client:'c1',price:10000,unit:'lb',shippedGrams:900,total:18000,method:'efectivo',date:'2026-12-20'});
      const pdf=p156PdfVentas();
      db=orig;
      return pdf;
    }""")
    txtm = pdf_texto(many.encode('ascii'))
    okm, msgm = pdf_valido(many.encode('ascii'))
    check('3.23 70 ventas: PDF válido de varias páginas', okm and re.search(r'/Count ([2-9]\d*)', many) is not None, msgm)
    check('3.24 70 ventas: numeración Página 1 de N y Página 2 de N', re.search(r'Página 1 de \d+', txtm) is not None and re.search(r'Página 2 de \d+', txtm) is not None)

    # ---------- APK y parche nativo ----------
    if apk:
        sys.path.insert(0, str(ROOT / 'build'))
        import parche_exportar_156 as parche
        okp, msgp = parche.verificar_apk(str(apk))
        check('4.1 El dex del APK acepta exportar .pdf (parche de 2 bytes)', okp, msgp)
        with zipfile.ZipFile(apk) as z:
            names = set(z.namelist())
        check('4.2 El APK incluye jsQR.js, ui156.js y su licencia', {'assets/jsQR.js', 'assets/ui156.js', 'assets/jsQR-LICENSE.txt'} <= names, sorted(n for n in names if '156' in n or 'jsQR' in n))
        check('4.3 El APK incluye el lector y el generador de PDF en ui156.js', 'p156PdfVentas' in __import__('zipfile').ZipFile(apk).read('assets/ui156.js').decode('utf-8'))

    check('5.1 Sin errores JavaScript en todo el recorrido', len(load_errors) == 0, load_errors[:5])
    shutil.rmtree(tmp, ignore_errors=True)
    ctx.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--apk', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--chrome', default=CHROME)
    args = ap.parse_args()

    if args.assets:
        assets = Path(args.assets)
    else:
        import subprocess
        tmp_assets = Path(tempfile.mkdtemp(prefix='finca-v156-assets-'))
        subprocess.run([sys.executable, str(BUILD), '--version', '1.56.0', '--version-code', '202612065',
                        '--out', str(tmp_assets / 'build.apk'), '--assets-dir', str(tmp_assets)], check=True)
        assets = tmp_assets
    evidence = Path(args.evidence) if args.evidence else Path(tempfile.mkdtemp(prefix='finca-v156-ev-'))
    evidence.mkdir(parents=True, exist_ok=True)
    apk = Path(args.apk) if args.apk else None

    handler = functools.partial(QuietHandler, directory=str(assets))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{port}/'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=args.chrome, headless=True)
            run(browser, url, evidence, apk)
            browser.close()
    finally:
        srv.shutdown()

    failed = [c for c in checks if not c[1]]
    print('\nResumen: %d/%d comprobaciones aprobadas' % (len(checks) - len(failed), len(checks)))
    if failed:
        print('Fallaron:')
        for n, _, d in failed:
            print(' -', n, '::', d)
        sys.exit(1)


if __name__ == '__main__':
    main()
