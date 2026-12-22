from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
manifest = root / "AndroidManifest.xml"
actions = root / "smali/com/fincasannicolas/avicola/MainActivity$DeviceActions.smali"
activity = root / "smali/com/fincasannicolas/avicola/MainActivity.smali"
html = root / "assets/index.html"
ui = root / "assets/ui146.js"

text = manifest.read_text(encoding="utf-8")
text = re.sub(r' android:versionCode="[^"]*"', '', text)
text = re.sub(r' android:versionName="[^"]*"', '', text)
text, n = re.subn(
    r'(package="com\.fincasannicolas\.avicola")',
    r'\1 android:versionCode="202612053" android:versionName="1.46.7"',
    text,
    count=1,
)
if n != 1:
    raise SystemExit("No se reconoció el paquete Android de Finca San Nicolás")
manifest.write_text(text, encoding="utf-8")

apktool_yml = root / "apktool.yml"
text = apktool_yml.read_text(encoding="utf-8")
text, code_count = re.subn(r"(?m)^  versionCode:.*$", "  versionCode: 202612053", text, count=1)
text, name_count = re.subn(r"(?m)^  versionName:.*$", "  versionName: 1.46.7", text, count=1)
if code_count != 1 or name_count != 1:
    raise SystemExit("No se pudieron actualizar los datos de versión de Apktool")
apktool_yml.write_text(text, encoding="utf-8")

text = actions.read_text(encoding="utf-8")
if "readDriveSyncAsync(Ljava/lang/String;)V" in text:
    raise SystemExit("El puente de lectura asíncrona ya estaba aplicado")
text += r'''

.method public readDriveSyncAsync(Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-virtual {v0, p1}, Lcom/fincasannicolas/avicola/MainActivity;->readDriveSyncAsync(Ljava/lang/String;)V
    return-void
.end method

.method public isDriveSyncInitialized()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->isInitialized(Landroid/content/Context;)Z
    move-result v0
    return v0
.end method

.method public repairDriveSyncAsync(Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-virtual {v0, p1}, Lcom/fincasannicolas/avicola/MainActivity;->repairDriveSyncAsync(Ljava/lang/String;)V
    return-void
.end method
'''
actions.write_text(text, encoding="utf-8")

text = activity.read_text(encoding="utf-8")
if ".method public readDriveSyncAsync(Ljava/lang/String;)V" in text:
    raise SystemExit("El método público de lectura ya estaba aplicado")
text += r'''

.method public readDriveSyncAsync(Ljava/lang/String;)V
    .locals 1
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity;->web:Landroid/webkit/WebView;
    invoke-static {p0, v0, p1}, Lcom/fincasannicolas/avicola/DriveSync;->readAsync(Landroid/content/Context;Landroid/webkit/WebView;Ljava/lang/String;)V
    return-void
.end method
'''
text += r'''

.method public repairDriveSyncAsync(Ljava/lang/String;)V
    .locals 1
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity;->web:Landroid/webkit/WebView;
    invoke-static {p0, v0, p1}, Lcom/fincasannicolas/avicola/DriveSync;->reconnectAndRead(Landroid/app/Activity;Landroid/webkit/WebView;Ljava/lang/String;)V
    return-void
.end method
'''
activity.write_text(text, encoding="utf-8")

text = html.read_text(encoding="utf-8")
if "function readDriveSyncAsync146()" in text:
    raise SystemExit("La lectura asíncrona de Drive ya estaba aplicada")
anchor = "function driveSyncPayload(){"
helpers = r'''const driveReadWaiters146=new Map();let driveReadSequence146=0;
window.fincaDriveReadResult146=function(id,data,error){const pending=driveReadWaiters146.get(String(id));if(!pending)return;clearTimeout(pending.timer);driveReadWaiters146.delete(String(id));if(error)pending.reject(new Error(String(error)));else pending.resolve(String(data||''));};
function readDriveSyncAsync146(repair=false){return new Promise((resolve,reject)=>{const method=repair?'repairDriveSyncAsync':'readDriveSyncAsync';if(!window.FincaAndroid||typeof FincaAndroid[method]!=='function')return reject(new Error('Esta versión de la aplicación no incluye la reparación de Drive.'));const id=String(++driveReadSequence146),timeout=repair?300000:30000,timer=setTimeout(()=>{driveReadWaiters146.delete(id);reject(new Error('Drive tardó demasiado en responder. Comprueba la conexión y vuelve a intentar.'));},timeout);driveReadWaiters146.set(id,{resolve,reject,timer});try{FincaAndroid[method](id)}catch(e){clearTimeout(timer);driveReadWaiters146.delete(id);reject(e)}})}
'''
if text.count(anchor) != 1:
    raise SystemExit("No se encontró el bloque de sincronización con Drive")
text = text.replace(anchor, helpers + anchor, 1)
pattern = re.compile(r"async function applyDriveSync\(\)\{.*?\nfunction keepLocalDriveData\(", re.S)
replacement = r'''async function applyDriveSync(){if(!window.FincaAndroid||!FincaAndroid.isDriveSyncConnected())return alert('Primero conecta el archivo de Drive');const before=localStorage.getItem(KEY);let changed=false;driveSyncApplying=true;try{let raw;try{raw=await readDriveSyncAsync146()}catch(e){const message=String(e?.message||e);if(!message.includes('FileNotFoundException'))throw e;raw=await readDriveSyncAsync146(true)}if(!raw.trim())throw Error('El archivo conectado no contiene datos.');const file=new File([raw],'Finca_San_Nicolas_datos.json',{type:'application/json'});await importData({target:{files:[file]}});changed=localStorage.getItem(KEY)!==before;FincaAndroid.acknowledgeDriveSync()}catch(e){alert('No se pudo sincronizar Drive: '+(e?.message||String(e)))}finally{driveSyncApplying=false;if(changed)queueDriveSync(100)}}
function keepLocalDriveData('''
text, n = pattern.subn(replacement, text, count=1)
if n != 1:
    raise SystemExit("No se pudo actualizar la acción de lectura de Drive")
text = text.replace("<h2>Android 1.46.3</h2>", "<h2>Android 1.46.7</h2>", 1)
html.write_text(text, encoding="utf-8")

if not ui.exists():
    raise SystemExit("Falta ui146.js para conservar la corrección del control de iniciación")
text = ui.read_text(encoding="utf-8")
old = "const c=lotControl146(l.id),active=extensionActive146(l),enabled=c?.managed===true&&c.mode==='on',start=parseAt146(c?.startAt),scheduled=enabled&&!active&&start!==null;"
new = "const c=lotControl146(l.id),active=substitutionAt146(l,Date.now()),enabled=c?.managed===true&&c.mode==='on'||active,start=parseAt146(c?.startAt),scheduled=enabled&&!active&&start!==null;"
if text.count(old) == 1:
    text = text.replace(old, new, 1)
elif text.count(new) != 1:
    raise SystemExit("No se encontró el estado de sustitución para conservar su corrección")
ui.write_text(text, encoding="utf-8")

print("Parche 1.46.7 aplicado: el selector reautoriza el documento de Drive cuando la URI guardada falla.")
