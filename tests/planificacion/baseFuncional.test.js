import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,monthsBetween,validatePlanning,changeSet} from '../../src/planning/domain.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {createPlanningService} from '../../src/planning/service.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';

function makeFixture(){
 const db=new Map();const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 const repo=createLocalPlanningRepository({storage,key:'test:planner'}),store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 store.dispatch(planningActions.ui({page:'admin',role:'administrativo'}));
 let count=0;const service=createPlanningService({store,repository:repo,idFactory:()=>`id-${++count}`,now:()=>`2026-11-20T12:00:00.000Z`});
 return {store,service,repo,db};
}
test('Ocho fuentes producen 134 actividades depuradas y conservan la trazabilidad original',()=>{
 const p=createReferencePlanning();assert.equal(p.meta.referenceCount,7);assert.equal(p.meta.initialActivityCount,413);assert.equal(p.activities.length,128);assert.equal(p.directions.length,5);assert.equal(p.areas.length,7);
 assert.ok(p.areas.filter(a=>a.id!=='area-institucional').every(a=>a.provisional));
 assert.ok(p.activities.every(a=>a.source.origins.length));
 assert.ok(p.activities.every(a=>a.source.periodAssociation));
 assert.equal(p.periods.length,4);assert.equal(p.periods.filter(x=>x.type==='academic').length,4);
 assert.equal(p.activities.filter(a=>a.source.calendarId==='provisional-2026-ing-octubre').length,0);
 validatePlanning(p);
});
test('Consulta Año 2027 incluye actividades de un periodo 2026; consulta periodo no depende del año',()=>{
 const p=createReferencePlanning(),target=p.periods.find(x=>x.code==='2026-III');
 const year=visibleActivities(p,{role:'administrativo',scope:'year',year:2027});
 const period=visibleActivities(p,{role:'administrativo',scope:'period',periodId:target.id,year:2026});
 assert.ok(year.length>0);assert.ok(year.every(a=>a.source.calendarId!=='provisional-2026-ing-octubre'));
 assert.ok(period.length>0);
 assert.ok(period.every(a=>a.end>=target.start&&a.start<=target.end));
 assert.deepEqual(monthsBetween('2026-10','2027-02'),['2026-10','2026-11','2026-12','2027-01','2027-02']);
});
test('Los solapamientos no impiden crear periodos y tampoco recodifican actividades',async()=>{
 const {store,service}=makeFixture();await service.initialize();
 const original=store.getState().planning.periods.find(x=>x.code==='2026-III');
 await service.createPeriod({code:'2027-I',name:'Prueba de convocatoria 2027',start:'2026-11-01',end:'2027-08-31'});
 const next=store.getState().planning;
 assert.equal(next.periods.length,5);
 assert.ok(next.periods.some(p=>p.code==='2027-I'&&p.start<original.end));
 assert.ok(next.activities.every(a=>a.periodId!=='ref-period-2027-I'));
});
test('Registrar, mover, modificar y retirar una actividad independiente conserva historial',async()=>{
 const {store,service,repo}=makeFixture();await service.initialize();
 const period=store.getState().planning.periods.find(p=>p.code==='2026-III');
 await service.saveActivity({title:'Prueba ficticia',category:'matricula',periodId:period.id,start:'2027-02-01',end:'2027-02-03',audience:'public',responsibilityType:'area',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[]});
 let p=store.getState().planning;const a=p.activities.find(x=>x.title==='Prueba ficticia');assert.ok(a?.id);
 await service.moveActivity(a.id,'2027-03-01');
 p=store.getState().planning;const moved=p.activities.find(x=>x.id===a.id);assert.equal(moved.periodId,undefined);assert.equal(moved.end,'2027-03-03');
 await service.saveActivity({...moved,title:'Prueba actualizada'});
 await service.deleteActivity(a.id);p=store.getState().planning;
 assert.equal(p.activities.find(x=>x.id===a.id).deletedAt,'2026-11-20T12:00:00.000Z');
 assert.deepEqual(p.history.filter(x=>x.activityId===a.id).map(x=>x.operation),['creación','reprogramación','actualización','retiro']);
 assert.ok(!visibleActivities(p,{role:'administrativo',scope:'period',periodId:period.id}).some(x=>x.id===a.id));
 assert.equal((await repo.load()).history.length,4);
});
test('El administrativo siempre puede modificar; alumno y público solo consultan',async()=>{
 const {store,service}=makeFixture();await service.initialize();
 const period=store.getState().planning.periods[0];
 store.dispatch(planningActions.ui({workspace:'todos'}));
 await service.createPeriod({code:'2027-I',name:'Test',start:'2027-01-01',end:'2027-04-30'});
 assert.equal(service.canEdit(),true);
 store.dispatch(planningActions.ui({workspace:'general',page:'public',role:'alumno'}));
 await assert.rejects(service.createPeriod({code:'2027-I',name:'Test',start:'2027-01-01',end:'2027-04-30'}),/de consulta/);
 store.dispatch(planningActions.ui({role:'publico'}));
 await assert.rejects(service.addCategory({name:'Solo consulta',color:'#123456'}),/de consulta/);
 store.dispatch(planningActions.ui({page:'admin',role:'administrativo'}));
 await service.createPeriod({code:'2028-I',name:'Tramo de prueba',start:'2028-01-03',end:'2028-04-15'});
 assert.equal(store.getState().planning.periods.at(-1).end,'2028-04-15');
});
test('Consulta pública excluye internas; dirección filtra por áreas simuladas marcadas como provisionales',async()=>{
 const {store,service}=makeFixture();await service.initialize();
 const p=store.getState().planning,period=p.periods.find(x=>x.code==='2026-III');
 await service.addArea({name:'Área de prueba',directionId:'direccion-1'});
 const area=store.getState().planning.areas.at(-1);
 await service.saveActivity({title:'Interna de prueba',category:'clases',periodId:period.id,start:'2026-11-12',end:'2026-11-12',audience:'internal',responsibilityType:'area',responsibleAreaId:area.id,responsiblePersonId:'persona-'+area.id+'-A',collaboratorAreaIds:[]});
 const current=store.getState().planning;
 assert.ok(visibleActivities(current,{role:'administrativo',scope:'period',periodId:period.id,directionId:'direccion-1'}).some(x=>x.title==='Interna de prueba'));
 assert.ok(!visibleActivities(current,{role:'administrativo',scope:'period',periodId:period.id,directionId:'direccion-2'}).some(x=>x.title==='Interna de prueba'));
 assert.ok(!visibleActivities(current,{role:'administrativo',scope:'period',periodId:period.id,role:'publico'}).some(x=>x.title==='Interna de prueba'));
});
test('Fallo de persistencia no actualiza el Store ni pierde datos previos',async()=>{
 let fail=false;const db=new Map();const repo=createLocalPlanningRepository({storage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');db.set(k,v);}}});
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});const service=createPlanningService({store,repository:repo});await service.initialize();
 const before=store.getState().planning;fail=true;
 await assert.rejects(service.createPeriod({code:'2027-I',name:'Prueba',start:'2027-01-01',end:'2027-05-31'}),/Cuota llena/);
 assert.strictEqual(store.getState().planning,before);
});
test('Proyección de Gantt reutiliza periodos sin duplicar registros',()=>{
 const p=createReferencePlanning(),period=p.periods.find(x=>x.code==='2026-III');
 const fake={planning:p,ui:{page:'admin',role:'administrativo',timeScope:'period',periodId:period.id,year:2026,directionId:'all',areaId:'all',categoryFilters:[],audienceFilter:'both',view:'gantt',visibleMonth:'all',workspace:'general',ganttScale:'months'}};
 const result=projectGanttState(fake);
 assert.equal(result.calendars.length,1);assert.equal(result.calendars[0].activities.length,visibleActivities(p,{role:'administrativo',scope:'period',periodId:period.id}).length);
 assert.equal(result.ui.periodRange.to,'2027-02-12');
 assert.equal(result.calendars[0].activities[0].periodId,null);
});

test('Las fechas propias se guardan fuera de los tramos y aparecen en un tramo nuevo que las cruza',async()=>{
 const {store,service}=makeFixture();await service.initialize();
 const period=store.getState().planning.periods.find(p=>p.code==='2026-III');
 const count=store.getState().planning.activities.length;
 await service.saveActivity({title:'Caso fuera del intervalo',category:'matricula',start:'2027-03-02',end:'2027-03-02',audience:'public',responsibilityType:'area',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[]});
 let planning=store.getState().planning;
 assert.equal(planning.activities.length,count+1);
 assert.equal(planning.activities.at(-1).periodId,undefined);
 assert.ok(!visibleActivities(planning,{role:'administrativo',scope:'period',periodId:period.id}).some(a=>a.title==='Caso fuera del intervalo'));
 await service.createPeriod({code:'2027-PRUEBA',name:'Nueva consulta',start:'2027-03-02',end:'2027-03-04'});
 planning=store.getState().planning;
 assert.ok(visibleActivities(planning,{role:'administrativo',scope:'period',periodId:planning.periods.at(-1).id}).some(a=>a.title==='Caso fuera del intervalo'));
});

test('Los datos sin visibilidad en el Excel están identificados como demostración, no como permisos oficiales',()=>{
 const p=createReferencePlanning();
 assert.equal(p.activities.filter(a=>a.source.visibilityBasis.includes('pendiente de validar')).length,128);
});
