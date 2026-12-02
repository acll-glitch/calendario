import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,queryOptions,queryRange} from '../../src/planning/domain.js';
import {favoriteActivities,buildStudentCalendar} from '../../src/planning/studentTools.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {createPlanningService} from '../../src/planning/service.js';
import {prepareQueryModel} from '../../src/planning/queryModel.js';

test('Elegir mes cruza sus límites sin perder los filtros anteriores ni cambiar Gantt',()=>{
 const p=createReferencePlanning();
 for(const role of ['publico','alumno','administrativo']){
  const ui={...planningInitialState.ui,role,visibleMonth:'2026-04',categoryFilters:['pago']};
  const all=visibleActivities(p,{...queryOptions(ui),month:'all'});
  assert.deepEqual(visibleActivities(p,queryOptions(ui)),all.filter(a=>a.start<='2026-04-30'&&a.end>='2026-04-01'));
  assert.deepEqual(visibleActivities(p,queryOptions({...ui,view:'gantt'})),all);
 }
});
test('Favoritas: próximas y en curso primero, pasadas después, sin internas ni retiradas',()=>{
 const base={category:'pago',audience:'public',responsibleAreaId:'',collaboratorAreaIds:[],start:'2026-01-01',end:'2026-01-01'};
 const activities=[{...base,id:'past'},{...base,id:'next',start:'2027-01-01',end:'2027-01-01'},
 {...base,id:'current',start:'2026-11-01',end:'2026-12-01'},{...base,id:'internal',audience:'internal'},{...base,id:'deleted',deletedAt:'2026-01-01'}];
 assert.deepEqual(favoriteActivities({activities},activities.map(a=>a.id),'2026-11-24').map(a=>a.id),['current','next','past']);
});
test('ICS de favoritas ignora la consulta actual y mantiene exclusiones de visibilidad',()=>{
 const p=createReferencePlanning(),chosen=p.activities.filter(a=>a.audience==='public').slice(0,3),internal=p.activities.find(a=>a.audience==='internal');
 const ui={...planningInitialState.ui,role:'alumno',timeScope:'dates',dateFrom:'2030-01-01',dateTo:'2030-02-01',importantActivityIds:[...chosen.map(a=>a.id),internal.id]};
 assert.equal((buildStudentCalendar(p,ui).match(/BEGIN:VEVENT/g)||[]).length,0);
 assert.equal((buildStudentCalendar(p,ui,{favorites:true}).match(/BEGIN:VEVENT/g)||[]).length,3);
});
test('Editar, retirar y deshacer calendario conservan asignaciones y sobreviven a la preparación del modelo',async()=>{
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 let saved,id=0;const service=createPlanningService({store,repository:{load:async()=>null,save:async p=>{saved=structuredClone(p);}},idFactory:()=>`cal-${++id}`});
 await service.initialize();
 await service.createCalendar({name:'Nuevo',group:'Especiales',type:'academic',start:'2026-01-01',end:'2026-12-31'});
 let p=service.getPlanning(),c=p.calendars.at(-1),a=p.activities.find(a=>a.audience==='public');
 assert.deepEqual(visibleActivities(p,{scope:'calendar',calendarId:c.id}),[]);
 await service.saveActivity({...a,calendarIds:[c.id]});
 assert.ok(visibleActivities(service.getPlanning(),{scope:'calendar',calendarId:c.id,role:'administrativo'}).some(x=>x.id===a.id));
 await service.saveCalendar({...c,name:'Editado',group:'Otro grupo',type:'administrative',end:'2027-02-28'});
 const editId=service.getPlanning().history.at(-1).id;
 assert.equal(prepareQueryModel(saved).calendars.at(-1).name,'Editado');
 assert.equal(queryRange(saved,{scope:'calendar',calendarId:c.id}),null);
 await service.deleteCalendar(c.id);const retirement=service.getPlanning().history.at(-1).id;
 assert.equal(queryRange(service.getPlanning(),{scope:'calendar',calendarId:c.id,role:'administrativo'}),null);
 await assert.rejects(service.undoChange(editId),/posteriores/);
 await service.undoChange(retirement);await service.undoChange(editId);
 assert.deepEqual(service.getPlanning().calendars.find(x=>x.id===c.id),c);
 assert.deepEqual(service.getPlanning().activities.find(x=>x.id===a.id).calendarIds,[c.id]);
 store.dispatch(planningActions.ui({role:'alumno'}));
 await assert.rejects(service.saveCalendar({...c,name:'Prohibido'}),/consulta/);
 await assert.rejects(service.deleteCalendar(c.id),/consulta/);
});
test('Migración de calendarios por selección conserva asignaciones y no vuelve a imponer nombres originales',()=>{
 const p=createReferencePlanning(),a=p.activities[0];delete p.meta.calendarModelVersion;
 p.activities.forEach(a=>delete a.calendarIds);
 p.calendars.push({id:'manual',name:'Anterior',group:'Creados',type:'academic',start:'2026-01-01',end:'2026-12-31',activityIds:[a.id]});
 const migrated=prepareQueryModel(p);
 assert.ok(migrated.activities.find(x=>x.id===a.id).calendarIds.includes('manual'));
 migrated.calendars[0].name='Nombre editado';migrated.calendars[0].start='2026-01-01';
 assert.deepEqual(prepareQueryModel(migrated),migrated);
});
