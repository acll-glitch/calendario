import {createSourceCalendars,createSourceAlmanac,createSource2026Calendars,createSource2026Almanac,source2026} from '../data/calendarData.js';
import {createReferencePlanning,validatePlanning} from './domain.js';

/* R46.8 (10/12/2026) · Calendarios 2026 visibles para todos sin reiniciar a nadie.
 * Al abrir el prototipo se agregan UNA vez los 8 calendarios 2026, sus actividades y feriados a los datos que el
 * navegador ya tiene (lo probado por Registro se conserva; la clave sigue en v15). Las actividades que 2026 y 2027
 * comparten (exámenes de recuperación 06–08/01/2027, consolidado 15/01/2027) no se duplican: suman los calendarios
 * 2026 a la actividad que ya existe. Las nuevas siguen la numeración. Si algo no valida, los datos quedan como estaban.
 * Reemplaza el modo ?datos=2026 de la ronda 46.7. */
export const CALENDAR_IDS_2026=Object.freeze(createSource2026Calendars().map(c=>c.id));
const ids2026=new Set(CALENDAR_IDS_2026);
let reference=null;
function reference2026(){
 if(reference)return reference;
 const almanac=new Map(createSourceAlmanac().map(h=>[h.date,h]));
 for(const h of createSource2026Almanac()){const x=almanac.get(h.date);if(x)x.calendars=[...new Set([...x.calendars,...h.calendars])];else almanac.set(h.date,h);}
 reference=createReferencePlanning([...createSourceCalendars(),...createSource2026Calendars()],[...almanac.values()].sort((a,b)=>a.date.localeCompare(b.date)));
 return reference;
}
export function addData2026(planning){
 if(!planning||planning.meta?.data2026||planning.calendars?.some(c=>ids2026.has(c.id)))return planning;
 try{
  const ref=reference2026(),knownCalendars=new Set([...planning.calendars.map(c=>c.id),...CALENDAR_IDS_2026]);
  const byOrigin=new Map();for(const a of planning.activities)for(const o of a.source?.origins||[])byOrigin.set(o.originalActivityId,a);
  const updates=new Map(),added=[];
  let next=planning.meta?.nextActivityNumber||Math.max(0,...planning.activities.map(a=>a.activityNumber||0))+1;
  const incoming=ref.activities.filter(a=>a.calendarIds.some(id=>ids2026.has(id))).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id));
  for(const a of incoming){
   const existing=planning.activities.find(x=>x.id===a.id)||(a.source?.origins||[]).map(o=>byOrigin.get(o.originalActivityId)).find(Boolean);
   if(existing){
    if(existing.deletedAt)continue; // si alguien la retiró, 2026 no la revive
    const base=updates.get(existing.id)||existing,extra=a.calendarIds.filter(id=>ids2026.has(id));
    updates.set(existing.id,{...base,calendarIds:[...new Set([...(base.calendarIds||[]),...extra])],source:base.source?{...base.source,origins:[...(base.source.origins||[]),...(a.source?.origins||[]).filter(o=>ids2026.has(o.calendarId))]}:base.source});
    continue;
   }
   added.push({...structuredClone(a),calendarIds:a.calendarIds.filter(id=>knownCalendars.has(id)),activityNumber:next++});
  }
  const holidays=new Map((planning.almanaque||[]).map(h=>[h.id,h]));
  for(const h of ref.almanaque||[]){
   const extra=h.calendars.filter(id=>ids2026.has(id));if(!extra.length)continue;
   const x=holidays.get(h.id);holidays.set(h.id,x?{...x,calendars:[...new Set([...(x.calendars||[]),...extra])]}:{...structuredClone(h),calendars:h.calendars.filter(id=>knownCalendars.has(id))});
  }
  const result={...planning,
   calendars:[...planning.calendars,...ref.calendars.filter(c=>ids2026.has(c.id)).map(c=>structuredClone(c))],
   activities:[...planning.activities.map(a=>updates.get(a.id)||a),...added],
   almanaque:[...holidays.values()].sort((a,b)=>String(a.desde).localeCompare(String(b.desde))||String(a.id).localeCompare(String(b.id))),
   meta:{...planning.meta,data2026:source2026.file,nextActivityNumber:next}};
  validatePlanning(result);return result;
 }catch(error){console.warn('No se pudieron agregar los calendarios 2026:',error.message);return planning;}
}
/** Repositorio que agrega 2026 al leer y lo guarda de inmediato, una sola vez. */
export function withData2026(repository){
 return {...repository,async load(){const model=await repository.load();if(!model)return model;const next=addData2026(model);if(next!==model)await repository.save(next);return next;}};
}
