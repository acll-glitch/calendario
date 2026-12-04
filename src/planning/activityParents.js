/** Un único nivel de actividades. Los vínculos pertenecen a las hijas. */
export const activityChildren=(planning,parentId)=>parentId==null?[]:(planning.activities||[]).filter(a=>a.parentId===parentId);
export const activeChildren=(planning,parentId)=>activityChildren(planning,parentId).filter(a=>!a.deletedAt);
export const hasChildren=(planning,id)=>activityChildren(planning,id).length>0;
export const hasActiveChildren=(planning,id)=>activeChildren(planning,id).length>0;
export function calculatedParentDates(planning,id){
 const children=activeChildren(planning,id);
 return children.length?{start:children.reduce((v,a)=>a.start<v?a.start:v,children[0].start),end:children.reduce((v,a)=>a.end>v?a.end:v,children[0].end)}:null;
}
export function recalculateParentDates(planning){
 let changed=false;
 const activities=planning.activities.map(a=>{
  const dates=calculatedParentDates(planning,a.id);
  if(!dates||a.start===dates.start&&a.end===dates.end)return a;
  changed=true;return {...a,...dates};
 });
 return changed?{...planning,activities}:planning;
}
export function validateActivityParents(planning){
 const byId=new Map(planning.activities.map(a=>[a.id,a]));
 for(const child of planning.activities){
  if(child.parentId==null)continue;
  if(typeof child.parentId!=='string'||!byId.has(child.parentId))throw Error('La actividad padre no existe.');
  if(child.parentId===child.id)throw Error('Una actividad no puede ser su propio padre.');
  const visited=new Set([child.id]);let ancestor=child;
  while(ancestor.parentId){if(visited.has(ancestor.parentId))throw Error('No se permiten ciclos entre actividades.');visited.add(ancestor.parentId);ancestor=byId.get(ancestor.parentId);if(!ancestor)throw Error('La actividad padre no existe.');}
  const parent=byId.get(child.parentId);
  if(parent.parentId)throw Error('Solo se permite un nivel: una hija no puede ser padre.');
  if(!child.deletedAt&&parent.deletedAt)throw Error('Un padre retirado no puede tener actividades hijas activas.');
 }
 for(const parent of planning.activities){const dates=calculatedParentDates(planning,parent.id);if(dates&&(dates.start!==parent.start||dates.end!==parent.end))throw Error('Las fechas del padre deben calcularse con sus actividades hijas.');}
 return true;
}
export function assertParentRetirable(planning,parent){
 const count=activeChildren(planning,parent.id).length;
 if(count)throw Error(`No se puede retirar «${parent.title}»: tiene ${count} actividades hijas activas. Retíralas o quítales el padre primero.`);
}
/** Impide escrituras manuales de fechas antes de aplicar el recálculo. */
export function assertManualParentDates(planning,next){
 for(const before of planning.activities){
  const after=next.activities.find(a=>a.id===before.id);
  if(after&&hasActiveChildren(next,before.id)&&(before.start!==after.start||before.end!==after.end))throw Error('Las fechas del padre se calculan con sus actividades hijas; no se editan a mano.');
 }
}
/** Única excepción de alcance: ninguna propiedad distinta de fechas puede cambiar. */
export function isCalculatedParentChange(next,before,after){
 if(!before||!after)return false;
 const dates=calculatedParentDates(next,after.id);
 return !!dates&&after.start===dates.start&&after.end===dates.end&&JSON.stringify({...before,start:after.start,end:after.end})===JSON.stringify(after);
}
export const monthActivities=(planning,activities)=>activities.filter(a=>!hasChildren(planning,a.id));
