import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,activityNameKey,visibleActivities} from '../../src/planning/domain.js';
import {mergeActivities} from '../../src/planning/activityMerge.js';
import {createSourceCalendars} from '../../src/data/calendarData.js';
import {PLANNING_STORAGE_KEY} from '../../src/planning/storageKeys.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningReducer,planningInitialState} from '../../src/planning/state.js';
import {projectGanttState,createGanttStoreAdapter} from '../../src/planning/ganttAdapter.js';
import {ganttRowsMarkup} from '../../src/components/Gantt/ganttRows.js';
import {ganttCategoryGroups,createGanttGroupState} from '../../src/components/Gantt/ganttPresentation.js';
import {activityGroups} from '../../src/planning/presentation.js';
import {detailCalendars} from '../../src/planning/activityDetail.js';
import {canEditActivity} from '../../src/planning/permissions.js';
import {currentUser} from '../../src/planning/users.js';
import {buildCalendarReplica} from '../../src/planning/calendarReplication.js';
const shared=p=>p.activities.find(a=>activityNameKey(a.title)==='matriculas'&&a.start==='2027-08-23');
const record=(id,extra={})=>({id,title:'Matrículas',start:'2027-08-23',end:'2027-08-25',responsibleAreaId:'demo-registro-academico',category:'matricula',audience:'public',calendarIds:[id],collaboratorAreaIds:['demo-tesoreria'],predecessorIds:[],source:{origins:[{sheet:id,cells:['A1'],calendarId:id}]},...extra});
async function fixture(user='admin-general'){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',currentUserId:user}});let sequence=0;
 const service=createPlanningService({store,repository:{load:async()=>null,save:async()=>{}},idFactory:()=>`r36-${++sequence}`});await service.initialize();return {store,service,p:()=>service.getPlanning()};
}
test('R36: 103 registros se convierten en 64 actividades, con 29 compartidas y cero conflictos',()=>{
 const p=createReferencePlanning();assert.equal(createSourceCalendars().flatMap(c=>c.activities).length,103);assert.equal(p.activities.length,74);assert.equal(p.meta.mergedActivityCount,64);assert.equal(p.meta.excelRecordCount,103);assert.equal(p.activities.filter(a=>a.calendarIds.length>1).length,29);assert.equal(p.activities.reduce((n,a)=>n+a.source.origins.length,0),103);assert.deepEqual(p.meta.mergeConflicts,[]);assert.deepEqual(p.meta.mergeAreaConflicts,[]);
});
test('R36: Matrículas conserva primer id, dos calendarios en orden Excel y todos los orígenes',()=>{
 const p=createReferencePlanning(),a=shared(p),original=createSourceCalendars()[0].activities.find(x=>x.start===a.start&&x.title===a.title);assert.equal(a.id,original.id);assert.deepEqual(a.calendarIds,['reg-2027','ing-marzo-2027']);assert.equal(a.source.origins.length,2);assert.deepEqual(a.source.origins.map(o=>o.calendarId),a.calendarIds);
});
test('R36: nombre normalizado y conjuntos sin orden; unión pura sin perder celdas ni repetir calendarios',()=>{
 const input=[record('a',{collaboratorAreaIds:['x','y']}),record('b',{title:'  MATRICULAS ',calendarIds:['a','b'],collaboratorAreaIds:['y','x']})],before=structuredClone(input),r=mergeActivities(input);assert.equal(r.activities.length,1);assert.deepEqual(r.activities[0].calendarIds,['a','b']);assert.equal(r.activities[0].source.origins.length,2);r.activities[0].source.origins[0].cells.push('Z9');assert.deepEqual(input,before);
});
test('R36: el mismo nombre con distintas fechas sigue separado',()=>{assert.equal(mergeActivities([record('a'),record('b',{end:'2027-08-26'}),record('c',{start:'2027-08-24'})]).activities.length,3);});
for(const [field,patch] of Object.entries({category:'registro',audience:'internal',collaboratorAreaIds:[],collaboratorPersonIds:['otra-persona'],predecessorIds:['predecesora']}))test(`R36: conflicto de ${field} conserva los registros separados y lo informa`,()=>{const r=mergeActivities([record('a'),record('b',{[field]:patch}),record('c')]);assert.equal(r.activities.length,3);assert.deepEqual(r.conflicts[0].fields,[field]);});
test('R36: áreas distintas no se unen y se informa el conflicto con ACTIVI_UK',()=>{const r=mergeActivities([record('a'),record('b',{responsibleAreaId:'otra-area'})]);assert.equal(r.activities.length,2);assert.equal(r.areaConflicts.length,1);assert.deepEqual(r.areaConflicts[0].areaIds,['demo-registro-academico','otra-area']);});
test('R36: números 1…74 sin huecos y orden cronológico anterior',()=>{const p=createReferencePlanning(),sorted=[...p.activities].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id));assert.deepEqual(sorted.map(a=>a.activityNumber),Array.from({length:74},(_,i)=>i+1));assert.equal(p.meta.nextActivityNumber,75);});
test('R36: el Gantt produce una fila por id y la selección usa ese mismo id',async()=>{
 const f=await fixture(),state=projectGanttState(f.store.getState()),activities=state.calendars[0].activities,groups=ganttCategoryGroups(activities),groupState=createGanttGroupState();groupState.expandAll(groups);const html=ganttRowsMarkup({groups,groupState,t:{from:'2027-01-01',to:'2027-12-31',px:20},ui:state.ui}).html,keys=[...html.matchAll(/data-gantt-key="([^"]+)"/g)].map(m=>m[1]);assert.equal(keys.length,65);assert.equal(new Set(keys).size,65);assert.deepEqual(new Set(keys),new Set(activities.map(a=>a.id)));const adapter=createGanttStoreAdapter(f.store),previous=adapter.getState();adapter.dispatch({type:'ui/ganttActivity',payload:keys[0]});assert.equal(f.store.getState().ui.ganttActivityKey,keys[0]);assert.equal(adapter.getState().calendars,previous.calendars);
});
test('R36: editar fechas afecta ambos calendarios; desvincular no borra y admite cero calendarios',async()=>{
 const f=await fixture(),a=shared(f.p());await f.service.saveActivity({...a,end:'2027-08-26'},{allowOverlap:true});for(const calendarId of a.calendarIds)assert.equal(visibleActivities(f.p(),{scope:'calendar',calendarId,role:'administrativo'}).find(x=>x.id===a.id).end,'2027-08-26');await f.service.saveActivity({...a,calendarIds:['reg-2027']},{allowOverlap:true});assert.equal(f.p().activities.length,74);assert.deepEqual(shared(f.p()).calendarIds,['reg-2027']);await f.service.saveActivity({...a,calendarIds:[]});assert.deepEqual(shared(f.p()).calendarIds,[]);assert.ok(!shared(f.p()).deletedAt);
});
test('R36: retirar Ingresantes marzo conserva actividades y asociaciones compartidas',async()=>{const f=await fixture(),before=structuredClone(f.p().activities);await f.service.deleteCalendar('ing-marzo-2027');assert.deepEqual(f.p().activities,before);assert.ok(f.p().calendars.find(c=>c.id==='ing-marzo-2027').deletedAt);assert.ok(visibleActivities(f.p(),{scope:'calendar',calendarId:'reg-2027',role:'administrativo'}).some(a=>a.id===shared(f.p()).id));});
test('R36: réplica de Regulares crea una copia por actividad, incluidas las compartidas',()=>{const p=createReferencePlanning();let id=0;const r=buildCalendarReplica(p,'reg-2027',{name:'Regulares copia',start:'2029-01-01'},()=>`replica-${++id}`);assert.equal(r.activities.length,40);assert.equal(new Set(r.activities.map(a=>[activityNameKey(a.title),a.start,a.end,a.responsibleAreaId].join('|'))).size,40);assert.ok(r.activities.every(a=>a.calendarIds.length===1));assert.equal(p.activities.length,74);});
test('R36: la clave vigente descarta v11 sin migrar ni perder preferencias de pantalla',async()=>{const db=new Map([['isur:planificacion:prueba-v1_3-consultas-v11','datos anteriores'],['isur:calendario:usuario-actual','admin-general'],['appstudio.v4.layout','paneles']]),storage={get length(){return db.size;},key:i=>[...db.keys()][i],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v14');assert.equal(await createLocalPlanningRepository({storage}).load(),null);assert.deepEqual([...db.keys()],['isur:calendario:usuario-actual','appstudio.v4.layout']);});
test('R36: Lucía edita Pagos compartidos, pero Matrículas colaboradas son solo lectura',async()=>{const f=await fixture('persona-demo-tesoreria-A'),user=currentUser(f.p(),'persona-demo-tesoreria-A'),payment=f.p().activities.find(a=>a.category==='pago'&&a.calendarIds.length>1),enrollment=shared(f.p());assert.ok(canEditActivity(f.p(),user,payment));assert.equal(canEditActivity(f.p(),user,enrollment),false);await f.service.saveActivity({...payment,end:payment.end});const before=structuredClone(f.p());await assert.rejects(f.service.saveActivity({...enrollment,end:'2027-08-26'}),/alcance|editar/i);assert.deepEqual(f.p(),before);});
test('R36: detalle compartido con nombres visibles; no filtra calendarios privados al alumno o público',()=>{const p=createReferencePlanning(),a=shared(p);assert.match(detailCalendars({role:'administrativo',page:'admin'},activityGroups(a,{planning:p,role:'administrativo'})),/Está en 2 calendarios: Regulares 2027, Ingresantes marzo 2027/);p.calendars.find(c=>c.id==='ing-marzo-2027').status='borrador';for(const role of ['alumno','publico']){const names=activityGroups(a,{planning:p,role});assert.deepEqual(names,['Regulares 2027']);assert.doesNotMatch(detailCalendars({role,page:'public'},names),/Ingresantes marzo/);}});
