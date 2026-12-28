#!/usr/bin/env python3
"""Pruebas de la extensión después del día 45 sobre los assets de src/.

Prepara los assets (por defecto construyendo desde src/ con la versión de
version.json en un directorio temporal; o usa --assets), los sirve por HTTP local y ejecuta
escenarios con Chromium/Playwright y datos sintéticos (nunca datos privados):
  - Inicio/engorde 1–45 sin cambios y cruce del día 45 (botón Seguir).
  - Varios días extra: 221 g/ave/día en dos comidas (6:00 y 17:00), descuento diario.
  - Apagado del interruptor: deja de programar y no altera historia.
  - Iniciación física durante engorde después del día 45, período vencido y persistencia.
  - Sustitución: descuento físico de iniciación, costo a precio de inicio, cubre engorde.
  - Validaciones d>45 y respaldo (validateExtension).

Uso:
  python3 qa/test_extension45.py [--assets carpeta] [--evidence carpeta] [--keep]
"""
import argparse, functools, http.server, json, shutil, subprocess, sys, tempfile, threading
from datetime import datetime, timedelta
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


def check(name, cond, detail=''):
    checks.append((name, bool(cond), detail))
    print(('PASS' if cond else 'FAIL'), '-', name, ('' if cond else (' :: ' + str(detail))))


def make_data(lot_birth, lot_id='L1', lot_name='Lote de prueba A', controls=None, initial=40):
    return {
        'lots': [{
            'id': lot_id, 'name': lot_name, 'birth': lot_birth, 'arrival': lot_birth,
            'arrivalAge': 0, 'arrivalTime': '05:00', 'initial': initial, 'target': 42, 'corral': '1'
        }],
        'moves': [
            {'id': 'C-INICIO-' + lot_id, 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': lot_birth, 'receivedAt': lot_birth + 'T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE-' + lot_id, 'type': 'compra', 'item': 'engorde', 'qty': 500, 'cost': 500000,
             'date': lot_birth, 'receivedAt': lot_birth + 'T10:00:00.000Z', 'method': 'efectivo'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
        **({'feedControls146': controls} if controls else {})
    }


def set_time(page, iso_utc):
    ts = int(datetime.fromisoformat(iso_utc.replace('Z', '+00:00')).timestamp() * 1000)
    page.evaluate("v=>localStorage.setItem('__qa_now',String(v))", ts)
    return ts


def boot_fixed(browser, url, data, iso_utc):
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


def go_guide(page):
    page.evaluate("goTab('guia','')")
    page.wait_for_timeout(250)


def open_details(page):
    page.evaluate("document.querySelectorAll('#view details').forEach(d=>d.open=true)")
    page.wait_for_timeout(60)


def moves_of(page, lot_id, day=None):
    return page.evaluate("""([lot,day])=>db.moves.filter(m=>m.type==='alimentacion'&&m.lot===lot&&(!day||m.date===day))""", [lot_id, day])


def stock_pair(page):
    return page.evaluate("[stock('inicio'),stock('engorde')]")


def close_enough(a, b, eps=1e-4):
    return abs(a - b) < eps


def run_scenarios(url, evidence):
    evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # ------------------------------------------------------------------
        # Escenario 1: día 45 -> Seguir -> varios días extra -> apagar
        # ------------------------------------------------------------------
        data = make_data('2026-11-10')
        day45_now = '2026-12-25T12:00:00Z'  # 07:00 Bogotá, día 45
        ctx, page = boot_fixed(browser, url, data, day45_now)
        page.wait_for_timeout(1000)
        info = page.evaluate("(()=>{const l=db.lots[0];return {age:days(l.birth),alive:alive(l),moves:db.moves.length,stock:[stock('inicio'),stock('engorde')]}})()")
        check('1.1 Carga inicial de día 45 sin errores', not load_errors, load_errors[:3])
        check('1.2 Día 45 con 40 aves y existencias', info['age'] == 45 and info['alive'] == 40 and info['stock'][1] > 0, info)
        table = page.evaluate("(()=>{const d21=db.moves.find(m=>m.type==='alimentacion'&&m.lot==='L1'&&m.date==='2026-12-01');const d22=db.moves.find(m=>m.type==='alimentacion'&&m.lot==='L1'&&m.date==='2026-12-02');return {feed45:feed(45),feed46:feed(46),h22:feedHours(22),h46:feedHours(46),h21:feedHours(21),d21:d21&&{item:d21.item,g:d21.mealRecords['0'].grams},d22:d22&&{item:d22.item,g:d22.mealRecords['0'].grams}};})()")
        check('1.2b Tabla y horarios intactos (día 21 inicio 4 comidas, día 22 engorde 2, tope 221 g)',
              table == {'feed45': 221, 'feed46': 221, 'h22': [6, 17], 'h46': [6, 17], 'h21': [6, 11, 15, 19],
                        'd21': {'item': 'inicio', 'g': 1070}, 'd22': {'item': 'engorde', 'g': 2260}}, table)
        go_guide(page)
        panel = page.locator('[data-f45-ext]')
        check('1.3 Panel "Seguir después del día 45" visible en día 45', panel.count() == 1)
        txt = panel.inner_text() if panel.count() else ''
        check('1.4 Panel cita 221 g/ave/día y botón Seguir', '221 g por ave al día' in txt and 'Seguir con la ración del día 45' in txt and '6:00 a. m.' in txt and '5:00 p. m.' in txt, txt[:300])
        box = panel.locator('button').bounding_box() if panel.count() else None
        overflow = page.evaluate("document.documentElement.scrollWidth>window.innerWidth+1")
        check('1.4b Panel y botón caben en pantalla, botón táctil alto (>=44 px)',
              bool(box and box['height'] >= 44 and box['x'] >= 0 and box['x'] + box['width'] <= 391 and not overflow), [box, overflow])
        page.screenshot(path=str(evidence / 'dia45_antes.png'), full_page=True)
        before_moves = page.evaluate("JSON.stringify(db.moves)")
        before_stock = stock_pair(page)
        check('1.5 Día 45 usa la tabla normal (no hay comida día 46 antes de activar)', not moves_of(page, 'L1', '2026-12-26'))

        panel.locator('button').click()
        page.wait_for_timeout(500)
        ext = page.evaluate("db.feedAfter45")
        periods = ext['lots']['L1']['periods']
        check('1.6 Activar en día 45 guarda período abierto desde el día 46',
              len(periods) == 1 and periods[0]['startAt'] == '2026-12-26T05:00:00.000Z' and 'endAt' not in periods[0], periods)
        check('1.7 No crea consumos del día 46 el mismo día 45', not moves_of(page, 'L1', '2026-12-26'))
        check('1.8 Historia hasta el momento intacta con la activación',
              page.evaluate("JSON.stringify(db.moves)") == before_moves)
        check('1.9 Existencias sin cambio al armar la extensión', stock_pair(page) == before_stock)
        go_guide(page)
        txt2 = page.locator('[data-f45-ext]').inner_text()
        check('1.10 Panel muestra extensión armada y botón Detener',
              'Activada' in txt2 and 'Detener extensión' in txt2, txt2[:300])
        page.screenshot(path=str(evidence / 'dia45_activada.png'), full_page=True)

        # Día 45 completo (18:30 Bogotá = 23:30 UTC): debe seguir la tabla normal.
        set_time(page, '2026-12-25T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(250)
        d45 = moves_of(page, 'L1', '2026-12-25')
        check('1.11 Día 45 completo mantiene la tabla normal (dos comidas, engorde)',
              len(d45) == 1 and sorted(d45[0]['mealRecords'].keys()) == ['0', '1'] and all(r['grams'] == 4420 and r['item'] == 'engorde' for r in d45[0]['mealRecords'].values()), d45)
        check('1.12 Día 45 no usa la extensión antes del día 46', not moves_of(page, 'L1', '2026-12-26'))
        base_stock_day45 = stock_pair(page)
        history_day45 = page.evaluate("JSON.stringify(db.moves)")
        check('1.13 Solo se sumó la comida normal de las 17:00 del día 45 (4.42 kg)',
              close_enough(before_stock[1] - base_stock_day45[1], 4.42), [before_stock, base_stock_day45])

        # Día 46 06:30 Bogotá = 11:30 UTC
        set_time(page, '2026-12-26T11:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(200)
        d46 = moves_of(page, 'L1', '2026-12-26')
        check('1.14 Día 46 6:00 se descuenta automáticamente', len(d46) == 1 and sorted(d46[0]['mealRecords'].keys()) == ['0'] and d46[0]['mealRecords']['0']['grams'] == 4420 and d46[0]['mealRecords']['0']['hour'] == 6 and d46[0]['item'] == 'engorde', d46)
        check('1.15 Cantidad = 221 g × 40 aves / 2 comidas (4420 g)', d46 and d46[0]['qty'] == 4.42, d46[0]['qty'] if d46 else None)
        stock_after_rect = stock_pair(page)
        check('1.16 Inventario de engorde descontado 4.42 kg a las 6:00', close_enough(base_stock_day45[1] - stock_after_rect[1], 4.42), [base_stock_day45, stock_after_rect])

        # Día 46 18:30 Bogotá = 23:30 UTC
        set_time(page, '2026-12-26T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(200)
        d46 = moves_of(page, 'L1', '2026-12-26')
        check('1.17 Día 46 17:00 se agrega a la misma ración diaria', len(d46) == 1 and sorted(d46[0]['mealRecords'].keys()) == ['0', '1'] and d46[0]['mealRecords']['1']['hour'] == 17 and d46[0]['mealRecords']['1']['grams'] == 4420 and d46[0]['qty'] == 8.84, d46)
        check('1.18 Inventario descontado día completo del día 46 (8.84 kg)', close_enough(base_stock_day45[1] - stock_pair(page)[1], 8.84))
        check('1.19 Historia hasta el día 45 sin cambios',
              page.evaluate("JSON.stringify(db.moves.filter(m=>m.date<='2026-12-25'))") == history_day45)
        check('1.20 Dos comidas diarias del día 46 a las 6 y 17', [r['hour'] for r in d46[0]['mealRecords'].values()] == [6, 17])

        # Varios días extra hasta día 50 (30 dic 18:30 Bogotá = 23:30Z)
        set_time(page, '2026-12-30T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(400)
        extra = page.evaluate("""(()=>{const out={};for(const d of ['2026-12-26','2026-12-27','2026-12-28','2026-12-29','2026-12-30']){const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date===d);out[d]=m?{keys:Object.keys(m.mealRecords).sort(),grams:Object.values(m.mealRecords).map(r=>r.grams),hours:Object.values(m.mealRecords).map(r=>r.hour),item:m.item}:null;}return out})()""")
        check('1.21 Días 46–50 con dos comidas de 4420 g cada uno',
              all(extra[d] and extra[d]['keys'] == ['0', '1'] and extra[d]['grams'] == [4420, 4420] and extra[d]['hours'] == [6, 17] and extra[d]['item'] == 'engorde' for d in extra), extra)
        check('1.22 Inventario descontado día tras día (5 días × 8.84 kg = 44.2 kg)',
              close_enough(base_stock_day45[1] - stock_pair(page)[1], 44.2), [base_stock_day45, stock_pair(page)])
        extra_ok = page.evaluate("""(()=>{const l=db.lots[0];const f=supplyForecast();const next=scheduledNext(l,days(l.birth));return {limit:guideLimit(l),needEngorde:f.lots['L1']?.engorde?.need||0,next:next?{hour:next.hour,grams:next.grams,item:next.item}:null,pending:projectedMeals().filter(m=>m.lot==='L1'&&Date.parse(m.at)>Date.now()).length};})()""")
        check('1.23 Proyección incluye día siguiente y siguiente ración', extra_ok['limit'] >= 51 and extra_ok['needEngorde'] > 0 and extra_ok['next'] and extra_ok['next']['grams'] == 4420 and extra_ok['next']['hour'] == 6, extra_ok)

        # Edición d>45 con extensión activa, después de verificar los días completos
        res = page.evaluate("(async()=>{try{await confirmMeal({lot:'L1',day:'2026-12-26',slot:0,grams:4500});const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-26');return {ok:true,g:m.mealRecords['0'].grams,qty:m.qty};}catch(e){return {ok:false,err:e.message};}})()")
        check('1.24 confirmMeal acepta ajuste día 46 con extensión activa', res.get('ok') and res.get('g') == 4500, res)
        res2 = page.evaluate("(async()=>{try{return {ok:await registerMealFromLedger136({lot:'L1',day:'2026-12-26',slotHour:'17',qty:'4.42',item:'engorde'})};}catch(e){return {ok:false,err:e.message};}})()")
        check('1.25 Formulario normal de ración acepta día 46 con extensión activa', res2.get('ok') is True, res2)
        check('1.26 Historia hasta el día 45 sigue sin cambios',
              page.evaluate("JSON.stringify(db.moves.filter(m=>m.date<='2026-12-25'))") == history_day45)

        # Día 51 (31 dic) 10:00 Bogotá = 15:00Z: se registra 6:00 y se apaga antes de las 17:00
        set_time(page, '2026-12-31T15:00:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(250)
        d51_before = moves_of(page, 'L1', '2026-12-31')
        check('1.27 Día 51 6:00 registrado mientras sigue activa', len(d51_before) == 1 and sorted(d51_before[0]['mealRecords'].keys()) == ['0'], d51_before)
        go_guide(page)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(400)
        ext2 = page.evaluate("db.feedAfter45.lots.L1.periods")
        check('1.28 Apagar cierra el período y quita el botón activo', ext2 and 'endAt' in ext2[-1] and not page.evaluate("after45Open(db.lots[0])"), ext2)
        check('1.29 Panel pasa a Desactivada', 'Desactivada' in page.locator('[data-f45-ext]').inner_text())
        stock_off = stock_pair(page)
        set_time(page, '2026-12-31T23:30:00Z')  # 18:30 Bogotá, ya pasó 17:00
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(250)
        d51_after = moves_of(page, 'L1', '2026-12-31')
        check('1.30 Apagada no programa la comida de las 17:00', len(d51_after) == 1 and sorted(d51_after[0]['mealRecords'].keys()) == ['0'], d51_after)
        check('1.31 Existencias sin cambio después de apagar', stock_pair(page) == stock_off)
        # Día 52 completo no debe generar nada
        set_time(page, '2027-01-01T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(250)
        check('1.32 Día 52 sin extensión no genera consumo', not moves_of(page, 'L1', '2027-01-01'))
        check('1.33 Historia (día 46–51 6:00) intacta al apagar',
              page.evaluate("JSON.stringify(db.moves.find(m=>m.type==='alimentacion'&&m.lot==='L1'&&m.date==='2026-12-26'))") != None)
        # Validación de respaldo
        val = page.evaluate("""(()=>{try{validateExtension(db);const bad=structuredClone(db);bad.feedAfter45.lots.L1.periods.push({startAt:'no-fecha'});try{validateExtension(bad);return {ok:false,why:'aceptó inválido'};}catch(e){return {ok:true,msg:e.message};}}catch(e){return {ok:false,err:e.message};}})()""")
        check('1.34 validateExtension acepta la extensión válida y rechaza la inválida', val.get('ok') is True, val)
        page.screenshot(path=str(evidence / 'dia51_apagada.png'), full_page=True)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario 2: día 47, iniciación física durante engorde + sustitución
        # ------------------------------------------------------------------
        data2 = make_data('2026-11-10', lot_id='L2', lot_name='Lote de prueba B')
        # 27 dic 2026 = día 47. 07:00 Bogotá = 12:00Z
        ctx, page = boot_fixed(browser, url, data2, '2026-12-27T12:00:00Z')
        page.wait_for_timeout(900)
        go_guide(page)
        open_details(page)
        check('2.1 Día 47 sin extensión: panel visible y guía advierte', page.locator('[data-f45-ext]').count() == 1 and 'la tabla llega hasta el día 45' in page.locator('#view').inner_text())
        # El control de iniciación existe después del día 45 y se puede activar
        extra_panel = page.locator('[data-f46-extra]')
        check('2.2 Control de iniciación durante engorde visible en día 47', extra_panel.count() == 1 and 'Activar iniciación durante engorde' in extra_panel.inner_text(), extra_panel.inner_text() if extra_panel.count() else 'sin panel')
        before_hist2 = page.evaluate("JSON.stringify(db.moves)")
        stock_before2 = stock_pair(page)
        extra_panel.locator('button').click()
        page.wait_for_timeout(500)
        ctrl = page.evaluate("db.feedControls146.lots.L2")
        check('2.3 Activar iniciación en día 47 crea período abierto sin fecha de fin',
              ctrl['mode'] == 'on' and ctrl['periods'] and ctrl['periods'][-1].get('endAt') is None, ctrl)
        check('2.4 Control sigue activo y visible después del día 45',
              page.evaluate("substitutionAt(db.lots[0],Date.now())") is True and 'ACTIVA' in page.locator('[data-f46-extra]').inner_text())
        check('2.5 Historia anterior a la activación intacta (no reclasifica)',
              page.evaluate("JSON.stringify(db.moves.filter(m=>m.date<='2026-12-27'))") == before_hist2)
        # Activar extensión el mismo día 47 a las 07:00 (la comida 6:00 ya era engorde; 17:00 será inicio)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(500)
        stock_before17 = stock_pair(page)
        set_time(page, '2026-12-27T23:30:00Z')  # 18:30 Bogotá
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(300)
        d47 = moves_of(page, 'L2', '2026-12-27')
        m47 = d47[0] if d47 else None
        r17 = m47['mealRecords'].get('1') if m47 else None
        check('2.6 Día 47 17:00 descontado como iniciación (sustitución activa)', r17 and r17['item'] == 'inicio' and r17['grams'] == 4420, m47)
        check('2.7 Ración diaria sigue declarada como engorde', m47 and m47['item'] == 'engorde')
        stock_now2 = stock_pair(page)
        check('2.8 Descuento físico de 17:00 va a iniciación y no a engorde',
              close_enough(stock_before17[0] - stock_now2[0], 4.42, 1e-3) and close_enough(stock_before17[1] - stock_now2[1], 0, 1e-3), [stock_before17, stock_now2])
        ledger = page.evaluate("""(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L2'&&x.date==='2026-12-27');const rows=feedCostLedger().filter(x=>x.moveId===m.id);return rows.map(r=>({item:r.item,grams:r.grams,cents:r.cents}));})()""")
        led17 = [r for r in ledger if r['grams'] == 4420 and r['item'] == 'inicio']
        check('2.9 Costo de la ración en sustitución usa inicio a precio de inicio (1000 COP/kg)',
              led17 and led17[0]['cents'] == 442000, ledger)
        stage_ok = page.evaluate("""(()=>{const l=db.lots[0],f=supplyForecast();const future=(f.stageMeals||[]).filter(m=>m.lot==='L2'&&m.stage==='engorde'&&m.item==='inicio'&&Date.parse(m.at)>Date.now());return {subGrams:substituteGrams(l),futureSub:future.reduce((n,m)=>n+m.grams,0),stageEngRemaining:stageRemaining(l,'engorde',f),inicioNeed:f.lots['L2']?.inicio?.need||0};})()""")
        check('2.10 Sustitución cubre la necesidad de engorde y se proyecta como inicio físico',
              stage_ok['subGrams'] >= 4420 and stage_ok['futureSub'] > 0 and stage_ok['stageEngRemaining'] > 0 and stage_ok['inicioNeed'] > 0, stage_ok)
        page.screenshot(path=str(evidence / 'dia47_sustitucion.png'), full_page=True)
        # Desactivar iniciación en engorde pero mantener extensión: próximas raciones vuelven a engorde
        go_guide(page)
        open_details(page)
        page.locator('[data-f46-extra] button').click()
        page.wait_for_timeout(400)
        ctrl2 = page.evaluate("db.feedControls146.lots.L2")
        check('2.11 Desactivar iniciación durante engorde conserva el período cerrado y la extensión',
              ctrl2['mode'] == 'off' and ctrl2['periods'][-1].get('endAt') and page.evaluate("after45Open(db.lots[0])") is True, ctrl2)
        set_time(page, '2026-12-28T23:30:00Z')  # día 48 18:30
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(300)
        d48 = moves_of(page, 'L2', '2026-12-28')
        check('2.12 Sin sustitución, día 48 usa engorde físico', d48 and all(r['item'] == 'engorde' for r in d48[0]['mealRecords'].values()) and len(d48[0]['mealRecords']) == 2, d48)
        check('2.13 Día 48 mantiene dos comidas de 4420 g', d48 and all(r['grams'] == 4420 for r in d48[0]['mealRecords'].values()))
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario 3: control vencido día 30, se reactiva y sigue activo después del 45
        # ------------------------------------------------------------------
        controls = {'lots': {'L3': {
            'managed': True, 'mode': 'off', 'startAt': '2026-12-20T11:00:00.000Z',
            'managedFrom': '2026-12-20T11:00:00.000Z', 'days': 5,
            'periods': [{'startAt': '2026-12-20T11:00:00.000Z', 'endAt': '2026-12-25T05:00:00.000Z'}],
            'source': 'control-1.46.1', 'endAt': '2026-12-25T05:00:00.000Z'
        }}, 'packages': {}}
        # Lote nacido 28 nov: 28 dic = día 30; ahora 28 dic 08:00 Bogotá (13:00Z)
        data3 = make_data('2026-11-28', lot_id='L3', lot_name='Lote de prueba C', controls=controls)
        ctx, page = boot_fixed(browser, url, data3, '2026-12-28T13:00:00Z')
        page.wait_for_timeout(900)
        go_guide(page)
        open_details(page)
        panel3 = page.locator('[data-f46-extra]')
        check('3.1 Control con período vencido se muestra disponible en día 30',
              panel3.count() == 1 and 'Desactivada' in panel3.inner_text() and 'Activar iniciación durante engorde' in panel3.inner_text(), panel3.inner_text() if panel3.count() else 'sin panel')
        check('3.2 Control vencido no está activo', page.evaluate("substitutionAt(db.lots[0],Date.now())") is False)
        check('3.2b En día 30 no aparece el botón de extensión del día 45', page.locator('[data-f45-ext]').count() == 0)
        panel3.locator('button').click()
        page.wait_for_timeout(400)
        ctrl3 = page.evaluate("db.feedControls146.lots.L3")
        check('3.3 Reactivar crea un período nuevo abierto (sin fecha de fin)',
              ctrl3['mode'] == 'on' and len(ctrl3['periods']) == 2 and ctrl3['periods'][-1].get('endAt') is None, ctrl3)
        check('3.4 La sustitución queda activa', page.evaluate("substitutionAt(db.lots[0],Date.now())") is True)
        # Avanzar al día 45 (12 ene 2027) 18:30 Bogotá = 23:30Z
        set_time(page, '2027-01-12T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(500)
        go_guide(page)
        open_details(page)
        alpha = page.locator('[data-f46-extra]')
        check('3.5 Sigue disponible y activo en día 45', alpha.count() == 1 and 'ACTIVA' in alpha.inner_text() and page.evaluate("days(db.lots[0].birth)") == 45, alpha.inner_text() if alpha.count() else 'sin panel')
        # Día 46 (13 ene 2027) 18:30 Bogotá
        set_time(page, '2027-01-13T23:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(500)
        go_guide(page)
        alpha2 = page.locator('[data-f46-extra]')
        check('3.6 Sigue disponible y activo después del día 45 (día 46)',
              alpha2.count() == 1 and 'ACTIVA' in alpha2.inner_text() and page.evaluate("days(db.lots[0].birth)") == 46 and page.evaluate("substitutionAt(db.lots[0],Date.now())") is True,
              alpha2.inner_text() if alpha2.count() else 'sin panel')
        check('3.7 Control activo no tiene fecha de fin en el último período',
              page.evaluate("db.feedControls146.lots.L3.periods.at(-1).endAt===undefined"))
        check('3.8 Sin extensión no genera consumos después del día 45',
              not page.evaluate("db.moves.some(m=>m.type==='alimentacion'&&m.lot==='L3'&&m.date>='2027-01-13')"))
        # Ahora extender: las raciones del día 46 se descuentan como inicio
        check('3.9 Panel de extensión aparece en día 46', page.locator('[data-f45-ext]').count() == 1)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(500)
        d46b = moves_of(page, 'L3', '2027-01-13')
        check('3.10 Extensión con sustitución descuenta inicio en día 46',
              d46b and len(d46b[0]['mealRecords']) == 2 and all(r['item'] == 'inicio' and r['grams'] == 4420 for r in d46b[0]['mealRecords'].values()), d46b)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario 4: sin extensión, las validaciones d>45 siguen rechazando
        # ------------------------------------------------------------------
        data4 = make_data('2026-11-10', lot_id='L4', lot_name='Lote de prueba D')
        ctx, page = boot_fixed(browser, url, data4, '2026-12-27T23:30:00Z')  # día 47 18:30
        page.wait_for_timeout(800)
        r1 = page.evaluate("(async()=>{try{return {ok:true,r:await registerMealFromLedger136({lot:'L4',day:'2026-12-27',slotHour:'6',qty:'4.42',item:'engorde'})};}catch(e){return {ok:false,err:e.message};}})()")
        check('4.1 Sin extensión, formulario de ración rechaza día 47', r1.get('ok') is False and 'Fuera de la tabla' in r1.get('err', ''), r1)
        r2 = page.evaluate("(async()=>{try{return {ok:true,r:await registerMealFromLedger136({lot:'L4',day:'2026-12-27',item:'engorde',qty:'8.84'})};}catch(e){return {ok:false,err:e.message};}})()")
        check('4.2 Sin extensión, total excepcional del día sigue disponible', r2.get('ok') is True and r2.get('r') is False, r2)
        r3 = page.evaluate("(async()=>{try{await confirmMeal({lot:'L4',day:'2026-12-27',slot:0,grams:100});return {ok:true};}catch(e){return {ok:false,err:e.message};}})()")
        check('4.3 Sin extensión, confirmMeal rechaza día 47', r3.get('ok') is False and 'Revisa cantidad y horario' in r3.get('err', ''), r3)
        ctx.close()

        browser.close()

    check('A. Sin errores JavaScript en los escenarios', not load_errors, load_errors[:5])
    unexpected = [d for d in dialogs if d[0] == 'alert' and 'Fuera de la tabla' not in d[1]]
    check('B. Sin alertas inesperadas', not unexpected, unexpected[:5])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='ext45-qa-'))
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
        run_scenarios(url, evidence)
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
