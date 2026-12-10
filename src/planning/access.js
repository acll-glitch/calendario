/** Roles locales de demostración, compartidos por ambas páginas. */
import {calendarStatus} from './calendarPublication.js';
export function roleFromSearch(search=''){
 const role=new URLSearchParams(search).get('rol');
 return ['administrativo','alumno'].includes(role)?role:'publico';
}
export const isAdministrator=ui=>ui.role==='administrativo';
export const canViewPeriod=(period,role)=>!!period&&(role==='administrativo'||period.type!=='administrative');
export const visiblePeriods=(planning,role='publico')=>(planning?.periods||[]).filter(period=>canViewPeriod(period,role));
// R46 (10/12/2026): con planning, el público y el alumno tampoco ven los hijos de un calendario principal
// en borrador (o administrativo), aunque estén publicados. Un principal retirado no oculta a sus hijos.
const ownVisible=(calendar,role)=>!!calendar&&!calendar.deletedAt&&(role==='administrativo'||calendar.type!=='administrative'&&calendarStatus(calendar)==='publicado');
export function canViewCalendar(calendar,role,planning=null){
 if(!ownVisible(calendar,role))return false;
 if(role==='administrativo'||!planning)return true;
 const seen=new Set([calendar.id]);
 for(let parent=planning.calendars?.find(c=>c.id===calendar.parentId);parent&&!parent.deletedAt&&!seen.has(parent.id);parent=planning.calendars.find(c=>c.id===parent.parentId)){if(!ownVisible(parent,role))return false;seen.add(parent.id);}
 return true;
}
export function canViewActivity(activity,planning,role='publico'){
 if(!activity||activity.deletedAt)return false;
 if(role==='administrativo')return true;
 if(activity.audience!=='public')return false;
 const linked=(planning.calendars||[]).filter(calendar=>Array.isArray(activity.calendarIds)?activity.calendarIds.includes(calendar.id):calendar.activityIds?.includes(activity.id)||(activity.source?.origins||[]).some(origin=>origin.calendarId===calendar.id)||activity.source?.calendarId===calendar.id);
 // R42.5: sin un calendario publicado que la incluya no llega al público ni al alumno (reemplaza «sin calendario se ve»).
 return linked.some(calendar=>canViewCalendar(calendar,role,planning));
}
// R49 (10/12/2026): un calendario en borrador lo ven solo su autor y el Administrador general; uno institucional
// (sin área) en borrador, solo el Administrador general. Publicado, vuelve la regla de siempre (lo ven todos).
// Reemplaza «los administrativos ven todos los borradores» y, para borradores, que el área y su director los administren.
export const draftHiddenFrom=(calendar,user)=>!!calendar&&!!user&&calendarStatus(calendar)!=='publicado'&&user.rank!=='administrador-general'&&!(calendar.areaId&&calendar.authorId&&calendar.authorId===user.id);
/** Con user, los administrativos tampoco ven los borradores ajenos. */
export const visibleCalendars=(planning,role='publico',user=null)=>(planning?.calendars||[]).filter(calendar=>canViewCalendar(calendar,role,planning)&&!(role==='administrativo'&&draftHiddenFrom(calendar,user)));
/** La planificación tal como la ve el usuario: sin los calendarios en borrador ajenos (las actividades se conservan). */
export const planningSeenBy=(planning,user)=>planning&&user&&planning.calendars?.some(c=>draftHiddenFrom(c,user))?{...planning,calendars:planning.calendars.filter(c=>!draftHiddenFrom(c,user))}:planning;
export const roleQuery=role=>['administrativo','alumno'].includes(role)?`?rol=${role}`:'';
