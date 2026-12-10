const categoryAreas={clases:'demo-docencia',evaluacion:'demo-evaluaciones',matricula:'demo-registro-academico',modificatoria:'demo-registro-academico',registro:'demo-registro-academico',pago:'demo-tesoreria',admision:'demo-admision',bienvenida:'demo-vida-estudiantil',cierre:'demo-unidad-academica'};
/** Único reparto admitido. No hay respaldo para categorías sin área natural. */
export function referenceArea(activity){
 const title=String(activity.title).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return /pago|cuota|pension/.test(title)?'demo-tesoreria':categoryAreas[activity.category]||null;
}
export function referenceCollaborators(activity){return activity.category==='matricula'?['demo-tesoreria']:activity.category==='bienvenida'?['demo-admision']:[];}
export function prepareDemoAssignments(planning){
 const touched=new Set((planning.history||[]).flatMap(entry=>[entry.entityId,entry.activityId,...(entry.batch||[]).map(change=>change.entityId)]));
 const activities=planning.activities.map(activity=>{
  if(activity.responsibleAreaId||activity.source?.kind!=='excel-reference'||touched.has(activity.id))return activity;
  const area=referenceArea(activity);
  return area&&planning.areas.some(a=>a.id===area)?{...activity,responsibleAreaId:area,collaboratorAreaIds:referenceCollaborators(activity).filter(id=>id!==area&&planning.areas.some(a=>a.id===id))/* R46.6: «Pagos y matrículas» (2026) ya es de Tesorería */}:activity;
 });
 return activities.every((a,i)=>a===planning.activities[i])?planning:{...planning,activities};
}
