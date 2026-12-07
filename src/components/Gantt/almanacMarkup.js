import {escapeHtml as esc} from '../../utils/dom.js';
import {formatDate,parseDate} from '../../utils/dates.js';
import {expandHolidays,holidayTypes} from '../../planning/nonWorkingDays.js';

/** El almanaque se pinta como días del calendario, sin crear actividades. */
export function ganttAlmanacMarkup(t,almanaque=[],{header=false}={}){
 const dates=new Map();for(const h of expandHolidays(almanaque,t.from,t.to))dates.set(h.fecha,[...(dates.get(h.fecha)||[]),h]);
 return [...dates].map(([fecha,entries])=>{const h={fecha},label=entries.map(h=>`${holidayTypes[h.tipo]} · ${h.nombre}`).join(' · ');
  const left=Math.round((parseDate(h.fecha)-parseDate(t.from))/86400000)*t.px;
  return `<span class="${header?'gantt-holiday-header':'gantt-holiday-band'} bg-danger-subtle opacity-25" data-gantt-holiday="${h.fecha}" style="left:${left}px;width:${t.px}px" title="${esc(label)}" aria-label="${esc(`${formatDate(h.fecha)} · ${label}`)}"></span>`;
 }).join('');
}

export function ganttTodayMarkup(t,today,{header=false}={}){
 if(today<t.from||today>t.to)return '';
 const left=Math.round((parseDate(today)-parseDate(t.from))/86400000)*t.px+t.px/2;
 return header?`<span class="position-absolute top-0 badge text-bg-danger rounded-0 px-1 py-0 z-3" data-gantt-today-label style="left:${left}px" title="Hoy · ${today}">Hoy</span>`:`<span class="position-absolute top-0 bottom-0 border-start border-danger border-2 pe-none" data-gantt-today style="left:${left}px" aria-label="Hoy · ${today}"></span>`;
}
