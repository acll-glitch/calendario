import { monthNames, monthRows, academicWeek } from '../../utils/dates.js';
import { activityCategories } from '../../domain/activityCategories.js';
import { escapeHtml as html } from '../../utils/dom.js';
import { eventAppearance, appearanceStyle } from '../../domain/eventAppearance.js';
import { renderMonthBands } from './renderMonthBands.js';
import {expandHolidays} from '../../planning/nonWorkingDays.js';
import {periodStartFlags} from '../../planning/periodStart.js';

export function createMonthGrid({ element, eventBus }) {
  let controller, contextCalendarId=null;
  function render({ year, month, calendar, activities, selectedDay, inspectedEvent,selectedActivityKey=null,mode='excel',maxVisibleLanes=null,almanaque=[],periodStarts=[] }) {
    contextCalendarId=mode==='excel'?calendar?.id:null;
    const combined=mode==='combined';
    if(combined){element.innerHTML=renderMonthBands({year,month,activities,selectedDay,inspectedEvent,selectedActivityKey,maxVisibleLanes,almanaque,periodStarts});return;}
    const rows = monthRows(year, month);
    const days=rows.flat().filter(Boolean),holidays=new Set(expandHolidays(almanaque,days[0],days.at(-1)).map(day=>day.fecha));
    element.innerHTML = `<section class="month-card ${combined?'combined-month':''}" aria-label="${monthNames[month]} ${year}">
      <header class="month-title"><h3>${monthNames[month]}</h3><span>${String(month + 1).padStart(2, '0')}</span></header>
      <table class="month-table"><thead><tr><th scope="col" title="Semana académica">S.</th>${['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((label, i) => `<th scope="col" aria-label="${['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'][i]}">${label}</th>`).join('')}</tr></thead><tbody>
      ${rows.map(row => {
        const week = row.map(day => day && calendar && calendar.kind!=='treasury' ? calendar.weekLabels ? calendar.weekLabels[day] ?? null : academicWeek(day, calendar.start, calendar.weeks) : null).find(value => value !== null);
        return `<tr><th scope="row" class="week-number">${week ?? ''}</th>${row.map((day, weekday) => {
          if (!day) return '<td class="empty-day"></td>';
          const matches = activities.filter(a => a.start <= day && a.end >= day);
          const top = [...matches].sort((a, b) => (activityCategories[b.category]?.priority??2) - (activityCategories[a.category]?.priority??2))[0];
          const category = top ? eventAppearance(top,mode) : null;
          const holiday=holidays.has(day)||matches.some(a=>a.category==='feriado');
          const label = `${Number(day.slice(-2))} de ${monthNames[month]} de ${year}${matches.length ? ': ' + matches.map(a => `${a.calendarTag?`[${a.calendarTag}] `:''}${a.title}`).join(', ') : ', sin actividades'}`;
          return `<td><button type="button" data-day="${day}" class="calendar-day position-relative ${periodStarts.some(mark=>mark.day===day)?'bg-primary-subtle ':''}${weekday === 6 ? 'sunday' : ''} ${selectedDay === day ? 'selected' : ''}${holiday?' almanac-day':''}" ${category ? `style="${appearanceStyle(category)}"` : ''} aria-pressed="${selectedDay === day}" aria-label="${html(label+(periodStarts.filter(mark=>mark.day===day).map(mark=>' · '+mark.label).join('')))}" title="${html(label)}"><span class="calendar-day-number">${Number(day.slice(-2))}</span>${periodStartFlags(day,periodStarts,{large:maxVisibleLanes===null})}${matches.length > 1 ? '<span class="overlap-dot" aria-hidden="true"></span>' : ''}</button></td>`;
        }).join('')}</tr>`;
      }).join('')}</tbody></table></section>`;
  }
  return {
    mount() { controller = new AbortController(); element.addEventListener('click', event => {const band=event.target.closest('[data-event-id]');if(band){eventBus.emit('calendar:eventSelected',{id:band.dataset.eventId,calendarId:band.dataset.eventOwner});return;} const day = event.target.closest('[data-day]')?.dataset.day; if (day) eventBus.emit('calendar:daySelected', { day,calendarId:contextCalendarId }); }, { signal: controller.signal }); },
    render,
    destroy() { controller?.abort(); element.replaceChildren(); },
  };
}
