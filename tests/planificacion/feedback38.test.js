import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,validatePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {prepareInstitutionalArea,institutionalArea} from '../../src/planning/institutionalArea.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {calendarGroups} from '../../src/planning/calendarSelection.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {iconDescriptor,workModeTooltip} from '../../src/planning/iconControls.js';

function legacyModel(){
 const model=createReferencePlanning(),id=institutionalArea(model).id;
 delete model.meta.institutionalAreaVersion;delete model.meta.areaRolesVersion;
 model.activities=model.activities.map(({responsibleAreaId,collaboratorAreaIds,...a})=>({...a,areaIds:[responsibleAreaId,...collaboratorAreaIds]}));
 delete model.meta.historyResetVersion;
 model.areas=model.areas.filter(area=>area.id!==id);
 model.activities=model.activities.map(activity=>activity.areaIds.includes(id)?{...activity,areaIds:[],responsibilityType:'institutional'}:activity);
 const before={...model.activities.find(activity=>!activity.areaIds.length),title:'Nombre editado por el usuario'},after={...before,deletedAt:'2026-11-30T12:00:00Z'};
 model.activities=model.activities.map(activity=>activity.id===before.id?after:activity);
 model.history=[{id:'retiro-previo',operation:'retiro',entityType:'activity',entityId:before.id,entityName:before.title,before,after}];
 model.calendars.push({id:'calendario-propio',name:'Calendario conservado',group:'Cursos propios',created:true,type:'academic',start:'2027-01-01',end:'2027-12-31'});
 return model;
}
test('Institucional migra áreas vacías y retiros sin reescribir ediciones, calendarios ni Historial',async()=>{
 const old=legacyModel(),raw=JSON.stringify(old),db=new Map([[PLANNING_STORAGE_KEY,raw]]);let writes=0;
 const repository=createLocalPlanningRepository({storage:{getItem:key=>db.get(key)??null,setItem:(key,value)=>{db.set(key,value);writes++;}}});
 const migrated=await repository.load(),area=institutionalArea(migrated);assert.equal(area.name,'Institucional');
 assert.ok(migrated.activities.every(activity=>activity.responsibleAreaId&&activity.responsibilityType==='area'));
 assert.deepEqual(migrated.history,prepareInstitutionalArea(old).history);assert.deepEqual(migrated.calendars,old.calendars.map(calendar=>({...calendar,status:calendar.status||'publicado'})));assert.deepEqual(migrated.almanaque,old.almanaque);
 for(let i=0;i<old.activities.length;i++){const {areaIds,responsibilityType,...activity}=old.activities[i],{responsibleAreaId,collaboratorAreaIds,responsibilityType:nextType,...next}=migrated.activities[i],nextIds=[responsibleAreaId,...collaboratorAreaIds];assert.deepEqual(next,activity);if(areaIds.length)assert.deepEqual(nextIds,areaIds);else assert.deepEqual(nextIds,[area.id]);}
 assert.equal(writes,1);assert.deepEqual(await repository.load(),migrated);assert.equal(writes,1);assert.strictEqual(prepareInstitutionalArea(migrated),migrated);
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),service=createPlanningService({store,repository});await service.initialize();
 await service.undoChange('retiro-previo');const restored=service.getPlanning().activities.find(activity=>activity.id===old.history[0].entityId);
 assert.equal(restored.title,'Nombre editado por el usuario');assert.equal(restored.deletedAt,null);assert.deepEqual(involvedAreaIds(restored),[area.id]);assert.deepEqual(service.getPlanning().history[0],prepareInstitutionalArea(old).history[0]);
 await assert.rejects(service.saveActivity({...restored,responsibleAreaId:''}),/área responsable/);validatePlanning(service.getPlanning());
});
test('Historial por lotes anterior también restaura áreas obligatorias en un solo deshacer',async()=>{
 const old=legacyModel(),entry=old.history[0];old.history=[{...entry,id:'lote-previo',batch:[{entityId:entry.entityId,before:entry.before,after:entry.after}]}];
 let saved=old;const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),service=createPlanningService({store,repository:{load:async()=>saved,save:async model=>{saved=model;}}});await service.initialize();await service.undoChange('lote-previo');
 assert.equal(saved.history.length,2);assert.equal(saved.history[1].undoOf,'lote-previo');assert.ok(saved.activities.every(activity=>activity.responsibleAreaId));validatePlanning(saved);
});
test('Institucional es una casilla de área real, migra su selección y filtra junto a otras áreas',()=>{
 const planning=createReferencePlanning(),id=institutionalArea(planning).id;
 const state=planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',organizationInstitutional:true,organizationAreaIds:['demo-docencia']}},planningActions.hydrate(planning));
 assert.deepEqual(state.ui.organizationAreaIds,['demo-docencia',id]);assert.equal(Object.hasOwn(state.ui,'organizationInstitutional'),false);
 const tree=organizationTree(planning,state.ui);assert.match(tree,new RegExp(`data-organization-area value="${id}" checked`));assert.ok(tree.indexOf(`value="${id}"`)<tree.indexOf('data-organization-toggle'));assert.doesNotMatch(tree,/sin área|data-organization-institutional/);
 assert.ok(visibleActivities(planning,queryOptions(state.ui)).every(activity=>involvedAreaIds(activity).some(area=>['demo-docencia',id].includes(area))));
});
test('Calendarios creados y editados pertenecen a su grupo, incluidos los grupos nuevos',()=>{
 const planning=createReferencePlanning(),original=planning.calendars[0];planning.calendars.push({...original,id:'nuevo',name:'Nuevo',group:'Regulares',created:true},{...original,id:'curso',name:'Curso propio',group:'Cursos nuevos',created:true});
 const groups=calendarGroups(planning,'administrativo');assert.equal(groups.some(group=>group.name==='Creados'),false);assert.ok(groups.find(group=>group.name==='Regulares').calendars.some(calendar=>calendar.id==='nuevo'));assert.deepEqual(groups.find(group=>group.name==='Cursos nuevos').calendars.map(calendar=>calendar.id),['curso']);
 planning.calendars.find(calendar=>calendar.id==='nuevo').group='Cursos nuevos';assert.equal(calendarGroups(planning,'administrativo').find(group=>group.name==='Cursos nuevos').calendars.length,2);
});
test('Resaltador separa el aviso corto del nombre accesible; Calendario mantiene su nombre',()=>{
 const button=active=>({matches:selector=>selector==='[data-highlight]',getAttribute:key=>key==='aria-pressed'?String(active):key==='aria-label'?'Resaltar Charla de BCP':null});
 assert.deepEqual(iconDescriptor(button(false)),{icon:'highlighter',label:'Resaltar Charla de BCP',tooltip:'Resaltar'});assert.equal(iconDescriptor(button(true)).tooltip,'Quitar resaltado');
 assert.equal(workModeTooltip({getAttribute:()=> 'year'}),'Calendario');assert.equal(workModeTooltip({getAttribute:()=> 'gantt'}),'Presentación');
});
