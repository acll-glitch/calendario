import {queryOptions,queryRange,visibleActivities,activityNameKey} from './domain.js';
import {selectedCalendars,selectedCalendarIds} from './calendarSelection.js';
import {activityChildren,activeChildren} from './activityParents.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {formatDate} from '../utils/dates.js';

export function parentActivityOptions(planning,activity,search=''){
 const query=activityNameKey(search);
 return planning.activities.filter(a=>!a.deletedAt&&!a.parentId&&a.id!==activity?.id&&activityNameKey(a.title).includes(query)).sort((a,b)=>a.title.localeCompare(b.title,'es')||a.start.localeCompare(b.start));
}
// Ronda 42.3: con hidden el campo no se ve, pero sigue en el formulario: conserva el padre al guardar
// y su marca data-calculated-parent mantiene bloqueadas las fechas de un padre.
const parentDates=a=>formatDate(a.start)+(a.end&&a.end!==a.start?' – '+formatDate(a.end):'');
export const parentChoiceLabel=a=>a?`${a.title} · ${parentDates(a)}`:'Ninguna';
// Ronda 42.4: lista plegable con buscador y una opción por fila (como «Ver actividades» de Replicar),
// en lugar del desplegable: hay nombres muy repetidos y las fechas ayudan a distinguirlos (sin calendarios, a pedido del usuario).
export function activityParentField(planning,activity,{hidden=false}={}){
 const count=activityChildren(planning,activity?.id).length,calculated=activeChildren(planning,activity?.id).length;
 const options=parentActivityOptions(planning,activity),current=options.find(a=>a.id===activity?.parentId)||null;
 return parentChoiceField({noun:'actividad',options,current,disabled:!!count,hidden,attributes:calculated?'data-calculated-parent':'',
  footer:count?`<p class="form-text mb-0">Es padre de ${count} actividades; no puede tener padre</p>${calculated?'<p class="form-text mb-0">Se calculan con sus actividades hijas</p>':''}`:''});
}
// R46 (10/12/2026): «padre» pasa a «principal» en los formularios (reemplaza «Actividad padre» y «Calendario padre»).
const parentNouns={actividad:{label:'Actividad principal',none:'Sin actividad principal',nothing:'Ninguna',empty:'Ninguna actividad coincide.'},calendario:{label:'Calendario principal',none:'Sin calendario principal',nothing:'Ninguno',empty:'Ningún calendario coincide.'}};
/** R43.4: la misma lista plegable sirve a actividades y calendarios. options: [{id,title,start,end}] (title = nombre). */
export function parentChoiceField({noun='actividad',options=[],current=null,disabled=false,hidden=false,attributes='',footer=''}){
 const text=parentNouns[noun],off=disabled?'disabled':'';
 const row=(a,checked)=>`<label class="list-group-item d-flex align-items-start gap-2" data-parent-name="${esc(a?a.title:'')}"><input type="radio" class="form-check-input flex-shrink-0" name="parentId" ${off} value="${esc(a?.id||'')}" data-parent-label="${esc(a?parentChoiceLabel(a):text.nothing)}" ${checked?'checked':''}><span>${a?`<span class="d-block">${esc(a.title)}</span><small class="text-body-secondary">${esc(parentDates(a))}</small>`:text.none}</span></label>`;
 return `<div class="mb-3" data-parent-field ${attributes} ${hidden?'hidden':''}><details class="planning-replica-details"><summary><i class="bi bi-chevron-right" aria-hidden="true"></i><span class="text-nowrap flex-shrink-0">${text.label}:</span><span class="text-body-secondary text-truncate" data-parent-current>${esc(current?parentChoiceLabel(current):text.nothing)}</span></summary><div class="d-flex flex-column border rounded bg-body mt-2"><label class="planning-search planning-replica-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-parent-search placeholder="Buscar ${text.label.toLowerCase()}" aria-label="Buscar ${text.label.toLowerCase()}" ${off}></label><div class="list-group list-group-flush overflow-auto planning-parent-list" role="radiogroup" aria-label="${text.label}">${row(null,!current)}${options.map(a=>row(a,a===current)).join('')}</div><p class="small text-body-secondary px-3 py-2 mb-0" data-parent-empty hidden>${text.empty}</p></div></details>${footer}</div>`;
}
/** Filtra las filas por nombre; «Sin actividad padre» y la elegida quedan siempre a la vista. */
export function filterParentRows(field,query){
 const key=activityNameKey(query),rows=[...field.querySelectorAll('[data-parent-name]')];
 rows.forEach(row=>{const input=row.querySelector('input');row.hidden=!!key&&!!input.value&&!input.checked&&!activityNameKey(row.dataset.parentName).includes(key);});
 field.querySelector('[data-parent-empty]').hidden=!key||rows.some(row=>!row.hidden&&row.querySelector('input').value);
}

export function activityDefaults(planning,ui){
 const calendars=selectedCalendars(planning,ui);
 return {day:ui.selectedDay||calendars.map(c=>c.start).sort()[0]||(ui.timeScope==='dates'?ui.dateFrom:null)||`${ui.year}-01-01`,calendarIds:calendars.map(c=>c.id),responsibleAreaId:ui.editOwnAreaOnly?ui.ownAreaId||'':'',collaboratorAreaIds:[],responsiblePersonId:''};
}
export function outsideCalendars(planning,activity){
 return planning.calendars.filter(c=>!c.deletedAt&&activity.calendarIds.includes(c.id)&&(activity.start<c.start||activity.end>c.end));
}
export function hiddenActivityReason(planning,ui,activity){
 const query=queryOptions(ui),range=queryRange(planning,query);
 if(!range||activity.end<range.start||activity.start>range.end)return 'las fechas de la consulta';
 if(selectedCalendarIds(ui).length&&!visibleActivities(planning,{scope:'calendar',calendarIds:selectedCalendarIds(ui),role:'administrativo'}).some(a=>a.id===activity.id))return 'los calendarios seleccionados';
 if(ui.visibleMonth!=='all'&&(activity.start.slice(0,7)>ui.visibleMonth||activity.end.slice(0,7)<ui.visibleMonth))return 'el mes seleccionado';
 if(!visibleActivities(planning,query).some(a=>a.id===activity.id))return 'los filtros seleccionados';
 return '';
}
