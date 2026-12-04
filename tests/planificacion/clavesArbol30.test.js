import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTreeMarkup,activityTreeGroups} from '../../src/planning/activityTree.js';
import {activityNameKey,visibleActivities,createReferencePlanning,queryOptions} from '../../src/planning/domain.js';
import {selectedNames,nameSelectionPatch} from '../../src/planning/nameSelection.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {visibleVocabulary} from '../../src/planning/presentation.js';
import {planningDockWidths} from '../../src/planning/dockAdapter.js';
import {iconDescriptor} from '../../src/planning/iconControls.js';

test('Claves y títulos de procesos se escapan sin confundir nombres repetidos',()=>{
 const category='periodos & "cierre"',activities=[{id:'p&1',title:'Nombre & "uno"',category},{id:'h',title:'Hija',category,parentId:'p&1'}];
 const html=activityTreeMarkup({activities,categories:{[category]:{label:'Periodos',color:'#003060'}},ui:{}});
 assert.match(html,/value="periodos &amp; &quot;cierre&quot;"/);assert.match(html,/data-parent-filter value="p&amp;1"/);
 assert.match(html,/Nombre &amp; &quot;uno&quot;/);assert.doesNotMatch(html,/>Hija</);
 assert.equal(activityTreeGroups(activities,{},'nombre')[0].parents[0].id,'p&1');
});

test('Presentación mantiene periodo y limpia tramo sin modificar registros ni separar sus nombres',()=>{
 for(const [source,expected] of [['Periodos académicos','Periodos académicos'],['Inicio del tramo','Inicio del periodo'],['inicio del periodo','inicio del periodo'],['Cierre del tramo académico','Cierre del periodo académico'],['Tramos académicos','Periodos académicos'],['Consolidado del periodo académico','Consolidado del periodo académico']])assert.equal(visibleVocabulary(source),expected);
 for(const title of ['Inicio del periodo','Consolidado del periodo académico','Cierre del periodo académico'])assert.equal(activityNameKey(title),activityNameKey(title.replace('periodo','tramo')));
});

test('Selecciones guardadas con tramo o mayúsculas se migran y siguen filtrando todas sus fechas',()=>{
 const planning=createReferencePlanning(),saved={...structuredClone(planningInitialState),ui:{...planningInitialState.ui,role:'administrativo',unifiedNameSelection:true,activityNameFilters:['consolidado del tramo academico','Inicio del periodo']}};
 planning.activities.push(...['Consolidado del periodo académico','Inicio del periodo'].map((title,i)=>({...planning.activities[0],id:'selection-fixture-'+i,title})));
 const state=planningReducer(saved,planningActions.hydrate(planning)),keys=['consolidado del periodo academico','inicio del periodo'];
 assert.deepEqual(state.ui.activityNameFilters,keys);assert.deepEqual(selectedNames(planning.activities,saved.ui),keys);
 const actual=visibleActivities(planning,queryOptions(state.ui)),legacy=visibleActivities(planning,queryOptions(saved.ui));
 assert.ok(actual.length>0);assert.ok(actual.every(a=>keys.includes(activityNameKey(a.title))));assert.deepEqual(legacy,actual);
 assert.ok(actual.some(a=>a.title==='Consolidado del periodo académico'));assert.ok(actual.some(a=>a.title==='Inicio del periodo'));
 assert.deepEqual(planningReducer(state,planningActions.ui({activityNameFilters:['Cierre del tramo académico']})).ui.activityNameFilters,['cierre del periodo academico']);
});

test('Anchos preferidos son 380 con dos paneles y 460 con uno, conservando ajustes manuales',()=>{
 const widths={left:400,right:400};assert.deepEqual(planningDockWidths(widths,1440),{left:380,right:380});
 assert.deepEqual(planningDockWidths(widths,1440,{left:true,right:false}),{left:460,right:460});
 assert.deepEqual(planningDockWidths(widths,390),widths);
 assert.deepEqual(planningDockWidths({left:520,right:512},1600),{left:520,right:512});assert.deepEqual(widths,{left:400,right:400});
});

test('Resaltado activo conserva el nombre y el icono del resaltador',()=>{
 const button={matches:selector=>selector==='[data-highlight]',getAttribute:name=>name==='aria-pressed'?'true':null};
 assert.deepEqual(iconDescriptor(button),{icon:'highlighter',label:'Resaltar',tooltip:'Quitar resaltado'});
});
