// Reutilización literal de geometría y accesibilidad de 1.49.0; no cambia umbrales.
async function auditScreen(pg){
 return pg.evaluate(()=>{
  const view=document.querySelector('#view'),issues=[],targets=[],texts=[],contrast=[],palette=[];
  function color(s){const n=String(s||'').match(/[\d.]+/g)?.map(Number);return n?.length>=3?[n[0],n[1],n[2],n[3]??1]:null}
  function bg(el){let c=[255,255,255,1],chain=[];for(let n=el;n;n=n.parentElement)chain.push(n);
    for(const n of chain.reverse()){const x=color(getComputedStyle(n).backgroundColor);if(x)c=[...x.slice(0,3).map((v,i)=>v*x[3]+c[i]*(1-x[3])),1]}return c.map(Math.round)}
  function lum(c){return c.slice(0,3).map(v=>v/255).map(v=>v<=0.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0)}
  function ratio(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
  const visible=el=>{
    if(!el||!el.isConnected||!el.getClientRects().length||el.closest('[hidden],[inert]'))return false;
    const c=getComputedStyle(el),r=el.getBoundingClientRect();
    return r.width>0&&r.height>0&&c.visibility!=='hidden'&&c.display!=='none'&&Number(c.opacity)!==0;
  };
  const scrolling=el=>{
    if(el.closest('.tablewrap,table,[data-qa-allow-scroll]'))return true;
    for(let n=el.parentElement;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      if(['auto','scroll'].includes(getComputedStyle(n).overflowX)&&n.scrollWidth>n.clientWidth+2)return true;
    }
    return false;
  };
  const items=[...document.querySelectorAll('main *,.mobile-bottom *,dialog[open] *')];
  for(const el of items){
    if(!visible(el)||el.closest('svg,canvas,select>option'))continue;
    const r=el.getBoundingClientRect(),c=getComputedStyle(el);
    const cls=typeof el.className==='string'?el.className.slice(0,100):'';
    const label=(el.innerText||el.getAttribute('aria-label')||'').trim().replace(/\s+/g,' ').slice(0,100);
    if(!scrolling(el)&&(r.right>innerWidth+2||r.left< -2))issues.push({type:'horizontal',tag:el.tagName,cls,label,left:Math.round(r.left),right:Math.round(r.right)});
    if(el.matches('button, summary, a[href], [role=button], input:not([type=checkbox]):not([type=radio]), select, textarea')){
      const interactive= !el.matches(':disabled')&&c.pointerEvents!=='none';
      if(interactive&&r.width>0&&r.height>0&&Math.min(r.width,r.height)<47){targets.push({tag:el.tagName,cls,label,width:Math.round(r.width),height:Math.round(r.height)});}
    }
    if(el.matches('INPUT,SELECT,TEXTAREA')||scrolling(el)||!label)continue;
    // scrollWidth detects overflow even where nested spans own the actual text.
    if(el.clientWidth>0&&el.scrollWidth>el.clientWidth+3&&['hidden','clip'].includes(c.overflowX)&&!el.matches('main, #view, .mobile-bottom'))issues.push({type:'clipped-width',tag:el.tagName,cls,label,width:el.clientWidth,scrollWidth:el.scrollWidth});
    // Text range extents: truncated glyphs/lines inside explicitly clipped boxes.
    if(el.childElementCount===0&&el.textContent.trim()&&(['hidden','clip'].includes(c.overflowX)||['hidden','clip'].includes(c.overflowY))){
      const range=document.createRange();range.selectNodeContents(el);
      const tr=range.getBoundingClientRect();
      if(tr.width>0&&tr.height>0&&(tr.right>r.right+3||tr.left<r.left-3||tr.bottom>r.bottom+3||tr.top<r.top-3))issues.push({type:'clipped-text',tag:el.tagName,cls,label});
    }
    if(el.childElementCount===0&&label&&c.fontSize){
      texts.push({tag:el.tagName,cls,px:Math.round(parseFloat(c.fontSize)*10)/10});
      // Text only, excluding colored pictograms, SVG controls, native hidden options and disabled controls.
      if(/[A-Za-zÁÉÍÓÚáéíóúÑñ0-9]{2}/.test(label)&&!el.closest(':disabled,[aria-disabled=true],.f48-select-shell select')){
        const fgc=color(c.color),bgc=bg(el);if(fgc){const fg=[...fgc.slice(0,3).map((v,i)=>v*fgc[3]+bgc[i]*(1-fgc[3])),1],r=ratio(fg,bgc),font=parseFloat(c.fontSize),weight=parseFloat(c.fontWeight)||400,limit=(font>=24||(font>=18.66&&weight>=700))?3:4.5;
        if(r+0.02<limit)contrast.push({tag:el.tagName,cls,label,ratio:Number(r.toFixed(2)),limit,fg:c.color,bg:bgc.slice(0,3)});}
      }
    }
  }
  const formActions=[...view.querySelectorAll('form')].map(f=>{
    const fields=[...f.querySelectorAll('input,select,textarea')].map(i=>[i.name||'#'+i.id,i.tagName.toLowerCase(),i.type||'',i.required?'required':'',i.disabled?'disabled':''].join('|')).sort();
    return {action:f.dataset.action||f.getAttribute('action')||'(sin data-action)',fields};
  }).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const actions=[...view.querySelectorAll('[onclick]')].map(el=>el.getAttribute('onclick')).filter(Boolean);
  const selectLabels=[...view.querySelectorAll('select')].map(s=>({name:s.name,text:s.selectedOptions[0]?.textContent||'',width:Math.round(s.getBoundingClientRect().width),associated:!!s.labels?.length||s.hasAttribute('aria-label')||s.hasAttribute('aria-labelledby')}));
  const missingLabels=[...view.querySelectorAll('input:not([type=hidden]),select,textarea')].filter(visible).filter(el=>!el.labels?.length&&!el.hasAttribute('aria-label')&&!el.hasAttribute('aria-labelledby')&&!el.placeholder).map(e=>e.name||e.id||e.type);
  const rootOverflow=document.documentElement.scrollWidth>document.documentElement.clientWidth+2;
  const first=visible(view.querySelector('.next-feed'))?Math.round(view.querySelector('.next-feed').getBoundingClientRect().top):null;
  const labels=(el)=>(el?.querySelector('h1,h2,h3,.module-head,.f49-product-heading')?.innerText||el?.innerText||'').trim().replace(/\s+/g,' ').slice(0,100);
  for(const el of view.querySelectorAll('.module-card[data-module],.dash-kpi,.f49-section,.f49-form-card,.f49-inventory-product,.f49-purchase,.f49-client-list,.f49-sale-history,.f49-sale-new')){
    if(!visible(el))continue;const c=getComputedStyle(el),r=el.getBoundingClientRect();
    palette.push({cls:String(el.className),module:el.dataset.module||null,label:labels(el),color:c.color,bg:bg(el).slice(0,3),border:c.borderLeftColor,borderWidth:c.borderLeftWidth,top:Math.round(r.top+window.scrollY),w:Math.round(r.width),h:Math.round(r.height)});
  }
  const top=(sel)=>{const el=[...document.querySelectorAll(sel)].find(visible);return el?Math.round(el.getBoundingClientRect().top+window.scrollY):null};
  const header=document.querySelector('.app-topbar');
  const details=[...view.querySelectorAll('details')];
  const scrollheight=document.scrollingElement.scrollHeight;
  function overlap(a,b){return Math.max(0,Math.min(a.right,b.right)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top))}
  function inRect(a,b,eps=2){return a.left>=b.left-eps&&a.right<=b.right+eps&&a.top>=b.top-eps&&a.bottom<=b.bottom+eps}
  const wordIssues=[],navIssues=[],separationIssues=[];
  function splitWords(el,output){
    const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);let n;
    while(n=walker.nextNode()){
      if(!n.parentElement||!visible(n.parentElement))continue;
      for(const m of n.textContent.matchAll(/[\p{L}\p{N}]{3,}/gu)){
       const q=document.createRange();q.setStart(n,m.index);q.setEnd(n,m.index+m[0].length);
       const rects=[...q.getClientRects()].filter(r=>r.width>0.5&&r.height>0.5);
       const ys=new Set(rects.map(r=>Math.round(r.top/2)));
       if(ys.size>1)output.push({kind:'word-split',text:m[0],label:el.innerText?.trim(),lines:ys.size});
      }
    }
  }
  for(const el of view.querySelectorAll('.f49-module-directory .module-head h2,.f49-home-priority .module-head h2')){
    if(visible(el))splitWords(el,wordIssues);
  }
  const nav=document.querySelector('.mobile-bottom');
  if(nav&&visible(nav)){
   const nb=nav.getBoundingClientRect();
   if(nb.left< -2||nb.right>innerWidth+2||nb.bottom>innerHeight+2)navIssues.push({kind:'nav-outside',left:nb.left,right:nb.right,bottom:nb.bottom,viewport:[innerWidth,innerHeight]});
   const buttons=[...nav.querySelectorAll('button')].filter(visible);
   if(buttons.length!==5)navIssues.push({kind:'nav-button-count',count:buttons.length});
   const labels=[];
   for(const b of buttons){
    const br=b.getBoundingClientRect(),small=b.querySelector('small'),sym=b.querySelector('.nav-symbol');
    if(!small||!visible(small)){navIssues.push({kind:'missing-label',key:b.dataset.nav});continue;}
    const range=document.createRange();range.selectNodeContents(small);
    const rs=[...range.getClientRects()].filter(r=>r.width>0.5&&r.height>0.5);
    if(!rs.length){navIssues.push({kind:'label-empty',key:b.dataset.nav});continue;}
    if(sym&&visible(sym)){const sr=sym.getBoundingClientRect();if(rs.some(r=>overlap(r,sr)>2))navIssues.push({kind:'icon-label-overlap',key:b.dataset.nav});}
    if(rs.some(r=>!inRect(r,br)))navIssues.push({kind:'label-outside-button',key:b.dataset.nav,button:[br.left,br.top,br.right,br.bottom]});
    splitWords(small,navIssues);labels.push({key:b.dataset.nav,rects:rs,button:br});
   }
   for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
    const a=labels[i],b=labels[j];
    if(overlap(a.button,b.button)>2||a.rects.some(r=>b.rects.some(s=>overlap(r,s)>2)))navIssues.push({kind:'neighbor-overlap',keys:[a.key,b.key]});
   }
  }else navIssues.push({kind:'nav-hidden'});
  for(const tile of view.querySelectorAll('.f49-module-tile')){
   if(!visible(tile))continue;const box=tile.getBoundingClientRect(),head=tile.querySelector('.module-head'),body=tile.querySelector('.f49-module-body'),h=head?.getBoundingClientRect(),b=body?.getBoundingClientRect();
   if(!h||!b){separationIssues.push({kind:'missing-structure',key:tile.dataset.module});continue;}
   const parts=[...head.children].filter(visible).map(e=>({name:e.tagName,rect:e.getBoundingClientRect()}));
   if(parts.some(p=>!inRect(p.rect,box))||!inRect(h,box)||!inRect(b,box))separationIssues.push({kind:'tile-content-outside',key:tile.dataset.module});
   for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++)if(overlap(parts[i].rect,parts[j].rect)>2)separationIssues.push({kind:'tile-head-overlap',key:tile.dataset.module,parts:[parts[i].name,parts[j].name]});
   if(b.height>0&&b.top-h.bottom<2)separationIssues.push({kind:'tile-head-body-gap',key:tile.dataset.module,gap:Number((b.top-h.bottom).toFixed(1))});
  }
  const dat={wordIssues,navIssues,separationIssues,height:scrollheight,viewport:window.innerHeight,details:details.length,detailsOpen:details.filter(d=>d.open).length,detailsVisible:details.filter(visible).length,
   palette,contrastCount:contrast.length,contrast:contrast.slice(0,120),headerHeight:header?Math.round(header.getBoundingClientRect().height):null,visibleControlCount: [...view.querySelectorAll('button,input,select,textarea,summary')].filter(visible).length,
   composition:{directoryTop:top('.f49-module-directory'),priorityTop:top('.f49-home-priority'),alertsTop:top('.f49-home-alerts'),financeTop:top('.f49-home-finance'),firstTileTop:top('.dash-shell .module-card'),firstKpiTop:top('.dash-kpi'),firstH2Top:top('#view h2'),firstFormTop:top('#view form'),firstEditTop:top('#view [onclick*="openEdit"], #view .edit-link'),firstClientTop:top('.record-card,.f49-client-list'),purchaseTop:top('.f49-purchase'),productTop:top('.f49-inventory-product')},
   forms:view.querySelectorAll('form').length,fields:view.querySelectorAll('input,select,textarea').length,formActions,actions:[...new Set(actions)].sort(),rootOverflow,
   rootScrollWidth:document.documentElement.scrollWidth,clientWidth:document.documentElement.clientWidth,
   issues:issues.slice(0,150),issueCount:issues.length,targets:targets.slice(0,150),targetCount:targets.length,missingLabels,
   selectLabels,firstRationTop:first,lessThan12px:texts.filter(x=>x.px<12).length};
  return dat;
 });
}

module.exports=auditScreen;
