import {parseDate,formatDate} from '../utils/dates.js';
import {holidayDates,holidayRangeLabel} from './holidayRanges.js';

export const holidayTypes=Object.freeze({feriado:'Feriado',suspension:'Suspensión',receso:'Receso'});
export const holidayRecurrences=Object.freeze({ninguna:'Ninguna',fija:'Anual fija',variable:'Anual variable'});
export const holidayLimit=tipo=>({maxDays:tipo==='feriado'?31:366});
export function fixedDates(desde,hasta=desde,{tipo='feriado'}={}){
 if(typeof desde!=='string'||!/^\d{2}-\d{2}$/.test(desde)||typeof hasta!=='string'||!/^\d{2}-\d{2}$/.test(hasta))throw Error('Indica un día y un mes válidos.');
 return holidayDates(`2000-${desde}`,`2000-${hasta}`,holidayLimit(tipo)).map(date=>date.slice(5));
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
   const dates=fixedDates(record.desde,record.hasta,{tipo:record.tipo});
   for(let year=first;year<=last;year++)for(const day of dates){const fecha=`${String(year).padStart(4,'0')}-${day}`;try{parseDate(fecha);}catch{continue;}append(fecha);}
  }else for(const range of occurrenceRanges(record)){
   if(range.hasta<from||range.desde>to)continue;
   for(const fecha of holidayDates(range.desde,range.hasta,holidayLimit(record.tipo||'feriado')))append(fecha);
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
   const key=day.tipo+':'+day.fecha;
   if(dates.has(key))return {fecha:day.fecha,occupied:dates.get(key),incoming:day};
   dates.set(key,day);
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
  if(record.fecha){parseDate(record.fecha);const key=(record.tipo||'feriado')+':'+record.fecha;if(record.tipo&&!Object.hasOwn(holidayTypes,record.tipo)||ids.has(key))throw Error('Entrada de almanaque inválida o duplicada.');ids.add(key);continue;}
  if(typeof record.id!=='string'||!record.id||ids.has(record.id)||!Object.hasOwn(holidayTypes,record.tipo)||!Object.hasOwn(holidayRecurrences,record.recurrencia))throw Error('Entrada de almanaque inválida o duplicada.');
  ids.add(record.id);
  if(record.recurrencia==='fija')fixedDates(record.desde,record.hasta,{tipo:record.tipo});
  else{
   const ranges=occurrenceRanges(record);if(!Array.isArray(ranges)||!ranges.length)throw Error('Falta una fecha del día no laborable.');
   const years=new Set();for(const range of ranges){holidayDates(range.desde,range.hasta,holidayLimit(record.tipo||'feriado'));const year=range.desde.slice(0,4);if(record.recurrencia==='variable'&&years.has(year))throw Error(`Ya hay una fecha cargada para ${year}.`);years.add(year);}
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
