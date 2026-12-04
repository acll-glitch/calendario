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
import {newMenuModel} from '../../src/planning/studioBar.js';
import {createPeriodStartMode,PERIOD_START_SELECTION_NOTICE} from '../../src/planning/periodStartMode.js';
import {calendarPeriodActions,periodStartMarks} from '../../src/planning/periodStart.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {createMonthGrid} from '../../src/components/Calendar/MonthGrid.js';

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
function pointerHarness(f){
 const attrs=new Map(),listeners=new Map(),notices=[];
 const doc={addEventListener(type,handler,options){
  listeners.set(type,{handler,...options});options.signal.addEventListener('abort',()=>listeners.delete(type));
 }};
 const root={ownerDocument:doc,setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)};
 const area={contains:node=>!!node?.inCalendar};
 const day=(date,marked=false)=>({inCalendar:true,dataset:{day:date},classList:classList(...(marked?['bg-primary-subtle']:[])),closest(selector){return selector.includes('.range-day[data-day]')?this:null;}});
 const mode=createPeriodStartMode({root,calendar:()=>area,planning:f.service.getPlanning,ui:()=>f.store.getState().ui,save:(id,date)=>f.service.setCalendarPeriodStart(id,date),notify:message=>notices.push(message)});
 const event=(target,extra={})=>({target,detail:1,preventDefault(){this.prevented=true;},stopImmediatePropagation(){this.stopped=true;},...extra});
 return {mode,attrs,listeners,notices,day,event};
}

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

test('R28: + Nuevo ofrece Inicio de periodo solo a administración editable, sin selector de fecha',async()=>{
 for(const role of ['alumno','publico'])assert.deepEqual(newMenuModel(role),[]);
 const item=newMenuModel('administrativo')[0].items.find(item=>item.attrs['data-planning-command']==='period-start');assert.equal(item.label,'Inicio de periodo');assert.equal(item.icon,'flag');
 assert.ok(!newMenuModel('administrativo',{page:'public'})[0].items.some(item=>item.label==='Inicio de periodo'));
 const app=await read('src/planning/app.js');assert.doesNotMatch(app,/kind==='period-start'|field\('Inicio de periodo','periodStart','date'|openDialog\('period-start'/);assert.match(app,/command==='period-start'\)\{periodStartMode.request\(\)/);
});

test('R28: modo banderita exige un único calendario y respeta los permisos',async()=>{
 const f=await fixture(),h=pointerHarness(f),[a,b]=f.service.getPlanning().calendars;
 for(const calendarIds of [[],[a.id,b.id]]){
  f.dispatch({calendarIds});assert.equal(h.mode.request(),false);assert.equal(h.mode.active(),false);assert.equal(h.notices.at(-1),PERIOD_START_SELECTION_NOTICE);
 }
 f.dispatch({calendarIds:[a.id]});assert.equal(h.mode.request(),true);assert.equal(h.attrs.get('data-period-start-mode'),a.id);
 for(const patch of [{role:'alumno'},{role:'publico'},{role:'administrativo',page:'public'}]){f.dispatch(patch);assert.equal(h.mode.start(a.id),false);assert.equal(h.mode.active(),false);}
 assert.deepEqual(f.service.getPlanning().history,[]);
});

test('R28: clic de puntero en un día coloca una sola marca y audita; otro clic la mueve',async()=>{
 const f=await fixture(),h=pointerHarness(f),c=f.service.getPlanning().calendars[0],before=f.service.getPlanning().activities;
 f.dispatch({calendarIds:[c.id]});h.mode.mount();assert.ok(h.listeners.get('click').capture);assert.ok(h.listeners.get('keydown').capture);
 for(const date of ['2026-03-24','2026-04-20']){
  h.mode.request();const event=h.event(h.day(date));await h.listeners.get('click').handler(event);
  assert.equal(event.prevented,true);assert.equal(event.stopped,true);assert.equal(h.mode.active(),false);assert.equal(h.attrs.has('data-period-start-mode'),false);
  assert.equal(f.service.getPlanning().calendars.find(x=>x.id===c.id).periodStart,date);
 }
 const entries=f.service.getHistory();assert.equal(entries.length,2);assert.ok(entries.every(e=>e.entityType==='calendar'&&historyAction(e)==='Actualización'));
 assert.match(historyContent(entries),/Movió inicio de periodo al 20\/04\/2026/);assert.deepEqual(f.service.getPlanning().activities,before);assert.deepEqual((await f.repository.load()).history,f.service.getPlanning().history);
 h.mode.destroy();assert.equal(h.listeners.size,0);
});

test('R28: Escape y clic fuera cancelan la marca sin alterar calendario ni Historial',async()=>{
 const f=await fixture(),h=pointerHarness(f),c=f.service.getPlanning().calendars[0];await f.service.setCalendarPeriodStart(c.id,'2026-03-24');const before=f.service.getPlanning();
 h.mode.start(c.id);const escape=h.event(null,{key:'Escape'});h.mode.keydown(escape);assert.ok(escape.prevented&&escape.stopped);assert.equal(h.mode.active(),false);
 h.mode.start(c.id);const outside=h.event({inCalendar:false});await h.mode.click(outside);assert.equal(h.mode.active(),false);assert.equal(outside.stopped,undefined);
 assert.strictEqual(f.service.getPlanning(),before);assert.equal(f.service.getHistory().length,1);
});

test('R28: no coloca marcas por teclado y el hover se limpia sin borrar fondos de marcas existentes',async()=>{
 const f=await fixture(),h=pointerHarness(f),c=f.service.getPlanning().calendars[0],day=h.day('2026-03-24'),marked=h.day('2026-04-20',true);
 h.mode.start(c.id);h.mode.pointermove(h.event(day));assert.ok(day.classList.contains('bg-primary-subtle'));
 h.mode.pointermove(h.event(marked));assert.equal(day.classList.contains('bg-primary-subtle'),false);h.mode.cancel();assert.ok(marked.classList.contains('bg-primary-subtle'));
 h.mode.start(c.id);const enter=h.event(day,{detail:0});await h.mode.click(enter);assert.ok(enter.stopped);assert.equal(h.mode.active(),true);assert.equal(f.service.getHistory().length,0);
 h.mode.keydown(h.event(day,{key:'ArrowRight'}));assert.equal(h.mode.active(),true);h.mode.cancel();
});

test('R28: Mover desde el menú usa el mismo modo sobre su calendario aunque cambie la consulta',async()=>{
 const f=await fixture(),h=pointerHarness(f),[a,b]=f.service.getPlanning().calendars;await f.service.setCalendarPeriodStart(a.id,'2026-03-24');
 const c=f.service.getPlanning().calendars.find(c=>c.id===a.id),ui=f.store.getState().ui,html=calendarPeriodActions(c,ui);assert.match(html,/data-calendar-period-action="set"[^>]*>[^]*Mover marca/);assert.match(html,/Quitar marca/);
 assert.equal(calendarPeriodActions(b,ui),'');f.dispatch({calendarIds:[b.id]});assert.equal(h.mode.start(c.id),true);await h.mode.click(h.event(h.day('2026-05-01')));
 assert.equal(f.service.getPlanning().calendars.find(c=>c.id===a.id).periodStart,'2026-05-01');assert.equal(f.service.getPlanning().calendars.find(c=>c.id===b.id).periodStart,null);
 const app=await read('src/planning/app.js');assert.match(app,/periodAction.dataset.calendarPeriodAction==='set'\)periodStartMode.start\(calendar.id\)/);
});

test('R28: bandas de actividad no interceptan la colocación sobre el día bajo el puntero',async()=>{
 const f=await fixture(),h=pointerHarness(f),c=f.service.getPlanning().calendars[0],day=h.day('2026-03-24');day.getBoundingClientRect=()=>({left:10,right:30,top:20,bottom:70});
 const week={querySelectorAll:()=>[day]},bar={inCalendar:true,closest:selector=>selector==='.range-week'?week:null};
 h.mode.start(c.id);const event=h.event(bar,{clientX:15,clientY:50});await h.mode.click(event);assert.equal(event.stopped,true);assert.equal(f.service.getPlanning().calendars.find(x=>x.id===c.id).periodStart,'2026-03-24');
});

test('R28: banderas grandes, fondo Bootstrap y tooltip conservado sin crear actividades',async()=>{
 const f=await fixture(),c=f.service.getPlanning().calendars[0];await f.service.setCalendarPeriodStart(c.id,'2026-03-24');const marks=periodStartMarks(f.service.getPlanning(),f.store.getState().ui);
 for(const [maxVisibleLanes,size] of [[2,'fs-6'],[null,'fs-5']]){
  const html=renderMonthBands({year:2026,month:2,activities:[],periodStarts:marks,maxVisibleLanes});assert.match(html,new RegExp('bi-flag-fill text-primary '+size));assert.match(html,/class="range-day position-relative bg-primary-subtle [^"]*"[^>]*data-day="2026-03-24"/);
  assert.ok(html.includes(`title="Inicio de periodo · ${c.name}"`));assert.doesNotMatch(html,/data-event-id|range-overflow/);
 }
 const element={innerHTML:''};createMonthGrid({element}).render({year:2026,month:2,calendar:null,activities:[],periodStarts:marks});assert.match(element.innerHTML,/bi-flag-fill text-primary fs-5/);assert.match(element.innerHTML,/bg-primary-subtle/);
 const css=await read('assets/css/planning.css');assert.match(css,/\[data-period-start-mode\][^{]*\{cursor:url\("data:image\/svg\+xml/);
});
