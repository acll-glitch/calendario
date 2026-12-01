import { validateCalendars } from '../domain/calendarValidator.js';
export function createLocalCalendarRepository({ storage, key = 'calendario-academico:v1' }) {
  let restored=false;
  return {
    load() {
      const raw = storage.getItem(key);
      if (raw === null) return null;
      const envelope = JSON.parse(raw);
      if (envelope.version !== 1) throw new Error('Versión de almacenamiento no compatible.');
      validateCalendars(envelope.calendars);
      restored=envelope.restored===true;
      return envelope.calendars;
    },
    isRestored:()=>restored,
    save(calendars,options={}) {
      validateCalendars(calendars);
      const nextRestored=options.restored??restored;
      storage.setItem(key, JSON.stringify({ version: 1, calendars,restored:nextRestored }));
      restored=nextRestored;
    },
  };
}
