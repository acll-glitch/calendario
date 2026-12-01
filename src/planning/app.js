import {createMonthGrid} from '../components/Calendar/MonthGrid.js';
import {createGanttView} from '../components/Gantt/GanttView.js';
import {activityCategories} from '../domain/activityCategories.js';
import {monthNames,formatDate} from '../utils/dates.js';
import {escapeHtml} from '../utils/dom.js';
import {visibleActivities,monthsBetween,queryOptions,queryRange,activityNameKey} from './domain.js';
import {planningActions} from './state.js';
import {createGanttStoreAdapter} from './ganttAdapter.js';
import {directionOptionLabel,visibleVocabulary,activityGroups} from './presentation.js';
import {timeControls,syncTimeControls,studentCalendarControl,calendarControls,organizationControls} from './queryControls.js';
import {timeQuery} from './timeQuery.js';
import {selectedCalendars,selectedCalendarIds,calendarGroups} from './calendarSelection.js';
import {holidayRangeLabel} from './holidayRanges.js';
import {expandHolidays,holidayTypes,holidaySummary} from './nonWorkingDays.js';
import {almanacContent,almanacListMarkup,almanacFormContent,syncAlmanacForm,readAlmanacForm} from './almanacForm.js';
import {activityTreeGroups,activityTreeMarkup,activityTreeKeydown,toggleActivityTreeNode,renderActivityTreeTransition} from './activityTree.js';
import {newActivityDateDraft} from './activityNames.js';
import {buildStudentCalendar,saveImportantActivities,favoriteActivities} from './studentTools.js';
import {activityStatus,todayInLima} from './activityStatus.js';
import {historyContent} from './historyPanel.js';
import {entityLabels} from './history.js';
import {panelVisibilityOnlyChange} from './layout.js';
import {calendarViews,viewHelpText} from './organization.js';
import {institutionalArea} from './institutionalArea.js';
import {areaOptionMarkup,occurrenceCopyMarkup} from './activityPresentation.js';
import {createPlanningDockAdapter,dockStorageKey,defaultDock,fitPlanningDockWidths,planningDockBounds} from './dockAdapter.js';
import {createDockablePanel} from '../components/shared/DockablePanel.js';
import {createDockResize} from '../components/shared/DockResize.js';
import {createPanelDrag} from '../components/shared/PanelDrag.js';
import {groupDisplayActivities,displayRecordCount} from './displayGroups.js';
import {isAdministrator,visibleCalendars,canViewActivity} from './access.js';
import {calendarStatus} from './calendarPublication.js';
import {predecessorIds,validateDependency,successorMoveSummary} from './dependencies.js';
import {dependencyNavigation} from './dependencyNavigation.js';
import {activityDefaults,outsideCalendars,hiddenActivityReason} from './activityFormContext.js';
import {selectedNames,nameSelectionPatch,toggleCategoryNames} from './nameSelection.js';
import {mountActivityTiles,updateActivityTiles,openActivityTile,closeActivityTile,showActivityTileError,activityErrorSection} from './activityTiles.js';
import {GANTT_MOBILE_MESSAGE} from './ganttAvailability.js';
import {rememberFocusTarget,restoreFocusTarget} from './focusReturn.js';
import {organizationGroups} from './organizationSelection.js';
import {filterText,matchingGroups,allSelection,selectVisible} from './filterSelection.js';
import {createFavoritesGuide} from './favoritesGuide.js';
import {filterHomeMarkup,filterSheetContent,filterSheetTitles,filterLayerHeader} from './filterLayersMarkup.js';
import {createFilterLayers} from './filterLayers.js';
import {createMonthLayout} from './monthLayout.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
const monthCode=iso=>iso.slice(0,7);
const monthName=code=>{const [y,m]=code.split('-').map(Number);return `${monthNames[m-1]} ${y}`;};
const getCats=p=>({...activityCategories,...Object.fromEntries((p?.categories||[]).map(c=>[c.id,{label:c.label,color:c.color,priority:3}]))});
const options=(entries,selected)=>entries.map(([id,label])=>`<option value="${escapeHtml(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('');
const short=iso=>formatDate(iso);

/** Dos páginas, misma implementación. Core/Store/EventBus de la V9 sin duplicar lógica. */
export function createPlanningApp({element,store,eventBus,service}){
 let jumpSequence=0,historySubject=null,listToday;
 let ganttElement=null,lastMobileNotice=0,monthLayout;
 let treeExpanded=new Set(),treeSearchClosed=new Set();
 let calendarExpanded=new Set(),organizationExpanded=new Set(),historyPlanning=null,lastHistorySubject,filterLayers,almanacLayers,lastAlmanac,favoritesGuide,favoritesSearch='';
 const filterSearch={calendars:'',organization:''};
 let controller,unsubscribe,gantt,monthViews=[],dialog=null,confirmation=null,previousBodyOverflow='',search='',listTab='all',noticeTimeout=null,dockPanels=[],dockResize=null,panelDrag=null,dockSubscription=null;
 const ui=()=>store.getState().ui,model=()=>store.getState().planning;
 const dispatch=patch=>store.dispatch(planningActions.ui(patch));
 const host=id=>id==='modal'&&dialog?.layer?dialog.layer.element:id==='gantt'&&ganttElement?ganttElement:element.querySelector(`[data-planning-host="${id}"]`);
 const isEditable=()=>service.canEdit();
 const isAdmin=()=>isAdministrator(ui());
 const isStudent=()=>ui().role==='alumno';
 const activityPanelId=()=>isAdmin()?'filters':'activities';
 const activityCreateButton=()=>isAdmin()?filterLayers.get('planning-filter-activities').element.querySelector('[data-planning-command="activity"]'):host('tools').querySelector('[data-planning-command="activity"]');
 const memo=fn=>{let p,s,value;return ()=>{if(p!==model()||s!==ui()){p=model();s=ui();value=fn();}return value;};};
 let groupPlanning,groupRole,groupCache=new WeakMap();
 const groupsFor=activity=>{if(groupPlanning!==model()||groupRole!==ui().role){groupPlanning=model();groupRole=ui().role;groupCache=new WeakMap();}if(!groupCache.has(activity))groupCache.set(activity,activityGroups(activity,{planning:model(),role:ui().role}));return groupCache.get(activity);};
 const rawList=memo(()=>visibleActivities(model(),queryOptions(ui())));
 const filterBase=memo(()=>visibleActivities(model(),{...queryOptions(ui()),categories:[],activityNames:[],activityNamesRestricted:false}));
 const treeBase=()=>groupDisplayActivities(filterBase());
 const clearNameSelection=()=>{search='';host('tools').querySelector('[data-search]').value='';dispatch({...nameSelectionPatch(filterBase(),[]),highlightedActivityIds:[]});host('tools').querySelector('[data-search]').focus({preventScroll:true});};
 function remapNameSelection(from,to,selection){
  const oldKey=activityNameKey(from);if(!selection.includes(oldKey))return;
  const oldStillVisible=filterBase().some(a=>activityNameKey(a.title)===oldKey);
  dispatch(nameSelectionPatch(filterBase(),[...selection.filter(key=>key!==oldKey||oldStillVisible),activityNameKey(to)]));
 }
 function keepRenamedNameVisible(activity){
  if(!search.trim())return;
  const matches=activityTreeGroups(filterBase(),getCats(model()),search).some(category=>category.id===activity.category&&category.names.some(name=>name.key===activityNameKey(activity.title)));
  if(!matches){search=activity.title;host('tools').querySelector('[data-search]').value=search;renderList();}
 }
 function updateCategory(id,checked){dispatch(toggleCategoryNames(filterBase(),ui(),id,checked));}
 function syncIndeterminate(){host('activity-list')?.querySelectorAll('[data-category-filter]').forEach(input=>input.indeterminate=input.hasAttribute('data-indeterminate'));}
 function restoreTreeControl(selector,value){[...host('activity-list').querySelectorAll(selector)].find(input=>!input.closest('[inert]')&&input.value===value)?.focus({preventScroll:true});}
 function renderAccessButtons(){element.querySelectorAll('[data-panel-access]').forEach(button=>{const id=button.dataset.panelAccess;button.setAttribute('aria-pressed',String(id==='almanac'?!!almanacLayers?.depth():['filters','activities','history'].includes(id)?!!ui().dock.panels[id].open:dialog?.kind===id));});}
 const favorites=()=>{const names=selectedNames(filterBase(),ui());return favoriteActivities(model(),ui().importantActivityIds).filter(a=>!names.length||names.includes(activityNameKey(a.title)));};
 const favoriteCount=()=>favoriteActivities(model(),ui().importantActivityIds).length;
 const currentList=memo(()=>groupDisplayActivities(rawList()));
 const shownActivities=()=>{const q=activityNameKey(search),list=currentList();if(!q)return list;const cats=getCats(model());return list.filter(a=>activityNameKey([a.title,cats[a.category]?.label,groupsFor(a).join(' '),short(a.start),short(a.end),a.start,a.end,a.start.split('-').reverse().join('/'),a.end.split('-').reverse().join('/')].join(' ')).includes(q));};
 function notify(message,{preserveActivityLink=false}={}){const n=host('notice');if(!n)return;if(preserveActivityLink&&n.querySelector('[data-reveal-activity]'))return;n.textContent=message;n.hidden=false;clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>n.hidden=true,4300);}
 const highlightIds=()=>ui().highlightedActivityIds||[];
 const highlightButton=a=>{
  const label=`Resaltar en el calendario · ${a.title} · ${short(a.start)}${a.end===a.start?'':' – '+short(a.end)}`;
  return `<button type="button" class="planning-highlight" data-highlight="${esc(a.id)}" aria-pressed="${highlightIds().includes(a.id)}" title="${esc(label)}" aria-label="${esc(label)}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 3 7 7-9 9-7-7Z M5 12l-2 6 3 3 6-2 M2 22h10 M12 5l7 7"/></svg></button>`;
 };
 function toggleHighlight(id){
  const a=[...treeBase(),...favorites()].find(a=>a.id===id);if(!a)return;
  if(highlightIds().includes(id)){dispatch({highlightedActivityIds:highlightIds().filter(value=>value!==id)});return;}
  const range=queryRange(model(),queryOptions(ui()));
  const month=(range&&a.start<range.start?range.start:a.start).slice(0,7);
  if(ui().visibleMonth!=='all'&&ui().timeScope==='year'&&ui().year!==Number(month.slice(0,4)))dispatch({year:Number(month.slice(0,4))});
  dispatch({highlightedActivityIds:[...highlightIds(),id],...(ui().visibleMonth!=='all'?{visibleMonth:month}:{})});
  if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
   element.querySelectorAll('.highlighted-band[data-event-id]').forEach(bar=>{if(bar.dataset.eventId===id)bar.classList.add('planning-highlight-pulse');});
   element.querySelectorAll('.highlighted-row[data-gantt-key]').forEach(row=>{if(row.dataset.ganttKey===`project-institutional::${id}`)row.querySelector('.isur-gantt-bar,.isur-gantt-diamond')?.classList.add('planning-highlight-pulse');});
  }
 }
 const importantButton=(activity,withText=false)=>{
  if(!isStudent())return '';
  const marked=ui().importantActivityIds.includes(activity.id),label=marked?'Quitar de favoritas':'Marcar como favorita';
  const dates=short(activity.start)+(activity.end===activity.start?'':' – '+short(activity.end));
  return `<button type="button" class="planning-important" data-important="${esc(activity.id)}" aria-pressed="${marked}" aria-label="${esc(label+' · '+activity.title+' · '+dates)}" title="${label}">${marked?'★':'☆'}${withText?' '+label:''}</button>`;
 };
 function toggleImportant(id){
  if(!isStudent()||!model().activities.some(a=>a.id===id&&canViewActivity(a,model(),'alumno')))return;
  const ids=ui().importantActivityIds;
  const trigger=rememberFocusTarget(document.activeElement);
  try{const next=saveImportantActivities(window.localStorage,ids.includes(id)?ids.filter(value=>value!==id):[...ids,id]);if(!ids.includes(id))favoritesGuide?.saved();dispatch({importantActivityIds:next});if(dialog)renderDialog();restoreFocusTarget(trigger,element);}
  catch(error){notify(`No se pudo guardar la marca: ${error.message}`);}
 }
 function downloadCalendar(favoritesOnly=false){
  if(!isStudent())return;
  const content=buildStudentCalendar(favoritesOnly?model():{...model(),activities:shownActivities()},ui(),{favorites:favoritesOnly}),url=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='isur-mis-actividades.ics';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function closeConfirmation(restore=true){
  if(!confirmation)return;
  const {trigger,fallback}=confirmation;confirmation=null;host('confirmation').hidden=true;host('confirmation').replaceChildren();syncLayerInteraction();
  if(restore){const root=dialog?host('modal'):document.body;if(!restoreFocusTarget(trigger,root)&&!restoreFocusTarget(fallback,root)){const parent=dialog?host('modal'):currentLayers()?.top()?.element||(trigger?.panelId?element.querySelector(`[data-panel="${trigger.panelId}"]`):null);parent?.querySelector('button:not(:disabled)')?.focus({preventScroll:true});}}
 }
 function openConfirmation({title,name,dates='',message,label='Retirar',danger=true,run,items=[],literalName=false}){
  confirmation={trigger:rememberFocusTarget(document.activeElement),fallback:dialog?.trigger,run,busy:false};syncLayerInteraction();
  const target=host('confirmation');target.hidden=false;
  target.innerHTML=`<div class="planning-confirmation-backdrop" data-cancel-confirmation></div><section class="planning-confirmation-dialog" role="alertdialog" aria-modal="true" aria-labelledby="planning-confirm-title" aria-describedby="planning-confirm-message"><h2 id="planning-confirm-title">${esc(title)}</h2><p id="planning-confirm-message">${esc(message)}</p>${name?`<strong>${literalName?escapeHtml(name):esc(name)}</strong>`:''}${dates?`<p>${esc(dates)}</p>`:''}<div class="alert alert-danger" data-confirmation-error role="alert" hidden></div><div class="planning-confirmation-actions"><button type="button" class="btn btn-outline-secondary" data-cancel-confirmation>Cancelar</button><button type="button" class="btn ${danger?'btn-danger':'btn-primary'}" data-accept-confirmation>${esc(label)}</button></div></section>`;
  target.querySelector('button[data-cancel-confirmation]').focus();
  if(items.length){
   target.querySelector('button[data-cancel-confirmation]').textContent='Dejar como está';
   target.querySelector('button[data-cancel-confirmation]').dataset.keepSuccessors='';
   target.querySelector('.planning-confirmation-actions').insertAdjacentHTML('beforebegin',`<ul class="planning-successor-summary">${items.map(m=>`<li>${esc(m.after.activityNumber)} · ${esc(m.after.title)}<br><small>${esc(short(m.before.start))} → ${esc(short(m.after.start))} – ${esc(short(m.after.end))}</small></li>`).join('')}</ul>`);
  }
 }
 async function acceptConfirmation(){
  const pending=confirmation;if(!pending||pending.busy)return;
  pending.busy=true;const target=host('confirmation'),error=target.querySelector('[data-confirmation-error]');error.hidden=true;
  target.querySelectorAll('button').forEach(button=>button.disabled=true);
  try{await pending.run();if(confirmation===pending)closeConfirmation();}
  catch(err){error.textContent=err.message;error.hidden=false;pending.busy=false;target.querySelectorAll('button').forEach(button=>button.disabled=false);}
 }
 function confirmRetirement(id){
  const a=model().activities.find(a=>a.id===id&&!a.deletedAt);if(!isEditable()||!a)return;
  openConfirmation({title:'Retirar actividad',name:a.title,dates:`${short(a.start)} – ${short(a.end)}`,message:'La actividad dejará de mostrarse. Podrás deshacer este cambio desde Historial.',run:async()=>{await service.deleteActivity(id);closeDialog();notify('Actividad retirada. El cambio quedó registrado en Historial.');}});
 }
 function confirmUndo(id){
  if(!isAdmin())return;
  const entry=service.getHistory().find(entry=>entry.id===id);if(!entry||!entry.undo.allowed)return;
  const value=entry.after||entry.before;
  openConfirmation({title:'Deshacer cambio',name:`${entityLabels[entry.entityType]} · ${entry.entityName}`,literalName:entry.entityType==='almanac',dates:value?.fecha?short(value.fecha):value?.start&&value?.end?`${short(value.start)} – ${short(value.end)}`:'',message:'Se devolverá este elemento a su estado anterior y se registrará el deshacer.',label:'Deshacer',danger:true,run:async()=>{const selection=selectedNames(filterBase(),ui());await service.undoChange(id);if(entry.operation==='renombrar'){remapNameSelection(entry.after.title,entry.before.title,selection);keepRenamedNameVisible(entry.before);}if(dialog)renderDialog();renderHistory();notify('Cambio deshecho. El historial conserva la operación.');}});
 }
 function confirmRemoveHoliday(id,year=null){
  if(!isAdmin())return;
  const holiday=model().almanaque?.find(h=>h.id===id);if(!holiday)return;
  const range=year!==null?holiday.fechas?.find(range=>range.desde.slice(0,4)===year):null;
  openConfirmation({title:'Quitar del almanaque',name:holiday.nombre,literalName:true,dates:range?holidayRangeLabel(range.desde,range.hasta):holidaySummary(holiday),message:year!==null?`Se quitará solamente la fecha de ${year}. Puedes deshacerlo desde Historial.`:'Se quitará el día no laborable con todas sus fechas. Puedes deshacerlo desde Historial.',label:'Quitar',run:async()=>{await service.removeHoliday(id,{year});renderAlmanac();notify('Día no laborable quitado del almanaque. El cambio quedó registrado en Historial.');}});
 }
 function offerSuccessorMoves(ids){
  const moves=service.getSuccessorMoves(ids);if(!moves.length)return false;
  if(dialog)closeDialog();
  openConfirmation({title:'Programar sucesoras',message:successorMoveSummary(moves.length),name:'Se conserva la duración de cada actividad.',label:'Mover sucesoras',danger:false,items:moves,run:async()=>{await service.moveSuccessors(ids);notify('Sucesoras movidas. Puedes deshacer el conjunto desde Historial.',{preserveActivityLink:true});}});
  return true;
 }
 function renderTop(){
  const state=store.getState(),s=state.ui,p=state.planning;
  const range=queryRange(p,queryOptions(s));
  const calendars=selectedCalendars(p,s);
  host('view-title').textContent=calendars.length?(calendars.length>1?`${calendars.length} calendarios`:calendars[0].name):s.onlyFavorites?'Mi calendario':s.timeScope==='year'?`Calendario anual · ${s.year}`:'Consulta por fechas';
  host('view-subtitle').textContent=s.timeScope==='year'||!range?'':`${short(range.start)} a ${short(range.end)}`;
  const list=currentList();host('view-count').textContent=s.timeScope==='favorites'?`${list.length} ${list.length===1?'favorita':'favoritas'}`:`${list.length} ${list.length===1?'actividad':'actividades'}${displayRecordCount(list)!==list.length?` · ${displayRecordCount(list)} ${displayRecordCount(list)===1?'registro':'registros'} de origen`:''}`;
  element.classList.toggle('planning-gantt-mode',s.view==='gantt');
  element.classList.toggle('planning-has-highlights',highlightIds().length>0);
  host('institutional-view').parentElement.hidden=!isAdmin();
  host('view-tabs').hidden=!isAdmin();
  host('institutional-view').innerHTML=options(calendarViews.filter(v=>isAdmin()||v.id!=='administrative').map(v=>[v.id,v.name]),s.viewScope);
  element.querySelectorAll('[data-view-scope]').forEach(button=>{const active=button.dataset.viewScope===s.viewScope;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  host('student-download').hidden=!isStudent();host('student-download').disabled=false;
  host('calendar').hidden=s.view==='gantt';host('gantt').hidden=s.view!=='gantt';
  element.querySelectorAll('[data-planning-view]').forEach(btn=>{const selected=btn.dataset.planningView===s.view;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected));});
  host('view-switch').hidden=!isAdmin();
  host('gantt-choice').hidden=!isAdmin();
  host('gantt-choice').setAttribute('aria-disabled',String(isAdmin()&&!!s.compactPanels));
  if(s.ganttMobileNotice!==lastMobileNotice){lastMobileNotice=s.ganttMobileNotice;if(isAdmin()&&lastMobileNotice)notify(GANTT_MOBILE_MESSAGE);}
  host('calendar-actions').hidden=!(isAdmin()&&calendars.length===1);
  element.querySelector('[data-publish-calendar]').hidden=!(isAdmin()&&calendars.length===1&&calendarStatus(calendars[0])==='borrador');
  host('header-admin-actions').hidden=!isAdmin();
 }
 function renderSidebar(){
  const p=model(),s=ui();
  const scope=host('scope');
  if(!scope.querySelector('[data-date-from]'))scope.innerHTML=timeControls(p,s);
  syncTimeControls(scope,s);
  host('student-calendar-filter').hidden=!isStudent();
  if(isStudent()){
   const count=favoriteCount(),card=host('student-calendar-filter');
   if(card.dataset.favoriteCount!==String(count)){card.innerHTML=studentCalendarControl(s,count);card.dataset.favoriteCount=String(count);}
   const input=card.querySelector('[data-only-favorites]');input.checked=count>0&&s.onlyFavorites;input.disabled=!count;
  }
  const calendars=selectedCalendars(p,s),areas=s.organizationAreaIds||[];
  const count=visibleCalendars(p,s.role).length;
  host('calendar-summary').textContent=calendars.length?`${calendars.length} de ${count} calendarios`:'Todos los calendarios';
  if(isAdmin())host('organization-summary').textContent=areas.length===1&&areas[0]===institutionalArea(p)?.id?'Institucional':areas.length?`${areas.length} ${areas.length===1?'área':'áreas'}`:'Todas las áreas';
  renderFilterPanel();
  renderAccessButtons();
 }
 function visibleCalendarGroups(){return matchingGroups(calendarGroups(model(),ui().role),filterSearch.calendars);}
 function visibleOrganizationGroups(){return matchingGroups(organizationGroups(model()),filterSearch.organization,'areas');}
 function visibleFilterIds(kind){
  if(kind==='calendars')return visibleCalendarGroups().flatMap(group=>group.calendars.map(calendar=>calendar.id));
  const area=institutionalArea(model());
  return [...(area&&filterText(area.name).includes(filterText(filterSearch.organization))?[area.id]:[]),...visibleOrganizationGroups().flatMap(group=>group.areas.map(area=>area.id))];
 }
 function openFilterSheet(kind,trigger){if(kind==='activities'){listTab='category';renderList();}filterLayers.open('planning-filter-'+kind,trigger);}
 function renderFilterPanel(){
  host('calendars-choices').innerHTML=calendarControls(model(),ui(),calendarExpanded,filterSearch.calendars);
  const ids=isAdmin()?visibleFilterIds('organization'):[];if(isAdmin())host('organization-choices').innerHTML=ids.length?organizationControls(model(),ui(),organizationExpanded,filterSearch.organization):`<p class="planning-empty">${filterSearch.organization.trim()?'No hay áreas con esta búsqueda.':isAdmin()?'No hay áreas. Agrega una desde el formulario de actividad.':'No hay áreas para mostrar.'}</p>`;
  for(const kind of isAdmin()?['calendars','organization']:['calendars']){
   const selection=allSelection(visibleFilterIds(kind),kind==='calendars'?selectedCalendarIds(ui()):ui().organizationAreaIds||[]),input=element.querySelector('[data-filter-all="'+kind+'"]');
   input.checked=selection.checked;input.indeterminate=selection.indeterminate;input.disabled=selection.disabled;input.setAttribute('aria-checked',selection.indeterminate?'mixed':String(selection.checked));
  }
  element.querySelectorAll('[data-indeterminate]').forEach(input=>input.indeterminate=true);
 }
 function renderMonths(){
  monthViews.forEach(view=>view.destroy());monthViews=[];
  const p=model(),s=ui(),calendar=host('calendar');calendar.replaceChildren();
  const range=queryRange(p,queryOptions(s));
  const months=range?monthsBetween(range.start.slice(0,7),range.end.slice(0,7)):[];
  if(!months.length){calendar.innerHTML=s.timeScope==='favorites'?'<p class="planning-empty">Aún no marcas favoritas. Usa la estrella de las actividades para armar tu calendario.</p>':'<p class="planning-empty">Selecciona una consulta de tiempo con fechas válidas.</p>';host('focus-month').innerHTML=options([['all','Todos los meses']],'all');return;}
  const chosen=s.visibleMonth==='all'?months:months.filter(month=>month===s.visibleMonth);
  const area=currentList().map(a=>({...a,highlighted:highlightIds().includes(a.id),favorite:isStudent()&&ui().importantActivityIds.includes(a.id),title:visibleVocabulary(a.title),calendarId:'institutional',calendarTag:'',calendarTitle:'Calendario institucional',academicCalendarId:null}));
  const grids=document.createElement('div');grids.className=`months-grid combined-months ${s.visibleMonth!=='all'?'focused-month':''}`;calendar.append(grids);
  for(const code of chosen){
   const [year,mo]=code.split('-').map(Number),block=document.createElement('div');block.className='planning-month-cell';grids.append(block);
   const month=createMonthGrid({element:block,eventBus});month.mount();month.render({year,month:mo-1,calendar:null,activities:area,selectedDay:s.selectedDay,inspectedEvent:s.selectedActivityId?{id:s.selectedActivityId}:null,selectedActivityKey:s.ganttActivityKey,mode:'combined',maxVisibleLanes:s.visibleMonth==='all'?2:null,almanaque:p.almanaque||[]});monthViews.push(month);
   const header=block.querySelector('.month-title');if(header){header.querySelector(':scope > span')?.remove();const yearNode=document.createElement('small');yearNode.className='planning-month-year';yearNode.textContent=String(year);header.append(yearNode);}
  }
  const focusHost=host('focus-month');
  focusHost.innerHTML=options([['all','Todos los meses'],...months.map(m=>[m,monthName(m)])],s.visibleMonth);
  monthLayout?.observe([...calendar.querySelectorAll('section.month-card')]);
 }
 function occurrenceRow(a,withCalendars=false,favoritesOnly=false){
  const c=getCats(model())[a.category]||{label:'Categoría',color:'#607080'},status=activityStatus(a,listToday);
  const calendars=[...new Set((a.displayMembers||[a]).flatMap(groupsFor))];
  const dates=short(a.start)+(a.end===a.start?'':' – '+short(a.end))+(withCalendars?` · ${calendars.join(', ')||'Sin calendario'}`:'');
  const description=`${a.title} · ${dates} · ${status.label}${a.audience==='internal'?' · Administrativa':''}`;
  const row=`<button type="button" class="planning-list-row" data-open-activity="${esc(a.id)}" title="${esc(description)}" aria-label="${esc(`Ver actividad ${description}`)}"><span class="planning-color" style="background:${esc(c.color)}"></span>${occurrenceCopyMarkup({title:a.title,dates,status,administrative:a.audience==='internal'})}</button>`;
  return `<div class="planning-list-item ${highlightIds().includes(a.id)?'planning-highlighted':''}">${row}<div class="planning-date-actions">${favoritesOnly?'':highlightButton(a)}${importantButton(a)}${isAdmin()?`<button type="button" data-edit-current="${esc(a.id)}" aria-label="Editar actividad"><i class="bi bi-pencil" aria-hidden="true"></i></button>`:''}</div></div>`;
 }
 function renderList(){
  listToday=todayInLima();
  const p=model(),list=currentList(),shown=listTab==='category'?[]:shownActivities();
  host('student-download').disabled=false;
  host('list-tabs').hidden=false;host('list-tabs').querySelectorAll('button').forEach(b=>{const selected=b.dataset.listTab===listTab;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
  if(isAdmin())host('activities-summary').textContent=`${currentList().length} ${currentList().length===1?'actividad':'actividades'}`;
  host('list-count').textContent=`${listTab==='category'?shownActivities().length:shown.length} de ${list.length}`;
  host('clear-selection').hidden=false;
  host('clear-selection').disabled=!search.length&&!highlightIds().length&&!selectedNames(filterBase(),ui()).length;
  const sorted=[...shown].sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||a.title.localeCompare(b.title,'es'));
  host('activity-list').innerHTML=listTab==='category'?activityTreeMarkup({activities:filterBase(),categories:getCats(p),ui:ui(),expanded:treeExpanded,collapsed:treeSearchClosed,search,admin:isAdmin(),renderOccurrence:a=>occurrenceRow(a,true)}):(sorted.length?sorted.map(a=>occurrenceRow(a)).join(''):'<p class="planning-empty">No hay actividades con esta búsqueda.</p>');
  if(isAdmin()&&!filterBase().length)host('activity-list').innerHTML='<p class="planning-empty">No hay actividades para estos filtros. Ajusta la selección o crea una con ＋ Actividad.</p>';
  syncIndeterminate();
 }
 function renderFavoritesChoices(){
  const layer=filterLayers?.get('planning-filter-favorites')?.element;if(!layer||layer.hidden)return;
  favoritesGuide.beforeRender();const q=activityNameKey(favoritesSearch);
  const list=model().activities.filter(activity=>canViewActivity(activity,model(),'alumno')&&(!q||activityNameKey(`${activity.title} ${short(activity.start)} ${short(activity.end)} ${activity.start} ${activity.end}`).includes(q))).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es'));
  listToday=todayInLima();layer.querySelector('[data-favorites-list]').innerHTML=list.map(activity=>occurrenceRow(activity,false,true)).join('')||'<p class="planning-empty">No hay actividades con esta búsqueda.</p>';
  favoritesGuide.choice(layer.querySelector('[data-important]'),favoriteCount()>0);
 }
 function openFavoritesChoices(trigger){
  favoritesGuide.start();filterLayers.open('planning-filter-favorites',trigger);renderFavoritesChoices();
 }
 function render(){if(!model())return;for(const id of Object.keys(activityCategories))if(id.startsWith('custom-')&&!model().categories.some(c=>c.id===id))delete activityCategories[id];for(const category of model().categories)activityCategories[category.id]={label:visibleVocabulary(category.label),color:category.color,priority:3};renderTop();renderSidebar();renderMonths();renderList();renderAlmanac();renderFavoritesChoices();}
 function renderHistory(){if(historyPlanning===model()&&lastHistorySubject===historySubject)return;historyPlanning=model();lastHistorySubject=historySubject;const panel=dockPanels.find(p=>p.id==='history');if(!panel)return;panel.instance.setTitle(historySubject?'Historial de actividad':'Historial');panel.instance.body().innerHTML='<p class="planning-form-note">Puedes deshacer el último cambio pendiente de cada elemento.</p>'+historyContent(service.getHistory(historySubject));}
 function openHistory(subject=null){if(!isAdmin())return;historySubject=subject;renderHistory();dockPanels.find(p=>p.id==='history')?.instance.show();renderAccessButtons();}
 function currentLayers(){return dialog?.stack||(almanacLayers?.depth()?almanacLayers:filterLayers);}
 function renderAlmanac(){
  if(!almanacLayers||lastAlmanac===model().almanaque)return;lastAlmanac=model().almanaque;almanacLayers.get('planning-almanac-panel').element.querySelector('[data-almanac-list]').innerHTML=almanacListMarkup(lastAlmanac);
 }
 function openAlmanac(trigger){if(!isAdmin())return;almanacLayers.open('planning-almanac-panel',trigger);renderAccessButtons();}
 function syncLayerInteraction(){
  const active=currentLayers(),blocked=!!confirmation||!!dialog&&!dialog.layer,layered=!!filterLayers?.depth()||!!almanacLayers?.depth();
  dockPanels.forEach(panel=>panel.instance.suspendInteraction(!!dialog||!!confirmation||layered));
  filterLayers?.suspend(blocked||active!==filterLayers&&layered);almanacLayers?.suspend(blocked||active!==almanacLayers&&layered);
 }

 function openDialog(kind,subject=null,draft=null,trigger=document.activeElement){
  favoritesGuide?.close();
  if(!isAdmin()&&['detail','source-detail'].includes(kind)&&!canViewActivity(model().activities.find(activity=>activity.id===subject),model(),ui().role))return;
  const fromFilter=!!dialog?.layer||!!trigger?.closest?.('[data-filter-layer]');
  if(kind==='history'&&!fromFilter){if(dialog)closeDialog();openHistory(subject);return;}
  if(kind==='history')kind='filter-history';
  if(['history','almanac','filter-history'].includes(kind)&&!isAdmin())return;
  if(!['detail','source-detail','group','day','history','download'].includes(kind)&&!isEditable())return;
  if(kind==='detail'){const match=treeBase().find(a=>a.displayMembers.some(m=>m.id===subject));if(match?.displayMembers.length>1){kind='group';subject=match.id;}}
  const stack=fromFilter?(dialog?.stack||(trigger?.closest?.('[data-filter-layer]')?.dataset.layerSide==='right'?almanacLayers:filterLayers)):null,layer=stack?.get(stack===almanacLayers?'planning-almanac-dialog':'planning-filter-dialog'),parent=trigger?.closest?.('[data-filter-layer]'),scrollBody=parent?.querySelector('.offcanvas-body');
  const openingLayer=layer&&!dialog?.layer;
  dialog={kind,subject,draft,layer,stack,trigger:dialog?.trigger||rememberFocusTarget(trigger),returnScroll:dialog?.returnScroll||(scrollBody?{element:scrollBody,top:scrollBody.scrollTop}:null)};
  syncLayerInteraction();renderDialog();if(openingLayer)stack.open(layer.element.id,trigger);
 }
 function finishDialog(closing){
  if(dialog!==closing)return;
  const modal=host('modal');modal.replaceChildren();if(!closing.layer)modal.hidden=true;
  if(closing.parent){dialog=closing.parent;host('modal').inert=false;syncLayerInteraction();renderAccessButtons();return;}
  dialog=null;renderAccessButtons();
  document.body.classList.remove('planning-dialog-open');document.body.style.overflow=previousBodyOverflow;syncLayerInteraction();
  if(closing.returnScroll)closing.returnScroll.element.scrollTop=closing.returnScroll.top;
  if(!closing.layer&&!confirmation&&!restoreFocusTarget(closing.trigger,document.body)&&closing.trigger?.panelId)element.querySelector('[data-panel="'+closing.trigger.panelId+'"] [data-planning-command="activity"]')?.focus({preventScroll:true});
 }
 function closeDialog(){
  if(!dialog)return;const closing=dialog;closeActivityTile(host('modal').querySelector('form'),{immediate:true,restoreFocus:false});
  if(closing.layer)closing.stack.close(closing.layer.element.id);else finishDialog(closing);
 }
 function openAreaFromActivity(trigger){
  const parent=dialog,stack=parent.stack||almanacLayers,id=stack===filterLayers?'planning-filter-area-dialog':'planning-right-area-dialog';
  let layer=stack.get(id);
  if(!layer){layer=stack.create({id,title:'Agregar área',onRequestClose:closeDialog,onClosed:()=>{if(dialog?.layer===layer)finishDialog(dialog);},initialFocus:()=>layer.element.querySelector('[name]')});layer.element.classList.add('planning-dialog');}
  host('modal').inert=true;
  dialog={kind:'area',layer,stack,parent,trigger:rememberFocusTarget(trigger)};
  renderDialog();stack.open(id,trigger);syncLayerInteraction();
 }
 function field(label,name,type,value='',extra=''){return `<label class="planning-form-field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value??'')}" ${extra}></label>`;}
 function formContent(){
  const s=ui(),p=model(),data=dialog?.subject,cat=getCats(p);
  if(dialog.kind==='filter-history')return {title:'Historial de actividad',body:historyContent(service.getHistory(data))};
  if(dialog.kind==='rename'){
   const a=p.activities.find(a=>a.id===data&&!a.deletedAt);
   return {title:'Renombrar actividad',body:`<p class="planning-form-note">Se cambiarán todas las fechas de este nombre en ${esc(cat[a.category]?.label||a.category)}. Puedes deshacer el conjunto desde Historial.</p>${field('Nombre de la actividad','title','text',a.title,'required maxlength="120"')}<button type="submit" class="btn btn-primary">Guardar nombre</button>`};
  }
  if(dialog.kind==='download')return {title:'Descargar a mi calendario (.ics)',body:'<button type="button" class="btn btn-primary" data-download-choice="visible">Lo que estoy viendo</button> <button type="button" class="btn btn-outline-secondary" data-download-choice="favorites">Solo mis favoritas</button>'};
  if(dialog.kind==='calendar'){
   const c=p.calendars.find(c=>c.id===data),groups=[...new Set(['Ingresantes','Regulares','Titulación',...p.calendars.filter(c=>!c.deletedAt).map(c=>c.group)])].filter(Boolean);
   return {title:c?'Editar calendario':'Crear calendario',body:field('Nombre','name','text',c?.name||'','required maxlength="120"')+'<label class="planning-form-field"><span>Grupo</span><select name="group" data-calendar-group>'+options(groups.map(g=>[g,g]),c?.group||'Ingresantes')+'</select></label><button type="button" class="planning-inline-add" data-new-group><i class="bi bi-plus-lg" aria-hidden="true"></i> Nuevo</button><div class="planning-new-category planning-new-group" data-group-editor hidden><label>Nombre del grupo<input type="text" data-group-name maxlength="70" autocomplete="off" placeholder="Ej.: Cursos de extensión"></label><button type="button" class="planning-inline-save" data-save-group>Crear y seleccionar</button><small class="planning-inline-error" data-group-error role="alert"></small></div><label class="planning-form-field"><span>Visibilidad</span><select name="type" required>'+options([['academic','Público'],['administrative','Administrativo']],c?.type||'academic')+'</select></label>'+field('Fecha inicial','start','date',c?.start||s.year+'-01-01','required')+field('Fecha final','end','date',c?.end||s.year+'-12-31','required')+'<p class="planning-form-note">'+(c?'Las asignaciones de actividades se conservan.':'Se crea como borrador.')+'</p><button type="submit" class="btn btn-primary">Guardar calendario</button>'};
  }
  if(dialog.kind==='area')return {title:'Agregar área',body:`<p class="planning-form-note">Selecciona la dirección del área.</p>${field('Nombre del área','name','text','','required maxlength="70"')}<label class="planning-form-field"><span>Dirección</span><select name="directionId" required>${options(p.directions.map(x=>[x.id,directionOptionLabel(x)]),s.ownDirectionId)}</select></label><button type="submit" class="btn btn-primary w-100">Agregar área</button>`};
  if(dialog.kind==='category')return {title:'Crear categoría',body:`${field('Nombre de categoría','name','text','','required maxlength="70"')}${field('Color','color','color','#246b9b','required')}<button type="submit" class="btn btn-primary w-100">Guardar categoría</button>`};
  if(dialog.kind==='activity'){
   const a=data&&p.activities.find(x=>x.id===data),proposed=dialog.draft||{};const defaults=activityDefaults(p,s),day=proposed.start??defaults.day;
   const assigned=a?.areaIds||proposed.areaIds||defaults.areaIds;
   return {title:a?'Modificar actividad':'Agregar actividad',body:`${field('Nombre de la actividad','title','text',a?.title||proposed.title||'','required maxlength="120"')}<div class="planning-form-row">${field('Fecha inicial','start','date',a?.start||day,'required')}${field('Fecha final','end','date',a?.end??proposed.end??day,'required')}</div><label><input type="checkbox" data-single-date ${!a||a.start===a.end?'checked':''}> Fecha única</label><div class="planning-form-field"><span><label for="planning-activity-category">Categoría</label></span><div class="planning-category-picker"><select id="planning-activity-category" name="category" required data-activity-category>${options(Object.entries(cat).filter(([id])=>id!=='sin_clasificar').map(([id,c])=>[id,c.label]),a?.category==='sin_clasificar'?'clases':a?.category||proposed.category||'clases')}</select><button type="button" class="planning-inline-add" data-planning-command="new-category" aria-expanded="false" aria-controls="planning-new-category"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nueva</button></div><div class="planning-new-category" id="planning-new-category" data-planning-host="new-category" hidden><label>Nombre de categoría<input type="text" data-new-category-name maxlength="70" autocomplete="off" placeholder="Ej.: Ceremonias"></label><label>Color<input type="color" data-new-category-color value="#246b9b" aria-label="Color de la nueva categoría"></label><button type="button" class="planning-inline-save" data-planning-command="save-inline-category">Crear y seleccionar</button><div class="planning-inline-error" role="alert" data-inline-category-error hidden></div></div></div><label class="planning-form-field"><span>Visibilidad</span><select name="audience">${options([['public','Pública'],['internal','Administrativa']],a?.audience||proposed.audience||'public')}</select></label><fieldset class="planning-areas-field" data-responsibility-areas><legend>Áreas responsables</legend><button type="button" class="btn btn-outline-primary mb-2" data-planning-command="area" data-area-create><i class="bi bi-plus-lg" aria-hidden="true"></i> Nueva</button><input type="search" class="planning-area-search" data-area-search placeholder="Buscar área…" aria-label="Buscar área responsable">${p.areas.length?[...p.areas].sort((a,b)=>Number(b.id===institutionalArea(p)?.id)-Number(a.id===institutionalArea(p)?.id)).map(area=>areaOptionMarkup(area,p,assigned)).join(''):'<p class="planning-form-note">No hay áreas disponibles.</p>'}</fieldset><fieldset class="planning-areas-field" data-calendar-choices><legend>Calendarios</legend><input type="search" class="planning-area-search" data-calendar-search placeholder="Buscar calendario…" aria-label="Buscar calendario">${visibleCalendars(p,'administrativo').map(c=>`<label data-calendar-name="${esc(c.name)}"><input type="checkbox" name="calendarIds" value="${escapeHtml(c.id)}" ${(a?.calendarIds||proposed.calendarIds||defaults.calendarIds).includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('')}</fieldset><div class="planning-form-actions">${a?'<button type="button" class="btn btn-outline-danger" data-delete-current>Retirar actividad</button>':''}<button type="submit" class="btn btn-primary">${a?'Guardar cambios':'Registrar actividad'}</button></div>${a?'<p class="planning-form-note">Las fechas pueden cambiar y el historial conserva los valores anteriores.</p>':''}`};
  }
  if(dialog.kind==='day'){
   const day=data;const items=currentList().filter(a=>a.start<=day&&a.end>=day);
   const holiday=expandHolidays(p.almanaque,day,day)[0];
   const almanac=holiday?`<p class="planning-form-note"><strong>${holidayTypes[holiday.tipo]}</strong> · ${escapeHtml(holiday.nombre)}</p>`:'';
   const controls=isAdmin()?`<div class="planning-form-actions"><button type="button" class="btn btn-primary" data-activity-day="${day}"><i class="bi bi-plus-lg" aria-hidden="true"></i> Actividad</button></div>`:'';
   return {title:`Detalle del día · ${formatDate(day)}`,body:almanac+controls+(items.length?items.map(a=>`<button type="button" class="planning-day-item" data-detail="${esc(a.id)}">${esc(a.title)} <small>${groupsFor(a).length?`Grupos: ${esc(groupsFor(a).join(', '))}`:''}</small></button>`).join(''):'<p>Sin actividades visibles en esta fecha.</p>')};
  }
  if(dialog.kind==='almanac'){const type=dialog.draft?.tipo||'feriado';return {title:holidayTypes[type],body:almanacFormContent(p.almanaque,{type,editingId:dialog.draft?.holidayId})};}
  if(dialog.kind==='group'){
   const group=treeBase().find(a=>a.id===data);
   if(!group)return {title:'Actividad',body:'<p>La actividad no está disponible con los filtros actuales.</p>'};
   return {title:'Actividad coincidente',body:`<h3 class="planning-detail-title">${esc(group.title)}</h3><p class="planning-form-note">Grupos: ${esc([...new Set(group.displayMembers.flatMap(groupsFor))].join(', '))}</p>${group.displayMembers.map(a=>`<button type="button" class="planning-day-item" data-detail-source="${esc(a.id)}">${esc(groupsFor(a).join(', ')||'Registro')} <small>Ver detalle</small></button>`).join('')}`};
  }
  if(dialog.kind==='detail'||dialog.kind==='source-detail'){
   const a=p.activities.find(x=>x.id===data&&!x.deletedAt);if(!a||(!isAdmin()&&a.audience!=='public'))return {title:'Detalle',body:'<p>Actividad no encontrada.</p>'};
   const areas=a.areaIds.map(id=>p.areas.find(x=>x.id===id)?.name||id);
   return {title:'Detalle de actividad',body:`<h3 class="planning-detail-title">${esc(a.title)}</h3><dl class="planning-detail"><dt>Categoría</dt><dd>${esc(getCats(p)[a.category]?.label||a.category)}</dd><dt>Inicio</dt><dd>${esc(formatDate(a.start))}</dd><dt>Fin</dt><dd>${esc(formatDate(a.end))}</dd><dt>Visibilidad</dt><dd>${a.audience==='public'?'Pública':'Administrativa'}</dd><dt>Área responsable</dt><dd>${a.responsibilityType==='institutional'?'Institucional':areas.length?esc(areas.join(', ')):'Pendiente de asignación'}</dd></dl>${groupsFor(a).length?`<section class="planning-detail-groups"><h3>Grupos</h3><p>${esc(groupsFor(a).join(', '))}</p></section>`:''}<div class="planning-form-actions">${importantButton(a,true)}${isAdmin()?`<button type="button" class="btn btn-outline-secondary" data-history="${esc(a.id)}">Ver historial local</button>`:''}${isEditable()?`<button type="button" class="btn btn-primary" data-edit-current="${esc(a.id)}">Editar actividad</button>`:''}</div>`};
  }
  return {title:'Información',body:'<p>Sin contenido.</p>'};
 }
 function renderDialog(){
  renderAccessButtons();const modal=host('modal');if(!dialog){closeDialog();return;}const {title,body}=formContent();
  if(!dialog.parent)previousBodyOverflow=modal.hidden?document.body.style.overflow:previousBodyOverflow;
  if(!dialog.layer)modal.hidden=false;document.body.classList.add('planning-dialog-open');document.body.style.overflow='hidden';
  if(dialog.layer){
   modal.classList.toggle('planning-readable-detail',['detail','source-detail','group'].includes(dialog.kind));modal.setAttribute('aria-label',title);
   modal.innerHTML=filterLayerHeader(title,modal.id)+'<div class="offcanvas-body planning-dialog-scroll"><form data-planning-form>'+body+'<div class="alert alert-danger small" data-dialog-error role="alert" hidden></div><div class="planning-form-actions"><button type="button" class="btn btn-outline-secondary" data-cancel-form>Cancelar</button></div></form></div>';
  }else{
  modal.innerHTML=`<div class="planning-backdrop" data-dismiss-dialog></div><section class="planning-dialog ${['day','detail','source-detail','group'].includes(dialog.kind)?'planning-readable-detail':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h2>${esc(title)}</h2><button type="button" data-dismiss-dialog aria-label="Cerrar panel">×</button></header><div class="planning-dialog-scroll"><form data-planning-form>${body}<div class="alert alert-danger small" data-dialog-error role="alert" hidden></div></form></div></section>`;
  }
  if(dialog.kind==='activity'&&isAdmin()){
   const a=model().activities.find(a=>a.id===dialog.subject),selected=predecessorIds(a),candidates=model().activities.filter(p=>p.id!==a?.id&&(!p.deletedAt||selected.includes(p.id))).sort((a,b)=>a.activityNumber-b.activityNumber);
   modal.querySelector('.planning-form-actions').insertAdjacentHTML('beforebegin',`<fieldset class="planning-areas-field"><legend>Predecesoras</legend><div class="planning-predecessor-tags" data-dependency-tags>${selected.map(id=>dependencyTag(model().activities.find(p=>p.id===id))).join('')}</div><input type="search" class="planning-area-search" data-dependency-search placeholder="Buscar por Id, nombre o fechas…" aria-label="Buscar predecesoras por Id, nombre o fechas"><label class="planning-form-field"><span>Agregar predecesora (opcional)</span><select data-dependency-select>${options([['','Seleccionar actividad…'],...candidates.map(p=>[p.id,`${p.activityNumber} · ${p.title} · ${short(p.start)}${p.end===p.start?'':' – '+short(p.end)}${p.deletedAt?' (retirada)':''}`])],'')}</select></label></fieldset>`);
   refreshDependencyOptions(modal.querySelector('form'));
   mountActivityTiles(modal.querySelector('form'),model());
  }
  if(isAdmin()&&['detail','source-detail'].includes(dialog.kind)){
   const a=model().activities.find(a=>a.id===dialog.subject),parents=predecessorIds(a).map(id=>model().activities.find(p=>p.id===id&&!p.deletedAt)).filter(Boolean),following=model().activities.filter(p=>predecessorIds(p).includes(a?.id)&&!p.deletedAt);
   const label=p=>`<button type="button" class="planning-dependency-link" data-detail="${esc(p.id)}">${esc(p.activityNumber)} · ${esc(p.title)} · ${esc(short(p.start))}${p.end===p.start?'':' – '+esc(short(p.end))}</button>`;
   modal.querySelector('.planning-detail')?.insertAdjacentHTML('beforeend',`<dt>Id</dt><dd>${esc(a?.activityNumber)}</dd><dt>Predecesoras:</dt><dd>${parents.map(label).join('<br>')||'Ninguna'}</dd><dt>Sucesoras:</dt><dd>${following.map(label).join('<br>')||'Ninguna'}</dd>`);
  }
  syncActivityFields(modal.querySelector('form'));
  if(dialog.kind==='almanac'){modal.querySelector('form').noValidate=true;syncAlmanacForm(modal.querySelector('form'));}
  // El foco pertenece a esta apertura: no dejar callbacks que puedan intervenir
  // después de que el usuario empiece a escribir o pulse la siguiente fila.
  const initial=modal.querySelector('[name]:not([type="hidden"]):not([readonly]):not(:disabled)')||modal.querySelector('header button');
  initial?.focus({preventScroll:true});
 }
 function dependencyTag(a){return `<span class="planning-predecessor-tag"><input type="hidden" name="predecessorIds" value="${esc(a.id)}">${esc(a.activityNumber)} · ${esc(a.title)}<button type="button" data-remove-predecessor="${esc(a.id)}" aria-label="Quitar predecesora ${esc(a.title)}">×</button></span>`;}
 function refreshDependencyOptions(form){
  const selected=new FormData(form).getAll('predecessorIds'),q=activityNameKey(form.querySelector('[data-dependency-search]').value);
  form.querySelectorAll('[data-dependency-select] option').forEach(option=>{option.disabled=selected.includes(option.value);option.hidden=!!option.value&&(option.disabled||!activityNameKey(option.textContent).includes(q));});
 }
 function addPredecessor(select){
  if(!select.value)return;
  const form=select.form,error=form.querySelector('[data-dialog-error]'),a=model().activities.find(a=>a.id===dialog.subject);
  try{
   const ids=[...new FormData(form).getAll('predecessorIds'),select.value];
   validateDependency({...a,id:a?.id||'new-activity',predecessorIds:ids},model());
   form.querySelector('[data-dependency-tags]').insertAdjacentHTML('beforeend',dependencyTag(model().activities.find(a=>a.id===select.value)));
   error.hidden=true;form.querySelector('[data-activity-section="predecessors"] [data-tile-error]')?.setAttribute('hidden','');
  }catch(err){error.hidden=showActivityTileError(form,'predecessors',err.message);if(!error.hidden){error.textContent=err.message;error.hidden=false;}}
  select.value='';refreshDependencyOptions(form);updateActivityTiles(form,model());
 }
 async function createCategoryFromActivity(){
  const modal=host('modal'),panel=host('new-category');
  if(!dialog||dialog.kind!=='activity'||!panel||!isEditable())return;
  const name=panel.querySelector('[data-new-category-name]')?.value||'';
  const color=panel.querySelector('[data-new-category-color]')?.value||'';
  const error=panel.querySelector('[data-inline-category-error]');
  const save=panel.querySelector('[data-planning-command="save-inline-category"]');
  const form=modal.querySelector('[data-planning-form]');
  const submit=form?.querySelector('[type="submit"]');
  error.hidden=true;save.disabled=true;if(submit)submit.disabled=true;
  try{
   const knownIds=new Set(model().categories.map(c=>c.id));
   const next=await service.addCategory({name,color});
   const created=next.categories.find(c=>!knownIds.has(c.id));
   if(!created)throw Error('No se pudo seleccionar la categoría recién creada.');
   const select=form.querySelector('[data-activity-category]');
   select.add(new Option(created.label,created.id));
   select.value=created.id;
   panel.hidden=true;
   const toggle=form.querySelector('[data-planning-command="new-category"]');
   toggle.setAttribute('aria-expanded','false');
   notify('Categoría creada y seleccionada. Continúa registrando la actividad.');
  }catch(err){error.textContent=err.message;error.hidden=false;}
  finally{if(save.isConnected)save.disabled=false;if(submit?.isConnected)submit.disabled=false;}
 }
 function syncActivityFields(form){
  if(!form?.querySelector('[data-single-date]'))return;
  const single=form.querySelector('[data-single-date]').checked;
  form.elements.end.closest('label').hidden=single;if(single)form.elements.end.value=form.elements.start.value;
  updateActivityTiles(form,model());
 }
 async function submitForm(form,allowOutside=false){
  syncActivityFields(form);
  const data=Object.fromEntries(new FormData(form).entries()),kind=dialog.kind,subject=dialog.subject;
  const error=form.querySelector('[data-dialog-error]');error.hidden=true;form.querySelectorAll('[data-tile-error]').forEach(item=>item.hidden=true);
  const save=form.querySelector('[type="submit"]');if(save)save.disabled=true;
  try{
   if(kind==='activity'){
    const before=subject?model().activities.find(a=>a.id===subject):null;
    const outside=outsideCalendars(model(),{start:data.start,end:data.end,calendarIds:new FormData(form).getAll('calendarIds')});
    if(!allowOutside&&outside.length){openConfirmation({title:'Fechas de la actividad',name:data.title,message:outside.map(c=>`Queda fuera de las fechas de ${c.name} (${short(c.start)} a ${short(c.end)}) y no se verá en él.`).join(' '),label:'Guardar igual',danger:false,run:async()=>{closeConfirmation(false);await submitForm(form,true);}});host('confirmation').querySelector('button[data-cancel-confirmation]').textContent='Corregir fechas';return;}
    const areaIds=new FormData(form).getAll('areaIds');
    const next=await service.saveActivity({...before,title:data.title.trim(),start:data.start,end:data.end,category:data.category,audience:data.audience,responsibilityType:'area',predecessorIds:new FormData(form).getAll('predecessorIds'),calendarIds:[...new FormData(form).getAll('calendarIds'),...(before?.calendarIds||[]).filter(id=>model().calendars.some(c=>c.id===id&&c.deletedAt))],areaIds});
    const saved=subject?next.activities.find(a=>a.id===subject):next.activities.at(-1);
    const schedulingChanged=!before||['start','end','predecessorIds'].some(key=>JSON.stringify(before[key])!==JSON.stringify(saved[key]));
    closeDialog();
    if(schedulingChanged)offerSuccessorMoves(saved.id);
    const reason=hiddenActivityReason(model(),ui(),saved);
    notify(reason?`Guardada. No aparece en esta vista por ${reason}.`:'Actividad guardada.');
    if(reason){const button=document.createElement('button');button.type='button';button.className='btn btn-light';button.dataset.revealActivity=saved.id;button.textContent='Ver actividad';host('notice').append(' ',button);clearTimeout(noticeTimeout);}
    return;
   }
   else if(kind==='rename'){
    const before=model().activities.find(a=>a.id===subject),selection=selectedNames(filterBase(),ui());
    await service.renameActivityName(before.category,before.title,data.title);
    remapNameSelection(before.title,data.title,selection);
    keepRenamedNameVisible({...before,title:data.title.trim()});
    closeDialog();notify('Nombre actualizado. Puedes deshacer todas sus fechas desde Historial.');return;
   }
   else if(kind==='calendar'){const fromFilters=!!dialog.layer,next=await service.saveCalendar({...data,...(subject?{id:subject}:{})}),id=subject||next.calendars.at(-1).id;if(fromFilters){filterSearch.calendars='';element.querySelector('[data-filter-search="calendars"]').value='';calendarExpanded.add(next.calendars.find(calendar=>calendar.id===id).group);}dispatch({calendarIds:fromFilters?[...new Set([...selectedCalendarIds(ui()),id])]:[id],visibleMonth:'all',selectedDay:null});}
   else if(kind==='almanac'){
    const previousIds=new Set(model().almanaque.map(h=>h.id)),payload=readAlmanacForm(form),next=await service.addHoliday({...payload,referenceYear:ui().year}),entry=next.almanaque.find(h=>payload.id?h.id===payload.id:!previousIds.has(h.id));
    closeDialog();renderAlmanac();
    [...almanacLayers.get('planning-almanac-panel').element.querySelectorAll('[data-holiday-record]')].find(row=>row.dataset.holidayRecord===entry?.id)?.scrollIntoView({block:'nearest'});
    notify('Día no laborable agregado al almanaque. Puedes deshacerlo desde Historial.');return;
   }
   else if(kind==='area'){
    const ids=new Set(model().areas.map(area=>area.id)),next=await service.addArea(data),created=next.areas.find(area=>!ids.has(area.id));
    if(dialog.parent&&created){const form=dialog.parent.layer?.element.querySelector('form')||element.querySelector('[data-planning-host="modal"] form'),section=form.querySelector('[data-responsibility-areas]');section.querySelector('[data-tile-error]').insertAdjacentHTML('beforebegin',areaOptionMarkup(created,next,[created.id]));updateActivityTiles(form,next);}
   }
   else if(kind==='category')await service.addCategory(data);
   closeDialog();notify('Datos guardados en este navegador.');
  }catch(err){const section=kind==='activity'&&activityErrorSection(err.message);if(!section||!showActivityTileError(form,section,err.message)){error.textContent=err.message;error.hidden=false;}}finally{if(save?.isConnected)save.disabled=false;}
 }
 const onClick=e=>{
  const filterOpen=e.target.closest('[data-filter-open]');if(filterOpen){openFilterSheet(filterOpen.dataset.filterOpen,filterOpen);return;}
  if(e.target.closest('[data-clear-dates]')){dispatch({dateFrom:'',dateTo:'',visibleMonth:'all',selectedDay:null});host('scope').querySelector('[data-date-from]').focus({preventScroll:true});return;}
  const choose=e.target.closest('[data-choose-favorites]');if(choose&&isStudent()){openFavoritesChoices(choose);return;}
  const viewScope=e.target.closest('[data-view-scope]');if(viewScope&&isAdmin()){if(viewScope.dataset.viewScope!==ui().viewScope)dispatch({viewScope:viewScope.dataset.viewScope,selectedDay:null});return;}
  const calendarToggle=e.target.closest('[data-calendar-toggle]');if(calendarToggle){const key=calendarToggle.dataset.calendarToggle;calendarExpanded.has(key)?calendarExpanded.delete(key):calendarExpanded.add(key);renderSidebar();[...element.querySelectorAll('[data-calendar-toggle]')].find(b=>b.dataset.calendarToggle===key)?.focus({preventScroll:true});return;}
  const organizationToggle=e.target.closest('[data-organization-toggle]');if(organizationToggle){const id=organizationToggle.dataset.organizationToggle;organizationExpanded.has(id)?organizationExpanded.delete(id):organizationExpanded.add(id);renderSidebar();[...element.querySelectorAll('[data-organization-toggle]')].find(b=>b.dataset.organizationToggle===id)?.focus({preventScroll:true});return;}
  const dayCreate=e.target.closest('[data-activity-day]');if(dayCreate&&isAdmin()){
   const day=dayCreate.dataset.activityDay;
   closeDialog();dockPanels.find(p=>p.id===activityPanelId())?.instance.show(element.querySelector('[data-panel-access="'+activityPanelId()+'"]'));
   if(isAdmin())openFilterSheet('activities',element.querySelector('[data-filter-open="activities"]'));
   const trigger=activityCreateButton();
   openDialog('activity',null,{start:day,end:day},trigger);return;
  }
  const reveal=e.target.closest('[data-reveal-activity]');if(reveal&&!confirmation){const id=reveal.dataset.revealActivity,view=ui().view;search='';host('tools').querySelector('[data-search]').value='';dispatch({...dependencyNavigation(model(),ui(),id,++jumpSequence),view,selectedDay:null});dispatch({highlightedActivityIds:[id]});host('notice').hidden=true;requestAnimationFrame(()=>{element.querySelector('.highlighted-band,.highlighted-row')?.scrollIntoView({block:'center'});});return;}
  if(e.target.closest('[data-cancel-confirmation]')){if(!confirmation?.busy){if(e.target.closest('[data-keep-successors]'))notify('Datos guardados. Las fechas se conservan y los conflictos se muestran en rojo.',{preserveActivityLink:true});closeConfirmation();}return;}
  if(e.target.closest('[data-accept-confirmation]')){void acceptConfirmation();return;}
  if(confirmation){e.preventDefault();return;}
  const treeAction=e.target.closest('[data-tree-add-category],[data-tree-add-date],[data-tree-rename]');
  if(treeAction){
   if(!isAdmin())return;
   if(treeAction.hasAttribute('data-tree-add-category')){openDialog('activity',null,{category:treeAction.dataset.treeAddCategory},treeAction);return;}
   const a=model().activities.find(a=>a.id===(treeAction.dataset.treeAddDate||treeAction.dataset.treeRename)&&!a.deletedAt);if(!a)return;
   if(treeAction.hasAttribute('data-tree-add-date'))openDialog('activity',null,newActivityDateDraft(a),treeAction);else openDialog('rename',a.id,null,treeAction);
   return;
  }
  const treeToggle=e.target.closest('[data-tree-toggle]');if(treeToggle){const key=treeToggle.dataset.treeToggle,isExpander=treeToggle.classList.contains('planning-tree-expander'),open=treeToggle.getAttribute('aria-expanded')==='true',next=toggleActivityTreeNode({expanded:treeExpanded,collapsed:treeSearchClosed,key,open,search});treeExpanded=next.expanded;treeSearchClosed=next.collapsed;renderActivityTreeTransition(host('activity-list'),renderList);[...host('activity-list').querySelectorAll('[data-tree-toggle]')].find(button=>!button.closest('[inert]')&&button.dataset.treeToggle===key&&button.classList.contains('planning-tree-expander')===isExpander)?.focus({preventScroll:true});return;}
  if(e.target.closest('[data-clear-selection]')){clearNameSelection();return;}
  const tile=e.target.closest('[data-activity-tile]');if(tile){openActivityTile(tile.form,tile.getAttribute('aria-expanded')==='true'?null:tile.dataset.activityTile);return;}
  const holidayTile=e.target.closest('[data-holiday-type-tile]');if(holidayTile&&isAdmin()){openDialog('almanac',null,{tipo:holidayTile.dataset.holidayTypeTile},holidayTile);return;}
  const removeHolidayYear=e.target.closest('[data-remove-holiday-year]');if(removeHolidayYear){confirmRemoveHoliday(removeHolidayYear.dataset.holidayId,removeHolidayYear.dataset.removeHolidayYear);return;}
  const removeHoliday=e.target.closest('[data-remove-holiday]');if(removeHoliday){confirmRemoveHoliday(removeHoliday.dataset.removeHoliday);return;}
  const addHolidayYear=e.target.closest('[data-holiday-add-year]');if(addHolidayYear&&isAdmin()){const holiday=model().almanaque.find(item=>item.id===addHolidayYear.dataset.holidayAddYear);openDialog('almanac',null,{holidayId:holiday.id,tipo:holiday.tipo},addHolidayYear);return;}
  const removePredecessor=e.target.closest('[data-remove-predecessor]');if(removePredecessor){const form=removePredecessor.closest('form');removePredecessor.closest('.planning-predecessor-tag').remove();refreshDependencyOptions(form);updateActivityTiles(form,model());return;}
  const highlight=e.target.closest('[data-highlight]');if(highlight){toggleHighlight(highlight.dataset.highlight);return;}
  const undo=e.target.closest('[data-undo-change]');if(undo){confirmUndo(undo.dataset.undoChange);return;}
  const important=e.target.closest('[data-important]');if(important){toggleImportant(important.dataset.important);return;}
  if(e.target.closest('[data-download-calendar]')){if(isStudent())openDialog('download');return;}
  const download=e.target.closest('[data-download-choice]');if(download){downloadCalendar(download.dataset.downloadChoice==='favorites');closeDialog();return;}
  const tab=e.target.closest('[data-list-tab]');if(tab){listTab=tab.dataset.listTab;renderList();return;}
  if(e.target.closest('[data-edit-calendar]')){openDialog('calendar',selectedCalendarIds(ui())[0]);return;}
  if(e.target.closest('[data-retire-calendar]')&&isAdmin()){const c=model().calendars.find(c=>c.id===selectedCalendarIds(ui())[0]);if(c)openConfirmation({title:'Retirar calendario',name:c.name,dates:short(c.start)+' – '+short(c.end),message:'Las actividades se conservan. Podrás deshacer este retiro desde Historial.',run:async()=>{await service.deleteCalendar(c.id);notify('Calendario retirado.');}});return;}
  if(e.target.closest('[data-publish-calendar]')&&isAdmin()){
   const calendar=selectedCalendars(model(),ui())[0];
   if(calendar&&calendarStatus(calendar)==='borrador'){
    openConfirmation({title:'Publicar calendario',name:'',message:`¿Publicar «${calendar.name}»? ${calendar.type==='administrative'?'Seguirá visible solo para administración.':'Lo verán alumnos y público.'}`,label:'Publicar',danger:false,run:async()=>{await service.publishCalendar(calendar.id);notify('Calendario publicado.');}});
    confirmation.fallback=rememberFocusTarget(element.querySelector('[data-edit-calendar]'));
   }
   return;
  }
  if(e.target.closest('[data-new-group]')){host('modal').querySelector('[data-group-editor]').hidden=false;host('modal').querySelector('[data-group-name]').focus();return;}
  if(e.target.closest('[data-save-group]')){const input=host('modal').querySelector('[data-group-name]'),name=input.value.trim(),select=host('modal').querySelector('[data-calendar-group]');if(!name){host('modal').querySelector('[data-group-error]').textContent='Indica un nombre de grupo.';return;}const found=[...select.options].find(o=>activityNameKey(o.value)===activityNameKey(name));if(!found)select.add(new Option(name,name));select.value=found?.value||name;host('modal').querySelector('[data-group-editor]').hidden=true;return;}
  if(e.target.closest('[data-dismiss-dialog],[data-cancel-form]')){if(!closeActivityTile(host('modal').querySelector('form')))closeDialog();return;}
  const event=e.target.closest('[data-open-activity]');if(event){openDialog('detail',event.dataset.openActivity,null,event);return;}
  const nav=e.target.closest('[data-nav-year]');if(nav){if(nav.disabled||timeQuery(ui()).valid)return;const year=ui().year+Number(nav.dataset.navYear);if(year>=2000&&year<=2100){dispatch({year,visibleMonth:'all'});host('scope').querySelector(`[data-nav-year="${nav.dataset.navYear}"]`)?.focus({preventScroll:true});}return;}
  const vis=e.target.closest('[data-planning-view]');if(vis){if(vis.dataset.planningView==='gantt'){if(!isAdmin())return;if(ui().compactPanels){notify(GANTT_MOBILE_MESSAGE);return;}}dispatch({view:vis.dataset.planningView,ganttActivityKey:null});return;}
  const commandButton=e.target.closest('[data-planning-command]'),command=commandButton?.dataset.planningCommand;
  const openPanel=e.target.closest('[data-open-panel]');
  if(openPanel){const id=openPanel.dataset.openPanel;if(id==='history'){if(!isAdmin())return;historySubject=null;renderHistory();}const panel=dockPanels.find(panel=>panel.id===id);if(ui().dock.panels[id].open)panel?.instance.hide();else panel?.instance.show(openPanel);renderAccessButtons();return;}
  if(command==='new-category'){
   const panel=host('new-category');if(!panel)return;
   panel.hidden=!panel.hidden;
   e.target.setAttribute('aria-expanded',String(!panel.hidden));
   if(!panel.hidden)panel.querySelector('[data-new-category-name]')?.focus();
   return;
  }
  if(command==='save-inline-category'){void createCategoryFromActivity();return;}
  if(command==='history'){if(ui().dock.panels.history.open)dockPanels.find(p=>p.id==='history')?.instance.hide();else openHistory();renderAccessButtons();return;}
  if(command==='almanac'){openAlmanac(commandButton);return;}
  if(command==='area'&&dialog?.kind==='activity'){openAreaFromActivity(commandButton);return;}
  if(command==='activity'||command==='almanac'||command==='calendar'||command==='area'||command==='category'||command==='history'){openDialog(command,null,null,commandButton);return;}
  const act=e.target.closest('[data-detail]');if(act){openDialog('detail',act.dataset.detail);return;}
  const sourceDetail=e.target.closest('[data-detail-source]');if(sourceDetail){openDialog('source-detail',sourceDetail.dataset.detailSource);return;}
  const hist=e.target.closest('[data-history]');if(hist){if(isAdmin())openDialog('history',hist.dataset.history);return;}
  const edit=e.target.closest('[data-edit-current]');if(edit){openDialog('activity',edit.dataset.editCurrent,null,edit);return;}
  if(e.target.closest('[data-delete-current]')&&isEditable()&&dialog?.subject)confirmRetirement(dialog.subject);
 };
 function onChange(e){
  if(e.target.matches('[data-filter-all]')){const kind=e.target.dataset.filterAll,key=kind==='calendars'?'calendarIds':'organizationAreaIds',ids=kind==='calendars'?selectedCalendarIds(ui()):ui().organizationAreaIds||[];dispatch({[key]:selectVisible(ids,visibleFilterIds(kind),e.target.checked)});element.querySelector('[data-filter-all="'+kind+'"]').focus({preventScroll:true});return;}
  if(e.target.matches('[data-holiday-type],[data-holiday-recurrence]')){syncAlmanacForm(e.target.form,{proposeRecurrence:e.target.matches('[data-holiday-type]')});return;}
  if(e.target.matches('[data-only-favorites]')){favoritesGuide?.close();dispatch({onlyFavorites:e.target.checked,visibleMonth:'all'});host('student-calendar-filter').querySelector('[data-only-favorites]').focus({preventScroll:true});return;}
  if(e.target.matches('[data-calendar-choice],[data-calendar-filter-group]')){
   let ids=selectedCalendarIds(ui());const input=e.target,group=input.dataset.calendarFilterGroup;
   const changed=group?visibleCalendarGroups().find(g=>g.name===group).calendars.map(c=>c.id):[input.value];
   ids=input.checked?[...new Set([...ids,...changed])]:ids.filter(id=>!changed.includes(id));
   dispatch({calendarIds:ids,visibleMonth:'all',selectedDay:null});
   [...element.querySelectorAll(group?'[data-calendar-filter-group]':'[data-calendar-choice]')].find(node=>group?node.dataset.calendarFilterGroup===group:node.value===input.value)?.focus({preventScroll:true});return;
  }
  if(e.target.matches('[data-organization-area],[data-organization-direction]')){
   const input=e.target,value=input.value,direction=input.hasAttribute('data-organization-direction');
   const changed=direction?visibleOrganizationGroups().find(group=>group.id===value).areas.map(area=>area.id):[value];
   const ids=ui().organizationAreaIds||[];
   dispatch({organizationAreaIds:input.checked?[...new Set([...ids,...changed])]:ids.filter(id=>!changed.includes(id))});
   [...element.querySelectorAll(direction?'[data-organization-direction]':'[data-organization-area]')].find(node=>node.value===value)?.focus({preventScroll:true});return;
  }
  if(e.target.matches('[data-single-date],[name="start"],[name="areaIds"]')){syncActivityFields(e.target.form);return;}
  if(e.target.matches('[name="calendarIds"]')){updateActivityTiles(e.target.form,model());return;}
  if(e.target.matches('[data-dependency-select]')){addPredecessor(e.target);return;}
  if(e.target.matches('[data-category-filter]')){const id=e.target.value;updateCategory(id,e.target.checked);restoreTreeControl('[data-category-filter]',id);return;}
  if(e.target.matches('[data-date-from],[data-date-to]')){const key=e.target.matches('[data-date-from]')?'dateFrom':'dateTo';if(ui()[key]!==e.target.value)dispatch({[key]:e.target.value,visibleMonth:'all',selectedDay:null});return;}
  if(e.target.matches('[data-activity-name]')){const key=e.target.value,selected=selectedNames(filterBase(),ui());dispatch(nameSelectionPatch(filterBase(),e.target.checked?[...selected,key]:selected.filter(value=>value!==key)));restoreTreeControl('[data-activity-name]',key);return;}
  if(isAdmin()&&e.target.matches('[data-institutional-view]'))dispatch({viewScope:e.target.value,selectedDay:null});
  if(e.target.matches('[data-focus-month]'))dispatch({visibleMonth:e.target.value});
 }
 function onInput(e){
  if(e.target.matches('[data-favorites-search]')){favoritesSearch=e.target.value;renderFavoritesChoices();return;}
  if(e.target.matches('[data-filter-search]')){filterSearch[e.target.dataset.filterSearch]=e.target.value;renderFilterPanel();return;}
  if(e.target.matches('[data-date-from],[data-date-to]')){onChange(e);return;}
  if(e.target.matches('[name="start"]'))syncActivityFields(e.target.form);
  if(e.target.matches('[data-calendar-search]')){const q=activityNameKey(e.target.value);e.target.form.querySelectorAll('[data-calendar-name]').forEach(label=>label.hidden=!activityNameKey(label.dataset.calendarName).includes(q));}
  if(e.target.matches('[data-area-search]')){const q=activityNameKey(e.target.value);e.target.form.querySelectorAll('[data-area-name]').forEach(label=>label.hidden=!activityNameKey(label.dataset.areaName).includes(q));}
  if(e.target.matches('[data-search]')){search=e.target.value;treeSearchClosed.clear();renderList();}
 }
 function shell(){
  return `<div class="planning-root planning-docked">
  <div class="app-layout"><div class="dock-zone dock-left" data-dock="left" hidden></div>
  <main class="app-main planning-content">
   <header class="planning-top v13-top" data-planning-host="visual-band"><div class="v13-brand"><img src="assets/images/isur-logo-2026.png" class="v13-brand-logo" alt="Instituto del Sur"><div class="planning-header-titles" data-planning-host="context"><h1>Calendario institucional</h1><div data-planning-host="title-row"><div data-planning-host="title-group"><div data-planning-host="title-line"><h2 data-planning-host="view-title"></h2></div><p data-planning-host="view-subtitle"></p></div></div></div></div><nav class="v9-page-links" aria-label="Perfil de consulta"><a href="administracion.html?rol=administrativo" ${isAdmin()?'class="active" aria-current="page"':''}>Administración</a><a href="publico.html?rol=alumno" ${isStudent()?'class="active" aria-current="page"':''}>Alumno</a><a href="publico.html" ${!isAdmin()&&!isStudent()?'class="active" aria-current="page"':''}>Vista pública</a></nav></header>
   <div data-planning-host="own-organization" hidden><span data-planning-host="own-direction"></span><span data-planning-host="own-area"></span></div>
   <div class="planning-main"><div class="planning-panel-access-row" data-planning-host="toolbar"><div class="planning-toolbar-left" data-planning-host="toolbar-left"><button type="button" data-open-panel="filters" data-panel-access="filters" aria-pressed="false"><i class="bi bi-funnel" aria-hidden="true"></i> Filtros</button><div class="planning-head-controls planning-view-strip" data-planning-host="view-strip">
    <div class="planning-mode d-lg-none"><span class="planning-view-label"><label for="planning-institutional-view">Vista</label><button type="button" data-view-info aria-label="${escapeHtml(viewHelpText)}"><i class="bi bi-info-circle" aria-hidden="true"></i></button></span><select id="planning-institutional-view" aria-describedby="planning-view-description" class="form-select form-select-sm d-lg-none" data-institutional-view data-planning-host="institutional-view">${options(calendarViews.map(v=>[v.id,v.name]),ui().viewScope)}</select><span id="planning-view-description" class="visually-hidden">${escapeHtml(viewHelpText)}</span></div>
    <select class="form-select form-select-sm planning-month-select" data-focus-month data-planning-host="focus-month" aria-label="Mes visible"></select>
    <button class="planning-open-tool" type="button" data-download-calendar data-planning-host="student-download" hidden>Descargar a mi calendario (.ics)</button>
   </div></div><div class="v13-visual-switch" data-planning-host="view-switch" role="group" aria-label="Presentación"><button type="button" data-planning-view="year" aria-label="Calendario" class="active"><i class="bi bi-calendar3" aria-hidden="true"></i> Calendario</button><button type="button" data-planning-view="gantt" data-planning-host="gantt-choice" aria-label="Gantt"><i class="bi bi-bar-chart-steps" aria-hidden="true"></i> Gantt</button></div><div class="planning-panel-access-right"><div class="planning-calendar-actions" data-planning-host="calendar-actions" hidden><button class="planning-open-tool" type="button" data-edit-calendar>Editar</button><button class="planning-open-tool" type="button" data-retire-calendar>Retirar</button><button class="btn btn-primary" type="button" data-publish-calendar hidden>Publicar</button></div>${isAdmin()?'':'<button type="button" data-open-panel="activities" data-panel-access="activities" aria-pressed="false"><i class="bi bi-list-ul" aria-hidden="true"></i> Actividades</button>'}<span class="planning-header-admin-actions" data-planning-host="header-admin-actions"><button type="button" data-planning-command="almanac" data-panel-access="almanac" aria-pressed="false"><i class="bi bi-calendar-event" aria-hidden="true"></i> Almanaque</button><button type="button" data-planning-command="history" data-open-panel="history" data-panel-access="history" aria-pressed="false"><i class="bi bi-clock-history" aria-hidden="true"></i> Historial</button></span></div></div><div class="planning-workarea"><div class="planning-calendar-wrapper card"><div class="card-header d-none d-lg-flex align-items-center gap-2 planning-view-header no-print" data-planning-host="view-tabs"><div class="nav nav-tabs card-header-tabs planning-view-tabs" role="group" aria-label="Vista" aria-describedby="planning-view-description">${calendarViews.map(v=>`<button type="button" class="nav-link" data-view-scope="${v.id}" aria-pressed="${ui().viewScope===v.id}">${v.name}</button>`).join('')}</div><button type="button" data-view-info aria-label="${escapeHtml(viewHelpText)}"><i class="bi bi-info-circle" aria-hidden="true"></i></button></div><header class="planning-cal-head"><b data-planning-host="view-count"></b></header><div data-planning-host="calendar" class="calendar-canvas"></div><div data-planning-host="gantt" class="isur-gantt" hidden></div></div></div>
   </div>
  </main><div class="dock-zone dock-right" data-dock="right" hidden></div></div>
  <section id="planning-filter-panel" data-planning-host="sidebar" aria-label="Filtrar por"></section>
  ${isAdmin()?'':'<section id="planning-activities-panel" data-planning-host="tools" aria-label="Actividades"></section>'}
  <div class="planning-day-preview" data-planning-host="day-preview" role="tooltip" hidden></div>
  <section id="planning-history-panel" data-planning-host="history-panel" aria-label="Historial" hidden></section><div data-planning-host="modal" class="planning-modal" hidden></div><div data-planning-host="confirmation" class="planning-confirmation" hidden></div><div data-planning-host="notice" class="planning-notice" role="status" hidden></div>
 </div>`;
 }
 function mount(){
  element.innerHTML=shell();monthLayout=createMonthLayout({element});
  const adapter=createPlanningDockAdapter(store);
  const Offcanvas=window.bootstrap?.Offcanvas;
  if(!Offcanvas)throw Error('No se pudo cargar el componente Offcanvas de Bootstrap.');
  listTab=isAdmin()?'category':'all';
  const filters=createDockablePanel({beforeLayoutChange:()=>monthLayout.prepare(),element:host('sidebar'),store:adapter,Offcanvas,id:'filters',title:'Filtrar por',side:'left',fixedSide:true});
  const activities=isAdmin()?null:createDockablePanel({beforeLayoutChange:()=>monthLayout.prepare(),element:host('tools'),store:adapter,Offcanvas,id:'activities',title:'Actividades',side:'right'});
  dockPanels=[{id:'filters',instance:filters},...(activities?[{id:'activities',instance:activities}]:[])];
  filters.mount();activities?.mount();
  if(isAdmin()){const history=createDockablePanel({beforeLayoutChange:()=>monthLayout.prepare(),element:host('history-panel'),store:adapter,Offcanvas,id:'history',title:'Historial',side:'right'});dockPanels.push({id:'history',instance:history});history.mount();renderHistory();}
  filters.body().innerHTML=filterHomeMarkup(isAdmin());host('student-calendar-filter').innerHTML=studentCalendarControl(ui());
  filterLayers=createFilterLayers({root:element.querySelector('.planning-root'),base:host('sidebar'),Offcanvas,onChange:()=>{syncLayerInteraction();renderAccessButtons();}});filterLayers.mount();
  if(isStudent()){
   favoritesGuide=createFavoritesGuide({root:element,Popover:window.bootstrap.Popover});
   filterLayers.create({id:'planning-filter-favorites',title:'Elegir favoritas',content:'<label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-favorites-search aria-label="Buscar favoritas" placeholder="Buscar actividades…"></label><div class="planning-list-scroll" data-favorites-list></div>',onRequestClose:()=>{favoritesGuide.beforeRender();filterLayers.close('planning-filter-favorites');},onClosed:()=>favoritesGuide.back(host('student-calendar-filter').querySelector('[data-only-favorites]'),favoriteCount()>0)});
  }
  for(const kind of ['calendars',...(isAdmin()?['organization','activities']:[])])filterLayers.create({id:'planning-filter-'+kind,title:filterSheetTitles[kind],content:filterSheetContent(kind,isAdmin())});
  if(isAdmin()||isStudent()){const formLayer=filterLayers.create({id:'planning-filter-dialog',title:'Actividad',onRequestClose:closeDialog,onClosed:()=>{if(dialog?.stack===filterLayers)finishDialog(dialog);},initialFocus:()=>filterLayers.get('planning-filter-dialog').element.querySelector('[name]')});formLayer.element.classList.add('planning-dialog');}

  if(isAdmin()){
   almanacLayers=createFilterLayers({root:element.querySelector('.planning-root'),base:host('history-panel'),Offcanvas,side:'right',onChange:()=>{syncLayerInteraction();renderAccessButtons();}});almanacLayers.mount();
   almanacLayers.create({id:'planning-almanac-panel',title:'Almanaque',content:almanacContent()});
   const entry=almanacLayers.create({id:'planning-almanac-dialog',title:'Agregar día no laborable',onRequestClose:closeDialog,onClosed:()=>{if(dialog?.stack===almanacLayers)finishDialog(dialog);},initialFocus:()=>almanacLayers.get('planning-almanac-dialog').element.querySelector('[name]:not([type="hidden"]):not([readonly]):not(:disabled)')});entry.element.classList.add('planning-dialog');
  }
  (isAdmin()?host('tools'):activities.body()).innerHTML=`<div class="planning-tool-content"><div class="planning-list-topline d-flex align-items-center justify-content-between gap-2"><div class="planning-show-tabs" data-planning-host="list-tabs" role="group" aria-label="Lista de actividades"><button type="button" data-list-tab="all" aria-pressed="true">Lista</button><button type="button" data-list-tab="category" aria-pressed="false">Por categoría</button></div><span class="planning-list-toolbar text-nowrap" data-planning-host="list-count"></span></div><div class="planning-tree-search"><label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-search placeholder="Buscar categorías, actividades o fechas…" aria-label="Buscar actividades"></label><button type="button" data-clear-selection data-planning-host="clear-selection" aria-label="Quitar selección y resaltados"><i class="bi bi-x-circle" aria-hidden="true"></i></button></div><div class="planning-list-scroll" data-planning-host="activity-list"></div></div>`;
  dockResize=createDockResize({element,store:adapter,defaultWidths:defaultDock.dockWidths,fitWidths:fitPlanningDockWidths,widthBounds:planningDockBounds});dockResize.mount();
  panelDrag=createPanelDrag({element,store:adapter});panelDrag.mount();
  dockSubscription=store.subscribe(s=>s.ui.dock,dock=>{try{window.localStorage.setItem(dockStorageKey(window.matchMedia('(max-width:760px)').matches),JSON.stringify(dock));}catch{/*sin almacenamiento disponible*/}});
  controller=new AbortController();
  element.addEventListener('input',e=>{if(e.target.matches('[data-dependency-search]'))refreshDependencyOptions(e.target.form);},{signal:controller.signal});
  element.addEventListener('click',onClick,{signal:controller.signal});element.addEventListener('change',onChange,{signal:controller.signal});element.addEventListener('input',onInput,{signal:controller.signal});
  // Vista previa al pasar el cursor, sin abrir otra vista Día independiente.
  const preview=host('day-preview');
  let lastPreviewDay=null;
  const closePreview=()=>{lastPreviewDay=null;preview.hidden=true;preview.replaceChildren();};
  const openPreview=button=>{
   const day=button.dataset.day;if(lastPreviewDay===day&&!preview.hidden)return;lastPreviewDay=day;
   const items=currentList().filter(a=>a.start<=day&&a.end>=day);
   if(items.length<=2){closePreview();return;}
   preview.innerHTML=`<strong>${esc(formatDate(day))} · ${items.length} actividades</strong>${items.slice(0,12).map(a=>`<span>${esc(a.title)}</span>`).join('')}${items.length>12?`<small>+${items.length-12} restantes</small>`:''}<small>Haz clic en la fecha para consultar todas.</small>`;
   preview.hidden=false;
   const rect=button.getBoundingClientRect();
   const width=Math.min(290,window.innerWidth-20);
   preview.style.width=`${width}px`;
   preview.style.left=`${Math.max(8,Math.min(rect.left,window.innerWidth-width-8))}px`;
   const height=preview.offsetHeight;preview.style.top=`${Math.max(8,Math.min(rect.bottom+5,window.innerHeight-height-8))}px`;
  };
  // Las bandas pueden superponerse al botón del día. Calculamos la columna bajo
  // el puntero para que la vista previa funcione incluso sobre una banda.
  element.addEventListener('pointermove',e=>{
   if(e.pointerType==='touch')return;
   const week=e.target.closest('.range-week');if(!week)return;
   const day=[...week.querySelectorAll('.range-day[data-day]')].find(cell=>{
    const r=cell.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<r.right&&e.clientY>=r.top&&e.clientY<r.bottom;
   });
   if(day)openPreview(day);else closePreview();
  },{signal:controller.signal});
  element.addEventListener('pointerout',e=>{const week=e.target.closest('.range-week');if(week&&!week.contains(e.relatedTarget))closePreview();},{signal:controller.signal});
  element.addEventListener('focusin',e=>{const day=e.target.closest('[data-day]');if(day)openPreview(day);},{signal:controller.signal});
  element.addEventListener('focusout',e=>{if(e.target.closest('[data-day]'))closePreview();},{signal:controller.signal});
  element.addEventListener('click',e=>{if(e.target.closest('[data-day]'))closePreview();},{signal:controller.signal});
  element.addEventListener('submit',e=>{const f=e.target.closest('[data-planning-form]');if(f){e.preventDefault();if(f.querySelector('[data-activity-selection-panel]:not([hidden])'))return;submitForm(f);}}, {signal:controller.signal});
  element.addEventListener('keydown',e=>{
   const organizationNode=e.target.closest('[data-organization-toggle]')||e.target.closest('.planning-organization-tree [data-organization-direction]')?.closest('.planning-time-row').querySelector('[data-organization-toggle]');
   if(organizationNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if((e.key==='ArrowRight')!==(organizationNode.getAttribute('aria-expanded')==='true'))organizationNode.click();return;}
   if(e.key==='Enter'&&e.target.matches('.planning-organization-tree input[type="checkbox"]')){e.preventDefault();e.target.click();return;}
   const calendarNode=e.target.closest('[data-calendar-toggle]');
   if(calendarNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if((e.key==='ArrowRight')!==(calendarNode.getAttribute('aria-expanded')==='true'))calendarNode.click();return;}
   if(e.target.closest('.planning-activity-tree')){activityTreeKeydown(e);if(e.defaultPrevented)return;}
   if(e.key==='Enter'&&e.target.matches('[data-area-search], [data-dependency-search]')){e.preventDefault();return;}
   if(e.key==='Enter'&&e.target.matches('[data-new-category-name]')){
    e.preventDefault();void createCategoryFromActivity();
   }
  },{signal:controller.signal});
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&favoritesGuide?.close()){e.preventDefault();e.stopImmediatePropagation();return;}
   if(confirmation){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!confirmation.busy)closeConfirmation();}
    if(e.key==='Tab'){const buttons=[...host('confirmation').querySelectorAll('button:not(:disabled)')];const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
    return;
   }
   if(e.key==='Escape'&&dialog){e.preventDefault();e.stopImmediatePropagation();if(!closeActivityTile(host('modal').querySelector('form')))closeDialog();return;}
   if(e.key==='Escape'&&currentLayers()?.depth()){e.preventDefault();e.stopImmediatePropagation();currentLayers().requestClose();return;}
   if(e.key==='Tab'&&dialog){
    const controls=[...host('modal').querySelectorAll('button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node=>!node.closest('[hidden],[inert]')&&node.getClientRects().length),first=controls[0],last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  },{signal:controller.signal,capture:true});
  document.addEventListener('focusin',e=>{
   const top=confirmation?host('confirmation'):dialog?host('modal'):currentLayers()?.top()?.element;if(!top||top.contains(e.target))return;
   [...top.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),[tabindex="0"]')].find(node=>!node.closest('[hidden],[inert]')&&node.getClientRects().length)?.focus({preventScroll:true});
  },{signal:controller.signal});
  const gql=host('gantt'),ganttStore=createGanttStoreAdapter(store);
  ganttElement=gql;
  gantt=createGanttView({element:gql,store:ganttStore,eventBus,dependencyActions:{
   async savePredecessors(id,text){const before=model();const next=await service.savePredecessors(id,text);if(next!==before)offerSuccessorMoves(id);},
   async linkActivities(ids,{unlink}){const before=model();const next=await service.linkActivities(ids,{unlink});if(next!==before&&!unlink)offerSuccessorMoves(ids);}
  }});gantt.mount();
  eventBus.on('gantt:go-to-activity',({id})=>{if(isAdmin())dispatch(dependencyNavigation(model(),ui(),id,++jumpSequence));});
  eventBus.on('gantt:fullscreen-closed',({overflow})=>{if(dialog)previousBodyOverflow=overflow;});
  eventBus.on('calendar:daySelected',({day})=>{dispatch({selectedDay:day});openDialog('day',day);});
  eventBus.on('calendar:eventSelected',({id})=>openDialog('detail',id));
  eventBus.on('activity:edit',({id})=>{if(isEditable())openDialog('activity',id);else openDialog('detail',id);});
  unsubscribe=store.subscribe(s=>s,(next,previous)=>{
   if(panelVisibilityOnlyChange(previous,next)){
    if(!next.ui.dock.panels.filters.open)favoritesGuide?.close();
    renderAccessButtons();return;
   }
   render();renderHistory();
   if(dialog?.kind==='day'&&next.planning!==previous?.planning)renderDialog();
  },{immediate:true});
 }
 return {mount,destroy(){favoritesGuide?.destroy();if(dialog?.layer)finishDialog(dialog);filterLayers?.destroy();almanacLayers?.destroy();monthLayout?.destroy();gantt?.destroy();unsubscribe?.();dockSubscription?.();controller?.abort();panelDrag?.destroy();dockResize?.destroy();dockPanels.forEach(p=>p.instance.destroy());monthViews.forEach(m=>m.destroy());clearTimeout(noticeTimeout);if(confirmation)closeConfirmation(false);if(dialog)closeDialog();element.replaceChildren();}};
}
