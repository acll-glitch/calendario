import test from 'node:test';
import assert from 'node:assert/strict';
import { createSourceCalendars } from '../src/data/calendarData.js';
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