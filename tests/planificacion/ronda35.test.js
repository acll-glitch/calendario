import test from 'node:test';
import assert from 'node:assert/strict';
import {GANTT_SCALES,ganttScale,shortGanttDate,ganttCategoryGroups,createGanttGroupState,ganttBarGeometry} from '../../src/components/Gantt/ganttPresentation.js';
import {ganttToolbarMarkup} from '../../src/components/Gantt/ganttToolbar.js';
import {ganttRowsMarkup,ganttTableHeader} from '../../src/components/Gantt/ganttRows.js';
import {ganttAlmanacMarkup,ganttTodayMarkup} from '../../src/components/Gantt/almanacMarkup.js';
import {createDependencyControls} from '../../src/components/Gantt/dependencyControls.js';
import {drawDependencyArrows} from '../../src/components/Gantt/dependencyArrows.js';
import {getGanttTimeline,fitGanttTimeline} from '../../src/domain/ganttTimeline.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';
import {planningInitialState} from '../../src/planning/state.js';
const range={from:'2027-01-01',to:'2027-12-31'},ui={accessMode:'admin',area:'general',planningRange:range,ganttScale:'months',visibleMonth:'all'};
const activity=(id,category='clases',extra={})=>({id,calendarId:'institutional',activityNumber:Number(id)||1,title:'Actividad '+id,category,start:'2027-01-06',end:'2027-01-08',editable:true,predecessorIds:[],...extra});
function fixture(activities=[activity('1'),activity('2','matricula')]){
 const state={ui,calendars:[{activities}]},controls=createDependencyControls({store:{getState:()=>state}}),groups=ganttCategoryGroups(activities),groupState=createGanttGroupState(),t=fitGanttTimeline(getGanttTimeline(ui,activities),1200,400);
 const render=()=>ganttRowsMarkup({groups,groupState,t,ui,controls,dependencyAdmin:true});return {activities,controls,groups,groupState,t,render};
}

test('R35: una sola barra Bootstrap sin caja Cronograma ni filas antiguas de herramientas',()=>{const f=fixture(),html=ganttToolbarMarkup({ui,activities:f.activities,dependencyToolbar:f.controls.toolbar(),allowFullscreen:true});assert.equal((html.match(/data-gantt-toolbar>/g)||[]).length,1);assert.doesNotMatch(html,/Cronograma|isur-gantt-caption|isur-gantt-scale|gantt-dependency-tools/);assert.match(html,/data-chain-action="link"/);assert.match(html,/data-chain-action="unlink"/);assert.match(html,/btn-group btn-group-sm/);assert.match(html,/data-gantt-expand-all title="Expandir todo"/);assert.match(html,/data-gantt-collapse-all title="Contraer todo"/);assert.match(html,/data-gantt-count>2 actividades visibles/);assert.match(html,/title="Pantalla completa"/);});

test('R35: tres escalas y alias de Mes, con selector y navegación de mes',()=>{assert.deepEqual(GANTT_SCALES,[['year','Año'],['months','Mes'],['weeks','Semana']]);assert.equal(ganttScale('month'),'months');assert.equal(ganttScale('months'),'months');for(const [value,label] of GANTT_SCALES){const html=ganttToolbarMarkup({ui:{...ui,ganttScale:value},activities:[]});assert.equal((html.match(/data-gantt-scale=/g)||[]).length,3);assert.match(html,new RegExp(`data-gantt-scale="${value}" aria-pressed="true">${label}`));if(value==='year')assert.doesNotMatch(html,/data-gantt-focus-month/);else assert.match(html,/data-gantt-month="-1"/);}const fullscreen=ganttToolbarMarkup({ui,activities:[],fullscreen:true,allowFullscreen:true});assert.match(fullscreen,/title="Salir de pantalla completa"/);});

test('R35: contador de marcadas oculto a cero y controles conservan los permisos existentes',()=>{const f=fixture();assert.match(f.controls.toolbar(),/data-marked-count hidden>0 marcadas/);assert.doesNotMatch(f.controls.number({...f.activities[0],editable:false},0),/type="checkbox"/);assert.match(f.controls.number(f.activities[0],0),/type="checkbox"/);const readonly=createDependencyControls({store:{getState:()=>({ui:{...ui,canEditActivities:false},calendars:[{activities:f.activities}]})}});assert.equal(readonly.toolbar(),'');});

test('R35: tabla N.º, Actividad, Inicio, Fin y Pred.; sin columna Id',()=>{const html=ganttTableHeader(true);assert.match(html,/N.º/);assert.match(html,/>Actividad</);assert.match(html,/>Inicio</);assert.match(html,/>Fin</);assert.match(html,/title="Predecesoras" aria-label="Predecesoras">Pred\.</);assert.doesNotMatch(html,/>Id<|isur-gantt-id/);});

test('R35: fechas cortas sin cruce y con cruce de año, sin puntos suspensivos',()=>{assert.equal(shortGanttDate('2027-01-06',range),'06/01');const cross={from:'2027-10-01',to:'2028-03-31'};assert.equal(shortGanttDate('2027-10-06',cross),'06/10/27');assert.equal(shortGanttDate('2028-01-06',cross),'06/01/28');});

test('R35: grupos plegados inicialmente, con cantidad, rango y barra resumen',()=>{const f=fixture([activity('1'),activity('2','clases',{start:'2027-03-01',end:'2027-04-15'}),activity('3','pago')]),result=f.render();assert.equal(f.groups.length,2);assert.equal(f.groups.find(g=>g.id==='clases').count,2);assert.equal(f.groups[0].start,'2027-01-06');assert.equal(f.groups[0].end,'2027-04-15');assert.match(result.html,/2 actividades/);assert.equal((result.html.match(/aria-expanded="false"/g)||[]).length,2);assert.equal((result.html.match(/data-gantt-summary=/g)||[]).length,2);assert.deepEqual(result.visibleActivities,[]);assert.doesNotMatch(result.html,/data-gantt-key|data-dependency-mark/);assert.match(result.html,/bi-chevron-right/);});

test('R35: abrir/cerrar grupo, abrir todos/cerrar todos y estado por instancia de página',()=>{const f=fixture();f.groupState.toggle('clases');assert.equal(f.render().visibleActivities.length,1);assert.match(f.render().html,/bi-chevron-down/);assert.equal(f.groupState.isExpanded('clases'),true);assert.equal(f.render().visibleActivities.length,1);f.groupState.toggle('clases');assert.equal(f.render().visibleActivities.length,0);f.groupState.expandAll(f.groups);assert.equal(f.render().visibleActivities.length,2);const fresh=createGanttGroupState();assert.equal(fresh.isExpanded('clases'),false);f.groupState.collapseAll();assert.equal(f.render().visibleActivities.length,0);});

test('R35: categorías en español, Sin clasificar al final, con catálogo personalizado',()=>{const groups=ganttCategoryGroups([activity('1',null),activity('2','pago'),activity('3','clases'),activity('4','custom-x')],{'custom-x':{label:'Álgebra',color:'#123456'}});assert.deepEqual(groups.map(g=>g.label),['Álgebra','Clases','Pagos','Sin clasificar']);assert.equal(groups[0].color,'#123456');});

test('R35: no fusiona actividades iguales de calendarios diferentes',()=>{const a=activity('1'),b={...a,id:'otra',calendarId:'otro'};const f=fixture([a,b]);f.groupState.expandAll(f.groups);assert.equal(f.groups[0].count,2);assert.equal(f.render().visibleActivities.length,2);assert.equal((f.render().html.match(/data-gantt-key=/g)||[]).length,2);});

test('R35: nombre dentro si cabe, fuera si no y rombos con nombre a la derecha',()=>{const f=fixture([activity('1','clases',{title:'Breve',start:'2027-01-01',end:'2027-02-28'}),activity('2','clases',{title:'Nombre largo que no cabe dentro del intervalo de un día',end:'2027-01-06'}),activity('3','clases',{title:'Nombre de intervalo muy largo que se lee a la derecha',end:'2027-01-07'})]);f.groupState.expandAll(f.groups);const html=f.render().html;assert.match(html,/data-gantt-bar-label="inside">Breve/);assert.match(html,/data-gantt-bar-label="outside"[^>]*>Nombre largo/);assert.match(html,/data-gantt-bar-label="outside"[^>]*>Nombre de intervalo/);assert.equal(ganttBarGeometry(f.activities[1],f.t).oneDay,true);assert.equal(ganttBarGeometry(f.activities[1],f.t).labelInside,false);});

test('R35: texto escapado en grupos, etiquetas y tooltips',()=>{const a=activity('1','custom-x',{title:'<script> & actividad',dependencyWarning:'Aviso de dependencia'}),f=fixture([a]);const groups=ganttCategoryGroups([a],{'custom-x':{label:'<Área>',color:'#123456'}});f.groupState.expandAll(groups);const html=ganttRowsMarkup({...f,groups,ui,dependencyAdmin:true,controls:f.controls}).html;assert.doesNotMatch(html,/<script>|<Área>/);assert.match(html,/&lt;script&gt; &amp;/);assert.match(html,/&lt;Área&gt;/);assert.match(html,/&lt;script&gt; &amp; actividad · Aviso de dependencia/);});

test('R35: lo ajeno expandido sigue sin lápiz, casilla ni editor de predecesoras',()=>{const f=fixture([activity('1','clases',{editable:false}),activity('2','clases')]);f.groupState.expandAll(f.groups);const html=f.render().html,foreign=html.split('data-gantt-key="institutional::1"')[1].split('data-gantt-key="institutional::2"')[0];assert.doesNotMatch(foreign,/data-gantt-edit|data-dependency-mark|data-predecessor-cell/);assert.match(foreign,/data-gantt-readonly/);assert.match(html,/data-gantt-edit="institutional::2"/);assert.match(html,/data-dependency-mark="2"/);});

test('R35: feriado rojo suave con tooltip de tipo y nombre en cabecera y grilla',()=>{const t={from:'2027-01-01',to:'2027-01-31',px:20},holidays=[{id:'feriado',nombre:'Año Nuevo',tipo:'feriado',recurrencia:'ninguna',desde:'2027-01-01',hasta:'2027-01-01'}];for(const header of [true,false]){const html=ganttAlmanacMarkup(t,holidays,{header});assert.match(html,/bg-danger-subtle opacity-25/);assert.match(html,/title="Feriado · Año Nuevo"/);assert.match(html,/data-gantt-holiday="2027-01-01"/);}});

test('R35: línea y etiqueta Hoy únicamente dentro del rango visible',()=>{const t={from:'2027-01-01',to:'2027-01-31',px:20};assert.match(ganttTodayMarkup(t,'2027-01-06'),/data-gantt-today style="left:110px"/);assert.match(ganttTodayMarkup(t,'2027-01-06',{header:true}),/>Hoy</);assert.equal(ganttTodayMarkup(t,'2026-12-31'), '');assert.equal(ganttTodayMarkup(t,'2027-02-01',{header:true}), '');});

function arrowHarness(activities){let html='';const canvas={scrollWidth:900,scrollHeight:300,getBoundingClientRect:()=>({left:0,top:0}),querySelector:()=>null,querySelectorAll:()=>activities.map((a,i)=>({dataset:{ganttKey:'institutional::'+a.id},querySelector:()=>({getBoundingClientRect:()=>({left:200+i*70,right:240+i*70,top:90+i*36,bottom:104+i*36})}),getBoundingClientRect:()=>({top:78+i*36,bottom:114+i*36})})),insertAdjacentHTML:(_,value)=>html=value};return {element:{querySelector:()=>canvas,querySelectorAll:()=>[]},html:()=>html};}
test('R35: flechas solo entre actividades de grupos desplegados, sin cambiar sus rutas',()=>{const a=activity('1'),b=activity('2','pago',{predecessorIds:['1']}),f=fixture([a,b]);for(const open of [[],['clases'],['pago'],['clases','pago']]){f.groupState.collapseAll();open.forEach(id=>f.groupState.open(id));const visible=f.render().visibleActivities,h=arrowHarness(visible);drawDependencyArrows(h.element,visible);if(open.length===2)assert.match(h.html(),/data-predecessor="1" data-dependent="2"/);else assert.equal(h.html(),'');}});

test('R35: la agrupación usa el catálogo proyectado y no modifica datos o clave v11',()=>{const p=createReferencePlanning(),before=JSON.stringify(p);const projected=projectGanttState({planning:p,ui:{...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt'}});const f=fixture(projected.calendars[0].activities);f.groupState.expandAll(f.groups);f.render();assert.equal(JSON.stringify(p),before);assert.deepEqual(projected.ui.ganttCategories,{});});
import {createPointerPan} from '../../src/components/Gantt/pointerPan.js';
import {PLANNING_STORAGE_KEY} from '../../src/planning/storageKeys.js';
test('R35: la captura de explorar conserva la fila de grupo como destino del clic',()=>{
 const captures=new Set(),classes=new Set(),view=new EventTarget(),pane=new EventTarget();
 Object.assign(pane,{scrollLeft:0,scrollTop:0,classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)}});
 const group={setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)};
 const target={closest:selector=>selector.includes('[data-gantt-group]')?group:null};
 const pan=createPointerPan(pane,{view});
 const send=(type,buttons)=>{const e=new Event(type);for(const [k,v] of Object.entries({target,pointerId:1,button:0,buttons,clientX:100,clientY:100}))Object.defineProperty(e,k,{value:v});pane.dispatchEvent(e);};
 send('pointerdown',1);assert.equal(captures.has(1),true);send('pointerup',0);assert.equal(captures.size,0);assert.equal(pan.isActive(),false);pan.destroy();
 assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v11');
});
