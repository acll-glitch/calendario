import {escapeHtml} from '../utils/dom.js';
import {formatDate} from '../utils/dates.js';
import {visibleVocabulary} from './presentation.js';
import {entityLabels,historyAction} from './history.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
const options=(values,selected)=>values.map(([value,label])=>`<option value="${escapeHtml(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`).join('');
export function historyFilters(planning,{calendarId=null,operation=null,activityId=null}={}){
 const calendars=(planning.calendars||[]).map(c=>[c.id,c.name+(c.deletedAt?' (retirado)':'')]);
 // Un calendario cuya creación se deshizo ya no existe, pero permanece en el historial.
 for(const e of planning.history.filter(e=>e.entityType==='calendar'))if(!calendars.some(([id])=>id===e.entityId))calendars.push([e.entityId,`${e.entityName||e.after?.name||e.before?.name||e.entityId} (histórico)`]);
 const operations=[...new Set(planning.history.map(e=>e.operation).filter(Boolean))].sort();
 return `${activityId?'<div class="d-flex align-items-center justify-content-between gap-2 mb-2"><h3 class="planning-almanac-heading m-0">Historial de actividad</h3><button type="button" class="btn btn-sm btn-link p-0" data-history-all>Ver todo</button></div>':''}<div class="d-flex flex-column gap-2 mb-2"><label class="planning-form-field"><span>Calendario</span><select class="form-select form-select-sm" data-history-calendar-filter>${options([['','Todos los calendarios'],...calendars],calendarId||'')}</select></label><label class="planning-form-field"><span>Tipo de cambio</span><select class="form-select form-select-sm" data-history-operation>${options([['','Todos los cambios'],...operations.map(op=>[op,op.charAt(0).toUpperCase()+op.slice(1)])],operation||'')}</select></label></div>`;
}
function dateChanges(entry){
 if(!entry.before||!entry.after||entry.batch)return '';
 return ['start','end'].filter(key=>entry.before[key]&&entry.after[key]&&entry.before[key]!==entry.after[key]).map(key=>`<small class="d-block">${key==='start'?'Inicio':'Fin'}: <del>${esc(formatDate(entry.before[key]))}</del> → ${esc(formatDate(entry.after[key]))}</small>`).join('');
}
export function historyContent(entries){
 entries=entries.filter(entry=>entry.entityType!=='period');
 if(!entries.length)return '<p>No hay cambios registrados para esta consulta.</p>';
 return entries.map(entry=>{
  const date=entry.at&&Number.isFinite(Date.parse(entry.at))?new Date(entry.at).toLocaleString('es-PE'):'Fecha sin registro';
  return `<article class="planning-history-entry d-flex align-items-start gap-2"><div class="flex-grow-1 isur-min-w-0"><small>${esc(date)}</small><p>${esc(historyAction(entry))} · ${esc(entityLabels[entry.entityType]||entry.entityType)}</p><div>${entry.entityType==='almanac'?escapeHtml(entry.entityName):esc(entry.entityName)}</div>${dateChanges(entry)}${entry.activityChanges?.length?`<small class="d-block">${entry.activityChanges.length} actividades ${entry.operation==='deshacer'?'con categoría recuperada':'pasaron a Sin clasificar'}</small>`:''}${(entry.areaChanges||[]).map(text=>`<small class="d-block">${esc(text)}</small>`).join('')}${entry.sourceCalendarName?`<small class="d-block">Origen de réplica: ${esc(entry.sourceCalendarName)}</small>`:''}<small class="d-block" data-history-author>Autor: ${escapeHtml(entry.actorLabel||'—')}</small><small class="d-block" data-history-calendar>Calendarios: ${esc(entry.calendarNames?.join(', ')||'—')}</small>${!entry.undo.allowed?`<small class="d-block">${esc(entry.undo.message)}</small>`:''}</div><button type="button" class="btn btn-sm btn-outline-secondary planning-history-undo ms-auto p-0 flex-shrink-0" data-undo-change="${esc(entry.id)}" aria-label="Deshacer" ${entry.undo.allowed?'':'disabled'}><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i></button></article>`;
 }).join('');
}
