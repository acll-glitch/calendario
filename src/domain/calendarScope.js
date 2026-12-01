import {activityPeriodKeys} from './periodGrouping.js';
import {calendarBelongsToArea,activityBelongsToArea} from './areaContext.js';

/**
 * Clasificación de consulta. PES se asigna a Posgrado por indicación del usuario (pendiente de ratificación institucional).
 * El nivel explícito, si existe, tiene prioridad sobre las heurísticas de la plantilla.
 */
export const studyLevels=Object.freeze({
  pregrado:{name:'Pregrado',hint:'Regulares e ingresantes'},
  posgrado:{name:'Posgrado',hint:'PES (Examen de Suficiencia Profesional para Egresado), según indicación recibida'},
  otros:{name:'Otros procesos',hint:'Admisión y otros procesos no asociados a un nivel'}
});

export function calendarStudyLevel(calendar,calendars=[]){
  const original=calendar.kind==='treasury'
    ?calendars.find(c=>c.id===calendar.parentCalendarId)||calendar
    :calendar;
  if(Object.hasOwn(studyLevels,original.studyLevel))return original.studyLevel;
  const sheet=String(original.source?.sheet||'').toLowerCase();
  const labels=`${original.title||''} ${original.group||''}`.toLowerCase();
  // El título PES/ESP se prioriza antes de las reglas de regulares e ingresantes.
  if(/\bpes\b|examen de suficiencia|\besp\b/.test(`${sheet} ${labels}`))return 'posgrado';
  if(/\bpregrado\b/.test(labels)||/\bing[ .-]|ingresant|\breg[ .-]|regular/.test(`${sheet} ${labels}`))return 'pregrado';
  return 'otros';
}

export function periodsForLevel(calendars,level,area='todos',definitions=[]){
  const found=calendars.filter(c=>calendarStudyLevel(c,calendars)===level)
    .flatMap(c=>[...(Array.isArray(c.periodIds)?c.periodIds:[]),...(c.periodGroup?[c.periodGroup]:[]),...c.activities.flatMap(a=>activityPeriodKeys(c,a))]);
  return [...new Set([...found,...definitions.filter(d=>d.studyLevel===level).map(d=>d.id)])].sort((a,b)=>a.localeCompare(b,'es'));
}

/** Un periodo activa de una vez los calendarios que tienen eventos dentro de él. */
export function calendarIdsForScope(calendars,{level='pregrado',area='todos',periods=[]}={}){
  if(!periods.length)return [];
  return calendars.filter(c=>
    calendarStudyLevel(c,calendars)===level && (
      (c.calendarType==='custom'&&c.activities.length===0&&!c.periodIds?.length&&(area==='todos'||c.areaIds?.includes(area))) ||
      (Array.isArray(c.periodIds)&&c.periodIds.some(p=>periods.includes(p))&&(area==='todos'||!c.areaIds?.length||c.areaIds.includes(area))) ||
      (c.activities.length===0&&periods.includes(c.periodGroup)) ||
      c.activities.some(a=>activityBelongsToArea(c,a,area)&&activityPeriodKeys(c,a).some(p=>periods.includes(p)))
    )
  ).map(c=>c.id);
}

export function yearsWithData(calendars,periodDefinitions=[]){
  const years=new Set();
  for(const p of periodDefinitions)if(p.startMonth&&p.endMonth){for(let y=Number(p.startMonth.slice(0,4));y<=Number(p.endMonth.slice(0,4));y++)years.add(y);}
  for(const c of calendars){
    if(c.startMonth&&c.endMonth)for(let y=Number(c.startMonth.slice(0,4));y<=Number(c.endMonth.slice(0,4));y++)years.add(y);
    for(const a of c.activities){
      const start=Number(a.start.slice(0,4)),end=Number(a.end.slice(0,4));
      for(let year=start;year<=end&&year<2102;year++)years.add(year);
    }
  }
  return [...years].sort((a,b)=>a-b);
}
