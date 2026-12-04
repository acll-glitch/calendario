import {escapeHtml as esc} from '../../utils/dom.js';
import {createDependencyModal,dependencyLabel,dependencyNoticeSummary} from './dependencyModal.js';
export {dependencyLabel} from './dependencyModal.js';

/** Interacciones administrativas del Gantt; las escrituras las realiza el servicio. */
export function createDependencyControls({element,store,eventBus,actions={}}){
 const marked=new Set();let busy=false;
 const enabled=()=>store.getState().ui.accessMode==='admin'&&store.getState().ui.canEditActivities!==false&&!!store.getState().ui.planningRange;
 const catalog=()=>store.getState().ui.dependencyCatalog||[];
 const activities=()=>store.getState().calendars.flatMap(c=>c.activities);
 const modal=createDependencyModal({catalog,eventBus,actions});
 function updateSelection(){
  element.querySelectorAll('[data-chain-action]').forEach(b=>b.disabled=busy||marked.size<2);
  const count=element.querySelector('[data-marked-count]');if(count){count.textContent=`${marked.size} marcadas`;count.hidden=marked.size===0;}
 }
 async function link(unlink){
  if(busy)return;busy=true;updateSelection();
  element.querySelector('[data-chain-error]').hidden=true;
  try{await actions.linkActivities([...marked],{unlink});marked.clear();element.querySelectorAll('[data-dependency-mark]').forEach(c=>c.checked=false);}
  catch(err){const target=element.querySelector('[data-chain-error]');if(target){target.textContent=err.message;target.hidden=false;}}
  finally{busy=false;updateSelection();}
 }
 return {
  cell(a){
   if(a.editable===false)return `<span class="isur-gantt-predecessors">${esc(a.predecessorNumbers||'—')}</span>`;
   return `<span class="isur-gantt-predecessors" data-dependency-control data-predecessor-cell="${esc(a.id)}" role="group" tabindex="0" aria-label="Editar predecesoras de ${esc(a.title)}" title="Editar predecesoras">${(a.predecessors||[]).map(p=>`<button type="button" class="gantt-predecessor-id" data-predecessor-modal-open title="${esc(dependencyLabel(p))}" aria-label="Predecesora ${esc(p.activityNumber)}">${esc(p.activityNumber)}</button>`).join(' ')}${!a.predecessors?.length?'<span class="gantt-empty-predecessors">—</span>':''}</span>`;
  },
  number(a,n){if(a.editable===false)return `<span class="isur-gantt-num">${String(n+1).padStart(2,'0')}</span>`;return `<span class="isur-gantt-num gantt-selectable-number" data-dependency-control><input type="checkbox" data-dependency-mark="${esc(a.id)}" aria-label="Marcar actividad ${esc(a.activityNumber)} · ${esc(a.title)}" ${marked.has(a.id)?'checked':''}><span>${String(n+1).padStart(2,'0')}</span></span>`;},
  toolbar(){
   if(!enabled())return '';
   const all=activities().flatMap(a=>a.dependencyNotices||[]);
   return `<div class="d-flex align-items-center gap-1 flex-wrap" data-dependency-control><button type="button" class="btn btn-sm btn-outline-secondary" data-chain-action="link" ${busy||marked.size<2?'disabled':''}><i class="bi bi-link-45deg" aria-hidden="true"></i> Vincular</button><button type="button" class="btn btn-sm btn-outline-secondary" data-chain-action="unlink" ${busy||marked.size<2?'disabled':''}>Desvincular</button><small class="text-body-secondary ms-1" data-marked-count ${marked.size?'':'hidden'}>${marked.size} marcadas</small>${all.length?`<button type="button" class="btn btn-sm btn-outline-warning" data-dependency-notices><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ${dependencyNoticeSummary(all.length)}</button>`:''}<div class="text-danger small" role="alert" data-chain-error hidden></div></div>`;
  },
  onRender(){if(!enabled()||store.getState().ui.view!=='gantt')modal.close(false);for(const id of marked)if(!catalog().some(a=>a.id===id&&!a.deletedAt)&&activities().some(a=>a.id===id&&a.editable!==false))marked.delete(id);},
  mount(signal){
   element.addEventListener('click',e=>{
    if(!enabled()||!e.target.closest('[data-dependency-control]'))return;
    e.stopImmediatePropagation();
    if(e.target.closest('[data-dependency-notices]')){modal.notices(activities());return;}
    const cell=e.target.closest('[data-predecessor-cell]');if(cell){const a=activities().find(a=>a.id===cell.dataset.predecessorCell);if(a)modal.open(a);return;}
    const chain=e.target.closest('[data-chain-action]');if(chain)void link(chain.dataset.chainAction==='unlink');
   },{signal});
   element.addEventListener('change',e=>{if(enabled()&&e.target.matches('[data-dependency-mark]')){e.target.checked?marked.add(e.target.dataset.dependencyMark):marked.delete(e.target.dataset.dependencyMark);updateSelection();e.stopPropagation();}},{signal});
   element.addEventListener('keydown',e=>{
    if(!enabled()||!e.target.closest('[data-dependency-control]'))return;
    const cell=e.target.closest('[data-predecessor-cell]');
    if(cell&&e.target===cell&&(e.key==='Enter'||e.key===' ')){e.preventDefault();const a=activities().find(a=>a.id===cell.dataset.predecessorCell);if(a)modal.open(a);}
    e.stopImmediatePropagation();
   },{signal});
   element.addEventListener('dblclick',e=>{if(e.target.closest('[data-dependency-control]'))e.stopImmediatePropagation();},{signal});
  },
  destroy(){modal.close(false);}
 };
}
