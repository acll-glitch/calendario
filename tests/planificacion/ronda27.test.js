import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,validatePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {prepareModelAlignment} from '../../src/planning/modelAlignment.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {periodStartMarks,periodStartFlags,calendarPeriodActions} from '../../src/planning/periodStart.js';
import {calendarControls,categoryList} from '../../src/planning/queryControls.js';
import {historyContent,historyFilters} from '../../src/planning/historyPanel.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {createMonthGrid} from '../../src/components/Calendar/MonthGrid.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';
import {categoryRecords,categoryManagementMarkup} from '../../src/planning/categoryManagement.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {toggleCategoryNames} from '../../src/planning/nameSelection.js';
import {buildCalendarReplica} from '../../src/planning/calendarReplication.js';
const read=file=>readFile(new URL('../../'+file,import.meta.url),'utf8');
async function fixture(){
 const db=new Map(),repository=createLocalPlanningRepository({storage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),page:'admin',role:'administrativo'}});
 const service=createPlanningService({store,repository});await service.initialize();return {service,store,repository,db};
}
test('R27: una marca opcional por calendario; colocar, mover y quitar no crea actividades ni cambia fechas',async()=>{
 const f=await fixture(),initial=f.service.getPlanning(),calendar=initial.calendars[0],gantt=projectGanttState(f.store.getState());
 assert.ok(initial.calendars.every(c=>c.periodStart===null));
 for(const day of ['2026-03-24','2026-04-20',null]){
  await f.service.setCalendarPeriodStart(calendar.id,day);const p=f.service.getPlanning();
  assert.equal(p.calendars.find(c=>c.id===calendar.id).periodStart,day);assert.deepEqual(p.activities,initial.activities);assert.deepEqual(p.periods,initial.periods);
  assert.deepEqual(p.calendars.map(({periodStart,...c})=>c),initial.calendars.map(({periodStart,...c})=>c));
  assert.deepEqual(projectGanttState(f.store.getState()).calendars,gantt.calendars);validatePlanning(p);
  await f.service.setCalendarPeriodStart(calendar.id,day);assert.equal(f.service.getPlanning().history.length,p.history.length);
 }
 const p=f.service.getPlanning();assert.equal(p.history.length,3);assert.ok(p.history.every(e=>e.entityType==='calendar'&&e.entityId===calendar.id));
 assert.deepEqual(p.history.map(e=>e.summary),['Marcó inicio de periodo el 24/03/2026','Movió inicio de periodo al 20/04/2026','Quitó la marca de inicio de periodo']);
 assert.deepEqual(await f.repository.load(),p);assert.deepEqual(f.store.getState().ui.importantActivityIds,[]);
});
test('R27: la marca exige fecha válida y permiso; un fallo de guardado no altera datos ni Historial',async()=>{
 const f=await fixture(),p=f.service.getPlanning(),id=p.calendars[0].id;
 for(const day of ['',undefined,'2026-02-30',[],{start:'2026-01-01'}])await assert.rejects(f.service.setCalendarPeriodStart(id,day));
 await assert.rejects(f.service.setCalendarPeriodStart('ausente','2026-03-24'));
 for(const role of ['publico','alumno']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.setCalendarPeriodStart(id,'2026-03-24'));}
 f.store.dispatch(planningActions.ui({role:'administrativo',page:'public'}));await assert.rejects(f.service.setCalendarPeriodStart(id,'2026-03-24'));
 f.store.dispatch(planningActions.ui({page:'admin'}));const before=f.service.getPlanning();
 const service=createPlanningService({store:f.store,repository:{save:async()=>{throw Error('Sin espacio');}}});
 await assert.rejects(service.setCalendarPeriodStart(id,'2026-03-24'),/Sin espacio/);assert.strictEqual(f.service.getPlanning(),before);
 await f.service.deleteCalendar(id);await assert.rejects(f.service.setCalendarPeriodStart(id,'2026-03-24'));
});
test('R27: solo calendarios de la consulta y solo administración muestran banderas accesibles',async()=>{
 const f=await fixture(),[a,b]=f.service.getPlanning().calendars;
 await f.service.setCalendarPeriodStart(a.id,'2026-03-24');await f.service.setCalendarPeriodStart(b.id,'2026-03-24');const p=f.service.getPlanning(),ui=f.store.getState().ui;
 const marks=periodStartMarks(p,{...ui,calendarIds:[a.id]});assert.equal(marks.length,1);
 const html=renderMonthBands({year:2026,month:2,activities:[],periodStarts:marks});assert.match(html,/bi-flag-fill/);assert.match(html,/role="img" aria-label="Inicio de periodo · Regulares 2026" title="Inicio de periodo · Regulares 2026"/);
 assert.doesNotMatch(html,/data-event-id|range-overflow/);assert.equal((periodStartFlags('2026-03-24',periodStartMarks(p,ui)).match(/bi-flag-fill/g)||[]).length,2);
 const element={innerHTML:''};createMonthGrid({element}).render({year:2026,month:2,calendar:null,activities:[],periodStarts:marks});assert.match(element.innerHTML,/data-period-start/);
 for(const patch of [{role:'publico'},{role:'alumno'},{page:'public',role:'administrativo'}]){
  const state={...ui,...patch};assert.deepEqual(periodStartMarks(p,state),[]);assert.equal(calendarPeriodActions({...a,periodStart:'2026-03-24'},state),'');
  assert.doesNotMatch(calendarControls(p,state),/data-calendar-period|Marcar inicio|Mover marca|Quitar marca/);
 }
});
test('R27/R28: menú por calendario muestra mover/quitar y fecha; colocar usa el modo banderita',async()=>{
 const f=await fixture(),c=f.service.getPlanning().calendars[0],ui=f.store.getState().ui;
 assert.equal(calendarPeriodActions(c,ui),'');
 await f.service.setCalendarPeriodStart(c.id,'2026-03-24');const p=f.service.getPlanning(),marked=p.calendars.find(x=>x.id===c.id);
 assert.match(calendarPeriodActions(marked,ui),/Mover marca/);assert.match(calendarPeriodActions(marked,ui),/Quitar marca/);
 assert.match(calendarControls(p,ui),/data-calendar-period-date>Inicio de periodo: 24 mar\. 2026/);
 const app=await read('src/planning/app.js');assert.match(app,/periodStartMode.start\(calendar.id\)/);assert.doesNotMatch(app,/openDialog\('period-start'|field\('Inicio de periodo','periodStart','date'/);assert.match(app,/attachFormDatePickers/);
});
test('R27: migración v7 conserva ediciones, retiros e Historial; adapta nulos sin elegir fechas del Excel',async()=>{
 const p=createReferencePlanning();for(const c of p.calendars)delete c.periodStart;delete p.meta.modelAlignmentVersion;
 p.activities[0]={...p.activities[0],title:'Edición conservada',category:'sin_clasificar',deletedAt:'2026-12-01'};
 p.categories.push({id:'sin_clasificar',label:'Sin clasificar'});p.history=[{id:'old',entityType:'activity',operation:'deshacer',entityId:p.activities[0].id,before:{...p.activities[0]},after:null}];
 const before=structuredClone(p);let raw=JSON.stringify(p),writes=0;
 const repo=createLocalPlanningRepository({storage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;writes++;}}});
 const next=await repo.load();assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v7');assert.equal(next.activities[0].category,null);assert.equal(next.activities[0].title,before.activities[0].title);assert.equal(next.activities[0].deletedAt,before.activities[0].deletedAt);
 assert.deepEqual(next.history,before.history);assert.ok(next.calendars.every(c=>c.periodStart===null));assert.ok(!next.categories.some(c=>c.id==='sin_clasificar'));assert.ok(!next.activities.some(a=>a.category==='inicio'));
 assert.equal(writes,1);assert.deepEqual(await repo.load(),next);assert.equal(writes,1);assert.strictEqual(prepareModelAlignment(next),next);
});
test('R27: Historial solo consulta; constancias antiguas se leen y filtran sin acciones ni promesas',async()=>{
 const f=await fixture(),c=f.service.getPlanning().calendars[0];await f.service.setCalendarPeriodStart(c.id,'2026-03-24');
 assert.equal(f.service.undoChange,undefined);assert.equal(f.service.restoreCalendar,undefined);assert.equal(f.service.restoreActivity,undefined);
 const entries=f.service.getHistory();assert.ok(entries.every(e=>!Object.hasOwn(e,'undo')));assert.match(historyContent(entries),/Marcó inicio de periodo el 24\/03\/2026/);
 const historic={...entries[0],operation:'deshacer',undo:{allowed:true,message:'Deshacer'}};
 assert.doesNotMatch(historyContent([historic])+historyFilters({...f.service.getPlanning(),history:[historic]}),/deshac|revert|restaur|data-undo/iu);
 const oldPlanning={...f.service.getPlanning(),history:[historic]};f.store.dispatch(planningActions.replace(oldPlanning));
 assert.equal(f.service.getHistory(null,{operation:'historical-change'}).length,1);assert.ok(!Object.hasOwn(f.service.getHistory()[0],'undo'));assert.deepEqual(f.service.getPlanning().history,[historic]);
 const source=await read('src/planning/app.js');assert.doesNotMatch(source,/confirmUndo|undoChange|data-undo-change|Puedes deshacer|Podrás deshacer|Deshacer cambio/);
 const styles=await read('assets/css/planning.css')+await read('assets/css/appstudio-shell.css');assert.doesNotMatch(styles,/data-undo-change|planning-history-undo/);
});
test('R27: desactivar deja category null, conserva responsables y no recupera al reactivar',async()=>{
 const f=await fixture(),initial=f.service.getPlanning(),members=initial.activities.filter(a=>a.category==='clases');
 await f.service.setCategoryActive('clases',false);let p=f.service.getPlanning();
 for(const before of members){const a=p.activities.find(x=>x.id===before.id);assert.deepEqual(a,{...before,category:null});}
 const change=p.history.at(-1);assert.equal(change.activityChanges.length,members.length);assert.ok(change.activityChanges.every(x=>x.after.category===null));
 await f.service.setCategoryActive('clases',true);p=f.service.getPlanning();assert.ok(members.every(a=>p.activities.find(x=>x.id===a.id).category===null));
 const form=members[0];await f.service.saveActivity({...p.activities.find(a=>a.id===form.id),title:'Sin categoría R27'});assert.equal(f.service.getPlanning().activities.find(a=>a.id===form.id).category,null);
 assert.deepEqual(await f.repository.load(),f.service.getPlanning());
});
test('R27: Sin clasificar es visual en árbol y filtros, no existe en catálogo ni panel de categorías',async()=>{
 const f=await fixture(),p=f.service.getPlanning();assert.ok(!categoryRecords(p).some(c=>c.id==='sin_clasificar'));assert.doesNotMatch(categoryManagementMarkup(p,{filter:'all'}),/Sin clasificar|no se desactiva/);
 const a=p.activities[0];await f.service.saveActivity({...a,category:null});const next=f.service.getPlanning(),items=[next.activities.find(x=>x.id===a.id)];
 const tree=activityTreeMarkup({activities:items,categories:activityCategories,ui:{},renderOccurrence:a=>a.title});assert.match(tree,/Sin clasificar/);assert.match(tree,/data-category-filter value="sin_clasificar"/);
 const patch=toggleCategoryNames(items,{},'sin_clasificar',true);assert.ok(visibleActivities(next,queryOptions({...f.store.getState().ui,...patch})).some(x=>x.id===a.id));assert.deepEqual(visibleActivities(next,{role:'administrativo',categories:[null]}).map(x=>x.id),[a.id]);
 assert.match(categoryList(items,activityCategories,[]),/Sin clasificar/);
 const app=await read('src/planning/app.js');assert.match(app,/quedarán sin categoría y no se recuperarán al reactivarla/);assert.match(app,/Ver actividades/);assert.doesNotMatch(app,/name="category" required/);
});
test('R27: réplicas sin categorías quedan null y no copian la marca',()=>{
 const p=createReferencePlanning(),source=p.calendars[0];source.periodStart='2026-03-24';p.activities=p.activities.filter(a=>a.calendarIds.includes(source.id)).slice(0,1);let id=0;
 const result=buildCalendarReplica(p,source.id,{name:'Copia R27',start:'2030-01-01',copyCategories:false},()=>`r27-${++id}`);
 assert.equal(result.calendar.periodStart,null);assert.ok(result.activities.every(a=>a.category===null));assert.ok(result.activities.every(a=>a.responsibleAreaId&&a.responsiblePersonId));
});
test('R27: retirar no expone una vía para reactivar actividades o calendarios',async()=>{
 const f=await fixture(),p=f.service.getPlanning(),a=p.activities[0],c=p.calendars[0];await f.service.deleteActivity(a.id);await f.service.deleteCalendar(c.id);
 await assert.rejects(f.service.saveActivity(a),/retirada/);await assert.rejects(f.service.saveCalendar(c),/no encontrado/);assert.ok(f.service.getPlanning().activities.find(x=>x.id===a.id).deletedAt);assert.ok(f.service.getPlanning().calendars.find(x=>x.id===c.id).deletedAt);
 assert.doesNotMatch(historyContent(f.service.getHistory()),/data-undo|restaur|revert|deshac/iu);
});
