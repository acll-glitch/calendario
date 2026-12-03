import {escapeHtml as esc} from '../utils/dom.js';
import {calendarGroups,calendarGroupSelection,selectedCalendarIds} from './calendarSelection.js';
import {activityNameOptions,activityNameKey} from './domain.js';
import {selectedNames,categorySelection} from './nameSelection.js';
import {visibleVocabulary} from './presentation.js';
import {timeQuery} from './timeQuery.js';
import {matchingGroups} from './filterSelection.js';
import {calendarStatus} from './calendarPublication.js';
import {calendarPeriodActions,canEditPeriodStart} from './periodStart.js';
import {formatDate} from '../utils/dates.js';
export {organizationTree as organizationControls} from './organizationSelection.js';

export function studentCalendarControl(ui,count=0){
 if(ui.role!=='alumno')return '';
 return `<div class="planning-student-calendar-card ${count?'':'is-empty'}"><i class="bi bi-star-fill planning-favorites-star" aria-hidden="true"></i><div class="planning-student-calendar-copy"><label for="planning-only-favorites">Mi calendario</label><span data-favorites-summary>${count?`${count} ${count===1?'favorita':'favoritas'}`:'Marca favoritas con ★'}</span></div><div class="form-check form-switch m-0" data-favorites-switch><input class="form-check-input" type="checkbox" role="switch" id="planning-only-favorites" data-only-favorites ${count&&ui.onlyFavorites?'checked':''} ${count?'':'disabled'} aria-describedby="planning-favorites-help"></div><span id="planning-favorites-help" class="visually-hidden">Muestra tus favoritas en el año o las fechas elegidas.</span></div>`;
}

export function timeControls(planning,ui){
 const time=timeQuery(ui);
 return `<div class="planning-time-control" data-time-display="${time.scope}">
  <div class="planning-time-status" role="status"><i class="bi bi-clock-history" aria-hidden="true"></i><span class="planning-using-year">Usando año</span><small data-using-dates ${time.scope!=='year'?'':'hidden'}>${time.scope==='calendar'?'Usando calendarios':'Usando fechas'}</small></div>
  <div class="planning-year-query ${time.scope!=='year'?'planning-year-muted':''}">
   <div class="planning-time-card-heading"><span><i class="bi bi-calendar3" aria-hidden="true"></i> Año de consulta</span><span class="planning-time-active" aria-hidden="true">Activo</span></div>
   <div class="planning-year-nav" role="group" aria-label="Cambiar año"><button data-nav-year="-1" type="button" aria-label="Año anterior" ${time.valid?'disabled':''}><i class="bi bi-chevron-left" aria-hidden="true"></i></button><strong>${ui.year}</strong><button data-nav-year="1" type="button" aria-label="Año siguiente" ${time.valid?'disabled':''}><i class="bi bi-chevron-right" aria-hidden="true"></i></button></div>
   <small data-year-unavailable ${time.valid?'':'hidden'}>Limpia las fechas para usar el año</small>
  </div>
  <div class="planning-date-section">
   <div class="planning-time-card-heading"><span><i class="bi bi-calendar-range" aria-hidden="true"></i> Intervalo de fechas</span><span class="planning-time-active" aria-hidden="true">Activo</span></div>
   <div class="planning-date-query"><label>Desde<input class="form-control" type="date" data-date-from value="${esc(ui.dateFrom)}"></label><label>Hasta<input class="form-control" type="date" data-date-to value="${esc(ui.dateTo)}"></label></div>
   <div class="planning-date-footer"><small>Indica ambas fechas.</small><button type="button" class="btn btn-link" data-clear-dates ${time.hasDates?'':'disabled'}><i class="bi bi-x-circle" aria-hidden="true"></i> Limpiar fechas</button></div>
   <p class="planning-inline-error" data-time-error role="alert" ${time.error?'':'hidden'}>Indica fechas válidas: Desde debe ser anterior o igual a Hasta.</p>
  </div>
 </div>`;
}

/** Actualiza el estado sin reemplazar los campos que el usuario está editando. */
export function syncTimeControls(scope,ui){
 const time=timeQuery(ui);
 scope.querySelector('.planning-time-control').dataset.timeDisplay=time.scope;
 scope.querySelector('.planning-year-query').classList.toggle('planning-year-muted',time.scope!=='year');
 scope.querySelector('.planning-year-nav strong').textContent=ui.year;
 scope.querySelectorAll('[data-nav-year]').forEach(button=>button.disabled=time.valid);
 scope.querySelector('[data-year-unavailable]').hidden=!time.valid;
 scope.querySelector('[data-using-dates]').hidden=time.scope==='year';
 scope.querySelector('[data-using-dates]').textContent=time.scope==='calendar'?'Usando calendarios':'Usando fechas';
 scope.querySelector('[data-time-error]').hidden=!time.error;
 scope.querySelector('[data-clear-dates]').disabled=!time.hasDates;
 for(const [selector,value] of [['[data-date-from]',ui.dateFrom],['[data-date-to]',ui.dateTo]]){const input=scope.querySelector(selector);if(input.value!==value)input.value=value;}
}
/** lock: {id,locked} cuando hay UN calendario elegido (ronda 15: el candado va en su fila, a la izquierda). */
export function calendarControls(planning,ui,expandedGroups=new Set(),search='',lock=null){
 const ids=selectedCalendarIds(ui);
 return matchingGroups(calendarGroups(planning,ui.role),search).map((g,i)=>{
  const selection=calendarGroupSelection(g.calendars,ids),open=!!search.trim()||expandedGroups.has(g.name)||!!(lock?.locked&&g.calendars.some(c=>c.id===lock.id)),id=`planning-calendar-group-${i}`;
  return `<div class="planning-calendar-group"><div class="planning-time-row"><button type="button" data-calendar-toggle="${esc(g.name)}" aria-label="${open?'Plegar':'Desplegar'} ${esc(g.name)}" aria-expanded="${open}" aria-controls="${id}"><i class="bi bi-chevron-${open?'down':'right'}" aria-hidden="true"></i></button><label><input type="checkbox" data-calendar-filter-group="${esc(g.name)}" ${selection.checked?'checked':''} ${selection.indeterminate?'data-indeterminate aria-checked="mixed"':''}><span>${esc(g.name)}</span></label><span class="planning-tree-count">${g.calendars.length}</span></div><div id="${id}" class="planning-time-children" ${open?'':'hidden'}>${g.calendars.map(c=>`${lock?.id===c.id?calendarLockButton(c,lock.locked):'<div class="d-flex align-items-center gap-2">'}<label class="planning-calendar-option flex-grow-1"><input type="checkbox" data-calendar-choice value="${esc(c.id)}" ${ids.includes(c.id)?'checked':''}><span class="d-flex flex-column"><span>${esc(c.name)}</span>${canEditPeriodStart(ui,c)&&c.periodStart?`<small class="text-body-secondary" data-calendar-period-date>Inicio de periodo: ${esc(formatDate(c.periodStart))}</small>`:''}</span>${ui.role==='administrativo'&&calendarStatus(c)==='borrador'?'<span class="badge bg-secondary-subtle text-secondary-emphasis rounded-pill">Borrador</span>':''}</label>${calendarPeriodActions(c,ui)}</div>`).join('')}</div></div>`;
 }).join('')||`<p class="planning-empty">${search.trim()?'No hay calendarios con esta búsqueda.':ui.role==='administrativo'?'No hay calendarios. Crea uno con ＋ Calendario.':'No hay calendarios para mostrar.'}</p>`;

}

export function activityNameList(activities,selected,search=''){
 const query=activityNameKey(search);
 const names=activityNameOptions(activities).filter(item=>activityNameKey(item.title).includes(query));
 return names.length?names.map(item=>`<label class="planning-name-option"><input type="checkbox" data-activity-name value="${esc(item.key)}" ${selected===null||selected.includes(item.key)?'checked':''}><span>${esc(visibleVocabulary(item.title))}</span><small>${item.count}</small></label>`).join(''):'<p class="planning-empty">Sin nombres con esta consulta.</p>';
}
export function categoryList(activities,categories,selected,search='',names=null){
 const counts=new Map();activities.forEach(a=>{const id=a.category??'sin_clasificar';counts.set(id,(counts.get(id)||0)+1);});
 const query=activityNameKey(search);
 return Object.entries(categories).filter(([id,c])=>counts.has(id)&&activityNameKey(c.label).includes(query)).map(([id,c])=>`<label class="planning-category-option"><input type="checkbox" data-category-filter value="${esc(id)}" ${(names===null?selected.includes(id):categorySelection(activities,id,names).checked)?'checked':''} ${names!==null&&categorySelection(activities,id,names).indeterminate?'data-indeterminate aria-checked="mixed"':''}><span class="planning-category-dot" style="background:${esc(c.color)}"></span><span>${esc(visibleVocabulary(c.label))}</span><small>${counts.get(id)}</small></label>`).join('')||'<p class="planning-empty">Sin categorías con esta consulta.</p>';
}
export function showControls(planning,ui,activities,categories,search='',categorySearch=''){
 const names=selectedNames(activities,ui);
 const tabs=`<div class="planning-show-tabs" role="tablist" aria-label="Mostrar"><button type="button" role="tab" data-show-mode="category" aria-selected="${ui.filterMode==='category'}" class="${ui.filterMode==='category'?'active':''}">Por categoría</button><button type="button" role="tab" data-show-mode="activity" aria-selected="${ui.filterMode==='activity'}" class="${ui.filterMode==='activity'?'active':''}">Por actividad</button></div>`;
 if(ui.filterMode==='activity')return tabs+`<button type="button" class="planning-legend-chip ${!names.length?'active':''}" data-clear-activity-names>Mostrar todas</button><label class="planning-search"><input type="search" data-name-search value="${esc(search)}" placeholder="Buscar nombre de actividad" aria-label="Buscar nombre de actividad"></label><div class="planning-name-list" data-planning-host="name-list">${activityNameList(activities,names,search)}</div>`;
 return tabs+`<button type="button" data-category="all" class="planning-legend-chip ${!names.length?'active':''}">Todas</button><label class="planning-search"><input type="search" data-category-search value="${esc(categorySearch)}" placeholder="Buscar categoría…" aria-label="Buscar categoría"></label><div class="planning-category-list" data-planning-host="category-list">${categoryList(activities,categories,ui.categoryFilters,categorySearch,names)}</div>`;
}

/** Candado del calendario elegido: abierto = se puede marcar otro; cerrado = la lista queda fija en este. */
function calendarLockButton(calendar,locked){
 const text=locked?`Soltar ${calendar.name}`:`Fijar ${calendar.name}`;
 return `<div class="d-flex align-items-center planning-calendar-lock-row"><button type="button" class="btn btn-link btn-sm p-0 flex-shrink-0 planning-calendar-lock ${locked?'text-primary':'text-body-secondary'}" data-calendar-lock aria-pressed="${locked}" aria-label="${esc(text)}" title="${esc(locked?'Soltar: permite elegir otro calendario':'Fijar: evita marcar otro calendario por error')}"><i class="bi bi-${locked?'lock-fill':'unlock'}" aria-hidden="true"></i></button>`;
}
