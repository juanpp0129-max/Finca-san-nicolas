const assert=require('node:assert/strict');
const {forecast}=require('../abastecimiento.js');
const at='2026-12-20T17:00:00.000Z';
const meal=(id,item,stage,grams,lot='L')=>({id,lot,item,stage,grams,at});
const entry=(id,item,grams,lot=null)=>({id,item,grams,lot,at:'2026-12-20T10:00:00.000Z'});
const run=(entries,meals)=>forecast({entries,meals});
// 1. Iniciación real consumida; cobertura equivalente de engorde.
let r=run([entry('I','inicio',40000),entry('E','engorde',40000)],[meal('S','inicio','engorde',40000),meal('E1','engorde','engorde',40000)]);
assert.equal(r.products.inicio.physicalNeed,40000);
assert.equal(r.products.inicio.physicalCovered,40000);
assert.equal(r.products.inicio.physicalDeficit,0);
assert.equal(r.products.engorde.need,80000);
assert.equal(r.products.engorde.covered,80000);
assert.equal(r.products.engorde.physicalCovered,40000);
assert.equal(r.products.engorde.deficit,0);
assert.equal(r.allocations.filter(x=>x.coverageOnly).length,1);
assert.equal(r.remaining.find(x=>x.id==='E').grams,0);
console.log('PASS 1: consumo físico iniciación + cobertura etapa engorde');
// 2. Falta iniciación: se repone iniciación, no engorde.
r=run([entry('I','inicio',0),entry('E','engorde',40000)],[meal('S','inicio','engorde',40000),meal('E1','engorde','engorde',40000)]);
assert.equal(r.products.inicio.physicalDeficit,40000);
assert.equal(r.products.engorde.need,80000);
assert.equal(r.products.engorde.covered,40000);
assert.equal(r.products.engorde.deficit,40000);
assert.equal(r.products.engorde.physicalCovered,40000);
console.log('PASS 2: faltante de iniciación no genera compra duplicada de engorde');
// 3. Sin inventario de engorde: la sustitución reduce la compra pendiente.
r=run([entry('I','inicio',40000),entry('E','engorde',0)],[meal('S','inicio','engorde',40000),meal('E1','engorde','engorde',40000)]);
assert.equal(r.products.inicio.physicalDeficit,0);
assert.equal(r.products.engorde.need,80000);
assert.equal(r.products.engorde.covered,40000);
assert.equal(r.products.engorde.deficit,40000);
console.log('PASS 3: sustitución reduce exactamente la compra pendiente de engorde');
// 4. Etapas mezcladas sin duplicar consumo ni descuento.
r=run([entry('I','inicio',40000),entry('E','engorde',80000)],[meal('N','inicio','inicio',20000),meal('S','inicio','engorde',20000),meal('E1','engorde','engorde',20000)]);
assert.equal(r.products.inicio.physicalNeed,40000);
assert.equal(r.products.inicio.physicalCovered,40000);
assert.equal(r.products.engorde.need,40000);
assert.equal(r.products.engorde.covered,40000);
assert.equal(r.products.engorde.physicalCovered,20000);
assert.equal(r.products.engorde.deficit,0);
console.log('PASS 4: etapas mezcladas sin doble conteo');
// 5. Inventario compartido y cobertura segmentada por lote.
r=run([entry('I','inicio',30000),entry('E','engorde',30000)],[meal('S1','inicio','engorde',20000,'L1'),meal('S2','inicio','engorde',20000,'L2'),meal('E1','engorde','engorde',30000,'L1')]);
assert.equal(r.products.inicio.physicalCovered,30000);
assert.equal(r.products.inicio.physicalDeficit,10000);
assert.equal(r.products.engorde.need,70000);
assert.equal(r.products.engorde.covered,60000);
assert.equal(r.products.engorde.deficit,10000);
assert.equal(r.lots.L1.engorde.covered,50000);
assert.equal(r.lots.L2.engorde.covered,10000);
console.log('PASS 5: inventario compartido y cobertura por lote');
// 6. Compatibilidad con registros históricos sin stage.
r=run([entry('I','inicio',10000)],[{id:'old',lot:'L',item:'inicio',grams:10000,at}]);
assert.equal(r.products.inicio.need,10000);
assert.equal(r.products.inicio.covered,10000);
assert.equal(r.products.inicio.deficit,0);
console.log('PASS 6: compatibilidad histórica');
// 7. Falta iniciación: el déficit de cobertura de engorde también debe reflejarse.
r=run([entry('I','inicio',0),entry('E','engorde',100000)],[meal('S','inicio','engorde',50000)]);
assert.equal(r.products.inicio.physicalDeficit,50000);
assert.equal(r.products.engorde.need,50000);
assert.equal(r.products.engorde.covered,50000);
assert.equal(r.products.engorde.deficit,0);
assert.equal(r.products.engorde.physicalCovered,0);
assert.equal(r.products.engorde.excess,100000);
console.log('PASS 7: la reposición física de iniciación no duplica compra de engorde');
