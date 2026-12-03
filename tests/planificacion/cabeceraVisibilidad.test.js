import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {ownOrganization} from '../../src/planning/areaSelection.js';
import {activityDefaults} from '../../src/planning/activityFormContext.js';
const planning=createReferencePlanning();
const state=(patch={})=>planningReducer({...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo',...patch}},planningActions.hydrate(planning));
test('Vista usa solo visibilidad, incluso para institucionales y áreas de otras direcciones; ignora el filtro anterior',()=>{
 const base=state({audienceFilter:'internal'});assert.equal(base.ui.audienceFilter,'both');
 const all=visibleActivities(planning,queryOptions(base.ui));
 for(const [viewScope,audience] of [['academic','public'],['administrative','internal']]){
  const actual=visibleActivities(planning,queryOptions({...base.ui,viewScope,audienceFilter:audience==='public'?'internal':'public'}));
  assert.deepEqual(actual,all.filter(a=>a.audience===audience));
 }
 for(const role of ['publico','alumno'])assert.equal(state({role,viewScope:'administrative'}).ui.viewScope,'all');
});
test('Tu dirección encadena Tu área, restaura ambas y solo propone el área de actividades nuevas',()=>{
 let s=state(),before=visibleActivities(planning,queryOptions(s.ui));
 const direction=planning.directions.find(d=>planning.areas.filter(a=>a.directionId===d.id).length>1);
 s=planningReducer(s,planningActions.ui({ownDirectionId:direction.id}));
 assert.equal(s.ui.ownAreaId,planning.areas.find(a=>a.directionId===direction.id).id);
 const second=planning.areas.filter(a=>a.directionId===direction.id)[1];s=planningReducer(s,planningActions.ui({ownAreaId:second.id}));
 assert.deepEqual(ownOrganization(planning,s.ui),{ownDirectionId:direction.id,ownAreaId:second.id});
 assert.equal(state({ownDirectionId:direction.id,ownAreaId:second.id}).ui.ownAreaId,second.id);
 assert.deepEqual(visibleActivities(planning,queryOptions(s.ui)),before);
 assert.deepEqual(activityDefaults(planning,{...s.ui,editOwnAreaOnly:true}).responsibleAreaId,second.id);
 const empty={...planning,directions:[...planning.directions,{id:'empty',name:'Vacía'}]};
 assert.deepEqual(ownOrganization(empty,{ownDirectionId:'empty',ownAreaId:second.id}),{ownDirectionId:'empty',ownAreaId:null});
});
test('Los filtros antiguos de dirección y área migran a Todas las áreas',()=>{
 const area=planning.areas[1],s=state({directionId:area.directionId,areaId:area.id});
 assert.deepEqual(s.ui.organizationAreaIds,[]);assert.equal(Object.hasOwn(s.ui,'organizationScope'),false);assert.equal(s.ui.directionId,'all');assert.equal(s.ui.areaId,'all');
});
