import {activityNameKey} from './domain.js';
import {selectedNames} from './nameSelection.js';
import {activeChildren} from './activityParents.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {visibleVocabulary} from './presentation.js';
const text=value=>esc(visibleVocabulary(value));

/** R39: categorías y procesos reales; nunca nombres repetidos ni fechas como nodos. */
export function activityTreeGroups(activities,categories,search=''){
 const active=activities.filter(a=>!a.deletedAt),planning={activities:active},query=activityNameKey(search),groups=new Map();
 for(const activity of active){
  const id=activity.category??'sin_clasificar',category=categories[id]||{label:id==='sin_clasificar'?'Sin clasificar':'Categoría',color:'#607080'};
  if(!groups.has(id))groups.set(id,{id,...category,activities:[],parents:[]});
  const group=groups.get(id);group.activities.push(activity);
  if(activeChildren(planning,activity.id).length)group.parents.push(activity);
 }
 return [...groups.values()].map(group=>({...group,count:group.activities.length,parents:group.parents.filter(a=>!query||activityNameKey(group.label).includes(query)||activityNameKey(a.title).includes(query)).sort((a,b)=>a.title.localeCompare(b.title,'es')||a.start.localeCompare(b.start))})).filter(group=>!query||activityNameKey(group.label).includes(query)||group.parents.length).sort((a,b)=>a.id==='sin_clasificar'?1:b.id==='sin_clasificar'?-1:a.label.localeCompare(b.label,'es'));
}
export function treeActivitySelected(activity,activities,ui){
 return Array.isArray(ui.activityFilterIds)?ui.activityFilterIds.includes(activity.id):selectedNames(activities,ui).includes(activityNameKey(activity.title));
}
export function treeSelection(activities,ui,members){
 const count=members.filter(a=>treeActivitySelected(a,activities,ui)).length;
 return {checked:!!members.length&&count===members.length,indeterminate:count>0&&count<members.length};
}
function toggleMembers(activities,ui,members,checked){
 const current=Array.isArray(ui.activityFilterIds)?ui.activityFilterIds:activities.filter(a=>treeActivitySelected(a,activities,ui)).map(a=>a.id),ids=members.map(a=>a.id);
 return {activityFilterIds:checked?[...new Set([...current,...ids])]:current.filter(id=>!ids.includes(id)),activityNameFilters:[],categoryFilters:[],unifiedNameSelection:true};
}
export function toggleTreeCategory(activities,ui,id,checked,universe=activities){
 // Preserve the old category checkbox's normalized-name coverage, while storing
 // concrete ids so unchecking one process cannot deselect another by name.
 const names=new Set(activities.filter(a=>(a.category??'sin_clasificar')===id).map(a=>activityNameKey(a.title)));
 return toggleMembers(universe,ui,universe.filter(a=>names.has(activityNameKey(a.title))),checked);
}
export function toggleTreeParent(activities,ui,id,checked,universe=activities){
 return toggleMembers(universe,ui,universe.filter(a=>a.id===id||a.parentId===id),checked);
}
// R39.1: mirrors the category's arrow/checkbox/color columns using Bootstrap only.
const arrowSpace='<span class="btn btn-sm btn-link p-0 invisible flex-shrink-0" aria-hidden="true"><i class="bi bi-chevron-right"></i></span>';
const parentIndent=()=>arrowSpace+'<span class="d-flex align-items-center gap-2 invisible flex-shrink-0" aria-hidden="true"><input class="form-check-input m-0 flex-shrink-0" type="checkbox" disabled tabindex="-1"><svg class="flex-shrink-0" width="10" height="10"></svg></span>';
const selectionAttrs=state=>`${state.checked?'checked':''} ${state.indeterminate?'data-indeterminate aria-checked="mixed"':''}`;
// R46.5 (10/12/2026): la app pide processes:false: el panel muestra solo categorías, sin el nivel de procesos
// (actividades principales), que confundía. La función conserva ese nivel para quien lo pida.
export function activityTreeMarkup({activities,categories,ui={},collapsed=new Set(),search='',processes=true}){
 const groups=activityTreeGroups(activities,categories,search).map(group=>processes?group:{...group,parents:[]});
 if(!groups.length)return '<p class="text-body-secondary small">No hay categorías o procesos con esta búsqueda.</p>';
 return `<ul class="list-unstyled mb-0" data-category-tree aria-label="Categorías y procesos">${groups.map((group,index)=>{
  const key=`category:${group.id}`,id=`category-processes-${index}`,open=!collapsed.has(key),state=treeSelection(activities,ui,group.activities);
  return `<li class="mb-2" data-tree-node="${esc(key)}"><div class="d-flex align-items-center gap-2">${group.parents.length?`<button type="button" class="btn btn-sm btn-link text-body-secondary p-0 flex-shrink-0" data-tree-toggle="${esc(key)}" aria-expanded="${open}" aria-controls="${id}" aria-label="${open?'Plegar':'Desplegar'} ${text(group.label)}"><i class="bi bi-chevron-${open?'down':'right'}" aria-hidden="true"></i></button>`:arrowSpace}<label class="d-flex align-items-center gap-2 flex-grow-1"><input class="form-check-input m-0 flex-shrink-0" type="checkbox" data-category-filter value="${esc(group.id)}" aria-label="Seleccionar categoría ${text(group.label)}" ${selectionAttrs(state)}><svg class="flex-shrink-0" width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="5" fill="${esc(group.color)}"/></svg><span class="d-flex flex-column text-start"><span title="${text(group.label)}">${text(group.label)}</span><small class="text-body-secondary" data-tree-count>${group.count} ${group.count===1?'actividad':'actividades'}</small></span></label></div>${group.parents.length?`<ul class="list-unstyled mt-2" id="${id}" ${open?'':'hidden'}>${group.parents.map(parent=>{
   const members=activities.filter(a=>a.id===parent.id||a.parentId===parent.id),selection=treeSelection(activities,ui,members),childCount=activeChildren({activities},parent.id).length;
   return `<li class="mb-2 d-flex align-items-center gap-2">${parentIndent()}<label class="d-flex align-items-center gap-2"><input class="form-check-input m-0 flex-shrink-0" type="checkbox" data-parent-filter value="${esc(parent.id)}" aria-label="Seleccionar proceso ${text(parent.title)}" ${selectionAttrs(selection)}><span class="d-flex flex-column text-start"><span title="${text(parent.title)}">${text(parent.title)}</span><small class="text-body-secondary" data-tree-count>${childCount} ${childCount===1?'actividad':'actividades'}</small></span></label></li>`;
  }).join('')}</ul>`:''}</li>`;
 }).join('')}</ul>`;
}
export function toggleActivityTreeNode({collapsed=new Set(),key,open}){
 const next=new Set(collapsed);if(open)next.add(key);else next.delete(key);
 return {collapsed:next};
}
/** Flechas sobre la categoría; el foco en las casillas conserva el clic nativo. */
export function activityTreeKeydown(event){
 const node=event.target.closest('[data-tree-node]');if(!node)return;
 const toggle=node.querySelector('[data-tree-toggle]');if(!toggle)return;
 if(event.key==='ArrowRight'){event.preventDefault();if(toggle.getAttribute('aria-expanded')==='false')toggle.click();else node.querySelector('[data-parent-filter]')?.focus();}
 if(event.key==='ArrowLeft'){event.preventDefault();if(event.target.matches('[data-parent-filter]'))node.querySelector('[data-category-filter]')?.focus();else if(toggle.getAttribute('aria-expanded')==='true')toggle.click();}
}
