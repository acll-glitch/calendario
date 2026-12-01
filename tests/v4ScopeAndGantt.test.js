import test from 'node:test';
import assert from 'node:assert/strict';
import {createExcelCalendars} from '../src/data/excelCalendars.js';
import {separateTreasuryCalendars} from '../src/domain/treasuryCalendars.js';
import {calendarStudyLevel,periodsForLevel,calendarIdsForScope,yearsWithData} from '../src/domain/calendarScope.js';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {selectVisibleActivities} from '../src/state/selectors.js';
import {getGanttTimeline} from '../src/domain/ganttTimeline.js';

const calendars=separateTreasuryCalendars(createExcelCalendars());
const makeStore=()=>{const store=createStore(reducer,initialState);store.dispatch(actions.hydrate(calendars));return store};

test('niveles: PES se consulta en Posgrado por la indicación del usuario',()=>{
  assert.deepEqual(periodsForLevel(calendars,'pregrado'),['2026-I','2026-II','2026-III']);
  assert.deepEqual(periodsForLevel(calendars,'posgrado'),['2026-I','2026-II']);
  assert.ok(periodsForLevel(calendars,'otros').includes('2026-I'));
  assert.equal(calendarStudyLevel(calendars.find(c=>c.id==='excel-2026-v1-5'),calendars),'posgrado');
  assert.ok(calendarIdsForScope(calendars,{level:'pregrado',periods:['2026-III']}).every(id=>id.includes('octubre')));
});

test('seleccionar el tercer periodo autoselecciona solo sus calendarios vinculados',()=>{
 const store=makeStore();store.dispatch(actions.selectPeriods(['2026-III']));
 const selected=store.getState().ui.selectedCalendarIds;
 assert.equal(selected.length,2);
 assert.ok(selected.includes('provisional-2026-ing-octubre'));
 assert.ok(selected.includes('provisional-2026-ing-octubre:tesoreria:2026-III'));
 assert.ok(!selected.some(id=>id.includes('excel-2026-v1-5')));
 const events=selectVisibleActivities(store.getState());
 assert.equal(events.length,6);
 assert.deepEqual(events.filter(a=>a.category==='pago').map(a=>a.start).sort(),['2026-10-24','2026-11-11','2026-12-10','2027-01-13','2027-02-03']);
});

test('el Gantt mantiene las fechas de 2026 a 2027 sin inventar inicio de clases',()=>{
 const store=makeStore();store.dispatch(actions.selectPeriods(['2026-III']));
 const visible=selectVisibleActivities(store.getState());
 assert.ok(!visible.some(a=>a.category==='clases'||a.title.includes('Bienvenida')));
 const years=yearsWithData(calendars);assert.deepEqual(years,[2026,2027]);
 const timeline=getGanttTimeline({...store.getState().ui,ganttScale:'months'},visible);
 assert.equal(timeline.from,'2026-10-01');assert.equal(timeline.to,'2027-02-28');
});

test('la leyenda suma categorías en vez de reemplazarlas',()=>{
 const store=makeStore();store.dispatch(actions.selectPeriods(['2026-III']));
 store.dispatch(actions.setCategory('pago'));
 store.dispatch(actions.setCategory('matricula'));
 assert.deepEqual(store.getState().ui.categoryFilters,['pago','matricula']);
 assert.equal(selectVisibleActivities(store.getState()).length,6);
 store.dispatch(actions.setCategory('pago'));
 assert.deepEqual(store.getState().ui.categoryFilters,['matricula']);
 assert.equal(selectVisibleActivities(store.getState()).length,1);
 store.dispatch(actions.setCategory('all'));
 assert.deepEqual(store.getState().ui.categoryFilters,[]);
});

test('cambiar de nivel es una transición controlada que no modifica datos',()=>{
 const store=makeStore(),before=store.getState().calendars;
 store.dispatch(actions.setStudyLevel('otros'));
 assert.equal(store.getState().calendars,before);
 assert.ok(store.getState().ui.selectedCalendarIds.every(id=>calendarStudyLevel(before.find(c=>c.id===id),before)==='otros'));
 store.dispatch(actions.setStudyLevel('posgrado'));
 assert.ok(store.getState().ui.selectedCalendarIds.length>0);
 assert.ok(store.getState().ui.selectedCalendarIds.every(id=>calendarStudyLevel(before.find(c=>c.id===id),before)==='posgrado'));
 assert.deepEqual(store.getState().ui.selectedPeriods,['2026-I','2026-II']);
});
