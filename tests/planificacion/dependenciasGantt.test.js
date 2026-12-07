import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,validatePlanning} from '../../src/planning/domain.js';
import {dependencyWarning} from '../../src/planning/dependencies.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {projectGanttState,createGanttStoreAdapter} from '../../src/planning/ganttAdapter.js';
import {getGanttTimeline} from '../../src/domain/ganttTimeline.js';
import {dependencyPath} from '../../src/components/Gantt/dependencyArrows.js';

async function fixture(){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 let saved;const service=createPlanningService({store,repository:{load:async()=>null,save:async p=>{saved=structuredClone(p);}}});
 await service.initialize();return {store,service,saved:()=>saved,model:()=>service.getPlanning()};
}
const activity=(title,patch={})=>({title,start:'2027-06-01',end:'2027-06-03',category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[],...patch});
test('Dependencias rechazan auto referencia, destinos desconocidos y ciclos sin modificar datos',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('A'),{acceptHolidays:true});const a=f.model().activities.at(-1);
 await f.service.saveActivity(activity('B',{predecessorIds:[a.id]}),{acceptHolidays:true});const b=f.model().activities.at(-1);
 await f.service.saveActivity(activity('C',{predecessorIds:[b.id]}),{acceptHolidays:true});const c=f.model().activities.at(-1),before=f.model();
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:[a.id]},{acceptHolidays:true}),/sí misma/);
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:['inexistente']},{acceptHolidays:true}),/predecesora válida/);
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:[c.id]},{acceptHolidays:true}),/ciclo/);
 assert.strictEqual(f.model(),before);assert.deepEqual(f.saved(),before);
 const corrupt=structuredClone(before);corrupt.activities.find(x=>x.id===a.id).predecessorIds=[c.id];
 assert.throws(()=>validatePlanning(corrupt),/ciclo/);
});
test('Cambiar dependencia conserva fechas, audita sin alterar otras actividades; no se reprograma por conflicto',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('Primera',{start:'2027-08-01',end:'2027-08-20'}),{acceptHolidays:true});const a=f.model().activities.at(-1);
 await f.service.saveActivity(activity('Segunda'),{acceptHolidays:true});const b=f.model().activities.at(-1);
 await f.service.saveActivity({...b,predecessorIds:[a.id]},{acceptHolidays:true});const change=f.model().history.at(-1);
 assert.deepEqual(change.changes.predecessorIds,{from:[],to:[a.id]});
 assert.equal(f.model().activities.find(x=>x.id===b.id).start,b.start);
 assert.equal(dependencyWarning(f.model().activities.find(x=>x.id===b.id),a),'Empieza antes de que termine Primera');
 assert.deepEqual(f.saved(),f.model());
 assert.deepEqual(change.before,b);assert.deepEqual(change.after,f.model().activities.find(x=>x.id===b.id));
 assert.equal(f.model().history.at(-1).operation,'actualización');
 for(const role of ['alumno','publico']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.saveActivity({...b,predecessorIds:[a.id]},{acceptHolidays:true}),/consulta/);}
});
test('Retirar predecesora no rompe los datos y su constancia conserva las dependencias',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('Primera'),{acceptHolidays:true});const a=f.model().activities.at(-1),creation=f.model().history.at(-1).id;
 await f.service.saveActivity(activity('Segunda',{predecessorIds:[a.id]}),{acceptHolidays:true});const b=f.model().activities.at(-1);
 assert.equal(f.service.undoChange,undefined);assert.ok(f.model().activities.some(x=>x.id===b.id));
 await f.service.deleteActivity(a.id);validatePlanning(f.model());
 await f.service.saveActivity({...b,title:'Segunda editada'},{acceptHolidays:true});validatePlanning(f.model());
 await assert.rejects(f.service.saveActivity(activity('Tercera',{predecessorIds:[a.id]}),{acceptHolidays:true}),/retirada/);
});
test('Mes seleccionado y Todos los meses usan el rango actual, incluso al cruzar de año',()=>{
 const p=createReferencePlanning(),base={...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt',ganttScale:'month'};
 for(const [patch,from,to] of [
  [{visibleMonth:'2027-08'},'2027-08-01','2027-08-31'],
  [{visibleMonth:'all'},'2027-01-01','2027-01-31'],
  [{timeScope:'period',periodId:'ref-period-2027-III',visibleMonth:'all'},'2027-10-01','2027-10-31'],
  [{timeScope:'period',periodId:'ref-period-2027-III',visibleMonth:'2027-02'},'2027-02-01','2027-02-28']
 ]){
  const projection=projectGanttState({planning:p,ui:{...base,...patch}}),timeline=getGanttTimeline(projection.ui,projection.calendars[0].activities);
  assert.equal(timeline.from,from);assert.equal(timeline.to,to);
 }
});
test('La navegación del Gantt sincroniza meses ISO con el selector y conserva compatibilidad numérica',async()=>{
 const f=await fixture(),adapter=createGanttStoreAdapter(f.store);
 f.store.dispatch(planningActions.ui({view:'gantt',ganttScale:'month'}));
 adapter.dispatch({type:'ui/visibleMonth',payload:'2027-08'});assert.equal(f.store.getState().ui.visibleMonth,'2027-08');
 adapter.dispatch({type:'ui/visibleMonth',payload:8});assert.equal(f.store.getState().ui.visibleMonth,'2027-09');
 adapter.dispatch({type:'ui/visibleMonth',payload:'all'});assert.equal(getGanttTimeline(adapter.getState().ui,[]).from,'2027-01-01');
});
test('El aviso aparece antes del fin o el mismo día y se proyecta aunque la predecesora esté filtrada',()=>{
 assert.equal(dependencyWarning({start:'2027-03-18'},{end:'2027-03-18',title:'A'}),'Empieza el mismo día en que termina A');
 assert.equal(dependencyWarning({start:'2027-03-17'},{end:'2027-03-18',title:'A'}),'Empieza antes de que termine A');
 const p=createReferencePlanning(),a=p.activities[0],b=p.activities[1];a.end='2027-06-30';b.predecessorIds=[a.id];
 const state=projectGanttState({planning:p,ui:{...planningInitialState.ui,role:'administrativo',categoryFilters:[b.category]}});
 assert.match(state.calendars[0].activities.find(x=>x.id===b.id).dependencyWarning,/Empieza antes/);
 assert.equal(dependencyPath({x:200,y:50},{x:70,y:110}),'M 200 50 H 208 V 80 H 62 V 110 H 68');
});
