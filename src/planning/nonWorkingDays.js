import {parseDate,formatDate} from '../utils/dates.js';
import {holidayDates,holidayRangeLabel,groupHolidays} from './holidayRanges.js';

export const holidayTypes=Object.freeze({feriado:'Feriado',suspension:'Suspensión',receso:'Receso'});
export const holidayRecurrences=Object.freeze({ninguna:'Ninguna',fija:'Anual fija',variable:'Anual variable'});
const nameKey=value=>value.normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ').toLowerCase();
const officialFixed=new Map(Object.entries({
 '01-01':'Año Nuevo','05-01':'Día del Trabajo','06-07':'Batalla de Arica y Día de la Bandera',
 '06-29':'San Pedro y San Pablo','07-23':'Día de la Fuerza Aérea del Perú','07-28':'Fiestas Patrias','07-29':'Fiestas Patrias',
 '08-06':'Batalla de Junín','08-15':'Aniversario de Arequipa (feriado local)','08-30':'Santa Rosa de Lima',
 '10-08':'Combate de Angamos','11-01':'Día de Todos los Santos','12-08':'Inmaculada Concepción','12-09':'Batalla de Ayacucho','12-25':'Navidad'
}).map(([day,name])=>[day,nameKey(name)]));
const holyNames=new Set(['jueves santo','viernes santo','jueves y viernes santo']);
export function fixedDates(desde,hasta=desde){
 if(typeof desde!=='string'||!/^\d{2}-\d{2}$/.test(desde)||typeof hasta!=='string'||!/^\d{2}-\d{2}$/.test(hasta))throw Error('Indica un día y un mes válidos.');
 return holidayDates(`2000-${desde}`,`2000-${hasta}`).map(date=>date.slice(5));
}
export function occurrenceRanges(record){
 if(record.fecha)return [{desde:record.fecha,hasta:record.fecha}];
 if(record.recurrencia==='variable')return record.fechas;
 return [{desde:record.desde,hasta:record.hasta}];
}
export function expandHolidays(records=[],from,to){
 const days=[];const first=Number(from.slice(0,4)),last=Number(to.slice(0,4));
 for(const record of records){
  const append=fecha=>{if(fecha>=from&&fecha<=to)days.push({fecha,nombre:record.nombre,tipo:record.tipo||'feriado',recordId:record.id||record.fecha});};
  if(record.recurrencia==='fija'){
   const dates=fixedDates(record.desde,record.hasta);
   for(let year=first;year<=last;year++)for(const day of dates){const fecha=`${String(year).padStart(4,'0')}-${day}`;try{parseDate(fecha);}catch{continue;}append(fecha);}
  }else for(const range of occurrenceRanges(record)){
   if(range.hasta<from||range.desde>to)continue;
   for(const fecha of holidayDates(range.desde,range.hasta))append(fecha);
  }
 }
 return days.sort((a,b)=>a.fecha.localeCompare(b.fecha));
}
function relevantYears(records,preferredYear=new Date().getFullYear()){
 preferredYear=Number.isInteger(preferredYear)&&preferredYear>0&&preferredYear<9992?preferredYear:new Date().getFullYear();
 const years=new Set(Array.from({length:9},(_,i)=>preferredYear+i));
 for(const record of records)if(record.recurrencia!=='fija')for(const range of occurrenceRanges(record))for(let year=Number(range.desde.slice(0,4));year<=Number(range.hasta.slice(0,4));year++)years.add(year);
 return [...years];
}
export function holidayConflict(records,preferredYear){
 for(const year of relevantYears(records,preferredYear)){
  const dates=new Map();
  for(const day of expandHolidays(records,`${year}-01-01`,`${year}-12-31`)){
   if(dates.has(day.fecha))return {fecha:day.fecha,occupied:dates.get(day.fecha),incoming:day};
   dates.set(day.fecha,day);
  }
 }
 return null;
}
export function assertHolidayAvailable(records,preferredYear){
 const conflict=holidayConflict(records,preferredYear);
 if(conflict)throw Error(`El ${formatDate(conflict.fecha)} ya está en el almanaque como '${conflict.occupied.nombre}'`);
}
export function validateAlmanac(records=[]){
 if(!Array.isArray(records))throw Error('Formato de almanaque inválido.');
 const ids=new Set();
 for(const record of records){
  if(!record||typeof record.nombre!=='string'||!record.nombre.trim()||record.nombre.length>120)throw Error('Entrada de almanaque inválida o duplicada.');
  if(record.fecha){parseDate(record.fecha);if(ids.has(record.fecha))throw Error('Entrada de almanaque inválida o duplicada.');ids.add(record.fecha);continue;}
  if(typeof record.id!=='string'||!record.id||ids.has(record.id)||!Object.hasOwn(holidayTypes,record.tipo)||!Object.hasOwn(holidayRecurrences,record.recurrencia))throw Error('Entrada de almanaque inválida o duplicada.');
  ids.add(record.id);
  if(record.recurrencia==='fija')fixedDates(record.desde,record.hasta);
  else{
   const ranges=occurrenceRanges(record);if(!Array.isArray(ranges)||!ranges.length)throw Error('Falta una fecha del día no laborable.');
   const years=new Set();for(const range of ranges){holidayDates(range.desde,range.hasta);const year=range.desde.slice(0,4);if(record.recurrencia==='variable'&&years.has(year))throw Error(`Ya hay una fecha cargada para ${year}.`);years.add(year);}
  }
 }
 const conflict=holidayConflict(records);if(conflict)throw Error('Entrada de almanaque inválida o duplicada.');
 return true;
}
const sortKey=record=>{const range=occurrenceRanges(record)[0];return `${record.recurrencia==='fija'?range.desde:range.desde.slice(5)}|${range.desde}|${record.nombre}|${record.id||record.fecha}`;};
export const compareHolidays=(a,b)=>sortKey(a).localeCompare(sortKey(b));
export const sortHolidays=records=>[...records].sort(compareHolidays);
const withoutYear=date=>formatDate(date).replace(/ \d{4}$/,'');
export function fixedRangeLabel(desde,hasta=desde){
 if(desde===hasta)return withoutYear(`2000-${desde}`);
 if(desde.slice(0,2)===hasta.slice(0,2))return `${Number(desde.slice(3))}–${withoutYear(`2000-${hasta}`)}`;
 return `${withoutYear(`2000-${desde}`)} – ${withoutYear(`2000-${hasta}`)}`;
}
export const variableRangeLabel=range=>range.desde.slice(0,4)===range.hasta.slice(0,4)?holidayRangeLabel(range.desde,range.hasta).replace(/ \d{4}$/,''):holidayRangeLabel(range.desde,range.hasta);
export function holidaySummary(record){
 const type=holidayTypes[record.tipo]||'Feriado';
 if(record.recurrencia==='fija')return `${fixedRangeLabel(record.desde,record.hasta)} · ${record.nombre} · ${type} · cada año`;
 if(record.recurrencia==='variable')return `${record.nombre} · ${type} · fecha variable: ${record.fechas.map(range=>`${range.desde.slice(0,4)}: ${variableRangeLabel(range)}`).join(' · ')}`;
 return `${holidayRangeLabel(record.desde||record.fecha,record.hasta||record.fecha)} · ${record.nombre} · ${type}`;
}
function chunks(entries){
 return groupHolidays(entries).flatMap(group=>Array.from({length:Math.ceil(group.dates.length/31)},(_,i)=>{const dates=group.dates.slice(i*31,i*31+31);return {desde:dates[0],hasta:dates.at(-1),nombre:group.nombre};}));
}
export function migrateAlmanac(entries=[]){
 const canonical=entries.filter(entry=>!entry.fecha),legacy=entries.filter(entry=>entry.fecha).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 if(!legacy.length)return sortHolidays(canonical);
 const yearsByDay=new Map();
 for(const entry of legacy){const key=`${nameKey(entry.nombre)}|${entry.fecha.slice(5)}`;if(!yearsByDay.has(key))yearsByDay.set(key,new Set());yearsByDay.get(key).add(entry.fecha.slice(0,4));}
 const fixed=new Map(),dated=[],holy=[];
 for(const entry of legacy){
  const name=nameKey(entry.nombre),day=entry.fecha.slice(5);
  if(holyNames.has(name)){holy.push(entry);continue;}
  if(officialFixed.get(day)===name||yearsByDay.get(`${name}|${day}`).size>1){
   const key=`${name}|${day}`;if(!fixed.has(key))fixed.set(key,{fecha:`2000-${day}`,nombre:entry.nombre});
  }else dated.push(entry);
 }
 const results=[...canonical];
 for(const range of chunks([...fixed.values()]))results.push({id:`almanaque:fija:${range.desde.slice(5)}:${encodeURIComponent(range.nombre)}`,nombre:range.nombre,tipo:'feriado',recurrencia:'fija',desde:range.desde.slice(5),hasta:range.hasta.slice(5)});
 for(const range of chunks(dated))results.push({id:`almanaque:fecha:${range.desde}:${encodeURIComponent(range.nombre)}`,nombre:range.nombre,tipo:'feriado',recurrencia:'ninguna',desde:range.desde,hasta:range.hasta});
 if(holy.length){
  const byYear=new Map();for(const entry of holy){const year=entry.fecha.slice(0,4),range=byYear.get(year);if(!range)byYear.set(year,{desde:entry.fecha,hasta:entry.fecha});else range.hasta=entry.fecha;}
  // Fechas indicadas para el almanaque institucional, sin calcular años futuros.
  byYear.set('2026',{desde:'2026-04-02',hasta:'2026-04-03'});byYear.set('2027',{desde:'2027-03-25',hasta:'2027-03-26'});
  results.push({id:'almanaque:semana-santa',nombre:'Jueves y Viernes Santo',tipo:'feriado',recurrencia:'variable',fechas:[...byYear.values()].sort((a,b)=>a.desde.localeCompare(b.desde))});
 }
 return sortHolidays(results);
}
export function prepareNonWorkingPlanning(planning,{preserveHistory=false}={}){
 if(planning.meta?.almanacRecurrenceVersion===1&&planning.meta?.historyResetVersion===1)return planning;
 return {...planning,almanaque:migrateAlmanac(planning.almanaque||[]),history:preserveHistory||planning.meta?.historyResetVersion===1?planning.history:[],meta:{...planning.meta,almanacRecurrenceVersion:1,historyResetVersion:1}};
}
