import {escapeHtml} from '../utils/dom.js';
import {visibleVocabulary} from './presentation.js';
import {entityLabels,historyAction} from './history.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
export function historyContent(entries){
 entries=entries.filter(entry=>entry.entityType!=='period');
 if(!entries.length)return '<p>No hay cambios registrados para esta consulta.</p>';
 return entries.map(entry=>{
  const date=entry.at&&Number.isFinite(Date.parse(entry.at))?new Date(entry.at).toLocaleString('es-PE'):'Fecha sin registro';
  return `<article class="planning-history-entry"><small>${esc(date)}</small><p><b>${esc(historyAction(entry))}</b> · ${esc(entityLabels[entry.entityType]||entry.entityType)}</p><strong>${entry.entityType==='almanac'?escapeHtml(entry.entityName):esc(entry.entityName)}</strong><button type="button" class="btn btn-outline-secondary planning-history-undo" data-undo-change="${esc(entry.id)}" ${entry.undo.allowed?'':'disabled'}>Deshacer</button>${!entry.undo.allowed?`<small>${esc(entry.undo.message)}</small>`:''}</article>`;
 }).join('');
}
