import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,validatePlanning} from '../../src/planning/domain.js';
import {prepareDemoPlanning,demoAreas,belongsToView} from '../../src/planning/organization.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createStore} from '../../src/core/createStore.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {dockReduce,defaultDock,safeDockPreferences,createPlanningDockAdapter} from '../../src/planning/dockAdapter.js';

const memory=()=>{const db=new Map();return {db,storage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}};};
const fixture=async()=>{const {db,storage}=memory(),store=createStore(planningReducer,structuredClone({...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}}));const repository=createLocalPlanningRepository({storage});let nextId=0;const service=createPlanningService({store,repository,idFactory:()=>`new-${++nextId}`,now:()=>'2026-11-22T00:00:00.000Z'});await service.initialize();return {store,service,repository,db};};

test('V1.3 conserva la procedencia y agrega Institucional a las seis áreas de referencia',()=>{
 const model=createReferencePlanning();
 assert.equal(model.activities.length,128);
 assert.equal(model.areas.length,demoAreas.length+1);
 assert.ok(model.areas.filter(a=>a.id!=='area-institucional').every(a=>a.provisional&&!a.name.includes('(simulación)')));
 assert.ok(model.activities.every(a=>['area','institutional'].includes(a.responsibilityType)));
 assert.ok(model.activities.filter(a=>a.responsibilityType==='area').every(a=>involvedAreaIds(a).length>0));
 assert.ok(model.activities.every(a=>involvedAreaIds(a).length>0));
 assert.ok(model.activities.every(a=>a.classification?.status==='provisional'));
 assert.ok(model.activities.every(a=>a.source?.calendarId&&a.source?.originalActivityId));
 assert.equal(model.periods.length,4);
 validatePlanning(model);
});

test('Las vistas filtran la visibilidad y el área Institucional aparece en ambas',()=>{
 const model=createReferencePlanning();
 const academic=visibleActivities(model,{role:'administrativo',year:2026,viewScope:'academic'});
 const admin=visibleActivities(model,{role:'administrativo',year:2026,viewScope:'administrative'});
 const all=visibleActivities(model,{role:'administrativo',year:2026});
 assert.equal(all.length,123);
 assert.ok(academic.length>0&&admin.length>0&&academic.length<all.length&&admin.length<all.length);
 assert.ok(academic.some(a=>involvedAreaIds(a).includes('area-institucional')));
 assert.ok(admin.some(a=>involvedAreaIds(a).includes('area-institucional')));
 assert.deepEqual(new Set([...academic,...admin].map(a=>a.id)),new Set(all.map(a=>a.id)));
 assert.ok(model.periods.every(p=>p.start&&p.end));
});

test('La clasificación provisional es idempotente y respeta áreas editadas manualmente',()=>{
 const first=createReferencePlanning(),second=prepareDemoPlanning(first);
 assert.equal(second.areas.length,first.areas.length);
 assert.deepEqual(second.activities,first.activities);
 const activity={...first.activities[0],responsibleAreaId:'demo-tesoreria',responsiblePersonId:'persona-'+'demo-tesoreria'+'-A',collaboratorAreaIds:[],responsibilityType:'area',classification:{status:'manual'}};
 const update=prepareDemoPlanning({...first,activities:[activity,...first.activities.slice(1)]});
 assert.deepEqual(update.activities[0],activity);
});

test('La versión depurada inicia con una clave nueva y conserva intactas las versiones anteriores',async()=>{
 const {storage,db}=memory();const original=createReferencePlanning();
 const previous={...original,areas:[],activities:original.activities.map(({responsibilityType,classification,...a})=>({...a,responsibleAreaId:'',responsiblePersonId:'persona-'+''+'-A',collaboratorAreaIds:[]}))};
 const oldRaw=JSON.stringify(previous);db.set('isur:planificacion:base-funcional-v1',oldRaw);db.set('isur:planificacion:prueba-v1_3',oldRaw);
 const repo=createLocalPlanningRepository({storage});const loaded=await repo.load();
 assert.equal(loaded,null);
 assert.equal(db.get('isur:planificacion:base-funcional-v1'),oldRaw);
 assert.equal(db.get('isur:planificacion:prueba-v1_3'),oldRaw);
 await repo.save(original);
 assert.equal(db.get('isur:planificacion:base-funcional-v1'),oldRaw);
 assert.ok(db.has(PLANNING_STORAGE_KEY));
 assert.equal((await repo.load()).activities.length,128);
 assert.equal(expandHolidays((await repo.load()).almanaque,'2026-01-01','2027-01-01').length,25);
});

test('Nuevas actividades exigen un área real, incluida Institucional',async()=>{
 const {store,service}=await fixture();const p=store.getState().planning,period=p.periods[0];
 const base={title:'Actividad de prueba',category:'matricula',periodId:period.id,start:'2026-03-15',end:'2026-03-15',audience:'internal'};
 await assert.rejects(service.saveActivity({...base,responsibilityType:'area',responsibleAreaId:'',responsiblePersonId:'persona-'+''+'-A',collaboratorAreaIds:[]}),/área responsable/i);
 await assert.rejects(service.saveActivity({...base,responsibilityType:'institutional',responsibleAreaId:'',responsiblePersonId:'persona-'+''+'-A',collaboratorAreaIds:[]}),/área responsable/i);
 await service.saveActivity({...base,responsibilityType:'area',responsibleAreaId:'demo-registro-academico',responsiblePersonId:'persona-'+'demo-registro-academico'+'-A',collaboratorAreaIds:[]});
 await service.saveActivity({...base,title:'Junta general de prueba',responsibilityType:'area',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[]});
 assert.ok(store.getState().planning.activities.some(a=>a.title==='Actividad de prueba'&&involvedAreaIds(a)[0]==='demo-registro-academico'));
 assert.ok(store.getState().planning.activities.some(a=>a.title==='Junta general de prueba'&&involvedAreaIds(a).includes('area-institucional')));
});

test('Dock V9: desanclar, ocultar y reanclar una ventana sin afectar el otro panel',()=>{
 const a=structuredClone(defaultDock);a.panels.filters={open:true,pinned:true};a.panels.activities={open:true,pinned:true};
 const unpinned=dockReduce(a,{type:'ui/panel',payload:{id:'filters',patch:{pinned:false}}});
 assert.equal(unpinned.panels.filters.pinned,false);
 
 assert.equal(unpinned.panels.activities.pinned,true);
 const shown=dockReduce(unpinned,{type:'ui/panel',payload:{id:'filters',patch:{open:true}}});
 assert.equal(shown.panels.filters.open,true);
 const docked=dockReduce(shown,{type:'ui/movePanel',payload:{id:'filters',side:'right',beforeId:'activities'}});
 assert.deepEqual(docked.panelOrder.right,['filters','activities','history']);
 assert.deepEqual(docked.panelOrder.left,[]);
 assert.equal(docked.panels.filters.pinned,true);
 assert.equal(docked.panels.activities.open,true);
 assert.equal(a.panels.filters.pinned,true);
});

test('Se descartan preferencias corruptas o paneles desconocidos al restaurar dock',()=>{
 const recovered=safeDockPreferences({panels:{filters:{open:true,pinned:false}},panelOrder:{left:['bogus','filters','filters'],right:['activities','bogus']},dockWidths:{left:-9000,right:360}});
 assert.deepEqual(recovered.panelOrder,{left:['filters'],right:['activities','history']});
 
 assert.equal(recovered.panels.activities.pinned,true);
 assert.ok(recovered.dockWidths.left>0);
});

test('Las acciones de los componentes V9 actualizan el Store institucional y no la planificación',()=>{
 const store=createStore(planningReducer,structuredClone({...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}}));
 const adapter=createPlanningDockAdapter(store);
 const originalPlanning=store.getState().planning;
 adapter.dispatch({type:'ui/panel',payload:{id:'activities',patch:{pinned:false}}});
 
 assert.equal(store.getState().planning,originalPlanning);
 assert.ok(Array.isArray(adapter.getState().ui.panelOrder.left));
});
