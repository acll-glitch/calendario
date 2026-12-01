import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,queryOptions,visibleActivities,activityNameKey} from '../../src/planning/domain.js';
import {selectedNames,categorySelection,nameSelectionPatch,toggleCategoryNames} from '../../src/planning/nameSelection.js';
import {planningInitialState} from '../../src/planning/state.js';
import {showControls} from '../../src/planning/queryControls.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
test('Categoría y nombres comparten selección, estados completos, parciales y vacíos',()=>{
 const activities=[{title:'Matrículas',category:'matricula'},{title:'Matrícula de recuperación',category:'matricula'},{title:'Clases',category:'clases'}];
 let ui={...planningInitialState.ui,...nameSelectionPatch(activities,[])};
 assert.deepEqual(selectedNames(activities,ui),[]);
 ui={...ui,...toggleCategoryNames(activities,ui,'matricula',true)};
 assert.deepEqual(ui.activityNameFilters,activities.slice(0,2).map(a=>activityNameKey(a.title)));
 assert.deepEqual(categorySelection(activities,'matricula',ui.activityNameFilters),{checked:true,indeterminate:false});
 ui={...ui,...nameSelectionPatch(activities,ui.activityNameFilters.slice(1))};
 assert.deepEqual(categorySelection(activities,'matricula',ui.activityNameFilters),{checked:false,indeterminate:true});
 const html=showControls({},ui,activities,activityCategories);
 assert.match(html,/data-indeterminate aria-checked="mixed"/);
 ui={...ui,...toggleCategoryNames(activities,ui,'matricula',false)};
 assert.deepEqual(ui.activityNameFilters,[]);assert.deepEqual(categorySelection(activities,'matricula',[]),{checked:false,indeterminate:false});
 const names=showControls({},{...ui,filterMode:'activity'},activities,activityCategories);
 assert.equal([...names.matchAll(/data-activity-name/g)].length,3);assert.ok(!/value="[^"]+" checked/.test(names));
});
test('Una categoría puede compartir nombres y ambos controles conservan los de otras categorías',()=>{
 const activities=[{title:'Coincidente',category:'matricula'},{title:'Coincidente',category:'clases'},{title:'Otra',category:'clases'}];
 let ui={...planningInitialState.ui,...toggleCategoryNames(activities,planningInitialState.ui,'matricula',true)};
 assert.deepEqual(categorySelection(activities,'clases',ui.activityNameFilters),{checked:false,indeterminate:true});
 ui={...ui,...toggleCategoryNames(activities,ui,'clases',true)};assert.deepEqual(ui.categoryFilters,['matricula','clases']);
 ui={...ui,...toggleCategoryNames(activities,ui,'matricula',false)};assert.deepEqual(ui.activityNameFilters,['otra']);
});
test('La selección de nombres se aplica en ambas pestañas y todas las consultas; vacía muestra todo',()=>{
 const planning=createReferencePlanning(),calendar=planning.calendars.find(c=>c.type==='academic');
 for(const scope of ['year','calendar','dates','favorites']){
  const base={...planningInitialState.ui,role:'alumno',timeScope:scope,calendarId:calendar.id,importantActivityIds:planning.activities.filter(a=>a.audience==='public').map(a=>a.id)};
  const activities=visibleActivities(planning,queryOptions(base));
  const patch=toggleCategoryNames(activities,base,'matricula',true);
  for(const filterMode of ['category','activity']){
   const selected=visibleActivities(planning,queryOptions({...base,...patch,filterMode}));
   assert.deepEqual(selected,activities.filter(a=>!patch.activityNameFilters.length||patch.activityNameFilters.includes(activityNameKey(a.title))));
   assert.deepEqual(visibleActivities(planning,queryOptions({...base,...nameSelectionPatch(activities,[]),filterMode})),activities);
  }
 }
});
