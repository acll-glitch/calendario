import {escapeHtml} from '../utils/dom.js';
import {visibleVocabulary} from './presentation.js';
import {entityLabels,historyAction} from './history.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
export function historyContent(entries){
 entries=entries.filter(entry=>entry.entityType!=='period');
 if(!entries.length)return '<p>No hay cambios registrados para esta consulta.</p>';
 return entries.map(entry=>{
  const date=entry.at&&Number.isFinite(Date.parse(entry.at))?new Date(entry.at).toLocaleString('es-PE'):'Fecha sin registro';
  return `<article class="planning-history-entry d-flex align-items-start gap-2"><div class="flex-grow-1 isur-min-w-0"><small>${esc(date)}</small><p>${esc(historyAction(entry))} · ${esc(entityLabels[entry.entityType]||entry.entityType)}</p><div>${entry.entityType==='almanac'?escapeHtml(entry.entityName):esc(entry.entityName)}</div>${(entry.areaChanges||[]).map(text=>`<small class="d-block">${esc(text)}</small>`).join('')}<small class="d-block" data-history-author>Autor: ${escapeHtml(entry.actorLabel||'—')}</small><small class="d-block" data-history-calendar>Calendarios: ${esc(entry.calendarNames?.join(', ')||'—')}</small>${!entry.undo.allowed?`<small class="d-block">${esc(entry.undo.message)}</small>`:''}</div><button type="button" class="btn btn-sm btn-outline-secondary planning-history-undo ms-auto p-0 flex-shrink-0" data-undo-change="${esc(entry.id)}" aria-label="Deshacer" ${entry.undo.allowed?'':'disabled'}><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i></button></article>`;
 }).join('');
}
