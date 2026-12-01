import {addDays,parseDate} from '../utils/dates.js';
import {visibleVocabulary} from './presentation.js';

const unnamed='Actividad sin etiqueta en la leyenda';
export const referenceTitle=title=>title===unnamed?'Por clasificar (consultar)':/^bienvenida (?:de|a) alumnos$/i.test(title)?'Bienvenida a alumnos':/^consolidado (?:del? )?periodo académico$/i.test(title)?'Consolidado del periodo académico':visibleVocabulary(title);
export const normalizedReferenceName=title=>visibleVocabulary(referenceTitle(title)).normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/gu,' ').toLocaleLowerCase('es').replace(/s$/u,'');
const key=activity=>JSON.stringify([normalizedReferenceName(activity.source?.teachingBlock?'Dictado de clases':activity.title),activity.start,activity.end]);
const origins=activity=>activity.source.origins;
const uniqueOrigins=records=>[...new Map(records.map(origin=>[`${origin.calendarId}::${origin.originalActivityId}`,origin])).values()];
const weekdays=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'];
const monday=day=>addDays(day,-((parseDate(day).getUTCDay()+6)%7));

function teachingTitle(activity){
 const groups=[...new Set(origins(activity).map(origin=>origin.calendarId))];
 if(groups.length>1)return 'Dictado de clases';
 const pieces=origins(activity),weekday=parseDate(pieces[0].start).getUTCDay();
 const weekly=pieces.every(piece=>piece.start===piece.end&&parseDate(piece.start).getUTCDay()===weekday);
 return `${weekly?`Clases de los ${weekdays[weekday]}`:'Dictado de clases'} · ${pieces[0].calendarTitle}`;
}

function combine(first,others){
 const all=[first,...others];
 const mergedOrigins=uniqueOrigins(all.flatMap(origins));
 return {...first,audience:all.some(a=>a.audience==='internal')?'internal':'public',source:{...first.source,origins:mergedOrigins,periodCodes:[...new Set(mergedOrigins.flatMap(origin=>origin.periodCodes))]}};
}

/** Consolidación en los datos, independiente de los filtros y de la presentación. */
export function consolidateReferences(activities){
 const result=new Map();
 for(const activity of activities){
  const identity=key(activity),previous=result.get(identity);
  result.set(identity,previous?combine(previous,[activity]):activity);
 }
 return [...result.values()].map(activity=>activity.source.teachingBlock?{...activity,title:teachingTitle(activity)}:activity);
}

/** El hueco cuenta los días sin clases entre los extremos inclusivos. */
export function mergeTeachingBlocks(activities){
 const groups=new Map(),rest=[];
 for(const activity of activities){
  const group=activity.source.calendarId;
  if(normalizedReferenceName(activity.title)!=='dictado de clase'){rest.push(activity);continue;}
  if(!groups.has(group))groups.set(group,[]);
  groups.get(group).push(activity);
 }
 for(const pieces of groups.values()){
  pieces.sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end));
  let block=null;
  for(const piece of pieces){
   const gap=block?(parseDate(piece.start)-parseDate(block.end))/86400000-1:Infinity;
   if(gap<=6){
    block=combine(block,[piece]);
    if(piece.end>block.end)block.end=piece.end;
   }else{
    if(block)rest.push(block);
    block={...piece,title:`Dictado de clases · ${piece.source.calendarTitle}`,source:{...piece.source,teachingBlock:true}};
   }
  }
  if(block)rest.push(block);
 }
 return rest;
}

/** Añade solo un segundo semestre respaldado por cuatro semanas reales de clases. */
export function createSemesterPeriods(periods,calendars,teachingBlocks){
 return periods.flatMap(period=>{
  if(period.type!=='academic')return [period];
  const calendar=calendars.find(c=>c.id===period.sourceCalendarId);
  const blocks=teachingBlocks.filter(a=>a.source.teachingBlock&&a.source.calendarId===calendar.id).sort((a,b)=>a.start.localeCompare(b.start));
  const phases=[];
  for(const block of blocks){
   const previous=phases.at(-1)?.at(-1);
   if(!previous||(parseDate(block.start)-parseDate(previous.end))/86400000-1>28)phases.push([]);
   phases.at(-1).push(block);
  }
  const following=phases.slice(1).find(phase=>{
   const weeks=new Set();
   for(const block of phase)for(const piece of origins(block))for(let day=piece.start;day<=piece.end;day=addDays(day,1))weeks.add(monday(day));
   return weeks.size>=4;
  });
  if(!following)return [period];
  const start=monday(following[0].start),year=following[0].start.slice(0,4);
  return [{...period,name:`${calendar.title} · ${period.start.slice(0,4)}-I`,semester:'I'},
   {...period,id:`${period.id}-II`,code:`${period.code}-II`,name:`${calendar.title} · ${year}-II`,start,end:addDays(start,calendar.weeks*7-1),semester:'II',rangeBasis:'segunda etapa de clases; lunes inicial y semanas del grupo'}];
 });
}

const holidayNames={
 '2026-01-01':'Año Nuevo','2027-01-01':'Año Nuevo',
 '2026-04-02':'Jueves Santo','2026-04-03':'Viernes Santo',
 '2026-05-01':'Día del Trabajo',
 '2026-06-07':'Batalla de Arica y Día de la Bandera',
 '2026-06-29':'San Pedro y San Pablo',
 '2026-07-23':'Día de la Fuerza Aérea del Perú',
 '2026-07-28':'Fiestas Patrias','2026-07-29':'Fiestas Patrias',
 '2026-08-06':'Batalla de Junín',
 '2026-08-15':'Aniversario de Arequipa (feriado local)',
 '2026-08-30':'Santa Rosa de Lima',
 '2026-10-08':'Combate de Angamos',
 '2026-11-01':'Día de Todos los Santos',
 '2026-12-08':'Inmaculada Concepción','2026-12-09':'Batalla de Ayacucho',
 '2026-12-25':'Navidad'
};

export function extractAlmanac(activities){
 const byDay=new Map(),remaining=[];
 for(const activity of activities){
  if(activity.category!=='feriado'){remaining.push(activity);continue;}
  for(let day=activity.start;day<=activity.end;day=addDays(day,1)){
   if(!byDay.has(day))byDay.set(day,[]);
   byDay.get(day).push(...origins(activity));
  }
 }
 const dates=[...byDay.keys()].sort();
 return {activities:remaining,almanaque:dates.map(fecha=>({fecha,nombre:holidayNames[fecha]||'Día no laborable (por confirmar)'})),almanacOrigins:Object.fromEntries(dates.map(day=>[day,uniqueOrigins(byDay.get(day))]))};
}
