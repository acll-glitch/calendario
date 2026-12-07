import {activityNameKey} from './domain.js';
import {canViewActivity} from './access.js';
/** Diagnóstico puro. Los datos no consultables nunca salen en la respuesta. */
export function activityConflicts(planning,activity,role='administrativo'){
 const matches=planning.activities.filter(a=>!a.deletedAt&&a.id!==activity.id&&activityNameKey(a.title)===activityNameKey(activity.title)&&a.start<=activity.end&&a.end>=activity.start);
 const exact=matches.filter(a=>a.start===activity.start&&a.end===activity.end),items=exact.length?exact:matches;
 return {kind:exact.length?'duplicate':items.length?'overlap':null,hidden:items.some(a=>!canViewActivity(a,planning,role)),activities:items.filter(a=>canViewActivity(a,planning,role)).map(a=>({id:a.id,title:a.title,start:a.start,end:a.end,area:planning.areas.find(area=>area.id===a.responsibleAreaId)?.name||'Sin área'}))};
}
export function assertActivityConflicts(planning,activity,{role='administrativo',allowOverlap=false}={}){
 const result=activityConflicts(planning,activity,role);
 if(result.kind==='duplicate'||result.kind==='overlap'&&!allowOverlap){
  const error=Error(result.kind==='duplicate'?'Ya existe una actividad con el mismo nombre y las mismas fechas.':'Hay una actividad con el mismo nombre y fechas que se cruzan. ¿Es la misma actividad?');
  error.code=result.kind;error.conflicts=result;throw error;
 }
}
