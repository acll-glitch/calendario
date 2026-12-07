import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,queryOptions,queryRange} from '../../src/planning/domain.js';
import {favoriteActivities,buildStudentCalendar} from '../../src/planning/studentTools.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {createPlanningService} from '../../src/planning/service.js';

test('Elegir mes cruza sus límites sin perder los filtros anteriores ni cambiar Gantt',()=>{
 const p=createReferencePlanning();
 for(const role of ['publico','alumno','administrativo']){
  const ui={...planningInitialState.ui,role,visibleMonth:'2027-04',categoryFilters:['pago']};
  const all=visibleActivities(p,{...queryOptions(ui),month:'all'});
  assert.deepEqual(visibleActivities(p,queryOptions(ui)),all.filter(a=>a.start<='2027-04-30'&&a.end>='2027-04-01'));
  assert.deepEqual(visibleActivities(p,queryOptions({...ui,view:'gantt'})),all);
 }
});
test('Favoritas: próximas y en curso primero, pasadas después, sin internas ni retiradas',()=>{
 // R42.5: el alumno solo ve actividades de un calendario publicado.
 const calendars=[{id:'pub',name:'Publicado',type:'academic',status:'publicado'}];
 const base={category:'pago',audience:'public',calendarIds:['pub'],responsibleAreaId:'',collaboratorAreaIds:[],start:'2027-01-01',end:'2027-01-01'};
 const activities=[{...base,id:'past'},{...base,id:'next',start:'2028-01-01',end:'2028-01-01'},
 {...base,id:'current',start:'2027-11-01',end:'2027-12-01',title:'Actual'},{...base,id:'internal',audience:'internal'},{...base,id:'deleted',deletedAt:'2027-01-01'}];
 assert.deepEqual(favoriteActivities({activities,calendars},activities.map(a=>a.id),'2027-11-24').map(a=>a.id),['current','next','past']);
});
test('ICS de favoritas ignora la consulta actual y mantiene exclusiones de visibilidad',()=>{
 const p=createReferencePlanning(),chosen=p.activities.filter(a=>a.audience==='public').slice(0,3),internal=p.activities.find(a=>a.audience==='internal');
 const ui={...planningInitialState.ui,role:'alumno',timeScope:'dates',dateFrom:'2030-01-01',dateTo:'2030-02-01',importantActivityIds:[...chosen.map(a=>a.id),internal.id]};
 assert.equal((buildStudentCalendar(p,ui).match(/BEGIN:VEVENT/g)||[]).length,0);
 assert.equal((buildStudentCalendar(p,ui,{favorites:true}).match(/BEGIN:VEVENT/g)||[]).length,3);
});
test('Editar y retirar calendario conservan asignaciones y sobreviven a la preparación del modelo',async()=>{
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 let saved,id=0;const service=createPlanningService({store,repository:{load:async()=>null,save:async p=>{saved=structuredClone(p);}},idFactory:()=>`cal-${++id}`});
 await service.initialize();
 await service.createCalendar({name:'Nuevo',group:'Especiales',type:'academic',start:'2027-01-01',end:'2027-12-31'});
 let p=service.getPlanning(),c=p.calendars.at(-1),a=p.activities.find(a=>a.audience==='public');
 assert.deepEqual(visibleActivities(p,{scope:'calendar',calendarId:c.id}),[]);
 await service.saveActivity({...a,calendarIds:[c.id]},{acceptHolidays:true});
 assert.ok(visibleActivities(service.getPlanning(),{scope:'calendar',calendarId:c.id,role:'administrativo'}).some(x=>x.id===a.id));
 await service.saveCalendar({...c,name:'Editado',group:'Otro grupo',type:'administrative',end:'2027-02-28'});
 const editId=service.getPlanning().history.at(-1).id;
 assert.equal(saved.calendars.at(-1).name,'Editado');
 assert.equal(queryRange(saved,{scope:'calendar',calendarId:c.id}),null);
 await service.deleteCalendar(c.id);const retirement=service.getPlanning().history.at(-1).id;
 assert.equal(queryRange(service.getPlanning(),{scope:'calendar',calendarId:c.id,role:'administrativo'}),null);


 assert.ok(service.getPlanning().calendars.find(x=>x.id===c.id).deletedAt);
 assert.deepEqual(service.getPlanning().activities.find(x=>x.id===a.id).calendarIds,[c.id]);
 store.dispatch(planningActions.ui({role:'alumno'}));
 await assert.rejects(service.saveCalendar({...c,name:'Prohibido'}),/consulta/);
 await assert.rejects(service.deleteCalendar(c.id),/consulta/);
});
