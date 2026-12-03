import test from 'node:test';
import {discardLegacyPlanning} from '../../src/planning/repository.js';
import assert from 'node:assert/strict';
import {createReferencePlanning,queryOptions,queryRange,visibleActivities} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {timeControls,studentCalendarControl} from '../../src/planning/queryControls.js';
import {buildStudentCalendar,IMPORTANT_STORAGE_KEY} from '../../src/planning/studentTools.js';
const planning=createReferencePlanning();
const ui=patch=>({...structuredClone(planningInitialState.ui),role:'alumno',...patch});

test('Solo Mi calendario conserva el año o las fechas y limita los resultados a favoritas públicas',()=>{
 const id=planning.activities.find(a=>a.audience==='public'&&a.start.startsWith('2027')).id,s=ui({onlyFavorites:true,importantActivityIds:[id]});
 assert.deepEqual(queryRange(planning,queryOptions(s)),{start:'2027-01-01',end:'2027-12-31'});
 assert.deepEqual(visibleActivities(planning,queryOptions(s)).map(a=>a.id),[id]);
 assert.deepEqual(visibleActivities(planning,queryOptions({...s,year:2030})),[]);
 assert.deepEqual(visibleActivities(planning,queryOptions({...s,dateFrom:'2030-01-01',dateTo:'2030-12-31'})),[]);
 assert.equal((buildStudentCalendar(planning,s).match(/BEGIN:VEVENT/g)||[]).length,1);
 assert.deepEqual(visibleActivities(planning,queryOptions({...s,importantActivityIds:[]})),[]);
});
test('El modo anterior Mi calendario migra a interruptor activo dentro del año',()=>{
 const s=planningReducer({...structuredClone(planningInitialState),ui:ui({timeScope:'favorites',importantActivityIds:[planning.activities.find(a=>a.audience==='public').id],dateFrom:'2020-01-01',dateTo:'2030-01-01'})},planningActions.hydrate(planning));
 assert.equal(s.ui.timeScope,'year');assert.equal(s.ui.onlyFavorites,true);assert.equal(s.ui.dateFrom,'');assert.equal(s.ui.dateTo,'');
 assert.match(studentCalendarControl(s.ui,1),/form-switch/);assert.match(studentCalendarControl(s.ui,1),/data-only-favorites checked/);
 for(const role of ['administrativo','publico'])assert.equal(studentCalendarControl(ui({role})), '');
 assert.doesNotMatch(timeControls(planning,s.ui),/data-only-favorites/);
});
test('Desactivar el interruptor conserva las estrellas y borra los resaltados del contexto anterior',()=>{
 const id=planning.activities.find(a=>a.audience==='public').id;
 let s=planningReducer({...structuredClone(planningInitialState),ui:ui({onlyFavorites:true,importantActivityIds:[id]})},planningActions.hydrate(planning));
 s=planningReducer(s,planningActions.ui({highlightedActivityIds:[id]}));s=planningReducer(s,planningActions.ui({onlyFavorites:false}));
 assert.deepEqual(s.ui.importantActivityIds,[id]);assert.deepEqual(s.ui.highlightedActivityIds,[]);assert.equal(s.ui.timeScope,'year');
});
test('La preferencia anterior de grupo se retira y las favoritas se conservan',()=>{
 const old='isur:planificacion:alumno-mi-calendario-v1',db=new Map([[old,'grupo'],[IMPORTANT_STORAGE_KEY,'["first"]']]);discardLegacyPlanning({removeItem:key=>db.delete(key)});assert.equal(db.has(old),false);assert.equal(db.get(IMPORTANT_STORAGE_KEY),'["first"]');
});
