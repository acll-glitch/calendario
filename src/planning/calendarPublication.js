/** Los calendarios anteriores siguen publicados; no se reescribe el Historial. */
export const calendarStatus=calendar=>calendar?.status||'publicado';
export function prepareCalendarPublication(planning){
 const pending=(planning.calendars||[]).some(calendar=>!calendar.status);
 if(planning.meta?.calendarPublicationVersion===1&&!pending)return planning;
 return {...planning,meta:{...planning.meta,calendarPublicationVersion:1},calendars:(planning.calendars||[]).map(calendar=>calendar.status?calendar:{...calendar,status:'publicado'})};
}
