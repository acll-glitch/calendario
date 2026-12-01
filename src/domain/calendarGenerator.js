import { addDays, parseDate } from '../utils/dates.js';
import { validatePeriod } from './calendarValidator.js';
export function generateCalendar(period, idFactory = () => crypto.randomUUID()) {
  validatePeriod(period);
  const start = period.start, end = addDays(start, period.weeks * 7 - 1);
  const activity = (title, category, start, end = start) => ({ id: idFactory(), title, category, start, end });
  return {
    id: idFactory(), title: period.title.trim(), group: period.group.trim(), studyLevel:period.studyLevel||'pregrado', start, weeks: period.weeks,
    year: parseDate(start).getUTCFullYear(),
    activities: [
      activity('Matrícula', 'matricula', addDays(start, -7), addDays(start, -2)),
      activity('Bienvenida a alumnos', 'bienvenida', start),
      activity('Dictado de clases', 'clases', start, end),
      activity('Evaluaciones finales', 'evaluacion', addDays(start, (period.weeks - 1) * 7), end),
      activity('Consolidado académico', 'cierre', addDays(end, 3)),
    ],
  };
}
