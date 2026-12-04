import {activeChildren} from '../../planning/activityParents.js';
﻿import {activityCategories} from '../../domain/activityCategories.js';

export function ganttDividerBounds(width){return {min:260,max:Math.max(260,Math.floor(width*.6))};}
export function ganttTableWidth(width){return Math.max(260,width);}
export function ganttViewportHeight(viewport,top,footer,{fullscreen=false}={}){return Math.max(fullscreen?120:520,Math.floor(viewport-top-footer-8));}
export const GANTT_SCALES=Object.freeze([['year','Año'],['months','Mes'],['weeks','Semana']]);
// Alias de presentación: el antiguo Mes entra en la vista diaria unificada, sin migrar datos.
export const ganttScale=value=>value==='year'||value==='weeks'?value:'months';
export function shortGanttDate(date,range){return date.slice(8,10)+'/'+date.slice(5,7)+(range.from.slice(0,4)!==range.to.slice(0,4)?'/'+date.slice(2,4):'');}
export function ganttActivityCategory(activity,categories={}){
 return categories[activity.category]||activityCategories[activity.category]||activityCategories.sin_clasificar;
}
export function ganttCategoryGroups(activities,categories={}){
 const unique=[...new Map(activities.filter(a=>!a.deletedAt).map(a=>[a.id,a])).values()],byId=new Map(unique.map(a=>[a.id,a])),groups=new Map();
 for(const activity of unique.filter(a=>!byId.has(a.parentId))){
  const id=activity.category??'sin_clasificar',category=ganttActivityCategory(activity,categories),children=activeChildren({activities:unique},activity.id);
  if(!groups.has(id))groups.set(id,{id,label:category.label,color:category.color,start:activity.start,end:activity.end,activities:[],entries:[]});
  const group=groups.get(id),members=[activity,...children];
  group.entries.push({activity,children,isParent:!!activity.ganttParent||children.length>0});
  group.activities.push(...members);
  for(const member of members){if(member.start<group.start)group.start=member.start;if(member.end>group.end)group.end=member.end;}
 }
 return [...groups.values()].sort((a,b)=>Number(a.id==='sin_clasificar')-Number(b.id==='sin_clasificar')||a.label.localeCompare(b.label,'es')).map(group=>({...group,count:group.activities.length}));
}
/** Plegado de ambos niveles por instancia, sin Store ni almacenamiento. */
export function createGanttGroupState(){
 const expanded=new Set(),parents=new Set();
 return {
  isExpanded:id=>expanded.has(id),open:id=>expanded.add(id),toggle(id){expanded.has(id)?expanded.delete(id):expanded.add(id);},
  isParentExpanded:id=>parents.has(id),openParent:id=>parents.add(id),toggleParent(id){parents.has(id)?parents.delete(id):parents.add(id);},
  expandAll(groups){groups.forEach(g=>{expanded.add(g.id);g.entries?.filter(e=>e.isParent).forEach(e=>parents.add(e.activity.id));});},
  collapseAll(){expanded.clear();parents.clear();}
 };
}
export function ganttBarGeometry(activity,t){
 const distance=(a,b)=>Math.round((new Date(b+'T12:00:00Z')-new Date(a+'T12:00:00Z'))/86400000);
 const begin=activity.start<t.from?t.from:activity.start,last=activity.end>t.to?t.to:activity.end;
 const left=distance(t.from,begin)*t.px,oneDay=activity.start===activity.end;
 const x=oneDay?Math.max(7,Math.min(t.width-16,left+t.px/2-4.5)):Math.max(4,left);
 const width=oneDay?9:Math.max(4,(distance(begin,last)+1)*t.px-2-(x-left));
 const textWidth=[...activity.title].reduce((n,c)=>n+(/[MWÁÓ]/.test(c)?8:/[il1., ]/.test(c)?3:5.8),0);
 return {left:x,width,oneDay,labelInside:!oneDay&&width>=textWidth+12,labelLeft:x+width+6};
}
export function ganttBarTextColor(color){const value=/^#[\da-f]{6}$/i.test(color)?color:'#597c9e';const rgb=[1,3,5].map(i=>parseInt(value.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);const luminance=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];return luminance>.179?'#212529':'#ffffff';}
