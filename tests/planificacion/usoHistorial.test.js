import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createReferencePlanning,visibleActivities,queryRange,validateActivity} from '../../src/planning/domain.js';
import {visibleCalendars} from '../../src/planning/access.js';
import {prepareQueryModel} from '../../src/planning/queryModel.js';
import {timeControls,calendarControls} from '../../src/planning/queryControls.js';
import {visibleVocabulary,activityGroups} from '../../src/planning/presentation.js';
import {historyContent} from '../../src/planning/historyPanel.js';
import {activityCategories} from '../../src/domain/activityCategories.js';

const payload=(patch={})=>({title:'Ensayo de uso',start:'2026-06-01',end:'2026-06-03',category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[],...patch});
async function fixture(){
 const db=new Map();let fail=false,id=0;
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');db.set(k,v);}};
 const repository=createLocalPlanningRepository({storage,key:'uso-historial'});
 const store=createStore(planningReducer,{...planningInitialState,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`uso-${++id}`,now:()=>new Date(Date.UTC(2026,10,24,12,0,id)).toISOString()});
 await service.initialize();return {service,store,repository,failSave:()=>{fail=true;},model:()=>store.getState().planning};
}

test('El historial audita los cinco tipos, conserva instantáneas y se recupera del navegador',async()=>{
 const f=await fixture(),s=f.service;
 await s.saveActivity(payload());
 await s.createPeriod({code:'2028-I',name:'Ensayo tramo',type:'academic',start:'2028-01-01',end:'2028-06-30'});
 await s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Ensayo calendario',type:'academic',activityIds:[f.model().activities.at(-1).id]});
 await s.addArea({name:'Ensayo área',directionId:'direccion-1'});
 await s.addCategory({name:'Ensayo categoría',color:'#123456'});
 const history=s.getHistory();
 assert.deepEqual(history.map(e=>e.entityType),['category','area','calendar','period','activity']);
 assert.ok(history.every(e=>e.operation==='creación'&&e.before===null&&e.after&&e.entityName&&Number.isFinite(Date.parse(e.at))&&!Object.hasOwn(e,'undo')));
 assert.deepEqual((await f.repository.load()).history,f.model().history);
 const markup=historyContent(history);
 for(const text of ['Creación','Actividad','Calendario','Área','Categoría'])assert.ok(markup.includes(text));
 assert.doesNotMatch(markup,/Ensayo tramo/); // Los registros internos se conservan sin mostrar tramos.
 assert.ok(history[0].at>history.at(-1).at);
});

test('Historial conserva todos los cambios de cada elemento sin una pila de acciones',async()=>{
 const f=await fixture(),s=f.service;await s.saveActivity(payload());const original=f.model().activities.at(-1);
 await s.saveActivity({...original,title:'Nombre modificado'});await s.addArea({name:'Cambio independiente',directionId:'direccion-1'});
 const before=structuredClone(f.model()),entries=s.getHistory(original.id);assert.equal(entries.length,2);assert.ok(entries.every(e=>!Object.hasOwn(e,'undo')));assert.equal(s.undoChange,undefined);assert.deepEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
});

test('Retirar conserva la actividad y registra antes y despues para consulta',async()=>{
 const f=await fixture(),original=structuredClone(f.model().activities[0]);await f.service.deleteActivity(original.id);
 const entry=f.model().history.at(-1),retired=f.model().activities.find(a=>a.id===original.id);assert.ok(retired.deletedAt);assert.deepEqual(entry.before,original);assert.deepEqual(entry.after,retired);assert.equal(entry.operation,'retiro');assert.deepEqual((await f.repository.load()).activities.find(a=>a.id===original.id),retired);assert.equal(f.service.undoChange,undefined);
});

test('Registrar otra actividad tras el retiro no modifica el registro retirado ni su constancia',async()=>{
 const f=await fixture();await f.service.saveActivity(payload());const a=f.model().activities.at(-1);await f.service.deleteActivity(a.id);const before=structuredClone(f.model().activities.find(x=>x.id===a.id)),entry=structuredClone(f.model().history.at(-1));
 await f.service.saveActivity(payload());assert.notEqual(f.model().activities.at(-1).id,a.id);assert.deepEqual(f.model().activities.find(x=>x.id===a.id),before);assert.deepEqual(f.model().history.find(e=>e.id===entry.id),entry);assert.deepEqual(await f.repository.load(),f.model());
});

test('Areas, personas y categorias se conservan en las constancias de actividades retiradas',async()=>{
 const f=await fixture(),s=f.service;await s.addArea({name:'Area dependencia',directionId:'direccion-1'});const area=f.model().areas.at(-1);await s.addCategory({name:'Categoria dependencia',color:'#123456'});const category=f.model().categories.at(-1);
 await s.saveActivity(payload({category:category.id,responsibleAreaId:area.id,responsiblePersonId:'persona-'+area.id+'-A'}));const activity=f.model().activities.at(-1);await s.deleteActivity(activity.id);
 assert.ok(f.model().areas.some(a=>a.id===area.id));assert.ok(f.model().categories.some(c=>c.id===category.id));assert.equal(s.getHistory(activity.id)[0].before.responsibleAreaId,area.id);assert.equal(s.undoChange,undefined);
});

test('Crear periodos y calendarios queda auditado sin modificar las actividades',async()=>{
 const f=await fixture(),activities=structuredClone(f.model().activities);await f.service.createPeriod({code:'2028-I',name:'Temporal',start:'2028-01-01',end:'2028-03-01'});await f.service.createCalendar({group:'Ingresantes',name:'Temporal',type:'academic',start:'2026-01-01',end:'2026-12-31'});
 assert.equal(f.model().periods.length,5);assert.equal(f.model().calendars.length,9);assert.deepEqual(f.model().activities,activities);assert.deepEqual(f.service.getHistory().map(e=>e.entityType),['calendar','period']);
});

test('Un fallo de escritura de actividad conserva estado e historial anteriores',async()=>{
 const f=await fixture();await f.service.saveActivity(payload());const before=f.model(),a=before.activities.at(-1);f.failSave();await assert.rejects(f.service.saveActivity({...a,title:'Cambio fallido'}),/Cuota llena/);assert.strictEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
});

test('Alumno y público no pueden consultar historial ni crear calendarios sin acciones de historial',async()=>{
 const f=await fixture();await f.service.saveActivity(payload());const change=f.model().history.at(-1).id;
 for(const role of ['alumno','publico']){
  f.store.dispatch(planningActions.ui({role}));
  assert.throws(()=>f.service.getHistory(),/de consulta/);
  assert.equal(f.service.undoChange,undefined);
  await assert.rejects(f.service.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Prohibido',type:'academic',activityIds:[]}),/de consulta/);
 }
});

test('El calendario se crea vacío y consulta sus asignaciones; académico público, administrativo con internas',async()=>{
 const f=await fixture(),s=f.service,chosen=f.model().activities.filter(a=>['registro','pago'].includes(a.category)).sort((a,b)=>a.category.localeCompare(b.category)).filter((a,i,all)=>i<4||i>=all.length-4);
 assert.ok(chosen.some(a=>a.audience==='internal'));assert.ok(chosen.some(a=>a.audience==='public'));
 const ids=chosen.map(a=>a.id);
 await s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Selección académica',type:'academic',activityIds:ids});const academic=f.model().calendars.at(-1);
 await s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Selección administrativa',type:'administrative',activityIds:ids});const admin=f.model().calendars.at(-1);
 assert.deepEqual(academic.activityIds,[]);assert.deepEqual(admin.activityIds,[]);
 assert.deepEqual(visibleActivities(f.model(),{scope:'calendar',calendarId:academic.id}),[]);
 await s.publishCalendar(academic.id);
 for(const a of chosen)await s.saveActivity({...a,calendarIds:[...a.calendarIds,academic.id,admin.id]});
 for(const role of ['publico','alumno','administrativo']){
  assert.deepEqual(new Set(visibleActivities(f.model(),{scope:'calendar',calendarId:academic.id,role}).map(a=>a.id)),new Set(chosen.filter(a=>role==='administrativo'||a.audience==='public').map(a=>a.id)));
  assert.equal(visibleCalendars(f.model(),role).some(c=>c.id===admin.id),role==='administrativo');
  assert.equal(visibleActivities(f.model(),{scope:'calendar',calendarId:admin.id,role}).length,role==='administrativo'?ids.length:0);
  if(role!=='administrativo')assert.equal(queryRange(f.model(),{scope:'calendar',calendarId:admin.id,role}),null);
 }
 await s.saveActivity(payload({title:'Posterior a la selección'}));
 assert.ok(!visibleActivities(f.model(),{scope:'calendar',calendarId:academic.id}).some(a=>a.title==='Posterior a la selección'));
 const restored=await f.repository.load();assert.deepEqual(restored.calendars.at(-1),admin);
});

test('Crear calendario rechaza nombres duplicados normalizados y conserva una consulta vacía',async()=>{
 const f=await fixture(),s=f.service;
 await s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Selección Única',type:'academic',activityIds:[],start:'2026-06-01',end:'2026-06-30'});
 await assert.rejects(s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'  SELECCION   unica ',type:'administrative',activityIds:[]}),/mismo nombre|ese nombre/);
 await assert.rejects(s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Ingresantes MARZO 2026',type:'academic',activityIds:[]}),/ese nombre/);
 const c=f.model().calendars.at(-1);
 assert.deepEqual(queryRange(f.model(),{scope:'calendar',calendarId:c.id,role:'administrativo'}),{start:'2026-06-01',end:'2026-06-30'});
 assert.deepEqual(visibleActivities(f.model(),{scope:'calendar',calendarId:c.id}),[]);
 await assert.rejects(s.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Inválido',type:'otro',activityIds:[]}),/tipo/);
 await assert.rejects(s.createCalendar({group:'Ingresantes',name:'Inválido',type:'academic',start:'2026-06-30',end:'2026-06-01'}),/anterior/);
});

test('Migrar etiquetas y tipos conserva las actividades, su origen y el historial local anterior',()=>{
 const model=createReferencePlanning(),activities=structuredClone(model.activities);
 delete model.meta.calendarModelVersion;
 model.calendars.forEach(c=>{delete c.type;delete c.group;c.name='Nombre anterior';});
 const before=structuredClone(model.activities[0]);
 model.history=[{id:'legacy',activityId:before.id,operation:'actualización',at:'2026-01-01T12:00:00Z',before,after:before}];
 const migrated=prepareQueryModel(model);
 assert.deepEqual(migrated.activities,activities);assert.deepEqual(migrated.history,model.history);
 assert.equal(migrated.calendars[0].name,'Regulares 2026');assert.ok(migrated.calendars.every(c=>c.type==='academic'&&c.group));
 const block=migrated.activities.find(a=>a.source.calendarId==='excel-2026-v1-6');
 assert.ok(block.title);
 assert.deepEqual(activityGroups(block),['Titulación 2025 · Turismo']);
 assert.ok(block.source.origins.some(o=>o.calendarTitle==='PES 2025 GOT'));
});

test('Constancias anteriores completas o incompletas se consultan sin habilitar acciones',async()=>{
 const f=await fixture(),model=structuredClone(f.model()),before=structuredClone(model.activities[0]);model.activities[0].title='Cambio anterior';model.history=[{id:'legacy',activityId:before.id,operation:'actualización',before,after:structuredClone(model.activities[0])},{id:'incomplete',activityId:'otro',operation:'actualización'}];
 f.store.dispatch(planningActions.replace(model));const entries=f.service.getHistory();assert.equal(entries.length,2);assert.ok(entries.every(e=>!Object.hasOwn(e,'undo')));assert.doesNotMatch(historyContent(entries),/data-undo|deshacer/);assert.equal(f.model().activities[0].title,'Cambio anterior');
});

test('El selector agrupa los nombres claros y oculta calendarios administrativos en roles de consulta',async()=>{
 const f=await fixture();await f.service.createCalendar({group:'Ingresantes',start:'2026-01-01',end:'2027-12-31',name:'Reservado',type:'administrative',activityIds:[],start:'2026-01-01',end:'2026-12-31'});
 for(const role of ['publico','alumno','administrativo']){
  const markup=calendarControls(f.model(),{...planningInitialState.ui,role,timeScope:'calendar'});
  for(const label of ['Ingresantes','Regulares','Titulación'])assert.ok(markup.includes(`data-calendar-filter-group="${label}"`));
  assert.equal(markup.includes('Reservado'),role==='administrativo');
  assert.match(markup,/data-calendar-choice/);
  assert.doesNotMatch(markup,/PES 2025|REG MARZO|ING MARZO/);
 }
 const legacy=timeControls(f.model(),{...planningInitialState.ui,role:'administrativo',timeScope:'period'});
 assert.doesNotMatch(legacy,/Por tramo|data-select-period|Tramo: todo/);assert.match(legacy,/planning-year-nav/);
});
