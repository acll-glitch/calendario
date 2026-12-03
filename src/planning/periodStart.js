import {escapeHtml} from '../utils/dom.js';
import {selectedCalendarIds} from './calendarSelection.js';
import {canViewCalendar} from './access.js';

export const canEditPeriodStart=(ui,calendar)=>ui.role==='administrativo'&&ui.page!=='public'&&!!calendar&&!calendar.deletedAt;
export const periodStartLabel=calendar=>`Inicio de periodo · ${calendar.name}`;
export function periodStartMarks(planning,ui){
 if(ui.role!=='administrativo'||ui.page==='public')return [];
 const ids=selectedCalendarIds(ui);
 return (planning.calendars||[]).filter(c=>c.periodStart&&canViewCalendar(c,ui.role)&&(!ids.length||ids.includes(c.id))).map(c=>({calendarId:c.id,day:c.periodStart,label:periodStartLabel(c)}));
}
export function periodStartFlags(day,marks=[],{large=false}={}){
 const matches=marks.filter(mark=>mark.day===day);
 if(!matches.length)return '';
 return `<span class="position-absolute top-0 end-0 d-flex flex-wrap justify-content-end gap-1 me-1">${matches.map(mark=>`<span data-period-start="${escapeHtml(mark.calendarId)}" role="img" aria-label="${escapeHtml(mark.label)}" title="${escapeHtml(mark.label)}"><i class="bi bi-flag-fill text-primary ${large?'fs-5':'fs-6'}" aria-hidden="true"></i></span>`).join('')}</span>`;
}
export function calendarPeriodActions(calendar,ui){
 if(!canEditPeriodStart(ui,calendar))return '';
 const id=escapeHtml(calendar.id);
 if(!calendar.periodStart)return '';
 return `<span class="dropdown"><button type="button" class="btn btn-sm btn-link text-body-secondary p-1" data-calendar-period-menu="${id}" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Más acciones de ${escapeHtml(calendar.name)}"><i class="bi bi-three-dots" aria-hidden="true"></i></button><span class="dropdown-menu dropdown-menu-end"><button type="button" class="dropdown-item" data-calendar-period-action="set" data-calendar-id="${id}"><i class="bi bi-flag" aria-hidden="true"></i> Mover marca</button><button type="button" class="dropdown-item" data-calendar-period-action="remove" data-calendar-id="${id}"><i class="bi bi-x-lg" aria-hidden="true"></i> Quitar marca</button></span></span>`;
}
