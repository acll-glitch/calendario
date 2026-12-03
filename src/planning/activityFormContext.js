import {queryOptions,queryRange,visibleActivities} from './domain.js';
import {selectedCalendars,selectedCalendarIds} from './calendarSelection.js';

export function activityDefaults(planning,ui){
 const calendars=selectedCalendars(planning,ui);
 return {day:ui.selectedDay||calendars.map(c=>c.start).sort()[0]||(ui.timeScope==='dates'?ui.dateFrom:null)||`${ui.year}-01-01`,calendarIds:calendars.map(c=>c.id),responsibleAreaId:ui.editOwnAreaOnly?ui.ownAreaId||'':'',collaboratorAreaIds:[],responsiblePersonId:''};
}
export function outsideCalendars(planning,activity){
 return planning.calendars.filter(c=>!c.deletedAt&&activity.calendarIds.includes(c.id)&&(activity.start<c.start||activity.end>c.end));
}
export function hiddenActivityReason(planning,ui,activity){
 const query=queryOptions(ui),range=queryRange(planning,query);
 if(!range||activity.end<range.start||activity.start>range.end)return 'las fechas de la consulta';
 if(selectedCalendarIds(ui).length&&!visibleActivities(planning,{scope:'calendar',calendarIds:selectedCalendarIds(ui),role:'administrativo'}).some(a=>a.id===activity.id))return 'los calendarios seleccionados';
 if(ui.visibleMonth!=='all'&&(activity.start.slice(0,7)>ui.visibleMonth||activity.end.slice(0,7)<ui.visibleMonth))return 'el mes seleccionado';
 if(!visibleActivities(planning,query).some(a=>a.id===activity.id))return 'los filtros seleccionados';
 return '';
}
