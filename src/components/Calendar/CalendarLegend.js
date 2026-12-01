import {appearanceStyle,appearanceFrom} from '../../domain/eventAppearance.js';
import {selectVisibleActivities,sameItems} from '../../state/selectors.js';
import {escapeHtml as html} from '../../utils/dom.js';
import {activityCategories} from '../../domain/activityCategories.js';
import {activityCodes} from '../../domain/calendarIdentity.js';

/** Filtro inclusivo de categorías; las disponibles no desaparecen al seleccionar una. */
export function createCalendarLegend({element,store,eventBus}){
 let controller,unsubscribe;
 function render(){
  const state=store.getState();
  const filters=state.ui.categoryFilters||[];
  // Para calcular la leyenda se ignora SOLO el filtro de categoría.
  const all=selectVisibleActivities({...state,ui:{...state.ui,category:'all',categoryFilters:[]}});
  const present=new Set(all.map(a=>a.category));
  const entries=Object.entries(activityCategories).filter(([key])=>key!=='sin_clasificar'&&present.has(key));
  element.innerHTML=`<span class="visually-hidden">Filtrar por una o varias categorías:</span>
   <button type="button" data-category="all" aria-pressed="${!filters.length}" class="${!filters.length?'active':''}"><span class="legend-check">${!filters.length?'✓':'○'}</span>Todas</button>
   ${entries.map(([key,c])=>`<button type="button" data-category="${html(key)}" aria-pressed="${filters.includes(key)}" class="${filters.includes(key)?'active':''}"><span class="legend-check">${filters.includes(key)?'✓':'○'}</span><span class="legend-swatch" style="${appearanceStyle(appearanceFrom(null,c.color))}" aria-hidden="true"></span><span>${html(activityCodes[key]||'')} · ${html(c.label)}</span></button>`).join('')}
   <p class="legend-multi-hint">Puedes seleccionar varias categorías; pulsa otra vez para quitar una.</p>`;
 }
 return {
  mount(){
   element.className='calendar-legend';controller=new AbortController();
   element.addEventListener('click',e=>{
    const category=e.target.closest('[data-category]')?.dataset.category;
    if(category)eventBus.emit('calendar:categorySelected',{category});
   },{signal:controller.signal});
   unsubscribe=store.subscribe(s=>[s.calendars,s.ui.selectedCalendarIds,s.ui.selectedPeriods,s.ui.category,s.ui.categoryFilters,s.ui.accessMode,s.ui.audienceFilter],render,{equals:sameItems,immediate:true});
  },
  destroy(){controller?.abort();unsubscribe?.();element.replaceChildren()}
 };
}
