import {recalculateParentDates} from './activityParents.js';

/** 07/12/2026 · Padres que pide el Excel (reemplaza a demoActivityParents.js, los procesos ficticios
 * «Matrícula periodo 1 y 2», que se quitaron a pedido del usuario: solo quedan datos del Excel).
 * Hoy los usa PES: cada sábado de clases es hija de «Dictado de clases 2027-I (sábados)» o «… 2027-II».
 * El padre toma el área, la persona, el tipo y los calendarios de su primera hija; sus fechas se calculan. */
export function addSourceActivityParents(planning,sourceCalendars){
 const wanted=new Map();
 for(const calendar of sourceCalendars)for(const original of calendar.activities)if(original.parent)wanted.set(original.id,{...original.parent,calendarId:calendar.id,category:original.category});
 if(!wanted.size)return planning;
 const parentOf=activity=>{for(const origin of activity.source?.origins||[])if(wanted.has(origin.originalActivityId))return wanted.get(origin.originalActivityId);return wanted.get(activity.id)||null;};
 const parents=new Map(),children=new Map();
 for(const activity of planning.activities){
  const parent=parentOf(activity);if(!parent)continue;
  children.set(activity.id,parent.id);
  if(!parents.has(parent.id))parents.set(parent.id,{parent,first:activity});
 }
 let number=planning.meta.nextActivityNumber;
 const created=[...parents.values()].map(({parent,first})=>({
  id:parent.id,title:parent.title,start:first.start,end:first.end,category:parent.category,parentId:null,activityNumber:number++,
  responsibleAreaId:first.responsibleAreaId,responsiblePersonId:first.responsiblePersonId,collaboratorAreaIds:[],collaboratorPersonIds:[],predecessorIds:[],
  responsibilityType:first.responsibilityType||'area',calendarIds:[parent.calendarId],audience:first.audience,deletedAt:null,
  source:{kind:'excel-parent',origins:[]},
 }));
 const all=[...planning.activities.map(a=>children.has(a.id)?{...a,parentId:children.get(a.id)}:a),...created];
 const numbers=new Map([...all].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id)).map((a,i)=>[a.id,i+1]));
 return recalculateParentDates({...planning,activities:all.map(a=>({...a,activityNumber:numbers.get(a.id)})),meta:{...planning.meta,initialActivityCount:all.length,nextActivityNumber:all.length+1,sourceParentCount:created.length}});
}
