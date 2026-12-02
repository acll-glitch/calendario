import {parseDate} from '../utils/dates.js';
import {selectedCalendarIds} from './calendarSelection.js';

export function timeQuery(ui){
 const hasDates=!!(ui.dateFrom||ui.dateTo);
 let valid=false;
 try{parseDate(ui.dateFrom);parseDate(ui.dateTo);valid=ui.dateFrom<=ui.dateTo;}catch{/* El año sigue disponible mientras se corrigen las fechas. */}
 // Ronda 20: manda el último filtro aplicado. Fechas > (calendario o año, el que se eligió después).
 // yearOverCalendars: el año se aplicó después de elegir calendarios; elegir otro calendario lo apaga.
 return {scope:valid?'dates':selectedCalendarIds(ui).length&&!ui.yearOverCalendars?'calendar':'year',hasDates,valid,error:hasDates&&!valid};
}
