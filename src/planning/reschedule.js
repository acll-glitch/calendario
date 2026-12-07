import {addDays,parseDate,formatDate} from '../utils/dates.js';
import {hasChildren} from './activityParents.js';
import {expandHolidays,holidayTypes,holidayLimit,fixedDates,assertHolidayAvailable,sortHolidays} from './nonWorkingDays.js';
import {holidayDates,groupHolidays} from './holidayRanges.js';
import {isClassDictation} from '../domain/collisions.js';
const intersects=(a,p)=>a.start<=p.end&&a.end>=p.start;
const days=(a,b)=>Math.round((parseDate(b)-parseDate(a))/86400000);
/** Regla 5: días corridos, sin partir, sin mover sucesoras. */
export function pushActivity(activity,pause){
 if(!intersects(activity,pause))return {...activity};
 if(activity.start>=pause.start){const start=addDays(pause.end,1);return {...activity,start,end:addDays(start,days(activity.start,activity.end))};}
 const overlap=days(pause.start,activity.end<pause.end?activity.end:pause.end)+1;
 return {...activity,end:addDays(activity.end,overlap)};
}
export function activityHolidays(planning,activity){
 if(isClassDictation(activity))return [];
 return expandHolidays(planning.almanaque,activity.start,activity.end).filter(h=>h.tipo==='feriado');
}
export function activityRecesses(planning,activity){
 return groupHolidays(expandHolidays(planning.almanaque.filter(h=>h.tipo==='receso'),addDays(activity.start,-366),addDays(activity.end,366))).filter(pause=>intersects(activity,pause));
}
export function assertHolidayWarnings(planning,activities,acceptHolidays=false){
 const holidays=[...new Map(activities.flatMap(a=>activityHolidays(planning,a)).map(h=>[h.recordId+':'+h.fecha,h])).values()];
 if(holidays.length&&!acceptHolidays){const error=Error(`Este rango incluye ${holidays.length} feriados: ${holidays.map(h=>h.nombre+' ('+formatDate(h.fecha)+')').join('; ')}. Tenlo en cuenta.`);error.code='activity-holidays';throw error;}
}
export function assertNoRecess(planning,activity){
 if(hasChildren(planning,activity.id))return;
 const recess=activityRecesses(planning,activity)[0];
 if(recess)throw Error(`Del ${formatDate(recess.start)} al ${formatDate(recess.end)} es receso (${recess.nombre}): no puede haber actividades.`);
}
export function assertActivityAlmanac(planning,activity,{acceptHolidays=false}={}){
 assertNoRecess(planning,activity);if(!hasChildren(planning,activity.id))assertHolidayWarnings(planning,[activity],acceptHolidays);
}
/** Valida el borrador y enumera afectadas en todos los calendarios, una vez por id. */
export function holidayImpact(planning,{id,fecha,desde=fecha,hasta=desde,nombre,tipo='feriado',recurrencia='ninguna',referenceYear}={},newId='holiday-preview'){
 if(typeof nombre!=='string'||!nombre.trim()||nombre.trim().length>120)throw Error('Indica el nombre del día no laborable (máximo 120 caracteres).');
 if(!Object.hasOwn(holidayTypes,tipo)||!['ninguna','fija','variable'].includes(recurrencia))throw Error('Selecciona un tipo y una recurrencia válidos.');
 hasta=hasta||desde;
 try{if(recurrencia==='fija')fixedDates(desde,hasta,{tipo});else holidayDates(desde,hasta,holidayLimit(tipo));}catch(error){throw Error(holidayTypes[tipo]+': '+error.message);}
 const before=id?planning.almanaque.find(h=>h.id===id):null;
 if(id&&!before)throw Error('Día no laborable no encontrado.');
 if(before&&(before.recurrencia!=='variable'||recurrencia!=='variable'||before.tipo!==tipo||before.nombre!==nombre.trim()))throw Error('Conserva el tipo, la recurrencia y el nombre para agregar otra fecha.');
 if(before?.fechas.some(range=>range.desde.slice(0,4)===desde.slice(0,4)))throw Error(`Ya hay una fecha cargada para ${desde.slice(0,4)}.`);
 const holiday={id:before?.id||newId,nombre:nombre.trim(),tipo,recurrencia,...(recurrencia==='variable'?{fechas:[...(before?.fechas||[]),{desde,hasta}].sort((a,b)=>a.desde.localeCompare(b.desde))}:{desde,hasta})};
 const entries=sortHolidays([...planning.almanaque.filter(h=>h.id!==holiday.id),holiday]);assertHolidayAvailable(entries,referenceYear);
 const active=planning.activities.filter(a=>!a.deletedAt&&!hasChildren(planning,a.id));
 const from=active.reduce((date,a)=>a.start<date?a.start:date,`${referenceYear||new Date().getFullYear()}-01-01`),to=active.reduce((date,a)=>a.end>date?a.end:date,`${referenceYear||new Date().getFullYear()}-12-31`);
 // Solo la fecha nueva de una variable: agregar un año no vuelve a mover años anteriores.
 const added={...holiday,...(recurrencia==='variable'?{fechas:[{desde,hasta}]}:{})};
 // Expandir años completos conserva el fin real de la pausa, aunque quede
 // después de la última actividad. Una variable puede agregar un año sin actividades.
 const rangeFrom=recurrencia==='fija'?from:(desde<from?desde:from),rangeTo=recurrencia==='fija'?to:(hasta>to?hasta:to);
 const ranges=groupHolidays(expandHolidays([added],rangeFrom.slice(0,4)+'-01-01',rangeTo.slice(0,4)+'-12-31'));
 const affected=active.filter(a=>ranges.some(p=>intersects(a,p))&&!(tipo==='feriado'&&isClassDictation(a)));
 return {before,holiday,entries,ranges,affected};
}

/** Decisión del usuario: un receso mueve completa la actividad, incluso si empezó antes. */
export function avoidRecesses(activity,planning){
 let result={...activity};
 for(let attempt=0;attempt<1000;attempt++){
  const recess=activityRecesses(planning,result)[0];if(!recess)return result;
  const duration=days(result.start,result.end),start=addDays(recess.end,1);result={...result,start,end:addDays(start,duration)};
 }
 throw Error('No se encontró un rango libre de recesos. Revisa los recesos anuales antes de reprogramar.');
}
export function rescheduleActivity(activity,ranges,planning,type){
 const pushed=type==='receso'?activity:ranges.reduce((a,pause)=>pushActivity(a,pause),activity);
 return avoidRecesses(pushed,planning);
}
