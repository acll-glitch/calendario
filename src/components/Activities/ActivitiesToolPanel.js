import {createDockablePanel} from '../shared/DockablePanel.js';
import {selectVisibleActivities,sameItems} from '../../state/selectors.js';
import {activityCategories} from '../../domain/activityCategories.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';
import {actions} from '../../state/actions.js';
import {escapeHtml as esc} from '../../utils/dom.js';
import {getGanttTimeline,isInsideGanttRange} from '../../domain/ganttTimeline.js';
const short=iso=>{const [y,m,d]=iso.split('-');return `${d} ${['','ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'][Number(m)]} ${y}`;};
/** Herramientas arriba, búsqueda tenue independiente y lista que aprovecha todo el alto disponible. */
export function createActivitiesToolPanel({element,store,eventBus,Offcanvas}){
 let panel,off,controller,query='',cached=[];
 function renderList(){
  const s=store.getState(),isReadOnly=isReadOnlyScope(s.ui),selected=s.ui.ganttActivityKey;
  const needle=query.trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const matches=cached.filter(a=>`${a.title} ${a.calendarTitle} ${activityCategories[a.category]?.label||a.category} ${a.start} ${a.end}`.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(needle));
  const section=(aud,label)=>{
   const list=matches.filter(a=>(a.audience||'public')===aud);
   return `<div class="v13-audience-title"><span class="v13-audience-dot ${aud}"></span>${label}<b>${list.length}</b></div>`+(list.length?list.map(a=>{
    const key=a.calendarId+'::'+a.id,cat=activityCategories[a.category];
    return `<div role="button" tabindex="0" class="v13-activity-item ${key===selected?'is-selected':''}" data-select-activity="${esc(key)}" aria-pressed="${key===selected}"><i style="background:${esc(cat?.color||'#64819b')}"></i><div class="v13-activity-info"><b>${esc(short(a.start)+(a.start===a.end?'':' – '+short(a.end)))} · ${esc(a.title)}</b><small>${esc(cat?.label||'Sin clasificar')} · ${aud==='internal'?'Administrativa':'Pública'} · ${esc(a.calendarTag)}</small></div><button class="v13-go" data-go-activity="${esc(key)}" title="Ir a la fecha">Ir</button>${!isReadOnly?`<button class="v13-go" data-edit-activity="${esc(key)}" title="Editar actividad">✎</button>`:''}</div>`;
   }).join(''):'<p class="v13-empty-list">No hay actividades que coincidan.</p>');
  };
  const host=panel.body().querySelector('[data-activity-results]');if(!host)return;
  host.innerHTML=(s.ui.audienceFilter!=='internal'?section('public','Públicas'):'')+(s.ui.audienceFilter!=='public'?section('internal','Administrativas'):'');
  const count=panel.body().querySelector('[data-activity-count]');if(count)count.textContent=`${matches.length} de ${cached.length} actividades`;
 }
 function render(){
  const s=store.getState(),visible=selectVisibleActivities(s),readOnly=isReadOnlyScope(s.ui);
  const range=s.ui.view==='gantt'?getGanttTimeline(s.ui,visible):{from:`${s.ui.year}-01-01`,to:`${s.ui.year}-12-31`};
  cached=visible.filter(a=>isInsideGanttRange(a,range));
  panel.setTitle(readOnly?'Actividades · Consulta':'Actividades y herramientas');
  panel.body().classList.add('v8-tool-body');
  panel.body().innerHTML=`${readOnly?'':`<div class="v8-tool-actions"><button type="button" data-create-activity>＋ Actividad</button><button type="button" data-create-period>＋ Periodo</button><button type="button" data-create-calendar>＋ Calendario</button><button type="button" data-open-categories>＋ Categoría</button></div>`}
   <label class="v8-search-wrap"><span aria-hidden="true">⌕</span><input type="search" data-activity-search placeholder="Buscar actividades..." aria-label="Buscar actividades" value="${esc(query)}"></label>
   <div class="v8-tool-summary"><span data-activity-count></span></div>
   <div class="v13-audience-switch" role="group" aria-label="Visibilidad">${[['both','Todas'],['public','Públicas'],['internal','Administrativas']].map(([id,name])=>`<button data-filter-audience="${id}" class="${s.ui.audienceFilter===id?'active':''}">${name}</button>`).join('')}</div>
   <div class="v13-activity-list" data-activity-results></div>`;
  renderList();
 }
 const visit=(key,{jump=false}={})=>{const [cid,id]=key.split('::');const s=store.getState(),a=s.calendars.find(c=>c.id===cid)?.activities.find(a=>a.id===id);if(!a)return;
  const deselect=s.ui.ganttActivityKey===key;store.dispatch(actions.selectGanttActivity(key));if(deselect)return;
  if(Number(a.start.slice(0,4))!==s.ui.year)store.dispatch(actions.setYear(Number(a.start.slice(0,4))));
  if(jump&&s.ui.view==='year')store.dispatch(actions.setVisibleMonth(Number(a.start.slice(5,7))-1));
 };
 return {mount(){
  panel=createDockablePanel({element,store,Offcanvas,id:'activities',title:'Actividades y herramientas'});panel.mount();controller=new AbortController();
  panel.body().addEventListener('input',e=>{if(e.target.matches('[data-activity-search]')){query=e.target.value;renderList();}},{signal:controller.signal});
  panel.body().addEventListener('click',e=>{
   const filter=e.target.closest('[data-filter-audience]')?.dataset.filterAudience;if(filter){store.dispatch(actions.setAudience(filter));return;}
   const edit=e.target.closest('[data-edit-activity]')?.dataset.editActivity;if(edit){if(isReadOnlyScope(store.getState().ui))return;const [calendarId,id]=edit.split('::');eventBus.emit('activity:edit',{calendarId,id});return;}
   const go=e.target.closest('[data-go-activity]')?.dataset.goActivity;if(go){visit(go,{jump:true});return;}
   const select=e.target.closest('[data-select-activity]')?.dataset.selectActivity;if(select){visit(select);return;}
   if(isReadOnlyScope(store.getState().ui))return;
   if(e.target.closest('[data-create-activity]'))eventBus.emit('activity:new');
   if(e.target.closest('[data-create-period]'))eventBus.emit('period:new');
   if(e.target.closest('[data-create-calendar]'))eventBus.emit('calendar:new');
   if(e.target.closest('[data-open-categories]'))eventBus.emit('category:new');
  },{signal:controller.signal});
  panel.body().addEventListener('keydown',e=>{const row=e.target.closest('[data-select-activity]');if(row&&e.target===row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();visit(row.dataset.selectActivity);}}, {signal:controller.signal});
  off=store.subscribe(s=>[s.calendars,s.ui.selectedCalendarIds,s.ui.selectedPeriods,s.ui.year,s.ui.visibleMonth,s.ui.ganttScale,s.ui.view,s.ui.category,s.ui.categoryFilters,s.ui.audienceFilter,s.ui.area,s.ui.accessMode,s.ui.ganttActivityKey],render,{equals:sameItems,immediate:true});
 },destroy(){off?.();controller?.abort();panel?.destroy();}};
}
