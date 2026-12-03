import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {makeActivityTemplate,templateDraft,activityDuration,validateActivityTemplates,catalogMarkup,catalogActivityDraft} from '../../src/planning/activityCatalog.js';
import {activityNameKey} from '../../src/planning/domain.js';
async function fixture(){
 const db=new Map();let count=0,fail=false;
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');db.set(k,v);}};
 const repository=createLocalPlanningRepository({storage,key:'catalog-test'});
 const store=createStore(planningReducer,{...planningInitialState,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`template-${++count}`});await service.initialize();
 return {service,store,repository,get:()=>store.getState().planning,fail:()=>fail=true};
}
test('La plantilla conserva duración inclusiva y asignaciones, no fechas, calendario ni dependencias',()=>{
 const a={id:'a',title:'Examen',start:'2028-02-28',end:'2028-03-01',category:'clases',responsibleAreaId:'area-a',responsiblePersonId:'persona-a',collaboratorAreaIds:['area-b'],collaboratorPersonIds:['persona-b'],calendarIds:['old'],predecessorIds:['old-dependency'],audience:'internal',history:[]};
 const t=makeActivityTemplate(a,'t');assert.equal(t.duration,3);assert.equal(activityDuration(a),3);
 assert.deepEqual(Object.keys(t).sort(),['id','title','category','duration','responsibleAreaId','responsiblePersonId','collaboratorAreaIds','collaboratorPersonIds'].sort());
 assert.deepEqual(t.collaboratorAreaIds,['area-b']);assert.deepEqual(t.collaboratorPersonIds,['persona-b']);
 const p={areas:[{id:'area-a'},{id:'area-b'}],people:[{id:'persona-a',areaId:'area-a'},{id:'persona-b',areaId:'area-b'}],categories:[]};
 const d=templateDraft(t,p,'2029-12-31',['new']);assert.equal(d.end,'2030-01-02');assert.equal(d.responsiblePersonId,'persona-a');assert.deepEqual(d.calendarIds,['new']);assert.equal(d.predecessorIds,undefined);assert.equal(d.audience,undefined);assert.equal(d.id,undefined);
 d.collaboratorAreaIds.push('c');assert.deepEqual(t.collaboratorAreaIds,['area-b']);assert.equal(a.end,'2028-03-01');
});
test('Reutilizar plantilla de un día y limpiar referencias retiradas o inexistentes',()=>{
 const t=makeActivityTemplate({title:'Acta',category:'custom-retirada',start:'2026-01-01',end:'2026-01-01',responsibleAreaId:'area-x',responsiblePersonId:'person-x',collaboratorAreaIds:['area-y'],collaboratorPersonIds:['person-y']},'t');
 const d=templateDraft(t,{areas:[{id:'area-x',deletedAt:'2026-01-01'}],people:[{id:'person-x',areaId:'area-x'}],categories:[]},'2027-06-01');
 assert.equal(d.start,d.end);assert.equal(d.responsibleAreaId,null);assert.equal(d.responsiblePersonId,null);assert.deepEqual(d.collaboratorAreaIds,[]);assert.deepEqual(d.collaboratorPersonIds,[]);assert.equal(d.category,null);
});
test('Guardar y retirar plantillas persiste sin alterar actividades; duplicados y permisos validados',async()=>{
 const f=await fixture(),original=structuredClone(f.get().activities),a=original.find(a=>!a.deletedAt),next=await f.service.saveActivityTemplate(a.id),t=next.activityTemplates[0];
 assert.deepEqual(next.activities,original);assert.deepEqual((await f.repository.load()).activityTemplates,[t]);assert.match(catalogMarkup(next),/data-catalog-search/);
 await assert.rejects(f.service.saveActivityTemplate(a.id),/ya existe/);
 f.store.dispatch(planningActions.ui({role:'alumno'}));await assert.rejects(f.service.removeActivityTemplate(t.id),/consulta/);
 f.store.dispatch(planningActions.ui({role:'administrativo'}));await f.service.removeActivityTemplate(t.id);assert.deepEqual(f.get().activityTemplates,[]);assert.deepEqual(f.get().activities,original);
 f.fail();await assert.rejects(f.service.saveActivityTemplate(a.id),/Cuota llena/);assert.deepEqual(f.get().activityTemplates,[]);
});
test('Validación de catálogo impide identificadores duplicados y duraciones inválidas',()=>{
 const t=makeActivityTemplate({title:'Acta',category:'clases',start:'2026-01-01',end:'2026-01-01'},'t');
 assert.equal(validateActivityTemplates({}),true);assert.throws(()=>validateActivityTemplates({activityTemplates:[t,t]}),/inválida/);assert.throws(()=>validateActivityTemplates({activityTemplates:[{...t,duration:0}]}),/inválida/);
});

test('El catálogo muestra nombres únicos existentes; "Usar actividad" va en la barra de acciones (ronda 20)',async()=>{
 const f=await fixture(),p=f.get(),activities=p.activities.filter(a=>!a.deletedAt).slice(0,2),markup=catalogMarkup({...p,activities});
 assert.equal((markup.match(/type="radio"[^>]*name="catalogSourceActivity"/g)||[]).length,new Set(activities.map(a=>activityNameKey(a.title))).size);
 assert.doesNotMatch(markup,/data-catalog-use/);assert.match(markup,/planning-catalog-toolbar sticky-top/); // ronda 20: "Usar actividad" va en la barra
 assert.doesNotMatch(markup,/data-catalog-save|data-catalog-remove|Añadir desde|<details/);
 const a=activities[0],before=structuredClone(f.get()),draft=catalogActivityDraft(p,a.id,'2029-06-01',['destino']);
 assert.equal(draft.title,a.title);assert.equal(activityDuration(draft),activityDuration(a));assert.deepEqual(draft.calendarIds,['destino']);assert.equal(draft.id,undefined);assert.equal(draft.predecessorIds,undefined);assert.deepEqual(f.get(),before);
 assert.throws(()=>catalogActivityDraft({...p,activities:[{...a,deletedAt:'2026-01-01'}]},a.id,'2029-06-01'),/no disponible/);
});
