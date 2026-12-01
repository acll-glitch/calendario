import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {selectEventDetails} from '../src/components/Calendar/EventDetails.js';

function storeWithActivity(){
  const store=createStore(reducer,initialState);
  store.dispatch(actions.hydrate([{
    id:'example',title:'Calendario institucional',group:'Ingresantes',start:'2026-03-01',weeks:16,
    activities:[{id:'event-one',title:'Actividad académica',category:'clases',start:'2026-03-23',end:'2026-03-23',audience:'public'}]
  }]));
  store.dispatch(actions.selectCalendars(['example']));
  return store;
}

test('V7 rechaza la vista Día eliminada pero conserva Año, Mes y Gantt',()=>{
  const store=storeWithActivity();
  store.dispatch(actions.setView('day'));
  assert.equal(store.getState().ui.view,'year');
  store.dispatch(actions.setVisibleMonth(2));
  assert.equal(store.getState().ui.visibleMonth,2);
  store.dispatch(actions.setView('gantt'));
  assert.equal(store.getState().ui.view,'gantt');
  store.dispatch(actions.setView('year'));
  assert.equal(store.getState().ui.view,'year');
});

test('V7 mantiene el detalle contextual al seleccionar una fecha, incluso en consulta pública',()=>{
  const store=storeWithActivity();
  store.dispatch(actions.setAccessMode('public'));
  store.dispatch(actions.selectDay('2026-03-23'));
  const model=selectEventDetails(store.getState());
  assert.equal(model?.day,'2026-03-23');
  assert.deepEqual(model?.events.map(e=>e.title),['Actividad académica']);
  store.dispatch(actions.inspectEvent({calendarId:'example',id:'event-one'}));
  const detail=selectEventDetails(store.getState());
  assert.equal(detail?.activity?.title,'Actividad académica');
});
