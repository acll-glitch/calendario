import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTreeMarkup,toggleActivityTreeNode} from '../../src/planning/activityTree.js';

test('Abrir otra categoría cierra la anterior y conserva los nombres y la selección fuera del plegado',()=>{
 const original=new Set(['category:primera','name:primera:uno']);
 let state=toggleActivityTreeNode({expanded:original,collapsed:new Set(),key:'category:segunda',open:false});
 assert.deepEqual([...state.expanded],['name:primera:uno','category:segunda']);assert.deepEqual([...original],['category:primera','name:primera:uno']);
 state=toggleActivityTreeNode({...state,key:'name:segunda:dos',open:false});assert.ok(state.expanded.has('category:segunda'));
 state=toggleActivityTreeNode({...state,key:'category:segunda',open:true});assert.ok(![...state.expanded].some(key=>key.startsWith('category:')));
});

test('La búsqueda permite varias categorías y plegar coincidencias sin cambiar el acordeón habitual',()=>{
 const initial={expanded:new Set(['category:primera']),collapsed:new Set()};
 let state=toggleActivityTreeNode({...initial,key:'category:segunda',open:true,search:'coincide'});
 assert.ok(state.collapsed.has('category:segunda'));assert.deepEqual([...state.expanded],['category:primera']);
 state=toggleActivityTreeNode({...state,key:'category:segunda',open:false,search:'coincide'});assert.equal(state.collapsed.size,0);
 const activities=['primera','segunda'].map((category,i)=>({id:String(i),category,title:'Coincide',start:'2026-06-01',end:'2026-06-01',responsibleAreaId:'',collaboratorAreaIds:[],audience:'public'}));
 const html=activityTreeMarkup({activities,categories:{},ui:{},search:'coincide',...state,renderOccurrence:a=>a.id});
 assert.equal((html.match(/planning-category-heading is-open/g)||[]).length,2);
});

// Ronda 23: la cantidad va bajo el nombre ("N actividades" / "N fechas"); reemplaza la píldora.
test('Cabeceras y nombres tienen la cantidad bajo el nombre, numeración y controles accesibles',()=>{
 const activities=['Segunda actividad','Primera actividad'].map((title,i)=>({id:String(i),title,category:'categoria',start:'2026-06-01',end:'2026-06-01',responsibleAreaId:'',collaboratorAreaIds:[],audience:'public'}));
 const html=activityTreeMarkup({activities,categories:{categoria:{label:'Categoría',color:'#003060'}},ui:{activityNameFilters:['primera actividad'],unifiedNameSelection:true},expanded:new Set(['category:categoria']),admin:true,renderOccurrence:a=>a.id});
 assert.match(html,/planning-category-heading is-open/);assert.equal((html.match(/data-tree-count/g)||[]).length,3);
 assert.match(html,/data-tree-count>2 actividades<\/small>/);assert.equal((html.match(/data-tree-count>1 fecha<\/small>/g)||[]).length,2);assert.doesNotMatch(html,/planning-tree-count/);
 assert.ok(html.indexOf('>01</span>')<html.indexOf('Primera actividad</span>'));assert.ok(html.indexOf('>02</span>')<html.indexOf('Segunda actividad</span>'));
 assert.match(html,/data-indeterminate aria-checked="mixed"/);assert.match(html,/data-activity-name value="primera actividad"[^>]*checked/);
 assert.equal((html.match(/data-tree-add-date=/g)||[]).length,2);assert.equal((html.match(/data-tree-rename=/g)||[]).length,2);assert.equal((html.match(/data-row-more=/g)||[]).length,2);assert.equal((html.match(/data-row-menu-action/g)||[]).length,4);
});
