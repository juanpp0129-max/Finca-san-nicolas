"""Only for a disposable, rooted CI emulator, never a user's device.
The release APK remains byte-for-byte unchanged. Frida enables WebView debugging
in the emulator process for the duration of the test; no signing material is used.
"""
import json, os, time, subprocess, threading, urllib.request, pathlib, hashlib, base64
import frida, websocket
PKG='com.fincasannicolas.avicola'
HERE=pathlib.Path(__file__).resolve().parent
APK=pathlib.Path('validacion/1.37/Finca_San_Nicolas_Android_1_37.apk')
SHA='0935a4ae787dd1f0d62666d859946cc897a994e6e15efea4ec7d28fc4ac842e4'
REPORT=HERE/'recorridos_android_resultado.json'

def adb(*args,timeout=90):
    return subprocess.check_output(['adb',*args],stderr=subprocess.STDOUT,text=True,timeout=timeout)
def shell(*args,timeout=90):return adb('shell',*args,timeout=timeout)
def retry(fn,seconds=60):
    end=time.monotonic()+seconds;last=None
    while time.monotonic()<end:
        try:
            value=fn()
            if value:return value
        except Exception as e:last=e
        time.sleep(1)
    raise RuntimeError(f'No se obtuvo condición de prueba: {last}')

class CDP:
    def __init__(self,url):
        self.ws=websocket.create_connection(url,timeout=10,suppress_origin=True);self.seq=0;self.dialogs=[];self.errors=[]
    def send(self,m,p=None):
        self.seq+=1;self.ws.send(json.dumps({'id':self.seq,'method':m,'params':p or {}}));return self.seq
    def call(self,m,p=None,timeout=240):
        idx=self.send(m,p);end=time.monotonic()+timeout
        while time.monotonic()<end:
            try:r=json.loads(self.ws.recv())
            except websocket.WebSocketTimeoutException:continue
            if r.get('method')=='Page.javascriptDialogOpening':
                d=r['params'];self.dialogs.append({'type':d.get('type'),'text':d.get('message')});self.send('Page.handleJavaScriptDialog',{'accept':True,'promptText':'Prueba CI: registro equivocado'})
            elif r.get('method')=='Runtime.exceptionThrown':
                e=r['params']['exceptionDetails'];self.errors.append(e.get('exception',{}).get('description',e.get('text','JS exception')))
            if r.get('id')==idx:
                if 'error' in r:raise RuntimeError(str(r['error']))
                return r.get('result',{})
        raise TimeoutError(m)
    def evaluate(self,expr,timeout=240):
        r=self.call('Runtime.evaluate',{'expression':expr,'awaitPromise':True,'returnByValue':True,'userGesture':True},timeout)
        if r.get('exceptionDetails'):raise RuntimeError(str(r['exceptionDetails']))
        return r.get('result',{}).get('value')
    def close(self):self.ws.close()

def connect(device):
    shell('am','force-stop',PKG);shell('am','force-stop','com.google.android.apps.nexuslauncher');time.sleep(1)
    print(shell('am','start','-W','-n',PKG+'/.MainActivity'),flush=True)
    def pid():
        x=shell('pidof',PKG).strip().split();return int(x[0]) if x else None
    proc=retry(pid);session=device.attach(proc)
    done=threading.Event();messages=[]
    js=session.create_script("Java.perform(function(){Java.scheduleOnMainThread(function(){try {Java.use('android.webkit.WebView').setWebContentsDebuggingEnabled(true);send('enabled')} catch(e){send('error:'+e)}})})")
    def msg(m,data):
        messages.append(m);done.set()
    js.on('message',msg);js.load();assert done.wait(45), 'Timeout habilitando depuración solo en emulador';assert any(m.get('payload')=='enabled' for m in messages),str(messages)
    adb('forward','tcp:9222',f'localabstract:webview_devtools_remote_{proc}')
    def target():
        with urllib.request.urlopen('http://127.0.0.1:9222/json',timeout=3) as r:pages=json.load(r)
        return next((x['webSocketDebuggerUrl'] for x in pages if x.get('type')=='page' and 'appassets.androidplatform.net' in x.get('url','')),None)
    url=retry(target,75);print('WebView del APK original conectado',flush=True)
    c=CDP(url);c.call('Runtime.enable');c.call('Page.enable')
    retry(lambda:c.evaluate("typeof goTab==='function' && document.querySelectorAll('#nav button').length>0"),75)
    return c,session,js

def main():
    assert hashlib.sha256(APK.read_bytes()).hexdigest()==SHA, 'APK diferente de producción'
    assert shell('getprop','ro.kernel.qemu').strip()=='1', 'Se exige emulador desechable'
    adb('root');adb('wait-for-device');retry(lambda:'uid=0' in shell('id'))
    shell('wm','size','720x1600');shell('wm','density','320')
    for k in ('window_animation_scale','transition_animation_scale','animator_duration_scale'):shell('settings','put','global',k,'0')
    adb('push','/tmp/frida-server','/data/local/tmp/finca-ci-frida');shell('chmod','755','/data/local/tmp/finca-ci-frida')
    # Keep the foreground server attached to an independent ADB process; do not wait on a daemon shell.
    server_log=open('/tmp/finca-frida-host.log','w')
    server=subprocess.Popen(['adb','shell','/data/local/tmp/finca-ci-frida'],stdin=subprocess.DEVNULL,stdout=server_log,stderr=subprocess.STDOUT)
    time.sleep(2)
    assert server.poll() is None, 'Frida server exited: '+pathlib.Path('/tmp/finca-frida-host.log').read_text()
    adb('forward','tcp:27042','tcp:27042')
    device=frida.get_device_manager().add_remote_device('127.0.0.1:27042');retry(lambda:device.enumerate_processes(),40)
    print(adb('install','Finca_San_Nicolas_Android_1_36.apk',timeout=120),flush=True)
    c,session,script=connect(device)
    try:
        before=c.evaluate("(async()=>{goTab('clientes');const f=document.querySelector('form[data-action=\"cliente\"]');if(!f)throw Error('Formulario ausente');f.elements.name.value='CI Cliente antes de actualizar';f.elements.name.dispatchEvent(new Event('input',{bubbles:true}));f.querySelector('button:not([type]),button[type=submit]').click();await new Promise(r=>setTimeout(r,300));const a=db.clients.find(x=>x.name==='CI Cliente antes de actualizar');if(!a)throw Error('Cliente no registrado');return {id:a.id,name:a.name}})()")
        time.sleep(6);shell('input','keyevent','KEYCODE_HOME');time.sleep(3)
    finally:
        c.close();session.detach()
    print(adb('install','-r',str(APK),timeout=120),flush=True)
    c,session,script=connect(device)
    result={}
    assert c.evaluate("(()=>{const x="+json.dumps(before)+";return db.clients.some(c=>c.id===x.id&&c.name===x.name)&&JSON.parse(localStorage.getItem(KEY)).clients.some(c=>c.id===x.id&&c.name===x.name)})()"),'Registro perdido en actualizacion'
    print('PASS: Android 1.36 a 1.37 conserva registro real de formulario',flush=True)
    def shot(name):
        data=c.call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})['data']
        (HERE/name).write_bytes(base64.b64decode(data))
    def tap(x,y):
        c.call('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        c.call('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        time.sleep(.4)
    def point(selector):
        return c.evaluate("(()=>{const e=document.querySelector("+json.dumps(selector)+");if(!e)throw Error('control ausente');const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()")
    c.evaluate("goTab('inicio');render()");time.sleep(.4)
    shot('inicio-android.png')
    tap(*point('[data-nav=menu]'))
    assert c.evaluate("document.body.classList.contains('menu-open')&&document.querySelector('main').inert&&document.querySelector('.mobile-bottom').inert"),'Menu no bloquea contenido'
    assert c.evaluate("getComputedStyle(document.querySelector('.farm-menu-backdrop')).display!=='none'&&document.elementFromPoint(innerWidth-8,innerHeight/2).classList.contains('farm-menu-backdrop')"),'Fondo no intercepta toque'
    shot('menu-android.png')
    tap(*c.evaluate('[innerWidth-8,innerHeight/2]'))
    assert c.evaluate("!document.body.classList.contains('menu-open')&&!document.querySelector('main').inert"),'No cierra menu al tocar fondo'
    tap(*point('[data-nav=menu]'))
    c.evaluate("Array.from(document.querySelectorAll('#nav button')).find(b=>b.textContent.includes('Lotes')).click()");time.sleep(.4)
    assert c.evaluate("!document.body.classList.contains('menu-open')&&!document.querySelector('main').inert"),'Navegacion desde menu no libera pantalla'
    c.evaluate("db=structuredClone(defaults);db.openingNequi=-12500;db.moves=[{id:'P',type:'compra',item:'inicio',qty:40,cost:95000,method:'credito',date:date(),receivedAt:new Date().toISOString()}];goTab('inicio');render()");time.sleep(.4)
    critical=c.evaluate("(()=>{const has=(s,t)=>[...document.querySelectorAll(s)].some(e=>e.textContent.includes(t));return {negative:has('.dash-kpi.farm-critical','Nequi'),debt:has('.dash-kpi.farm-critical','Obligaciones'),noFalsePositive:!has('.dash-kpi.farm-critical','Cartera vencida'),stock:has('.dash-alert.farm-critical','Empaques'),noOverflow:document.documentElement.scrollWidth<=innerWidth+1}})()")
    print('Estados visuales:',json.dumps(critical),flush=True)
    assert all(critical.values()),critical
    c.evaluate("document.querySelector('.dashboard-group-label')?.scrollIntoView()");time.sleep(.4);shot('alertas-android.png')
    c.evaluate("goTab('finanzas');render()");time.sleep(.4);shot('finanzas-android.png')
    print('PASS: menu modal con toques nativos, alertas, saldo negativo, deuda y ancho movil',flush=True)
    # Isolate visual screenshots and fixture manipulation from the full operational run.
    c.close();session.detach()
    c,session,script=connect(device)
    try:
        try:
            result=c.evaluate((HERE.parent/'1.36'/'recorridos.js').read_text(),timeout=300)
        except websocket.WebSocketConnectionClosedException:
            # A lost debugging transport is not a passing test. Restart and run all 25 cases anew.
            print('Transporte WebView interrumpido; repetir bateria completa en proceso nuevo',flush=True)
            c.close();session.detach()
            c,session,script=connect(device)
            result=c.evaluate((HERE.parent/'1.36'/'recorridos.js').read_text(),timeout=300)
        assert isinstance(result,dict),str(result)
        result['bridge']=c.evaluate("Object.fromEntries(['update','exportFile','print','readThermometer','setHomeIcon'].map(x=>[x,typeof window.FincaAndroid?.[x]==='function']))")
        result['dialogs']=c.dialogs;result['jsErrors']=c.errors
        result['apkSha256']=SHA;result['version']=shell('dumpsys','package',PKG).split('versionCode=')[1].split()[0]
        REPORT.write_text(json.dumps(result,ensure_ascii=False,indent=2))
        print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
        assert result['passed']==result['total'], 'Fallos de operación: '+str([r for r in result['results'] if r['status']!='PASS'])
        assert not result['jsErrors'], 'Excepciones JS: '+str(result['jsErrors'])
        assert all(result['bridge'].values()),'Puente nativo incompleto'
        assert result['version']=='202612037'
        # Use the real client form instead of a synthetic direct localStorage write.
        sentinel=c.evaluate("""(async()=>{goTab('clientes');const f=document.querySelector('form[data-action="cliente"]');if(!f)throw Error('Formulario de cliente ausente');f.elements.name.value='CI Persistencia Formulario';f.elements.name.dispatchEvent(new Event('input',{bubbles:true}));f.querySelector('button:not([type]),button[type=submit]').click();await new Promise(r=>setTimeout(r,300));const a=db.clients.find(x=>x.name==='CI Persistencia Formulario');if(!a)throw Error('Cliente no guardado');const b=JSON.parse(localStorage.getItem(KEY)).clients.find(x=>x.id===a.id);if(!b||b.name!==a.name)throw Error('Cliente ausente del almacenamiento');return {id:a.id,name:a.name}})()""")
        result['sentinelBeforeRestart']=sentinel
        REPORT.write_text(json.dumps(result,ensure_ascii=False,indent=2))
        # Give Android WebView storage its normal asynchronous disk commit window.
        time.sleep(6)
        shell('input','keyevent','KEYCODE_HOME')
        time.sleep(3)
    finally:
        c.close();session.detach()
    c,session,script=connect(device)
    try:
        result['persistentAfterRestart']=c.evaluate("(()=>{const expected="+json.dumps(sentinel)+";const stored=JSON.parse(localStorage.getItem(KEY));return stored.clients.some(x=>x.id===expected.id&&x.name===expected.name)&&db.clients.some(x=>x.id===expected.id&&x.name===expected.name)})()")
        result['restartDiagnostics']=c.evaluate("({storedClients:JSON.parse(localStorage.getItem(KEY)||'{}').clients?.map(x=>({id:x.id,name:x.name})),memoryClients:db.clients.map(x=>({id:x.id,name:x.name})),loadError:typeof loadError136!=='undefined'&&loadError136})")
        print(json.dumps(result['restartDiagnostics'],ensure_ascii=False),flush=True)
        REPORT.write_text(json.dumps(result,ensure_ascii=False,indent=2))
        assert result['persistentAfterRestart'], 'Registro sintético perdido al reiniciar'
        print('PASS: recorridos WebView nativo sobre APK de producción, datos persistentes tras reinicio',flush=True)
    finally:c.close();session.detach()
if __name__=='__main__':main()
