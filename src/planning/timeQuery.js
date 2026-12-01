import {parseDate} from '../utils/dates.js';
import {selectedCalendarIds} from './calendarSelection.js';

export function timeQuery(ui){
 const hasDates=!!(ui.dateFrom||ui.dateTo);
 let valid=false;
 try{parseDate(ui.dateFrom);parseDate(ui.dateTo);valid=ui.dateFrom<=ui.dateTo;}catch{/* El año sigue disponible mientras se corrigen las fechas. */}
 return {scope:valid?'dates':selectedCalendarIds(ui).length?'calendar':'year',hasDates,valid,error:hasDates&&!valid};
}
