import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {clearFavoriteActivities,saveImportantActivities,loadImportantActivities,IMPORTANT_STORAGE_KEY} from '../../src/planning/studentTools.js';
import {syncClearFavorites} from '../../src/planning/highlightControls.js';
import {historyActions,historyAction,historyDescription,historyMatches} from '../../src/planning/history.js';
import {historyFilters,historyContent} from '../../src/planning/historyPanel.js';
import {iconDescriptor,syncCompactAction} from '../../src/planning/iconControls.js';

const read=file=>readFile(new URL('../../'+file,import.meta.url),'utf8');
async function fixture(){
 const db=new Map(),storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)};
 const repository=createLocalPlanningRepository({storage});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),page:'admin',role:'administrativo'}});
 const service=createPlanningService({store,repository});await service.initialize();
 return {storage,repository,store,service,dispatch:patch=>store.dispatch(planningActions.ui(patch))};
}
const classList=(...initial)=>{
 const values=new Set(initial);
 return {add:(...items)=>items.forEach(item=>values.add(item)),remove:(...items)=>items.forEach(item=>values.delete(item)),contains:item=>values.has(item)};
};
test('R28: quitar favoritas borra todas, incluso fuera de filtros, sin modificar datos ni Historial',async()=>{
 const f=await fixture(),ids=f.service.getPlanning().activities.slice(0,3).map(a=>a.id),planning=f.service.getPlanning();
 saveImportantActivities(f.storage,[...ids,'fuera-de-la-vista']);
 f.dispatch({role:'alumno',importantActivityIds:[...ids,'fuera-de-la-vista'],onlyFavorites:true,dateFrom:'2035-01-01',dateTo:'2035-01-02',highlightedActivityIds:[ids[0]]});
 const before=f.store.getState().ui;
 assert.equal(clearFavoriteActivities({storage:f.storage,ui:before,dispatch:f.dispatch}),true);
 assert.deepEqual(loadImportantActivities(f.storage),[]);assert.deepEqual(f.store.getState().ui.importantActivityIds,[]);assert.equal(f.store.getState().ui.onlyFavorites,false);
 assert.strictEqual(f.service.getPlanning(),planning);assert.deepEqual(f.service.getPlanning().history,[]);
 assert.equal(f.store.getState().ui.dateFrom,before.dateFrom);assert.equal(f.store.getState().ui.dateTo,before.dateTo);
 assert.equal(f.storage.getItem(IMPORTANT_STORAGE_KEY),'[]');
});

test('R28: botón de favoritas cuenta todas, se oculta a cero y no se ofrece a otros roles',async()=>{
 const label={},button={hidden:false,querySelector:()=>label};
 syncClearFavorites(button,['a','b','a']);assert.equal(button.hidden,false);assert.equal(label.textContent,'Quitar favoritas (2)');
 syncClearFavorites(button,['b']);assert.equal(label.textContent,'Quitar favoritas (1)');
 syncClearFavorites(button,[]);assert.equal(button.hidden,true);syncClearFavorites(null,[]);
 for(const role of ['publico','administrativo'])assert.equal(clearFavoriteActivities({ui:{role},storage:{setItem:()=>assert.fail('No debe escribir')},dispatch:()=>assert.fail('No debe cambiar estado')}),false);
 for(const page of ['administracion.html','publico.html']){
  const html=await read(page),button=html.match(/<button[^>]+data-clear-favorites[^>]*>/)?.[0];
  assert.match(button,/class="btn btn-sm btn-outline-primary align-self-start"/);assert.match(button,/data-roles="alumno" hidden/);
  assert.match(html,/data-clear-selection[\s\S]*data-clear-favorites/);
 }
 const app=await read('src/planning/app.js'),handler=app.slice(app.indexOf("if(e.target.closest('[data-clear-favorites]')"),app.indexOf("if(e.target.closest('[data-clear-selection]')"));
 assert.doesNotMatch(handler,/openConfirmation|notify\('/);assert.match(handler,/clearFavoriteActivities/);
});

test('R28: CAMBIOS tiene nombres fijos; las demás acciones muestran Actualización y su detalle',()=>{
 const expected={CR:'Creación',ED:'Actualización',RT:'Retiro',RS:'Recuperación',AC:'Activación',DA:'Desactivación',PB:'Publicación',DP:'Paso a borrador',RP:'Replicación',EL:'Eliminación'};
 assert.deepEqual(historyActions,expected);
 for(const [operation,label] of Object.entries(expected))assert.equal(historyAction({operation}),label);
 for(const operation of ['renombrar','reprogramación','marca de inicio','mover sucesoras','vincular','desvincular','deshacer','restaurar','AS','DV','Cambio anterior','registró cambio anterior','historical-change']){
  const entry={operation,before:{title:'Antes'},after:{title:'Después'}};
  assert.equal(historyAction(entry),'Actualización');assert.ok(historyDescription(entry));
  assert.doesNotMatch(historyContent([{...entry,entityName:'Actividad',entityType:'activity'}]),/Cambio anterior|registró cambio anterior/iu);
 }
 assert.equal(historyAction({operation:'creación'}),'Creación');assert.equal(historyAction({operation:'vuelta a borrador'}),'Paso a borrador');
 assert.equal(historyDescription({operation:'marca de inicio',summary:'Movió inicio de periodo al 24/03/2026'}),'Movió inicio de periodo al 24/03/2026');
 assert.match(historyDescription({operation:'renombrar',before:{title:'Antes'},after:{title:'Después'}}),/Antes → Después/);
});

test('R28: filtro de acciones solo ofrece los nombres presentes y conserva operaciones guardadas',async()=>{
 const f=await fixture(),p=f.service.getPlanning();
 const entries=['CR','creación','renombrar','marca de inicio','deshacer','RT','retiro'].map((operation,i)=>({id:String(i),entityType:'activity',entityId:p.activities[0].id,entityName:'Álgebra',operation,at:`2026-12-01T12:00:0${i}Z`}));
 f.store.dispatch(planningActions.replace({...p,history:entries}));
 const filtered=f.service.getHistory(null,{operation:'ED'});assert.deepEqual(filtered.map(e=>e.operation),['deshacer','marca de inicio','renombrar']);
 const html=historyFilters({...p,history:entries}),select=html.split('data-history-operation>')[1].split('</select>')[0];
 assert.equal((select.match(/Actualización/g)||[]).length,1);assert.equal((select.match(/Creación/g)||[]).length,1);assert.match(select,/>Retiro</);assert.doesNotMatch(select,/Publicación|Eliminación|Cambio anterior|Renombrar/);
 assert.deepEqual(f.service.getPlanning().history,entries);assert.equal(f.service.getHistory()[0].id,'6');
});

test('R28: buscador de Historial ignora tildes y mayúsculas en todos los nombres afectados',()=>{
 for(const [entityType,name,query] of [['activity','Evaluación final','EVALUACION'],['calendar','Admisión 2026','ADMISION'],['category','Matrícula','matricula'],['area','Tesorería','tesoreria'],['almanac','Aniversario de Arequipa','aniversario']]){
  assert.equal(historyMatches({entityType,entityName:name},query),true);
  assert.equal(historyMatches({entityType,after:{nombre:name}},query),true);
 }
 assert.equal(historyMatches({entityName:'Nombre nuevo',before:{title:'Álgebra antigua'}},'ALGEBRA'),true);
 assert.equal(historyMatches({entityName:'Renombrar',batch:[{before:{title:'Álgebra'},after:{title:'Cálculo'}}]},'calculo'),true);
 assert.equal(historyMatches({entityName:'Categoría',activityChanges:[{after:{title:'Matemáticas'}}]},'MATEMATICAS'),true);
 assert.equal(historyMatches({entityName:'Matemáticas',operation:'retiro'},'retiro'),false);
});

test('R28: búsqueda se combina con calendario, acción e Historial de actividad',async()=>{
 const f=await fixture(),p=f.service.getPlanning(),[a,b]=p.activities,[c,d]=p.calendars;
 const entry=(id,entityId,operation,calendarId,title)=>({id,entityType:'activity',entityId,operation,entityName:title,before:null,after:{id:entityId,title,calendarIds:[calendarId]}});
 const entries=[entry('1',a.id,'CR',c.id,'Evaluación final'),entry('2',a.id,'renombrar',c.id,'Evaluación final'),entry('3',a.id,'ED',d.id,'Evaluación final'),entry('4',b.id,'ED',c.id,'Evaluación final'),entry('5',a.id,'ED',c.id,'Otra actividad')];
 f.store.dispatch(planningActions.replace({...p,history:entries}));
 const result=f.service.getHistory(a.id,{calendarId:c.id,operation:'ED',search:' EVALUACION '});assert.deepEqual(result.map(e=>e.id),['2']);
 const noResults=f.service.getHistory(a.id,{calendarId:c.id,operation:'RT',search:'evaluacion'});
 assert.equal(historyContent(noResults,{search:'evaluacion'}),'<p>No hay cambios con esta búsqueda.</p>');
 const html=historyFilters(f.service.getPlanning(),{activityId:a.id,search:'Evaluación',entries:result});
 assert.match(html,/class="planning-search mb-2"/);assert.match(html,/type="search" data-history-search value="Evaluación"/);assert.match(html,/Historial de actividad/);
 const app=await read('src/planning/app.js');assert.match(app,/subject=inDialog\?dialog.subject:historySubject/);assert.match(app,/\[data-history-results\]'\).innerHTML=historyContent/);
});

test('R28: lápices y tachos usan Bootstrap compacto sin perder nombre accesible',async()=>{
 for(const icon of ['pencil','pencil-square','trash']){
  const attrs=new Map([['aria-label','Editar actividad']]),button={classList:classList('planning-icon-button'),hasAttribute:k=>attrs.has(k),setAttribute:(k,v)=>attrs.set(k,v)};
  assert.equal(syncCompactAction(button,icon),true);
  for(const name of ['btn','btn-sm','px-1','py-1','lh-1'])assert.ok(button.classList.contains(name));
  assert.equal(button.classList.contains('planning-icon-button'),false);assert.equal(attrs.get('aria-label'),'Editar actividad');assert.ok(attrs.has('data-compact-icon'));
 }
 assert.equal(syncCompactAction({},'star'),false);
 const styles=await read('assets/css/planning.css');assert.match(styles,/button\[data-compact-icon\]\{[^}]*32px[^}]*font-size:inherit!important/);
 const source=await read('src/planning/iconControls.js');assert.match(source,/'\[data-remove-holiday\]','trash'/);assert.match(source,/'\[data-edit-current\],\[data-gantt-edit\]','pencil'/);
 const attrs={getAttribute:name=>name==='aria-pressed'?'false':null,matches:selector=>selector.split(',').includes('[data-edit-current]')};assert.equal(iconDescriptor(attrs).label,'Editar actividad');
});
