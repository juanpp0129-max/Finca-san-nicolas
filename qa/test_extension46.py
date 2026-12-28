#!/usr/bin/env python3
"""Pruebas de la extensión del día 45 contada desde el día 46 (1.55.0).

Sin --assets construye los assets desde src/ con la versión de version.json
(o usa --assets de un build/APK) y ejecuta comprobaciones con Chromium/Playwright
y datos sintéticos (nunca datos privados):

  A. Lote en día 48 que enciende la extensión tarde: el período arranca el día 46
     (fecha de inicio = día 46), sin inventar raciones de los días 46–47 (se muestran
     como «sin registro»); estado, consumo de la etapa, proyecciones y saldo cuentan
     desde el día 46.
  B. Lote en día 50 (día 48+): mismo arranque desde el día 46; días 46–49 sin registro.
  C. Lote que enciende la extensión el mismo día 46: no cambia nada (arranca el día 46,
     la ración automática del día 46 sigue igual).
  D. Iniciación física durante engorde + extensión: el control sigue sin fecha de fin
     y la extensión no lo toca.
  E. Apagar la extensión conserva los días contados desde el día 46 y no programa más.

Uso:
  python3 qa/test_extension46.py [--assets carpeta] [--evidence carpeta] [--keep]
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


def make_data(lot_birth, lot_id='L1', lot_name='Lote de prueba A', initial=40, engorde=500):
    return {
        'lots': [{
            'id': lot_id, 'name': lot_name, 'birth': lot_birth, 'arrival': lot_birth,
            'arrivalAge': 0, 'arrivalTime': '05:00', 'initial': initial, 'target': 42, 'corral': '1'
        }],
        'moves': [
            {'id': 'C-INICIO-' + lot_id, 'type': 'compra', 'item': 'inicio', 'qty': 500, 'cost': 500000,
             'date': lot_birth, 'receivedAt': lot_birth + 'T10:00:00.000Z', 'method': 'efectivo'},
            {'id': 'C-ENGORDE-' + lot_id, 'type': 'compra', 'item': 'engorde', 'qty': engorde, 'cost': 500000,
             'date': lot_birth, 'receivedAt': lot_birth + 'T10:00:00.000Z', 'method': 'efectivo'},
        ],
        'clients': [], 'birds': [], 'sales': [], 'payments': [], 'reservations': [], 'exchanges': [],
        'ownerOffsets': [], 'approvedClosings': [], 'household': [], 'treatments': [], 'trackedBirds': [],
        'openingNequi': 1000000, 'openingCash': 1000000,
    }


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


def set_time(page, iso_utc):
    ts = int(datetime.fromisoformat(iso_utc.replace('Z', '+00:00')).timestamp() * 1000)
    page.evaluate("v=>localStorage.setItem('__qa_now',String(v))", ts)
    return ts


def go_guide(page):
    page.evaluate("goTab('guia','')")
    page.wait_for_timeout(300)


def open_details(page):
    page.evaluate("document.querySelectorAll('#view details').forEach(d=>d.open=true)")
    page.wait_for_timeout(80)


def feed_dates(page, lot_id):
    return page.evaluate("""lot=>db.moves.filter(m=>m.type==='alimentacion'&&m.lot===lot).map(m=>m.date).sort()""", lot_id)


def run_scenarios(url, evidence):
    evidence.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME if Path(CHROME).exists() else None, args=['--no-sandbox'])

        # ------------------------------------------------------------------
        # Escenario A: día 48 enciende la extensión tarde (cuenta desde el día 46)
        # ------------------------------------------------------------------
        data = make_data('2026-11-10')  # 28 dic 2026 = día 48
        ctx, page = boot_fixed(browser, url, data, '2026-12-28T15:00:00Z')  # 10:00 Bogotá
        page.wait_for_timeout(900)
        base = page.evaluate("""(()=>{const l=db.lots[0];return {age:days(l.birth),ext:db.feedAfter45||null,
          before:db.moves.filter(m=>m.type==='alimentacion'&&m.lot===l.id&&m.date>='2026-12-26').length,
          last:db.moves.filter(m=>m.type==='alimentacion'&&m.lot===l.id).map(m=>m.date).sort().slice(-1)[0]}})()""")
        check('A1 Día 48 sin extensión: sin registros después del día 45', base['age'] == 48 and base['before'] == 0 and base['last'] == '2026-12-25', base)
        go_guide(page)
        panel = page.locator('[data-f45-ext]')
        check('A2 Panel «Seguir después del día 45» visible', panel.count() == 1 and 'Seguir con la ración del día 45' in panel.inner_text())
        page.screenshot(path=str(evidence / 'extension46_dia48_antes.png'), full_page=True)
        panel.locator('button').click()
        page.wait_for_timeout(600)
        rec = page.evaluate("db.feedAfter45")
        per = rec['lots']['L1']['periods']
        check('A3 El período abierto arranca el día 46 (26/12/2026 00:00 Bogotá) aunque se encienda el día 48',
              len(per) == 1 and per[0]['startAt'] == '2026-12-26T05:00:00.000Z' and 'endAt' not in per[0], per)
        check('A4 Guarda el momento real de encendido (día 48)', str(per[0].get('activatedAt', '')).startswith('2026-12-28T15:00'), per[0])
        dates = feed_dates(page, 'L1')
        check('A5 No inventa raciones de los días 46 y 47', '2026-12-26' not in dates and '2026-12-27' not in dates, dates[-6:])
        d48 = page.evaluate("(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');return m?{keys:Object.keys(m.mealRecords).sort(),g:Object.values(m.mealRecords).map(r=>r.grams),item:m.item}:null})()")
        check('A6 El día 48 (hoy) sí descuenta la ración de las 6:00 (sin cambios frente a 1.54)',
              d48 and d48['keys'] == ['0'] and d48['g'] == [4420] and d48['item'] == 'engorde', d48)
        panel_txt = page.locator('[data-f45-ext]').inner_text()
        check('A7 Panel: ACTIVA y «Cuenta desde el día 46 (26/12/2026)»', 'ACTIVA' in panel_txt and 'Cuenta desde el día 46 (26/12/2026)' in panel_txt, panel_txt[:260])
        check('A8 Panel: «sin registro» explicado', 'sin registro' in panel_txt)
        open_details(page)
        chart = page.evaluate("(()=>{const c=document.querySelector('[data-p1-feed-chart]');return c?c.innerText.replace(/\\n/g,' | '):''})()")
        check('A9 Gráfica de consumo visible con los días 46–48', 'Día 46' in chart and 'Día 48' in chart and 'sin registro' in chart, chart[:220])
        day46_empty = page.evaluate("""(()=>{const rows=[...document.querySelectorAll('[data-p1-feed-chart] .p1-fc-row')];const r={};for(const row of rows){r[row.querySelector('.p1-fc-day').textContent]=row.querySelector('.p1-fc-val').textContent.trim();}return r;})()""")
        check('A10 Gráfica por día: 46 y 47 sin registro; 48 con gramos',
              day46_empty.get('Día 46', '').startswith('sin registro') and day46_empty.get('Día 47', '').startswith('sin registro') and not day46_empty.get('Día 48', '').startswith('sin registro'), day46_empty)
        est = page.evaluate("""(()=>{const l=db.lots[0],f=supplyForecast();
          return {pastEng:stagePendingPast(l,'engorde'),pastIni:stagePendingPast(l,'inicio'),
            maxAge:after45MaxAge(l),guide:guideLimit(l),next:scheduledNext(l,days(l.birth)),
            reserveEng:(f.reserves||[]).filter(r=>r.lot===l.id&&r.item==='engorde').reduce((n,r)=>n+r.grams,0),
            lotNeed:f.lots[l.id]?.engorde?.need||0,budgetNeed:f.budget.lots[l.id]?.engorde?.need||0,
            budgetDeficit:f.budget.lots[l.id]?.engorde?.deficit||0}})()""")
        check('A11 Consumo de la etapa: pendiente pasado cuenta los días 46 y 47 (17680 g)', est['pastEng'] == 17680 and est['pastIni'] == 0, est)
        check('A12 Proyección: la reserva cuenta los días 46 y 47 desde el día 46',
              est['reserveEng'] == 17680 and est['budgetNeed'] - est['lotNeed'] == 17680, est)
        check('A13 after45MaxAge recorre hasta hoy+1 y la próxima ración es la de hoy 17:00',
              est['maxAge'] == 49 and est['guide'] >= 49 and est['next'] and est['next']['hour'] == 17 and est['next']['grams'] == 4420, est)
        stage = page.evaluate("""(()=>{const l=db.lots[0];const s=stageData145(l,'engorde',supplyForecast());return {past:s.past,total:s.logged+s.future+s.past}})()""")
        check('A14 «Pendiente de registrar · pasado» y consumo total en Alimentación incluyen 46–47', stage['past'] == 17680 and stage['total'] > stage['past'], stage)
        gaps = page.evaluate("(()=>feedGaps().filter(r=>r[0]<'2026-12-28').map(r=>r[0]))()")
        check('A15 Consumos: los días 46 y 47 aparecen como raciones vencidas pendientes de registro',
              gaps.count('2026-12-26') == 1 and gaps.count('2026-12-27') == 1, gaps)
        reasons = page.evaluate("(()=>detailedFeedGaps().filter(r=>r.day<'2026-12-28').map(r=>({day:r.day,reason:r.reason})))()")
        check('A16 Cada día sin registro explica que es de la extensión contada desde el día 46',
              len(reasons) == 4 and all('Día de la extensión sin ración registrada (cuenta desde el día 46)' == r['reason'] for r in reasons), reasons[:2])
        page.evaluate("goTab('consumos','')")
        page.wait_for_timeout(450)
        open_details(page)
        cons = normtxt(page.evaluate("document.getElementById('view').innerText"))
        check('A17 Consumos del lote: pendiente de registrar 17 kg y 680 g y demanda total 30 kg y 940 g',
              'Pendiente de registrar · raciones pasadas 17 kg y 680 g' in cons and 'Demanda total del producto · lote 30 kg y 940 g' in cons, cons[-900:])
        page.screenshot(path=str(evidence / 'extension46_dia48_consumo.png'), full_page=True)
        go_guide(page)
        page.screenshot(path=str(evidence / 'extension46_dia48_despues.png'), full_page=True)
        # Avanzar al día 49 06:30 Bogotá: solo se registra desde el día de encendido (28 dic)
        set_time(page, '2026-12-29T11:30:00Z')
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(350)
        late = page.evaluate("""(()=>{const l=db.lots[0];const m48=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-28');const m49=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-29');return {d48:m48?Object.keys(m48.mealRecords).sort():null,d49:m49?Object.keys(m49.mealRecords).sort():null,past:stagePendingPast(l,'engorde'),no46:!db.moves.some(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-26'),no47:!db.moves.some(x=>x.type==='alimentacion'&&x.lot==='L1'&&x.date==='2026-12-27')}})()""")
        check('A18 Al día siguiente se suman las comidas 17:00 del 48 y 6:00 del 49; los días 46–47 siguen sin registro',
              late['d48'] == ['0', '1'] and late['d49'] == ['0'] and late['no46'] and late['no47'] and late['past'] == 17680, late)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario A2: con engorde justo, el saldo por abastecer incluye los días 46–47
        # ------------------------------------------------------------------
        data_a2 = make_data('2026-11-10', lot_id='L1B', lot_name='Lote de prueba A2', engorde=172)
        ctx, page = boot_fixed(browser, url, data_a2, '2026-12-28T15:00:00Z')  # 10:00 Bogotá, día 48
        page.wait_for_timeout(900)
        go_guide(page)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(600)
        est_a2 = page.evaluate("""(()=>{const l=db.lots[0],f=supplyForecast();return {stock:stock('engorde'),
          reserve:(f.reserves||[]).filter(r=>r.lot===l.id&&r.item==='engorde').reduce((n,r)=>n+r.grams,0),
          lotNeed:f.lots[l.id]?.engorde?.need||0,need:f.budget.lots[l.id]?.engorde?.need||0,deficit:f.budget.lots[l.id]?.engorde?.deficit||0}})()""")
        check('A2-1 Con poco saldo: el por abastecer suma la reserva de los días 46–47 (29 kg y 800 g)',
              est_a2['reserve'] == 17680 and est_a2['need'] == 30940 and est_a2['deficit'] == 29800, est_a2)
        page.evaluate("goTab('consumos','')")
        page.wait_for_timeout(450)
        open_details(page)
        cons_a2 = normtxt(page.evaluate("document.getElementById('view').innerText"))
        check('A2-2 Consumos: «Por abastecer · este producto y lote 29 kg y 800 g» y pasados por conciliar 17 kg y 680 g',
              'Consumos pasados por conciliar 17 kg y 680 g' in cons_a2 and 'Por abastecer · este producto y lote 29 kg y 800 g' in cons_a2, cons_a2[-900:])
        page.screenshot(path=str(evidence / 'extension46_dia48_saldo.png'), full_page=True)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario B: lote en día 50 (día 48+): también cuenta desde el día 46
        # ------------------------------------------------------------------
        data_b = make_data('2026-11-08', lot_id='L2', lot_name='Lote de prueba B')  # 28 dic = día 50
        ctx, page = boot_fixed(browser, url, data_b, '2026-12-28T15:00:00Z')
        page.wait_for_timeout(900)
        go_guide(page)
        check('B1 Día 50 sin extensión: panel visible y edad 50', page.evaluate("days(db.lots[0].birth)") == 50 and page.locator('[data-f45-ext]').count() == 1)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(600)
        per_b = page.evaluate("db.feedAfter45.lots.L2.periods")
        check('B2 Día 50: el período arranca el día 46 (24/12/2026 00:00 Bogotá)', len(per_b) == 1 and per_b[0]['startAt'] == '2026-12-24T05:00:00.000Z' and 'endAt' not in per_b[0], per_b)
        dates_b = feed_dates(page, 'L2')
        check('B3 Día 50: ningún registro inventado entre el día 46 y el 49',
              all(x not in dates_b for x in ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']), dates_b[-4:])
        est_b = page.evaluate("""(()=>{const l=db.lots[0],f=supplyForecast();return {past:stagePendingPast(l,'engorde'),
          reserve:(f.reserves||[]).filter(r=>r.lot===l.id&&r.item==='engorde').reduce((n,r)=>n+r.grams,0),maxAge:after45MaxAge(l)}})()""")
        check('B4 Día 50: pendiente pasado y reserva = 4 días (46–49) × 8840 g = 35360 g', est_b['past'] == 35360 and est_b['reserve'] == 35360 and est_b['maxAge'] == 51, est_b)
        open_details(page)
        chart_b = page.evaluate("""(()=>{const rows=[...document.querySelectorAll('[data-p1-feed-chart] .p1-fc-row')];const r={};for(const row of rows){r[row.querySelector('.p1-fc-day').textContent]=row.querySelector('.p1-fc-val').textContent.trim();}return r;})()""")
        check('B5 Gráfica día 50: 46–49 «sin registro» y 50 con gramos',
              all(str(chart_b.get('Día ' + str(d), '')).startswith('sin registro') for d in (46, 47, 48, 49)) and not str(chart_b.get('Día 50', '')).startswith('sin registro'), chart_b)
        page.screenshot(path=str(evidence / 'extension46_dia50_despues.png'), full_page=True)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario C: día 46 mismo día (no debe cambiar nada)
        # ------------------------------------------------------------------
        data_c = make_data('2026-11-10', lot_id='L3', lot_name='Lote de prueba C')
        ctx, page = boot_fixed(browser, url, data_c, '2026-12-26T15:00:00Z')  # 10:00 Bogotá, día 46
        page.wait_for_timeout(900)
        go_guide(page)
        check('C1 Día 46 sin extensión: aún no hay ración del día 46', page.evaluate("days(db.lots[0].birth)") == 46 and not page.evaluate("db.moves.some(m=>m.type==='alimentacion'&&m.lot==='L3'&&m.date==='2026-12-26')"))
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(600)
        per_c = page.evaluate("db.feedAfter45.lots.L3.periods")
        check('C2 Día 46: período desde el día 46 00:00 Bogotá (igual que antes)', len(per_c) == 1 and per_c[0]['startAt'] == '2026-12-26T05:00:00.000Z' and 'endAt' not in per_c[0], per_c)
        act_c = page.evaluate("""(()=>{const m=db.moves.find(x=>x.type==='alimentacion'&&x.lot==='L3'&&x.date==='2026-12-26');return {keys:m?Object.keys(m.mealRecords).sort():null,g:m?Object.values(m.mealRecords).map(r=>r.grams):null,item:m?m.item:null,
          past:stagePendingPast(db.lots[0],'engorde'),maxAge:after45MaxAge(db.lots[0]),next:scheduledNext(db.lots[0],46)}})()""")
        check('C3 Día 46 mismo día: la ración de las 6:00 se descuenta igual que en 1.54 (4420 g engorde)',
              act_c['keys'] == ['0'] and act_c['g'] == [4420] and act_c['item'] == 'engorde', act_c)
        check('C4 Día 46 mismo día: sin pendientes pasados; maxAge 47 y próxima 17:00',
              act_c['past'] == 0 and act_c['maxAge'] == 47 and act_c['next'] and act_c['next']['hour'] == 17, act_c)
        check('C5 Día 46 mismo día: panel ACTIVA', 'ACTIVA' in page.locator('[data-f45-ext]').inner_text())
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario D: iniciación física durante engorde + extensión
        # ------------------------------------------------------------------
        data_d = make_data('2026-11-10', lot_id='L4', lot_name='Lote de prueba D')
        ctx, page = boot_fixed(browser, url, data_d, '2026-12-28T15:00:00Z')  # día 48 10:00
        page.wait_for_timeout(900)
        go_guide(page)
        open_details(page)
        ctrl = page.locator('[data-f46-extra]').first
        check('D1 Control de iniciación física visible en día 48', ctrl.count() == 1 and 'Activar iniciación durante engorde' in ctrl.inner_text())
        ctrl.locator('button').first.click()
        page.wait_for_timeout(500)
        c_d = page.evaluate("(()=>{const c=db.feedControls146.lots.L4;return {mode:c.mode,ends:c.periods.at(-1).endAt===undefined,sub:substitutionAt(db.lots[0],Date.now())}})()")
        check('D2 Iniciación física activa sin fecha de fin en día 48', c_d['mode'] == 'on' and c_d['ends'] and c_d['sub'] is True, c_d)
        go_guide(page)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(600)
        c_d2 = page.evaluate("""(()=>{const l=db.lots[0];const n=scheduledNext(l,days(l.birth));return {ends:db.feedControls146.lots.L4.periods.at(-1).endAt===undefined,
          sub:substitutionAt(l,Date.now()),next:n?n.item:null,nextHour:n?n.hour:null}})()""")
        check('D3 Tras encender la extensión el control sigue sin fecha de fin y la próxima ración es iniciación',
              c_d2['ends'] and c_d2['sub'] is True and c_d2['next'] == 'inicio' and c_d2['nextHour'] == 17, c_d2)
        ctx.close()

        # ------------------------------------------------------------------
        # Escenario E: apagar conserva lo contado desde el día 46 y no programa más
        # ------------------------------------------------------------------
        data_e = make_data('2026-11-10', lot_id='L5', lot_name='Lote de prueba E')
        ctx, page = boot_fixed(browser, url, data_e, '2026-12-28T15:00:00Z')
        page.wait_for_timeout(900)
        go_guide(page)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(550)
        set_time(page, '2026-12-29T15:00:00Z')  # día 49 10:00 Bogotá
        page.evaluate("autoFeedToday();render()")
        page.wait_for_timeout(300)
        go_guide(page)
        page.locator('[data-f45-ext] button').click()
        page.wait_for_timeout(600)
        e = page.evaluate("""(()=>{const l=db.lots[0];const per=db.feedAfter45.lots.L5.periods;return {closed:per.length===1&&!!per[0].endAt,start:per[0].startAt,
          open:after45Open(l),noFuture:!scheduledNext(l,days(l.birth)),past:stagePendingPast(l,'engorde'),maxAge:after45MaxAge(l),
          no46:!db.moves.some(m=>m.type==='alimentacion'&&m.lot==='L5'&&m.date==='2026-12-26'),no47:!db.moves.some(m=>m.type==='alimentacion'&&m.lot==='L5'&&m.date==='2026-12-27')}})()""")
        check('E1 Apagar cierra el período que arrancó el día 46 y no programa más raciones',
              e['closed'] and e['start'] == '2026-12-26T05:00:00.000Z' and e['open'] is False and e['noFuture'], e)
        check('E2 Lo contado desde el día 46 se conserva al apagar (17680 g pendientes; días 46–47 sin registro)',
              e['past'] == 17680 and e['no46'] and e['no47'], e)
        check('E3 after45MaxAge incluye los días cubiertos por el período cerrado', e['maxAge'] >= 49, e)
        ctx.close()

        browser.close()

    check('Z. Sin errores JavaScript en los escenarios', not load_errors, load_errors[:5])
    unexpected = [d for d in dialogs if d[0] == 'alert']
    check('Y. Sin alertas nativas inesperadas', not unexpected, unexpected[:3])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--assets', default='')
    ap.add_argument('--evidence', default='')
    ap.add_argument('--keep', action='store_true')
    args = ap.parse_args()
    tmp = Path(tempfile.mkdtemp(prefix='ext46-qa-'))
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
