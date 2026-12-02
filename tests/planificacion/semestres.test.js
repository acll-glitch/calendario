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

test('Los sábados PES se unen en intervalos y conservan la separación entre semestres',()=>{
 const blocks=createReferencePlanning().activities.filter(a=>a.source.teachingBlock&&a.title.startsWith('Clases de los sábados'));
 assert.deepEqual(blocks.map(a=>[a.title,a.start,a.end]),[
  ['Clases de los sábados · PES 2025 (todos sin GOT)','2026-04-25','2026-08-01'],
  ['Clases de los sábados · PES 2025 (todos sin GOT)','2026-09-05','2026-12-19'],
  ['Clases de los sábados · PES 2025 GOT','2026-04-25','2026-06-27'],
  ['Clases de los sábados · PES 2025 GOT','2026-09-05','2026-11-07']
 ]);
});

test('El nombre semanal usa el día real, y los días mezclados o intervalos usan Dictado de clases',()=>{
 const model=createReferencePlanning([
  group('Lunes',[piece('a','2026-01-05'),piece('b','2026-01-12'),piece('c','2026-01-26')]),
  group('Mezcla',[piece('a','2026-01-05'),piece('b','2026-01-11')]),
  group('Intervalo',[piece('a','2026-02-02','2026-02-03'),piece('b','2026-02-09')])
 ]);
 const lunes=model.activities.filter(a=>activityGroups(a).includes('Lunes'));
 assert.deepEqual(lunes.map(a=>[a.title,a.start,a.end]),[
  ['Clases de los lunes · Lunes','2026-01-05','2026-01-12'],
  ['Clases de los lunes · Lunes','2026-01-26','2026-01-26']
 ]);
 assert.equal(model.activities.find(a=>activityGroups(a).includes('Mezcla')).title,'Dictado de clases · Mezcla');
 assert.equal(model.activities.find(a=>activityGroups(a).includes('Intervalo')).title,'Dictado de clases · Intervalo');
});

test('Los bloques compartidos tienen nombre genérico y todos sus grupos incluso si son semanales',()=>{
 const activities=[piece('a','2026-01-03'),piece('b','2026-01-10')];
 const model=createReferencePlanning([group('Uno',activities),group('Dos',activities)]);
 assert.equal(model.activities.length,1);
 assert.equal(model.activities[0].title,'Dictado de clases');
 assert.deepEqual(activityGroups(model.activities[0]),['Uno','Dos']);
 const actual=createReferencePlanning();
 assert.ok(actual.activities.filter(a=>a.source.teachingBlock&&activityGroups(a).length>1).every(a=>a.title==='Dictado de clases'));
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

test('Los conteos de bloques por calendario conservan sus grupos de origen',()=>{
 const model=createReferencePlanning();
 assert.equal(model.activities.length,128);
 assert.equal(model.activities.filter(a=>a.source.teachingBlock).length,18);
 const counts=model.calendars.map(period=>model.activities.filter(a=>a.source.teachingBlock&&a.source.origins.some(o=>o.calendarId===period.sourceCalendarId)&&overlaps(a.start,a.end,period.start,period.end)).length);
 assert.deepEqual(counts,[6,4,4,3,2,2,0]);
 assert.equal(model.activities.filter(a=>a.audience==='internal').length,22);
 assert.equal(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').length,25);
});
