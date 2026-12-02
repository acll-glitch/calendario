import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createExcelCalendars} from '../../src/data/excelCalendars.js';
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

test('Los calendarios de grupo se separan de los cuatro tramos temporales',()=>{
 const sources=createExcelCalendars(),model=createReferencePlanning(sources);
 assert.equal(model.periods.length,4);assert.equal(model.calendars.length,7);
 for(const source of sources.filter(c=>c.title!=='Admisión 2026'&&c.id!=='provisional-2026-ing-octubre')){
  const calendar=model.calendars.find(c=>c.id===source.id);
  assert.equal(calendar.name,calendarLabel(source.id,source.title));
  assert.equal(calendar.type,'academic');
  const activities=model.activities.filter(a=>a.source.origins.some(o=>o.calendarId===source.id));
  assert.equal(calendar.start,source.start);assert.equal(calendar.end,activities.map(a=>a.end).sort().at(-1));
 }
 assert.equal(model.periods.find(p=>p.name==='Admisión 2026').end,'2026-12-30');
});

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

test('Los fragmentos cercanos de grupos distintos nunca se unen entre sí',()=>{
 const make=(id,start,end)=>({id,title:id,start:'2026-01-01',weeks:16,activities:[{id:'piece',title:'Dictado de clases',category:'clases',start,end,periodId:'2026-I'}]});
 const model=createReferencePlanning([make('Grupo A','2026-01-01','2026-01-02'),make('Grupo B','2026-01-05','2026-01-06')]);
 const blocks=model.activities.filter(a=>a.source.teachingBlock);
 assert.equal(blocks.length,2);
 assert.deepEqual(blocks.map(a=>a.title),['Dictado de clases · Grupo A','Dictado de clases · Grupo B']);
 assert.deepEqual(blocks.map(a=>[a.start,a.end]),[['2026-01-01','2026-01-02'],['2026-01-05','2026-01-06']]);
});

test('Los bloques con fechas iguales se guardan una vez y conservan todos sus grupos',()=>{
 const model=createReferencePlanning(),blocks=model.activities.filter(a=>a.source.teachingBlock);
 assert.equal(blocks.length,18);
 assert.ok(blocks.every(a=>activityGroups(a).length>1?a.title==='Dictado de clases':/^(Dictado de clases|Clases de los [\p{L}]+) · /u.test(a.title)));
 assert.equal(new Set(blocks.map(a=>`${a.start}/${a.end}`)).size,blocks.length);
 const shared=blocks.find(a=>a.start==='2026-03-24'&&a.end==='2026-04-25');
 assert.deepEqual(activityGroups(shared),['Regulares 2026','Ingresantes marzo 2026']);
 const weekly=blocks.find(a=>a.start==='2026-04-25'&&a.end==='2026-06-27');
 assert.deepEqual(activityGroups(weekly),['Titulación 2025 · Turismo']);
});

test('Solo Cierre y Registro de notas son internas; alumno y público no las consultan',()=>{
 const model=createReferencePlanning();
 assert.equal(model.activities.length,128);
 assert.equal(model.activities.filter(a=>a.audience==='internal').length,22);
 for(const a of model.activities)assert.equal(a.audience,['cierre','registro'].includes(a.category)?'internal':'public');
 for(const role of ['alumno','publico'])assert.ok(visibleActivities(model,{role}).every(a=>!['cierre','registro'].includes(a.category)));
 assert.ok(visibleActivities(model,{role:'administrativo'}).some(a=>a.category==='cierre'));
 assert.ok(visibleActivities(model,{role:'administrativo'}).some(a=>a.category==='registro'));
 assert.equal(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').length,25);
});

test('Los nombres se corrigen en los datos y la procedencia conserva los originales',()=>{
 const model=createReferencePlanning();
 assert.ok(model.activities.every(a=>['Inicio del periodo','Consolidado del periodo académico'].includes(a.title)||!/\bper[ií]odos?\b/i.test(a.title)));
 assert.ok(model.activities.filter(a=>a.category==='bienvenida').every(a=>a.title==='Bienvenida a alumnos'));
 assert.ok(model.activities.some(a=>a.title==='Consolidado del periodo académico'));
 assert.equal(model.activities.filter(a=>a.title==='Inicio del periodo').length,3);
 const origins=model.activities.flatMap(a=>a.source.origins);
 assert.ok(origins.some(o=>o.originalTitle==='Bienvenida de Alumnos'));
 assert.ok(origins.some(o=>o.originalTitle==='Consolidado periodo académico'));
});

test('Crear tramo conserva fechas de día y un nombre vacío es el primer error de actividad',async()=>{
 const {service,saved}=await fixture();
 await service.createPeriod({code:'2028-I',name:'Tramo exacto',type:'administrative',start:'2028-02-28',end:'2028-03-02'});
 assert.equal(saved().periods.at(-1).start,'2028-02-28');
 assert.equal(saved().periods.at(-1).end,'2028-03-02');
 await assert.rejects(service.createPeriod({code:'2028-II',name:'Invertido',start:'2028-03-02',end:'2028-02-28'}),/fechas ordenadas/);
 await assert.rejects(service.createPeriod({code:'2028-II',name:'Sin días',startMonth:'2028-02',endMonth:'2028-03'}),/Fecha inválida/);
 await assert.rejects(service.saveActivity({title:'   ',category:'inexistente',start:'',end:'',responsibleAreaId:'',collaboratorAreaIds:[]}),/^Error: El nombre de la actividad es obligatorio/);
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
