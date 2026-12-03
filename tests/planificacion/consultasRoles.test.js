import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,queryOptions,queryRange,activityNameKey,activityNameOptions} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {IMPORTANT_STORAGE_KEY,loadImportantActivities,saveImportantActivities,buildStudentCalendar} from '../../src/planning/studentTools.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';

const ui=patch=>({...structuredClone(planningInitialState.ui),...patch});
const memory=()=>{const db=new Map();return {db,storage:{getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)}};};

test('Tramos temporales, siete calendarios académicos y Admisión son colecciones independientes',()=>{
 const model=createReferencePlanning();
 assert.deepEqual(model.periods.map(p=>[p.name,p.type,p.start,p.end]),[
  ['2026-I','academic','2026-03-23','2026-08-09'],['2026-II','academic','2026-08-24','2026-12-20'],
  ['2026-III','academic','2026-10-24','2027-02-12'],['Admisión 2026','academic','2026-01-01','2026-12-30']
 ]);
 assert.deepEqual(model.calendars.map(c=>c.name),['Regulares 2026','Ingresantes marzo 2026','Ingresantes abril 2026','Ingresantes agosto 2026','Titulación 2025 · Demás carreras','Titulación 2025 · Turismo','Ingresantes octubre 2026','Admisión 2026']);
 assert.equal(model.calendars.filter(c=>c.type==='academic').length,8);assert.equal(model.calendars.at(-1).type,'academic');
 assert.equal(model.activities.length,390);assert.equal(model.activities.filter(a=>a.audience==='internal').length,47);assert.equal(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').length,25);
});

test('Por calendario selecciona por origen, incluye coincidencias compartidas y excluye otros grupos',()=>{
 const model=createReferencePlanning();
 for(const calendar of model.calendars)for(const role of ['administrativo','alumno','publico']){
  const result=visibleActivities(model,{scope:'calendar',calendarId:calendar.id,role});
  const expected=calendar.type==='administrative'&&role!=='administrativo'?[]:model.activities.filter(a=>!a.deletedAt&&a.calendarIds.includes(calendar.id)&&(role==='administrativo'||a.audience==='public')&&a.end>=calendar.start&&a.start<=calendar.end);
  assert.deepEqual(new Set(result.map(a=>a.id)),new Set(expected.map(a=>a.id)));
 }
 const shared=model.activities.find(a=>a.category==='clases'&&a.source.origins.some(o=>o.calendarId==='excel-2026-v1-2')&&a.start==='2026-03-24');
 assert.ok(visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-2'}).some(a=>a.id===shared.id));
 assert.ok(!visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-1'}).some(a=>a.id===shared.id));
 assert.ok(visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-0',role:'administrativo'}).length>0);
 const fixedEnd=model.calendars.find(c=>c.id==='excel-2026-v1-1').end;
 const moved=model.activities.find(a=>a.audience==='public'&&a.source.origins.some(o=>o.calendarId==='excel-2026-v1-1'));
 moved.start='2028-03-01';moved.end='2028-03-02';
 assert.equal(queryRange(model,{scope:'calendar',calendarId:'excel-2026-v1-1'}).end,fixedEnd);
 assert.ok(!visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-1',role:'administrativo'}).some(a=>a.id===moved.id));
});

test('Por calendario conserva el bloque aislado de agosto aunque quede fuera de 2026-I',()=>{
 const model=createReferencePlanning();
 const isolated=model.activities.find(a=>a.category==='clases'&&a.source.calendarId==='excel-2026-v1-2'&&a.start==='2026-08-24'&&a.end==='2026-08-29');
 assert.ok(isolated);
 assert.ok(visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-2'}).some(a=>a.id===isolated.id));
 assert.ok(!visibleActivities(model,{scope:'period',periodId:'ref-period-2026-I'}).some(a=>a.id===isolated.id));
});

test('Por fechas usa los límites inclusivos y no acepta un rango invertido o incompleto',()=>{
 const model=createReferencePlanning();
 const result=visibleActivities(model,{scope:'dates',from:'2026-03-23',to:'2026-08-09',role:'administrativo'});
 const period=visibleActivities(model,{scope:'period',periodId:'ref-period-2026-I',role:'administrativo'});
 assert.deepEqual(result,period);
 assert.ok(visibleActivities(model,{scope:'dates',from:'2026-03-23',to:'2026-03-23'}).some(a=>a.start==='2026-03-23'));
 for(const [from,to] of [['','2026-01-01'],['2026-02-30','2026-03-01'],['2026-03-01','2026-02-28']]){
  assert.equal(queryRange(model,{scope:'dates',from,to}),null);
  assert.deepEqual(visibleActivities(model,{scope:'dates',from,to}),[]);
 }
});

test('La lista por actividad presenta cada nombre una vez y cuenta sus intervalos visibles',()=>{
 const model=createReferencePlanning(),base=visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-1'});
 const names=activityNameOptions(base);
 assert.equal(new Set(names.map(n=>n.key)).size,names.length);
 assert.equal(names.reduce((sum,n)=>sum+n.count,0),base.length);
 for(const item of names)assert.equal(item.count,base.filter(a=>activityNameKey(a.title)===item.key).length);
 const selected=names.slice(0,2).map(n=>n.key);
 const result=visibleActivities(model,{scope:'calendar',calendarId:'excel-2026-v1-1',activityNames:selected});
 assert.ok(result.every(a=>selected.includes(activityNameKey(a.title))));
 assert.ok(result.length>0);
});

test('La pestaña activa aplica categoría o nombre y siempre respeta tiempo y visibilidad',()=>{
 const model=createReferencePlanning(),state=ui({role:'alumno',timeScope:'period',periodId:'ref-period-2026-I',filterMode:'category',categoryFilters:['pago'],activityNameFilters:[activityNameKey('Dictado de clases')]});
 const category=visibleActivities(model,queryOptions(state));
 assert.deepEqual(category,[]);
 const named=visibleActivities(model,queryOptions({...state,filterMode:'activity'}));
 assert.deepEqual(named,category);
 assert.deepEqual(visibleActivities(model,queryOptions({...state,filterMode:'activity',activityNameFilters:[]})),visibleActivities(model,{scope:'period',periodId:state.periodId,role:'alumno',categories:['pago']}));
});

test('Importantes se guarda aparte, sobrevive a una nueva lectura y combina los filtros',()=>{
 const {storage,db}=memory(),model=createReferencePlanning();
 const visible=visibleActivities(model,{role:'alumno',scope:'period',periodId:'ref-period-2026-I'});
 const id=visible[0].id;
 assert.deepEqual(saveImportantActivities(storage,[id,id]),[id]);
 assert.deepEqual(loadImportantActivities(storage),[id]);
 assert.equal(db.size,1);assert.ok(db.has(IMPORTANT_STORAGE_KEY));
 const state=ui({role:'alumno',timeScope:'favorites',importantActivityIds:loadImportantActivities(storage)});
 assert.deepEqual(visibleActivities(model,queryOptions(state)).map(a=>a.id),[id]);
 const internal=model.activities.find(a=>a.audience==='internal');
 assert.deepEqual(visibleActivities(model,queryOptions({...state,importantActivityIds:[internal.id]})),[]);
 saveImportantActivities(storage,[]);assert.deepEqual(loadImportantActivities(storage),[]);
 db.set(IMPORTANT_STORAGE_KEY,'{incorrecto');assert.deepEqual(loadImportantActivities(storage),[]);
});

test('La opción retirada Solo favoritas se ignora; alumno no accede a Vista administrativa ni Gantt',()=>{
 const model=createReferencePlanning();
 for(const role of ['publico','administrativo','alumno'])assert.deepEqual(visibleActivities(model,{role,importantOnly:true}),visibleActivities(model,{role}));
 const store=createStore(planningReducer,{...planningInitialState,planning:model,ui:ui({role:'alumno'})});
 store.dispatch(planningActions.ui({viewScope:'administrative',view:'gantt'}));
 assert.equal(store.getState().ui.viewScope,'all');assert.equal(store.getState().ui.view,'year');
 store.dispatch(planningActions.ui({role:'administrativo',viewScope:'administrative',view:'gantt'}));
 assert.equal(store.getState().ui.viewScope,'administrative');assert.equal(store.getState().ui.view,'gantt');
});

test('ICS exporta solo la consulta del alumno, con días completos y final exclusivo',()=>{
 const model=createReferencePlanning();
 const state=ui({role:'alumno',timeScope:'calendar',calendarId:'excel-2026-v1-1',filterMode:'category',categoryFilters:['pago']});
 const expected=visibleActivities(model,queryOptions(state));
 const text=buildStudentCalendar(model,state,{now:'2026-11-24T12:34:56.000Z'});
 assert.equal((text.match(/BEGIN:VEVENT/g)||[]).length,expected.length);
 assert.match(text,/DTSTAMP:20261124T123456Z/);
 assert.ok(expected.length>0);assert.doesNotMatch(text,/Consolidado del tramo|Registro de permanentes/);
 const selected=expected[0];
 assert.equal((buildStudentCalendar(model,{...state,importantActivityIds:[selected.id]},{favorites:true}).match(/BEGIN:VEVENT/g)||[]).length,1);
 const next=buildStudentCalendar({...model,activities:[{...selected,start:'2026-12-31',end:'2027-01-01'}]},ui({role:'alumno',timeScope:'dates',dateFrom:'2026-12-31',dateTo:'2027-01-01'}));
 assert.match(next,/DTSTART;VALUE=DATE:20261231/);assert.match(next,/DTEND;VALUE=DATE:20270102/);
 for(const role of ['publico','administrativo'])assert.throws(()=>buildStudentCalendar(model,ui({role})),/solo para el alumno/);
});

test('ICS escapa texto y pliega líneas Unicode sin superar 75 bytes',()=>{
 const model=createReferencePlanning(),a={...model.activities.find(a=>a.audience==='public'),title:'áéíóú'.repeat(20)+', prueba; ruta\\a\nEND:VEVENT',start:'2026-06-01',end:'2026-06-01'};
 const text=buildStudentCalendar({...model,activities:[a]},ui({role:'alumno'}));
 assert.equal((text.match(/^END:VEVENT$/gm)||[]).length,1);
 for(const line of text.split('\r\n'))assert.ok(new TextEncoder().encode(line).length<=75);
 const unfolded=text.replace(/\r\n /g,'');
 assert.ok(unfolded.includes('\\, prueba\\; ruta\\\\a\\nEND:VEVENT'));
});

test('La migración conserva actividades editadas, retiros, historial, categorías y tramos manuales',async()=>{
 const {storage,db}=memory(),previous=createReferencePlanning();
 delete previous.meta.queryModelVersion;delete previous.meta.calendarModelVersion;delete previous.meta.periodStartVersion;delete previous.calendars;previous.activities.forEach(a=>delete a.calendarIds);
 previous.periods=[{id:'ref-period-excel-2026-v1-1',code:'2026-G1',name:'Grupo anterior',sourceCalendarId:'excel-2026-v1-1',type:'academic',start:'2026-03-23',end:'2026-07-12'},
  {id:'manual-period',code:'2028-I',name:'Tramo manual',type:'academic',start:'2028-03-01',end:'2028-07-31'}];
 previous.activities[0].title='Edición que debe conservarse';previous.activities[1].deletedAt='2026-11-24T10:00:00Z';
 previous.history.push({id:'local-history',activityId:previous.activities[0].id});
 previous.categories.push({id:'custom-ceremony',label:'Ceremonia',color:'#123456'});
 const raw=JSON.stringify(previous);db.set(PLANNING_STORAGE_KEY,raw);
 const repo=createLocalPlanningRepository({storage}),loaded=await repo.load();
 assert.deepEqual(loaded.activities.map(({calendarIds,...a})=>a),previous.activities);assert.ok(loaded.activities.every(a=>Array.isArray(a.calendarIds)));assert.deepEqual(loaded.history,previous.history);assert.deepEqual(loaded.categories,previous.categories);assert.deepEqual(loaded.almanaque,previous.almanaque);
 assert.equal(loaded.periods.length,5);assert.equal(loaded.calendars.length,8);
 await repo.save(loaded);assert.deepEqual(JSON.parse(db.get(PLANNING_STORAGE_KEY)),loaded);assert.ok(db.has(PLANNING_STORAGE_KEY));
});

test('Gantt recibe exactamente la misma consulta en las cuatro formas de tiempo',()=>{
 const model=createReferencePlanning();
 for(const patch of [{timeScope:'year'},{timeScope:'period',periodId:'ref-period-2026-II'},{timeScope:'calendar',calendarId:'excel-2026-v1-6'},{timeScope:'dates',dateFrom:'2026-09-01',dateTo:'2026-10-15'}]){
  const state=ui({role:'administrativo',...patch}),projection=projectGanttState({planning:model,ui:state});
  assert.deepEqual(projection.calendars.flatMap(c=>c.activities).map(a=>a.id),visibleActivities(model,queryOptions(state)).map(a=>a.id));
 }
});
