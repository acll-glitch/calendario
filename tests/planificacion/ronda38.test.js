import test from 'node:test';import assert from 'node:assert/strict';
import {demoReferencePlanning} from '../fixtures/demoActivityParents.js';const createReferencePlanning=demoReferencePlanning; // 07/12: los padres ficticios viven solo en las pruebas
import {ganttCategoryGroups,createGanttGroupState} from '../../src/components/Gantt/ganttPresentation.js';
import {ganttRowsMarkup} from '../../src/components/Gantt/ganttRows.js';
import {projectGanttState,createGanttStoreAdapter} from '../../src/planning/ganttAdapter.js';
import {createReferencePlanning as baseReferencePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {activeChildren} from '../../src/planning/activityParents.js';
import {createDependencyControls} from '../../src/components/Gantt/dependencyControls.js';
import {drawDependencyArrows} from '../../src/components/Gantt/dependencyArrows.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {createStore} from '../../src/core/createStore.js';
const baseUI={...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt'};
function project(p=createReferencePlanning(),patch={}){return projectGanttState({planning:p,ui:{...baseUI,...patch}});}
const parent=p=>p.activities.find(a=>a.title==='Matrícula periodo 1');
function fixture(activities,categories={}){
 const ui={accessMode:'admin',area:'general',ganttCategories:categories,planningRange:{from:'2027-01-01',to:'2027-12-31'}},state={ui,calendars:[{activities}]},groups=ganttCategoryGroups(activities,categories),groupState=createGanttGroupState(),controls=createDependencyControls({store:{getState:()=>state}});
 const render=()=>ganttRowsMarkup({groups,groupState,t:{...ui.planningRange,px:20,width:7300},ui,controls,dependencyAdmin:true});return {groups,groupState,render};
}
const task=(id,category='matricula',extra={})=>({id,title:id,category,start:'2027-02-01',end:'2027-02-12',activityNumber:1,editable:true,...extra});
test('R38: categoría sin barra ni fechas, con punto, nombre, cantidad y plegado',()=>{
 const f=fixture([task('a')]),r=f.render();assert.match(r.html,/data-gantt-group="matricula"/);assert.match(r.html,/data-gantt-category-dot/);assert.match(r.html,/Matrícula/);assert.match(r.html,/1 actividad/);assert.match(r.html,/aria-expanded="false"/);assert.doesNotMatch(r.html,/isur-gantt-bar|isur-gantt-diamond|isur-gantt-date/);assert.deepEqual(r.visibleActivities,[]);
});
test('R38: padre en su categoría, resumen, sin casilla; las hijas esperan plegadas',()=>{
 const f=fixture([task('p'),task('h','admision',{parentId:'p'})]);f.groupState.open('matricula');const r=f.render();assert.equal(f.groups.length,1);assert.equal(f.groups[0].id,'matricula');assert.match(r.html,/data-gantt-parent="p"/);assert.match(r.html,/data-gantt-parent-summary="p"/);assert.doesNotMatch(r.html,/data-dependency-mark="p"|data-gantt-key="h"/);assert.match(r.html,/data-gantt-parent-toggle="p"[^>]*aria-expanded="false"/);assert.deepEqual(r.visibleActivities.map(a=>a.id),['p']);
});
test('R38: hija de otra categoría bajo su padre, color propio y sangría Bootstrap',()=>{
 const f=fixture([task('p'),task('h','admision',{parentId:'p',title:'Promoción de carreras'})]);f.groupState.expandAll(f.groups);const r=f.render();assert.equal(f.groups[0].count,2);assert.deepEqual(f.groups[0].entries[0].children.map(a=>a.id),['h']);assert.match(r.html,/data-gantt-child-of="p"/);assert.match(r.html,/isur-gantt-name ps-3/);assert.match(r.html,new RegExp(`background:${activityCategories.admision.color}`));assert.match(r.html,/Admisión/);assert.deepEqual(r.visibleActivities.map(a=>a.id),['p','h']);
});
test('R38: dos niveles, expandir/contraer todo y estado solo por instancia',()=>{
 const f=fixture([task('p'),task('h','admision',{parentId:'p'}),task('s')]);assert.equal(f.render().visibleActivities.length,0);f.groupState.open('matricula');assert.deepEqual(f.render().visibleActivities.map(a=>a.id),['p','s']);f.groupState.toggleParent('p');assert.deepEqual(f.render().visibleActivities.map(a=>a.id),['p','h','s']);f.groupState.toggle('matricula');assert.equal(f.render().visibleActivities.length,0);f.groupState.toggle('matricula');assert.equal(f.render().visibleActivities.length,3);f.groupState.collapseAll();assert.equal(f.groupState.isParentExpanded('p'),false);f.groupState.expandAll(f.groups);assert.equal(f.render().visibleActivities.length,3);const fresh=createGanttGroupState();assert.equal(fresh.isExpanded('matricula'),false);assert.equal(fresh.isParentExpanded('p'),false);
});
test('R38: ids de categorías y padres iguales no mezclan sus estados',()=>{const f=fixture([task('matricula'),task('h','clases',{parentId:'matricula'})]);f.groupState.open('matricula');assert.equal(f.groupState.isParentExpanded('matricula'),false);f.groupState.openParent('matricula');assert.equal(f.render().visibleActivities.length,2);});
test('R38: Ingresantes marzo trae solo el padre 2 como contexto y sus tres hijas de agosto',()=>{
 const p=createReferencePlanning(),before=structuredClone(p),state=project(p,{calendarIds:['ing-marzo-2027']}),activities=state.calendars[0].activities,pa2=p.activities.find(a=>a.title==='Matrícula periodo 2');assert.equal(activities.length,32);assert.equal(activities.filter(a=>a.ganttContextParent).length,1);assert.equal(activities.find(a=>a.id===pa2.id).ganttContextParent,true);assert.ok(!pa2.calendarIds.includes('ing-marzo-2027'));const f=fixture(activities),entry=f.groups.flatMap(g=>g.entries).find(e=>e.activity.id===pa2.id);assert.equal(entry.children.length,3);assert.ok(entry.children.every(a=>a.start.startsWith('2027-08')));assert.ok(!activities.some(a=>a.title==='Matrícula periodo 1'));f.groupState.expandAll(f.groups);assert.equal(f.render().visibleActivities.length,32);assert.deepEqual(p,before);
});
test('R38: una hija visible por nombre/categoría añade su padre sin traer hermanas ocultas',()=>{
 const p=createReferencePlanning(),state=project(p,{activityNameFilters:['promocion de carreras']}),f=fixture(state.calendars[0].activities);assert.equal(state.calendars[0].activities.length,4);assert.equal(f.groups.length,1);assert.equal(f.groups[0].id,'matricula');assert.ok(f.groups[0].entries.every(e=>e.children.length===1));assert.equal(f.groups[0].count,4);
});
test('R38: sin padre consultable la hija va suelta en su categoría',()=>{
 const p=createReferencePlanning(),state=project(p,{role:'alumno'}),activities=state.calendars[0].activities,child=activities.find(a=>a.parentId&&!activities.some(x=>x.id===a.parentId)),f=fixture(activities),entry=f.groups.flatMap(g=>g.entries).find(e=>e.activity.id===child.id);assert.ok(!activities.some(a=>a.id===child.parentId));assert.equal(entry.isParent,false);assert.equal(f.groups.find(g=>g.entries.includes(entry)).id,child.category);f.groupState.expandAll(f.groups);const html=f.render().html;assert.doesNotMatch(html,new RegExp(`data-gantt-child-of="${child.parentId}"|data-gantt-parent-toggle="${child.parentId}"`));
});
test('R38: padre no recibido no se inventa; huérfana conserva categoría',()=>{const f=fixture([task('h','admision',{parentId:'ausente'})]);assert.equal(f.groups[0].id,'admision');assert.equal(f.groups[0].entries[0].isParent,false);});
test('R38: todas las 97 filas de 2027 una sola vez, categorías cuentan padres e hijas',()=>{
 const activities=project().calendars[0].activities,f=fixture(activities);assert.equal(f.groups.reduce((n,g)=>n+g.count,0),97);f.groupState.expandAll(f.groups);const r=f.render(),keys=[...r.html.matchAll(/data-gantt-key="([^"]+)"/g)].map(m=>m[1]);assert.equal(keys.length,97);assert.equal(new Set(keys).size,97);assert.equal(r.visibleActivities.length,97);assert.equal(r.visibleActivities.filter(a=>a.title==='Promoción de carreras').length,2);
});
test('R38: duplicar entrada recibida no duplica una fila ni muta los datos',()=>{const a=task('p'),b=task('h','admision',{parentId:'p'}),input=[a,b,a,b],before=structuredClone(input),f=fixture(input);f.groupState.expandAll(f.groups);assert.equal(f.render().visibleActivities.length,2);assert.deepEqual(input,before);});
test('R38: texto escapado en título, expansión y tooltip del padre',()=>{
 const f=fixture([task('p','matricula',{title:'<img src=x> & "padre"'}),task('h','admision',{parentId:'p'})]);f.groupState.expandAll(f.groups);const html=f.render().html;assert.doesNotMatch(html,/<img src=x>/);assert.match(html,/&lt;img src=x&gt; &amp; &quot;padre&quot;/);assert.match(html,/data-gantt-parent-summary="p"/);
});
test('R38: padre y categoría sin clasificar, al final; hijas usan la clasificación del padre para agrupar',()=>{
 const f=fixture([task('s'),task('p',null),task('h','admision',{parentId:'p'})]);assert.equal(f.groups.at(-1).id,'sin_clasificar');assert.equal(f.groups.at(-1).count,2);assert.equal(f.groups.at(-1).entries[0].children[0].id,'h');
});
test('R38: permisos de filas se conservan; padre sin casilla incluso con permiso',()=>{
 const f=fixture([task('p'),task('h','admision',{parentId:'p',editable:false}),task('s')]);f.groupState.expandAll(f.groups);const html=f.render().html;assert.match(html,/data-gantt-edit="p"/);assert.doesNotMatch(html,/data-dependency-mark="p"|data-gantt-edit="h"|data-dependency-mark="h"/);assert.match(html,/data-gantt-edit="s"/);assert.match(html,/data-dependency-mark="s"/);
});
function arrowHarness(activities){let html='';const canvas={scrollWidth:900,scrollHeight:500,getBoundingClientRect:()=>({left:0,top:0}),querySelector:()=>null,querySelectorAll:()=>activities.map((a,i)=>({dataset:{ganttKey:a.id},querySelector:()=>({getBoundingClientRect:()=>({left:200+i*70,right:240+i*70,top:90+i*36,bottom:104+i*36})}),getBoundingClientRect:()=>({top:78+i*36,bottom:114+i*36})})),insertAdjacentHTML:(_,v)=>html=v};return {element:{querySelector:()=>canvas,querySelectorAll:()=>[]},html:()=>html};}
test('R38: dependencia a hija plegada no dibuja flecha, expandida sí',()=>{const f=fixture([task('p'),task('h','admision',{parentId:'p'}),task('s','matricula',{predecessorIds:['h']})]);f.groupState.open('matricula');let h=arrowHarness(f.render().visibleActivities);drawDependencyArrows(h.element,f.render().visibleActivities);assert.equal(h.html(),'');f.groupState.openParent('p');h=arrowHarness(f.render().visibleActivities);drawDependencyArrows(h.element,f.render().visibleActivities);assert.match(h.html(),/data-predecessor="h" data-dependent="s"/);});
test('R38: plegado no toca almacenamiento y selección mantiene proyección para doble clic',()=>{
 const p=createReferencePlanning(),before=JSON.stringify(p),store=createStore(planningReducer,{...structuredClone(planningInitialState),planning:p,ui:{...baseUI}});store.dispatch(planningActions.hydrate(p));const adapter=createGanttStoreAdapter(store),projection=adapter.getState(),f=fixture(projection.calendars[0].activities);f.groupState.expandAll(f.groups);f.groupState.toggleParent(parent(p).id);f.groupState.collapseAll();assert.equal(JSON.stringify(p),before);const child=activeChildren(p,parent(p).id)[0];adapter.dispatch({type:'ui/ganttActivity',payload:child.id});assert.equal(adapter.getState().calendars,projection.calendars);assert.equal(adapter.getState().ui.ganttActivityKey,child.id);assert.equal(store.getState().ui.ganttGroupState,undefined);
});
