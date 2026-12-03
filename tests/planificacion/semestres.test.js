import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,overlaps} from '../../src/planning/domain.js';
import {visiblePeriods} from '../../src/planning/access.js';
import {activityGroups,activityProvenance} from '../../src/planning/presentation.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';

const piece=(id,start,end=start)=>({id,title:'Dictado de clases',category:'clases',start,end});
const group=(id,activities)=>({id,title:id,start:'2026-01-01',weeks:8,activities});

test('Los tramos usan los tres rangos académicos y el rango administrativo solicitado',()=>{
 const periods=createReferencePlanning().periods;
 assert.deepEqual(periods.map(p=>[p.code,p.start,p.end]),[
  ['2026-I','2026-03-23','2026-08-09'],['2026-II','2026-08-24','2026-12-20'],
  ['2026-III','2026-10-24','2027-02-12'],['2026-ADM','2026-01-01','2026-12-30']
 ]);
});

test('Los calendarios abarcan las dos etapas sin dividirse en nuevos tramos',()=>{
 const model=createReferencePlanning();
 for(const id of ['excel-2026-v1-1','excel-2026-v1-5','excel-2026-v1-6']){
  const matches=model.calendars.filter(c=>c.id===id);assert.equal(matches.length,1);
  assert.ok(matches[0].start<'2026-08-01'&&matches[0].end>'2026-11-01');
  assert.ok(!/ · 2026-I{1,2}$/.test(matches[0].name));
 }
 assert.equal(model.periods.length,4);
});

test('R26 PES conserva sesiones semanales individuales y las versiones de ambos archivos',()=>{
 const p=createReferencePlanning(),classes=p.activities.filter(a=>a.category==='clases'&&a.source.calendarId==='excel-2026-v1-5');
 assert.equal(classes.length,31);assert.ok(classes.some(a=>a.start===a.end));assert.ok(classes.some(a=>a.source.origins.some(o=>o.section==='Todos menos GOT')));
});

test('R26 los nombres y extremos de clase permanecen como en la fuente',()=>{
 const items=[piece('a','2026-01-05'),piece('b','2026-01-12'),piece('c','2026-01-26')];
 const model=createReferencePlanning([group('Lunes',items)]);
 assert.deepEqual(model.activities.map(a=>[a.title,a.start,a.end]),items.map(a=>[a.title,a.start,a.end]));
});

test('R26 compartir fechas no fusiona calendarios distintos',()=>{
 const activities=[piece('a','2026-01-03'),piece('b','2026-01-10')],model=createReferencePlanning([group('Uno',activities),group('Dos',activities)]);
 assert.equal(model.activities.length,4);assert.deepEqual(model.activities.map(a=>activityGroups(a)),[['Uno'],['Uno'],['Dos'],['Dos']]);
});

test('Alumno y público excluyen tramos administrativos, también al intentar seleccionarlos',()=>{
 const model=createReferencePlanning(),administrative={...model.periods[0],id:'periodo-administrativo-propio',type:'administrative'};model.periods.push(administrative);
 for(const role of ['alumno','publico','desconocido']){
  assert.equal(visiblePeriods(model,role).length,4);
  assert.ok(visiblePeriods(model,role).every(p=>p.type==='academic'));
  assert.deepEqual(visibleActivities(model,{role,scope:'period',periodId:administrative.id}),[]);
  const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role}});
  store.dispatch(planningActions.hydrate({...model,periods:[administrative,...model.periods.filter(p=>p.id!==administrative.id)]}));
  assert.notEqual(store.getState().ui.periodId,administrative.id);
  store.dispatch(planningActions.ui({periodId:administrative.id}));
  assert.notEqual(store.getState().ui.periodId,administrative.id);
 }
 const store=createStore(planningReducer,{...planningInitialState,planning:model,ui:{...planningInitialState.ui,role:'administrativo',periodId:administrative.id}});
 assert.equal(visiblePeriods(model,'administrativo').length,5);
 store.dispatch(planningActions.ui({role:'alumno'}));
 assert.notEqual(store.getState().ui.periodId,administrative.id);
});

test('R22: grupos y procedencias incluyen Admisión 2026 para consulta',()=>{
 const model=createReferencePlanning();
 for(const role of ['alumno','publico'])for(const activity of visibleActivities(model,{role})){
  const context={planning:model,role};
  if(activity.calendarIds.includes('excel-2026-v1-0'))assert.ok(activityGroups(activity,context).includes('Admisión 2026'));
  if(activity.source.origins.every(o=>o.calendarTitle==='Admisión 2026'))assert.match(activityProvenance(activity,context),/Admisión 2026/);
 }
 const admission=model.activities.find(a=>a.source.origins.every(o=>o.calendarTitle==='Admisión 2026'));
 assert.ok(admission);
 assert.deepEqual(activityGroups(admission),['Admisión 2026']);
 assert.match(activityProvenance(admission),/Admisión 2026/);
 const projection=projectGanttState({planning:model,ui:{...planningInitialState.ui,role:'alumno'}});
 assert.ok(projection.calendars.flatMap(c=>c.activities).some(a=>model.activities.find(original=>original.id===a.id)?.calendarIds.includes('excel-2026-v1-0')));
 assert.equal(projection.calendars.flatMap(c=>c.activities).length,visibleActivities(model,{role:'alumno'}).length);
});

test('R26 conteos de clases, visibilidad y almanaque',()=>{
 const model=createReferencePlanning();assert.equal(model.activities.length,386);
 assert.equal(model.activities.filter(a=>a.category==='clases').length,191);
 assert.deepEqual(model.calendars.map(c=>model.activities.filter(a=>a.category==='clases'&&a.calendarIds.includes(c.id)).length),[52,24,20,18,31,30,16,0]);
 assert.equal(model.activities.filter(a=>a.audience==='internal').length,47);assert.equal(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').length,25);
});
