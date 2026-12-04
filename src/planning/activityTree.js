import {activityNameKey} from './domain.js';
import {groupDisplayActivities} from './displayGroups.js';
import {categorySelection,selectedNames} from './nameSelection.js';
import {formatDate} from '../utils/dates.js';
import {escapeHtml} from '../utils/dom.js';
import {visibleVocabulary} from './presentation.js';
const esc=escapeHtml;
const text=value=>escapeHtml(visibleVocabulary(value));
const dates=a=>formatDate(a.start)+(a.start===a.end?'':' – '+formatDate(a.end));
const numericDate=date=>date.split('-').reverse().join('/');
const treeSlides=new WeakMap();
// Ronda 23: la cantidad va en una línea pequeña bajo el nombre (como en el panel Categorías);
// reemplaza la píldora junto al nombre, que le quitaba ancho y lo recortaba.
const countLine=(n,one,many)=>`<small class="text-body-secondary" data-tree-count>${n===1?`1 ${one}`:`${n} ${many}`}</small>`;
const labelBlock=(label,count)=>`<span class="d-flex flex-column overflow-hidden text-start"><span class="planning-tree-label" title="${text(label)}">${text(label)}</span>${count}</span>`;
const expander=(key,id,open,label)=>`<button type="button" class="planning-tree-expander" data-tree-toggle="${esc(key)}" aria-expanded="${open}" aria-controls="${esc(id)}" aria-label="${open?'Plegar':'Desplegar'} ${text(label)}"><i class="bi bi-chevron-${open?'down':'right'}" aria-hidden="true"></i></button>`;

export function activityTreeGroups(activities,categories,search=''){
 const query=activityNameKey(search),byCategory=new Map();
 for(const activity of groupDisplayActivities(activities)){
  const categoryId=activity.category??'sin_clasificar',category=categories[categoryId]||{label:activity.category===null?'Sin clasificar':'Categoría',color:'#607080'};
  if(!byCategory.has(categoryId))byCategory.set(categoryId,{id:categoryId,...category,names:new Map()});
  const group=byCategory.get(categoryId),key=activityNameKey(activity.title);
  if(!group.names.has(key))group.names.set(key,{key,title:activity.title,activities:[]});
  group.names.get(key).activities.push(activity);
 }
 return [...byCategory.values()].map(category=>{
  const categoryMatch=query&&activityNameKey(category.label).includes(query);
  const names=[...category.names.values()].sort((a,b)=>a.title.localeCompare(b.title,'es')).map(name=>{
   const nameMatch=query&&activityNameKey(name.title).includes(query);
   const matching=name.activities.filter(a=>!query||categoryMatch||nameMatch||activityNameKey(`${dates(a)} ${a.start} ${a.end} ${numericDate(a.start)} ${numericDate(a.end)}`).includes(query)).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||a.id.localeCompare(b.id));
   return {...name,activities:matching};
  }).filter(name=>name.activities.length);
  return {...category,names,count:names.reduce((sum,n)=>sum+n.activities.length,0)};
 }).filter(category=>category.names.length).sort((a,b)=>a.label.localeCompare(b.label,'es'));
}

export function activityTreeMarkup({activities,categories,ui,expanded=new Set(),collapsed=new Set(),search='',renderOccurrence,admin=false,canEdit=()=>admin,canRename=activities=>activities.every(canEdit)}){
 const groups=activityTreeGroups(activities,categories,search),selected=selectedNames(activities,ui),searching=!!search.trim();
 if(!groups.length)return '<p class="planning-empty">No hay actividades con esta búsqueda.</p>';
 return `<ul class="planning-activity-tree" aria-label="Actividades por categoría">${groups.map((category,index)=>{
  const key=`category:${category.id}`,id=`planning-tree-category-${index}`,open=searching?!collapsed.has(key):expanded.has(key),state=categorySelection(activities,category.id,selected);
  return `<li class="planning-tree-category" data-tree-node="${esc(key)}"><div class="planning-tree-heading planning-category-heading${open?' is-open':''}">${expander(key,id,open,category.label)}<input type="checkbox" data-category-filter value="${esc(category.id)}" aria-label="Seleccionar categoría ${text(category.label)}" ${state.checked?'checked':''} ${state.indeterminate?'data-indeterminate aria-checked="mixed"':''}><button type="button" class="planning-tree-label-button" data-tree-toggle="${esc(key)}" aria-expanded="${open}" aria-controls="${esc(id)}"><span class="planning-tree-color" style="background:${esc(category.color)}"></span>${labelBlock(category.label,countLine(category.count,'actividad','actividades'))}</button>${admin&&category.active!==false?`<button type="button" data-tree-add-category="${esc(category.id)}" aria-label="Agregar actividad"><i class="bi bi-plus-lg" aria-hidden="true"></i></button>`:''}</div><ul id="${esc(id)}" ${open?'':'hidden'}>${open?category.names.map((name,n)=>{
   const nameKey=`name:${category.id}:${name.key}`,nameId=`${id}-name-${n}`,nameOpen=searching?!collapsed.has(nameKey):expanded.has(nameKey);
   return `<li class="planning-tree-name" data-tree-node="${esc(nameKey)}"><div class="planning-tree-heading planning-name-heading">${expander(nameKey,nameId,nameOpen,name.title)}<input type="checkbox" data-activity-name value="${esc(name.key)}" aria-label="Seleccionar actividad ${text(name.title)}" ${selected.includes(name.key)?'checked':''}><button type="button" class="planning-tree-label-button" data-tree-toggle="${esc(nameKey)}" aria-expanded="${nameOpen}" aria-controls="${esc(nameId)}"><span class="planning-tree-order" aria-hidden="true">${String(n+1).padStart(2,'0')}</span>${labelBlock(name.title,countLine(name.activities.length,'fecha','fechas'))}</button>${admin&&name.activities.some(canEdit)?`<span class="planning-tree-actions"><span class="dropdown planning-parent-more"><button type="button" class="btn btn-sm btn-link text-body-secondary p-0" data-row-more="${esc((name.activities.find(canEdit)||name.activities[0]).id)}" data-bs-toggle="dropdown" data-bs-config='{"popperConfig":{"strategy":"fixed"}}' aria-expanded="false" aria-label="Más acciones"><i class="bi bi-three-dots" aria-hidden="true"></i></button><span class="dropdown-menu dropdown-menu-end"><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-row-menu-action aria-label="Agregar fecha" data-tree-add-date="${esc((name.activities.find(canEdit)||name.activities[0]).id)}"><i class="bi bi-calendar-plus" aria-hidden="true"></i>Agregar fecha</button>${canRename(name.activities)?`<button type="button" class="dropdown-item d-flex align-items-center gap-2" data-row-menu-action aria-label="Renombrar" data-tree-rename="${esc(name.activities[0].id)}"><i class="bi bi-pencil-square" aria-hidden="true"></i>Renombrar</button>`:''}</span></span></span>`:''}</div><ul id="${esc(nameId)}" ${nameOpen?'':'hidden'}>${nameOpen?name.activities.map(a=>`<li class="planning-tree-date">${renderOccurrence(a)}</li>`).join(''):''}</ul></li>`;
  }).join(''):''}</ul></li>`;
 }).join('')}</ul>`;
}

export function toggleActivityTreeNode({expanded,collapsed,key,open,search=''}){
 const nextExpanded=new Set(expanded),nextCollapsed=new Set(collapsed);
 if(search.trim()){
  if(open)nextCollapsed.add(key);else nextCollapsed.delete(key);
 }else if(open)nextExpanded.delete(key);
 else{
  if(key.startsWith('category:'))for(const value of nextExpanded)if(value.startsWith('category:'))nextExpanded.delete(value);
  nextExpanded.add(key);
 }
 return {expanded:nextExpanded,collapsed:nextCollapsed};
}

/** Conserva el contenido que se está cerrando solo durante el deslizamiento, sin foco. */
export function renderActivityTreeTransition(host,render){
 const view=host.ownerDocument.defaultView;
 if(view.matchMedia('(prefers-reduced-motion: reduce)').matches){render();return;}
 const previous=new Map([...host.querySelectorAll('.planning-tree-category')].map(node=>[node.dataset.treeNode,{body:node.lastElementChild,height:node.lastElementChild.getBoundingClientRect().height,open:node.querySelector('[data-tree-toggle]').getAttribute('aria-expanded')==='true'}]));
 render();
 for(const node of host.querySelectorAll('.planning-tree-category')){
  const before=previous.get(node.dataset.treeNode),body=node.lastElementChild,open=node.querySelector('[data-tree-toggle]').getAttribute('aria-expanded')==='true';
  if(open===!!before?.open)continue;
  let target=body,height=body.getBoundingClientRect().height;
  if(!open){
   target=before.body;height=before.height;target.id=body.id;target.inert=true;target.setAttribute('aria-hidden','true');body.replaceWith(target);
  }
  const previousAnimation=treeSlides.get(target);treeSlides.delete(target);previousAnimation?.cancel();
  target.style.overflow='hidden';
  const animation=target.animate([{height:open?'0px':`${height}px`},{height:open?`${height}px`:'0px'}],{duration:200,easing:'ease-out',fill:'both'});
  treeSlides.set(target,animation);
  const finish=()=>{if(treeSlides.get(target)!==animation)return;treeSlides.delete(target);animation.cancel();if(!target.isConnected)return;if(open)target.style.removeProperty('overflow');else target.replaceWith(body);};
  animation.finished.then(finish,finish);
 }
}

/** Lista anidada nativa: Tab recorre controles; flechas actúan sobre el nodo enfocado. */
export function activityTreeKeydown(event){
 const node=event.target.closest('[data-tree-node]');if(!node)return;
 const heading=node.firstElementChild,toggle=event.target.closest('[data-tree-toggle]')||heading.querySelector('[data-tree-toggle]');
 if(!heading.contains(event.target))return;
 const toggleNode=()=>{const host=node.closest('.planning-activity-tree').parentElement,input=event.target.matches('input')?event.target:null;toggle.click();if(input)[...host.querySelectorAll('input')].find(next=>!next.closest('[inert]')&&next.value===input.value&&next.hasAttribute('data-category-filter')===input.hasAttribute('data-category-filter'))?.focus({preventScroll:true});};
 if((event.key==='Enter'||event.key===' ')&&event.target.matches('input[type="checkbox"]')){event.preventDefault();event.target.click();return;}
 if(event.key==='ArrowRight'){event.preventDefault();if(toggle.getAttribute('aria-expanded')==='false')toggleNode();else node.querySelector('ul>li input')?.focus();}
 if(event.key==='ArrowLeft'){event.preventDefault();if(toggle.getAttribute('aria-expanded')==='true')toggleNode();else node.parentElement.closest('[data-tree-node]')?.querySelector('input')?.focus();}
}
