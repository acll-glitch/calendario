import {visibleActivities,queryOptions} from './domain.js';
import {addDays} from '../utils/dates.js';
import {canViewActivity} from './access.js';

export function discardLegacyCalendarPreference(storage){try{storage.removeItem('isur:planificacion:alumno-mi-calendario-v1');}catch{/*la consulta ya no usa esta preferencia*/}}
export const isPastActivity=(activity,today=new Date().toLocaleDateString('sv-SE'))=>activity.end<today;
export function favoriteActivities(planning,ids,today=new Date().toLocaleDateString('sv-SE')){
 return planning.activities.filter(a=>canViewActivity(a,planning,'alumno')&&ids.includes(a.id)).sort((a,b)=>isPastActivity(a,today)-isPastActivity(b,today)||a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
}
export const IMPORTANT_STORAGE_KEY='isur:planificacion:alumno-importantes-v1';
const cleanIds=value=>Array.isArray(value)?[...new Set(value.filter(id=>typeof id==='string'&&id.length<=240))].slice(0,15000):[];
export function loadImportantActivities(storage){
 try{return cleanIds(JSON.parse(storage.getItem(IMPORTANT_STORAGE_KEY)||'[]'));}catch{return [];}
}
export function saveImportantActivities(storage,ids){
 const next=cleanIds(ids);storage.setItem(IMPORTANT_STORAGE_KEY,JSON.stringify(next));return next;
}
export function clearFavoriteActivities({storage,ui,dispatch}){
 if(ui.role!=='alumno')return false;
 const ids=saveImportantActivities(storage,[]);
 dispatch({importantActivityIds:ids});
 return true;
}

const escapeText=value=>String(value??'').replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
function foldLine(line){
 const encoder=new TextEncoder(),lines=[];let current='',size=0;
 for(const character of line){
  const bytes=encoder.encode(character).length;
  if(size+bytes>75){lines.push(current);current=' ';size=1;}
  current+=character;size+=bytes;
 }
 lines.push(current);return lines.join('\r\n');
}

/** Fechas de día completo: DTEND es exclusivo y el UID permanece estable. */
export function buildStudentCalendar(planning,ui,{now=new Date().toISOString(),favorites=false}={}){
 if(ui.role!=='alumno')throw Error('La descarga a calendario está disponible solo para el alumno.');
 const activities=favorites?favoriteActivities(planning,ui.importantActivityIds):visibleActivities(planning,queryOptions(ui));
 const stamp=new Date(now).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//ISUR//Calendario institucional//ES','CALSCALE:GREGORIAN'];
 for(const a of activities)lines.push('BEGIN:VEVENT',`UID:${encodeURIComponent(a.id)}@calendario.isur.local`,`DTSTAMP:${stamp}`,`DTSTART;VALUE=DATE:${a.start.replace(/-/g,'')}`,`DTEND;VALUE=DATE:${addDays(a.end,1).replace(/-/g,'')}`,`SUMMARY:${escapeText(a.title)}`,'END:VEVENT');
 lines.push('END:VCALENDAR');return lines.map(foldLine).join('\r\n')+'\r\n';
}
