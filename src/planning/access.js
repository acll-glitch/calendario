/** Roles locales de demostración, compartidos por ambas páginas. */
import {calendarStatus} from './calendarPublication.js';
export function roleFromSearch(search=''){
 const role=new URLSearchParams(search).get('rol');
 return ['administrativo','alumno'].includes(role)?role:'publico';
}
export const isAdministrator=ui=>ui.role==='administrativo';
export const canViewPeriod=(period,role)=>!!period&&(role==='administrativo'||period.type!=='administrative');
export const visiblePeriods=(planning,role='publico')=>(planning?.periods||[]).filter(period=>canViewPeriod(period,role));
export const canViewCalendar=(calendar,role)=>!!calendar&&!calendar.deletedAt&&(role==='administrativo'||calendar.type!=='administrative'&&calendarStatus(calendar)==='publicado');
export function canViewActivity(activity,planning,role='publico'){
 if(!activity||activity.deletedAt)return false;
 if(role==='administrativo')return true;
 if(activity.audience!=='public')return false;
 const linked=(planning.calendars||[]).filter(calendar=>Array.isArray(activity.calendarIds)?activity.calendarIds.includes(calendar.id):calendar.activityIds?.includes(activity.id)||(activity.source?.origins||[]).some(origin=>origin.calendarId===calendar.id)||activity.source?.calendarId===calendar.id);
 // R42.5: sin un calendario publicado que la incluya no llega al público ni al alumno (reemplaza «sin calendario se ve»).
 return linked.some(calendar=>canViewCalendar(calendar,role));
}
export const visibleCalendars=(planning,role='publico')=>(planning?.calendars||[]).filter(calendar=>canViewCalendar(calendar,role));
export const roleQuery=role=>['administrativo','alumno'].includes(role)?`?rol=${role}`:'';
