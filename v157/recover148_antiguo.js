/* Finca San Nicolás · corrección antigua de la finca de la 1.48 (recover148).
   SACADO DEL CÓDIGO Y DEL ARRANQUE DE LA APP en la 1.57.0: la app ya no lleva
   esta función, ni el paquete cifrado, ni las huellas fijas 816de9ef… /
   d1b3cf7a…, ni la marca avicola_san_nicolas_v1_received148. El código actual
   no lo carga (build_apk.py no copia esta carpeta a los assets).

   QUÉ ES: la corrección puntual de los datos de la finca San Nicolás aplicada
   el 22 dic 2026 (6:52 a. m. de Colombia). Solo actuaba una vez, cuando los
   datos locales tenían exactamente la huella
   816de9efcb3d343438abba6bc850386d7d3b27a35a36793dd2e424c702ade0a5 (la copia
   real del 22 dic 2026 a las 7:52 a. m. de Colombia): descifraba un paquete
   AES-GCM incrustado, reemplazaba 9 movimientos, añadía 3 notas al historial
   de correcciones y fijaba feedControls146 (control de iniciación en engorde
   del Lot-002 del 20 al 24 de dic). El resultado daba la huella
   d1b3cf7aaef32d4c005f412ad27b51d40c8a52326c6289994c9012baad3d91ef.

   POR QUÉ YA NO HACE FALTA: los datos de Juan ya recibieron esa corrección; la
   copia de Drive "Respaldo_antes_de_corregir_26dic2026_corte_22dic_0752.json"
   tiene la huella corregida, y los datos actuales conservan sus movimientos,
   notas y el control (comprobado en la 1.57.0). Quitar recover148() del
   arranque no cambia ningún registro.

   CÓMO SE USARÍA si alguna copia vieja de la finca (con huella 816de9ef…)
   necesitara la corrección: guardar una copia de esa copia vieja, abrir la app
   en el mismo origen con esa copia cargada en localStorage como
   avicola_san_nicolas_v1 (o cargarla desde Respaldos), pegar este archivo en
   la consola y llamar a recover148(). Antes de continuar comprueba que la
   huella local es 816de9ef…; después de aplicarla debe quedar d1b3cf7a…. No
   cargarlo en la app ni publicarlo fuera de este repositorio: contiene datos
   privados de la finca (paquete cifrado y huellas), aunque ya no va incrustado
   en el APK. */
async function fingerprint148(data){
 const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
 const bytes=new TextEncoder().encode(JSON.stringify(canonical(data)));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
}
async function localFingerprint148(raw){
 const data=JSON.parse(raw),pos=fincaCoords();
 if(!data.fincaLocation&&pos.custom)data.fincaLocation={lat:pos.lat,lon:pos.lon};
 return fingerprint148(data);
}
async function recover148(){
 if(loadError136)return;
 const previous=localStorage.getItem(KEY);
 if(!previous)return;
 try{
  const hash=await localFingerprint148(previous);
  if(!localStorage.getItem(KEY+'_received148')&&hash==='816de9efcb3d343438abba6bc850386d7d3b27a35a36793dd2e424c702ade0a5'){
   if(previous!==localStorage.getItem(KEY)||driveSyncApplying)return;
   clearTimeout(driveSyncTimer);
   driveSyncApplying=true;
   try{
    const data=JSON.parse(previous),pos=fincaCoords();
    if(!data.fincaLocation&&pos.custom)data.fincaLocation={lat:pos.lat,lon:pos.lon};
    const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
    const bytes=new TextEncoder().encode('Finca|1.46.9|'+JSON.stringify(canonical(data)));
    const token=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',bytes),'AES-GCM',false,['decrypt']);
    const packet=Uint8Array.from(atob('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'),c=>c.charCodeAt(0));
    const patch=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:packet.slice(0,12)},token,packet.slice(12))));
    for(const [index,m] of patch.moves)data.moves[index]=m;
    data.correctionLog.push(...patch.log);data.feedControls146=patch.controls;
    if(await fingerprint148(data)!=='d1b3cf7aaef32d4c005f412ad27b51d40c8a52326c6289994c9012baad3d91ef')throw Error('No coincide la corrección');
    const verify=async()=>{if(localStorage.getItem(KEY)!==previous)throw Error('Los registros cambiaron mientras se preparaba la corrección.')};
    await verify();
    const file=new File([JSON.stringify({format:'avicola_v3',data})],'correccion.json',{type:'application/json'});
    if(!await importData({target:{files:[file]}},verify,true))return;
    localStorage.setItem(KEY+'_received148','1');
   }finally{driveSyncApplying=false}
   if(window.FincaAndroid?.isDriveSyncConnected?.())void (async()=>{
    try{
     const raw=await readDriveSyncAsync146();
     if(await fingerprint148(JSON.parse(raw).data)==='d1b3cf7aaef32d4c005f412ad27b51d40c8a52326c6289994c9012baad3d91ef'&&await readDriveSyncAsync146()===raw)FincaAndroid.acknowledgeDriveSync()
    }catch(e){console.warn('Datos locales guardados. Drive sin verificar.')}
   })();
   return;
  }
  if(window.FincaAndroid?.isDriveSyncConnected?.()&&!FincaAndroid.hasDriveSyncConflict()&&FincaAndroid.isDriveSyncInitialized?.())queueDriveSync(900);
 }catch(e){console.warn('Sin recuperación automática',e.message)}
}
