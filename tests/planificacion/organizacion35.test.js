import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {organizationGroups,directionSelection,organizationTree} from '../../src/planning/organizationSelection.js';
import {planningReducer,planningActions,planningInitialState} from '../../src/planning/state.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {dockReduce,defaultDock,safeDockPreferences} from '../../src/planning/dockAdapter.js';
import {activityDefaults} from '../../src/planning/activityFormContext.js';
const planning=createReferencePlanning();
const state=patch=>planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',...patch}},planningActions.hydrate(planning));

test('Organización presenta todas las direcciones y áreas con nombres limpios, cantidades y estado mixto',()=>{
 const groups=organizationGroups(planning),direction=groups.find(group=>group.areas.length>1),ids=[direction.areas[0].id];
 assert.equal(groups.length,planning.directions.length);assert.equal(groups.flatMap(group=>group.areas).length,planning.areas.length-1);
 assert.deepEqual(directionSelection(direction.areas,ids),{checked:false,indeterminate:true});
 assert.deepEqual(directionSelection(direction.areas,direction.areas.map(area=>area.id)),{checked:true,indeterminate:false});
 assert.deepEqual(directionSelection(direction.areas,[]),{checked:false,indeterminate:false});
 const html=organizationTree(planning,{organizationAreaIds:[...ids,'area-institucional']},new Set([direction.id]));
 assert.match(html,/data-indeterminate aria-checked="mixed"/);assert.match(html,new RegExp(`data-organization-toggle="${direction.id}" aria-expanded="true"`));
 assert.match(html,/Institucional/);assert.doesNotMatch(html,/data-organization-institutional/);
 assert.doesNotMatch(html,/simulación|demostración|prueba|type="radio"/iu);
 for(const group of groups){assert.ok(html.includes(`title="${group.name}"`));for(const area of group.areas)assert.ok(html.includes(`title="${area.name}"`));}
});

test('Áreas de varias direcciones e institucional forman una unión; ninguna marcada muestra todas',()=>{
 const ui=state().ui,base=visibleActivities(planning,queryOptions(ui)),ids=['demo-docencia','demo-tesoreria'];
 assert.deepEqual(visibleActivities(planning,queryOptions({...ui,organizationAreaIds:ids})),base.filter(a=>involvedAreaIds(a).some(id=>ids.includes(id))));
 assert.deepEqual(visibleActivities(planning,queryOptions({...ui,organizationAreaIds:[...ids,'area-institucional']})),base.filter(a=>involvedAreaIds(a).includes('area-institucional')||involvedAreaIds(a).some(id=>ids.includes(id))));
 assert.deepEqual(visibleActivities(planning,queryOptions({...ui,organizationAreaIds:['area-institucional']})),base.filter(a=>involvedAreaIds(a).includes('area-institucional')));
 assert.deepEqual(visibleActivities(planning,queryOptions({...ui,organizationAreaIds:[]})),base);
 for(const timeScope of ['year','calendar','dates']){
  const scoped={...ui,timeScope,calendarIds:planning.calendars.slice(0,3).map(c=>c.id)};
  assert.deepEqual(visibleActivities(planning,queryOptions({...scoped,organizationAreaIds:ids})),visibleActivities(planning,queryOptions(scoped)).filter(a=>involvedAreaIds(a).some(id=>ids.includes(id))));
 }
});

test('La cabecera no altera la selección, se conserva el área propuesta y se elimina organizationScope',()=>{
 let s=state({organizationScope:'area',organizationAreaIds:['demo-tesoreria','unknown','demo-tesoreria'],organizationInstitutional:true});
 assert.equal(Object.hasOwn(s.ui,'organizationScope'),false);assert.deepEqual(s.ui.organizationAreaIds,['demo-tesoreria','area-institucional']);assert.equal(Object.hasOwn(s.ui,'organizationInstitutional'),false);
 const before=queryOptions(s.ui);s=planningReducer(s,planningActions.ui({ownDirectionId:'direccion-2',ownAreaId:'demo-docencia'}));
 assert.deepEqual(queryOptions(s.ui),before);assert.deepEqual(activityDefaults(planning,s.ui).responsibleAreaId,'demo-docencia');
 for(const role of ['publico','alumno']){const next=state({role,organizationAreaIds:['demo-tesoreria'],organizationInstitutional:true});assert.deepEqual(next.ui.organizationAreaIds,[]);assert.equal(Object.hasOwn(next.ui,'organizationInstitutional'),false);}
});

test('Chincheta conserva abierto el panel flotante; cerrar no deja estado lateral y acciones repetidas no cambian el Store',()=>{
 const initial=structuredClone(defaultDock);initial.panels.activities={open:true,pinned:true};
 const dock=dockReduce(initial,{type:'ui/panel',payload:{id:'activities',patch:{pinned:false}}});
 assert.deepEqual(dock.panels.activities,{open:true,pinned:false});
 const closed=dockReduce(dock,{type:'ui/panel',payload:{id:'activities',patch:{open:false}}});assert.deepEqual(closed.panels.activities,{open:false,pinned:false});
 assert.equal(dockReduce(closed,{type:'ui/panel',payload:{id:'activities',patch:{open:false}}}),closed);
 const legacy=safeDockPreferences({panels:{activities:{open:false,pinned:false,autoHide:true}}});
 assert.deepEqual(legacy.panels.activities,{open:false,pinned:false});
 const s=state({compactPanels:true,dock:closed});assert.equal(planningReducer(s,planningActions.dock({type:'ui/panel',payload:{id:'activities',patch:{open:false}}})),s);
});

function storageFixture(){
 const db=new Map();return {db,storage:{get length(){return db.size;},key:index=>[...db.keys()][index]??null,getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value),removeItem:key=>db.delete(key)}};
}
test('v6 comienza limpio y elimina v5 y versiones previas; los nuevos cambios v6 sobreviven a recarga',async()=>{
 const {db,storage}=storageFixture();
 for(const key of ['isur:planificacion:prueba-v1_3-consultas-v5','isur:planificacion:prueba-v1_3-consultas-v4','isur:planificacion:prueba-v1_3-grupos-v3','isur:planificacion:prueba-v1_1','calendario-academico:v1','isur-v2:categorias','isur-periodos-v8'])db.set(key,'datos viejos inválidos');
 db.set('otro-sistema','conservar');db.set('isur:planificacion:paneles-prueba-v1_3',JSON.stringify({panels:{activities:{open:false,pinned:false,autoHide:true}}}));
 const preferences=['appstudio.v4.panels','appstudio.v4.theme','appstudio.v4.sidebar'];for(const key of preferences)db.set(key,'conservar');
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),repository=createLocalPlanningRepository({storage}),service=createPlanningService({store,repository});
 await service.initialize();assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v6');assert.deepEqual(service.getPlanning().history,[]);assert.deepEqual(service.getPlanning(),planning);
 assert.deepEqual([...db.keys()].sort(),['otro-sistema','isur:planificacion:paneles-prueba-v1_3',PLANNING_STORAGE_KEY,...preferences].sort());for(const key of preferences)assert.equal(db.get(key),'conservar');
 await service.addHoliday({fecha:'2026-06-08',nombre:'Feriado nuevo'});const saved=structuredClone(service.getPlanning());assert.deepEqual(await repository.load(),saved);assert.equal(saved.history.length,1);
});

test('La base conserva solo fuentes Excel y el almanaque extraído, sin registros manuales ni historial de ejemplo',()=>{
 assert.equal(planning.meta.referenceCount,7);assert.equal(planning.activities.length,128);assert.equal(planning.calendars.length,7);assert.equal(planning.areas.length,7);assert.equal(planning.directions.length,5);
 assert.deepEqual(planning.history,[]);assert.deepEqual(planning.categories,[]);
 assert.ok(planning.activities.every(activity=>!activity.deletedAt&&activity.source?.origins?.length));
 assert.ok(planning.calendars.every(calendar=>!calendar.created&&calendar.sourceCalendarId?.startsWith('excel-')));
 assert.ok(planning.almanaque.every(holiday=>expandHolidays([holiday],'2026-01-01','2026-12-31').some(day=>planning.meta.almanacOrigins[day.fecha]?.length)));
});
