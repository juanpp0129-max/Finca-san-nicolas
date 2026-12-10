from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();mark='(async()=>{init(birds+sales);';assert s.count(mark)==1 and 'R33 programa' not in s
new="""const oldLot="db.lots=[{id:'L',name:'Lote sintético',birth:'2026-12-01',arrival:'2026-12-06',arrivalTime:'05:00',initial:40,corral:'1',target:42}];";
const futurePlan="{day:'2026-12-12',time:'08:00',qty:10,hours:8,createdAt:'2026-12-10T17:49:00Z'}";
check('R33 programa beneficio futuro después del cierre',()=>{init(oldLot+closed);run('db.lots[0].harvestPlan='+futurePlan+';txCommit136()');assert.equal(JSON.parse(storage.getItem(key)).lots[0].harvestPlan.qty,10);});
check('R34 cancela o reprograma sin borrar historial',()=>{init(oldLot+closed+'db.lots[0].harvestPlan='+futurePlan+';');run("db.lots[0].harvestHistory=[{...db.lots[0].harvestPlan,endedAt:'2026-12-10T17:49:00Z'}];delete db.lots[0].harvestPlan;txCommit136()");assert.equal(run('db.lots[0].harvestHistory.length'),1);assert.equal(run('db.lots[0].harvestPlan'),undefined);});
check('R35 permite pausa futura y conserva cierre',()=>{init(oldLot+closed);run("db.lots[0].feedPauses=[{start:'2026-12-10T17:49:00Z'}];txCommit136()");assert.equal(run('db.lots[0].feedPauses.length'),1);assert.equal(run('db.approvedClosings[0].id'),'C');});
check('R36 bloquea cambio histórico de recepción y pausa retroactiva',()=>{init(oldLot+closed);const before=storage.getItem(key);rejects("db.lots[0].arrival='2026-12-07';txCommit136()",/período cerrado/);untouched(before);rejects("db.lots[0].feedPauses=[{start:'2026-12-09T12:00:00Z'}];txCommit136()",/período cerrado/);untouched(before);});
"""
p.write_text(s.replace(mark,new+mark))
