import {isCalculatedParentChange} from './activityParents.js';
import {userRank,effectiveDirectionId} from './users.js';

export const canManageInstitution=user=>userRank(user)==='administrador-general';
export const canViewAdminPanels=user=>['administrador-general','director','trabajador'].includes(userRank(user));
/** Camino A: la responsabilidad principal concede edición; colaborar no la amplía. */
export function editableAreaIds(planning,user){
 const rank=userRank(user);
 return planning.areas.filter(area=>canManageInstitution(user)||rank==='director'&&!!user.directionId&&area.directionId===effectiveDirectionId(planning,user)||rank==='trabajador'&&area.id===user.areaId).map(area=>area.id);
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
 const institutional=['calendars','periods','categories','almanaque','directions','areas','people'];
 if(!canManageInstitution(user)&&institutional.some(key=>!same(planning[key],next[key])))throw Error('Solo el Administrador general puede gestionar calendarios, categorías, días no laborables y organización.');
 for(const key of ['activities','activityTemplates']){
  const before=new Map((planning[key]||[]).map(a=>[a.id,a])),after=new Map((next[key]||[]).map(a=>[a.id,a])),changes=[];
  for(const id of new Set([...before.keys(),...after.keys()]))if(!same(before.get(id),after.get(id))&&!(key==='activities'&&isCalculatedParentChange(next,before.get(id),after.get(id))))changes.push(before.get(id),after.get(id));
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
