import {involvedAreaIds} from './involvedAreas.js';
/** Áreas configurables del prototipo; la asignación institucional sigue pendiente de validación. */
export const areaContexts=Object.freeze({
 todos:{name:'TODOS',short:'Consulta transversal',description:'Contrasta actividades de todas las áreas. No permite modificaciones.',theme:'#17639c'},
 marketing:{name:'Marketing',short:'Marketing',description:'Actividades asignadas a Marketing.',theme:'#17639c'},
 administracion:{name:'Administración',short:'Administración',description:'Actividades asignadas a Administración.',theme:'#7457a4'},
 gestion:{name:'Gestión Académica',short:'Gestión Académica',description:'Actividades asignadas a Gestión Académica.',theme:'#227965'},
 direccion:{name:'Dirección Académica',short:'Dirección Académica',description:'Actividades asignadas a Dirección Académica.',theme:'#864f89'},
 extension:{name:'Formación y Extensión Profesional',short:'Formación y Extensión Profesional',description:'Actividades asignadas a Formación y Extensión Profesional.',theme:'#9b5f25'},
 // Compatibilidad de datos de versiones previas; no se muestran como nuevas áreas.
 academica:{name:'Coordinación académica (anterior)',short:'Académica',description:'Identificador anterior.',theme:'#227965',legacy:true},
 admision:{name:'Admisión (anterior)',short:'Admisión',description:'Identificador anterior.',theme:'#9b5f25',legacy:true},
 tesoreria:{name:'Tesorería (anterior)',short:'Tesorería',description:'Identificador anterior.',theme:'#7457a4',legacy:true}
});
const oldArea={academica:'gestion',admision:'administracion',tesoreria:'administracion'};
export const normalizeAreaId=id=>oldArea[id]||id;
/** El Excel no asigna áreas: estas equivalencias son únicamente de DEMOSTRACIÓN y no se escriben en el dato de origen. */
export function activityAreaIds(calendar,activity){
 if(activity.responsibleAreaId)return involvedAreaIds(activity).map(normalizeAreaId);
 if(Array.isArray(activity.areaIds)&&activity.areaIds.length)return [...new Set(activity.areaIds.map(normalizeAreaId))];
 if(activity.ownerArea)return [normalizeAreaId(activity.ownerArea)];
 if(Array.isArray(calendar.areaIds)&&calendar.areaIds.length)return [...new Set(calendar.areaIds.map(normalizeAreaId))];
 if(activity.category==='admision'||/admisi[oó]n/i.test(calendar.title))return ['administracion'];
 if(['informativa','bienvenida'].includes(activity.category))return ['marketing'];
 if(activity.category==='pago')return ['administracion'];
 return ['gestion'];
}
export function activityBelongsToArea(calendar,activity,area){
 return area==='todos'||area==='general'||!area||activityAreaIds(calendar,activity).includes(normalizeAreaId(area));
}
export function calendarBelongsToArea(calendar,area){
 if(area==='todos'||area==='marketing')return true; // compatibilidad de alcance anterior en fuentes sin asignación por actividad
 if(area==='tesoreria')return calendar.kind==='treasury';
 if(Array.isArray(calendar.areaIds)&&calendar.areaIds.length)return calendar.areaIds.map(normalizeAreaId).includes(normalizeAreaId(area));
 const name=`${calendar.title} ${calendar.group}`.toLowerCase();
 if(area==='admision'||area==='administracion')return calendar.kind!=='treasury'&&/admisi[oó]n|ingresant/.test(name);
 return calendar.kind!=='treasury'&&!/admisi[oó]n/.test(name);
}
export function areaDefaultForActivity(calendar,category){
 if(calendar?.kind==='treasury'||category==='pago'||category==='admision')return 'administracion';
 if(category==='informativa')return 'marketing';
 return 'gestion';
}
export function isReadOnlyScope(ui){return ui.accessMode!=='admin'||ui.area==='todos';}
