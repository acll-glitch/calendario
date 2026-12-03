import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,validatePlanning} from '../../src/planning/domain.js';
import {prepareDependencyDemo,dependencyWarning} from '../../src/planning/dependencies.js';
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
const activity=(title,patch={})=>({title,start:'2026-06-01',end:'2026-06-03',category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[],...patch});
test('La depuración carga la cadena exacta y no vuelve a imponerla tras editar',()=>{
 const p=createReferencePlanning(),linked=p.activities.filter(a=>a.predecessorIds.length);
 assert.equal(linked.length,3);
 const last=linked.find(a=>a.category==='clases');assert.equal(last.start,'2026-03-24');
 const welcome=p.activities.find(a=>a.id===last.predecessorIds[0]);assert.equal(welcome.title,'Bienvenida a alumnos');assert.equal(welcome.start,'2026-03-23');
 const registration=p.activities.find(a=>a.id===welcome.predecessorIds[0]);assert.equal(registration.title,'Matrículas');assert.equal(registration.start,'2026-03-16');assert.equal(registration.end,'2026-03-18');
 const payment=p.activities.find(a=>a.id===welcome.predecessorIds[1]);assert.equal(payment.title,'Pago de matrícula · 2026-I');assert.equal(payment.start,'2026-03-21');
 const exam=p.activities.find(a=>a.id===registration.predecessorIds[0]);assert.equal(exam.title,'Examen de Admisión');assert.equal(exam.start,'2026-02-07');
 last.predecessorIds=[];assert.strictEqual(prepareDependencyDemo(p),p);
 assert.equal(p.activities.length,386);assert.equal(expandHolidays(p.almanaque,'2026-01-01','2027-01-01').length,25);
});
test('Cargar datos anteriores agrega solo las dependencias del ejemplo y conserva elecciones explícitas',()=>{
 const p=createReferencePlanning();delete p.meta.dependencyDemoVersion;
 const target=p.activities.find(a=>a.category==='matricula'&&a.start==='2026-03-16');target.predecessorIds=[];
 p.history=[{id:'no-tocar'}];const before=structuredClone(p.activities);
 const next=prepareDependencyDemo(p);assert.deepEqual(next.activities.find(a=>a.id===target.id).predecessorIds,[]);
 assert.deepEqual(next.activities,before);assert.deepEqual(next.history,p.history);
});
test('Dependencias rechazan auto referencia, destinos desconocidos y ciclos sin modificar datos',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('A'));const a=f.model().activities.at(-1);
 await f.service.saveActivity(activity('B',{predecessorIds:[a.id]}));const b=f.model().activities.at(-1);
 await f.service.saveActivity(activity('C',{predecessorIds:[b.id]}));const c=f.model().activities.at(-1),before=f.model();
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:[a.id]}),/sí misma/);
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:['inexistente']}),/predecesora válida/);
 await assert.rejects(f.service.saveActivity({...a,predecessorIds:[c.id]}),/ciclo/);
 assert.strictEqual(f.model(),before);assert.deepEqual(f.saved(),before);
 const corrupt=structuredClone(before);corrupt.activities.find(x=>x.id===a.id).predecessorIds=[c.id];
 assert.throws(()=>validatePlanning(corrupt),/ciclo/);
});
test('Cambiar dependencia conserva fechas, audita sin alterar otras actividades; no se reprograma por conflicto',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('Primera',{start:'2026-08-01',end:'2026-08-20'}));const a=f.model().activities.at(-1);
 await f.service.saveActivity(activity('Segunda'));const b=f.model().activities.at(-1);
 await f.service.saveActivity({...b,predecessorIds:[a.id]});const change=f.model().history.at(-1);
 assert.deepEqual(change.changes.predecessorIds,{from:[],to:[a.id]});
 assert.equal(f.model().activities.find(x=>x.id===b.id).start,b.start);
 assert.equal(dependencyWarning(f.model().activities.find(x=>x.id===b.id),a),'Empieza antes de que termine Primera');
 assert.deepEqual(f.saved(),f.model());
 assert.deepEqual(change.before,b);assert.deepEqual(change.after,f.model().activities.find(x=>x.id===b.id));
 assert.equal(f.model().history.at(-1).operation,'actualización');
 for(const role of ['alumno','publico']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.saveActivity({...b,predecessorIds:[a.id]}),/consulta/);}
});
test('Retirar predecesora no rompe los datos y su constancia conserva las dependencias',async()=>{
 const f=await fixture();await f.service.saveActivity(activity('Primera'));const a=f.model().activities.at(-1),creation=f.model().history.at(-1).id;
 await f.service.saveActivity(activity('Segunda',{predecessorIds:[a.id]}));const b=f.model().activities.at(-1);
 assert.equal(f.service.undoChange,undefined);assert.ok(f.model().activities.some(x=>x.id===b.id));
 await f.service.deleteActivity(a.id);validatePlanning(f.model());
 await f.service.saveActivity({...b,title:'Segunda editada'});validatePlanning(f.model());
 await assert.rejects(f.service.saveActivity(activity('Tercera',{predecessorIds:[a.id]})),/retirada/);
});
test('Mes seleccionado y Todos los meses usan el rango actual, incluso al cruzar de año',()=>{
 const p=createReferencePlanning(),base={...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt',ganttScale:'month'};
 for(const [patch,from,to] of [
  [{visibleMonth:'2026-08'},'2026-08-01','2026-08-31'],
  [{visibleMonth:'all'},'2026-01-01','2026-01-31'],
  [{timeScope:'period',periodId:'ref-period-2026-III',visibleMonth:'all'},'2026-10-01','2026-10-31'],
  [{timeScope:'period',periodId:'ref-period-2026-III',visibleMonth:'2027-02'},'2027-02-01','2027-02-28']
 ]){
  const projection=projectGanttState({planning:p,ui:{...base,...patch}}),timeline=getGanttTimeline(projection.ui,projection.calendars[0].activities);
  assert.equal(timeline.from,from);assert.equal(timeline.to,to);
 }
});
test('La navegación del Gantt sincroniza meses ISO con el selector y conserva compatibilidad numérica',async()=>{
 const f=await fixture(),adapter=createGanttStoreAdapter(f.store);
 f.store.dispatch(planningActions.ui({view:'gantt',ganttScale:'month'}));
 adapter.dispatch({type:'ui/visibleMonth',payload:'2026-08'});assert.equal(f.store.getState().ui.visibleMonth,'2026-08');
 adapter.dispatch({type:'ui/visibleMonth',payload:8});assert.equal(f.store.getState().ui.visibleMonth,'2026-09');
 adapter.dispatch({type:'ui/visibleMonth',payload:'all'});assert.equal(getGanttTimeline(adapter.getState().ui,[]).from,'2026-01-01');
});
test('El aviso aparece antes del fin o el mismo día y se proyecta aunque la predecesora esté filtrada',()=>{
 assert.equal(dependencyWarning({start:'2026-03-18'},{end:'2026-03-18',title:'A'}),'Empieza el mismo día en que termina A');
 assert.equal(dependencyWarning({start:'2026-03-17'},{end:'2026-03-18',title:'A'}),'Empieza antes de que termine A');
 const p=createReferencePlanning(),a=p.activities[0],b=p.activities[1];a.end='2026-06-30';b.predecessorIds=[a.id];
 const state=projectGanttState({planning:p,ui:{...planningInitialState.ui,role:'administrativo',categoryFilters:[b.category]}});
 assert.match(state.calendars[0].activities.find(x=>x.id===b.id).dependencyWarning,/Empieza antes/);
 assert.equal(dependencyPath({x:200,y:50},{x:70,y:110}),'M 200 50 H 208 V 80 H 62 V 110 H 68');
});
