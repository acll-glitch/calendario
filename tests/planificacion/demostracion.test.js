import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,activityIdentity} from '../../src/planning/domain.js';
import {roleFromSearch} from '../../src/planning/access.js';
import {periodOptionLabel,visibleVocabulary} from '../../src/planning/presentation.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';

const payload={title:'Reunión académica',category:'clases',start:'2027-03-01',end:'2027-03-03',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[]};
async function fixture(){
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 let count=0,saved=null;
 const service=createPlanningService({store,repository:{load:async()=>null,save:async model=>{saved=structuredClone(model);}},idFactory:()=>`demo-${++count}`});
 await service.initialize();
 return {store,service,saved:()=>saved};
}

test('La URL reconoce solo los roles de prueba y por defecto usa público',()=>{
 for(const [search,expected] of [['','publico'],['?rol=desconocido','publico'],['?rol=admin','publico'],['?rol=administrativo','administrativo'],['?rol=alumno','alumno']])assert.equal(roleFromSearch(search),expected);
});

test('Ambas páginas consultan y escriben según rol; público y alumno excluyen internas',async()=>{
 const {store,service}=await fixture();
 await service.saveActivity({...payload,title:'Actividad interna',audience:'internal'},{acceptHolidays:true});
 const model=store.getState().planning;
 for(const page of ['admin','public'])for(const role of ['administrativo','alumno','publico','desconocido']){
  store.dispatch(planningActions.ui({page,role}));
  assert.equal(service.canEdit(),role==='administrativo');
  const visible=visibleActivities(model,{year:2027,role,audience:'both'});
  assert.equal(visible.some(a=>a.title==='Actividad interna'),role==='administrativo');
  if(role!=='administrativo'){
   const before=store.getState().planning;
   const id=model.activities.at(-1).id;
   await assert.rejects(service.saveActivity(payload,{acceptHolidays:true}),/de consulta/);
   await assert.rejects(service.moveActivity(id,'2027-03-05',{acceptHolidays:true}),/de consulta/);
   await assert.rejects(service.deleteActivity(id),/de consulta/);
   await assert.rejects(service.addCategory({name:'Restringida',color:'#123456'}),/de consulta/);
   assert.strictEqual(store.getState().planning,before);
   assert.equal(visibleActivities(model,{year:2027,role,audience:'internal'}).length,0);
  }
 }
 assert.ok(visibleActivities(model,{year:2027}).every(a=>a.audience==='public'));
});

test('Los tramos académicos y administrativos consultan cruces inclusivos sin vincular actividades',async()=>{
 const {store,service}=await fixture();
 await service.createPeriod({code:'2027-ACA',name:'Académico',type:'academic',start:'2027-03-01',end:'2027-04-30'});
 await service.createPeriod({code:'2027-ADM',name:'Administrativo',type:'administrative',start:'2027-04-01',end:'2027-05-31'});
 await service.saveActivity({...payload,start:'2027-04-30',end:'2027-05-02',periodId:'no-existe'},{acceptHolidays:true});
 const model=store.getState().planning,activity=model.activities.at(-1);
 assert.equal(activity.periodId,undefined);
 const selected=model.periods.filter(p=>['2027-ACA','2027-ADM'].includes(p.code));
 assert.deepEqual(selected.map(p=>p.type),['academic','administrative']);
 for(const period of selected)assert.ok(visibleActivities(model,{scope:'period',periodId:period.id,year:2040,role:'administrativo'}).some(a=>a.id===activity.id));
 assert.deepEqual(visibleActivities(model,{scope:'period',periodId:'inexistente',role:'administrativo'}),[]);
 await assert.rejects(service.createPeriod({code:'2027-X',name:'Inválido',type:'otro',start:'2027-01-01',end:'2027-02-28'}),/tipo de tramo/);
});

test('El cruce incluye el último día bisiesto y excluye el día siguiente',()=>{
 const model=createReferencePlanning();
 model.periods=[{id:'febrero',code:'2028-I',name:'Febrero',start:'2028-02-01',end:'2028-02-29'}];
 // R42.5: el público solo ve actividades de un calendario publicado.
 const calendarIds=[model.calendars.find(c=>c.type==='academic'&&c.status==='publicado').id];
 model.activities=[{...payload,calendarIds,id:'limite',start:'2028-02-29',end:'2028-03-01'},{...payload,calendarIds,id:'fuera',start:'2028-03-01',end:'2028-03-02'},{...payload,calendarIds,id:'abarca',start:'2028-01-01',end:'2028-12-31'}];
 assert.deepEqual(visibleActivities(model,{scope:'period',periodId:'febrero'}).map(a=>a.id),['abarca','limite']);
});

test('Duplicados ignoran mayúsculas, tildes y espacios; el aviso no guarda ni modifica el historial',async()=>{
 const {store,service,saved}=await fixture();
 await service.saveActivity(payload,{acceptHolidays:true});
 const before=store.getState().planning,history=before.history.length;
 await assert.rejects(service.saveActivity({...payload,title:'  REUNION   ACADEMICA  ',category:'matricula',audience:'internal'},{acceptHolidays:true}),/mismo nombre y las mismas fechas/);
 assert.strictEqual(store.getState().planning,before);
 assert.equal(saved().history.length,history);
 assert.equal(activityIdentity(payload),activityIdentity({...payload,title:'reunio\u0301n\tacade\u0301mica'}));
 assert.equal(activityIdentity({...payload,title:'Inicio del periodo'}),activityIdentity({...payload,title:'Inicio del tramo'}));
 await service.saveActivity({...payload,end:'2027-03-04'},{acceptHolidays:true,allowOverlap:true});
 const second=store.getState().planning.activities.at(-1);
 await assert.rejects(service.saveActivity({...second,end:payload.end},{acceptHolidays:true}),/mismo nombre y las mismas fechas/);
 await service.moveActivity(second.id,'2027-02-28',{acceptHolidays:true,allowOverlap:true});
 await service.saveActivity({...payload,start:'2027-03-08',end:'2027-03-10'},{acceptHolidays:true});
 const third=store.getState().planning.activities.at(-1);
 await assert.rejects(service.moveActivity(third.id,payload.start,{acceptHolidays:true}),/mismo nombre y las mismas fechas/);
});

test('Se puede guardar la propia actividad y volver a registrar una retirada',async()=>{
 const {store,service}=await fixture();await service.saveActivity(payload,{acceptHolidays:true});
 const activity=store.getState().planning.activities.at(-1);
 await service.saveActivity({...activity,title:'REUNIÓN ACADÉMICA'},{acceptHolidays:true});
 await service.deleteActivity(activity.id);
 await service.saveActivity(payload,{acceptHolidays:true});
 assert.equal(store.getState().planning.activities.filter(a=>a.title===payload.title&&!a.deletedAt).length,1);
});

test('Las referencias consolidadas se pueden editar, pero no se puede registrar una copia nueva',async()=>{
 const {store,service}=await fixture();
 const activity=store.getState().planning.activities.find(a=>a.title==='Matrículas');
 const {id,...copy}=activity;
 await assert.rejects(service.saveActivity(copy,{acceptHolidays:true}),/mismo nombre y las mismas fechas/);
 await service.saveActivity({...activity,audience:'internal'},{acceptHolidays:true});
 assert.equal(store.getState().planning.activities.length,74);
});

test('Cada escritura admite categoría opcional y exige fechas válidas sin hora',async()=>{
 const {service}=await fixture();
 for(const category of ['',[],['clases','pago'],'inexistente'])await assert.rejects(service.saveActivity({...payload,category},{acceptHolidays:true}),/categoría/);
 for(const dates of [{start:'2027-02-30'},{start:'2027-03-01T08:00:00'},{end:'2027-02-28'}])await assert.rejects(service.saveActivity({...payload,...dates},{acceptHolidays:true}),/Fecha inválida|fecha final/);
 await assert.doesNotReject(service.saveActivity({...payload,category:null},{acceptHolidays:true})); // R27: la categoria es opcional.
});

test('La presentación dice tramo sin alterar los títulos de origen ni colores de categorías',()=>{
 const model=createReferencePlanning();
 assert.ok(!model.activities.some(a=>a.title==='Inicio del periodo'));
 assert.equal(visibleVocabulary('Inicio del periodo'),'Inicio del periodo');
 assert.equal(periodOptionLabel({code:'2027-I',name:'Tramo 2027-I'}),'2027-I');
});

test('El adaptador del Gantt sigue mostrando actividades nuevas una vez y respeta los roles',async()=>{
 const {store,service}=await fixture();await service.saveActivity({...payload,audience:'internal'},{acceptHolidays:true});
 store.dispatch(planningActions.ui({year:2027,view:'gantt'}));
 const projection=projectGanttState(store.getState());
 assert.equal(projection.calendars.flatMap(c=>c.activities).filter(a=>a.title===payload.title).length,1);
 store.dispatch(planningActions.ui({role:'alumno'}));
 const readOnly=projectGanttState(store.getState());
 assert.equal(readOnly.ui.accessMode,'public');
 assert.ok(readOnly.calendars.flatMap(c=>c.activities).every(a=>a.audience==='public'));
});
