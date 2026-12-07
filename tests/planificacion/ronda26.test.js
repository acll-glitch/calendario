import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createSourceCalendars} from '../../src/data/calendarData.js';
import {createReferencePlanning,validateActivity,validatePlanning,visibleActivities} from '../../src/planning/domain.js';
import {referenceArea} from '../../src/planning/demoAssignments.js';
import {activityDefaults} from '../../src/planning/activityFormContext.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {categoryRecords} from '../../src/planning/categoryManagement.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';


test('2027 Tere carga todos los registros limpios y todas sus áreas',()=>{
 const sources=createSourceCalendars(),before=structuredClone(sources),p=createReferencePlanning(sources);
 const raw=sources.flatMap(c=>c.activities),excluded=raw.filter(a=>a.category!=='feriado'&&!referenceArea(a)),holidays=raw.filter(a=>a.category==='feriado');
 assert.equal(excluded.length,0);assert.equal(holidays.length,0);assert.equal(p.activities.length,96);
 assert.equal(p.activities.reduce((n,a)=>n+a.source.origins.length,0),raw.length);assert.equal(p.meta.excelRecordCount,135);
 for(const c of sources)for(const a of c.activities){const found=p.activities.filter(x=>x.source.origins.some(o=>o.calendarId===c.id&&o.originalActivityId===a.id));assert.equal(found.length,a.category!=='feriado'&&referenceArea(a)?1:0);if(found.length){assert.equal(found[0].start,a.start);assert.equal(found[0].end,a.end);}}
 assert.ok(p.activities.every(a=>a.responsibleAreaId&&a.responsiblePersonId));assert.deepEqual(sources,before);assert.deepEqual(p.history,[]);
 assert.ok(!p.activities.some(a=>a.category==='sin_clasificar'));validatePlanning(p);
 assert.ok(categoryRecords(p).every(c=>c.active));assert.ok(!categoryRecords(p).some(c=>c.id==='sin_clasificar'));
});

test('R26 no existe Institucional, ni respaldo u opción de filtro; sin selección se consulta todo',async()=>{
 const p=createReferencePlanning();assert.equal(p.areas.length,7);assert.equal(p.people.length,21);
 assert.ok(p.areas.every(a=>a.name!=='Institucional'&&a.id!=='area-institucional'));
 assert.ok(p.activities.every(a=>!a.classification?.requiresInstitutionalValidation));
 assert.doesNotMatch(organizationTree(p,{organizationAreaIds:[]}),/Institucional|sin área/);
 assert.deepEqual(visibleActivities(p,{role:'administrativo',areaIds:[]}),visibleActivities(p,{role:'administrativo'}));
 await assert.rejects(readFile(new URL('../../src/planning/institutionalArea.js',import.meta.url)),{code:'ENOENT'});
 const ui={year:2027,ownAreaId:'demo-docencia'};
 assert.equal(activityDefaults(p,ui).responsibleAreaId,'');assert.equal(activityDefaults(p,ui).responsiblePersonId,'');
 assert.equal(activityDefaults(p,{...ui,editOwnAreaOnly:true}).responsibleAreaId,'demo-docencia');
});

test('R26 dominio y servicio exigen área principal y persona sin asignarlas silenciosamente',async()=>{
 const p=createReferencePlanning(),base={...p.activities[0],id:undefined,title:'Actividad nueva R26',predecessorIds:[]};
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository:{save:async()=>{}}});
 for(const patch of [{responsibleAreaId:''},{responsibleAreaId:null},{responsiblePersonId:''},{responsiblePersonId:null},{responsibleAreaId:'area-institucional'}]){
  assert.throws(()=>validateActivity({...base,id:'validate',...patch},p));await assert.rejects(service.saveActivity({...base,...patch},{acceptHolidays:true}));assert.deepEqual(service.getPlanning(),p);
 }
 const area=p.areas.find(a=>a.id!==base.responsibleAreaId),other=p.people.find(person=>person.areaId===area.id);
 await assert.rejects(service.saveActivity({...base,responsiblePersonId:other.id},{acceptHolidays:true}),/área responsable/);
});

test('R26 desactivar una categoría conserva área y responsable; reactivar no recupera asignaciones',async()=>{
 const p=createReferencePlanning(),store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository:{save:async()=>{}}});
 await service.setCategoryActive('clases',false);
 const next=service.getPlanning();for(const original of p.activities.filter(a=>a.category==='clases')){const a=next.activities.find(a=>a.id===original.id);assert.equal(a.category,null);assert.equal(a.responsibleAreaId,original.responsibleAreaId);assert.equal(a.responsiblePersonId,original.responsiblePersonId);}
 await service.setCategoryActive('clases',true);assert.ok(service.getPlanning().activities.filter(a=>p.activities.some(x=>x.id===a.id&&x.category==='clases')).every(a=>a.category===null));
});
