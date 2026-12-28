function viewInventario(){return `<div class="two section">${form('Entrada de inventario',field('purchaseDate','Fecha real de compra','date','value="'+date()+'" max="'+date()+'"')+receiptClockField()+packFields()+choose('item','Insumo',[['','Selecciona el producto'],['inicio','Italcol Pollito Iniciación (kg)'],['engorde','Italcol Súper Pollo Engorde Dorado (kg)'],['bolsa_grande','Bolsas grandes (unidades)'],['bolsa_visceras','Bolsas vísceras (unidades)']])+quantitySlot()+choose('originLot','Lote que financia la entrada (elige explícitamente)',[['','Inventario general'],...db.lots.map(l=>[l.id,l.name])])+purchaseCostField('Costo total (COP)')+choose('method','Medio de pago',[['nequi','Nequi negocio'],['efectivo','Efectivo negocio'],['credito','Por pagar'],['heredado','Existencia inicial / remanente'],['prestado','Préstamo en especie']]),'compra')}${form('Registrar uso de empaques',choose('item','Insumo',[['bolsa_grande','Bolsas grandes'],['bolsa_visceras','Bolsas vísceras']])+field('qty','Cantidad utilizada','number','min="1" step="1"'),'uso')}</div>`+sectionR2("Movimientos de inventario",f50History("inventario",db.moves.filter(m=>["compra","uso","alimentacion"].includes(m.type)).slice().reverse().map(m=>f50MoveRecord(m)).join(""),{products:true}));}
function labelQR(code){
 const qr=new BirdQRCode(1,1);
 qr.addData(code);
 qr.make();
 const size=qr.getModuleCount(),pixels=[];
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))pixels.push('M'+(x+4)+' '+(y+4)+'h1v1h-1z');
 return '<svg role="img" aria-label="Código QR" width="112" height="112" shape-rendering="crispEdges" viewBox="0 0 '+(size+8)+' '+(size+8)+'"><rect width="100%" height="100%" fill="white"/><path fill="black" d="'+pixels.join('')+'"/></svg>';
}
function viewLabels(){
 if(!db.birds.length)return '';
 return '<div class="card section labels"><h2>Etiqueta de pollo</h2><label for="label-bird">Pollo</label><select id="label-bird">'+db.birds.map(b=>'<option value="'+safe(b.id)+'">'+safe(b.code)+'</option>').join('')+'</select>'+
 '<div class="actions"><label><input type="checkbox" id="label-weight" checked> Peso</label><label><input type="checkbox" id="label-date" checked> Fecha</label><label><input type="checkbox" id="label-qr" checked> QR</label></div>'+
 '<button type="button" class="btn secondary" onclick="previewLabel()">Vista previa</button><div id="label-preview"></div></div>';
}
function previewLabel(){
 const bird=db.birds.find(b=>b.id===$('#label-bird').value);
 if(!bird)return;
 const label='<div class="print-label"><strong>'+safe(bird.code)+'</strong>'+
 ($('#label-weight').checked?'<div>'+dispatchWeight(grams(bird))+'</div>':'')+
 ($('#label-date').checked?'<div>'+safe(displayDate(bird.date||''))+'</div>':'')+
 ($('#label-qr').checked?labelQR(bird.code):'')+'</div>';
 $('#label-preview').innerHTML=label+'<button class="btn" type="button" onclick="window.FincaAndroid ? FincaAndroid.print() : window.print()">Imprimir</button>';
}