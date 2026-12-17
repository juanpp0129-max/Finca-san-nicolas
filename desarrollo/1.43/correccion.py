"""Presentation-only correction, based on approved exact 1.41. No data or engine changes."""
import pathlib, zipfile, hashlib, sys
BASE='5adc5b0eee34506c42dc796064d9e239618e932bfe053b8009cb23d5b59dd74b'
def apply(s):
    def one(a,b):
        nonlocal s
        assert s.count(a)==1,(a[:100],s.count(a))
        s=s.replace(a,b,1)
    # The 1.41 dashboard order, complete module grid, financial cards, quick actions
    # and all its original event handlers remain unchanged.
    start=s.index(" const feedBody=active.length?")
    end=s.index("\n const envBody=",start)
    s=s[:start]+""" const feedBody=active.length?active.map(l=>dashboardFeeding143(l)).join(''):'<small>Sin lotes activos</small>';"""+s[end:]
    one("alerts.push([feedName(item),supplyAlertDetail(p,b),'inventario','plan',st.kind]);","alerts.push([feedName(item),dashboardSupply143(item,p,b,f),'inventario','plan',st.kind]);")
    # Keep every previous stage datum, but prioritize the remaining demand and per-lot allocation.
    start=s.index(" const feedSection=['inicio','engorde'].map(")
    end=s.index("\n const records=",start)
    s=s[:start]+""" const feedSection=['inicio','engorde'].map(item=>lotStage143(l,item,forecast)).join('');"""+s[end:]
    # Nothing else in lots, consumption, inventory, finance, sales, guide or settings changes.
    one('function dashboardR2(){',pathlib.Path(__file__).with_name('ui143.js').read_text()+'\nfunction dashboardR2(){')
    one('</head>','<style id="presentacion143">\n'+pathlib.Path(__file__).with_name('ui143.css').read_text()+'\n</style></head>')
    one('Android 1.41','Android 1.43')
    return s
if __name__=='__main__':
    apk,out=map(pathlib.Path,sys.argv[1:3])
    assert hashlib.sha256(apk.read_bytes()).hexdigest()==BASE
    with zipfile.ZipFile(apk) as z:s=z.read('assets/index.html').decode()
    out.parent.mkdir(parents=True,exist_ok=True);out.write_text(apply(s))
