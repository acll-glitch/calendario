import test from 'node:test';
import assert from 'node:assert/strict';
import {timeControls} from '../../src/planning/queryControls.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {planningInitialState} from '../../src/planning/state.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {rememberFocusTarget,restoreFocusTarget} from '../../src/planning/focusReturn.js';

test('Categoría con proceso pone la flecha antes de su casilla; el proceso no tiene tercer nivel',()=>{
 const html=activityTreeMarkup({activities:[{id:'p',title:'Proceso',category:'c'},{id:'h',title:'Hija',category:'c',parentId:'p'}],categories:{c:{label:'Categoría',color:'#003060'}},ui:{}});
 assert.equal((html.match(/data-tree-toggle=/g)||[]).length,1);assert.ok(html.indexOf('data-tree-toggle')<html.indexOf('data-category-filter'));
 assert.match(html,/data-parent-filter value="p"/);assert.doesNotMatch(html,/>Hija</);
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
