import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,queryOptions,visibleActivities,activityNameKey,validatePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {showControls} from '../../src/planning/queryControls.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {octoberCalendarId,removeOctober} from '../../src/planning/removeOctober.js';
import {buildStudentCalendar} from '../../src/planning/studentTools.js';

test('Categorías y nombres filtran juntos en toda consulta y pestaña, incluidos todos desmarcados',()=>{
 const planning=createReferencePlanning(),base={...planningInitialState.ui,role:'alumno',categoryFilters:['pago']};
 const calendar=planning.calendars.find(c=>c.type==='academic');
 const target=visibleActivities(planning,{scope:'calendar',calendarId:calendar.id,role:'alumno'}).find(a=>a.category==='pago'&&a.start.startsWith('2026'));
 for(const scope of ['year','calendar','dates','favorites']){
  const ui={...base,timeScope:scope,calendarId:calendar.id,dateFrom:target.start,dateTo:target.end,importantActivityIds:[target.id]};
  const categories=visibleActivities(planning,queryOptions(ui));assert.ok(categories.length);
  const html=showControls(planning,{...ui,filterMode:'activity'},visibleActivities(planning,{...queryOptions(ui),categories:[]}),activityCategories);
  assert.ok(html.includes('data-activity-name'));
  assert.ok([...html.matchAll(/data-activity-name[^>]+>/g)].some(([input])=>input.includes('checked')));
  for(const filterMode of ['category','activity']){
   const selected=visibleActivities(planning,queryOptions({...ui,filterMode,activityNameFilters:[activityNameKey(target.title)],activityNamesRestricted:true}));
   assert.ok(selected.some(a=>a.id===target.id));assert.ok(selected.every(a=>a.category==='pago'&&activityNameKey(a.title)===activityNameKey(target.title)));
   assert.deepEqual(visibleActivities(planning,queryOptions({...ui,filterMode,activityNameFilters:[],activityNamesRestricted:true})),[]);
  }
 }
});
test('Público y alumno siempre consultan General; ICS usa el nombre institucional',()=>{
 const planning=createReferencePlanning();
 for(const role of ['publico','alumno'])for(const viewScope of ['academic','administrative']){
  const state=planningReducer({...planningInitialState,ui:{...planningInitialState.ui,role,viewScope}},planningActions.hydrate(planning));
  assert.equal(state.ui.viewScope,'all');
  assert.deepEqual(visibleActivities(planning,{role,viewScope}),visibleActivities(planning,{role}));
 }
 assert.match(buildStudentCalendar(planning,{...planningInitialState.ui,role:'alumno'}),/PRODID:-\/\/ISUR\/\/Calendario institucional\/\/ES/);
});
test('R26 la carga conserva octubre real y las ediciones de v7',async()=>{
 const planning=createReferencePlanning(),october=planning.calendars.find(c=>c.id==='excel-2026-v11-octubre');assert.ok(october);
 planning.activities[0].title='Edición de v7';let raw=JSON.stringify(planning);const repo=createLocalPlanningRepository({key:'twenty',storage:{getItem:()=>raw,setItem:(_,value)=>raw=value}});
 assert.deepEqual(await repo.load(),planning);assert.deepEqual(JSON.parse(raw),planning);
});
