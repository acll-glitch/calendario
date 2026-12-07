import {escapeHtml as esc} from '../../utils/dom.js';
import {createDependencyModal,dependencyNoticeSummary} from './dependencyModal.js';
export {dependencyLabel} from './dependencyModal.js';
export const dependencySelectionIds=edge=>edge?[edge.predecessorId,edge.dependentId]:[];
/** Las decisiones son explícitas; seleccionar o salir nunca modifica actividades. */
export function createDependencyControls({element,store,eventBus,actions={}}){
 const marked=new Set();let busy=false;
 const enabled=()=>store.getState().ui.accessMode==='admin'&&store.getState().ui.canEditActivities!==false&&!!store.getState().ui.planningRange;
 const catalog=()=>store.getState().ui.dependencyCatalog||[],activities=()=>store.getState().calendars.flatMap(c=>c.activities);
 const modal=createDependencyModal({catalog,eventBus,actions});
 const selected=()=>store.getState().ui.ganttDependency;
 function select(edge){if(edge)element?.querySelectorAll('[data-dependency-edge]').forEach(g=>{if(g.dataset.predecessor===edge.predecessorId&&g.dataset.dependent===edge.dependentId)g.removeAttribute('data-actions-dismissed');});if(edge||selected())store.dispatch({type:'ui/ganttDependency',payload:edge});updateSelection();}
 function updateSelection(){
  element?.querySelectorAll('[data-chain-action]').forEach(b=>b.disabled=busy||(b.dataset.chainAction==='unlink'&&selected()?false:marked.size<2));
  const count=element?.querySelector('[data-marked-count]');if(count){count.textContent=`${marked.size} marcadas`;count.hidden=marked.size===0;}
  element?.querySelectorAll('[data-dependency-edge]').forEach(g=>g.classList.toggle('gantt-edge-selected',!!selected()&&g.dataset.predecessor===selected().predecessorId&&g.dataset.dependent===selected().dependentId));
 }
 async function run(action){
  if(busy)return;busy=true;updateSelection();const error=element.querySelector('[data-chain-error]');if(error)error.hidden=true;
  try{await action();}
  catch(err){if(error?.isConnected){error.textContent=err.message;error.hidden=false;}}
  finally{busy=false;updateSelection();}
 }
 async function link(unlink){
  const edge=selected();
  await run(async()=>{if(unlink&&edge){await actions.unlinkDependency(edge.dependentId,edge.predecessorId);select(null);}else{await actions.linkActivities([...marked],{unlink});marked.clear();element.querySelectorAll('[data-dependency-mark]').forEach(c=>c.checked=false);}});
 }
 return {
  number(a,n){if(a.editable===false)return `<span class="isur-gantt-num">${String(n+1).padStart(2,'0')}</span>`;return `<span class="isur-gantt-num gantt-selectable-number" data-dependency-control><input type="checkbox" data-dependency-mark="${esc(a.id)}" aria-label="Marcar actividad ${esc(a.activityNumber)} · ${esc(a.title)}" ${marked.has(a.id)?'checked':''}><span>${String(n+1).padStart(2,'0')}</span></span>`;},
  toolbar(){
   if(!enabled())return '';
   const all=activities().flatMap(a=>a.dependencyNotices||[]);
   return `<div class="d-flex align-items-center gap-1 flex-wrap" data-dependency-control><button type="button" class="btn btn-sm btn-outline-secondary" data-chain-action="link" ${busy||marked.size<2?'disabled':''}><i class="bi bi-link-45deg" aria-hidden="true"></i> Vincular</button><button type="button" class="btn btn-sm btn-outline-secondary" data-chain-action="unlink" ${busy||!selected()&&marked.size<2?'disabled':''}>Desvincular</button><small class="text-body-secondary ms-1" data-marked-count ${marked.size?'':'hidden'}>${marked.size} marcadas</small>${all.length?`<button type="button" class="btn btn-sm btn-outline-warning" data-dependency-notices><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ${dependencyNoticeSummary(all.length)}</button>`:''}<div class="text-danger small" role="alert" data-chain-error hidden></div></div>`;
  },
  updateSelection,
  onRender(){if(!enabled()||store.getState().ui.view!=='gantt'){modal.close(false);select(null);}for(const id of marked)if(!catalog().some(a=>a.id===id&&!a.deletedAt)||!activities().some(a=>a.id===id&&a.editable!==false))marked.delete(id);const edge=selected();if(edge&&!activities().some(a=>a.id===edge.dependentId&&a.editable!==false&&(a.predecessorIds||[]).includes(edge.predecessorId)))select(null);},
  mount(signal){
   element.addEventListener('click',e=>{
    if(!enabled()||!e.target.closest('[data-dependency-control]'))return;
    e.stopImmediatePropagation();
    const edge=e.target.closest('[data-dependency-edge]');
    if(edge){const pair={predecessorId:edge.dataset.predecessor,dependentId:edge.dataset.dependent},decision=e.target.closest('[data-edge-decision]');select(pair);if(decision)void run(()=>decision.dataset.edgeDecision==='accept'?actions.acceptDependencyOverlap(pair.dependentId,pair.predecessorId):actions.moveSuccessors(pair.dependentId));return;}
    if(e.target.closest('[data-dependency-notices]')){modal.notices(activities());return;}
    const chain=e.target.closest('[data-chain-action]');if(chain)void link(chain.dataset.chainAction==='unlink');
   },{signal});
   element.addEventListener('change',e=>{if(enabled()&&e.target.matches('[data-dependency-mark]')){e.target.checked?marked.add(e.target.dataset.dependencyMark):marked.delete(e.target.dataset.dependencyMark);updateSelection();e.stopPropagation();}},{signal});
   element.addEventListener('keydown',e=>{const edge=e.target.closest('[data-dependency-edge][tabindex]');if(edge&&e.target===edge&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopImmediatePropagation();select({predecessorId:edge.dataset.predecessor,dependentId:edge.dataset.dependent});}},{signal});
   element.addEventListener('dblclick',e=>{if(e.target.closest('[data-dependency-control]'))e.stopImmediatePropagation();},{signal});
   document.addEventListener('keydown',e=>{if(e.key!=='Escape'||modal.isOpen()||document.querySelector('[data-filter-layer].show,[role="alertdialog"]')||element.querySelector('[data-gantt-popup],[data-gantt-options][open]'))return;if(selected()||element.querySelector('[data-dependency-edge]:hover,[data-dependency-edge]:focus-within')){e.preventDefault();e.stopImmediatePropagation();select(null);element.querySelectorAll('[data-dependency-edge]').forEach(g=>g.setAttribute('data-actions-dismissed',''));}},{capture:true,signal});
   document.addEventListener('click',e=>{if(!e.target.closest('[data-dependency-edge],[data-chain-action],[data-dependency-mark]')){select(null);element.querySelectorAll('[data-dependency-edge]').forEach(g=>g.setAttribute('data-actions-dismissed',''));}},{signal});
   for(const type of ['pointerover','focusin'])element.addEventListener(type,e=>{const edge=e.target.closest('[data-dependency-edge]');if(edge&&!edge.contains(e.relatedTarget))edge.removeAttribute('data-actions-dismissed');},{signal});
  },
  destroy(){modal.close(false);}
 };
}
