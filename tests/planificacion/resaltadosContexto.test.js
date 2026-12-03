import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createGanttStoreAdapter} from '../../src/planning/ganttAdapter.js';

const planning=createReferencePlanning();
function fixture(role='administrativo',patch={}){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role}});
 store.dispatch(planningActions.hydrate(planning));
 store.dispatch(planningActions.ui(patch));
 store.dispatch(planningActions.ui({highlightedActivityIds:[planning.activities.find(a=>a.audience==='internal'&&a.start.startsWith('2026')),planning.activities.find(a=>a.audience==='public'&&a.start.startsWith('2026'))].map(a=>a.id)}));
 return store;
}
const highlighted=store=>store.getState().ui.highlightedActivityIds;

for(const [description,initial,patch] of [
 ['tramo',{timeScope:'period'},{periodId:'ref-period-2026-II'}],
 ['calendario',{timeScope:'calendar'},{calendarId:'excel-2026-v1-3'}],
 ['Desde',{timeScope:'dates'},{dateFrom:'2026-03-01'}],
 ['Hasta',{timeScope:'dates'},{dateTo:'2026-11-30'}],
 ['año siguiente',{timeScope:'year'},{year:2027}],
 ['año anterior',{timeScope:'year'},{year:2025}],
 ['Vista Académica',{viewScope:'all'},{viewScope:'academic'}],
 ['Vista General',{viewScope:'academic'},{viewScope:'all'}]
])test(`Elegir otro ${description} borra los resaltados para los tres roles`,()=>{
 for(const role of ['administrativo','alumno','publico']){
  const store=fixture(role,initial),previous=highlighted(store);store.dispatch(planningActions.ui(patch));
  assert.deepEqual(highlighted(store),description.startsWith('Vista')&&role!=='administrativo'?previous:[]);
 }
});
test('Cambiar Clásico/Gantt o Vista Administrativa borra también la proyección de resaltados',()=>{
 for(const [initial,patch] of [[{view:'year'},{view:'gantt'}],[{view:'gantt'},{view:'year'}],[{viewScope:'all'},{viewScope:'administrative'}],[{viewScope:'administrative'},{viewScope:'all'}]]){
  const store=fixture('administrativo',initial),adapter=createGanttStoreAdapter(store);
  assert.ok(adapter.getState().calendars[0].activities.some(a=>a.highlighted));
  store.dispatch(planningActions.ui(patch));assert.deepEqual(highlighted(store),[]);
  assert.ok(adapter.getState().calendars[0].activities.every(a=>!a.highlighted));
 }
});
test('Cambiar de mes, volver a todos los meses y saltar con el resaltador conserva las selecciones',()=>{
 for(const role of ['administrativo','alumno','publico']){
  const store=fixture(role),before=highlighted(store);
  for(const month of ['2026-04','2026-01','all']){
   store.dispatch(planningActions.ui({visibleMonth:month}));assert.deepEqual(highlighted(store),before);
  }
  const added=planning.activities[2].id;
  store.dispatch(planningActions.ui({visibleMonth:'2026-03',highlightedActivityIds:[...before,added]}));
  assert.deepEqual(highlighted(store),[...before,added]);
 }
});
test('Mostrar conserva los resaltados al cambiar categoría, nombre, pestaña o favoritas',()=>{
 for(const role of ['administrativo','alumno','publico']){
  const store=fixture(role),before=highlighted(store);
  for(const patch of [{categoryFilters:['pago']},{categoryFilters:[]},{filterMode:'activity'},{activityNameFilters:['pagos']},{activityNameFilters:[]},{filterMode:'category'},{audienceFilter:'public'},{importantOnly:true}]){
   store.dispatch(planningActions.ui(patch));assert.deepEqual(highlighted(store),before);
  }
 }
});
test('Volver a seleccionar el mismo contexto conserva resaltados; un intento no permitido tampoco cambia el contexto',()=>{
 for(const role of ['administrativo','alumno','publico']){
  const store=fixture(role),ui=store.getState().ui,before=highlighted(store);
  for(const key of ['timeScope','periodId','calendarId','dateFrom','dateTo','year','view','viewScope']){
   store.dispatch(planningActions.ui({[key]:ui[key]}));assert.deepEqual(highlighted(store),before);
  }
  if(role!=='administrativo'){
   store.dispatch(planningActions.ui({view:'gantt',viewScope:'administrative'}));
   assert.equal(store.getState().ui.view,'year');assert.equal(store.getState().ui.viewScope,'all');
   assert.deepEqual(highlighted(store),before);
  }
 }
});
