import {escapeHtml as esc} from '../../utils/dom.js';
import {formatDate,parseDate} from '../../utils/dates.js';
import {expandHolidays,holidayTypes} from '../../planning/nonWorkingDays.js';

/** El almanaque se pinta como días del calendario, sin crear actividades. */
export function ganttAlmanacMarkup(t,almanaque=[],{header=false}={}){
 return expandHolidays(almanaque,t.from,t.to).map(h=>{
  const left=Math.round((parseDate(h.fecha)-parseDate(t.from))/86400000)*t.px;
  return `<span class="${header?'gantt-holiday-header':'gantt-holiday-band'}" data-gantt-holiday="${h.fecha}" style="left:${left}px;width:${t.px}px" ${header?`title="${esc(`${formatDate(h.fecha)} · ${holidayTypes[h.tipo]} · ${h.nombre}`)}" aria-label="${esc(`${formatDate(h.fecha)} · ${holidayTypes[h.tipo]} · ${h.nombre}`)}"`:''}></span>`;
 }).join('');
}
