import {visibleVocabulary} from './presentation.js';

const definitions=[['areas','people','Áreas responsables'],['calendars','calendar3','Calendarios'],['predecessors','diagram-3','Predecesoras']];
const views=new WeakMap();
const shortList=(names,empty)=>names.length?`${visibleVocabulary(names[0])}${names.length>1?` y ${names.length-1} más`:''}`:empty;
export function activityTileSummaries(selection,planning){
 const names=(ids,items,key)=>ids.map(id=>items.find(item=>item.id===id)?.[key]).filter(Boolean);
 return {
  areas:{count:selection.areaIds.length,summary:shortList(names(selection.areaIds,planning.areas,'name'),'Ninguna')},
  calendars:{count:selection.calendarIds.length,summary:shortList(names(selection.calendarIds,planning.calendars,'name'),'Ninguno')},
  predecessors:{count:selection.predecessorIds.length,summary:shortList(names(selection.predecessorIds,planning.activities,'title'),'Ninguna')},
 };
}
export function updateActivityTiles(form,planning){
 if(!form?.querySelector('[data-activity-tile]'))return;
 const checked=name=>[...form.querySelectorAll(`[name="${name}"]:checked`)].map(input=>input.value);
 const summaries=activityTileSummaries({areaIds:checked('areaIds'),calendarIds:checked('calendarIds'),predecessorIds:[...form.querySelectorAll('[name="predecessorIds"]')].map(input=>input.value)},planning);
 for(const [key,value] of Object.entries(summaries)){
  const tile=form.querySelector(`[data-activity-tile="${key}"]`);
  tile.querySelector('[data-tile-count]').textContent=value.count;
  tile.querySelector('[data-tile-summary]').textContent=value.summary;
 }
}
export function openActivityTile(form,key){
 const view=views.get(form);if(!view)return;
 if(!key){closeActivityTile(form);return;}
 clearTimeout(view.timer);view.panel.classList.remove('is-closing');view.panel.hidden=false;
 view.trigger=form.querySelector(`[data-activity-tile="${key}"]`);
 view.panel.querySelector('[data-activity-panel-title]').textContent=definitions.find(([id])=>id===key)[2];
 for(const [element] of view.background)element.inert=true;
 view.dialog.setAttribute('aria-modal','false');
 form.querySelectorAll('[data-activity-tile]').forEach(tile=>{
  const open=tile.dataset.activityTile===key;
  tile.setAttribute('aria-expanded',String(open));
  form.querySelector(`#${tile.getAttribute('aria-controls')}`).hidden=!open;
 });
 view.panel.querySelector('[data-activity-panel-back]').focus({preventScroll:true});
}
export function closeActivityTile(form,{immediate=false,restoreFocus=true}={}){
 const view=views.get(form);if(!view||view.panel.hidden)return false;
 clearTimeout(view.timer);
 form.querySelectorAll('[data-activity-tile]').forEach(tile=>tile.setAttribute('aria-expanded','false'));
 const finish=()=>{
  clearTimeout(view.timer);view.panel.hidden=true;view.panel.classList.remove('is-closing');
  form.querySelectorAll('[data-activity-section]').forEach(section=>section.hidden=true);
  for(const [element,inert] of view.background)element.inert=inert;
  if(view.modal===null)view.dialog.removeAttribute('aria-modal');else view.dialog.setAttribute('aria-modal',view.modal);
  if(restoreFocus&&view.trigger?.isConnected)view.trigger.focus({preventScroll:true});
 };
 if(immediate||form.ownerDocument.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches)finish();
 else{view.panel.classList.add('is-closing');view.timer=setTimeout(finish,210);}
 return true;
}
export function showActivityTileError(form,key,message){
 const section=form?.querySelector(`[data-activity-section="${key}"]`);if(!section)return false;
 openActivityTile(form,key);const error=section.querySelector('[data-tile-error]');error.textContent=message;error.hidden=false;error.tabIndex=-1;error.focus({preventScroll:true});section.parentElement.scrollTop=section.scrollHeight;return true;
}
export function activityErrorSection(message){
 if(/predecesor|dependencia|ciclo|sí misma/iu.test(message))return 'predecessors';
 if(/área|responsab|institucional/iu.test(message))return 'areas';
 if(/calendario/iu.test(message))return 'calendars';
 return null;
}
export function mountActivityTiles(form,planning){
 const sections=[form.querySelector('[data-responsibility-areas]'),form.querySelector('[data-calendar-choices]'),form.querySelector('[data-dependency-tags]')?.closest('fieldset')];
 const row=form.ownerDocument.createElement('div');row.className='planning-activity-tiles';
 const content=form.ownerDocument.createElement('section');content.className='planning-activity-selection-panel';content.dataset.activitySelectionPanel='';content.hidden=true;content.setAttribute('role','dialog');content.setAttribute('aria-modal','true');content.setAttribute('aria-labelledby','planning-activity-panel-title');
 content.innerHTML='<header><button type="button" data-activity-panel-back aria-label="Volver al formulario"><i class="bi bi-arrow-left" aria-hidden="true"></i></button><h2 id="planning-activity-panel-title" data-activity-panel-title></h2></header><div class="planning-activity-panel-body"></div><footer><button type="button" class="btn btn-primary" data-activity-panel-done>Listo</button></footer>';
 sections[0].before(row);form.append(content);
 definitions.forEach(([key,icon,title],index)=>{
  const section=sections[index];if(!section)return;
  const id=`planning-activity-section-${key}`,button=form.ownerDocument.createElement('button');
  button.type='button';button.className='planning-activity-tile';button.dataset.activityTile=key;button.id=`planning-activity-tile-${key}`;
  button.setAttribute('aria-expanded','false');button.setAttribute('aria-controls',id);
  button.innerHTML=`<i class="bi bi-${icon}" aria-hidden="true"></i><span class="planning-tile-title">${title}</span><strong data-tile-count></strong><span data-tile-summary></span>`;
  row.append(button);section.id=id;section.dataset.activitySection=key;section.setAttribute('aria-labelledby',button.id);section.hidden=true;
  const error=form.ownerDocument.createElement('p');error.className='alert alert-danger planning-tile-error';error.dataset.tileError='';error.setAttribute('role','alert');error.hidden=true;section.append(error);content.querySelector('.planning-activity-panel-body').append(section);
 });
 const dialog=form.closest('.planning-dialog');
 const background=[...form.children].filter(element=>element!==content).concat([...dialog.children].filter(element=>!element.contains(form))).map(element=>[element,element.inert]);
 views.set(form,{panel:content,dialog,background,modal:dialog.getAttribute('aria-modal'),trigger:null,timer:null});
 content.addEventListener('click',event=>{if(event.target.closest('[data-activity-panel-back],[data-activity-panel-done]'))closeActivityTile(form);});
 content.addEventListener('keydown',event=>{
  if(event.key==='Enter'&&event.target.matches('input'))event.preventDefault();
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeActivityTile(form);}
  if(event.key==='Tab'){
   const nodes=[...content.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),[tabindex="0"]')].filter(node=>node.getClientRects().length&&!node.closest('[hidden]'));
   const first=nodes[0],last=nodes.at(-1),active=form.ownerDocument.activeElement;
   if(event.shiftKey&&active===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&active===last){event.preventDefault();first?.focus();}
  }
 });
 updateActivityTiles(form,planning);
}
