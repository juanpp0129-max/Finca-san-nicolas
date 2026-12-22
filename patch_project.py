from pathlib import Path
import re
import sys

root = Path(sys.argv[1])
manifest = root / "AndroidManifest.xml"
smali = root / "smali/com/fincasannicolas/avicola"
actions = smali / "MainActivity$DeviceActions.smali"
main = smali / "MainActivity.smali"
html = root / "assets/index.html"

text = manifest.read_text(encoding="utf-8")
text = re.sub(r' android:versionCode="[^"]*"', '', text)
text = re.sub(r' android:versionName="[^"]*"', '', text)
text, package_count = re.subn(
    r'(package="com\.fincasannicolas\.avicola")',
    r'\1 android:versionCode="202612049" android:versionName="1.46.3"',
    text,
    count=1,
)
if package_count != 1:
    raise SystemExit("No se reconoció el paquete Android de Finca San Nicolás")
manifest.write_text(text, encoding="utf-8")

apktool_yml = root / "apktool.yml"
text = apktool_yml.read_text(encoding="utf-8")
if "versionInfo:" not in text:
    raise SystemExit("No se encontró la metadata de versión de Apktool")
text, code_count = re.subn(r"(?m)^  versionCode:.*$", "  versionCode: '202612049'", text, count=1)
text, name_count = re.subn(r"(?m)^  versionName:.*$", "  versionName: 1.46.3", text, count=1)
if code_count != 1 or name_count != 1:
    raise SystemExit("No se pudieron actualizar los datos de versión de Apktool")
apktool_yml.write_text(text, encoding="utf-8")

text = actions.read_text(encoding="utf-8")
if "connectDriveSync(Ljava/lang/String;)V" in text:
    raise SystemExit("El puente Drive ya estaba aplicado")
methods = r'''
.method public connectDriveSync(Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0, p1}, Lcom/fincasannicolas/avicola/DriveSync;->connect(Landroid/app/Activity;Ljava/lang/String;)V
    return-void
.end method

.method public syncDriveData(Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0, p1}, Lcom/fincasannicolas/avicola/DriveSync;->sync(Landroid/content/Context;Ljava/lang/String;)V
    return-void
.end method

.method public readDriveSync()Ljava/lang/String;
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->read(Landroid/content/Context;)Ljava/lang/String;
    move-result-object v0
    return-object v0
.end method

.method public isDriveSyncConnected()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->isConnected(Landroid/content/Context;)Z
    move-result v0
    return v0
.end method

.method public hasDriveSyncConflict()Z
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->hasConflict(Landroid/content/Context;)Z
    move-result v0
    return v0
.end method

.method public acknowledgeDriveSync()V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->acknowledge(Landroid/content/Context;)V
    return-void
.end method

.method public keepLocalDriveSync(Ljava/lang/String;)V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0, p1}, Lcom/fincasannicolas/avicola/DriveSync;->keepLocal(Landroid/content/Context;Ljava/lang/String;)V
    return-void
.end method

.method public disconnectDriveSync()V
    .locals 1
    .annotation runtime Landroid/webkit/JavascriptInterface;
    .end annotation
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity$DeviceActions;->this$0:Lcom/fincasannicolas/avicola/MainActivity;
    invoke-static {v0}, Lcom/fincasannicolas/avicola/DriveSync;->disconnect(Landroid/content/Context;)V
    return-void
.end method
'''
text = text.rstrip() + "\n" + methods + "\n"
actions.write_text(text, encoding="utf-8")

text = main.read_text(encoding="utf-8")
needle = '    invoke-super {p0, p1, p2, p3}, Landroid/app/Activity;->onActivityResult(IILandroid/content/Intent;)V\n'
insert = needle + '''
    invoke-static {p0, p1, p2, p3}, Lcom/fincasannicolas/avicola/DriveSync;->onActivityResult(Landroid/app/Activity;IILandroid/content/Intent;)V
    const/4 v0, 0x3
    if-ne p1, v0, :drive_sync_result_end
    iget-object v0, p0, Lcom/fincasannicolas/avicola/MainActivity;->web:Landroid/webkit/WebView;
    if-eqz v0, :drive_sync_result_end
    const-string v1, "if(typeof driveSyncConnected==='function')driveSyncConnected()"
    const/4 v2, 0x0
    invoke-virtual {v0, v1, v2}, Landroid/webkit/WebView;->evaluateJavascript(Ljava/lang/String;Landroid/webkit/ValueCallback;)V
    :drive_sync_result_end
'''
if text.count(needle) != 1:
    raise SystemExit("No se encontró exactamente una entrada de resultado SAF")
text = text.replace(needle, insert, 1)
main.write_text(text, encoding="utf-8")

text = html.read_text(encoding="utf-8")
if "function driveSyncCard()" in text:
    raise SystemExit("La sincronización JavaScript ya estaba aplicada")
text = text.replace("let db,loadError136=false;", "let db,loadError136=false;let driveSyncTimer=null,driveSyncApplying=false;", 1)
old_commit = "localStorage.setItem(KEY,encoded);return true;"
if text.count(old_commit) != 1:
    raise SystemExit("No se encontró el guardado central de registros")
text = text.replace(old_commit, "localStorage.setItem(KEY,encoded);queueDriveSync();return true;", 1)

helpers = r'''function driveSyncPayload(){if(loadError136)throw Error('Los registros locales están protegidos y no se pueden sincronizar');const config=fincaCoords();return JSON.stringify({format:'avicola_v3',exportedAt:new Date().toISOString(),data:{...db,...(config.custom?{fincaLocation:{lat:config.lat,lon:config.lon}}:{})}})}
function queueDriveSync(delay=1200){if(!window.FincaAndroid||typeof FincaAndroid.syncDriveData!=='function'||loadError136||driveSyncApplying)return;clearTimeout(driveSyncTimer);driveSyncTimer=setTimeout(()=>{try{FincaAndroid.syncDriveData(driveSyncPayload())}catch(e){console.error('No se pudo iniciar la sincronización con Drive',e)}},delay)}
function connectDriveSync(){if(!window.FincaAndroid)return alert('La sincronización con Drive está disponible en la aplicación Android');if(loadError136)return alert('La base local está protegida; no se reemplazaron los registros');try{FincaAndroid.connectDriveSync(driveSyncPayload())}catch(e){alert('No se pudo conectar Drive: '+e.message)}}
function driveSyncConnected(){queueDriveSync(100);render()}
function disconnectDriveSync(){if(!window.FincaAndroid)return;FincaAndroid.disconnectDriveSync();render()}
async function applyDriveSync(){if(!window.FincaAndroid||!FincaAndroid.isDriveSyncConnected())return alert('Primero conecta el archivo de Drive');const before=localStorage.getItem(KEY);let changed=false;try{const raw=FincaAndroid.readDriveSync();if(!raw)return alert('No se pudo leer el archivo de Drive. Revisa la conexión y el permiso.');const file=new File([raw],'Finca_San_Nicolas_datos.json',{type:'application/json'});driveSyncApplying=true;await importData({target:{files:[file]}});changed=localStorage.getItem(KEY)!==before;if(changed)FincaAndroid.acknowledgeDriveSync()}catch(e){alert('No se pudo revisar la corrección de Drive: '+e.message)}finally{driveSyncApplying=false;if(changed)queueDriveSync(100)}}
function keepLocalDriveData(){if(!confirm('¿Conservar los registros de este celular y reemplazar el archivo modificado de Drive?'))return;try{FincaAndroid.keepLocalDriveSync(driveSyncPayload());render()}catch(e){alert('No se pudo resolver la sincronización: '+e.message)}}
function driveSyncCard(){if(!window.FincaAndroid||typeof FincaAndroid.isDriveSyncConnected!=='function')return '';const connected=FincaAndroid.isDriveSyncConnected(),conflict=connected&&FincaAndroid.hasDriveSyncConflict();return `<div class="card section"><h2>Sincronización con Drive</h2><p>${conflict?'Drive tiene cambios pendientes. La app los protegió y no los reemplazó. Revisa la corrección o conserva los registros del celular.':connected?'Conectado. La app actualiza el mismo archivo cuando guarda registros.':'Conecta una vez y elige Google Drive para mantener un solo archivo actualizado.'}</p><div class="actions">${connected?'<button class="btn secondary" type="button" onclick="applyDriveSync()">Revisar corrección recibida</button>'+(conflict?'<button class="btn secondary" type="button" onclick="keepLocalDriveData()">Conservar datos del celular</button>':'')+'<button class="btn secondary" type="button" onclick="disconnectDriveSync()">Desconectar</button>':'<button class="btn" type="button" onclick="connectDriveSync()">Conectar Drive</button>'}</div><p class="hint">Se conserva tu base local. La app solo escribe en el archivo que selecciones.</p></div>`}
'''
anchor = "function viewRespaldo(){"
if text.count(anchor) != 1:
    raise SystemExit("No se encontró la vista de configuración")
text = text.replace(anchor, helpers + anchor, 1)
needle = '</div><div class="card section"><h2>Respaldo de tus registros</h2>'
if text.count(needle) != 1:
    raise SystemExit("No se encontró el bloque de respaldos para insertar la sincronización")
text = text.replace(needle, '</div>${driveSyncCard()}<div class="card section"><h2>Respaldo de tus registros</h2>', 1)
if text.count('<h2>Android 1.45</h2>') != 1:
    raise SystemExit("No se reconoció el rótulo de versión")
text = text.replace('<h2>Android 1.45</h2>', '<h2>Android 1.46.3</h2>', 1)
old_help = 'Los datos se guardan localmente en este dispositivo; no hay sincronización remota automática. Exporta una copia frecuente y antes de restaurar.'
new_help = 'Los datos se guardan localmente en este dispositivo. Si conectas Drive, la app mantiene actualizado el mismo archivo al guardar registros; antes de aplicar correcciones recibidas, revisa la vista previa.'
if text.count(old_help) != 1:
    raise SystemExit("No se reconoció la instrucción anterior de respaldo")
text = text.replace(old_help, new_help, 1)
old_start = 'autoFeedToday();\nrender();\nsyncHomeIcon(false);'
if text.count(old_start) != 1:
    raise SystemExit("No se encontró la inicialización principal")
text = text.replace(old_start, 'autoFeedToday();\nrender();\nqueueDriveSync(900);\nsyncHomeIcon(false);', 1)
old_online = "window.addEventListener('online',()=>updateWeather());"
if text.count(old_online) != 1:
    raise SystemExit("No se encontró el manejador de conexión")
text = text.replace(old_online, "window.addEventListener('online',()=>{updateWeather();queueDriveSync(1200)});", 1)
html.write_text(text, encoding="utf-8")

print("Parches 1.46.3 aplicados: SAF Drive, guardado automático del mismo archivo, lectura validada para correcciones y controles en Configuración")
