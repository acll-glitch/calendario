import dataset from './calendario-2027.json' with {type:'json'};
import dataset2026 from './calendario-2026.json' with {type:'json'};

// Arranque: 2027 (Tere). Los calendarios 2026 («… 2026 con Octubre v1.1 - 7may2026») se agregan en el navegador
// con data2026.js (R46.8), sin cambiar este arranque ni las pruebas que lo cuentan. Cada actividad cita su Excel.
const files2026=Object.fromEntries(dataset2026.calendars.map(c=>[c.id,dataset2026.source.file]));
export const excelSources=Object.freeze([Object.freeze({...dataset.source})]);
export const source2026=Object.freeze({...dataset2026.source});
export const sourceFileOf=calendarId=>files2026[calendarId]||dataset.source.file;
export function createSourceCalendars(){return structuredClone(dataset.calendars);}
export function createSourceAlmanac(){return structuredClone(dataset.almanac);}
export function createSource2026Calendars(){return structuredClone(dataset2026.calendars);}
export function createSource2026Almanac(){return structuredClone(dataset2026.almanac);}
export function sourceAudit(){return structuredClone(dataset.report);}
