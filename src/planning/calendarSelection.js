import {visibleCalendars} from './access.js';
import {calendarCatalog} from './calendarCatalog.js';

export const selectedCalendarIds=ui=>ui.calendarId?[ui.calendarId]:Array.isArray(ui.calendarIds)?ui.calendarIds:[];
export function selectedCalendars(planning,ui){
 const ids=selectedCalendarIds(ui);
 return visibleCalendars(planning,ui.role).filter(c=>ids.includes(c.id));
}
export function calendarGroups(planning,role){
 const order=Object.keys(calendarCatalog),calendars=visibleCalendars(planning,role);
 return [...new Set(['Ingresantes','Regulares','Titulación',...calendars.map(c=>c.group)])].filter(Boolean).map(name=>({name,calendars:calendars.filter(c=>c.group===name).sort((a,b)=>(order.indexOf(a.sourceCalendarId)+1||100)-(order.indexOf(b.sourceCalendarId)+1||100))})).filter(g=>g.calendars.length);
}
export function calendarGroupSelection(calendars,ids){
 const count=calendars.filter(c=>ids.includes(c.id)).length;
 return {checked:count===calendars.length&&count>0,indeterminate:count>0&&count<calendars.length};
}
