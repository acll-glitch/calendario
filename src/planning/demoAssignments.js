import {institutionalArea} from './institutionalArea.js';
const categoryAreas={clases:'demo-docencia',evaluacion:'demo-evaluaciones',matricula:'demo-registro-academico',modificatoria:'demo-registro-academico',registro:'demo-registro-academico',pago:'demo-tesoreria',admision:'demo-admision',bienvenida:'demo-vida-estudiantil'};
/** Ronda 21 reemplaza el reparto íntegro a Institucional de R19; solo datos Excel intactos, una vez. */
export function prepareDemoAssignments(planning){
 if(planning.meta?.demoCategoryAssignmentsVersion===1)return planning;
 const institutional=institutionalArea(planning)?.id;
 const available=id=>planning.areas.some(area=>area.id===id&&!area.deletedAt&&area.active!==false&&area.activo!==false);
 const touched=new Set();
 for(const entry of planning.history||[]){
  if((entry.entityType||'activity')!=='activity')continue;
  for(const id of [entry.entityId,entry.activityId,entry.before?.id,entry.after?.id,...([...(entry.batch||[]),...(entry.activityChanges||[])]).map(change=>change.entityId||change.before?.id||change.after?.id)])if(id)touched.add(id);
 }
 const activities=planning.activities.map(activity=>{
  if(activity.source?.kind!=='excel-reference'||activity.responsibleAreaId!==institutional||touched.has(activity.id)||activity.deletedAt)return activity;
  const title=activity.title.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const proposed=/pago|cuota|tesoreria|pension/.test(title)?'demo-tesoreria':categoryAreas[activity.category]||institutional;
  const responsibleAreaId=available(proposed)?proposed:institutional;
  const collaborator=activity.category==='matricula'?'demo-tesoreria':activity.category==='bienvenida'?'demo-admision':null;
  const collaboratorAreaIds=collaborator&&collaborator!==responsibleAreaId&&available(collaborator)?[collaborator]:[];
  // Si un dato antiguo tenía persona institucional sin auditoría, no conservar una asignación incompatible.
  const responsiblePersonId=(planning.people||[]).some(person=>person.id===activity.responsiblePersonId&&person.areaId===responsibleAreaId)?activity.responsiblePersonId:null;
  return {...activity,responsibleAreaId,collaboratorAreaIds,...(activity.responsiblePersonId?{responsiblePersonId}:{})};
 });
 return {...planning,activities,meta:{...planning.meta,demoCategoryAssignmentsVersion:1}};
}
