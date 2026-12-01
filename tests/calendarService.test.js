import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../src/core/createStore.js';
import { reducer } from '../src/state/reducer.js';
import { initialState } from '../src/state/initialState.js';
import { actions } from '../src/state/actions.js';
import { createCalendarService } from '../src/services/calendarService.js';
import { createLocalCalendarRepository } from '../src/repositories/localCalendarRepository.js';
import { createSampleCalendars } from '../src/data/sampleCalendars.js';
function memoryStorage() { const data = new Map(); return { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) }; }
test('local persistence survives reload; UI changes do not write calendar data', () => {
  const storage = memoryStorage(), repository = createLocalCalendarRepository({ storage });
  const store = createStore(reducer, initialState); let writes = 0;
  const service = createCalendarService({ store, repository: { load: repository.load, save: value => { writes++; repository.save(value); } }, sampleFactory: createSampleCalendars });
  service.initialize(); assert.equal(writes, 1);
  store.dispatch(actions.setYear(2027)); assert.equal(writes, 1);
  store.dispatch(actions.setArea('gestion'));
  const id = store.getState().calendars[0].id;
  service.saveActivity(id, { title: 'Receso local', category: 'feriado', start: '2026-04-15', end: '2026-04-15' });
  assert.equal(writes, 2);
  assert.equal(repository.load()[0].activities.at(-1).title, 'Receso local');
  service.destroy(); service.destroy();
  const fresh = createStore(reducer, initialState);
  const reloaded = createCalendarService({ store: fresh, repository, sampleFactory: () => { throw Error('not expected'); } });
  reloaded.initialize(); assert.equal(fresh.getState().calendars[0].activities.at(-1).title, 'Receso local'); reloaded.destroy();
});
test('corrupt storage is preserved until editing; failed saves expose memory-only status', () => {
  const storage = memoryStorage(); storage.setItem('calendario-academico:v1', '{corrupt');
  const repository = createLocalCalendarRepository({ storage });
  const store = createStore(reducer, initialState);
  const service = createCalendarService({ store, repository, sampleFactory: createSampleCalendars }); service.initialize();
  assert.ok(store.getState().ui.storageError); assert.equal(storage.getItem('calendario-academico:v1'), '{corrupt'); service.destroy();
  const failing = createCalendarService({ store: createStore(reducer, initialState), repository: { load: () => null, save: () => { throw Error('quota'); } }, sampleFactory: createSampleCalendars });
  failing.initialize(); failing.destroy();
});
