export const octoberCalendarId='provisional-2026-ing-octubre';
/** Retira la fuente añadida por la aplicación; conserva registros manuales e historial. */
export function removeOctober(planning){
 const removed=new Set(planning.activities.filter(a=>{
  const sources=[...new Set((a.source?.origins?.length?a.source.origins.map(o=>o.calendarId):[a.source?.calendarId]).filter(Boolean))];
  return sources.length===1&&sources[0]===octoberCalendarId&&!(a.calendarIds||[]).some(id=>id!==octoberCalendarId);
 }).map(a=>a.id));
 const activities=planning.activities.filter(a=>!removed.has(a.id)).map(a=>{
  const calendarIds=a.calendarIds?.filter(id=>id!==octoberCalendarId),predecessorIds=a.predecessorIds?.filter(id=>!removed.has(id));
  return {...a,...(calendarIds?{calendarIds}:{}),...(predecessorIds?{predecessorIds}:{}),...(removed.has(a.predecessorId)?{predecessorId:null}:{})};
 });
 return {...planning,calendars:planning.calendars.filter(c=>c.id!==octoberCalendarId&&c.sourceCalendarId!==octoberCalendarId),activities,meta:{...planning.meta,octoberRemovedVersion:1,origin:'7 hojas Excel',referenceCount:7}};
}
