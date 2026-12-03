import { generateCalendar } from '../../src/domain/calendarGenerator.js';
/** Illustrative local data. Not an import or an approved institutional calendar. */
export function createSampleCalendars() {
  let counter = 0;
  const id = () => `sample-${++counter}`;
  return [
    { title: 'Periodo regular 2026-I', group: 'Pregrado · Regular marzo', start: '2026-03-23', weeks: 16 },
    { title: 'Periodo regular 2026-II', group: 'Pregrado · Regular agosto', start: '2026-08-24', weeks: 16 },
  ].map((period, index) => {
    const calendar = generateCalendar(period, id);
    const payments = index === 0 ? ['2026-03-21', '2026-04-15', '2026-05-13', '2026-06-10', '2026-07-01'] : ['2026-08-22', '2026-09-16', '2026-10-14', '2026-11-11', '2026-12-01'];
    payments.forEach((day, i) => calendar.activities.push({ id: id(), title: `Cuota ${i + 1}`, category: 'pago', start: day, end: day }));
    return calendar;
  });
}
