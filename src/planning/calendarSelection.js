import {visibleCalendars} from './access.js';
import {currentUser} from './users.js';
import {calendarCatalog} from './calendarCatalog.js';
import {filterText} from './filterSelection.js';

export const selectedCalendarIds=ui=>ui.calendarId?[ui.calendarId]:Array.isArray(ui.calendarIds)?ui.calendarIds:[];
export function selectedCalendars(planning,ui){
 const ids=selectedCalendarIds(ui);
 return visibleCalendars(planning,ui.role,ui.currentUserId?currentUser(planning,ui.currentUserId):null).filter(c=>ids.includes(c.id));
}
// R46 (10/12/2026): cada hijo va justo debajo de su calendario principal, en el grupo del principal,
// con depth para indentarlo. Un hijo cuyo principal no se ve (retirado u oculto) queda suelto en su grupo.
export function calendarGroups(planning,role,search='',user=null){
 const order=Object.keys(calendarCatalog),calendars=visibleCalendars(planning,role,user)/* R49: sin borradores ajenos */,ids=new Set(calendars.map(c=>c.id)),depth=new Map();
 const rank=c=>order.indexOf(c.sourceCalendarId)+1||100,sort=list=>list.sort((a,b)=>rank(a)-rank(b));
 const tree=(c,level,seen)=>{if(seen.has(c.id))return [];seen.add(c.id);depth.set(c.id,level);return [c,...sort(calendars.filter(x=>x.parentId===c.id)).flatMap(child=>tree(child,level+1,seen))];};
 const roots=calendars.filter(c=>!c.parentId||!ids.has(c.parentId)),seen=new Set();
 // Un ciclo en datos dañados no tiene raíz: esos calendarios se muestran sueltos para no perderlos.
 const reached=new Set();const mark=c=>{if(reached.has(c.id))return;reached.add(c.id);calendars.filter(x=>x.parentId===c.id).forEach(mark);};roots.forEach(mark);
 roots.push(...calendars.filter(c=>!reached.has(c.id)));
 const groups=[...new Set(['Ingresantes','Regulares','Titulación',...roots.map(c=>c.group)])].filter(Boolean).map(name=>({name,depth,calendars:sort(roots.filter(c=>c.group===name)).flatMap(c=>tree(c,0,seen))})).filter(g=>g.calendars.length);
 const query=filterText(search);
 if(!query)return groups;
 return groups.map(group=>{
  const byId=new Map(group.calendars.map(c=>[c.id,c])),matches=new Set();
  for(const calendar of group.calendars){
   if(!filterText(group.name).includes(query)&&!filterText(calendar.name).includes(query))continue;
   let current=calendar;
   while(current&&!matches.has(current.id)){matches.add(current.id);current=byId.get(current.parentId);}
  }
  return {...group,calendars:group.calendars.filter(c=>matches.has(c.id))};
 }).filter(group=>group.calendars.length);
}
export function calendarGroupSelection(calendars,ids){
 const count=calendars.filter(c=>ids.includes(c.id)).length;
 return {checked:count===calendars.length&&count>0,indeterminate:count>0&&count<calendars.length};
}
