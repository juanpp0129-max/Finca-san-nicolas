let navStack=[],navRestoring=false;
function navPos(){return {page,tab:activeTab,scroll:window.scrollY||0,lotContext:f50ContextLot}}
async function navigateRecord(dest,tab='',lotContext=undefined){
 if(!(await leaveEditor()))return false;
 const old=navPos(),nextLot=lotContext===undefined?f50Selected():lotContext;
 if(old.page===dest&&(!tab||tab===old.tab)&&nextLot===f50ContextLot){document.body.classList.remove('menu-open');return true}
 navStack.push(old);
 f50ContextLot=nextLot;f50Histories={};
 try{history.pushState({finca:true},'','#'+dest+(tab?'/'+tab:''))}catch{}
 page=dest;activeTab=tab;document.body.classList.remove('menu-open');render();window.scrollTo(0,0);return true;
}

let backPending=false;
async function backRecord(){if(backPending)return true;if(document.body.classList.contains('menu-open')){toggleMenu();return true}if(document.querySelector('.inline-edit')){if(await leaveEditor())closeEdit();return true}if(navStack.length){backPending=true;history.back();setTimeout(()=>backPending=false,500);return true}if(page!=='inicio'){await navigateRecord('inicio');return true}return !(await leaveEditor());}
/* Android llama androidBackRecord() y espera un booleano síncrono ("true" = ya respondió la app).
   Sin formularios abiertos responde igual que antes; con un formulario sucio pregunta con la hoja.*/
function androidBackRecord(){
 if(backPending)return true;
 if(document.body.classList.contains('menu-open')){toggleMenu();return true}
 if(document.querySelector('.inline-edit')){leaveEditor().then(ok=>{if(ok)closeEdit();});return true}
 if(navStack.length){backPending=true;history.back();setTimeout(()=>backPending=false,500);return true}
 if(page!=='inicio'){navigateRecord('inicio');return true}
 if(!document.querySelector('form[data-dirty="1"]'))return false;
 // Con cambios sin guardar en Inicio, Android necesita la respuesta antes de mostrar su diálogo de salida.
 const ok=confirm('¿Salir sin guardar los cambios?');
 if(ok){const f=document.querySelector('form[data-dirty="1"]');if(f)delete f.dataset.dirty;}
 return !ok;
}
async function onHistoryBack(){backPending=false;if(!(await leaveEditor())){history.pushState({finca:true},'','#'+page);return}const last=navStack.pop();if(last){page=last.page;activeTab=last.tab;f50ContextLot=last.lotContext||'';f50Histories={};document.body.classList.remove('menu-open');render();window.scrollTo(0,last.scroll)}else if(page!=='inicio'){page='inicio';activeTab='';f50ContextLot='';f50Histories={};render();window.scrollTo(0,0)}}

