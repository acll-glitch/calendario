export const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new TypeError('Fecha inválida.');
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) throw new TypeError('Fecha inválida.');
  return date;
}
export function isoDate(date) { return date.toISOString().slice(0, 10); }
export function addDays(value, days) { const date = parseDate(value); date.setUTCDate(date.getUTCDate() + days); return isoDate(date); }
const dateFormatter=new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const formattedDates=new Map();
export function formatDate(value) {
  if(!formattedDates.has(value))formattedDates.set(value,dateFormatter.format(parseDate(value)));
  return formattedDates.get(value);
}
export function academicWeek(value, start, weeks) {
  const diff = Math.round((parseDate(value) - parseDate(start)) / 86400000);
  return diff < 0 || diff >= weeks * 7 ? null : Math.floor(diff / 7) + 1;
}
export function monthRows(year, month) {
  const first = new Date(Date.UTC(year, month, 1, 12));
  const offset = (first.getUTCDay() + 6) % 7;
  return Array.from({ length: 6 }, (_, row) => Array.from({ length: 7 }, (_, col) => {
    const date = new Date(Date.UTC(year, month, 1 - offset + row * 7 + col, 12));
    return date.getUTCMonth() === month ? isoDate(date) : null;
  }));
}
