import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceCalendars} from '../../src/data/calendarData.js';
import {addDays} from '../../src/utils/dates.js';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {activityGroups,periodOptionLabel} from '../../src/planning/presentation.js';
import {calendarLabel} from '../../src/planning/calendarCatalog.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';

async function fixture(){
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 let next=0,saved=null;
 const service=createPlanningService({store,repository:{load:async()=>null,save:async value=>{saved=structuredClone(value);}},idFactory:()=>`group-${++next}`});
 await service.initialize();return {store,service,saved:()=>saved};
}

test('La consulta de un tramo usa sus días inclusivos y no los extremos de sus meses',()=>{
 const model=createReferencePlanning(),period=model.periods[0];
 const base={...model.activities[0],title:'Límite',audience:'public'};
 model.activities=[
  {...base,id:'before',start:addDays(period.start,-1),end:addDays(period.start,-1)},
  {...base,id:'start',start:period.start,end:period.start},
  {...base,id:'end',start:period.end,end:period.end},
  {...base,id:'after',start:addDays(period.end,1),end:addDays(period.end,1)},
  {...base,id:'whole',start:addDays(period.start,-5),end:addDays(period.end,5)}
 ];
 assert.deepEqual(new Set(visibleActivities(model,{scope:'period',periodId:period.id,role:'administrativo'}).map(a=>a.id)),new Set(['start','end','whole']));
});

test('R36 sesiones compartidas conservan todos sus calendarios de origen',()=>{
 const model=createReferencePlanning(),classes=model.activities.filter(a=>a.category==='clases');assert.equal(classes.length,13);
 assert.ok(classes.some(a=>activityGroups(a).length>1));assert.ok(classes.every(a=>a.source.origins.every(o=>a.calendarIds.includes(o.calendarId))));
});

test('Cierre, Registro y procesos de demostración son internos; alumno y público no las consultan',()=>{
 const model=createReferencePlanning();
 assert.equal(model.activities.length,74);
 assert.equal(model.activities.filter(a=>a.audience==='internal').length,27);
 for(const a of model.activities.filter(a=>a.source.kind==='excel-reference'))assert.equal(a.audience,['cierre','registro'].includes(a.category)?'internal':'public');
 for(const role of ['alumno','publico'])assert.ok(visibleActivities(model,{role}).every(a=>!['cierre','registro'].includes(a.category)));
 assert.ok(visibleActivities(model,{role:'administrativo'}).some(a=>a.category==='cierre'));
 assert.ok(visibleActivities(model,{role:'administrativo'}).some(a=>a.category==='registro'));
 assert.equal(expandHolidays(model.almanaque,'2027-01-01','2028-04-30').length,25);
});

test('Crear tramo conserva fechas de día y un nombre vacío es el primer error de actividad',async()=>{
 const {service,saved}=await fixture();
 await service.createPeriod({code:'2028-I',name:'Tramo exacto',type:'administrative',start:'2028-02-28',end:'2028-03-02'});
 assert.equal(saved().periods.at(-1).start,'2028-02-28');
 assert.equal(saved().periods.at(-1).end,'2028-03-02');
 await assert.rejects(service.createPeriod({code:'2028-II',name:'Invertido',start:'2028-03-02',end:'2028-02-28'}),/fechas ordenadas/);
 await assert.rejects(service.createPeriod({code:'2028-II',name:'Sin días',startMonth:'2028-02',endMonth:'2028-03'}),/Fecha inválida/);
 await assert.rejects(service.saveActivity({title:'   ',category:'inexistente',start:'',end:'',responsibleAreaId:'',collaboratorAreaIds:[]},{acceptHolidays:true}),/^Error: El nombre de la actividad es obligatorio/);
 assert.equal(service.extendPeriod,undefined);
});

test('El Gantt recibe el cruce por días sin duplicar actividades y conserva el intervalo exacto',async()=>{
 const {store}=await fixture(),model=store.getState().planning;
 const annual=projectGanttState(store.getState()).calendars.flatMap(c=>c.activities);
 assert.equal(annual.length,visibleActivities(model,{role:'administrativo'}).length);
 assert.equal(new Set(annual.map(a=>a.id)).size,annual.length);
 const period=model.periods[0];
 store.dispatch(planningActions.ui({timeScope:'period',periodId:period.id}));
 const projected=projectGanttState(store.getState());
 assert.deepEqual(projected.ui.periodRange,{from:period.start,to:period.end});
 assert.deepEqual(projected.calendars[0].activities.map(a=>a.id),visibleActivities(model,{scope:'period',periodId:period.id,role:'administrativo'}).map(a=>a.id));
 assert.ok(projected.calendars[0].activities.some(a=>!activityGroups(a).includes(period.name)));
});
