let navStack=[],navRestoring=false;
function navPos(){return {page,tab:activeTab,scroll:window.scrollY||0,lotContext:f50ContextLot}}
function navigateRecord(dest,tab='',lotContext=undefined){
 if(!leaveEditor())return false;
 const old=navPos(),nextLot=lotContext===undefined?f50Selected():lotContext;
 if(old.page===dest&&(!tab||tab===old.tab)&&nextLot===f50ContextLot){document.body.classList.remove('menu-open');return true}
 navStack.push(old);
 f50ContextLot=nextLot;f50Histories={};
 try{history.pushState({finca:true},'','#'+dest+(tab?'/'+tab:''))}catch{}
 page=dest;activeTab=tab;document.body.classList.remove('menu-open');render();window.scrollTo(0,0);return true;
}

let backPending=false;
function backRecord(){if(backPending)return true;if(document.body.classList.contains('menu-open')){toggleMenu();return true}if(document.querySelector('.inline-edit')){if(leaveEditor())closeEdit();return true}if(navStack.length){backPending=true;history.back();setTimeout(()=>backPending=false,500);return true}if(page!=='inicio'){navigateRecord('inicio');return true}return !leaveEditor();}
function androidBackRecord(){return backRecord();}
function onHistoryBack(){backPending=false;if(!leaveEditor()){history.pushState({finca:true},'','#'+page);return}const last=navStack.pop();if(last){page=last.page;activeTab=last.tab;f50ContextLot=last.lotContext||'';f50Histories={};document.body.classList.remove('menu-open');render();window.scrollTo(0,last.scroll)}else if(page!=='inicio'){page='inicio';activeTab='';f50ContextLot='';f50Histories={};render();window.scrollTo(0,0)}}

