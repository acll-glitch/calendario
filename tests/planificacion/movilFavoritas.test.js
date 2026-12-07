import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {defaultDock,dockStorageKey,createPlanningDockAdapter} from '../../src/planning/dockAdapter.js';
import {createResponsivePlanningDock} from '../../src/planning/responsiveDock.js';
import {favoriteActivities,isPastActivity} from '../../src/planning/studentTools.js';

function fixture(role,compact,saved){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role}});
 const db=new Map(Object.entries(saved||{})),listeners=new Set();
 const storage={getItem:key=>db.get(key)||null,setItem:(key,value)=>db.set(key,value)};
 const media={matches:compact,addEventListener:(type,fn)=>listeners.add(fn),removeEventListener:(type,fn)=>listeners.delete(fn)};
 const responsive=createResponsivePlanningDock({store,storage,media});responsive.mount();
 return {store,db,responsive,adapter:createPlanningDockAdapter(store),resize(value){media.matches=value;listeners.forEach(fn=>fn());},listeners};
}
for(const role of ['administrativo','alumno','publico'])test(`Celular ignora anclajes guardados y abre un solo panel flotante para ${role}`,()=>{
 const desktop=JSON.stringify(defaultDock),f=fixture(role,true,{[dockStorageKey(true)]:desktop,[dockStorageKey(false)]:desktop});
 const assertFloating=()=>assert.ok(Object.values(f.store.getState().ui.dock.panels).every(p=>!p.pinned));
 assertFloating();assert.equal(Object.values(f.store.getState().ui.dock.panels).filter(p=>p.open).length,0);
 f.adapter.dispatch({type:'ui/panel',payload:{id:'activities',patch:{open:true}}});assertFloating();
 assert.equal(f.store.getState().ui.dock.panels.activities.open,true);assert.equal(f.store.getState().ui.dock.panels.filters.open,false);
 f.adapter.dispatch({type:'ui/panel',payload:{id:'activities',patch:{pinned:true}}});assertFloating();
 f.adapter.dispatch({type:'ui/movePanel',payload:{id:'filters',side:'right'}});assertFloating();
 f.store.dispatch(planningActions.restoreDock(defaultDock));assertFloating();
 assert.equal(f.db.get(dockStorageKey(false)),desktop);
 f.responsive.destroy();assert.equal(f.listeners.size,0);
});
test('Escritorio conserva el anclaje al entrar y volver desde celular',()=>{
 const desktop=structuredClone(defaultDock);desktop.dockWidths.left=310;desktop.panels.activities.open=false;
 const raw=JSON.stringify(desktop),f=fixture('administrativo',false,{[dockStorageKey(false)]:raw,[dockStorageKey(true)]:JSON.stringify(defaultDock)});
 assert.deepEqual(f.store.getState().ui.dock,desktop);
 f.resize(true);assert.ok(Object.values(f.store.getState().ui.dock.panels).every(p=>!p.pinned));
 f.adapter.dispatch({type:'ui/panel',payload:{id:'activities',patch:{open:true}}});
 f.resize(false);assert.deepEqual(f.store.getState().ui.dock,desktop);
 assert.equal(f.db.get(dockStorageKey(false)),raw);
 f.adapter.dispatch({type:'ui/panel',payload:{id:'filters',patch:{pinned:false}}});
 assert.equal(f.store.getState().ui.dock.panels.filters.pinned,false);
 f.resize(true);f.resize(false);assert.equal(f.store.getState().ui.dock.panels.filters.pinned,false);
 f.responsive.destroy();
});
test('Celular nuevo o con preferencias corruptas comienza con paneles flotantes',()=>{
 for(const saved of [{},{[dockStorageKey(true)]:'{invalid'}]){
  const f=fixture('administrativo',true,saved);
  assert.ok(Object.values(f.store.getState().ui.dock.panels).every(p=>!p.pinned&&!p.open));f.responsive.destroy();
 }
});
test('Pasada se decide por el fin: hoy y actividades en curso conservan su lugar antes de las pasadas',()=>{
 const today='2026-11-24',activities=[
  {id:'old',start:'2026-01-01',end:'2026-01-02'},
  {id:'next',start:'2026-12-01',end:'2026-12-03'},
  {id:'today',start:today,end:today},
  {id:'ongoing',start:'2026-11-20',end:'2026-11-25'},
  {id:'yesterday',start:'2026-11-23',end:'2026-11-23'}
 ].map(a=>({...a,audience:'public',calendarIds:['pub']}));
 // R42.5: el alumno solo ve actividades de un calendario publicado.
 const ordered=favoriteActivities({activities,calendars:[{id:'pub',name:'Publicado',type:'academic',status:'publicado'}]},activities.map(a=>a.id),today);
 assert.deepEqual(ordered.map(a=>a.id),['ongoing','today','next','old','yesterday']);
 assert.deepEqual(ordered.filter(a=>isPastActivity(a,today)).map(a=>a.id),['old','yesterday']);
});
