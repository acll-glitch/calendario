import {escapeHtml} from '../utils/dom.js';
import {visibleVocabulary,directionOptionLabel} from './presentation.js';
import {institutionalArea} from './institutionalArea.js';
import {matchingGroups,filterText} from './filterSelection.js';

export const organizationGroups=planning=>planning.directions.map(direction=>({id:direction.id,name:visibleVocabulary(directionOptionLabel(direction)),areas:planning.areas.filter(area=>area.directionId===direction.id&&area.id!==institutionalArea(planning)?.id).map(area=>({...area,name:visibleVocabulary(area.name)}))}));
export function directionSelection(areas,ids=[]){
 const count=areas.filter(area=>ids.includes(area.id)).length;
 return {checked:count>0&&count===areas.length,indeterminate:count>0&&count<areas.length};
}
export function organizationTree(planning,ui,expanded=new Set(),search=''){
 const ids=ui.organizationAreaIds||[],esc=escapeHtml,area=institutionalArea(planning),query=filterText(search);
 return `<div class="planning-organization-tree" aria-label="Por organización">${area&&filterText(area.name).includes(query)?`<div class="planning-time-row"><span class="planning-tree-spacer" aria-hidden="true"></span><label title="Institucional"><input type="checkbox" data-organization-area value="${esc(area.id)}" ${ids.includes(area.id)?'checked':''}><span>Institucional</span></label></div>`:''}${matchingGroups(organizationGroups(planning),search,'areas').map((direction,index)=>{
  const open=!!search.trim()||expanded.has(direction.id),id=`planning-organization-${index}`,selected=directionSelection(direction.areas,ids);
  return `<div><div class="planning-time-row"><button type="button" data-organization-toggle="${esc(direction.id)}" aria-expanded="${open}" aria-controls="${id}" aria-label="${open?'Plegar':'Desplegar'} ${esc(direction.name)}"><i class="bi bi-caret-${open?'down':'right'}-fill" aria-hidden="true"></i></button><label title="${esc(direction.name)}"><input type="checkbox" data-organization-direction value="${esc(direction.id)}" ${selected.checked?'checked':''} ${selected.indeterminate?'data-indeterminate aria-checked="mixed"':''} ${direction.areas.length?'':'disabled'}><span class="planning-organization-name">${esc(direction.name)}</span></label><span class="planning-tree-count">${direction.areas.length}</span></div><div id="${id}" class="planning-time-children" ${open?'':'hidden'}>${direction.areas.map(area=>`<label class="planning-calendar-option" title="${esc(area.name)}"><input type="checkbox" data-organization-area value="${esc(area.id)}" ${ids.includes(area.id)?'checked':''}><span class="planning-organization-name">${esc(area.name)}</span></label>`).join('')}</div></div>`;
 }).join('')}</div>`;
}
