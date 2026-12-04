import {activityReadOnlyReason} from './permissions.js';
import {escapeHtml as esc} from '../utils/dom.js';
export const isPublicDetail=ui=>ui.page==='public'&&ui.role==='publico';
export const detailHasCancel=()=>false;
export const detailVisibility=(ui,activity)=>ui.page==='public'&&['publico','alumno'].includes(ui.role)?'':`<dt>Visibilidad</dt><dd>${activity.audience==='public'?'Pública':'Administrativa'}</dd>`;
export function detailCalendars(ui,names){
 if(names.length>1)return `<section class="planning-detail-groups" data-detail-calendars><p>Está en ${names.length} calendarios: ${esc(names.join(', '))}</p></section>`;
 return isPublicDetail(ui)||!names.length?'':`<section class="planning-detail-groups" data-detail-calendars><h3>Calendarios:</h3><p>${esc(names.join(', '))}</p></section>`;
}
export function detailPeople(ui,activity,planning){
 if(ui.role!=='administrativo')return '';
 const name=id=>planning.people?.find(person=>person.id===id)?.name||'—';
 return `<dt data-detail-responsible>Persona responsable</dt><dd>${esc(name(activity.responsiblePersonId))}</dd><dt data-detail-collaborators>Personas colaboradoras</dt><dd>${activity.collaboratorPersonIds?.length?esc(activity.collaboratorPersonIds.map(name).join(', ')):'—'}</dd>`;
}

export function detailEditScope(ui,planning,user,activity){const reason=ui.role==='administrativo'?activityReadOnlyReason(planning,user,activity):'';return reason?`<p class="small text-body-secondary" data-activity-readonly>${esc(reason)}</p>`:'';}
