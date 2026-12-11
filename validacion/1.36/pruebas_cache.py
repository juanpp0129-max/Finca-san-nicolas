from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
import shutil,json,hashlib
root=Path(__file__).resolve().parents[1]/'apk/assets'
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)));Thread(target=srv.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{srv.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 c=b.new_context();page=c.new_page();page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(origin) else route.abort());page.goto(origin+'/index.html',wait_until='domcontentloaded');page.evaluate('navigator.serviceWorker.ready');page.reload(wait_until='domcontentloaded');page.wait_for_function('!!navigator.serviceWorker.controller');cache=page.evaluate('caches.keys()');assert 'avicola-san-nicolas-v1-36-cierre' in cache
 c.set_offline(True);page.reload(wait_until='domcontentloaded');page.wait_for_selector('#nav button');
 for f in ['index.html','qr.js','abastecimiento.js','manifest.webmanifest','icon.svg','assets/pollo_1.png','assets/pollo_2.png','assets/saco_inicio.png','assets/saco_engorde.png']:
  data=page.evaluate('async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);return Array.from(new Uint8Array(await r.arrayBuffer()))}',f);assert hashlib.sha256(bytes(data)).hexdigest()==hashlib.sha256((root/f).read_bytes()).hexdigest(),f
 print('PASS: Android web assets, offline reload, 9 resources exact, cache coherent');b.close()
srv.shutdown()
