import {activityNameKey} from './domain.js';

export const activityNameMembers=(planning,category,title)=>planning.activities.filter(a=>!a.deletedAt&&a.category===category&&activityNameKey(a.title)===activityNameKey(title));

export function newActivityDateDraft(activity){
 // R22 reemplaza descartar las personas al agregar fecha: se conserva el responsable obligatorio y sus colaboradoras.
 return {
  title:activity.title,category:activity.category,responsibleAreaId:activity.responsibleAreaId,
  ...(Object.hasOwn(activity,'responsiblePersonId')?{responsiblePersonId:activity.responsiblePersonId}:{}),
  ...(activity.collaboratorPersonIds?{collaboratorPersonIds:[...activity.collaboratorPersonIds]}:{}),
  collaboratorAreaIds:[...(activity.collaboratorAreaIds||[])],audience:activity.audience,responsibilityType:activity.responsibilityType,
  start:'',end:'',calendarIds:[]
 };
}

export function renameActivityNameChanges(planning,category,oldTitle,title){
 if(typeof title!=='string'||!title.trim()||title.trim().length>120)throw Error('Indica el nombre de la actividad (máximo 120 caracteres).');
 const members=activityNameMembers(planning,category,oldTitle),name=title.trim();
 if(!members.length)throw Error('Actividad no encontrada.');
 const ids=new Set(members.map(a=>a.id));
 if(planning.activities.some(a=>!a.deletedAt&&a.category===category&&!ids.has(a.id)&&activityNameKey(a.title)===activityNameKey(name)))throw Error('Ya existe ese nombre en la categoría.');
 return members.filter(a=>a.title!==name).map(before=>({entityId:before.id,before,after:{...before,title:name}}));
}
