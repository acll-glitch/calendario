import {addDays} from '../utils/dates.js';
import {visibleVocabulary} from './presentation.js';

const unnamed='Actividad sin etiqueta en la leyenda';
export const referenceTitle=title=>title===unnamed?'Por clasificar (consultar)':/^bienvenida (?:de|a) alumnos$/i.test(title)?'Bienvenida a alumnos':/^consolidado (?:del? )?periodo académico$/i.test(title)?'Consolidado del periodo académico':visibleVocabulary(title);
const origins=activity=>activity.source.origins;
const uniqueOrigins=records=>[...new Map(records.map(origin=>[JSON.stringify([origin.calendarId,origin.originalActivityId,origin.file,origin.sheet,origin.section,origin.cells]),origin])).values()];

const holidayNames={
 '2026-01-01':'Año Nuevo','2027-01-01':'Año Nuevo',
 '2026-04-02':'Jueves Santo','2026-04-03':'Viernes Santo',
 '2027-03-25':'Jueves Santo','2027-03-26':'Viernes Santo',
 '2026-05-01':'Día del Trabajo',
 '2026-06-07':'Batalla de Arica y Día de la Bandera',
 '2026-06-29':'San Pedro y San Pablo',
 '2026-07-23':'Día de la Fuerza Aérea del Perú',
 '2026-07-28':'Fiestas Patrias','2026-07-29':'Fiestas Patrias',
 '2026-08-06':'Batalla de Junín',
 '2026-08-15':'Aniversario de Arequipa (feriado local)',
 '2026-08-30':'Santa Rosa de Lima',
 '2026-10-08':'Combate de Angamos',
 '2026-11-01':'Día de Todos los Santos',
 '2026-12-08':'Inmaculada Concepción','2026-12-09':'Batalla de Ayacucho',
 '2026-12-25':'Navidad'
};

export function extractAlmanac(activities){
 const byDay=new Map(),remaining=[];
 for(const activity of activities){
  if(activity.category!=='feriado'){remaining.push(activity);continue;}
  for(let day=activity.start;day<=activity.end;day=addDays(day,1)){
   if(!byDay.has(day))byDay.set(day,[]);
   byDay.get(day).push(...origins(activity));
  }
 }
 const dates=[...byDay.keys()].sort();
 return {activities:remaining,almanaque:dates.map(fecha=>({fecha,nombre:holidayNames[fecha]||'Día no laborable (por confirmar)'})),almanacOrigins:Object.fromEntries(dates.map(day=>[day,uniqueOrigins(byDay.get(day))]))};
}
