import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {timeQuery} from '../../src/planning/timeQuery.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';

const read=path=>readFile(new URL('../../'+path,import.meta.url),'utf8');

test('Ronda 20: entre calendario y año manda el último aplicado; las fechas recortan',()=>{
 assert.equal(timeQuery({calendarIds:['c1']}).scope,'calendar');
 assert.equal(timeQuery({calendarIds:['c1'],yearOverCalendars:true}).scope,'year');
 assert.equal(timeQuery({calendarIds:['c1'],yearOverCalendars:true,dateFrom:'2026-05-01',dateTo:'2026-05-31'}).scope,'dates');
 assert.equal(timeQuery({calendarIds:['c1'],dateFrom:'2026-05-01',dateTo:'2026-05-31'}).scope,'dates');
 assert.equal(timeQuery({calendarIds:[]}).scope,'year');
});

test('Ronda 20: cambiar los calendarios vuelve a sus fechas; repetir la misma selección conserva el año',()=>{
 let state={...planningInitialState,ui:{...planningInitialState.ui,calendarIds:['c1']}};
 assert.equal(state.ui.yearOverCalendars,false);
 state=planningReducer(state,planningActions.ui({year:2026,yearOverCalendars:true}));
 assert.equal(state.ui.yearOverCalendars,true);
 state=planningReducer(state,planningActions.ui({calendarIds:['c1'],visibleMonth:'all'}));
 assert.equal(state.ui.yearOverCalendars,true,'misma selección');
 state=planningReducer(state,planningActions.ui({calendarIds:['c1','c2']}));
 assert.equal(state.ui.yearOverCalendars,false,'otra selección');
});

test('Ronda 20: el panel Calendario solo tiene "⋯" con todas las acciones y ya no filtra por año',async()=>{
 for(const page of ['administracion.html','publico.html']){
  const html=await read(page),start=html.indexOf('data-planning-host="calendar-actions"'),block=html.slice(start,html.indexOf('</ul>',start));
  assert.doesNotMatch(html,/data-calendar-year|data-calendar-actions-inline|data-calendar-actions-more|data-edit-calendar|data-retire-calendar/,page);
  assert.deepEqual([...block.matchAll(/data-calendar-menu="(\w+)"/g)].map(m=>m[1]),['edit','publish','replicate','history','retire'],page);
  assert.equal((block.match(/class="btn /g)||[]).length,1,page);
 }
 const app=await read('src/planning/app.js');
 assert.doesNotMatch(app,/fitCalendarActions|calendarActionsObserver|calendarYear/);
});

test('Ronda 20: el catálogo vuelve solo con la flecha y "Usar actividad" queda en la barra de acciones',async()=>{
 const app=await read('src/planning/app.js');
 assert.match(app,/data-catalog-use disabled hidden><i class="bi bi-check2" aria-hidden="true"><\/i> Usar actividad<\/button>/);
 assert.doesNotMatch(app,/<\/i> Volver'/);
 assert.match(app,/if\(!closeActivityTile\(form\)&&!closeActivityCatalog\(form\)\)closeDialog\(\);/);
});
