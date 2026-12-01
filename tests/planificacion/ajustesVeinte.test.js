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
test('Carga retira octubre de datos guardados conservando manuales, compartidas, Id, feriados e historial',async()=>{
 const planning=createReferencePlanning(),before=structuredClone(planning),calendar={id:octoberCalendarId,name:'Ingresantes octubre 2026 (provisional)',type:'academic',group:'Ingresantes',start:'2026-10-24',end:'2027-02-12'};
 planning.calendars.push(calendar);delete planning.meta.octoberRemovedVersion;
 const source={kind:'provisional',calendarId:octoberCalendarId,origins:[{calendarId:octoberCalendarId}]};
 const original={...structuredClone(planning.activities[0]),id:'october-only',activityNumber:planning.meta.nextActivityNumber++,calendarIds:[octoberCalendarId],source};
 const manual={...original,id:'manual-user',activityNumber:planning.meta.nextActivityNumber++,title:'Creada por usuario',source:{kind:'manual'}};
 const shared={...original,id:'shared-user',activityNumber:planning.meta.nextActivityNumber++,title:'Compartida',calendarIds:[octoberCalendarId,before.calendars[0].id]};
 planning.activities.push(original,manual,shared);planning.almanaque.push({fecha:'2026-06-02',nombre:'Feriado del usuario'});
 planning.history.push({id:'user-change',operation:'actualización',entityType:'activity',entityId:manual.id,before:null,after:structuredClone(manual)});
 validatePlanning(planning);
 let raw=JSON.stringify(planning);const repo=createLocalPlanningRepository({key:'twenty',storage:{getItem:()=>raw,setItem:(_,value)=>raw=value}});
 const loaded=await repo.load();validatePlanning(loaded);
 assert.ok(!loaded.calendars.some(c=>c.id===octoberCalendarId));assert.ok(!loaded.activities.some(a=>a.id===original.id));
 assert.deepEqual(loaded.activities.filter(a=>before.activities.some(b=>b.id===a.id)),before.activities);
 assert.equal(loaded.activities.find(a=>a.id===manual.id).activityNumber,manual.activityNumber);
 assert.deepEqual(loaded.activities.find(a=>a.id===shared.id).calendarIds,[before.calendars[0].id]);
 assert.deepEqual(loaded.almanaque,planning.almanaque);assert.deepEqual(loaded.history,planning.history);assert.equal(loaded.meta.nextActivityNumber,planning.meta.nextActivityNumber);
 assert.deepEqual(JSON.parse(raw),loaded);assert.deepEqual(await repo.load(),loaded);assert.deepEqual(removeOctober(loaded),loaded);
});
