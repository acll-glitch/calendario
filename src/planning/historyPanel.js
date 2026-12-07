import {escapeHtml} from '../utils/dom.js';
import {formatDate} from '../utils/dates.js';
import {visibleVocabulary} from './presentation.js';
import {entityLabels,historyAction,historyOperationKey,historyOperationLabel,historyActions,historyDescription} from './history.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
const options=(values,selected)=>values.map(([value,label])=>`<option value="${escapeHtml(value)}" ${value===selected?'selected':''}>${esc(label)}</option>`).join('');
export function historyFilters(planning,{calendarId=null,operation=null,activityId=null,search='',entries=planning.history}={}){
 const calendars=(planning.calendars||[]).map(c=>[c.id,c.name+(c.deletedAt?' (retirado)':'')]);
 // Conserva en la consulta los calendarios que solo aparecen en constancias antiguas.
 for(const e of planning.history.filter(e=>e.entityType==='calendar'))if(!calendars.some(([id])=>id===e.entityId))calendars.push([e.entityId,`${e.entityName||e.after?.name||e.before?.name||e.entityId} (histórico)`]);
 const present=new Set(entries.filter(e=>e.entityType!=='period').map(e=>historyOperationKey(e.operation)));
 const operations=Object.keys(historyActions).filter(key=>present.has(key));
 return `<label class="planning-search mb-2"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-history-search value="${escapeHtml(search)}" placeholder="Buscar en Historial" aria-label="Buscar en Historial"></label>${activityId?'<div class="d-flex align-items-center justify-content-between gap-2 mb-2"><h3 class="planning-almanac-heading m-0">Historial de actividad</h3><button type="button" class="btn btn-sm btn-link p-0" data-history-all>Ver todo</button></div>':''}<div class="d-flex flex-column gap-2 mb-2"><label class="planning-form-field"><span>Calendario</span><select class="form-select form-select-sm" data-history-calendar-filter>${options([['','Todos los calendarios'],...calendars],calendarId||'')}</select></label><label class="planning-form-field"><span>Acción</span><select class="form-select form-select-sm" data-history-operation>${options([['','Todos los cambios'],...operations.map(op=>[op,historyOperationLabel(op).charAt(0).toUpperCase()+historyOperationLabel(op).slice(1)])],operation?historyOperationKey(operation):'')}</select></label></div>`;
}
function dateChanges(entry){
 if(!entry.before||!entry.after||entry.batch)return '';
 return ['start','end'].filter(key=>entry.before[key]&&entry.after[key]&&entry.before[key]!==entry.after[key]).map(key=>`<small class="d-block">${key==='start'?'Inicio':'Fin'}: <del>${esc(formatDate(entry.before[key]))}</del> → ${esc(formatDate(entry.after[key]))}</small>`).join('');
}
export function historyContent(entries,{search=''}={}){
 entries=entries.filter(entry=>entry.entityType!=='period');
 if(!entries.length)return search.trim()?'<p>No hay cambios con esta búsqueda.</p>':'<p>No hay cambios registrados para esta consulta.</p>';
 return entries.map(entry=>{
  const date=entry.at&&Number.isFinite(Date.parse(entry.at))?new Date(entry.at).toLocaleString('es-PE'):'Fecha sin registro';
  return `<article class="planning-history-entry d-flex align-items-start gap-2"><div class="flex-grow-1 isur-min-w-0"><small>${esc(date)}</small><p>${esc(historyAction(entry))} · ${esc(entry.entityLabel||entityLabels[entry.entityType]||entry.entityType)}</p><div>${entry.entityType==='almanac'?escapeHtml(entry.entityName):esc(entry.entityName)}</div>${dateChanges(entry)}${entry.calendarAreaChange?`<small class="d-block">${esc(entry.calendarAreaChange)}</small>`:''}${entry.parentChange?`<small class="d-block">${escapeHtml(entry.parentChange)}</small>`:''}${historyDescription(entry)?`<p>${esc(historyDescription(entry))}</p>`:''}${entry.activityChanges?.length?`<small class="d-block">${entry.activityChanges.length} actividades afectadas</small>`:''}${(entry.areaChanges||[]).map(text=>`<small class="d-block">${esc(text)}</small>`).join('')}${entry.sourceCalendarName?`<small class="d-block">Origen de réplica: ${esc(entry.sourceCalendarName)}</small>`:''}<small class="d-block" data-history-author>por ${escapeHtml(entry.actorLabel||'—')}</small><small class="d-block" data-history-calendar>Calendarios: ${esc(entry.calendarNames?.join(', ')||'—')}</small></div></article>`;
 }).join('');
}
