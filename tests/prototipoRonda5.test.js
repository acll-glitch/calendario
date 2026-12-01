import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {activityTreeMarkup} from '../src/planning/activityTree.js';
import {createReferencePlanning} from '../src/planning/domain.js';
import {activityCategories} from '../src/domain/activityCategories.js';

test('Barra ronda 5: ＋ Nuevo y Paneles a la izquierda, justo después del título; el resto a la derecha',()=>{
 for(const name of ['administracion','publico']){
  const page=readFileSync(new URL(`../${name}.html`,import.meta.url),'utf8'),start=page.indexOf('<nav class="planning-studio-bar'),bar=page.slice(start,page.indexOf('</nav>',start));
  const at=mark=>bar.indexOf(mark);
  assert.ok(at('planning-studio-identity')<at('data-studio-panels')&&at('data-studio-panels')<at('<span class="flex-grow-1"></span>')&&at('<span class="flex-grow-1"></span>')<at('data-role-switch'));
  if(name==='administracion')assert.ok(at('planning-studio-identity')<at('data-studio-new')&&at('data-studio-new')<at('data-studio-panels'));
  assert.match(bar,/<h1 class="fs-6 fw-bold lh-sm m-0 text-truncate"/);assert.match(bar,/class="d-block small lh-sm text-body-secondary text-truncate"/);assert.match(bar,/planning-studio-identity[^"]*py-1/);
 }
});
test('Por categoría: cada nombre lleva el texto completo como tooltip',()=>{
 const planning=createReferencePlanning(),html=activityTreeMarkup({activities:planning.activities,categories:activityCategories,ui:{role:'administrativo',activityNameFilters:[],categoryFilters:[]},expanded:new Set(),collapsed:new Set(),search:'',admin:true,renderOccurrence:()=>''});
 const labels=[...html.matchAll(/<span class="planning-tree-label" title="([^"]+)">([^<]+)<\/span>/g)];
 assert.ok(labels.length>0);assert.ok(labels.every(([,title,text])=>title===text));
 const css=readFileSync(new URL('../assets/css/appstudio-shell.css',import.meta.url),'utf8');
 assert.match(css,/\.planning-tree-label \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;[^}]*word-break: normal;/);
});
test('Selector de fechas: alineado al campo y siempre dentro de la pantalla; márgenes solo contra los bordes',()=>{
 const pickers=readFileSync(new URL('../src/planning/datePickers.js',import.meta.url),'utf8');
 assert.match(pickers,/container:document\.body/);assert.match(pickers,/orientation:'left'/);assert.match(pickers,/function keepInView/);
 const css=readFileSync(new URL('../assets/css/appstudio-shell.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/\.as-dock > \.as-group \{ margin/);
 assert.match(css,/\.as-dock\[data-drop-zona="left"\] \{ padding-left: 6px; \}/);assert.match(css,/\.as-dock\[data-drop-zona="right"\] \{ padding-right: 6px; \}/);
});
