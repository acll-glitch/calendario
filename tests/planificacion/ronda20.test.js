import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timeQuery} from '../../src/planning/timeQuery.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';

const read=path=>readFile(new URL('../../'+path,import.meta.url),'utf8');

test('Ronda 21 reemplaza R20: prioridad fechas > calendario > año sin excepción de año',()=>{
 assert.equal(timeQuery({calendarIds:['c1']}).scope,'calendar');
 assert.equal(timeQuery({calendarIds:['c1'],dateFrom:'2026-05-01',dateTo:'2026-05-31'}).scope,'dates');
 assert.equal(timeQuery({calendarIds:[],year:2026}).scope,'year');
});

test('Ronda 21: la selección del calendario se mantiene al repetirla, sin bandera de prioridad',()=>{
 let state={...planningInitialState,ui:{...planningInitialState.ui,calendarIds:['c1']}};
 state=planningReducer(state,planningActions.ui({calendarIds:['c1'],visibleMonth:'all'}));
 assert.deepEqual(state.ui.calendarIds,['c1']);assert.equal(timeQuery(state.ui).scope,'calendar');
 assert.equal(Object.hasOwn(state.ui,'yearOverCalendars'),false);
});

test('Ronda 20: el panel Calendario solo tiene "⋯" con todas las acciones y ya no filtra por año',async()=>{
 for(const page of ['administracion.html','publico.html']){
  const html=await read(page),start=html.indexOf('data-planning-host="calendar-actions"'),block=html.slice(start,html.indexOf('</ul>',start));
  assert.doesNotMatch(html,/data-calendar-year|data-calendar-actions-inline|data-calendar-actions-more|data-edit-calendar|data-retire-calendar/,page);
  assert.deepEqual([...block.matchAll(/data-calendar-menu="(\w+)"/g)].map(m=>m[1]),['edit','publish','share','replicate','history','retire'],page);
  assert.equal((block.match(/class="btn /g)||[]).length,1,page);
 }
 const app=await read('src/planning/app.js');
 assert.doesNotMatch(app,/fitCalendarActions|calendarActionsObserver|calendarYear/);
});

test('Ronda 20: el catálogo vuelve solo con la flecha y las dos acciones del catálogo quedan en la barra',async()=>{
 const app=await read('src/planning/app.js');
 assert.match(app,/data-catalog-use disabled hidden><i class="bi bi-check2" aria-hidden="true"><\/i> Crear a partir de esta<\/button>/);
 assert.doesNotMatch(app,/<\/i> Volver'/);
 assert.match(app,/if\(!closeActivityTile\(form\)&&!closeActivityCatalog\(form\)\)closeDialog\(\);/);
});
