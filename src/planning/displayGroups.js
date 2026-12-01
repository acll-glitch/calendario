/** Agrupación SOLO de presentación: no fusiona, elimina ni escribe registros de origen.
 * Se agrupan referencias coincidentes entre fuentes distintas, no actividades manuales.
 */
const imported=activity=>['excel-reference','provisional'].includes(activity.source?.kind);
const identity=activity=>JSON.stringify([activity.periodId,activity.title.trim(),activity.start,activity.end,activity.category,activity.audience,[...activity.areaIds].sort()]);
export function groupDisplayActivities(activities){
 const byIdentity=new Map(),result=[];
 for(const activity of activities){
  const key=imported(activity)?identity(activity):null;
  const candidates=key===null?[]:byIdentity.get(key)||[];
  // Dos referencias de la misma hoja no se consideran la misma actividad.
  let group=candidates.find(g=>!g.displayMembers.some(m=>m.source?.calendarId===activity.source?.calendarId));
  if(!group){
   group={...activity,displayMembers:[activity]};result.push(group);
   if(key!==null){candidates.push(group);byIdentity.set(key,candidates);}
  }else group.displayMembers.push(activity);
 }
 return result;
}
export const displayRecordCount=groups=>groups.reduce((sum,g)=>sum+g.displayMembers.length,0);
