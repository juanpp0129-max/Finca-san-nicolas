"""Automated upgrade smoke test; never accesses a real user's records."""
import re,subprocess,time,xml.etree.ElementTree as ET
from pathlib import Path
PKG='com.fincasannicolas.avicola'; NAME='ClienteCI136'
def adb(*args,timeout=60):
 return subprocess.check_output(['adb',*args],text=True,stderr=subprocess.STDOUT,timeout=timeout)
def shell(*args,timeout=60):return adb('shell',*args,timeout=timeout)
def dump():
 for _ in range(5):
  try:
   shell('uiautomator','dump','/sdcard/finca-ci.xml',timeout=25)
   return ET.fromstring(shell('cat','/sdcard/finca-ci.xml'))
  except (subprocess.SubprocessError,ET.ParseError):time.sleep(1)
 raise AssertionError('No accessibility tree from Android')
def find(pattern,clazz=None,timeout=35,required=True):
 deadline=time.monotonic()+timeout
 while time.monotonic()<deadline:
  for n in dump().iter('node'):
   a=n.attrib; label=' '.join([a.get('text',''),a.get('content-desc',''),a.get('resource-id','')]);
   if re.search(pattern,label,re.I) and (clazz is None or a.get('class')==clazz) and len(re.findall(r'\d+',a.get('bounds','')))==4:
    x,y,x2,y2=map(int,re.findall(r'\d+',a['bounds']));
    if x2>x and y2>y and a.get('enabled','true')=='true':return a
  time.sleep(.5)
 if required:raise AssertionError('UI element absent: '+pattern)
def tap_node(a):
 x,y,x2,y2=map(int,re.findall(r'\d+',a['bounds']));assert x2>x and y2>y, a['bounds'];shell('input','tap',str((x+x2)//2),str((y+y2)//2));time.sleep(.4)
def tap(pattern,clazz=None):tap_node(find(pattern,clazz))
def launch():
 shell('am','force-stop',PKG);shell('am','start','-W','-n',PKG+'/.MainActivity');find('Menú de la finca|Panel operativo|Finca San Nicolás')
def open_clients():
 a=find(r'(^|\s)Clientes(\s|$)',clazz='android.widget.Button',timeout=5,required=False)
 if a is None:
  menu=find(r'^Menú\s*
  if menu:tap_node(menu)
  a=find(r'(^|\s)Clientes(\s|$)',clazz='android.widget.Button',timeout=10,required=False)
 if a is None:
  for _ in range(4):
   shell('input','swipe','540','1450','540','650','400');a=find('Clientes',clazz='android.widget.Button',timeout=4,required=False)
   if a is not None:break
 if a is None:a=find('Clientes',timeout=10)
 tap_node(a);find('Nuevo cliente|Nombre del cliente|Clientes registrados')
def check_version(code):
 assert re.search(r'versionCode='+str(code)+r'\b',shell('dumpsys','package',PKG)),str(code)

def main():
 shell('wm','size','1080x1920');shell('wm','density','320')
 for k in ('window_animation_scale','transition_animation_scale','animator_duration_scale'):shell('settings','put','global',k,'0')
 adb('install','Finca_San_Nicolas_Android_1_35.apk',timeout=120);check_version(202612035);launch();open_clients()
 if not find(NAME,timeout=5,required=False):
  field=find('Nombre del cliente',clazz='android.widget.EditText',timeout=6,required=False)
  if field is None:field=find('',clazz='android.widget.EditText')
  tap_node(field);shell('input','text',NAME);shell('input','keyevent','4');tap('Guardar registro',clazz='android.widget.Button')
 find(NAME);launch();open_clients();find(NAME)
 # Install replacement without data deletion. No uninstall or app data reset.
 adb('install','-r','validacion/1.36/Finca_San_Nicolas_Android_1_36.apk',timeout=120);check_version(202612036);launch();open_clients();find(NAME)
 launch();open_clients();find(NAME)
 print('PASS: Android 1.35 → 1.36, signature accepted, app opens, synthetic client retained through upgrade and restart')
if __name__=='__main__':
 try:main()
 except Exception:
  try:
   print(ET.tostring(dump(),encoding='unicode'))
   print(shell('dumpsys','activity','activities')[-3000:])
  except Exception:pass
  raise
,clazz='android.widget.Button',timeout=7,required=False)
  if menu is None:menu=find('Menú de la finca',timeout=7,required=False)
  if menu:tap_node(menu)
  a=find(r'(^|\s)Clientes(\s|$)',clazz='android.widget.Button',timeout=10,required=False)
 if a is None:a=find('Clientes',timeout=10)
 tap_node(a);find('Nuevo cliente|Nombre del cliente|Clientes registrados')
def check_version(code):
 assert re.search(r'versionCode='+str(code)+r'\b',shell('dumpsys','package',PKG)),str(code)

def main():
 shell('wm','size','1080x1920');shell('wm','density','320')
 for k in ('window_animation_scale','transition_animation_scale','animator_duration_scale'):shell('settings','put','global',k,'0')
 adb('install','Finca_San_Nicolas_Android_1_35.apk',timeout=120);check_version(202612035);launch();open_clients()
 if not find(NAME,timeout=5,required=False):
  field=find('Nombre del cliente',clazz='android.widget.EditText',timeout=6,required=False)
  if field is None:field=find('',clazz='android.widget.EditText')
  tap_node(field);shell('input','text',NAME);shell('input','keyevent','4');tap('Guardar registro',clazz='android.widget.Button')
 find(NAME);launch();open_clients();find(NAME)
 # Install replacement without data deletion. No uninstall or app data reset.
 adb('install','-r','validacion/1.36/Finca_San_Nicolas_Android_1_36.apk',timeout=120);check_version(202612036);launch();open_clients();find(NAME)
 launch();open_clients();find(NAME)
 print('PASS: Android 1.35 → 1.36, signature accepted, app opens, synthetic client retained through upgrade and restart')
if __name__=='__main__':
 try:main()
 except Exception:
  try:
   print(ET.tostring(dump(),encoding='unicode'))
   print(shell('dumpsys','activity','activities')[-3000:])
  except Exception:pass
  raise
