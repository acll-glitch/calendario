import test from 'node:test';
import assert from 'node:assert/strict';
import {timeControls} from '../../src/planning/queryControls.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {planningInitialState} from '../../src/planning/state.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {rememberFocusTarget,restoreFocusTarget} from '../../src/planning/focusReturn.js';

test('Ambos niveles ponen el triángulo antes de la casilla y fuera del botón del nombre',()=>{
 const html=activityTreeMarkup({activities:[{id:'a',title:'Actividad',category:'c',start:'2026-06-01',end:'2026-06-01',responsibleAreaId:'',collaboratorAreaIds:[],audience:'public'}],categories:{c:{label:'Categoría',color:'#003060'}},ui:{},expanded:new Set(['category:c']),renderOccurrence:a=>a.id});
 const headers=[...html.matchAll(/<div class="planning-tree-heading[^>]*>(.*?)<\/div>/g)].map(match=>match[1]);assert.equal(headers.length,2);
 for(const header of headers){assert.ok(header.indexOf('planning-tree-expander')<header.indexOf('type="checkbox"'));assert.ok(header.indexOf('type="checkbox"')<header.indexOf('planning-tree-label-button'));assert.equal((header.match(/bi-chevron-/g)||[]).length,1);}
});

test('El foco vuelve al mismo botón, o a su reemplazo tras repintar, y respeta la capa activa',()=>{
 let focused=null;const panel={dataset:{panel:'activities'}},nodes=[];
 const root={contains:node=>nodes.includes(node),querySelectorAll:()=>nodes};
 const button=id=>({disabled:false,blocked:false,ownerDocument:{defaultView:{getComputedStyle:()=>({visibility:'visible'})}},hasAttribute:key=>key==='data-tree-rename',getAttribute:key=>key==='data-tree-rename'?id:null,closest(selector){return selector==='[data-panel]'?panel:this.blocked?{}:null;},getClientRects:()=>[{}],focus(){focused=this;}});
 const original=button('a');nodes.push(original);const target=rememberFocusTarget(original);
 assert.equal(restoreFocusTarget(target,root),true);assert.equal(focused,original);
 const replacement=button('a');nodes.splice(0,1,replacement);focused=null;
 assert.equal(restoreFocusTarget(target,root),true);assert.equal(focused,replacement);
 replacement.blocked=true;focused=null;assert.equal(restoreFocusTarget(target,root),false);assert.equal(focused,null);
});
