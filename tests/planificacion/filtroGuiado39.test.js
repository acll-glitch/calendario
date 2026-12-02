import {involvedAreaIds} from '../../src/domain/involvedAreas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {filterHomeMarkup,filterSheetContent,filterLayerHeader} from '../../src/planning/filterLayersMarkup.js';
import {matchingGroups,allSelection,selectVisible} from '../../src/planning/filterSelection.js';
import {createReferencePlanning,queryOptions,visibleActivities} from '../../src/planning/domain.js';
import {calendarControls} from '../../src/planning/queryControls.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';

test('La parte 40 recupera la lista corta y separa cada contenido del panel principal',()=>{
 for(const admin of [false,true]){
  const home=filterHomeMarkup(admin),ids=[...home.matchAll(/data-filter-open="([^"]+)"/g)].map(match=>match[1]);assert.deepEqual(ids,['calendars',...(admin?['organization','activities']:[])]);
  assert.match(home,/Por tiempo/);assert.doesNotMatch(home,/data-guided|data-filter-search|data-planning-command|planning-filter-selection/);
  assert.equal([...home.matchAll(/aria-haspopup="dialog" aria-expanded="false" aria-controls=/g)].length,ids.length);
  const calendar=filterSheetContent('calendars',admin);assert.match(calendar,/data-filter-search="calendars"/);assert.match(calendar,/data-filter-all="calendars"/);assert.equal(calendar.includes('data-planning-command="calendar"'),admin);
  const activity=filterSheetContent('activities',admin);assert.equal(activity.includes('data-planning-command="activity"'),admin);assert.equal(activity.includes('data-planning-host="tools"'),admin);
 }
});

test('Las hojas usan el encabezado Bootstrap, volver y cerrar con nombres accesibles',()=>{
 // Ronda 7: las capas vuelven a ser offcanvas de Bootstrap.
 const header=filterLayerHeader('Crear calendario','planning-filter-dialog');assert.match(header,/class="offcanvas-header planning-layer-header border-bottom"/);assert.ok(header.indexOf('data-filter-layer-back')<header.indexOf('planning-filter-dialog-title')&&header.indexOf('planning-filter-dialog-title')<header.indexOf('data-filter-layer-close'));assert.match(header,/data-filter-layer-back aria-label="Volver"/);assert.match(header,/bi-arrow-left.*aria-hidden="true"/);assert.match(header,/data-filter-layer-close aria-label="Cerrar"/);assert.match(header,/id="planning-filter-dialog-title"/);
 const organization=filterSheetContent('organization',true);assert.match(organization,/data-filter-search="organization"/);assert.match(organization,/data-filter-all="organization"/);assert.doesNotMatch(organization,/data-planning-command/);
});

test('Todos usa tres estados y solo modifica los resultados visibles, conservando selecciones ocultas',()=>{
 const groups=[{name:'Regulares',calendars:[{id:'a',name:'Matrícula inicial'},{id:'b',name:'Curso de música'}]},{name:'Extensión',calendars:[{id:'c',name:'Curso breve'}]}];
 const found=matchingGroups(groups,'MUSICA'),visible=found.flatMap(group=>group.calendars.map(item=>item.id));assert.deepEqual(visible,['b']);assert.equal(matchingGroups(groups,'regulares')[0].calendars.length,2);
 assert.deepEqual(allSelection(['a','b'],[]),{checked:false,indeterminate:false,disabled:false});assert.deepEqual(allSelection(['a','b'],['a']),{checked:false,indeterminate:true,disabled:false});assert.deepEqual(allSelection(['a','b'],['a','b']),{checked:true,indeterminate:false,disabled:false});assert.equal(allSelection([],['a']).disabled,true);
 assert.deepEqual(selectVisible(['a'],visible,true),['a','b']);assert.deepEqual(selectVisible(['a','b','c'],visible,false),['a','c']);assert.deepEqual(selectVisible(['a'],[],true),['a']);assert.deepEqual(groups[0].calendars.map(item=>item.id),['a','b']);
});
test('Búsquedas de calendarios y organización despliegan coincidencias y mantienen estados mixtos',()=>{
 const planning=createReferencePlanning(),ui={role:'administrativo',calendarIds:[],organizationAreaIds:['demo-docencia']};
 const calendars=calendarControls(planning,ui,new Set(),'regulares');assert.match(calendars,/data-calendar-toggle="Regulares"[^>]+aria-expanded="true"/);assert.doesNotMatch(calendars,/data-calendar-toggle="Ingresantes"/);
 const organization=organizationTree(planning,ui,new Set(),'academica');assert.match(organization,/aria-expanded="true"/);assert.match(organization,/aria-checked="mixed"/);assert.doesNotMatch(organization,/value="demo-tesoreria"/);
 assert.match(organizationTree(planning,ui,new Set(),'institucional'),/value="area-institucional"/);
});
test('La guía vacía diferencia administración y consulta; el buscador no propone crear',()=>{
 const planning={calendars:[]};assert.match(calendarControls(planning,{role:'administrativo',calendarIds:[]}),/No hay calendarios\. Crea uno con ＋ Calendario/);assert.match(calendarControls(planning,{role:'alumno',calendarIds:[]}),/No hay calendarios para mostrar/);assert.match(calendarControls(planning,{role:'administrativo',calendarIds:[]},new Set(),'ausente'),/No hay calendarios con esta búsqueda/);
});
test('Organización solo filtra administración; alumno y público ignoran lo guardado',()=>{
 const planning=createReferencePlanning();planning.activities[0].responsibleAreaId='demo-tesoreria';for(const role of ['administrativo','alumno','publico']){
  const state=planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role,organizationAreaIds:['demo-tesoreria']}},planningActions.hydrate(planning));
  const activities=visibleActivities(planning,queryOptions(state.ui));assert.ok(activities.length);if(role==='administrativo')assert.ok(activities.every(activity=>involvedAreaIds(activity).includes('demo-tesoreria')));else {assert.deepEqual(state.ui.organizationAreaIds,[]);assert.ok(activities.every(activity=>activity.audience==='public'));assert.ok(activities.some(activity=>!involvedAreaIds(activity).includes('demo-tesoreria')));}
 }
});
