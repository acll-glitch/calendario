import {canManageCalendar,assignedCalendarArea,calendarOwnerAreaIds} from './permissions.js';

/** Normalización de campos opcionales y autorización del vínculo padre del calendario. */
export function calendarOwnership(planning,user,data,before=null){
 const areaId=assignedCalendarArea(planning,user,data.areaId,before),parentId=Object.hasOwn(data,'parentId')?data.parentId||null:before?.parentId||null;
 const changed=!before||(before.parentId||null)!==parentId||(before.areaId||null)!==areaId;
 if(parentId&&changed){const parent=planning.calendars.find(c=>c.id===parentId);if(!parent||parent.deletedAt||!canManageCalendar(planning,user,parent))throw Error('Solo puedes crear hijos bajo un calendario que administras.');}
 return {areaId,parentId,...(parentId&&changed?{parentAuthorization:{actorId:user.id,rank:user.rank,areaIds:calendarOwnerAreaIds(planning,user)}}:{})};
}
export function validateCalendarOwnership(planning){
 for(const c of planning.calendars||[]){
  if(c.areaId!==undefined&&c.areaId!==null&&(typeof c.areaId!=='string'||!planning.areas.some(a=>a.id===c.areaId&&!a.deletedAt&&a.active!==false)))throw Error('El área dueña no existe o está inactiva.');
  if(c.authorId!==undefined&&(typeof c.authorId!=='string'||!c.authorId||typeof c.authorName!=='string'||!c.authorName.trim()))throw Error('Autor del calendario inválido.');
  if(c.parentId===undefined||c.parentId===null)continue;
  if(typeof c.parentId!=='string'||!['administrador-general','director','trabajador'].includes(c.parentAuthorization?.rank)||!Array.isArray(c.parentAuthorization?.areaIds))throw Error('Autorización del calendario padre inválida.');
  const parent=planning.calendars.find(p=>p.id===c.parentId),authorization=c.parentAuthorization;
  if(!parent||parent.id===c.id||!authorization||!(authorization.rank==='administrador-general'||parent.areaId&&c.areaId&&authorization.areaIds?.includes(parent.areaId)&&authorization.areaIds.includes(c.areaId)))throw Error('Vínculo de calendario hijo sin autorización de su área o dirección.');
  const seen=new Set([c.id]);for(let node=parent;node;node=planning.calendars.find(p=>p.id===node.parentId)){if(seen.has(node.id))throw Error('Ciclo de calendarios.');seen.add(node.id);}
 }
}
