import {involvedAreaIds} from '../domain/involvedAreas.js';
import {activityNameKey,activityIdentity} from './domain.js';
import {predecessorIds} from './dependencies.js';
import {validateAlmanac} from './nonWorkingDays.js';

export const entityCollections=Object.freeze({activity:'activities',period:'periods',calendar:'calendars',area:'areas',category:'categories',almanac:'almanaque'});
export const entityLabels=Object.freeze({activity:'Actividad',period:'Tramo',calendar:'Calendario',area:'Área',category:'Categoría',almanac:'Almanaque'});
export const entityKey=(type,value)=>type==='almanac'?value?.id||value?.fecha:value?.id;
export const entityName=value=>value?.title||value?.name||value?.label||value?.nombre||'Elemento';
export function historyEntry(entry,planning){
 const entityType=entry.entityType||'activity',entityId=entry.entityId||entry.activityId;
 const current=(planning?.[entityCollections[entityType]]||[]).find(value=>entityKey(entityType,value)===entityId);
 return {...entry,entityType,entityId,entityName:entry.entityName||entityName(entry.after||entry.before||current)};
}
export const historyAction=entry=>entry.operation==='activación'?'activó':entry.operation==='desactivación'?'desactivó':entry.operation==='replicación'?'replicó':entry.operation==='creación'?'registró':entry.operation==='retiro'?'retiró':entry.operation==='deshacer'?'deshizo':entry.operation==='publicación'?'publicó':entry.operation==='vuelta a borrador'?'pasó a borrador':'modificó';

/** Los registros de deshacer son constancias; la pila avanza al cambio anterior. */
export function undoStatus(planning,id){
 const raw=planning.history.find(entry=>entry.id===id);
 if(!raw)return {allowed:false,message:'Cambio no encontrado.'};
 const entry=historyEntry(raw,planning);
 if(entry.operation==='replicación')return {allowed:false,message:'La réplica completa no se puede deshacer desde el historial.'};
 if(entry.operation==='deshacer')return {allowed:false,message:'Deshacer registrado.'};
 const undone=new Set(planning.history.filter(item=>item.operation==='deshacer').map(item=>item.undoOf));
 if(undone.has(id))return {allowed:false,message:'Este cambio ya fue deshecho.'};
 const touched=entry.batch?.map(m=>m.entityId)||[entry.entityId];
 const affected=[...touched.map(entityId=>({type:entry.entityType,entityId})),...(entry.activityChanges||[]).map(m=>({type:'activity',entityId:m.entityId}))];
 for(const {type,entityId} of affected){
  const latest=planning.history.slice().reverse().map(item=>historyEntry(item,planning)).find(item=>((item.entityType===type&&(item.entityId===entityId||item.batch?.some(m=>m.entityId===entityId)))||(type==='activity'&&item.activityChanges?.some(m=>m.entityId===entityId)))&&item.operation!=='deshacer'&&!undone.has(item.id));
  if(latest?.id!==id)return {allowed:false,message:'Primero deshaz los cambios posteriores'};
 }
 if(entry.activityChanges?.some(m=>planning.activities.find(a=>a.id===m.entityId)?.category!==m.after.category))return {allowed:false,message:'Las asignaciones de categoría han cambiado.'};
 if(entry.entityType==='category'&&entry.before?.active===false&&planning.activities.some(a=>a.category===entry.entityId))return {allowed:false,message:'Primero deshaz las nuevas asignaciones de esta categoría.'};
 if(entry.entityType==='activity'&&entry.before?.category&&planning.categories.some(c=>c.id===entry.before.category&&c.active===false))return {allowed:false,message:'Primero activa la categoría anterior.'};
 if(!entry.entityId||!entityCollections[entry.entityType]||!Object.hasOwn(entry,'before')||!Object.hasOwn(entry,'after'))return {allowed:false,message:'Este registro anterior no contiene los datos para deshacerlo.'};
 if(entry.entityType==='almanac'&&entry.before){
  const restored=entry.batch?entry.batch.map(change=>change.before).filter(Boolean):[entry.before];
  try{validateAlmanac([...(planning.almanaque||[]).filter(h=>!touched.includes(entityKey('almanac',h))),...restored]);}
  catch{return {allowed:false,message:'No se puede deshacer: una de sus fechas ya está en el almanaque.'};}
 }
 if(entry.entityType==='almanac'&&entry.before&&entry.after===null&&planning.almanaque?.some(h=>h.fecha===entry.entityId))return {allowed:false,message:'No se puede deshacer: esa fecha ya está en el almanaque.'};
 if(entry.before===null&&entry.entityType==='area'&&planning.activities.some(a=>involvedAreaIds(a).includes(entry.entityId)||(planning.people||[]).some(person=>person.areaId===entry.entityId&&(person.id===a.responsiblePersonId||a.collaboratorPersonIds?.includes(person.id)))))return {allowed:false,message:'Primero deshaz las actividades que usan esta área.'};
 if(entry.before===null&&entry.entityType==='category'&&planning.activities.some(a=>a.category===entry.entityId))return {allowed:false,message:'Primero deshaz las actividades que usan esta categoría.'};
 if(entry.before===null&&entry.entityType==='calendar'&&planning.activities.some(a=>a.calendarIds?.includes(entry.entityId)))return {allowed:false,message:'Primero deshaz las actividades asignadas a este calendario.'};
 if(entry.before===null&&entry.entityType==='activity'&&planning.activities.some(a=>predecessorIds(a).includes(entry.entityId)))return {allowed:false,message:'Primero deshaz las actividades que dependen de esta actividad.'};
 if(entry.batch&&entry.entityType==='almanac'&&entry.batch.some(m=>m.before&&m.after===null&&planning.almanaque?.some(h=>h.fecha===m.entityId)))return {allowed:false,message:'No se puede deshacer: esa fecha ya está en el almanaque.'};
 if(entry.batch&&entry.entityType==='activity'&&entry.batch.some(m=>m.before&&planning.activities.some(a=>!touched.includes(a.id)&&!a.deletedAt&&activityIdentity(a)===activityIdentity(m.before))))return {allowed:false,message:'No se puede deshacer: se duplicaría una actividad con el mismo nombre y fechas.'};
 if(!entry.batch&&entry.entityType==='activity'&&entry.before&&!entry.before.deletedAt&&planning.activities.some(a=>a.id!==entry.entityId&&!a.deletedAt&&activityIdentity(a)===activityIdentity(entry.before)))return {allowed:false,message:'No se puede deshacer: se duplicaría una actividad con el mismo nombre y fechas.'};
 if(entry.entityType==='calendar'&&entry.before&&!entry.before.deletedAt&&planning.calendars.some(c=>c.id!==entry.entityId&&!c.deletedAt&&activityNameKey(c.name)===activityNameKey(entry.before.name)))return {allowed:false,message:'No se puede deshacer: ya existe un calendario activo con ese nombre.'};
 return {allowed:true,message:'Deshacer'};
}
