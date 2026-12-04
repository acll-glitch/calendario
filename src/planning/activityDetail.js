import {activityReadOnlyReason} from './permissions.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {activeChildren} from './activityParents.js';
import {canViewActivity} from './access.js';
import {formatDate} from '../utils/dates.js';

export function activityRelationshipSummary(planning,activity,role){
 const children=activeChildren(planning,activity.id).filter(a=>canViewActivity(a,planning,role));
 if(children.length)return `Proceso · ${children.length} actividades`;
 const parent=planning.activities.find(a=>a.id===activity.parentId);
 return canViewActivity(parent,planning,role)?`Parte de: ${parent.title}`:'';
}
export function detailParentage(ui,activity,planning){
 const parent=planning.activities.find(a=>a.id===activity.parentId),children=activeChildren(planning,activity.id).filter(a=>canViewActivity(a,planning,ui.role)).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es'));
 const part=canViewActivity(parent,planning,ui.role)?`<p class="small" data-detail-parent>Parte de: <button type="button" class="btn btn-link btn-sm p-0 align-baseline" data-detail="${esc(parent.id)}">${esc(parent.title)}</button></p>`:'';
 if(!children.length)return part;
 return part+`<section class="mb-3" data-detail-children><p class="small text-body-secondary">Fechas calculadas con sus ${children.length} actividades</p><ul class="list-group list-group-flush">${children.map(a=>`<li class="list-group-item px-0"><button type="button" class="btn btn-link btn-sm p-0 text-start" data-detail="${esc(a.id)}">${esc(a.title)}</button><small class="d-block text-body-secondary">${esc(planning.areas.find(area=>area.id===a.responsibleAreaId)?.name||'')} · ${esc(formatDate(a.start))}${a.start===a.end?'':' – '+esc(formatDate(a.end))}</small></li>`).join('')}</ul></section>`;
}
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
