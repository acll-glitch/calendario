import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {createAnnualCalendar,monthAfter,monthCount} from '../src/domain/periodDefinitions.js';
import {activityPeriodKeys} from '../src/domain/periodGrouping.js';
import {selectVisibleActivities} from '../src/state/selectors.js';
import {createLocalPeriodRepository} from '../src/repositories/localPeriodRepository.js';
import {createCalendarService} from '../src/services/calendarService.js';
import {createExportService} from '../src/services/exportService.js';
import {prepareBackup} from '../src/domain/backupImport.js';

const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const calendar={id:'base',title:'Calendario institucional',group:'Pregrado',start:'2026-10-01',weeks:16,activities:[
 {id:'a',title:'Preparar matrícula',category:'matricula',start:'2026-10-24',end:'2026-10-24',periodId:'2026-III',areaIds:['marketing','gestion']},
 {id:'b',title:'Pago de febrero',category:'pago',start:'2027-02-03',end:'2027-02-03',periodId:'2026-III',areaIds:['administracion']},
 {id:'c',title:'Evaluación',category:'evaluacion',start:'2026-11-03',end:'2026-11-03',periodId:'2026-II',areaIds:['gestion']}
]};
function create(){const store=createStore(reducer,initialState);store.dispatch(actions.hydrate([calendar]));return store;}

test('V8: el modo TODOS permite consultar pero nunca editar, incluso desde el servicio',()=>{
 const store=create(),service=createCalendarService({store,repository:{load:()=>[],save:()=>{}},sampleFactory:()=>[]});
 const before=store.getState().calendars;
 store.dispatch(actions.upsertActivity('base',{...calendar.activities[0],title:'No permitido'}));
 assert.equal(store.getState().calendars,before);
 assert.throws(()=>service.saveActivity('base',calendar.activities[0]),/exclusivamente de consulta/);
 assert.throws(()=>service.createAnnualCalendar({title:'Demo',group:'Institucional',studyLevel:'pregrado',startMonth:'2026-01'}),/exclusivamente de consulta/);
 assert.equal(store.getState().ui.area,'todos');
});

test('V8: una misma actividad aparece en dos áreas, pero los eventos de otras quedan fuera',()=>{
 const store=create();store.dispatch(actions.setArea('marketing'));
 assert.deepEqual(selectVisibleActivities(store.getState()).map(a=>a.id),['a']);
 store.dispatch(actions.setArea('gestion'));store.dispatch(actions.selectPeriods(['2026-II','2026-III']));assert.deepEqual(selectVisibleActivities(store.getState()).map(a=>a.id),['a','c']);
 store.dispatch(actions.setArea('administracion'));assert.deepEqual(selectVisibleActivities(store.getState()).map(a=>a.id),['b']);
 store.dispatch(actions.setArea('todos'));store.dispatch(actions.selectPeriods(['2026-II','2026-III']));assert.equal(selectVisibleActivities(store.getState()).length,3);
});

test('V8: actividad queda en su periodo explícito aunque su fecha esté en otro año',()=>{
 assert.deepEqual(activityPeriodKeys(calendar,calendar.activities[1]),['2026-III']);
 const store=create();store.dispatch(actions.selectPeriods(['2026-III']));
 assert.deepEqual(selectVisibleActivities(store.getState()).map(a=>a.id),['a','b']);
 store.dispatch(actions.selectPeriods(['2026-II']));
 assert.deepEqual(selectVisibleActivities(store.getState()).map(a=>a.id),['c']);
});

test('V8: crear calendario en año natural y personalización produce exactamente 12 meses y cero fechas falsas',()=>{
 const factory=()=>`cal-${Math.random().toString(36).slice(2)}`;
 const greg=createAnnualCalendar({title:'Año 2027',group:'General',studyLevel:'pregrado',startMonth:'2027-07',format:'natural'},factory);
 const custom=createAnnualCalendar({title:'Octubre',group:'General',studyLevel:'pregrado',startMonth:'2026-10',format:'personalizado'},factory);
 assert.equal(greg.startMonth,'2027-01');assert.equal(greg.endMonth,'2027-12');
 assert.equal(custom.startMonth,'2026-10');assert.equal(custom.endMonth,'2027-09');
 assert.equal(monthCount(custom.startMonth,custom.endMonth),12);
 assert.deepEqual(greg.activities,[]);assert.deepEqual(custom.activities,[]);
 assert.equal(monthAfter('2026-12',2),'2027-02');
});

test('V8: periodo abarca meses pero no reescribe fechas al ampliarlo',()=>{
 const store=create();const p={id:'2027-I',title:'Periodo 2027-I',studyLevel:'pregrado',startMonth:'2027-01',endMonth:'2027-03'};
 store.dispatch(actions.setArea('gestion'));
 store.dispatch(actions.addPeriodDefinition(p));assert.equal(store.getState().periodDefinitions.length,1);
 const data=store.getState().calendars;
 store.dispatch(actions.extendPeriod('2027-I','2027-05'));
 assert.equal(store.getState().periodDefinitions[0].endMonth,'2027-05');
 assert.equal(store.getState().calendars,data);
 store.dispatch(actions.setArea('todos'));store.dispatch(actions.extendPeriod('2027-I','2027-06'));
 assert.equal(store.getState().periodDefinitions[0].endMonth,'2027-05');
});

test('V8: los periodos pueden guardarse y recuperar el mismo rango de meses',()=>{
 const repo=createLocalPeriodRepository({storage:storage(),key:'test'});
 const period={id:'2027-I',title:'Periodo nuevo',studyLevel:'pregrado',startMonth:'2026-10',endMonth:'2027-02'};
 repo.save([period]);assert.deepEqual(repo.load(),[period]);
 assert.throws(()=>repo.save([{...period,endMonth:'2026-08'}]),/meses válidos/);
});

test('V8: respaldos de versión 3 preservan periodos, áreas y actividades compartidas',()=>{
 let text;const svc=createExportService({download:data=>text=data});
 const periods=[{id:'2027-I',title:'2027-I',studyLevel:'pregrado',startMonth:'2027-01',endMonth:'2027-06'}];
 const areas=[{id:'biblioteca',name:'Biblioteca',theme:'#426b91',description:'Área añadida'}];
 svc.backup([calendar],[],periods,areas);
 const parsed=prepareBackup(text);
 assert.equal(JSON.parse(text).version,3);assert.deepEqual(parsed.periodDefinitions,periods);
 assert.deepEqual(parsed.customAreas,areas);assert.deepEqual(parsed.calendars[0].activities[0].areaIds,['marketing','gestion']);
 assert.throws(()=>prepareBackup(JSON.stringify({...JSON.parse(text),periodDefinitions:[{...periods[0],endMonth:'2026-12'}]})),/meses válidos/);
});

test('V8: solo puede editar actividades asignadas a su área',()=>{
 const store=create(),service=createCalendarService({store,repository:{load:()=>[],save:()=>{}},sampleFactory:()=>[]});
 store.dispatch(actions.setArea('marketing'));
 assert.throws(()=>service.saveActivity('base',{...calendar.activities[1],title:'Alteración'}),/no está asignada/);
 service.saveActivity('base',{...calendar.activities[0],title:'Cambio propio'});
 assert.equal(store.getState().calendars[0].activities.find(a=>a.id==='a').title,'Cambio propio');
 store.dispatch(actions.setArea('todos'));
 assert.throws(()=>service.removeActivity('base','a'),/exclusivamente de consulta/);
});
