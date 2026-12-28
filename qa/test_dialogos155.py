#!/usr/bin/env python3
"""Pruebas de los diálogos convertidos a la hoja de la app (1.55.0).

Verifica que los 13 `confirm` nativos convertidos abren la hoja (diálogo) de la
app con await, que Cancelar no guarda y que «Sí, continuar» sí guarda; y que solo
queda 1 `confirm` nativo: la pregunta de salida del botón atrás de Android en
Inicio con un formulario sin guardar (el puente nativo necesita un booleano
síncrono).

Sin --assets construye los assets desde src/ con la versión de version.json
(o usa --assets de un build/APK) y ejecuta con Chromium/Playwright y datos
sintéticos (nunca datos privados).

Uso:
  python3 qa/test_dialogos155.py [--assets carpeta] [--evidence carpeta] [--keep]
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
dialogs = []
load_errors = []


def normtxt(t):
    return re.sub(r'[\s\u00a0\u202f]+', ' ', str(t or '')).strip()


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else (' :: ' + str(detail))))


def make_data(birth='2026-12-08', lot_id='L1', lot_name='Lote de prueba A'):
    return {
        'lots': [{
            'id': lot_id, 'name': lot_name, 'birth': birth, 'arrival': birth,
            'arrivalAge': 0, 'arrivalTime': '05:00', 'initial': 40, 'target': 42, 'corral': '1'
        }],
        'moves': [
            {'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': birth, 'receivedAt': birth + 'T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE', 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': birth, 'receivedAt': birth + 'T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'B-1', 'type': 'beneficio', 'lot': lot_id, 'qty': 2, 'date': '2026-12-27'},
        ],
        'clients': [{'id': 'c1', 'name': 'Cliente prueba'}],
        'birds': [
            {'id': 'b1', 'lot': lot_id, 'code': 'P-0001', 'grams': 900, 'weight': 1.8, 'date': '2026-12-27', 'sold': False},
            {'id': 'b2', 'lot': lot_id, 'code': 'P-0002', 'grams': 900, 'weight': 1.8, 'date': '2026-12-27', 'sold': False},
        ],
        'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


def boot_fixed(browser, url, data, iso_utc='2026-12-28T15:00:00Z'):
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
      })();
    """)
    page = ctx.new_page()
    page.on('pageerror', lambda e: load_errors.append(str(e)))
    page.on('dialog', lambda d: (dialogs.append((d.type, d.message)), d.accept()))
    page.goto(url + 'index.html')
    page.evaluate("""([d,n])=>{localStorage.setItem('avicola_san_nicolas_v1',JSON.stringify(d));localStorage.setItem('__qa_now',String(n));}""", [data, ts])
    page.reload()
    page.wait_for_selector('#view .dash-shell', timeout=20000)
    page.wait_for_timeout(900)
    return ctx, page


def open_all(page):
    page.evaluate("document.querySelectorAll('#view details, #view details details').forEach(d=>d.open=true)")
    page.wait_for_timeout(120)


def go(page, mod, tab=''):
    page.evaluate("([m,t])=>{goTab(m,t);return true}", [mod, tab])
    page.wait_for_timeout(450)
    open_all(page)


def wait_sheet(page, timeout=4000):
    page.wait_for_selector('dialog.p2-dialogo[open]', timeout=timeout)
    page.wait_for_timeout(80)
    return normtxt(page.locator('dialog.p2-dialogo[open]').inner_text())


def click_sheet(page, label):
    page.locator('dialog.p2-dialogo[open] button:has-text("%s")' % label).first.click()
    page.wait_for_timeout(350)


def toast_text(page):
    return page.evaluate("(()=>{const t=document.getElementById('toast141');return t&&!t.hidden?t.textContent:''})()")


def submit_form(page, selector):
    page.locator(selector + ' button').last.click()


def fill_compra(page, kg='40', cost='80000', method='nequi', item='engorde'):
    open_all(page)
    f = 'form[data-action="compra"]'
    page.locator(f + ' select[name="item"]').select_option(item)
    page.locator(f + ' input[name="foodKg"]').fill(kg)
    page.locator(f + ' input[name="cost"]').fill(cost)
    page.locator(f + ' select[name="method"]').select_option(method)
    page.wait_for_timeout(120)


def fill_gasto(page, qty='10', cost='1234', mode='total', method='efectivo', item='melaza'):
    open_all(page)
    g = 'form[data-action="gasto-directo"]'
    page.locator(g + ' select[name="item"]').select_option(item)
    page.locator(g + ' input[name="qty"]').fill(qty)
    page.locator(g + ' input[name="cost"]').fill(cost)
    page.locator(g + ' select[name="paymentMode"]').select_option(mode)
    page.evaluate("()=>syncExpense132()")
    page.wait_for_timeout(100)
    if mode != 'credito':
        page.locator(g + ' select[name="method"]').select_option(method)
    page.wait_for_timeout(150)


def fill_venta(page, price='12350', method='efectivo'):
    open_all(page)
    v = 'form[data-action="venta"]'
    cb = page.locator(v + ' input[name="birds"][value="b1"]')
    if not cb.is_checked():
        cb.check()
    page.locator(v + ' input[name="price"]').fill(price)
    page.locator(v + ' select[name="method"]').select_option(method)
    page.locator(v + ' input[name="price"]').dispatch_event('input')
    page.wait_for_timeout(150)


def fill_saldos(page, nequi='1200000', cash='1300000'):
    open_all(page)
    s = 'form[data-action="saldos"]'
    page.locator(s + ' input[name="nequi"]').fill(nequi)
    page.locator(s + ' input[name="cash"]').fill(cash)
    page.wait_for_timeout(100)


def run_scenarios(url, evidence, assets):
    evidence.mkdir(parents=True, exist_ok=True)
    html = (Path(assets) / 'index.html').read_text(encoding='utf-8')
    n_confirm = html.count('confirm(')
    i = html.find('confirm(')
    i_ab = html.find('function androidBackRecord')
    i_hist = html.find('async function onHistoryBack')
    check('0.1 Solo queda 1 confirm nativo en el código', n_confirm == 1, n_confirm)
    check('0.2 El confirm que queda es el del botón atrás de Android en Inicio (respuesta síncrona)',
          i_ab >= 0 and i_ab < i < i_hist and '¿Salir sin guardar los cambios?' in html[i:i + 80], html[i - 60:i + 80])
    check('0.3 Sin prompt() nativos', html.count('prompt(') == 0 or 'p2texto' in html and html.count('prompt(') == 0, html.count('prompt('))

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # ------------------------------------------------------------------
        # 1. Compra de alimento: «Registrar…» y compra duplicada (checkPossibleDuplicate)
        # ------------------------------------------------------------------
        ctx, page = boot_fixed(browser, url, make_data())
        before_moves = page.evaluate("db.moves.filter(m=>m.type==='compra').length")
        go(page, 'inventario', 'entradas')
        f = 'form[data-action="compra"]'
        fill_compra(page)
        submit_form(page, f)
        hoja = wait_sheet(page)
        check('1.1 Compra de alimento pregunta con la hoja (no confirm nativo)',
              'Registrar Italcol Súper Pollo Engorde Dorado' in hoja and 'Sí, continuar' in hoja and 'Cancelar' in hoja, hoja)
        page.screenshot(path=str(evidence / 'dialogo-compra.png'))
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        moved = page.evaluate("db.moves.filter(m=>m.type==='compra').length")
        check('1.2 Cancelar la compra no guarda y avisa «Compra cancelada.»', moved == before_moves and 'Compra cancelada.' in (toast_text(page) or ''), [moved, toast_text(page)])
        fill_compra(page)
        submit_form(page, f)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(350)
        saved = page.evaluate("(()=>{const ms=db.moves.filter(m=>m.type==='compra'&&m.item==='engorde'&&m.qty===40&&m.date==='2026-12-28');return {n:ms.length,stored:JSON.parse(localStorage.getItem('avicola_san_nicolas_v1')||'{}').moves.filter(m=>m.type==='compra'&&m.qty===40).length}})()")
        check('1.3 Aceptar la hoja guarda la compra (también en localStorage)', saved['n'] == 1 and saved['stored'] == 1, saved)
        # Misma compra otra vez: primero «Registrar…» y después el aviso de duplicado
        fill_compra(page)
        submit_form(page, f)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        hoja2 = wait_sheet(page)
        check('1.4 Compra repetida: la hoja pregunta si es OTRA compra diferente',
              'Ya existe una entrada de 40 kg' in hoja2 and '¿Confirmas que es OTRA compra diferente?' in hoja2, hoja2)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        after = page.evaluate("db.moves.filter(m=>m.type==='compra'&&m.item==='engorde'&&m.qty===40).length")
        check('1.5 Cancelar el duplicado no crea otra compra y avisa', after == 1 and 'No se creó otra compra' in (toast_text(page) or ''), [after, toast_text(page)])
        fill_compra(page)
        submit_form(page, f)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(350)
        after2 = page.evaluate("db.moves.filter(m=>m.type==='compra'&&m.item==='engorde'&&m.qty===40).length")
        check('1.6 Aceptar el duplicado registra la otra compra', after2 == 2, after2)

        # ------------------------------------------------------------------
        # 2. Gasto directo: redondeo de pago en efectivo (confirmedPayment136) y duplicado
        # ------------------------------------------------------------------
        go(page, 'finanzas', 'gastos')
        g = 'form[data-action="gasto-directo"]'
        fill_gasto(page)
        submit_form(page, g)
        hoja = wait_sheet(page)
        check('2.1 Pago en efectivo con ajuste: la hoja muestra valor exacto, efectivo real y ajuste',
              'Valor aplicado:' in hoja and 'Efectivo real:' in hoja and 'Ajuste:' in hoja and '¿Confirmas?' in hoja, hoja)
        page.screenshot(path=str(evidence / 'dialogo-pago-redondeo.png'))
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        n_mel = page.evaluate("db.moves.filter(m=>m.type==='compra'&&m.item==='insumos'&&m.cost===1234).length")
        check('2.2 Cancelar el pago redondeado no guarda el gasto', n_mel == 0 and 'Pago cancelado' in (toast_text(page) or ''), [n_mel, toast_text(page)])
        fill_gasto(page)
        submit_form(page, g)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(400)
        pago = page.evaluate("(()=>{const p=db.payments.find(x=>x.purchase&&x.amount===1250);return p?{amount:p.amount,applied:p.applied,rounding:p.rounding}:null})()")
        check('2.3 Aceptar guarda el gasto con el pago redondeado ($ 1.250 aplicado $ 1.234)', pago and pago['amount'] == 1250 and pago['applied'] == 1234 and pago['rounding'] == 16, pago)
        # Duplicado de gasto directo (mismo insumo, cantidad, fecha y valor), a crédito
        fill_gasto(page, mode='credito')
        submit_form(page, g)
        hoja = wait_sheet(page)
        check('2.4 Gasto directo repetido: la hoja pregunta «¿Es otra compra diferente?»',
              'Ya existe una compra de este insumo, cantidad y valor en la misma fecha' in hoja, hoja)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(250)
        n_ins = page.evaluate("db.moves.filter(m=>m.type==='compra'&&m.item==='insumos'&&m.cost===1234).length")
        check('2.5 Cancelar el duplicado de gasto no agrega otro', n_ins == 1 and 'No se registró un duplicado.' in (toast_text(page) or ''), [n_ins, toast_text(page)])
        fill_gasto(page, mode='credito')
        submit_form(page, g)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(350)
        n_ins2 = page.evaluate("db.moves.filter(m=>m.type==='compra'&&m.item==='insumos'&&m.cost===1234).length")
        check('2.6 Aceptar el duplicado de gasto lo agrega', n_ins2 == 2, n_ins2)

        # ------------------------------------------------------------------
        # 3. Venta de contado con redondeo (confirmedBill136) por el formulario
        # ------------------------------------------------------------------
        go(page, 'ventas', 'nueva')
        v = 'form[data-action="venta"]'
        fill_venta(page)
        submit_form(page, v)
        hoja = wait_sheet(page)
        check('3.1 Venta en efectivo con ajuste: la hoja muestra valor exacto, cobro y ajuste',
              'Valor exacto:' in hoja and 'Cobro en efectivo:' in hoja and 'Ajuste:' in hoja and '¿Confirmas?' in hoja, hoja)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        ns = page.evaluate("db.sales.length")
        check('3.2 Cancelar la venta no guarda y avisa «Venta cancelada»', ns == 0 and 'Venta cancelada' in (toast_text(page) or ''), [ns, toast_text(page)])
        fill_venta(page)
        submit_form(page, v)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(400)
        venta = page.evaluate("(()=>{const s=db.sales[0];return s?{exact:s.exact,total:s.total,rounding:s.rounding,method:s.method}:null})()")
        check('3.3 Aceptar guarda la venta con el cobro redondeado ($ 22.250 de $ 22.230)', venta and venta['exact'] == 22230 and venta['total'] == 22250 and venta['rounding'] == 20, venta)

        # ------------------------------------------------------------------
        # 4. Saldos de apertura (con pagos registrados)
        # ------------------------------------------------------------------
        go(page, 'finanzas', 'saldos')
        s = 'form[data-action="saldos"]'
        fill_saldos(page)
        submit_form(page, s)
        hoja = wait_sheet(page)
        check('4.1 Saldos de apertura: la hoja pregunta si corregir los saldos', '¿Corregir los saldos de apertura? Se conservan todos los movimientos.' in hoja, hoja)
        page.screenshot(path=str(evidence / 'dialogo-saldos-apertura.png'))
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        open1 = page.evaluate("[db.openingNequi,db.openingCash]")
        check('4.2 Cancelar no cambia los saldos de apertura', open1 == [1000000, 1000000], open1)
        fill_saldos(page)
        submit_form(page, s)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(350)
        open2 = page.evaluate("[db.openingNequi,db.openingCash,db.correctionLog.filter(c=>c.kind==='opening').length]")
        check('4.3 Aceptar cambia los saldos y deja el registro de corrección', open2 == [1200000, 1300000, 1], open2)

        # ------------------------------------------------------------------
        # 5. Corregir registro: «¿Guardar la corrección?» (openEdit) y salir sin guardar (leaveEditor)
        # ------------------------------------------------------------------
        go(page, 'finanzas', 'caja')
        pay_id = page.evaluate("(db.payments.find(p=>p.purchase&&p.amount===1250)||{}).id")
        page.locator('#view button[data-kind="payment"][data-key="%s"]' % pay_id).first.click()
        page.wait_for_timeout(350)
        ef = '.inline-edit form.edit-form'
        check('5.1 Formulario de corrección de pago abierto', page.locator(ef).count() == 1)
        amt = page.locator(ef + ' input[name="amount"]')
        amt.fill('1230')
        amt.dispatch_event('input')
        page.wait_for_timeout(200)
        check('5.2 La vista previa de la corrección aparece en el formulario', page.locator(ef + ' .ex141').count() == 1)
        page.locator(ef + ' button.btn').last.click()
        hoja = wait_sheet(page)
        check('5.3 Guardar corrección pregunta con la hoja «¿Guardar la corrección?»', '¿Guardar la corrección?' in hoja, hoja[:200])
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        check('5.4 Cancelar conserva el formulario abierto sin guardar', page.locator(ef).count() == 1 and page.evaluate("db.payments.some(p=>p.applied===1234)"))
        # Salir sin guardar: el formulario está sucio; navegar pregunta con la hoja
        amt.fill('1229')
        amt.dispatch_event('input')
        page.wait_for_timeout(150)
        go(page, 'inicio', '')
        hoja = wait_sheet(page)
        check('5.5 Salir con cambios sin guardar pregunta con la hoja', '¿Salir sin guardar los cambios?' in hoja and 'Sí, continuar' in hoja, hoja)
        page.screenshot(path=str(evidence / 'dialogo-salir-sin-guardar.png'))
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(300)
        check('5.6 Cancelar la salida mantiene la pantalla y el formulario', page.evaluate("document.body.dataset.page") == 'finanzas' and page.locator(ef).count() == 1, page.evaluate("document.body.dataset.page"))
        go(page, 'inicio', '')
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(350)
        check('5.7 Aceptar la salida navega a Inicio sin guardar la corrección',
              page.evaluate("document.body.dataset.page") == 'inicio' and page.evaluate("db.payments.some(p=>p.applied===1234)"), page.evaluate("document.body.dataset.page"))

        ctx.close()

        # ------------------------------------------------------------------
        # 5b. Botón atrás de Android en Inicio (contexto nuevo, sin historial de navegación)
        # ------------------------------------------------------------------
        ctx, page = boot_fixed(browser, url, make_data())
        back0 = page.evaluate("androidBackRecord()")
        check('5.8 Botón atrás de Android en Inicio sin cambios sin guardar devuelve false (salida nativa)', back0 is False, back0)
        before_dlg = len(dialogs)
        page.evaluate("""()=>{const f=document.createElement('form');f.dataset.dirty='1';f.id='qa-dirty';f.innerHTML='<input value="x">';document.body.appendChild(f);}""")
        back1 = page.evaluate("androidBackRecord()")
        dlg_back = dialogs[before_dlg:]
        page.evaluate("document.getElementById('qa-dirty').remove()")
        check('5.9 Con cambios sin guardar en Inicio el botón atrás usa la pregunta nativa (síncrona) y, aceptada, devuelve false para salir',
              back1 is False and len(dlg_back) == 1 and dlg_back[0][0] == 'confirm' and '¿Salir sin guardar los cambios?' in dlg_back[0][1], [back1, dlg_back])
        ctx.close()

        # ------------------------------------------------------------------
        # 6. Importar copia: «Revisar restauración» (preview137) con la hoja
        # ------------------------------------------------------------------
        ctx, page = boot_fixed(browser, url, make_data())
        page.evaluate("(()=>{window.__prev=null; preview137(structuredClone(db)).then(v=>window.__prev=v); return true;})()")
        hoja = wait_sheet(page)
        check('6.1 Restaurar copia pregunta con la hoja «Revisar restauración»',
              'Revisar restauración' in hoja and 'Actual → Copia' in hoja and '¿Reemplazar todos los datos?' in hoja, hoja[:220])
        page.screenshot(path=str(evidence / 'dialogo-restaurar-copia.png'))
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(250)
        check('6.2 Cancelar la restauración devuelve false', page.evaluate("window.__prev") is False)
        page.evaluate("(()=>{window.__prev=null; preview137(structuredClone(db)).then(v=>window.__prev=v); return true;})()")
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(250)
        check('6.3 Aceptar la restauración devuelve true', page.evaluate("window.__prev") is True)
        ctx.close()

        # ------------------------------------------------------------------
        # 7. setSubstitution antiguo: «¿También suministraste con iniciación…?»
        # ------------------------------------------------------------------
        d7 = make_data(birth='2026-11-28')  # día 30 el 28 dic
        d7['birds'] = []
        d7['moves'] = []  # sin existencias: autoFeedToday no puede crear las raciones de hoy
        ctx, page = boot_fixed(browser, url, d7)
        res7 = page.evaluate("""(()=>{window.__sub=null;(async()=>{try{await setSubstitution('L1',true);window.__sub='ok';}catch(e){window.__sub='err:'+e.message;}})();return true;})()""")
        hoja = wait_sheet(page)
        check('7.1 setSubstitution antiguo pregunta con la hoja por las raciones pendientes de hoy',
              '¿También suministraste con iniciación las raciones pendientes de hoy?' in hoja, hoja)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(400)
        sub7 = page.evaluate("(()=>{const r=(db.feedSubstitutions||[]).find(x=>x.lot==='L1'&&!x.end);return r?r.start:null})()")
        check('7.2 Aceptar arranca la sustitución desde la ración de las 6:00 de hoy', sub7 == '2026-12-28T11:00:00.000Z', sub7)
        ctx.close()

        # ------------------------------------------------------------------
        # 8. Ración con iniciación en engorde (registerMealFromLedger136) y saldo insuficiente (confirmMeal)
        # ------------------------------------------------------------------
        d8 = make_data(birth='2026-11-28')  # día 30
        d8['birds'] = []
        d8['moves'] = [{'id': 'C-INICIO', 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
                        'date': '2026-11-28', 'receivedAt': '2026-11-28T10:00:00.000Z', 'method': 'efectivo'}]
        ctx, page = boot_fixed(browser, url, d8)  # 10:00 Bogotá, 6:00 pasadas sin engorde
        res8 = page.evaluate("""(()=>{window.__r=null;(async()=>{try{window.__r={ok:true,r:await registerMealFromLedger136({lot:'L1',day:'2026-12-28',slotHour:'6',qty:'1.5',item:'inicio'})};}catch(e){window.__r={ok:false,err:e.message};}})();return true;})()""")
        hoja = wait_sheet(page)
        check('8.1 Ración con iniciación en engorde pregunta con la hoja',
              '¿Suministraste iniciación en esta ración de engorde?' in hoja, hoja)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(350)
        r8 = page.evaluate("window.__r")
        check('8.2 Cancelar no registra la ración y devuelve «Registro cancelado.»', r8 and r8.get('ok') is False and 'Registro cancelado.' in r8.get('err', ''), r8)
        page.evaluate("""(()=>{window.__r=null;(async()=>{try{window.__r={ok:true,r:await registerMealFromLedger136({lot:'L1',day:'2026-12-28',slotHour:'6',qty:'1.5',item:'inicio'})};}catch(e){window.__r={ok:false,err:e.message};}})();return true;})()""")
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(450)
        r8b = page.evaluate("window.__r")
        reg = page.evaluate("(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return m&&m.mealRecords&&m.mealRecords[0]?{item:m.mealRecords[0].item,g:m.mealRecords[0].grams}:null})()")
        check('8.3 Aceptar registra la ración como iniciación (1500 g)', r8b and r8b.get('ok') is True and reg and reg['item'] == 'inicio' and reg['g'] == 1500, [r8b, reg])

        d9 = make_data(birth='2026-11-28')  # día 30
        d9['birds'] = []
        d9['moves'] = [{'id': 'C-ULT', 'type': 'compra', 'item': 'engorde', 'qty': 10, 'cost': 100000,
                        'date': '2026-12-28', 'receivedAt': '2026-12-28T13:00:00.000Z', 'method': 'efectivo'}]  # 08:00 Bogotá
        ctx, page = boot_fixed(browser, url, d9)  # 10:00 Bogotá: a las 6:00 no había engorde
        res9 = page.evaluate("""(()=>{window.__r=null;(async()=>{try{await confirmMeal({lot:'L1',day:'2026-12-28',slot:0,grams:1000});window.__r={ok:true};}catch(e){window.__r={ok:false,err:e.message};}})();return true;})()""")
        hoja = wait_sheet(page)
        check('9.1 Ración con saldo insuficiente a esa hora pregunta con la hoja',
              'No había saldo suficiente a ese horario' in hoja and '¿Confirmas que suministraste esta ración AHORA' in hoja, hoja)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(350)
        r9 = page.evaluate("window.__r")
        check('9.2 Cancelar no registra la ración', r9 and r9.get('ok') is False and 'conciliación de existencias' in r9.get('err', ''), r9)
        page.evaluate("""(()=>{window.__r=null;(async()=>{try{await confirmMeal({lot:'L1',day:'2026-12-28',slot:0,grams:1000});window.__r={ok:true};}catch(e){window.__r={ok:false,err:e.message};}})();return true;})()""")
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(450)
        r9b = page.evaluate("window.__r")
        reg9 = page.evaluate("(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return m&&m.mealRecords&&m.mealRecords[0]?{g:m.mealRecords[0].grams,sup:!!m.mealRecords[0].suppliedAt}:null})()")
        check('9.3 Aceptar registra la ración con suministro ahora', r9b and r9b.get('ok') is True and reg9 and reg9['g'] == 1000 and reg9['sup'], [r9b, reg9])
        ctx.close()

        # ------------------------------------------------------------------
        # 10. Apertura de bulto con comida ya registrada (classifyOpenedPackage)
        # ------------------------------------------------------------------
        d10 = make_data(birth='2026-11-28')  # día 30
        d10['birds'] = []
        d10['moves'] = [
            {'id': 'C-ENG0', 'type': 'compra', 'item': 'engorde', 'qty': 50, 'cost': 500000,
             'date': '2026-11-28', 'receivedAt': '2026-11-28T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENG1', 'type': 'compra', 'item': 'engorde', 'qty': 40, 'cost': 400000,
             'date': '2026-12-28', 'receivedAt': '2026-12-28T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENG2', 'type': 'compra', 'item': 'engorde', 'qty': 40, 'cost': 410000,
             'date': '2026-12-28', 'receivedAt': '2026-12-28T10:00:00.000Z', 'method': 'efectivo'},
        ]
        ctx, page = boot_fixed(browser, url, d10, '2026-12-28T23:30:00Z')  # 18:30 Bogotá, día 30
        page.wait_for_timeout(900)
        have_log = page.evaluate("(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return m&&m.mealRecords?Object.keys(m.mealRecords).sort():null})()")
        check('10.0 Raciones del día registradas (6:00 y 17:00) para probar la apertura del bulto', have_log == ['0', '1'], have_log)

        def abrir_bulto(pid, hour, minuto):
            page.evaluate("id=>classifyOpenedPackage({dataset:{id}})", pid)
            page.wait_for_selector('dialog.stock-count[open]', timeout=3000)
            dlg = page.locator('dialog.stock-count[open]')
            dlg.locator('select[name="hour"]').select_option(str(hour))
            dlg.locator('select[name="minute"]').select_option(str(minuto))
            dlg.locator('select[name="period"]').select_option('PM')
            dlg.locator('input[name="kg"]').fill('40')
            dlg.locator('button.btn:has-text("Guardar apertura")').click()

        abrir_bulto('C-ENG1', 6, 0)
        hoja = wait_sheet(page)
        check('10.1 Abrir bulto con la comida de las 17:00 ya registrada pregunta con la hoja',
              '¿La comida de 5:00 p. m. ya registrada se suministró con este bulto al abrirlo?' in hoja, hoja)
        click_sheet(page, 'Cancelar')
        page.wait_for_timeout(400)
        st10 = page.evaluate("(()=>{const m=db.moves.find(x=>x.id==='C-ENG1');const l=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return {opened:m.packageInfo&&m.packageInfo.opened.length,src:l.mealRecords[1].source||'',sup:l.mealRecords[1].suppliedAt||''}})()")
        check('10.2 Cancelar guarda la apertura pero no marca la comida como de este bulto',
              st10['opened'] == 1 and st10['src'] == 'ross-schedule' and st10['sup'] == '', st10)
        abrir_bulto('C-ENG2', 5, 45)
        wait_sheet(page)
        click_sheet(page, 'Sí, continuar')
        page.wait_for_timeout(450)
        st10b = page.evaluate("(()=>{const m=db.moves.find(x=>x.id==='C-ENG2');const l=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return {opened:m.packageInfo&&m.packageInfo.opened.length,src:l.mealRecords[1].source||'',sup:l.mealRecords[1].suppliedAt||''}})()")
        check('10.3 Aceptar marca la comida de las 17:00 con el bulto recién abierto',
              st10b['opened'] == 1 and st10b['src'] == 'apertura-bulto-confirmada' and st10b['sup'].startswith('2026-12-28T22:45'), st10b)
        ctx.close()

        browser.close()

    check('Z. Sin errores JavaScript en los escenarios', not load_errors, load_errors[:5])
    unexpected = [d for d in dialogs if not (d[0] == 'confirm' and '¿Salir sin guardar los cambios?' in d[1])]
    check('Y. Sin diálogos nativos inesperados (solo el confirm del botón atrás de Android)', not unexpected and len(dialogs) == 1, [len(dialogs), unexpected[:2]])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='dlg155-qa-'))
    evidence = Path(args.evidence) if args.evidence else tmp / 'evidencias'
    try:
        assets = Path(args.assets) if args.assets else tmp / 'assets'
        if not args.assets:
            vj = json.loads(VERSION_JSON.read_text(encoding='utf-8'))
            subprocess.run([sys.executable, str(BUILD), '--version', vj['versionName'],
                            '--version-code', str(vj['versionCode']), '--out', str(tmp / 'build-qa.apk'),
                            '--assets-dir', str(assets)], check=True)
        handler = functools.partial(QuietHandler, directory=str(assets))
        srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
        port = srv.server_address[1]
        thread = threading.Thread(target=srv.serve_forever, daemon=True)
        thread.start()
        url = f'http://127.0.0.1:{port}/'
        print('Assets:', assets, 'URL:', url)
        run_scenarios(url, evidence, assets)
        srv.shutdown()
    finally:
        if not args.keep:
            shutil.rmtree(tmp, ignore_errors=True)
    failed = [c for c in checks if not c[1]]
    print('\nResumen: %d/%d comprobaciones aprobadas' % (len(checks) - len(failed), len(checks)))
    if failed:
        print('Fallidas:')
        for name, _, detail in failed:
            print(' -', name, '::', detail)
        raise SystemExit(1)
    print('Todas las comprobaciones aprobadas.')


if __name__ == '__main__':
    main()
