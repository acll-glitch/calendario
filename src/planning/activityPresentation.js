import {escapeHtml as esc} from '../utils/dom.js';
import {visibleVocabulary,directionOptionLabel} from './presentation.js';
import {institutionalArea} from './institutionalArea.js';

export function areaOptionMarkup(area,planning,assigned=[]){
 const institutional=area.id===institutionalArea(planning)?.id,name=institutional?'Institucional':visibleVocabulary(area.name),direction=institutional?'':visibleVocabulary(directionOptionLabel(planning.directions.find(d=>d.id===area.directionId)));
 return `<label class="planning-area-option" data-area-name="${esc(name)}"><input type="radio" name="responsibleAreaId" value="${esc(area.id)}" ${assigned.includes(area.id)?'checked':''}> ${esc(name)}${direction?` <small>(${esc(direction)})</small>`:''}</label>`;
}
export function occurrenceCopyMarkup({title,dates,status,administrative=false,collaborates=false}){
 return `<span class="planning-occurrence-copy"><strong title="${esc(visibleVocabulary(title))}">${esc(visibleVocabulary(title))}</strong><span class="planning-occurrence-meta"><small class="planning-occurrence-dates" title="${esc(dates)}">${esc(dates)}</small><span class="planning-occurrence-badges"><span class="badge ${esc(status.className)}">${esc(status.label)}</span>${collaborates?collaborationBadge:''}${administrative?'<span class="badge text-bg-secondary">Administrativa</span>':''}</span></span></span>`;
}

export const collaborationBadge='<span class="badge rounded-pill bg-secondary-subtle text-secondary-emphasis" title="Área colaboradora, no responsable">Colabora</span>';
