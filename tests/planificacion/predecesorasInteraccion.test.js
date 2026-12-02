import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {dependencyNotice,successorMoveSummary} from '../../src/planning/dependencies.js';
import {dependencyNavigation} from '../../src/planning/dependencyNavigation.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';
import {createDependencyControls,dependencyLabel} from '../../src/components/Gantt/dependencyControls.js';
import {createReferencePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';

async function fixture(){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 let saved,fail=false;
 const service=createPlanningService({store,repository:{load:async()=>null,save:async p=>{if(fail)throw Error('Sin espacio');saved=structuredClone(p);}}});
 await service.initialize();return {store,service,model:()=>service.getPlanning(),saved:()=>saved,fail:()=>{fail=true;}};
}
async function add(f,title,start,end=start,predecessorIds=[]){
 await f.service.saveActivity({title,start,end,category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[],predecessorIds});return f.model().activities.at(-1);
}

test('Mismo día es ámbar, antes es rojo y después no avisa; retiradas no avisan',()=>{
 const p={id:'p',title:'Matrículas',end:'2026-03-18'};
 assert.deepEqual(dependencyNotice({id:'s',start:p.end},p),{activityId:'s',predecessorId:'p',level:'warning',message:'Empieza el mismo día en que termina Matrículas'});
 assert.equal(dependencyNotice({start:'2026-03-17'},p).level,'conflict');
 assert.equal(dependencyNotice({start:'2026-03-19'},p),null);
 assert.equal(dependencyNotice({start:p.end},{...p,deletedAt:'retirada'}),null);
 assert.equal(successorMoveSummary(1),'Se moverá 1 actividad');assert.equal(successorMoveSummary(3),'Se moverán 3 actividades');
});

test('Proyecta todos los avisos, prevalece rojo en una fila mixta y el resumen no aparece vacío',async()=>{
 const f=await fixture(),a=await add(f,'Igual','2026-06-01','2026-06-10'),b=await add(f,'Tardía','2026-06-01','2026-06-20'),c=await add(f,'Mixta','2026-06-10','2026-06-10',[a.id,b.id]);
 let projected=projectGanttState(f.store.getState()),row=projected.calendars[0].activities.find(a=>a.id===c.id);
 assert.deepEqual(row.dependencyNotices.map(n=>n.level),['warning','conflict']);assert.equal(row.dependencyLevel,'conflict');
 const controls=createDependencyControls({store:{getState:()=>projected}});
 assert.match(controls.toolbar(),/2 avisos de dependencias/);
 assert.match(controls.cell(row),new RegExp(`data-predecessor-modal-open[^>]*>${a.activityNumber}</button>`));
 assert.equal((controls.cell(row).match(/data-predecessor-modal-open/g)||[]).length,2);
 await f.service.savePredecessors(c.id,'');projected=projectGanttState(f.store.getState());assert.doesNotMatch(controls.toolbar(),/data-dependency-notices/);
 f.store.dispatch(planningActions.ui({role:'alumno'}));projected=projectGanttState(f.store.getState());assert.equal(controls.toolbar(),'');assert.deepEqual(projected.ui.dependencyCatalog,[]);
});

test('Etiqueta emergente incluye Id, nombre y rango de fechas compacto',()=>{
 const a={activityNumber:13,title:'Matrículas',start:'2026-03-16',end:'2026-03-18'};
 assert.equal(dependencyLabel(a),'13 · Matrículas · 16–18 mar. 2026');
 assert.equal(dependencyLabel({...a,start:'2026-03-18'}),'13 · Matrículas · 18 mar. 2026');
 assert.match(dependencyLabel({...a,start:'2026-02-28',end:'2026-03-02'}),/28 feb.–2 mar. 2026/);
 assert.match(dependencyLabel({...a,start:'2026-12-31',end:'2027-01-02'}),/31 dic. 2026–2 ene. 2027/);
});

test('Ir a actividad cambia el mes y amplía el contexto solo si el destino está fuera de la consulta',()=>{
 const planning=createReferencePlanning(),ui={...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt',ganttScale:'month',visibleMonth:'2026-03'};
 const exam=planning.activities.find(a=>a.activityNumber===5);
 const sameQuery=dependencyNavigation(planning,ui,exam.id,1);
 assert.equal(sameQuery.visibleMonth,'2026-02');assert.equal(sameQuery.timeScope,undefined);assert.deepEqual(sameQuery.ganttJump,{id:exam.id,token:1});
 const restricted={...ui,timeScope:'period',periodId:'ref-period-2026-III',categoryFilters:['pagos'],viewScope:'academic',directionId:'direccion-1'};
 const patch=dependencyNavigation(planning,restricted,exam.id,2),next=planningReducer({planning,ui:restricted},planningActions.ui(patch));
 assert.equal(next.ui.timeScope,'year');assert.equal(next.ui.visibleMonth,'2026-02');assert.equal(next.ui.viewScope,'all');
 assert.ok(visibleActivities(planning,queryOptions(next.ui)).some(a=>a.id===exam.id));
 assert.equal(dependencyNavigation(planning,{...ui,ganttScale:'weeks'},exam.id,3).ganttScale,'month');
 assert.throws(()=>dependencyNavigation(planning,{...ui,role:'publico'},exam.id,4),/consulta/);
});

test('Editar celda valida Id, propia actividad y ciclos, conserva datos y permite deshacer',async()=>{
 const f=await fixture(),a=await add(f,'A','2026-06-01'),b=await add(f,'B','2026-06-03'),c=await add(f,'C','2026-06-05');
 await f.service.savePredecessors(c.id,` ${a.activityNumber} ; ${b.activityNumber} `);const entry=f.model().history.at(-1);
 const linked=f.model().activities.find(x=>x.id===c.id);assert.deepEqual(linked,{...c,predecessorIds:[a.id,b.id]});
 const before=f.model();
 for(const text of ['999999','abc',`${a.activityNumber};`,String(c.activityNumber),`${a.activityNumber};${a.activityNumber}`])await assert.rejects(f.service.savePredecessors(c.id,text));
 await assert.rejects(f.service.savePredecessors(a.id,String(c.activityNumber)),/ciclo/);assert.strictEqual(f.model(),before);
 await f.service.undoChange(entry.id);assert.deepEqual(f.model().activities.find(x=>x.id===c.id),c);
 // Una celda no exige recategorizar una referencia importada por clasificar.
 const imported=f.model().activities.find(a=>a.category==='sin_clasificar');
 await f.service.savePredecessors(imported.id,String(a.activityNumber));assert.equal(f.model().activities.find(a=>a.id===imported.id).category,'sin_clasificar');
});

test('Advertencia del mismo día se previsualiza y se mueve con duración conservada',async()=>{
 const f=await fixture(),a=await add(f,'Fin','2026-06-01','2026-06-10'),b=await add(f,'Inicio','2026-06-10','2026-06-12',[a.id]);
 assert.equal(f.service.getSuccessorMoves(a.id).length,1);assert.equal(f.model().activities.find(a=>a.id===b.id).start,b.start);
 await f.service.moveSuccessors(a.id);const moved=f.model().activities.find(a=>a.id===b.id);
 assert.equal(moved.start,'2026-06-11');assert.equal(moved.end,'2026-06-13');
 await f.service.undoChange(f.model().history.at(-1).id);assert.deepEqual(f.model().activities.find(a=>a.id===b.id),b);
});

test('Guardar desde la modal conserva predecesoras retiradas existentes y rechaza agregarlas de nuevo',async()=>{
 const f=await fixture(),a=await add(f,'Retirada','2026-06-01'),b=await add(f,'Otra','2026-06-03'),c=await add(f,'Destino','2026-06-05','2026-06-05',[a.id]);
 await f.service.deleteActivity(a.id);
 await f.service.savePredecessors(c.id,`${a.activityNumber};${b.activityNumber}`);
 assert.deepEqual(f.model().activities.find(x=>x.id===c.id).predecessorIds,[a.id,b.id]);
 await assert.rejects(f.service.savePredecessors(b.id,String(a.activityNumber)),/No existe/);
});

test('Vincular ordena por fecha, conserva otras predecesoras y registra una sola operación deshacible',async()=>{
 const f=await fixture(),outside=await add(f,'Externa','2026-05-01'),last=await add(f,'Última','2026-06-10','2026-06-12',[outside.id]),first=await add(f,'Primera','2026-06-01'),middle=await add(f,'Intermedia','2026-06-05');
 const before=structuredClone(f.model());await f.service.linkActivities([last.id,first.id,middle.id]);
 const change=f.model().history.at(-1);assert.equal(change.operation,'vincular');assert.equal(change.batch.length,2);assert.equal(f.model().history.length,before.history.length+1);
 assert.deepEqual(f.model().activities.find(a=>a.id===last.id).predecessorIds,[outside.id,middle.id]);assert.deepEqual(f.model().activities.find(a=>a.id===middle.id).predecessorIds,[first.id]);
 assert.equal(f.service.getHistory(last.id)[0].id,change.id);
 await f.service.undoChange(change.id);assert.deepEqual(f.model().activities,before.activities);assert.deepEqual(f.saved(),f.model());
});

test('Desvincular quita solo vínculos entre marcadas y se deshace como un conjunto',async()=>{
 const f=await fixture(),outside=await add(f,'Externa','2026-05-01'),a=await add(f,'A','2026-06-01'),b=await add(f,'B','2026-06-03','2026-06-03',[a.id,outside.id]),c=await add(f,'C','2026-06-05','2026-06-05',[b.id,a.id]);
 const before=structuredClone(f.model());await f.service.linkActivities([c.id,a.id,b.id],{unlink:true});const change=f.model().history.at(-1);
 assert.equal(change.operation,'desvincular');assert.equal(change.batch.length,2);
 assert.deepEqual(f.model().activities.find(x=>x.id===b.id).predecessorIds,[outside.id]);assert.deepEqual(f.model().activities.find(x=>x.id===c.id).predecessorIds,[]);
 await f.service.undoChange(change.id);assert.deepEqual(f.model().activities,before.activities);
});

test('Vínculos en lote rechazan ciclos y fallos de persistencia de forma atómica; solo administrativo escribe',async()=>{
 const f=await fixture(),a=await add(f,'A','2026-06-01'),b=await add(f,'B','2026-06-03','2026-06-03');
 await f.service.savePredecessors(a.id,String(b.activityNumber));const before=f.model();
 await assert.rejects(f.service.linkActivities([a.id,b.id]),/ciclo/);assert.strictEqual(f.model(),before);
 await assert.rejects(f.service.linkActivities([a.id]),/al menos dos/);
 for(const role of ['publico','alumno']){
  f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.savePredecessors(b.id,''),/consulta/);await assert.rejects(f.service.linkActivities([a.id,b.id],{unlink:true}),/consulta/);
 }
 f.store.dispatch(planningActions.ui({role:'administrativo'}));f.fail();
 await assert.rejects(f.service.linkActivities([a.id,b.id],{unlink:true}),/Sin espacio/);assert.strictEqual(f.model(),before);assert.deepEqual(f.saved(),before);
});
