import {preparePeopleCatalog} from './people.js';
/** R22 reemplaza la semilla sin personas: asignación estable por fecha y rotación por área. */
export function prepareDemoPeople(planning){
 if(planning.meta?.demoPeopleVersion===1)return planning;
 const touched=new Set();
 for(const entry of planning.history||[]){
  if((entry.entityType||'activity')!=='activity')continue;
  for(const id of [entry.entityId,entry.activityId,entry.before?.id,entry.after?.id,...([...(entry.batch||[]),...(entry.activityChanges||[])]).flatMap(change=>[change.entityId,change.before?.id,change.after?.id])])if(id)touched.add(id);
 }
 const assigned=new Map(),counters=new Map();
 const members=areaId=>(planning.people||[]).filter(person=>person.areaId===areaId&&!person.deletedAt&&person.active!==false).sort((a,b)=>a.id.localeCompare(b.id));
 const eligible=planning.activities.filter(activity=>activity.source?.kind==='excel-reference'&&!activity.deletedAt&&!activity.responsiblePersonId&&!touched.has(activity.id)).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id));
 for(const activity of eligible){
  const people=members(activity.responsibleAreaId);if(!people.length)continue;
  const index=counters.get(activity.responsibleAreaId)||0;counters.set(activity.responsibleAreaId,index+1);
  const responsible=people[index%people.length];
  const collaborators=(activity.collaboratorAreaIds||[]).flatMap(id=>{const others=members(id);return others.length?[others[index%others.length].id]:[];});
  if(!collaborators.length&&people.length>1)collaborators.push(people[(index+1)%people.length].id);
  assigned.set(activity.id,{...activity,responsiblePersonId:responsible.id,collaboratorPersonIds:[...new Set(collaborators)].filter(id=>id!==responsible.id)});
 }
 return {...planning,activities:planning.activities.map(activity=>assigned.get(activity.id)||activity),meta:{...planning.meta,demoPeopleVersion:1}};
}
/** R22 reemplaza Solo administración para el origen Admisión intacto; no revierte ediciones posteriores. */
export function prepareAdmissionAudience(planning){
 if(planning.meta?.admissionAudienceVersion===1)return planning;
 const id='excel-2026-v1-0';
 const touched=(planning.history||[]).some(entry=>entry.entityType==='calendar'&&[entry.entityId,entry.before?.id,entry.after?.id,...([...(entry.batch||[]),...(entry.activityChanges||[])]).flatMap(change=>[change.entityId,change.before?.id,change.after?.id])].includes(id));
 return {...planning,calendars:(planning.calendars||[]).map(calendar=>calendar.id===id&&!touched?{...calendar,type:'academic'}:calendar),meta:{...planning.meta,admissionAudienceVersion:1}};
}
/** Orden único compartido por semilla, repositorio y recarga desde otra pestaña. */
export const prepareRonda22=planning=>prepareAdmissionAudience(prepareDemoPeople(preparePeopleCatalog(planning)));
