import {queryOptions,queryRange,visibleActivities,activityNameKey} from './domain.js';
import {selectedCalendars,selectedCalendarIds} from './calendarSelection.js';
import {activityChildren,activeChildren} from './activityParents.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {formatDate} from '../utils/dates.js';

export function parentActivityOptions(planning,activity,search=''){
 const query=activityNameKey(search);
 return planning.activities.filter(a=>!a.deletedAt&&!a.parentId&&a.id!==activity?.id&&activityNameKey(a.title).includes(query)).sort((a,b)=>a.title.localeCompare(b.title,'es')||a.start.localeCompare(b.start));
}
export function activityParentField(planning,activity){
 const count=activityChildren(planning,activity?.id).length,calculated=activeChildren(planning,activity?.id).length,disabled=count?'disabled':'',fieldId='activity-parent-'+encodeURIComponent(activity?.id||'new');
 return `<div class="mb-3" data-parent-field ${calculated?'data-calculated-parent':''}><label class="form-label" for="${esc(fieldId)}">Actividad padre (opcional)</label><input type="search" class="form-control form-control-sm mb-2" data-parent-search aria-label="Buscar actividad padre" placeholder="Buscar actividad padre…" ${disabled}><select class="form-select" id="${esc(fieldId)}" name="parentId" ${disabled}><option value="">Sin actividad padre</option>${parentActivityOptions(planning,activity).map(a=>`<option value="${esc(a.id)}" ${activity?.parentId===a.id?'selected':''}>${esc(a.title)} · ${esc(formatDate(a.start))} – ${esc(formatDate(a.end))}</option>`).join('')}</select>${count?`<p class="form-text mb-0">Es padre de ${count} actividades; no puede tener padre</p>${calculated?'<p class="form-text mb-0">Se calculan con sus actividades hijas</p>':''}`:''}</div>`;
}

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
