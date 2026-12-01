/**
 * Compatibilidad de respaldos de las versiones que separaban pagos por Tesorería.
 * V6 vuelve a las fuentes de calendario originales: cuotas y demás actividades
 * comparten su calendario de origen. No altera los datos de Excel ni los respaldos.
 */
export function mergeLegacyTreasuryCalendars(calendars){
  if(!calendars.some(calendar=>calendar.kind==='treasury'))return calendars;
  const copies=new Map();
  for(const calendar of calendars){
    if(calendar.kind==='treasury')continue;
    const {treasurySplitVersion,paymentCalendarIds,...source}=calendar;
    copies.set(calendar.id,{...source,kind:'academic',activities:[...calendar.activities]});
  }
  for(const calendar of calendars){
    if(calendar.kind!=='treasury')continue;
    const parent=copies.get(calendar.parentCalendarId);
    if(!parent)throw Error(`No existe el calendario original de los pagos: ${calendar.title}`);
    const byId=new Map(parent.activities.map(activity=>[activity.id,activity]));
    for(const activity of calendar.activities){
      // Los registros de la separación tienen el mismo identificador original.
      // Si existen en ambos, se conserva la modificación de Tesorería.
      byId.set(activity.id,activity);
    }
    parent.activities=[...byId.values()].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
  }
  return [...copies.values()];
}
