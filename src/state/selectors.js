import {isInSelectedPeriods} from '../domain/periodGrouping.js';
import { activityLegendKey } from '../domain/eventAppearance.js';
import { calendarTag } from '../domain/calendarIdentity.js';
import {activityBelongsToArea} from '../domain/areaContext.js';
export const selectCalendar = state => state.calendars.find(c => c.id === state.ui.selectedCalendarId) ?? null;
export const selectSelectedCalendars = state => state.calendars.filter(c=>state.ui.selectedCalendarIds.includes(c.id));
export const selectPaymentCalendars = state => selectSelectedCalendars(state).filter(c=>c.kind==='treasury');
export const selectDisplayCalendars = selectSelectedCalendars;
export const selectVisibleActivities = state => selectDisplayCalendars(state).flatMap(calendar=>calendar.activities
  .filter(a => isInSelectedPeriods(calendar,a,state.ui.selectedPeriods))
  .filter(a => state.ui.accessMode==='public'||activityBelongsToArea(calendar,a,state.ui.area))
  .filter(a => state.ui.accessMode!=='public'||a.audience!=='internal')
  .filter(a => !state.ui.audienceFilter||state.ui.audienceFilter==='both'||(a.audience||'public')===state.ui.audienceFilter)
  .filter(a => {const filters=state.ui.categoryFilters;return Array.isArray(filters) && filters.length ? filters.some(key=>key===a.category||key===activityLegendKey(a)) : state.ui.category === 'all' || a.category === state.ui.category || activityLegendKey(a) === state.ui.category;})
  .map(a=>({...a,calendarId:calendar.id,academicCalendarId:calendar.parentCalendarId,calendarTitle:calendar.title,calendarTag:calendarTag(calendar,state.calendars.indexOf(calendar))})))
  .sort((a,b)=>a.start.localeCompare(b.start)||a.calendarTitle.localeCompare(b.calendarTitle)||a.title.localeCompare(b.title));
export const selectActivitiesForDay = (state, day) => selectVisibleActivities(state).filter(a => a.start <= day && a.end >= day);
export function selectConflicts(state) {
  return selectSelectedCalendars(state).flatMap(calendar=>calendar.activities.filter(a => ['evaluacion', 'pago'].includes(a.category)).flatMap(a => (calendar.kind==='treasury'?state.calendars.find(c=>c.id===calendar.parentCalendarId)?.activities??[]:calendar.activities)
    .filter(h => h.category === 'feriado' && a.start <= h.end && a.end >= h.start)
    .map(h => `${calendarTag(calendar,state.calendars.indexOf(calendar))}: ${a.title} coincide con ${h.title}.`)));
}
export const sameItems = (a, b) => a.length === b.length && a.every((item, index) => Object.is(item, b[index]));
