import test from 'node:test';
import assert from 'node:assert/strict';
import {activityTreeGroups,activityTreeMarkup} from '../../src/planning/activityTree.js';
import {activityNameKey} from '../../src/planning/domain.js';
import {nameSelectionPatch} from '../../src/planning/nameSelection.js';
const categories={matricula:{label:'Matrícula',color:'#005599'},clases:{label:'Clases',color:'#337755'}};
const activity=(id,title,category,start)=>({id,title,category,start,end:start,responsibleAreaId:'',collaboratorAreaIds:[],audience:'public'});
const activities=[activity('a','Matrículas','matricula','2026-03-18'),activity('b','Matrículas','matricula','2026-03-16'),activity('c','Matrícula de recuperación','matricula','2026-01-08'),activity('d','Dictado de clases','clases','2026-03-24')];
test('Árbol conserva categorías, nombres y apariciones en orden cronológico',()=>{
 const groups=activityTreeGroups(activities,categories);
 assert.deepEqual(groups.map(g=>g.label),['Clases','Matrícula']);
 const matricula=groups.find(g=>g.id==='matricula');assert.equal(matricula.count,3);assert.equal(matricula.names.length,2);
 assert.deepEqual(matricula.names.find(n=>n.key===activityNameKey('Matrículas')).activities.map(a=>a.id),['b','a']);
 const html=activityTreeMarkup({activities,categories,ui:{},renderOccurrence:a=>a.id});
 assert.equal((html.match(/class="planning-tree-expander"/g)||[]).length,2);assert.equal((html.match(/aria-expanded="false"/g)||[]).length,4);
 assert.ok(!html.includes('data-activity-name'));assert.match(html,/<ul class="planning-activity-tree" aria-label="Actividades por categoría">/);
});

test('Acciones del árbol solo aparecen para administración y se asocian al nombre o categoría',()=>{
 const args={activities,categories,ui:{},expanded:new Set(['category:matricula']),renderOccurrence:a=>a.id};
 const admin=activityTreeMarkup({...args,admin:true});
 assert.match(admin,/data-tree-add-category="matricula"/);assert.match(admin,/data-tree-add-date="b"/);assert.match(admin,/data-tree-rename="b"/);
 assert.match(admin,/bi-calendar-plus" aria-hidden="true"/);assert.match(admin,/aria-label="Renombrar"/);
 assert.doesNotMatch(activityTreeMarkup(args),/data-tree-add-date|data-tree-rename|data-tree-add-category/);
});
test('Búsqueda por categoría, nombre o fecha abre solo ramas coincidentes sin mutar datos',()=>{
 const before=structuredClone(activities);
 assert.equal(activityTreeGroups(activities,categories,'MATRICULA')[0].count,3);
 assert.deepEqual(activityTreeGroups(activities,categories,'recuperacion')[0].names[0].activities.map(a=>a.id),['c']);
 assert.deepEqual(activityTreeGroups(activities,categories,'2026-03-16')[0].names[0].activities.map(a=>a.id),['b']);
 assert.deepEqual(activityTreeGroups(activities,categories,'16/03/2026')[0].names[0].activities.map(a=>a.id),['b']);
 const html=activityTreeMarkup({activities,categories,ui:{},search:'2026-03-16',renderOccurrence:a=>`<button data-open-activity="${a.id}">Fecha</button>`});
 assert.equal((html.match(/aria-expanded="true"/g)||[]).length,4);assert.match(html,/data-open-activity="b"/);assert.ok(!html.includes('data-open-activity="a"'));
 assert.deepEqual(activities,before);
});
test('Casillas del árbol reflejan la misma selección, incluido el estado parcial',()=>{
 const ui=nameSelectionPatch(activities,[activityNameKey('Matrículas')]);
 const html=activityTreeMarkup({activities,categories,ui,expanded:new Set(['category:matricula']),renderOccurrence:a=>a.id});
 assert.match(html,/data-indeterminate aria-checked="mixed"/);
 assert.match(html,/data-activity-name value="matriculas"[^>]*checked/);
 assert.ok(!/data-activity-name value="matricula de recuperacion"[^>]*checked/.test(html));
 const collapsed=activityTreeMarkup({activities,categories,ui,search:'Matrícula',collapsed:new Set(['category:matricula']),renderOccurrence:a=>a.id});assert.ok(!collapsed.includes('data-activity-name'));
});
