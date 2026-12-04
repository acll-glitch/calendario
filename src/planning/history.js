export const entityCollections=Object.freeze({annotation:'annotations',activity:'activities',period:'periods',calendar:'calendars',area:'areas',category:'categories',almanac:'almanaque'});
export const entityLabels=Object.freeze({annotation:'Anotación',activity:'Actividad',period:'Tramo',calendar:'Calendario',area:'Área',category:'Categoría',almanac:'Almanaque'});
export const entityKey=(type,value)=>type==='almanac'?value?.id||value?.fecha:value?.id;
export const entityName=value=>value?.content||value?.title||value?.name||value?.label||value?.nombre||'Elemento';
export function historyEntry(entry,planning){
 const entityType=entry.entityType||'activity',entityId=entry.entityId||entry.activityId;
 const current=(planning?.[entityCollections[entityType]]||[]).find(value=>entityKey(entityType,value)===entityId);
 const record={...entry};delete record.undo;
 return {...record,entityType,entityId,entityName:entry.entityName||entityName(entry.after||entry.before||current)};
}
export const historyActions=Object.freeze({CR:'Creación',ED:'Actualización',RT:'Retiro',RS:'Recuperación',AC:'Activación',DA:'Desactivación',PB:'Publicación',DP:'Paso a borrador',RP:'Replicación',EL:'Eliminación'});
const normalized=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().toLocaleLowerCase('es');
const actionKeys={creacion:'CR',actualizacion:'ED',retiro:'RT',recuperacion:'RS',activacion:'AC',desactivacion:'DA',publicacion:'PB','vuelta a borrador':'DP','paso a borrador':'DP',despublicacion:'DP',replicacion:'RP',eliminacion:'EL'};
export const historyOperationKey=operation=>Object.hasOwn(historyActions,operation)?operation:actionKeys[normalized(operation)]||'ED';
export const historyOperationLabel=operation=>historyActions[historyOperationKey(operation)];
export const historyAction=entry=>historyOperationLabel(entry.operation);
export function historyDescription(entry){
 if(entry.summary)return entry.summary;
 if(historyOperationKey(entry.operation)!=='ED'||normalized(entry.operation)==='actualizacion'||entry.operation==='ED')return '';
 if(/deshac|deshizo|revert|restaur|cambio anterior|historical-change/iu.test(entry.operation||''))return 'Operación histórica registrada';
 if(entry.operation==='renombrar')return `Renombrar: ${entry.before?.title||''} → ${entry.after?.title||''}`;
 return ({AS:'Asociación',DV:'Desvinculación'})[entry.operation]||String(entry.operation||'Actualización');
}
export function historyMatches(entry,search=''){
 const query=normalized(search);if(!query)return true;
 const values=[entry.before,entry.after,...(entry.batch||[]).flatMap(change=>[change.before,change.after]),...(entry.activityChanges||[]).flatMap(change=>[change.before,change.after])].filter(Boolean);
 return normalized([entry.entityName,...values.map(value=>value.content||value.title||value.name||value.label||value.nombre||'')].join(' ')).includes(query);
}
