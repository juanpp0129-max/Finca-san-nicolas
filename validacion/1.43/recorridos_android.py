"""Only for a disposable, rooted CI emulator, never a user's device.
The release APK remains byte-for-byte unchanged. Frida enables WebView debugging
in the emulator process for the duration of the test; no signing material is used.
"""
import json, os, time, subprocess, threading, urllib.request, pathlib, hashlib, base64
import frida, websocket
PKG='com.fincasannicolas.avicola'
HERE=pathlib.Path(__file__).resolve().parent
APK=pathlib.Path('validacion/1.43/Finca_San_Nicolas_Android_1_43.apk')
SHA='fe3b428f5503cfbc6c313358095742bf32a16c130b216b5d6eee1b593c72639a'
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
    print(adb('install','Finca_San_Nicolas_Android_1_42.apk',timeout=120),flush=True)
    c,session,script=connect(device)
    # Load a purely synthetic two-lot fixture in the disposable emulator.
    try:
        fixture=json.loads((HERE/'fixture.json').read_text())
        assert len(fixture['lots'])==2 and all(l['id'] in ['A','B'] for l in fixture['lots'])
        c.evaluate("localStorage.setItem(KEY,"+json.dumps(json.dumps(fixture))+"); true")
        time.sleep(6)
    finally:c.close();session.detach()
    c,session,script=connect(device)
    try:
        assert c.evaluate("db.lots.length===2 && db.lots.map(x=>x.id).join(',')==='A,B'")
        before=c.evaluate("(async()=>{goTab('clientes');const f=document.querySelector('form[data-action=\"cliente\"]');if(!f)throw Error('Formulario ausente');f.elements.name.value='CI Cliente antes de actualizar';f.elements.name.dispatchEvent(new Event('input',{bubbles:true}));f.querySelector('button:not([type]),button[type=submit]').click();await new Promise(r=>setTimeout(r,300));const a=db.clients.find(x=>x.name==='CI Cliente antes de actualizar');if(!a)throw Error('Cliente no registrado');return {id:a.id,name:a.name}})()")
        persisted=c.evaluate("({lots:db.lots.map(l=>[l.id,l.name,l.initial,l.birth,l.arrival]),purchases:db.moves.filter(m=>m.type==='compra').map(m=>[m.id,m.item,m.qty,m.cost])})")
        assert len(persisted['lots'])==2 and len(persisted['purchases'])>=4,persisted
        time.sleep(6);shell('input','keyevent','KEYCODE_HOME');time.sleep(3)
    finally:
        c.close();session.detach()
    print(adb('install','-r',str(APK),timeout=120),flush=True)
    c,session,script=connect(device)
    result={}
    assert c.evaluate("(()=>{const x="+json.dumps(before)+";return db.clients.some(c=>c.id===x.id&&c.name===x.name)&&JSON.parse(localStorage.getItem(KEY)).clients.some(c=>c.id===x.id&&c.name===x.name)})()"),'Registro perdido en actualizacion'
    assert c.evaluate("JSON.stringify({lots:db.lots.map(l=>[l.id,l.name,l.initial,l.birth,l.arrival]),purchases:db.moves.filter(m=>m.type==='compra').map(m=>[m.id,m.item,m.qty,m.cost])})") == json.dumps(persisted,separators=(',',':'),ensure_ascii=False), 'Lotes o compras cambiaron'
    print('PASS: Android 1.42 a 1.43 conserva formulario, 2 lotes y compras sinteticas',flush=True)
    def shot(name,selector=None):
        if selector:
            c.evaluate("document.querySelector("+json.dumps(selector)+").scrollIntoView({block:'start'})")
            time.sleep(.35)
        data=c.call('Page.captureScreenshot',{'format':'png','captureBeyondViewport':False})['data']
        (HERE/(name+'-android.png')).write_bytes(base64.b64decode(data))


    try:
        result['version']=shell('dumpsys','package',PKG).split('versionCode=')[1].split()[0]
        assert result['version']=='202612043', result
        result['bridge']=c.evaluate("Object.fromEntries(['update','exportFile','print','readThermometer','setHomeIcon'].map(x=>[x,typeof window.FincaAndroid?.[x]==='function']))")
        assert all(result['bridge'].values()),result
        for view,tab in [('inicio',''),('lotes','lotes'),('inventario','plan'),('consumos','resumen'),('guia',''),('finanzas','caja'),('finanzas','efectivo'),('finanzas','nequi'),('ventas','historial'),('respaldo','respaldo')]:
            c.evaluate('goTab('+json.dumps(view)+','+json.dumps(tab)+')')
            result[view]=c.evaluate("({visible:!!document.querySelector('#view').textContent.trim(), fits:document.documentElement.scrollWidth<=innerWidth+2})")
            assert all(result[view].values()),(view,result[view])
            if view=='respaldo':assert c.evaluate("document.querySelector('#view').textContent.includes('Android 1.43')")
            shot(view+'-'+(tab or 'principal'))
            if view=='inicio':
                assert c.evaluate("document.querySelectorAll('.feeding143').length===2&&document.querySelectorAll('.supply143').length===2&&document.querySelector('.dash-shell > .dash-kpis').offsetParent!==null"),'Pantalla inicial incompleta'
                assert c.evaluate("getComputedStyle(document.querySelector('.feeding143')).backgroundColor==='rgb(229, 241, 231)'"),'Se perdio color aprobado de alimentacion'
                shot('abastecimiento','.supply143')
                shot('resumen-financiero','.dashboard-group-label')
                for title,tabname in [('Efectivo','efectivo'),('Nequi','nequi'),('Caja total','caja')]:
                    c.evaluate("Array.from(document.querySelectorAll('.dash-kpis button')).find(x=>x.querySelector('small').textContent==="+json.dumps(title)+").click()")
                    assert c.evaluate("activeTab==="+json.dumps(tabname)+"&&!!document.querySelector('.module-tabs button.selected')"),'Acceso financiero no visible'
                    c.evaluate("goTab('inicio')")
            if view=='lotes':
                assert c.evaluate("document.querySelectorAll('.lot-card').length===2&&document.querySelectorAll('.lot-card .lot-metrics>div').length===6"),'Indicadores originales ausentes'
                c.evaluate("document.querySelector('.lot-card summary').click();Array.from(document.querySelectorAll('.lot-card summary')).find(x=>x.textContent==='Alimentación y abastecimiento').click()")
                assert c.evaluate("document.querySelector('.stage143').offsetParent!==null && document.querySelector('.stage143').innerText.includes('Por abastecer')"),'Detalle del lote ausente'
                shot('lote-alimentacion','.stage143')
                c.evaluate("document.querySelectorAll('.lot-card .stage143')[1].scrollIntoView({block:'start'})")
                time.sleep(.35);shot('lote-engorde')

        result['jsErrors']=c.errors
        assert not c.errors,c.errors
        result['apkSha256']=SHA
        result['afterNavigation']=c.evaluate("(()=>{const x="+json.dumps(before)+";return db.clients.some(c=>c.id===x.id&&c.name===x.name)&&JSON.parse(localStorage.getItem(KEY)).clients.some(c=>c.id===x.id&&c.name===x.name)})()")
        assert result['afterNavigation']
    finally:c.close();session.detach()
    c,session,script=connect(device)
    try:
        result['persistentAfterRestart']=c.evaluate("(()=>{const x="+json.dumps(before)+";return db.clients.some(c=>c.id===x.id&&c.name===x.name)&&JSON.parse(localStorage.getItem(KEY)).clients.some(c=>c.id===x.id&&c.name===x.name)})()")
        assert result['persistentAfterRestart']
        REPORT.write_text(json.dumps(result,ensure_ascii=False,indent=2))
        print(json.dumps(result,ensure_ascii=False,indent=2),flush=True)
        print('PASS: 1.42 -> 1.43 conserva formulario, navegación y reinicio; puente nativo disponible',flush=True)
    finally:c.close();session.detach()
if __name__=='__main__':main()
