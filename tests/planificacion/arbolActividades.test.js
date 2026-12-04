import test from 'node:test';import assert from 'node:assert/strict';
import {activityTreeGroups,activityTreeMarkup,toggleTreeCategory,treeSelection} from '../../src/planning/activityTree.js';
const categories={matricula:{label:'Matrícula',color:'#005599'},clases:{label:'Clases',color:'#337755'}};
const activities=[{id:'p',title:'Proceso',category:'matricula'},{id:'h',title:'Hija',parentId:'p',category:'matricula'},{id:'s',title:'Suelta',category:'clases'}];
test('Árbol conserva categorías y cuenta actividades, pero solo enumera padres',()=>{
 const groups=activityTreeGroups(activities,categories);assert.deepEqual(groups.map(g=>g.label),['Clases','Matrícula']);assert.equal(groups[1].count,2);assert.deepEqual(groups[1].parents.map(a=>a.id),['p']);
 const html=activityTreeMarkup({activities,categories});assert.equal((html.match(/data-tree-toggle=/g)||[]).length,1);assert.doesNotMatch(html,/>Hija<|>Suelta</);
});
test('El árbol es exclusivamente de filtros en todos los roles',()=>{for(const admin of [true,false])assert.doesNotMatch(activityTreeMarkup({activities,categories,admin}),/data-tree-add|data-tree-rename|data-row-more/);});
test('Búsqueda por categoría o proceso ignora tildes y no muta datos',()=>{const before=structuredClone(activities);assert.equal(activityTreeGroups(activities,categories,'MATRICULA')[0].count,2);assert.equal(activityTreeGroups(activities,categories,'PROCESO')[0].parents[0].id,'p');assert.equal(activityTreeGroups(activities,categories,'Hija').length,0);assert.deepEqual(activities,before);});
test('Casillas reflejan selección múltiple y estado parcial',()=>{const ui=toggleTreeCategory(activities,{},'matricula',true);assert.deepEqual(ui.activityFilterIds,['p','h']);assert.deepEqual(treeSelection(activities,{activityFilterIds:['h']},activities.slice(0,2)),{checked:false,indeterminate:true});assert.match(activityTreeMarkup({activities,categories,ui:{activityFilterIds:['h']}}),/data-indeterminate aria-checked="mixed"/);});
