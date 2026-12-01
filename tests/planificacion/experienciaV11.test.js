import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {periodOptionLabel,directionOptionLabel,referenceDirectionNames} from '../../src/planning/presentation.js';
import {panelVisibilityOnlyChange} from '../../src/planning/layout.js';
import {createReferencePlanning,DEMO_DIRECTIONS} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {createPlanningService} from '../../src/planning/service.js';
import {projectGanttState,createGanttStoreAdapter} from '../../src/planning/ganttAdapter.js';

function fixture(){
 const state=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 let id=0;const storage=new Map();
 const repository={load:async()=>null,save:async planning=>{storage.set('planning',structuredClone(planning));}};
 const service=createPlanningService({store:state,repository,idFactory:()=>`v11-${++id}`});
 return {state,service,storage};
}

test('F3 presenta el código sin duplicar el nombre genérico del periodo',()=>{
 assert.equal(periodOptionLabel({code:'2026-I',name:'Periodo 2026-I'}),'2026-I');
 assert.equal(periodOptionLabel({code:'2026-II',name:'  periodo 2026-II  '}),'2026-II');
 assert.equal(periodOptionLabel({code:'2027-I',name:'Primer semestre'}),'2027-I · Primer semestre');
 assert.equal(periodOptionLabel({code:'2028-I',name:'2028-I'}),'2028-I');
});

test('F6 utiliza las cinco direcciones referenciales sin cambiar sus identificadores',()=>{
 assert.equal(DEMO_DIRECTIONS.length,5);
 assert.deepEqual(DEMO_DIRECTIONS.map(x=>x.id),['direccion-1','direccion-2','direccion-3','direccion-4','direccion-5']);
 assert.deepEqual(DEMO_DIRECTIONS.map(x=>x.name),Object.values(referenceDirectionNames));
 assert.equal(createReferencePlanning().activities.length,128);
});

test('F6 presenta nombres nuevos incluso para datos locales V1 con Dirección 1–5',()=>{
 assert.equal(directionOptionLabel({id:'direccion-1',name:'Dirección 1'}),referenceDirectionNames['direccion-1']);
 assert.equal(directionOptionLabel({id:'direccion-5',name:'Dirección 5'}),referenceDirectionNames['direccion-5']);
 assert.equal(directionOptionLabel({id:'direccion-1',name:'Nombre personalizado'}),'Nombre personalizado');
});

test('El anclaje V9 conserva filtros y permite cerrar cada panel de forma independiente',()=>{
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 store.dispatch(planningActions.ui({directionId:'direccion-3',categoryFilters:['matricula']}));
 const before=store.getState();
 store.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'filters',patch:{pinned:false}}}));
 const closed=store.getState();
 assert.ok(panelVisibilityOnlyChange(before,closed));
 assert.equal(closed.ui.dock.panels.filters.open,false);
 assert.equal(closed.ui.dock.panels.activities.open,false);
 
 assert.equal(closed.ui.directionId,'direccion-3');
 assert.deepEqual(closed.ui.categoryFilters,['matricula']);
 store.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'filters',patch:{open:true}}}));
 assert.equal(store.getState().ui.dock.panels.filters.open,true);
 assert.equal(store.getState().ui.dock.panels.activities.open,false);
});

test('Cambiar la vista de consulta no es un simple cambio visual de panel',()=>{
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 const before=store.getState();
 store.dispatch(planningActions.ui({viewScope:'academic'}));
 assert.equal(panelVisibilityOnlyChange(before,store.getState()),false);
});

test('Abrir o cerrar paneles no recrea la proyección del Gantt',async()=>{
 const {state,service}=fixture();await service.initialize();
 const adapter=createGanttStoreAdapter(state);
 const projection=adapter.getState();
 state.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'filters',patch:{pinned:false}}}));
 assert.strictEqual(adapter.getState(),projection);
 state.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'activities',patch:{pinned:false}}}));
 assert.strictEqual(adapter.getState(),projection);
 state.dispatch(planningActions.ui({timeScope:'period',periodId:state.getState().planning.periods[0].id}));
 assert.notStrictEqual(adapter.getState(),projection);
});

test('La categoría nueva se guarda por servicio, y su nombre no se duplica',async()=>{
 const {state,service,storage}=fixture();await service.initialize();
 await service.addCategory({name:'Ceremonias',color:'#123456'});
 const current=state.getState().planning;
 assert.equal(current.categories.at(-1).label,'Ceremonias');
 assert.equal(storage.get('planning').categories.at(-1).color,'#123456');
 await assert.rejects(service.addCategory({name:'  ceremonias  ',color:'#123456'}),/ya existe/i);
 await assert.rejects(service.addCategory({name:'CLASES',color:'#123456'}),/ya existe/i);
 assert.equal(state.getState().planning.categories.length,1);
});

test('Los paneles y el antiguo modo TODOS no restringen las herramientas del administrativo',async()=>{
 const {state,service}=fixture();await service.initialize();
 state.dispatch(planningActions.ui({workspace:'todos'}));state.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'filters',patch:{open:false}}}));
 await service.addCategory({name:'Permitida para administrativo',color:'#123456'});
 assert.equal(state.getState().planning.categories.at(-1).label,'Permitida para administrativo');
});

test('La UI mantiene controles independientes y creación de categoría dentro del formulario',async()=>{
 // Prototipo AppStudio: los paneles están en el maquetado de la página (data-as) y app.js los llena.
 const source=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 const page=await readFile(new URL('../../administracion.html',import.meta.url),'utf8');
 for(const id of ['tiempo','calendario','organizacion','colisiones','actividades','historial','almanaque','mi-calendario'])assert.match(page,new RegExp(`data-as="app-studio-panel" data-id="${id}"`));
 assert.match(page,/data-planning-host="tools"/);assert.match(page,/data-planning-host="scope"/);assert.match(page,/data-planning-host="calendars-choices"/);
 assert.match(source,/createStudioBar/);assert.match(source,/createFilterLayers/);
 assert.match(source,/data-planning-command="new-category"/);
 assert.match(source,/data-planning-command="save-inline-category"/);
 assert.doesNotMatch(source+page,/Modo de uso|data-planning-change="workspace"/);
 assert.doesNotMatch(source+page,/Contexto de uso/);
});
