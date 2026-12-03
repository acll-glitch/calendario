import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTreeMarkup,activityTreeGroups} from '../../src/planning/activityTree.js';
import {activityNameKey,visibleActivities,createReferencePlanning,queryOptions} from '../../src/planning/domain.js';
import {selectedNames,nameSelectionPatch} from '../../src/planning/nameSelection.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {visibleVocabulary} from '../../src/planning/presentation.js';
import {planningDockWidths} from '../../src/planning/dockAdapter.js';
import {iconDescriptor} from '../../src/planning/iconControls.js';

test('Claves de periodo, mayúsculas y caracteres HTML se conservan al desplegar y seleccionar',()=>{
 const category='periodos & "cierre"',categories={[category]:{label:'Periodos',color:'#003060'}};
 const titles=['Consolidado del periodo académico','Inicio del periodo','Nombre & "uno"'];
 const activities=titles.map((title,i)=>({id:String(i),title,category,start:'2027-06-01',end:'2027-06-01',responsibleAreaId:'',collaboratorAreaIds:[],audience:'public'}));
 const expanded=new Set([`category:${category}`,...titles.map(title=>`name:${category}:${activityNameKey(title)}`)]);
 const html=activityTreeMarkup({activities,categories,ui:nameSelectionPatch(activities,titles.map(activityNameKey)),expanded,renderOccurrence:a=>`<button data-date="${a.id}">Fecha</button>`});
 const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;');
 assert.match(html,/value="periodos &amp; &quot;cierre&quot;"/);
 for(const title of titles){
  const key=activityNameKey(title),node=escape(`name:${category}:${key}`);
  assert.ok(html.includes(`data-tree-node="${node}"`));assert.ok(html.includes(`data-tree-toggle="${node}" aria-expanded="true"`));
  assert.ok(html.includes(`data-activity-name value="${escape(key)}"`));
 }
 assert.equal((html.match(/data-date=/g)||[]).length,3);assert.doesNotMatch(html,/\btramos?\b/iu);
 const filtered=activityTreeGroups(activities,categories,'consolidado');assert.equal(filtered[0].names[0].activities[0].title,titles[0]);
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
