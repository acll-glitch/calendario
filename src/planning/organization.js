/** Las asignaciones NO representan responsabilidades oficiales de ISUR.
 * Una vista es un filtro; un periodo conserva su intervalo temporal real.
 */
export const demoAreas=Object.freeze([
 {id:'demo-vida-estudiantil',name:'Vida Estudiantil',directionId:'direccion-1',provisional:true},
 {id:'demo-docencia',name:'Coordinación de Docencia',directionId:'direccion-2',provisional:true},
 {id:'demo-evaluaciones',name:'Coordinación de Evaluaciones',directionId:'direccion-2',provisional:true},
 {id:'demo-registro-academico',name:'Registro Académico',directionId:'direccion-3',provisional:true},
 {id:'demo-tesoreria',name:'Tesorería',directionId:'direccion-4',provisional:true},
 {id:'demo-admision',name:'Admisión',directionId:'direccion-5',provisional:true},
 {id:'demo-unidad-academica',name:'Unidad Académica',directionId:'direccion-2',provisional:true}
]);
export const calendarViews=Object.freeze([
 {id:'all',name:'General'},
 {id:'academic',name:'Académica'},
 {id:'administrative',name:'Administrativa'}
]);
export const viewHelpText='Perspectiva de visualización';
/** Añade las áreas de demostración al construir la semilla. */
export function prepareDemoPlanning(planning){
 const areas=[...planning.areas];
 for(const area of demoAreas)if(!areas.some(a=>a.id===area.id))areas.push({...area});
 return {...planning,areas,meta:{...planning.meta,organizationWarning:'Áreas y asociaciones ficticias; NO son organigrama ni responsabilidades oficiales'}};
}
export function belongsToView(activity,planning,view='all'){
 if(view==='all'||!view)return true;
 return activity.audience===(view==='academic'?'public':'internal');
}
