for(const name of ['pointerdown','pointerup','pointercancel','scroll','wheel','keydown','keyup','focusout','change','click','toggle','selectionchange','close']){
 document.addEventListener(name,e=>{if(name==='pointerdown')pointerBusy148=true;if(name==='pointerup'||name==='pointercancel')pointerBusy148=false;if(name!=='toggle')lastInput148=performance.now();scheduleAuto148()},{capture:true,passive:true});
}
window.addEventListener('blur',()=>{pointerBusy148=false;scheduleAuto148()});
window.addEventListener('popstate',onHistoryBack);
(async()=>{
if(loadError136){render();return;}
db=p2MigrarEsquema154(db);
autoFeedToday();
render();
syncHomeIcon(false);
updateWeather();
window.addEventListener('online',()=>{updateWeather();queueDriveSync(1200)});
if(window.FincaAndroid&&typeof FincaAndroid.syncDriveData==='function'&&FincaAndroid.isDriveSyncConnected?.()&&!FincaAndroid.hasDriveSyncConflict?.()&&FincaAndroid.isDriveSyncInitialized?.())queueDriveSync(900);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){const changed=autoFeedToday();if(changed||['inicio','guia'].includes(page))requestAuto148();refreshClimatePanels();updateWeather();if(window.FincaAndroid&&typeof FincaAndroid.syncDriveData==='function'&&FincaAndroid.isDriveSyncConnected?.()&&!FincaAndroid.hasDriveSyncConflict?.())queueDriveSync(1200)}});
setInterval(()=>{if(!document.hidden){refreshClimatePanels();updateWeather()}},15*60000);
setInterval(()=>{if(!document.hidden){const changed=autoFeedToday();refreshClimatePanels();const clk=document.getElementById('top-clock');if(clk)clk.textContent=dateTimeCO(Date.now());if(changed||['inicio','guia'].includes(page))requestAuto148();}},60000);
if(!window.FincaAndroid&&'serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
