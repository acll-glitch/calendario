import test from 'node:test';
import assert from 'node:assert/strict';
import { generateCalendar } from '../src/domain/calendarGenerator.js';
import { addDays, academicWeek, monthRows } from '../src/utils/dates.js';
import { validateCalendars, validateActivity } from '../src/domain/calendarValidator.js';
const period = { title: 'Regular', group: 'Pregrado', start: '2026-03-23', weeks: 16 };
test('16-week calendar, exact boundaries and independent ids', () => {
  let id = 0; const calendar = generateCalendar(period, () => String(++id)); validateCalendars([calendar]);
  assert.equal(calendar.activities.find(a => a.category === 'clases').end, '2026-07-12');
  assert.equal(academicWeek('2026-07-12', calendar.start, 16), 16);
  assert.equal(academicWeek('2026-07-13', calendar.start, 16), null);
  assert.equal(academicWeek('2026-03-22', calendar.start, 16), null);
  assert.equal(new Set([calendar.id, ...calendar.activities.map(a => a.id)]).size, 6);
});
test('leap years, month placement and periods across years', () => {
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  const march = monthRows(2026, 2); assert.equal(march[0][6], '2026-03-01'); assert.equal(march.flat().filter(Boolean).length, 31);
  for (const weeks of [1, 16, 52]) validateCalendars([generateCalendar({ ...period, start: '2026-12-28', weeks })]);
});
test('rejects invalid dates, unknown categories, reversed ranges and duplicate ids', () => {
  assert.throws(() => generateCalendar({ ...period, start: '2026-02-30' }));
  assert.throws(() => generateCalendar({ ...period, weeks: 0 }));
  const calendar = generateCalendar(period); const activity = calendar.activities[0];
  assert.throws(() => validateActivity({ ...activity, category: '__proto__' }));
  assert.throws(() => validateActivity({ ...activity, end: '2026-01-01' }));
  assert.throws(() => validateCalendars([{ ...calendar, activities: [activity, activity] }]));
});
