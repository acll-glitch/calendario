import {isCalculatedParentChange} from './activityParents.js';
import {userRank,effectiveDirectionId} from './users.js';
import {draftHiddenFrom} from './access.js';

export const canManageInstitution=user=>userRank(user)==='administrador-general';
/** R49: pasar a borrador un calendario publicado: solo su autor o el Administrador general. */
export const canDraftCalendar=(user,calendar)=>!!user&&!!calendar&&(userRank(user)==='administrador-general'||calendar.authorId===user.id);
export const canViewAdminPanels=user=>['administrador-general','director','trabajador'].includes(userRank(user));
/** Camino A: la responsabilidad principal concede edición; colaborar no la amplía. */
export function editableAreaIds(planning,user){
 const rank=userRank(user);
 return planning.areas.filter(area=>canManageInstitution(user)||rank==='director'&&!!user.directionId&&area.directionId===effectiveDirectionId(planning,user)||rank==='trabajador'&&[user.areaId,...(user.areaIds||[])].includes(area.id)).map(area=>area.id);
}
export const canEditActivity=(planning,user,activity)=>!!activity&&editableAreaIds(planning,user).includes(activity.responsibleAreaId);
export function assertEditableActivities(planning,user,activities){
 if(canManageInstitution(user))return;
 const denied=activities.filter(a=>a&&!canEditActivity(planning,user,a));
 if(denied.length)throw Error('No puedes modificar actividades fuera de tu alcance: '+[...new Set(denied.map(a=>`${a.title||'Nueva actividad'} (${planning.areas.find(area=>area.id===a.responsibleAreaId)?.name||'sin área autorizada'})`))].join('; ')+'.');
}
/** Valida todo el cambio antes de persistir: nunca permite una parte de un lote. */
export function assertPlanningChanges(planning,next,user){
 const same=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
 const institutional=['periods','categories','almanaque','directions','areas','people'];
 if(!canManageInstitution(user)&&institutional.some(key=>!same(planning[key],next[key])))throw Error('Solo el Administrador general puede gestionar categorías, días no laborables y organización.');
 for(const before of planning.calendars||[])if(!(next.calendars||[]).some(c=>c.id===before.id))throw Error('Los calendarios se retiran a la papelera.');
 for(const after of next.calendars||[]){
  const before=planning.calendars.find(c=>c.id===after.id);if(same(before,after))continue;
  // R49: pasar a borrador un calendario publicado: solo su autor o el Administrador general.
  if(before&&(before.status||'publicado')==='publicado'&&(after.status||'publicado')!=='publicado'&&!canManageInstitution(user)&&before.authorId!==user.id)throw Error('Solo el autor del calendario o el Administrador general pueden pasarlo a borrador.');
  if(before&&!canManageCalendar(planning,user,before)||!canManageCalendar(next,user,after))throw Error('No puedes administrar este calendario.');
  if(before){
   for(const key of ['authorId','authorName','createdAt'])if(!same(before[key],after[key]))throw Error('No puedes cambiar el autor del calendario.');
   if((before.areaId||null)!==(after.areaId||null)&&!canManageInstitution(user)&&!(userRank(user)==='director'&&before.areaId&&after.areaId))throw Error('No puedes cambiar el área dueña del calendario.');
  }else if(after.authorId!==user.id)throw Error('El autor del calendario debe ser el usuario actual.');
  const parentChanged=!before||(before.parentId||null)!==(after.parentId||null)||(before.areaId||null)!==(after.areaId||null);
  const parentAreaChanged=!!after.parentId&&(planning.calendars.find(c=>c.id===after.parentId)?.areaId||null)!==(next.calendars.find(c=>c.id===after.parentId)?.areaId||null);
  if(after.parentId&&(parentChanged||parentAreaChanged&&!same(before?.parentAuthorization,after.parentAuthorization))){const parent=next.calendars.find(c=>c.id===after.parentId);if(!parent||parent.deletedAt||!canManageCalendar(next,user,parent)||!same(after.parentAuthorization,{actorId:user.id,rank:user.rank,areaIds:calendarOwnerAreaIds(planning,user)}))throw Error('Solo puedes crear hijos bajo un calendario que administras.');}
  if(before&&!parentChanged&&!parentAreaChanged&&!same(before.parentAuthorization,after.parentAuthorization))throw Error('No puedes cambiar la autorización del calendario padre.');
 }
 for(const key of ['activities','activityTemplates']){
  const before=new Map((planning[key]||[]).map(a=>[a.id,a])),after=new Map((next[key]||[]).map(a=>[a.id,a])),changes=[];
  for(const id of new Set([...before.keys(),...after.keys()]))if(!same(before.get(id),after.get(id))&&!(key==='activities'&&(isCalculatedParentChange(next,before.get(id),after.get(id))||isCalendarAssociationChange(planning,next,user,before.get(id),after.get(id)))))changes.push(before.get(id),after.get(id));
  assertEditableActivities(planning,user,changes);
 }
}
export function activityReadOnlyReason(planning,user,activity){
 if(canEditActivity(planning,user,activity))return '';
 const area=planning.areas.find(a=>a.id===activity?.responsibleAreaId)?.name||'otra área';
 return user?.areaId&&(activity?.collaboratorAreaIds||[]).includes(user.areaId)?`Colaboras en esta actividad; la edita ${area}.`:`Solo lectura: actividad de ${area}`;
}
export const ADMIN_PANEL_IDS=Object.freeze(['historial','colisiones','categorias','almanaque']);
export const canOpenPlanningPanel=(user,id)=>!ADMIN_PANEL_IDS.includes(id)||canViewAdminPanels(user);

/** El dueño del calendario no concede permisos sobre el contenido de sus actividades. */
export const calendarOwnerAreaIds=(planning,user)=>editableAreaIds(planning,user).filter(id=>planning.areas.some(a=>a.id===id&&!a.deletedAt&&a.active!==false));
export const canCreateCalendar=(planning,user)=>canManageInstitution(user)||calendarOwnerAreaIds(planning,user).length>0;
export const canManageCalendar=(planning,user,calendar)=>!!calendar&&!draftHiddenFrom(calendar,user)/* R49 */&&(canManageInstitution(user)||!!calendar.areaId&&calendarOwnerAreaIds(planning,user).includes(calendar.areaId));
export const canAssociateActivity=(planning,user,activity,calendar)=>canEditActivity(planning,user,activity)||canManageCalendar(planning,user,calendar);
export function calendarReadOnlyReason(planning,user,calendar){
 if(canManageCalendar(planning,user,calendar))return '';
 return calendar?.areaId?'Solo lectura: calendario de '+(planning.areas.find(a=>a.id===calendar.areaId)?.name||'otra área'):'Solo lectura: calendario institucional';
}
export function assignedCalendarArea(planning,user,requested,before=null){
 const allowed=calendarOwnerAreaIds(planning,user),has=requested!==undefined;
 const areaId=has?(requested||null):before?before.areaId||null:userRank(user)==='trabajador'&&allowed.length===1?allowed[0]:null;
 if(areaId&&!planning.areas.some(a=>a.id===areaId&&!a.deletedAt&&a.active!==false))throw Error('El área dueña no existe o está inactiva.');
 if(!canManageInstitution(user)&&(!areaId||!allowed.includes(areaId)))throw Error('Elige un área dueña dentro de tu alcance.');
 if(before&&!canManageCalendar(planning,user,before))throw Error('No puedes administrar este calendario.');
 if(before&&(before.areaId||null)!==areaId&&!canManageInstitution(user)&&userRank(user)!=='director')throw Error('No puedes cambiar el área dueña del calendario.');
 return areaId;
}
export function isCalendarAssociationChange(planning,next,user,before,after){
 if(!before||!after)return false;
 const without=a=>JSON.stringify(Object.fromEntries(Object.entries(a).filter(([key])=>key!=='calendarIds')));
 if(without(before)!==without(after))return false;
 const left=before.calendarIds||[],right=after.calendarIds||[];if(!Array.isArray(left)||!Array.isArray(right))return false;const changed=[...left.filter(id=>!right.includes(id)),...right.filter(id=>!left.includes(id))];
 return changed.length>0&&changed.every(id=>canManageCalendar(planning,user,planning.calendars.find(c=>c.id===id))||canManageCalendar(next,user,next.calendars.find(c=>c.id===id)));
}
