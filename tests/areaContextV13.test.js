import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {areaContexts,calendarBelongsToArea} from '../src/domain/areaContext.js';
import {selectVisibleActivities} from '../src/state/selectors.js';
import {createCategoryService} from '../src/services/categoryService.js';
import {activityCategories} from '../src/domain/activityCategories.js';
import {prepareBackup} from '../src/domain/backupImport.js';
import {createExportService} from '../src/services/exportService.js';

const calendar=(id,kind,category,extra={})=>({id,title:id,group:'Pregrado',start:'2026-03-01',weeks:16,kind,activities:[{id:id+'-a',title:'Evento',category,start:'2026-04-06',end:'2026-04-08',...extra}]});
const storage=()=>{const db=new Map();return {getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),data:db};};

test('V8: TODOS consulta todas las áreas; cada área filtra sin modificar datos',()=>{
 const original=[calendar('Regular académico','academic','clases'),calendar('Admisión 2026','academic','admision'),calendar('Pagos 2026-I','treasury','pago')];
 const store=createStore(reducer,initialState);store.dispatch(actions.hydrate(original));
 assert.equal(store.getState().ui.area,'todos');
 assert.equal(selectVisibleActivities(store.getState()).length,3);
 store.dispatch(actions.setArea('gestion'));
 assert.deepEqual(store.getState().ui.selectedCalendarIds,['Regular académico']);
 assert.equal(selectVisibleActivities(store.getState()).length,1);
 store.dispatch(actions.setArea('administracion'));
 assert.equal(selectVisibleActivities(store.getState()).length,2);
 store.dispatch(actions.setArea('todos'));
 assert.equal(selectVisibleActivities(store.getState()).length,3);
 store.dispatch(actions.setArea('inexistente'));
 assert.equal(store.getState().ui.area,'todos');
 assert.ok(Object.hasOwn(areaContexts,'direccion'));
 assert.equal(store.getState().calendars.length,3);
});

test('actividades internas están excluidas de la vista pública y bloqueadas para edición',()=>{
 const c=calendar('Regular','academic','clases',{audience:'internal'}),store=createStore(reducer,initialState);
 store.dispatch(actions.hydrate([c]));
 assert.equal(selectVisibleActivities(store.getState()).length,1);
 store.dispatch(actions.setAccessMode('public'));
 assert.equal(selectVisibleActivities(store.getState()).length,0);
 const previous=store.getState().calendars;
 store.dispatch(actions.upsertActivity(c.id,{...c.activities[0],title:'Modificación prohibida'}));
 assert.equal(store.getState().calendars,previous);
 store.dispatch(actions.setAccessMode('admin'));assert.equal(selectVisibleActivities(store.getState()).length,1);
});

test('categorías propias y respaldo JSON versión 2 son transportables y compatibles con v1',()=>{
 const memory=storage(),service=createCategoryService({storage:memory,key:'v2-cat-test'});
 const id=service.create('Gestión administrativa','#146f8d');assert.ok(activityCategories[id]);
 const c=calendar('Regular','academic',id);
 let data;
 const exporter=createExportService({download:text=>data=text});
 exporter.backup([c],service.list());
 const file=JSON.parse(data);assert.equal(file.version,2);assert.equal(file.categories[0].id,id);
 const parsed=prepareBackup(data);
 assert.equal(parsed.categories[0].color,'#146f8d');assert.equal(parsed.calendars[0].activities[0].category,id);
 assert.throws(()=>prepareBackup(JSON.stringify({...file,categories:[{...file.categories[0],color:'wrong'}]})));
 exporter.backup([calendar('Regular','academic','clases')]);assert.equal(JSON.parse(data).version,1);
 assert.equal(prepareBackup(data).calendarCount,1);
});

test('importación de respaldo ampliado conserva actividades y categorías propias',async()=>{
 const {createLocalCalendarRepository}=await import('../src/repositories/localCalendarRepository.js');
 const {createCalendarService}=await import('../src/services/calendarService.js');
 const memory=storage(),catService=createCategoryService({storage:memory,key:'v2-import-cats'});
 const id=catService.create('Proceso de revisión','#345e9f');
 const c=calendar('Regular','academic',id);
 const exporter=createExportService({download:text=>memory.setItem('backup',text)});
 exporter.backup([c],catService.list());
 const prepared=prepareBackup(memory.getItem('backup'));
 catService.replace([]);
 const store=createStore(reducer,initialState);
 const repo=createLocalCalendarRepository({storage:memory,key:'v2-import-calendar'});
 const svc=createCalendarService({store,repository:repo,categoryService:catService,sampleFactory:()=>[],referenceFactory:()=>[]});
 svc.initialize();svc.importBackup(prepared.calendars,prepared.categories);
 assert.ok(catService.list().some(c=>c.id===id));
 assert.equal(store.getState().calendars[0].activities[0].category,id);
 assert.equal(repo.load()[0].activities[0].category,id);
 svc.destroy();
});
