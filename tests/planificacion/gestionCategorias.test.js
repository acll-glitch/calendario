import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {categoryIsActive,categoryChoices,categoryManagementMarkup} from '../../src/planning/categoryManagement.js';
import {catalogActivityDraft} from '../../src/planning/activityCatalog.js';
import {replicationDefaults,buildCalendarReplica} from '../../src/planning/calendarReplication.js';
async function fixture(){
 const storage=new Map();let count=0;
 const repository=createLocalPlanningRepository({storage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)},key:'category-test'});
 const store=createStore(planningReducer,{...planningInitialState,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`test-${++count}`});await service.initialize();return {store,service,repository,get:()=>store.getState().planning};
}
test('Desactivar categorías base y personalizadas reclasifica actividades, persiste y registra historial de consulta',async()=>{
 const f=await fixture(),s=f.service,original=structuredClone(f.get().activities);
 await s.setCategoryActive('clases',false);assert.equal(categoryIsActive(f.get(),'clases'),false);assert.deepEqual(f.get().activities,original.map(a=>a.category==='clases'?{...a,category:null}:a));
 assert.equal(categoryIsActive(await f.repository.load(),'clases'),false);
 assert.ok(!categoryChoices(f.get()).some(c=>c.id==='clases'));assert.ok(categoryChoices(f.get(),'clases').some(c=>c.id==='clases'));
 assert.match(categoryManagementMarkup(f.get(),{filter:'inactive',search:'CLASES'}),/data-category-toggle-state="clases">Activar/);
 assert.doesNotMatch(categoryManagementMarkup(f.get(),{filter:'active'}),/data-category-toggle-state="clases"/);
 await s.setCategoryActive('clases',true);assert.ok(f.get().activities.filter(a=>original.some(x=>x.id===a.id&&x.category==='clases')).every(a=>a.category===null));
 const next=await s.addCategory({name:'Ejemplo categoría',color:'#123456'}),id=next.categories.find(c=>c.label==='Ejemplo categoría').id;
 await s.setCategoryActive(id,false);assert.equal(categoryIsActive(f.get(),id),false);await s.setCategoryActive(id,true);assert.equal(categoryIsActive(f.get(),id),true);
});
test('Categorías inactivas no se asignan a actividades nuevas ni a existentes',async()=>{
 const f=await fixture(),s=f.service,a=f.get().activities.find(a=>a.category==='clases'&&!a.deletedAt);
 await s.setCategoryActive('clases',false);
 await assert.rejects(s.saveActivity({...a,id:undefined,title:'Nueva actividad de ensayo'},{acceptHolidays:true}),/inactiva/);
 await assert.rejects(s.saveActivity({...a,title:'Actividad existente editada'},{acceptHolidays:true}),/inactiva/);await s.saveActivity({...f.get().activities.find(x=>x.id===a.id),title:'Actividad existente editada'},{acceptHolidays:true});assert.equal(f.get().activities.find(x=>x.id===a.id).category,null);
 assert.equal(catalogActivityDraft(f.get(),a.id,'2030-01-01').category,null);
 const source=f.get().calendars.find(c=>a.calendarIds.includes(c.id)),replica=buildCalendarReplica(f.get(),source.id,{...replicationDefaults(source,f.get()),name:'Ensayo de categorías 2035',start:'2035-01-01',copyCategories:true},(()=>{let n=0;return()=>`rep-${++n}`;})());
 assert.ok(replica.activities.length);assert.ok(replica.activities.every(x=>x.category!=='clases'));
});
test('Gestión exclusiva del rol administrativo y Sin clasificar no se desactiva',async()=>{
 const f=await fixture();await assert.rejects(f.service.setCategoryActive('sin_clasificar',false),/No se puede/);
 f.store.dispatch(planningActions.ui({role:'alumno'}));await assert.rejects(f.service.setCategoryActive('clases',false),/consulta/);
 assert.equal(categoryIsActive(f.get(),'clases'),true);
});

test('Reactivar no reasigna; historial por calendario y actividad; las constancias no cambian al editar',async()=>{
 const f=await fixture(),s=f.service,a=f.get().activities.find(a=>a.category==='clases'&&!a.deletedAt);
 await s.setCategoryActive('clases',false);const entry=s.getHistory()[0];
 assert.ok(entry.activityChanges.some(m=>m.entityId===a.id));assert.ok(s.getHistory(a.id).some(e=>e.id===entry.id));
 assert.ok(s.getHistory(null,{calendarId:a.calendarIds[0]}).some(e=>e.id===entry.id));
 await s.setCategoryActive('clases',true);assert.equal(f.get().activities.find(x=>x.id===a.id).category,null);

 await s.saveActivity({...f.get().activities.find(x=>x.id===a.id),title:'Cambio posterior de prueba'},{acceptHolidays:true});
 assert.equal(s.undoChange,undefined);assert.ok(s.getHistory().some(e=>e.id===entry.id));
});
