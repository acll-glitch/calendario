import {createSourceCalendars} from '../data/calendarData.js';
export const calendarCatalog=Object.freeze(Object.fromEntries(createSourceCalendars().map(c=>[c.id,Object.freeze({name:c.name,group:c.group,original:c.sheet})])));
export const calendarLabel=(id,fallback='')=>calendarCatalog[id]?.name||fallback;
export function readableCalendarText(value){
 let text=String(value??'');
 for(const item of Object.values(calendarCatalog))text=text.replaceAll(item.original,item.name);
 return text;
}
