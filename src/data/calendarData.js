import dataset from './calendario-2027.json' with {type:'json'};
import dataset2026 from './calendario-2026.json' with {type:'json'};
import {DATA_2026} from '../planning/storageKeys.js';

// R46.7 (10/12/2026): con ?datos=2026 el arranque suma los calendarios 2026 («… 2026 con Octubre v1.1 - 7may2026»).
// Sin el parámetro (y en las pruebas de node) solo 2027, como hasta ahora. Cada actividad cita su propio Excel.
const extra=DATA_2026?dataset2026:{calendars:[],almanac:[],report:[]};
const files=Object.fromEntries(extra.calendars.map(c=>[c.id,dataset2026.source.file]));
export const excelSources=Object.freeze([Object.freeze({...dataset.source}),...(DATA_2026?[Object.freeze({...dataset2026.source})]:[])]);
export const sourceFileOf=calendarId=>files[calendarId]||dataset.source.file;
export function createSourceCalendars(){return structuredClone([...dataset.calendars,...extra.calendars]);}
export function createSourceAlmanac(){
 const byDate=new Map(structuredClone(dataset.almanac).map(h=>[h.date,h]));
 for(const h of structuredClone(extra.almanac)){const x=byDate.get(h.date);if(x)x.calendars=[...new Set([...x.calendars,...h.calendars])];else byDate.set(h.date,h);}
 return [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date));
}
export function sourceAudit(){return structuredClone([...dataset.report,...extra.report]);}
