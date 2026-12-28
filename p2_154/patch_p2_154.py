#!/usr/bin/env python3
"""Cambios P2 de la auditoría (28 dic 2026) sobre Finca San Nicolás 1.53.0.

Produce los assets de la 1.54.0 (sin firmar) a partir de la base exacta 1.53.0:
  python3 p2_154/patch_p2_154.py --base Finca_San_Nicolas_Android_1_53_0.apk --out /tmp/finca/p2/assets
  python3 p2_154/patch_p2_154.py --base /ruta/assets_1_53_0 --out /tmp/finca/p2/assets

Qué cambia:
  P2-1  una sola hoja <style> con tokens en :root, letra mínima 12 px,
        iconos propios, y avisos con la hoja (diálogo) y el toast en vez de alert/confirm.
  P2-2  capa nueva ui154.js (Lotes en tres bloques con ficha a demanda, una sola
        sustitución de iniciación, bienvenida del primer uso).
  P2-3  arranque con esquema local 154 y migración pura (sin datos de la finca),
        aviso de cuota llena, foto ≤150 KB, CSV y aviso de Open-Meteo (capa nueva).
  P2-4  logo propio (SVG + PNG 192/512), un solo nombre y manifiesto corregido.
  P2-5  CSP en el HTML, enlaces externos bloqueados y notas de versión (capa nueva).
No firma ni publica APK, no toca main, no cambia ROSS_MIXTA_2022 ni los horarios.
"""
import argparse, hashlib, re, shutil, zipfile
from pathlib import Path

BASE_INDEX_SHA = '0c542b1f6a26f992559ab7e8d0639220bb5d08051b008c226ee613707616b2e3'
BASE_UI146_SHA = 'bc50051297230eca78e10808171b160d1d5fea9383c7ee11adb60ccc14a18f2c'
BASE_UI152_SHA = 'beabfdf7fa1e1095446c41387ad39c6b2f3395cef4b2f2adc0efcbc82dd461d2'
BASE_UI153_SHA = '8eb7367851fd7fc23c55e138b21ee87f349a3f722ffd56b06a7038aa8095a2c5'
BASE_SW_SHA = '4160a1917e9f173aab815f8943b9cd8483b465151086eb06d8a69bcf4e735af7'
BASE_MANIFEST_SHA = '77b3e2d1662702a8998fe65ec133fa5c732d4f5cbdb33bd5701a0a1c4eab9999'
BASE_ICON_SHA = 'f4fa08e2f939f03de37de2e53b070fd009afe971e51cf2caef0ccc439fa3ca09'
BASE_APK_SHA = 'fa7a3f1bd01c54b64c3d69e728d3acda9afba26f9f780e1772c4b3398f727acf'

# Token de color de cabecera (el de Inicio / barra de estado)
HEADER_COLOR = '#265443'
CSP = ("<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'self'; "
       "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
       "img-src 'self' data: blob:; connect-src 'self' https://api.open-meteo.com "
       "https://raw.githubusercontent.com; font-src 'self' data:; manifest-src 'self'; "
       "worker-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'\">")

SVG_MENU = '<svg class="i141" aria-hidden="true" viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
SVG_BACK = '<svg class="i141" aria-hidden="true" viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>'
SVG_PIN = '<svg class="i141" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s7-6 7-12a7 7 0 1 0-14 0c0 6 7 12 7 12zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z"/></svg>'
SVG_SUN = '<svg class="i141" aria-hidden="true" viewBox="0 0 24 24"><path d="M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg>'

ESQUEMA_SCRIPT = r"""
const P2_ESQUEMA154=154;
/* Migración pura del esquema local: recibe un objeto y devuelve otro; no lee ni escribe
   fuera de sus argumentos y no contiene datos de ninguna finca. */
function p2MigrarEsquema154(data){
 const src=data&&typeof data==='object'&&!Array.isArray(data)?data:structuredClone(defaults);
 const out=structuredClone(src);
 const esquema=Number.isInteger(out.schema)?out.schema:0;
 if(esquema>=P2_ESQUEMA154)return out;
 for(const k of Object.keys(defaults))if(Array.isArray(defaults[k])&&!Array.isArray(out[k]))out[k]=structuredClone(defaults[k]);
 if(out.feedControls146===undefined)out.feedControls146={lots:{},packages:{}};
 if(!out.feedControls146||typeof out.feedControls146!=='object'||Array.isArray(out.feedControls146))out.feedControls146={lots:{},packages:{}};
 if(!out.feedControls146.lots||typeof out.feedControls146.lots!=='object'||Array.isArray(out.feedControls146.lots))out.feedControls146.lots={};
 if(!out.feedControls146.packages||typeof out.feedControls146.packages!=='object'||Array.isArray(out.feedControls146.packages))out.feedControls146.packages={};
 out.schema=P2_ESQUEMA154;
 return out;
}
window.p2MigrarEsquema154=p2MigrarEsquema154;
"""


# ----------------------------------------------------------------------
# Reemplazo de llamadas confirm()/prompt() por la hoja/diálogo (await)
# ----------------------------------------------------------------------
def _cerrar_paren(s, i):
    """i apunta justo después de '('; devuelve índice del ')' que cierra."""
    depth = 1
    k = i
    n = len(s)
    while k < n:
        c = s[k]
        if c in "'\"`":
            q = c
            k += 1
            while k < n:
                if s[k] == '\\':
                    k += 2
                    continue
                if s[k] == q:
                    break
                k += 1
        elif c == '(':
            depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0:
                return k
        k += 1
    raise AssertionError('paréntesis sin cerrar: ' + s[i:i + 120])


def cambio_sheet(texto, llamada, prefijo_arg, reemplazo, n=1):
    """Sustituye la llamada `llamada(<arg>)` cuyo argumento empieza por prefijo_arg
    por `reemplazo(<arg>)` (por ejemplo `(await p2Confirmar154(<arg>))`)."""
    aguja = llamada + '(' + prefijo_arg
    idxs = []
    pos = 0
    while True:
        j = texto.find(aguja, pos)
        if j < 0:
            break
        idxs.append(j)
        pos = j + 1
    assert len(idxs) == n, (llamada, prefijo_arg[:50], len(idxs))
    for j in reversed(idxs):
        fin = _cerrar_paren(texto, j + len(llamada) + 1)
        arg = texto[j + len(llamada) + 1:fin]
        texto = texto[:j] + reemplazo + '(' + arg + '))' + texto[fin + 1:]
    return texto


def a_async(texto, nombre):
    aguja = 'function ' + nombre + '('
    assert texto.count(aguja) == 1, (nombre, texto.count(aguja))
    assert texto.count('async ' + aguja) == 0, nombre
    return texto.replace(aguja, 'async function ' + nombre + '(', 1)


# ----------------------------------------------------------------------
# CSS: una sola hoja con tokens en :root, mínimo 12 px
# ----------------------------------------------------------------------
COLORES = {
    '#fff': '--color-blanco', '#ffffff': '--color-blanco',
    '#173b52': '--color-tinta', '#243447': '--color-texto', '#24352c': '--color-texto-verde',
    '#245c40': '--color-verde', '#203e30': '--color-verde-oscuro', '#265443': '--color-cabecera',
    '#2c8a57': '--color-verde-medio', '#1b6b45': '--color-verde-fuerte',
    '#53665b': '--color-gris-verde', '#536058': '--color-gris-verde', '#62798c': '--color-gris-azul',
    '#d8e5ed': '--color-borde', '#dbe3d9': '--color-borde-verde', '#e6f2f7': '--color-fondo-azul',
    '#e5f0f6': '--color-fondo-azul', '#f3f4ef': '--color-fondo', '#edf5f9': '--color-fondo-app',
    '#b91c1c': '--color-rojo', '#92261b': '--color-rojo-oscuro', '#8a5a00': '--color-ambar',
    '#8d222d': '--color-peligro', '#795013': '--color-aviso', '#172f43': '--color-tinta-oscura',
    '#19334b': '--color-tinta-azul', '#465d6e': '--color-gris', '#496377': '--color-gris-medio',
}
TAMANOS = {  # valor literal -> token (12 px mínimo)
    '10px': '--texto-xs', '11px': '--texto-xs', '.6875rem': '--texto-xs', '0.6875rem': '--texto-xs',
    '.7rem': '--texto-xs', '.72rem': '--texto-xs', '12px': '--texto-xs', '.75rem': '--texto-xs',
    '13px': '--texto-sm', '.8125rem': '--texto-sm',
    '14px': '--texto-md', '.875rem': '--texto-md',
    '15px': '--texto-base', '.9375rem': '--texto-base',
    '16px': '--texto-lg', '1rem': '--texto-lg',
    '17px': '--texto-xl', '1.0625rem': '--texto-xl',
    '18px': '--texto-2xl', '1.125rem': '--texto-2xl',
    '19px': '--texto-3xl', '20px': '--texto-4xl', '1.25rem': '--texto-4xl',
    '22px': '--texto-5xl', '1.375rem': '--texto-5xl',
    '23px': '--texto-6xl', '24px': '--texto-6xl',
    '25px': '--texto-7xl', '27px': '--texto-8xl',
}
TAMANO_VALOR = [('--texto-xs', '12px'), ('--texto-sm', '13px'), ('--texto-md', '14px'), ('--texto-base', '15px'),
                ('--texto-lg', '16px'), ('--texto-xl', '17px'), ('--texto-2xl', '18px'), ('--texto-3xl', '19px'),
                ('--texto-4xl', '20px'), ('--texto-5xl', '22px'), ('--texto-6xl', '24px'), ('--texto-7xl', '25px'),
                ('--texto-8xl', '27px')]
ESPACIOS = {'4px': '--esp-1', '8px': '--esp-2', '12px': '--esp-3', '16px': '--esp-4', '20px': '--esp-5', '24px': '--esp-6', '32px': '--esp-7'}
ESPACIO_VALOR = [('--esp-1', '4px'), ('--esp-2', '8px'), ('--esp-3', '12px'), ('--esp-4', '16px'), ('--esp-5', '20px'), ('--esp-6', '24px'), ('--esp-7', '32px')]


def unificar_css(bloques):
    css = '\n'.join(bloques)

    # 0) sacar las reglas :root (se consolidan en una sola al final)
    raices = []

    def guardar_raiz(m):
        raices.append(m.group(1))
        return ''

    css = re.sub(r':root\s*\{([^}]*)\}', guardar_raiz, css)
    assert len(raices) == 6, ('reglas :root encontradas', len(raices))

    # 1) tamaños de letra: mínimo 12 px y tokens
    def fs_repl(m):
        prop, val = m.group(1), m.group(2).strip()
        tok = TAMANOS.get(val)
        if tok:
            return prop + ':var(' + tok + ')'
        return m.group(0)

    css = re.sub(r'(font-size)\s*:\s*([^;!}]+)', fs_repl, css)
    # los clamp con mínimo de 11 px también suben a 12 px
    assert css.count('clamp(11px,') >= 1, css.count('clamp(11px,')
    css = css.replace('clamp(11px,', 'clamp(12px,')

    # 2) colores: tokens para el juego principal y para los repetidos (≥2)
    usados = {}
    for h in re.findall(r'#[0-9a-fA-F]{3,8}\b', css):
        k = h.lower()
        usados[k] = usados.get(k, 0) + 1
    tokens_color = {}
    for h, n in usados.items():
        if h in COLORES:
            tokens_color[h] = COLORES[h]
        elif n >= 2:
            tokens_color[h] = '--color-' + h[1:]

    def hex_repl(m):
        h = m.group(0).lower()
        tok = tokens_color.get(h)
        return 'var(' + tok + ')' if tok else m.group(0)

    css = re.sub(r'#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b', hex_repl, css)

    # 3) espaciado: pasos fijos en padding/margin/gap
    def esp_repl(m):
        prop, val = m.group(1), m.group(2)
        if 'var(' in val:
            return m.group(0)
        partes = val.split()
        if not partes:
            return m.group(0)
        fuera = []
        for p in partes:
            if p in ESPACIOS:
                fuera.append('var(' + ESPACIOS[p] + ')')
            elif p in ('0', 'auto'):
                fuera.append(p)
            else:
                return m.group(0)
        return prop + ':' + ' '.join(fuera)

    css = re.sub(r'((?:padding|margin|gap)(?:-(?:top|right|bottom|left|inline|block))?)\s*:\s*([^;!}]+?)(?=\s*[;}!])', esp_repl, css)

    # 4) :root única con variables consolidadas, tokens y base
    vars_finales = {}
    orden = []
    base_mapa = {}
    for cuerpo in raices:
        for decl in cuerpo.split(';'):
            if ':' not in decl:
                continue
            prop, val = decl.split(':', 1)
            prop, val = prop.strip(), val.strip()
            if not prop:
                continue
            if prop.startswith('--'):
                if prop not in vars_finales:
                    orden.append(prop)
                vars_finales[prop] = val
            else:
                base_mapa[prop] = val
    for tok in list(TAMANOS.values()):
        if tok in vars_finales:
            raise AssertionError('colisión de token ' + tok)
    raiz = [':root{font-family:Inter,system-ui,Arial,sans-serif']
    for tok, val in TAMANO_VALOR:
        raiz.append(tok + ':' + val)
    for tok, val in ESPACIO_VALOR:
        raiz.append(tok + ':' + val)
    anadidas = set(TAMANO_VALOR + ESPACIO_VALOR)
    for prop in orden:
        if prop in vars_finales:
            raiz.append(prop + ':' + vars_finales[prop])
            anadidas.add(prop)
    for tok in tokens_color.values():
        if tok not in anadidas:
            raiz.append(tok + ':' + usados_valor(tok))
            anadidas.add(tok)
    for p, v in base_mapa.items():
        raiz.append(p + ':' + v)
    css = ';'.join(raiz) + '}\n' + css

    # 5) flechas ▸ / ▾ de los summary sin glifo
    arrow = 'content:"";flex:none;width:7px;height:7px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:rotate(%s);margin-right:5px;align-self:center'
    assert css.count('content:"▸"') == 2 and css.count('content:"▾"') == 2
    css = css.replace('content:"▸"', arrow % '-45deg').replace('content:"▾"', arrow % '45deg')
    return css


def usados_valor(tok):
    for h, t in COLORES.items():
        if t == tok:
            return h
    return '#' + tok[len('--color-'):]


def load_assets(base: Path, out: Path):
    if base.is_file() and base.suffix == '.apk':
        assert hashlib.sha256(base.read_bytes()).hexdigest() == BASE_APK_SHA, 'APK base no es 1.53.0 exacta'
        if out.exists():
            shutil.rmtree(out)
        out.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(base) as z:
            assert z.testzip() is None
            for name in z.namelist():
                if name.startswith('assets/'):
                    rel = name[len('assets/'):]
                    if not rel or rel.endswith('/'):
                        continue
                    dest = out / rel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    dest.write_bytes(z.read(name))
    else:
        assert (base / 'index.html').is_file(), 'Falta index.html en la carpeta base'
        if out.exists():
            shutil.rmtree(out)
        shutil.copytree(base, out)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', required=True)
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    here = Path(__file__).resolve().parent
    base, out = Path(args.base), Path(args.out)
    load_assets(base, out)

    # ------------------------------------------------------------------
    # index.html
    # ------------------------------------------------------------------
    p = out / 'index.html'
    s = p.read_text(encoding='utf-8')
    assert hashlib.sha256(s.encode('utf-8')).hexdigest() == BASE_INDEX_SHA, 'index.html base no coincide con 1.53.0'

    def rep(a, b, n=1):
        nonlocal s
        c = s.count(a)
        assert c == n, (c, n, a[:160])
        s = s.replace(a, b)

    # --- P2-5: CSP y color de la barra de estado igual a la cabecera ---
    rep('<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#203e30">',
        '<meta name="viewport" content="width=device-width,initial-scale=1">' + CSP + '<meta name="theme-color" content="' + HEADER_COLOR + '">')

    # --- P2-4: un solo nombre, logo propio y glifos estáticos fuera ---
    rep('<title>Gestión Avícola · Finca</title>', '<title>Finca San Nicolás</title>')
    icono = (here / 'marca' / 'icon.svg').read_text(encoding='utf-8').strip()
    icono_inline = icono.replace(' role="img" aria-label="Finca San Nicolás"', '').replace('\n', '')
    rep('<div class="brand"><span class="brand-rooster">🐓</span><div>Finca San Nicolás</div><small>Gestión Avícola Integral</small></div>',
        '<div class="brand"><span class="brand-rooster" aria-hidden="true">' + icono_inline + '</span><div>Finca San Nicolás</div><small>Crianza de pollos</small></div>')
    rep('onclick="toggleMenu()">☰ Menú de la finca</button>', 'onclick="toggleMenu()">' + SVG_MENU + ' Menú de la finca</button>')
    rep('onclick="backRecord()" aria-label="Volver">‹</button>', 'onclick="backRecord()" aria-label="Volver">' + SVG_BACK + '</button>')
    rep('<div class="top-meta"><span>📍 San Carlos, Antioquia', '<div class="top-meta"><span>' + SVG_PIN + ' San Carlos, Antioquia')
    rep('<span id="top-weather">🌤️ Clima exterior</span>', '<span id="top-weather">Clima exterior</span>')
    rep("clk.textContent='📅 '+dateTimeCO(Date.now())", 'clk.textContent=dateTimeCO(Date.now())', 2)

    # --- P2-1: letra mínima 12 px también en los rótulos SVG del ambiente ---
    rep('font-size="11">', 'font-size="12">', 2)
    rep('font-size="10">', 'font-size="12">', 1)

    # --- P2-1: una sola hoja <style> con tokens en :root ---
    bloques = re.findall(r'<style[^>]*>(.*?)</style>', s, flags=re.S)
    assert len(bloques) == 18, len(bloques)
    inicio = s.find('<style')
    fin = s.find('</style>', s.rfind('<style')) + len('</style>')
    entretanto = re.sub(r'<style[^>]*>.*?</style>', '', s[inicio:fin], flags=re.S)
    assert entretanto.strip() == '', repr(entretanto[:80])
    css_unico = unificar_css(bloques)
    s = s[:inicio] + '<style id="p2-estilos-154">' + css_unico + '</style>' + s[fin:]

    # --- P2-1: avisos con la hoja y el toast que ya existen ---
    # confirm() síncrono que decide dentro de validadores se conserva; los avisos de
    # pantalla pasan al diálogo de la app.
    conversiones = [
        ('acceptEstimatedLot', [('confirm', "'¿Aceptar los consumos históricos")], []),
        ('removeDuplicateFeed', [('confirm', "'Eliminar únicamente esta compra duplicada")], []),
        ('correctCountProduct', [('confirm', "'Cambiar este pesaje de ")], []),
        ('keepLocalDriveData', [('confirm', "'¿Conservar los registros de este celular")], []),
        ('readPurchases132', [('confirm', "'¿Incorporar las compras del archivo")], []),
        ('retransferFromForm136', [('confirm', "'¿Confirmas el nuevo traslado físico")], []),
        ('returnBird133', [('confirm', "'¿El pollo regresó físicamente")], []),
        ('cancelTransfer132', [('confirm', "'¿El traslado fue un registro equivocado")], []),
        ('markCredit132', [('confirm', "'¿Esta compra quedó sin pagar")], []),
        ('removeProfilePhoto', [('confirm', "'¿Quitar la foto?")], []),
        ('recover137', [('confirm', "'¿Deshacer la última restauración?")], []),
        ('complete141', [('confirm', "[title141(m)+' · '+displayDate(m.date),'Pago de Nequi del '")], []),
        ('void141', [('confirm', "'También se anularían estos pagos"),
                     ('confirm', "lines.join('\\n')+'\\n¿Anular la compra'"),
                     ('prompt', "'Motivo de la anulación de ")],
         []),
        ('reverseFromUI136', [('confirm', "'Anular solo el pago puede reabrir la deuda"),
                              ('confirm', "'¿Confirmas la anulación? Se conservará")],
         [('prompt', "'Motivo de anulación: ") ]),
        ('confirmPriorMeal', [('confirm', "'Confirmas que esa ración se suministró")],
         [('prompt', "'Cantidad realmente suministrada con el alimento anterior")]),
        ('classifyPackage', [],
         [('prompt', "'Peso de cada bulto cerrado (kg).")]),
        ('openPackage', [('confirm', "'¿Ya suministraste la ración de ")], []),
    ]
    ya_async = {'readPurchases132'}
    for nombre, confs, proms in conversiones:
        if nombre not in ya_async:
            s = a_async(s, nombre)
        for llamada, prefijo in confs:
            s = cambio_sheet(s, llamada, prefijo, '(await p2Confirmar154')
        for llamada, prefijo in proms:
            s = cambio_sheet(s, llamada, prefijo, '(await p2Texto154')
    # Pesaje: el formulario del diálogo también pasa por la hoja.
    rep("f.onsubmit=e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{if(!confirm('Confirmar pesaje de '",
        "f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(e.target));try{if(!(await p2Confirmar154('Confirmar pesaje de '")
    rep("+' el '+displayDate(v.day)+' a las '+v.time+'?'))return;reconcileStock(item,Number(v.kg),v.day,v.time);dlg.close()",
        "+' el '+displayDate(v.day)+' a las '+v.time+'?')))return;reconcileStock(item,Number(v.kg),v.day,v.time);dlg.close()")

    # --- P2-3: cuota llena con aviso claro ---
    rep("const encoded=JSON.stringify(db);txAssert136(localStorage.getItem(KEY)===raw,'Los registros cambiaron durante la operación');localStorage.setItem(KEY,encoded);queueDriveSync();return true;",
        "const encoded=JSON.stringify(db);txAssert136(localStorage.getItem(KEY)===raw,'Los registros cambiaron durante la operación');"
        "try{localStorage.setItem(KEY,encoded)}catch(err){if(err&&(err.name==='QuotaExceededError'||err.name==='NS_ERROR_DOM_QUOTA_REACHED'||err.code===22||err.code===1014))"
        "throw Error('No queda espacio en el teléfono para guardar. Tus datos anteriores no se cambiaron. Borra fotos o copias viejas y vuelve a guardar.');throw err}"
        "queueDriveSync();return true;")

    # --- P2-3: fuera las migraciones con datos de la finca; esquema puro ---
    def quitar_bloque(txt, inicio_txt, hasta_txt):
        a = txt.find(inicio_txt)
        assert a >= 0, inicio_txt[:80]
        assert txt.find(inicio_txt, a + 1) < 0, 'bloque repetido: ' + inicio_txt[:80]
        b = txt.find(hasta_txt, a)
        assert b > a, hasta_txt[:80]
        return txt[:a] + txt[b:]

    s = quitar_bloque(s, 'async function rebuildLegacyNovemberLot(){', 'function rebuildCaption(l){')
    s = quitar_bloque(s, 'function correctNoTransfer133(obj){', '\nfunction transferCorrection132(')
    s = quitar_bloque(s, 'function applyDelivery133(obj){', '\nfunction feedPurchaseFields135(m){')
    s = quitar_bloque(s, 'async function migrate135(){', '\n/* Motor transaccional candidato.')
    rep("await rebuildLegacyNovemberLot();\nawait migrate133();\nawait migrate135();\n", 'db=p2MigrarEsquema154(db);\n')
    assert 'migrate133' not in s and 'migrate135' not in s and 'rebuildLegacyNovemberLot' not in s, 'quedan migraciones con datos'
    rep("let migrationNotice133='';", "let migrationNotice133='';" + ESQUEMA_SCRIPT + "\n")

    # --- P2-1/P2-3: cargar la capa ui154.js ---
    rep('<script src="ui152.js"></script><script src="ui153.js"></script><script id="finca-ui-137-script">',
        '<script src="ui152.js"></script><script src="ui153.js"></script><script src="ui154.js"></script><script id="finca-ui-137-script">')

    p.write_text(s, encoding='utf-8')

    # ------------------------------------------------------------------
    # ui154.js (capa nueva)
    # ------------------------------------------------------------------
    shutil.copyfile(here / 'ui154.js', out / 'ui154.js')

    # ------------------------------------------------------------------
    # P2-4: marca, manifiesto y caché
    # ------------------------------------------------------------------
    shutil.copyfile(here / 'marca' / 'icon.svg', out / 'icon.svg')
    shutil.copyfile(here / 'marca' / 'icon-192.png', out / 'icon-192.png')
    shutil.copyfile(here / 'marca' / 'icon-512.png', out / 'icon-512.png')
    manifiesto = (
        '{"name":"Finca San Nicolás","short_name":"Finca San Nicolás",'
        '"description":"Manejo de la finca: lotes, alimentación, costos y ventas",'
        '"start_url":"./index.html","display":"standalone",'
        '"background_color":"' + HEADER_COLOR + '","theme_color":"' + HEADER_COLOR + '","lang":"es",'
        '"icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png","purpose":"any maskable"},'
        '{"src":"icon-512.png","sizes":"512x512","type":"image/png","purpose":"any maskable"},'
        '{"src":"icon.svg","sizes":"any","type":"image/svg+xml","purpose":"any"}]}'
    )
    (out / 'manifest.webmanifest').write_text(manifiesto + '\n', encoding='utf-8')

    sw = out / 'sw.js'
    w = sw.read_text(encoding='utf-8')
    assert hashlib.sha256(w.encode('utf-8')).hexdigest() == BASE_SW_SHA, 'sw.js base no coincide con 1.53.0'
    old_cache = "const CACHE='avicola-san-nicolas-v1-53-0-ext45';"
    assert w.count(old_cache) == 1
    w = w.replace(old_cache, "const CACHE='avicola-san-nicolas-v1-53-0-ext45-p2';")
    old_assets = "const ASSETS=['./','./index.html','./ui146.js','./ui152.js','./ui153.js','./qr.js','./abastecimiento.js','./manifest.webmanifest','./icon.svg'"
    assert w.count(old_assets) == 1
    w = w.replace(old_assets, "const ASSETS=['./','./index.html','./ui146.js','./ui152.js','./ui153.js','./ui154.js','./qr.js','./abastecimiento.js','./manifest.webmanifest','./icon.svg','./icon-192.png','./icon-512.png'")
    sw.write_text(w, encoding='utf-8')

    # ------------------------------------------------------------------
    # Comprobación de los assets base no tocados
    # ------------------------------------------------------------------
    for nombre, sha in [('ui146.js', BASE_UI146_SHA), ('ui152.js', BASE_UI152_SHA), ('ui153.js', BASE_UI153_SHA)]:
        actual = hashlib.sha256((out / nombre).read_bytes()).hexdigest()
        assert actual == sha, (nombre, actual)

    print('OK assets P2 parcheados en', out)
    for name in ('index.html', 'ui146.js', 'ui152.js', 'ui153.js', 'ui154.js', 'sw.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'):
        print(name, hashlib.sha256((out / name).read_bytes()).hexdigest())


if __name__ == '__main__':
    main()
