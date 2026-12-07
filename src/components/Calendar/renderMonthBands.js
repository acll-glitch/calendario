import {layoutEventBands} from '../../domain/eventBands.js';
import {monthRows,monthNames,formatDate} from '../../utils/dates.js';
import {eventAppearance,appearanceStyle} from '../../domain/eventAppearance.js';
import {activityCodes} from '../../domain/calendarIdentity.js';
import {escapeHtml as html} from '../../utils/dom.js';
import {groupHolidays} from '../../planning/holidayRanges.js';
import {expandHolidays,holidayTypes} from '../../planning/nonWorkingDays.js';
import {markFlags,noteBands} from '../../planning/annotationMarkup.js';

export function renderMonthBands({year,month,activities,selectedDay,inspectedEvent,selectedActivityKey=null,maxVisibleLanes=null,almanaque=[],annotations=[]}){
  const rows=monthRows(year,month),monthDays=rows.flat().filter(Boolean),entries=expandHolidays(almanaque,monthDays[0],monthDays.at(-1));
  const almanacByDate=new Map();for(const entry of entries)almanacByDate.set(entry.fecha,[almanacByDate.get(entry.fecha),`${holidayTypes[entry.tipo]} · ${entry.nombre}`].filter(Boolean).join(' · '));
  const weeks=layoutEventBands(rows,activities).filter(week=>week.days.some(Boolean));
  const holidayWeeks=layoutEventBands(rows,groupHolidays(entries).map(h=>({...h,id:h.tipo+':'+h.start+':'+h.nombre,title:h.nombre})));
  const days=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'];
  return `<section class="month-card range-month" aria-label="${monthNames[month]} ${year}"><header class="month-title"><h3>${monthNames[month]}</h3><span>${String(month+1).padStart(2,'0')}</span></header><div class="range-day-head" aria-hidden="true"><span></span>${days.map(day=>`<span>${day[0]}</span>`).join('')}</div><div class="range-weeks">${weeks.map(week=>{
    const holidays=holidayWeeks.find(w=>w.days.some(day=>day&&week.days.includes(day)))?.segments||[],holidayOffset=holidays.length?Math.max(...holidays.map(s=>s.lane))+1:0;
    const validDays=week.days.filter(Boolean),noteOffset=annotations.some(a=>a.type==='NO'&&a.start<=validDays.at(-1)&&a.end>=validDays[0])?1:0;
    const cap=Math.max(Number.isInteger(maxVisibleLanes)&&maxVisibleLanes>0?maxVisibleLanes:Infinity,...week.segments.filter(s=>s.activity.highlighted).map(s=>s.lane+1));
    const visibleSegments=week.segments.filter(segment=>segment.lane<cap);
    const hiddenSegments=week.segments.filter(segment=>segment.lane>=cap);
    const dates=week.days.map((day,column)=>{
      if(!day)return `<span class="range-blank" style="grid-column:${column+2};grid-row:1/-1"></span>`;
      const matches=activities.filter(a=>a.start<=day&&a.end>=day);
      const isSelectedActivity=activities.some(a=>a.id===selectedActivityKey&&a.start<=day&&a.end>=day);
      const holiday=almanacByDate.get(day);
      const label=`${formatDate(day)}${holiday?' · '+holiday:''}${matches.length?': '+matches.map(a=>`${a.calendarTag} ${a.title}`.trim()).join(', '):', sin actividades'}`;
      const overflow=hiddenSegments.filter(segment=>segment.start<=day&&segment.end>=day).length;
      return `<button type="button" class="range-day position-relative ${selectedDay===day?'selected':''} ${isSelectedActivity?'selected-event-day':''}${column===6?' sunday':''}${holiday?' almanac-day':''}" style="grid-column:${column+2};grid-row:1/-1" data-day="${day}" aria-pressed="${selectedDay===day}" aria-label="${html(label)}"${holiday?` title="${html(holiday)}"`:''}><span class="range-day-number">${Number(day.slice(-2))}</span>${overflow?`<span class="range-overflow" aria-hidden="true">+${overflow}</span>`:''}</button>`;
    }).join('');
    const bands=visibleSegments.map(segment=>{
      const a=segment.activity,span=segment.endColumn-segment.startColumn+1;
      const label=[a.calendarTag,a.title,a.audience==='internal'?'Administrativa':'',`${formatDate(a.start)} – ${formatDate(a.end)}`].filter(Boolean).join(' · ');
      const text=!a.calendarTag?a.title:span===1?`${a.calendarTag}${a.academicCalendarId?'':'·'+activityCodes[a.category]}`:`${a.calendarTag} · ${a.title}`;
      const selected=(inspectedEvent?.calendarId===a.calendarId&&inspectedEvent?.id===a.id)||(selectedActivityKey===a.id);
      return `<button type="button" class="event-band ${selected?'inspected-band':''} ${a.highlighted?'highlighted-band':''} ${segment.continuesBefore?'continues-before':''} ${segment.continuesAfter?'continues-after':''}" data-event-key="${html(segment.key)}" data-event-id="${html(a.id)}" data-event-owner="${html(a.calendarId||'')}" aria-pressed="${selected||!!a.highlighted}" style="grid-column:${segment.startColumn+2}/${segment.endColumn+3};grid-row:${segment.lane+2+holidayOffset+noteOffset};${appearanceStyle(eventAppearance(a,'combined'))}" title="${html(label)}" aria-label="${html(label)}${segment.continuesBefore?', continúa desde antes':''}${segment.continuesAfter?', continúa después':''}">${segment.continuesBefore?'<span class="continuation-arrow" aria-hidden="true">‹</span>':''}<span class="event-band-label">${a.favorite?'<i class="bi bi-star-fill" aria-hidden="true"></i> ':''}${html(text)}${a.audience==='internal'?' · Administrativa':''}</span>${segment.continuesAfter?'<span class="continuation-arrow" aria-hidden="true">›</span>':''}</button>`;
    }).join('');
    const holidayBands=holidays.map(s=>{const label=`${holidayTypes[s.activity.tipo]} · ${s.activity.nombre}`;return `<button type="button" class="event-band holiday-band ${s.activity.tipo==='feriado'?'bg-danger-subtle text-danger-emphasis':s.activity.tipo==='suspension'?'bg-warning-subtle text-warning-emphasis':'bg-info-subtle text-info-emphasis'} ${s.continuesBefore?'continues-before':''} ${s.continuesAfter?'continues-after':''}" data-day="${s.start}" style="grid-column:${s.startColumn+2}/${s.endColumn+3};grid-row:${s.lane+2}" title="${html(label)}" aria-label="${html(label)}"><span class="event-band-label">${html(label)}</span></button>`;}).join('');
    return `<div class="range-week-block"><div class="range-week" style="--band-lanes:${Math.max(1,Math.min(week.laneCount,cap)+holidayOffset+noteOffset)}">${dates}${week.days.map((day,column)=>day?markFlags(day,column,annotations):'').join('')}${holidayBands}${noteBands(week.days,annotations,2+holidayOffset)}${bands}</div></div>`;
  }).join('')}</div></section>`;
}
