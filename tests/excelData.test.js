import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceCalendars } from '../src/data/calendarData.js';
import { validateCalendars } from '../src/domain/calendarValidator.js';
import { createStore } from '../src/core/createStore.js';
import { initialState } from '../src/state/initialState.js';
import { reducer } from '../src/state/reducer.js';
import { createCalendarService } from '../src/services/calendarService.js';
import { createSampleCalendars } from './fixtures/sampleCalendars.js';

test('only visible worksheets of both Excel workbooks import with provenance and valid dates', () => {
  const calendars = createSourceCalendars(); validateCalendars(calendars);
  assert.equal(calendars.length, 8);
  assert.equal(calendars[0].source.sheet, '2026 REG MARZO Y REG AGOSTO');
  assert.equal(calendars.flatMap(c => c.activities).length, 526);
  for (const calendar of calendars.filter(c=>c.id.startsWith('excel-'))) for (const activity of calendar.activities) {
    assert.ok(calendar.source.sources.some(origin=>origin.sheet===activity.source.sheet));
    assert.ok(activity.source.cells.length);
    assert.ok(activity.source.cells.every(cell => /^[A-Z]+\d+$/.test(cell)));
  }
});
test('late-month top-row dates use the numeric day, not their grid position', () => {
  const calendar = createSourceCalendars()[0];
  const march = calendar.activities.find(a => a.source.cells.includes('T7'));
  assert.ok(march.start <= '2026-03-30' && march.end >= '2026-03-30');
  assert.ok(!calendar.activities.some(a => a.category === 'clases' && a.source.cells.includes('T7') && a.start === '2026-02-23'));
  assert.equal(calendar.weekLabels['2026-03-30'], 2);
  assert.equal(calendar.weekLabels['2026-08-24'], 1);
  assert.equal(calendar.weekLabels['2026-12-07'], 16);
});
test('payment schedules retain exact dates and original text', () => {
  const regular = createSourceCalendars()[0];
  const payment = regular.activities.find(a => a.title === 'Cuota 2 · 2026-I');
  assert.equal(payment.start, '2026-04-15'); assert.deepEqual(payment.source.cells, ['AN10','AO10']);
  const matricula = regular.activities.find(a => a.title === 'Pago de matrícula · 2026-I');
  assert.equal(matricula.start, '2026-03-21'); assert.equal(matricula.source.originalText, 'Hasta 21-Mar');
  const pes = createSourceCalendars().find(c => c.source.sheet === 'PES 2025 (todos sin GOT)');
  const esp = pes.activities.find(a => a.title === 'Pago ESP · 2026-II');
  assert.equal(esp.start, '2027-01-05'); assert.equal(esp.end, '2027-01-06');
});
test('red Sundays are not admission examinations; source contradictions are retained', () => {
  const calendars = createSourceCalendars();
  const admission = calendars.find(c => c.calendarType === 'admission');
  assert.equal(admission.activities.filter(a => a.category === 'admision').length, 5);
  assert.ok(!admission.activities.some(a => a.start === '2026-01-04'));
  const march = calendars.find(c => c.title === '2026-I ING MARZO');
  assert.ok(march.activities.some(a => a.category === 'feriado' && a.start <= '2026-11-11' && a.end >= '2026-11-11'));
  assert.ok(march.activities.some(a => a.category === 'pago' && a.start === '2026-11-11'));
  assert.ok(march.source.notes.length);
});
test('initial migration replaces untouched samples, preserves edits, and never duplicates imports', () => {
  let saved = createSampleCalendars(); saved[1].activities[0].title = 'Mi modificación';
  let writes = 0;
  const repository = { load: () => structuredClone(saved), save: value => { saved = structuredClone(value); writes++; } };
  const options = { repository, sampleFactory: createSampleCalendars, referenceFactory: createSourceCalendars };
  const store = createStore(reducer, initialState);
  const service = createCalendarService({ ...options, store }); service.initialize();
  assert.equal(saved.length, 9); assert.equal(writes, 1);
  assert.ok(saved.some(c => c.activities.some(a => a.title === 'Mi modificación')));
  assert.equal(store.getState().ui.selectedCalendarId, 'excel-2026-v1-1'); service.destroy();
  const next = createCalendarService({ ...options, store: createStore(reducer, initialState) }); next.initialize();
  assert.equal(saved.length, 9); assert.equal(writes, 1); next.destroy();
});
