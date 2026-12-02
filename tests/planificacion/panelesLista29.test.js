import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {newActivityDateDraft,renameActivityNameChanges} from '../../src/planning/activityNames.js';
import {iconDescriptor} from '../../src/planning/iconControls.js';

async function fixture(){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 let saved,fail=false;
 const service=createPlanningService({store,repository:{load:async()=>null,save:async value=>{if(fail)throw Error('Sin espacio');saved=structuredClone(value);}}});
 await service.initialize();
 const add=async(title,start,category='clases')=>{await service.saveActivity({title,category,start,end:start,audience:'internal',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[],responsibilityType:'area',calendarIds:[]});return service.getPlanning().activities.at(-1);};
 return {store,service,add,persisted:()=>saved,fail:()=>{fail=true;}};
}

test('Agregar fecha propone los mismos datos sin fechas, calendarios, Id ni dependencias',()=>{
 const activity={id:'a',title:'Actividad',category:'clases',responsibleAreaId:'area',responsiblePersonId:'persona-'+'area'+'-A',collaboratorAreaIds:[],audience:'internal',responsibilityType:'area',start:'2026-05-01',end:'2026-05-02',calendarIds:['c'],predecessorIds:['b']};
 const draft=newActivityDateDraft(activity);
 assert.deepEqual(draft,{title:'Actividad',category:'clases',responsibleAreaId:'area',responsiblePersonId:'persona-'+'area'+'-A',collaboratorAreaIds:[],audience:'internal',responsibilityType:'area',start:'',end:'',calendarIds:[]});
 involvedAreaIds(draft).push('otra');assert.deepEqual(involvedAreaIds(activity),['area']);
});

test('Renombrar todas las fechas de una categoría es persistente y se deshace como un solo cambio',async()=>{
 const f=await fixture(),a=await f.add('Nombre compartido','2026-05-02'),b=await f.add('NÓMBRE compartido','2027-07-03'),other=await f.add('Nombre compartido','2026-08-03','matricula');
 const retired=await f.add('Nombre compartido','2026-09-01');await f.service.deleteActivity(retired.id);
 const before=structuredClone(f.service.getPlanning()),historySize=before.history.length;
 await f.service.renameActivityName('clases',a.title,'  Nombre nuevo  ');
 const after=f.service.getPlanning(),entry=after.history.at(-1);
 assert.equal(after.history.length,historySize+1);assert.equal(entry.batch.length,2);
 for(const id of [a.id,b.id])assert.deepEqual(after.activities.find(x=>x.id===id),{...before.activities.find(x=>x.id===id),title:'Nombre nuevo'});
 for(const id of [other.id,retired.id])assert.deepEqual(after.activities.find(x=>x.id===id),before.activities.find(x=>x.id===id));
 assert.deepEqual(f.persisted(),after);
 await f.service.undoChange(entry.id);
 assert.deepEqual(f.service.getPlanning().activities,before.activities);assert.deepEqual(f.persisted(),f.service.getPlanning());
});

test('Renombrar valida nombre, duplicados de categoría, permisos y escritura sin cambios parciales',async()=>{
 const f=await fixture(),a=await f.add('Renombrable','2026-05-02');await f.add('Otro nombre','2026-05-04');
 const before=structuredClone(f.service.getPlanning());
 for(const name of ['', '  ', 'x'.repeat(121), 'ÓTRO NOMBRE'])await assert.rejects(f.service.renameActivityName(a.category,a.title,name),/nombre/i);
 assert.deepEqual(f.service.getPlanning(),before);assert.deepEqual(f.persisted(),before);
 assert.deepEqual(renameActivityNameChanges(before,a.category,a.title,a.title),[]);
 await f.add('Nombre solo en otra categoría','2026-06-02','matricula');
 assert.equal(renameActivityNameChanges(f.service.getPlanning(),a.category,a.title,'Nombre solo en otra categoría').length,1);
 f.store.dispatch(planningActions.ui({role:'publico'}));await assert.rejects(f.service.renameActivityName(a.category,a.title,'Nuevo'),/consulta/);
 f.store.dispatch(planningActions.ui({role:'administrativo'}));const current=structuredClone(f.service.getPlanning());
 f.fail();await assert.rejects(f.service.renameActivityName(a.category,a.title,'Nuevo'),/espacio/);assert.deepEqual(f.service.getPlanning(),current);assert.deepEqual(f.persisted(),current);
});

test('Resaltar y las nuevas acciones usan iconos con nombres accesibles',()=>{
 const button=attribute=>({matches:s=>s.split(',').some(selector=>selector===`[${attribute}]`),getAttribute:()=>null});
 assert.deepEqual(iconDescriptor(button('data-highlight')),{icon:'highlighter',label:'Resaltar',tooltip:'Resaltar'});
 for(const [attribute,icon,label] of [['data-tree-add-date','calendar-plus','Agregar fecha'],['data-tree-rename','pencil-square','Renombrar'],['data-tree-add-category','plus-lg','Agregar actividad']])assert.deepEqual(iconDescriptor(button(attribute)),{icon,label});
});
