/** Catálogo y clasificación estrictamente ficticios para ensayar el modelo institucional.
 * Las asignaciones NO representan responsabilidades oficiales de ISUR.
 * Una vista es un filtro; un periodo conserva su intervalo temporal real.
 */
export const demoAreas=Object.freeze([
 {id:'demo-vida-estudiantil',name:'Vida Estudiantil (simulación)',directionId:'direccion-1',provisional:true},
 {id:'demo-docencia',name:'Coordinación de Docencia (simulación)',directionId:'direccion-2',provisional:true},
 {id:'demo-evaluaciones',name:'Coordinación de Evaluaciones (simulación)',directionId:'direccion-2',provisional:true},
 {id:'demo-registro-academico',name:'Registro Académico (simulación)',directionId:'direccion-3',provisional:true},
 {id:'demo-tesoreria',name:'Tesorería (simulación)',directionId:'direccion-4',provisional:true},
 {id:'demo-admision',name:'Admisión (simulación)',directionId:'direccion-5',provisional:true}
]);
export const calendarViews=Object.freeze([
 {id:'all',name:'General'},
 {id:'academic',name:'Académica'},
 {id:'administrative',name:'Administrativa'}
]);
export const viewHelpText='Perspectiva de visualización';
const areaForCategory=Object.freeze({
 clases:'demo-docencia',evaluacion:'demo-evaluaciones',matricula:'demo-registro-academico',
 modificatoria:'demo-registro-academico',registro:'demo-registro-academico',
 pago:'demo-tesoreria',admision:'demo-admision',bienvenida:'demo-vida-estudiantil'
});
const institutionalCategories=new Set(['feriado','cierre','inicio','sin_clasificar']);
/** Sugerencia reproducible sobre las referencias, no asignación institucional certificada. */
export function suggestDemoAssignment(activity){
 const title=String(activity.title||'').toLocaleLowerCase('es');
 if(/\b(pago|pagos|cuota|tesorer[ií]a|pensi[oó]n)\b/.test(title))return {responsibilityType:'area',areaIds:['demo-tesoreria']};
 if(institutionalCategories.has(activity.category))return {responsibilityType:'institutional',areaIds:[]};
 const area=areaForCategory[activity.category];
 if(area)return {responsibilityType:'area',areaIds:[area]};
 return {responsibilityType:'institutional',areaIds:[]};
}
/** Migra una COPIA local de prueba; no elimina fuentes ni reescribe archivos previos.
 * Conserva las asociaciones efectuadas manualmente; sólo clasifica importaciones sin área.
 */
export function prepareDemoPlanning(planning){
 const areas=[...planning.areas];
 for(const area of demoAreas)if(!areas.some(a=>a.id===area.id))areas.push({...area});
 const activities=planning.activities.map(original=>{
  const activity={...original,title:original.title==='Consolidado del tramo académico'?'Consolidado del periodo académico':original.title};
  if(activity.responsibilityType)return {...activity,areaIds:[...activity.areaIds]};
  if(activity.areaIds.length)return {...activity,responsibilityType:'area'};
  const imported=['excel-reference','provisional'].includes(activity.source?.kind);
  if(!imported)return {...activity,responsibilityType:'unassigned'};
  return {...activity,...suggestDemoAssignment(activity),classification:{status:'provisional',basis:'regla de demostración; requiere validación institucional'}};
 });
 return {...planning,periods:planning.periods.map(period=>({...period,type:period.type||'academic'})),areas,activities,meta:{...planning.meta,demoOrganizationVersion:1,organizationWarning:'Áreas y asociaciones ficticias; NO son organigrama ni responsabilidades oficiales'}};
}
export function belongsToView(activity,planning,view='all'){
 if(view==='all'||!view)return true;
 return activity.audience===(view==='academic'?'public':'internal');
}
