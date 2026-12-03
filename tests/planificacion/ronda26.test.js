import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import dataset from '../../src/data/calendarios-2026.json' with {type:'json'};
import {unionCalendars,recordKey} from '../../scripts/union-calendars.mjs';
import {createSourceCalendars} from '../../src/data/calendarData.js';
import {createReferencePlanning,validateActivity,validatePlanning,visibleActivities} from '../../src/planning/domain.js';
import {referenceArea} from '../../src/planning/demoAssignments.js';
import {activityDefaults} from '../../src/planning/activityFormContext.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {categoryRecords} from '../../src/planning/categoryManagement.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';

const record=(start='2026-04-01',patch={})=>({id:'local',title:'Dictado de clases',category:'clases',start,end:start,source:{sheet:'Misma hoja',cells:['B7'],method:'calendar-style'},...patch});
const input=(file,records)=>({dataset:{file,sha256:file,calendars:[{id:'calendar',title:'Misma hoja',activities:records,source:{sheet:'Misma hoja',notes:[],legend:[]}}]},reports:[]});

test('R26 unión exacta conserva ambas procedencias y no fusiona fechas o categorías diferentes',()=>{
 const result=unionCalendars([input('V1',[record()]),input('v1.1',[record(),record('2026-04-02'),record(undefined,{category:'registro'})])]);
 assert.equal(result.calendars[0].activities.length,3);
 const shared=result.calendars[0].activities.find(a=>a.start==='2026-04-01'&&a.category==='clases');
 assert.deepEqual(shared.source.origins.map(o=>[o.file,o.sheet,o.cells]),[['V1','Misma hoja',['B7']],['v1.1','Misma hoja',['B7']]]);
 assert.deepEqual(result.audit.sheets.map(({read,repeated,unique})=>[read,repeated,unique]),[[1,0,1],[3,1,2]]);
 assert.equal(result.audit.conflicts.length,1);
 assert.deepEqual(result.audit.conflicts[0].versions.map(v=>v.dates.map(d=>d.start)),[['2026-04-01'],['2026-04-01','2026-04-02']]);
 assert.equal(JSON.stringify(result),JSON.stringify(unionCalendars([input('V1',[record()]),input('v1.1',[record(),record('2026-04-02'),record(undefined,{category:'registro'})])])));
});

test('R26 JSON contiene las 13 hojas visibles, octubre real, leyendas, pagos y dos hashes',()=>{
 assert.deepEqual(dataset.sources.map(s=>s.visibleSheets.length),[7,6]);
 for(const source of dataset.sources){assert.match(source.file,/\.xlsx$/);assert.match(source.sha256,/^[a-f0-9]{64}$/);assert.ok(source.hiddenSheets.every(s=>s.state!=='visible'));}
 const calendars=createSourceCalendars(),keys=calendars.flatMap(c=>c.activities.map(a=>recordKey(c,a)));
 assert.equal(calendars.length,8);assert.equal(keys.length,522);assert.equal(new Set(keys).size,522);
 assert.ok(calendars.find(c=>c.id==='excel-2026-v11-octubre').activities.every(a=>a.source.origins.every(o=>o.file===dataset.sources[1].file)));
 const admission=calendars.find(c=>c.id==='excel-2026-v1-0');assert.equal(admission.activities.length,26);assert.ok(admission.activities.every(a=>a.source.origins.length===2));
 const pes=calendars.find(c=>c.id==='excel-2026-v1-5'),got=calendars.find(c=>c.id==='excel-2026-v1-6');
 assert.ok(pes.activities.some(a=>a.source.origins.some(o=>o.section==='Todos menos GOT')));
 assert.ok(got.activities.some(a=>a.title==='Sesión de clase'&&a.category==='clases'&&a.source.origins.some(o=>o.section==='Guía Oficial de Turismo')));
 for(const [start,end,cells] of [['2026-07-01','2026-07-02',['W57']],['2026-07-08','2026-07-09',['X57','Y57','Z57']]]){
  const esp=got.activities.find(a=>a.title.startsWith('Pago ESP')&&a.start===start&&a.end===end);assert.ok(esp);assert.ok(cells.every(cell=>esp.source.origins.some(origin=>origin.cells.includes(cell))));
 }
 const october=calendars.find(c=>c.id==='excel-2026-v11-octubre');
 assert.equal(october.source.paymentTables.length,6);assert.ok(october.source.paymentTables.every(row=>row.value===''&&row.dates.length===0));
 for(const calendar of calendars){assert.ok(calendar.source.legend.length);assert.ok(Array.isArray(calendar.source.paymentTables));for(const a of calendar.activities)for(const origin of a.source.origins){assert.ok(origin.file&&origin.sheet&&origin.cells.length);assert.ok(origin.cells.every(c=>/^[A-Z]+\d+$/.test(c)));}}
 assert.ok(dataset.audit.conflicts.some(c=>c.calendarId==='excel-2026-v1-1'&&c.title==='Cuota 1 · 2026-II'));
 // R29: la tabla de v1.1 rotulada «2026-I» trae fechas de 2026-II; se importa como 2026-II y queda solo el choque real 22/08 vs 29/08.
 assert.ok(dataset.calendars.flatMap(c=>c.notes||c.source?.notes||[]).concat(JSON.stringify(dataset)).some(n=>String(n).includes('se importa como 2026-II')));
});

test('R26 no se pierde ningún registro al excluir únicamente los que carecen de área y separar feriados',()=>{
 const sources=createSourceCalendars(),before=structuredClone(sources),p=createReferencePlanning(sources);
 const raw=sources.flatMap(c=>c.activities),excluded=raw.filter(a=>a.category!=='feriado'&&!referenceArea(a)),holidays=raw.filter(a=>a.category==='feriado');
 assert.equal(excluded.length,28);assert.equal(holidays.length,108);assert.equal(p.activities.length,386);
 assert.equal(excluded.length+holidays.length+p.activities.length,522);
 for(const c of sources)for(const a of c.activities){const found=p.activities.filter(x=>x.source.calendarId===c.id&&x.source.originalActivityId===a.id);assert.equal(found.length,a.category!=='feriado'&&referenceArea(a)?1:0);if(found.length){assert.equal(found[0].start,a.start);assert.equal(found[0].end,a.end);}}
 assert.ok(p.activities.every(a=>a.responsibleAreaId&&a.responsiblePersonId));assert.deepEqual(sources,before);assert.deepEqual(p.history,[]);
 assert.ok(!p.activities.some(a=>a.category==='sin_clasificar'));validatePlanning(p);
 assert.ok(categoryRecords(p).every(c=>c.active));assert.ok(!categoryRecords(p).some(c=>c.id==='sin_clasificar'));
});

test('R26 no existe Institucional, ni respaldo u opción de filtro; sin selección se consulta todo',async()=>{
 const p=createReferencePlanning();assert.equal(p.areas.length,6);assert.equal(p.people.length,18);
 assert.ok(p.areas.every(a=>a.name!=='Institucional'&&a.id!=='area-institucional'));
 assert.ok(p.activities.every(a=>!a.classification?.requiresInstitutionalValidation));
 assert.doesNotMatch(organizationTree(p,{organizationAreaIds:[]}),/Institucional|sin área/);
 assert.deepEqual(visibleActivities(p,{role:'administrativo',areaIds:[]}),visibleActivities(p,{role:'administrativo'}));
 await assert.rejects(readFile(new URL('../../src/planning/institutionalArea.js',import.meta.url)),{code:'ENOENT'});
 const ui={year:2026,ownAreaId:'demo-docencia'};
 assert.equal(activityDefaults(p,ui).responsibleAreaId,'');assert.equal(activityDefaults(p,ui).responsiblePersonId,'');
 assert.equal(activityDefaults(p,{...ui,editOwnAreaOnly:true}).responsibleAreaId,'demo-docencia');
});

test('R26 dominio y servicio exigen área principal y persona sin asignarlas silenciosamente',async()=>{
 const p=createReferencePlanning(),base={...p.activities[0],id:undefined,title:'Actividad nueva R26',predecessorIds:[]};
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository:{save:async()=>{}}});
 for(const patch of [{responsibleAreaId:''},{responsibleAreaId:null},{responsiblePersonId:''},{responsiblePersonId:null},{responsibleAreaId:'area-institucional'}]){
  assert.throws(()=>validateActivity({...base,id:'validate',...patch},p));await assert.rejects(service.saveActivity({...base,...patch}));assert.deepEqual(service.getPlanning(),p);
 }
 const area=p.areas.find(a=>a.id!==base.responsibleAreaId),other=p.people.find(person=>person.areaId===area.id);
 await assert.rejects(service.saveActivity({...base,responsiblePersonId:other.id}),/área responsable/);
});

test('R26 desactivar una categoría conserva área y responsable; reactivar no recupera asignaciones',async()=>{
 const p=createReferencePlanning(),store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository:{save:async()=>{}}});
 await service.setCategoryActive('clases',false);
 const next=service.getPlanning();for(const original of p.activities.filter(a=>a.category==='clases')){const a=next.activities.find(a=>a.id===original.id);assert.equal(a.category,null);assert.equal(a.responsibleAreaId,original.responsibleAreaId);assert.equal(a.responsiblePersonId,original.responsiblePersonId);}
 await service.setCategoryActive('clases',true);assert.ok(service.getPlanning().activities.filter(a=>p.activities.some(x=>x.id===a.id&&x.category==='clases')).every(a=>a.category===null));
});

test('R26 v7 descarta v6 y respeta diseño, tema, menú y los cambios nuevos de v7',async()=>{
 const keys=['appstudio.v4.panels','appstudio.v4.theme','appstudio.v4.sidebar'],db=new Map(keys.map(k=>[k,'conservar']));db.set(PLANNING_STORAGE_KEY.replace('-v8','-v7'),'antiguo');
 const storage={get length(){return db.size;},key:i=>[...db.keys()][i],removeItem:k=>db.delete(k),getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 const repository=createLocalPlanningRepository({storage});assert.equal(await repository.load(),null);assert.equal(db.size,3);assert.match(PLANNING_STORAGE_KEY,/-consultas-v8$/);
 const p=createReferencePlanning();await repository.save(p);assert.deepEqual(await repository.load(),p);for(const key of keys)assert.equal(db.get(key),'conservar');
 const admission=p.calendars.find(c=>c.id==='excel-2026-v1-0');assert.equal(admission.status,'publicado');assert.equal(admission.type,'academic');
 for(const role of ['publico','alumno'])assert.equal(visibleActivities(p,{scope:'calendar',calendarId:admission.id,role}).length,8);
});
