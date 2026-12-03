export const calendarCatalog=Object.freeze({
 'excel-2026-v1-2':{name:'Ingresantes marzo 2026',group:'Ingresantes',original:'2026-I ING MARZO'},
 'excel-2026-v1-3':{name:'Ingresantes abril 2026',group:'Ingresantes',original:'2026-I ING ABRIL'},
 'excel-2026-v1-4':{name:'Ingresantes agosto 2026',group:'Ingresantes',original:'2026-II ING AGOSTO'},
 'provisional-2026-ing-octubre':{name:'Ingresantes octubre 2026 (provisional)',group:'Ingresantes',original:'2026-III · Ingresantes de octubre (provisional)'},
 'excel-2026-v11-octubre':{name:'Ingresantes octubre 2026',group:'Ingresantes',original:'26-II ING Octubre'},
 'excel-2026-v1-1':{name:'Regulares 2026',group:'Regulares',original:'2026 REG MARZO Y REG AGOSTO'},
 'excel-2026-v1-6':{name:'Titulación 2025 · Turismo',group:'Titulación',original:'PES 2025 GOT'},
 'excel-2026-v1-5':{name:'Titulación 2025 · Demás carreras',group:'Titulación',original:'PES 2025 (todos sin GOT)'}
});
export const calendarLabel=(id,fallback='')=>calendarCatalog[id]?.name||fallback;
export function readableCalendarText(value){
 let text=String(value??'');
 for(const item of Object.values(calendarCatalog))text=text.replaceAll(item.original,item.name);
 return text;
}
