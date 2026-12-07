import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {historyContent,historyFilters} from '../../src/planning/historyPanel.js';
import {categoryRecords,categoryManagementMarkup} from '../../src/planning/categoryManagement.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {toggleCategoryNames} from '../../src/planning/nameSelection.js';
import {buildCalendarReplica} from '../../src/planning/calendarReplication.js';
const read=file=>readFile(new URL('../../'+file,import.meta.url),'utf8');
async function fixture(){
 const db=new Map(),repository=createLocalPlanningRepository({storage:{getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),page:'admin',role:'administrativo'}});
 const service=createPlanningService({store,repository});await service.initialize();return {service,store,repository,db};
}
test('R27: Historial solo consulta; constancias antiguas se leen y filtran sin acciones ni promesas',async()=>{
 const f=await fixture(),c=f.service.getPlanning().calendars[0];await f.service.saveCalendar({...c,name:'Calendario renombrado R27'});
 assert.equal(f.service.undoChange,undefined);assert.equal(f.service.restoreCalendar,undefined);assert.equal(f.service.restoreActivity,undefined);
 const entries=f.service.getHistory();assert.ok(entries.every(e=>!Object.hasOwn(e,'undo')));assert.match(historyContent(entries),/Calendario renombrado R27/);
 const historic={...entries[0],operation:'deshacer',undo:{allowed:true,message:'Deshacer'}};
 assert.doesNotMatch(historyContent([historic])+historyFilters({...f.service.getPlanning(),history:[historic]}),/deshac|revert|restaur|data-undo/iu);
 const oldPlanning={...f.service.getPlanning(),history:[historic]};f.store.dispatch(planningActions.replace(oldPlanning));
 assert.equal(f.service.getHistory(null,{operation:'historical-change'}).length,1);assert.ok(!Object.hasOwn(f.service.getHistory()[0],'undo'));assert.deepEqual(f.service.getPlanning().history,[historic]);
 const source=await read('src/planning/app.js');assert.doesNotMatch(source,/confirmUndo|undoChange|data-undo-change|Puedes deshacer|Podrás deshacer|Deshacer cambio/);
 const styles=await read('assets/css/planning.css')+await read('assets/css/appstudio-shell.css');assert.doesNotMatch(styles,/data-undo-change|planning-history-undo/);
});
test('R27: desactivar deja category null, conserva responsables y no recupera al reactivar',async()=>{
 const f=await fixture(),initial=f.service.getPlanning(),members=initial.activities.filter(a=>a.category==='clases');
 await f.service.setCategoryActive('clases',false);let p=f.service.getPlanning();
 for(const before of members){const a=p.activities.find(x=>x.id===before.id);assert.deepEqual(a,{...before,category:null});}
 const change=p.history.at(-1);assert.equal(change.activityChanges.length,members.length);assert.ok(change.activityChanges.every(x=>x.after.category===null));
 await f.service.setCategoryActive('clases',true);p=f.service.getPlanning();assert.ok(members.every(a=>p.activities.find(x=>x.id===a.id).category===null));
 const form=members[0];await f.service.saveActivity({...p.activities.find(a=>a.id===form.id),title:'Sin categoría R27'},{acceptHolidays:true});assert.equal(f.service.getPlanning().activities.find(a=>a.id===form.id).category,null);
 assert.deepEqual(await f.repository.load(),f.service.getPlanning());
});
test('R27: Sin clasificar es visual en árbol y filtros, no existe en catálogo ni panel de categorías',async()=>{
 const f=await fixture(),p=f.service.getPlanning();assert.ok(!categoryRecords(p).some(c=>c.id==='sin_clasificar'));assert.doesNotMatch(categoryManagementMarkup(p,{filter:'all'}),/Sin clasificar|no se desactiva/);
 const a=p.activities[0];await f.service.saveActivity({...a,category:null},{acceptHolidays:true});const next=f.service.getPlanning(),items=[next.activities.find(x=>x.id===a.id)];
 const tree=activityTreeMarkup({activities:items,categories:activityCategories,ui:{},renderOccurrence:a=>a.title});assert.match(tree,/Sin clasificar/);assert.match(tree,/data-category-filter value="sin_clasificar"/);
 const patch=toggleCategoryNames(items,{},'sin_clasificar',true);assert.ok(visibleActivities(next,queryOptions({...f.store.getState().ui,...patch})).some(x=>x.id===a.id));assert.deepEqual(visibleActivities(next,{role:'administrativo',categories:[null]}).map(x=>x.id),[a.id]);
 assert.match(activityTreeMarkup({activities:items,categories:activityCategories,ui:{}}),/Sin clasificar/);
 const app=await read('src/planning/app.js');assert.match(app,/quedarán sin categoría y no se recuperarán al reactivarla/);assert.match(app,/Ver actividades/);assert.doesNotMatch(app,/name="category" required/);
});
test('R27: réplicas sin categorías quedan null',()=>{
 const p=createReferencePlanning(),source=p.calendars[0];p.activities=p.activities.filter(a=>a.calendarIds.includes(source.id)).slice(0,1);let id=0;
 const result=buildCalendarReplica(p,source.id,{name:'Copia R27',start:'2030-01-01',copyCategories:false},()=>`r27-${++id}`);
 assert.ok(result.activities.every(a=>a.category===null));assert.ok(result.activities.every(a=>a.responsibleAreaId&&a.responsiblePersonId));
});
test('R27: retirar no expone una vía para reactivar actividades o calendarios',async()=>{
 const f=await fixture(),p=f.service.getPlanning(),a=p.activities[0],c=p.calendars[0];await f.service.deleteActivity(a.id);await f.service.deleteCalendar(c.id);
 await assert.rejects(f.service.saveActivity(a,{acceptHolidays:true}),/retirada/);await assert.rejects(f.service.saveCalendar(c),/no encontrado/);assert.ok(f.service.getPlanning().activities.find(x=>x.id===a.id).deletedAt);assert.ok(f.service.getPlanning().calendars.find(x=>x.id===c.id).deletedAt);
 assert.doesNotMatch(historyContent(f.service.getHistory()),/data-undo|restaur|revert|deshac/iu);
});
