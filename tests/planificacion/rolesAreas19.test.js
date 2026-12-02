import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,validateActivity,visibleActivities,changeSet} from '../../src/planning/domain.js';
import {restoreActivityAreas,prepareInstitutionalArea} from '../../src/planning/institutionalArea.js';
import {involvedAreaIds,onlyCollaborates,promoteResponsibleArea} from '../../src/domain/involvedAreas.js';
import {activityTileSummaries} from '../../src/planning/activityTiles.js';
import {occurrenceCopyMarkup} from '../../src/planning/activityPresentation.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
const fixture=()=>{const p=createReferencePlanning();const [a,b,c]=p.areas;const person=p.people.find(x=>x.areaId===a.id);return {p,a,b,c,activity:{id:'r19',title:'Actividad R19',category:'clases',start:'2026-06-10',end:'2026-06-10',audience:'public',responsibleAreaId:a.id,collaboratorAreaIds:[b.id],responsiblePersonId:person.id,collaboratorPersonIds:[],predecessorIds:[]}};};
test('R19: servicio exige una responsable y rechaza duplicados, responsable colaboradora y áreas inactivas',async()=>{
 const {p,a,b,activity}=fixture();const store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});const service=createPlanningService({store,repository:{save:async()=>{}}});
 for(const patch of [{responsibleAreaId:''},{responsibleAreaId:[a.id,b.id]},{collaboratorAreaIds:[a.id]},{collaboratorAreaIds:[b.id,b.id]},{collaboratorAreaIds:['no-registrada']}])await assert.rejects(service.saveActivity({...activity,id:undefined,...patch}));
 p.areas.find(x=>x.id===b.id).active=false;store.dispatch(planningActions.replace(p));await assert.rejects(service.saveActivity({...activity,id:undefined}),/activas/);
});
test('R19: promover área retira colaboración y vacía la persona de otra área sin mutar',()=>{
 const {p,b,activity}=fixture(),copy=structuredClone(activity),promoted=promoteResponsibleArea(activity,b.id,p.people);
 assert.equal(promoted.responsibleAreaId,b.id);assert.deepEqual(promoted.collaboratorAreaIds,[]);assert.equal(promoted.responsiblePersonId,'');assert.deepEqual(activity,copy);
});
test('R19: persona responsable pertenece al área responsable, colaboradoras de cualquier área',()=>{
 const {p,c,activity}=fixture(),other=p.people.find(x=>x.areaId===c.id);
 assert.equal(validateActivity({...activity,collaboratorPersonIds:[other.id]},p).id,activity.id);
 assert.throws(()=>validateActivity({...activity,responsiblePersonId:other.id},p),/Elige un responsable del área responsable/);
});
test('R19: migración ordenada de tres áreas y vacío a Institucional; semilla con reparto de ejemplo R21',()=>{
 const {p}=fixture();assert.deepEqual(restoreActivityAreas({areaIds:['a','b','c']},p),{responsibilityType:'area',responsibleAreaId:'a',collaboratorAreaIds:['b','c']});assert.equal(restoreActivityAreas({areaIds:[]},p).responsibleAreaId,'area-institucional');assert.ok(p.activities.some(a=>a.responsibleAreaId==='demo-docencia'));assert.ok(p.activities.some(a=>a.collaboratorAreaIds.includes('demo-tesoreria')));
});
test('R19: filtro incluye colaboración y marca solo cuando ninguna área filtrada es responsable',()=>{
 const {p,a,b,activity}=fixture();p.activities=[activity];const query={role:'administrativo',areaIds:[b.id]};assert.deepEqual(visibleActivities(p,query),[activity]);assert.equal(onlyCollaborates(activity,[b.id]),true);assert.equal(onlyCollaborates(activity,[a.id,b.id]),false);assert.equal(onlyCollaborates(activity,[]),false);
 const markup=occurrenceCopyMarkup({title:activity.title,dates:'10 junio',status:{className:'',label:'Próxima'},collaborates:true});assert.match(markup,/badge rounded-pill bg-secondary-subtle text-secondary-emphasis/);assert.match(markup,/title="Área colaboradora, no responsable">Colabora/);
});
test('R19: resúmenes por rol muestran área y persona, cantidades y vacíos',()=>{
 const {p,a,b,c,activity}=fixture();const selection={...activity,collaboratorAreaIds:[b.id,c.id],collaboratorPersonIds:['1','2','3'],calendarIds:[],predecessorIds:[]};const summaries=activityTileSummaries(selection,p);assert.equal(summaries.areas.summary,a.name+' · '+p.people.find(person=>person.id===activity.responsiblePersonId).name);assert.equal(summaries.collaborators.summary,'2 áreas · 3 personas');const empty=activityTileSummaries({calendarIds:[],predecessorIds:[]},p);assert.equal(empty.areas.summary,'Elige área y persona');assert.equal(empty.collaborators.summary,'Ninguno');
});
test('R19: cambios de ambos roles quedan auditados y las fotos antiguas migran',()=>{
 const {p,a,b,activity}=fixture();const changes=changeSet(activity,{...activity,responsibleAreaId:b.id,collaboratorAreaIds:[]});assert.deepEqual(changes.responsibleAreaId,{from:a.id,to:b.id});assert.deepEqual(changes.collaboratorAreaIds,{from:[b.id],to:[]});delete p.meta.areaRolesVersion;p.history=[{before:{areaIds:[a.id,b.id]},after:{areaIds:[b.id]},entityType:'activity',batch:[{before:{areaIds:[]},after:null}]}];const migrated=prepareInstitutionalArea(p);assert.deepEqual(involvedAreaIds(migrated.history[0].before),[a.id,b.id]);assert.equal(migrated.history[0].batch[0].before.responsibleAreaId,'area-institucional');assert.equal(migrated.history[0].batch[0].after,null);
});

test('R19: editar ambos roles registra nombres en historial y deshacer restaura la actividad',async()=>{
 const {p,a,b,c,activity}=fixture();activity.activityNumber=p.meta.nextActivityNumber++;activity.responsibilityType='area';p.activities.push(activity);
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});let saved;const service=createPlanningService({store,repository:{save:async next=>{saved=next;}}});
 const person=p.people.find(person=>person.areaId===b.id);
 await service.saveActivity({...activity,responsibleAreaId:b.id,responsiblePersonId:person.id,collaboratorAreaIds:[c.id]});
 const entry=service.getHistory(activity.id)[0];assert.ok(entry.areaChanges.includes('Área responsable: '+a.name+' → '+b.name));assert.match(entry.areaChanges[1],/Áreas colaboradoras: \+ /);
 await service.undoChange(entry.id);assert.deepEqual(saved.activities.find(x=>x.id===activity.id),activity);
});
