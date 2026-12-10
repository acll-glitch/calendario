import {assertHolidayWarnings} from './reschedule.js';
import {monthActivities,hasActiveChildren} from './activityParents.js';
import {currentUser} from './users.js';
import {canManageInstitution,canViewAdminPanels,editableAreaIds,canManageCalendar,canDraftCalendar,canCreateCalendar,canAssociateActivity,calendarReadOnlyReason,calendarOwnerAreaIds} from './permissions.js';
import {createScopeControls} from './scopeControls.js';
import {activityNameMembers} from './activityNames.js';
import {createUserSelector} from './userSelection.js';
import {createCalendarTrash} from './calendarTrashView.js';
import {createAnnotationControls} from './annotationControls.js';
import {categoryRecords,categoryChoices,categoryForNewActivity,categoryManagementMarkup} from './categoryManagement.js';
import {appliedTimePatch} from './timeSelection.js';
import {catalogMarkup,catalogActivityDraft,activityDuration} from './activityCatalog.js';
import {addDays} from '../utils/dates.js';
import {onlyCollaborates} from '../domain/involvedAreas.js';
import {createMonthGrid} from '../components/Calendar/MonthGrid.js';
import {createGanttView} from '../components/Gantt/GanttView.js';
import {activityCategories} from '../domain/activityCategories.js';
import {formatDate} from '../utils/dates.js';
import {escapeHtml} from '../utils/dom.js';
import {visibleActivities,monthsBetween,queryOptions,queryRange,activityNameKey,belongsToCalendar} from './domain.js';
import {planningActions} from './state.js';
import {createGanttStoreAdapter} from './ganttAdapter.js';
import {directionOptionLabel,visibleVocabulary,activityGroups} from './presentation.js';
import {studentCalendarControl,calendarControls,organizationControls} from './queryControls.js';
import {attachFormDatePickers} from './datePickers.js';
import {timeQuery} from './timeQuery.js';
import {selectedCalendars,selectedCalendarIds,calendarGroups} from './calendarSelection.js';
import {holidayRangeLabel} from './holidayRanges.js';
import {expandHolidays,holidayTypes,holidaySummary} from './nonWorkingDays.js';
import {almanacTilesMarkup,almanacListMarkup,almanacFormContent,syncAlmanacForm,readAlmanacForm,almanacImpactMarkup} from './almanacForm.js';
import {activityTreeMarkup,activityTreeKeydown,toggleActivityTreeNode,toggleTreeCategory,toggleTreeParent} from './activityTree.js';
import {buildStudentCalendar,saveImportantActivities,favoriteActivities,clearFavoriteActivities} from './studentTools.js';
import {activityStatus,todayInLima} from './activityStatus.js';
import {historyContent,historyFilters} from './historyPanel.js';
import {replicationDefaults,replicationPreview,filterReplicaRows,replicationNotice} from './calendarReplication.js';
import {panelVisibilityOnlyChange} from './layout.js';
import {areaOptionMarkup,occurrenceCopyMarkup,collaborationBadge} from './activityPresentation.js';
import {createStudioBar,panelSide,triggerSide} from './studioBar.js';
import {findCollisions} from '../domain/collisions.js';
import {isAdministrator,visibleCalendars,canViewActivity,draftHiddenFrom,planningSeenBy} from './access.js';
import {calendarStatus} from './calendarPublication.js';
import {predecessorIds,validateDependency,successorMoveSummary} from './dependencies.js';
import {dependencyNavigation} from './dependencyNavigation.js';
import {buildExport,exportFileName,readImport,importSummary,applyImport} from './dataTransfer.js';
import {activityParentField,parentChoiceField,filterParentRows,activityDefaults,outsideCalendars,hiddenActivityReason} from './activityFormContext.js';
import {selectedNames,nameSelectionPatch} from './nameSelection.js';
import {mountActivityTiles,destroyActivityTiles,updateActivityTiles,openActivityTile,closeActivityTile,showActivityTileError,activityErrorSection} from './activityTiles.js';
import {GANTT_MOBILE_MESSAGE} from './ganttAvailability.js';
import {rememberFocusTarget,restoreFocusTarget} from './focusReturn.js';
import {organizationGroups} from './organizationSelection.js';
import {filterText,matchingGroups,allSelection,selectVisible} from './filterSelection.js';
import {detailParentage,activityRelationshipSummary,detailHasCancel,detailEditScope,detailVisibility,detailCalendars,detailPeople} from './activityDetail.js';
import {filterLayerHeader,LAYER_BODY_CLASS} from './filterLayersMarkup.js';
import {createFilterLayers} from './filterLayers.js';
import {createMonthLayout} from './monthLayout.js';
import {createPerspectiveControl} from './perspectiveControl.js';
import {syncClearHighlights,syncClearFavorites} from './highlightControls.js';
import {secondaryRowAction} from './rowActions.js';
import {createActivityPeople} from './peopleForm.js';
import {createTimeDropdown} from './timeDropdown.js';
import {mountLayerActions} from './layerActions.js';
const esc=value=>escapeHtml(visibleVocabulary(value));
const monthCode=iso=>iso.slice(0,7);
const getCats=p=>({...activityCategories,null:activityCategories.sin_clasificar,...Object.fromEntries((p?.categories||[]).map(c=>[c.id,{...activityCategories[c.id],label:c.label,color:c.color,priority:activityCategories[c.id]?.priority??3,active:c.active!==false}]))});
const options=(entries,selected)=>entries.map(([id,label])=>`<option value="${escapeHtml(id)}" ${id===selected?'selected':''}>${esc(label)}</option>`).join('');
const short=iso=>formatDate(iso);

/** Dos páginas, misma implementación. Core/Store/EventBus de la V9 sin duplicar lógica. */
export function createPlanningApp({element,store,eventBus,service,studio}){
 let jumpSequence=0,dialogSequence=0,historySubject=null,historyCalendar=null,historyOperation=null,historySearch='',listToday;
 let scopeControls,userSelector,calendarTrash,annotationControls,ganttElement=null,lastMobileNotice=0,monthLayout;
 let treeSearchClosed=new Set();
 let lockedCalendarId=null; // ronda 15: candado del calendario elegido
 let calendarExpanded=new Set(),calendarCollapsed=new Set(),organizationExpanded=new Set(),historyPlanning=null,lastHistorySubject,lastHistoryCalendar,lastHistoryOperation,lastHistorySearch,lastHistoryUser,leftLayers,rightLayers,lastAlmanac,studioBar,collisionCount=0,offStudioPanels,dateControl,formPickers=new Map(),holidayCache={source:null,years:new Map()};
 const filterSearch={calendars:'',organization:''};
 const personForms=new Map();
 let controller,unsubscribe,gantt,monthViews=[],dialog=null,confirmation=null,previousBodyOverflow='',search='',processSearch='',noticeTimeout=null,categoryStateFilter='active',categorySearch='';
 const ui=()=>store.getState().ui,model=()=>store.getState().planning;
 const dispatch=patch=>store.dispatch(planningActions.ui(patch));
 const host=id=>id==='modal'&&dialog?.layer?dialog.layer.element:id==='gantt'&&ganttElement?ganttElement:element.querySelector(`[data-planning-host="${id}"]`);
 const user=()=>currentUser(model(),ui().currentUserId);
 const isEditable=activity=>service.canEdit(activity);
 const editableDialog=(kind,id)=>{const activity=model().activities.find(a=>a.id===id);return isEditable(activity)&&(kind!=='rename'||activityNameMembers(model(),activity.category,activity.title).every(isEditable));};
 const isManager=()=>isAdmin()&&canManageInstitution(user());
 const canCreateCalendars=()=>isAdmin()&&canCreateCalendar(model(),user());
 const managesCalendar=id=>isAdmin()&&canManageCalendar(model(),user(),model().calendars.find(c=>c.id===id));
 const hasAdminPanels=()=>isAdmin()&&canViewAdminPanels(user());
 const isAdmin=()=>isAdministrator(ui());
 const isStudent=()=>ui().role==='alumno';
 const activityCreateButton=()=>host('tools').querySelector('[data-planning-command="activity"]');
 /** Un formulario pedido desde ＋ Nuevo sale del lado del panel que corresponde. */
 // Ronda 16: lo que se crea desde "＋ Nuevo" (barra, lado derecho) sale por la derecha; desde un panel, por el lado de ese panel.
 const createSide=trigger=>trigger?.dataset?.createPanel?(trigger.closest?.('[data-studio-new-menu]')?'right':panelSide(studio,trigger.dataset.createPanel,trigger.dataset.createPanel==='calendario'?'left':'right')):null;
 const memo=fn=>{let p,s,value;return ()=>{if(p!==model()||s!==ui()){p=model();s=ui();value=fn();}return value;};};
 let groupPlanning,groupRole,groupUser,groupCache=new WeakMap();
 const groupsFor=activity=>{if(groupPlanning!==model()||groupRole!==ui().role||groupUser!==ui().currentUserId){groupUser=ui().currentUserId;groupPlanning=model();groupRole=ui().role;groupCache=new WeakMap();}if(!groupCache.has(activity))groupCache.set(activity,activityGroups(activity,{planning:planningSeenBy(model(),user()),role:ui().role}));return groupCache.get(activity);};
 const rawList=memo(()=>visibleActivities(model(),queryOptions(ui())));
 const filterBase=memo(()=>visibleActivities(model(),{...queryOptions(ui()),categories:[],activityNames:[],activityIds:[],activityNamesRestricted:false}));
 const treeBase=filterBase;
 const filterUniverse=memo(()=>model().activities.filter(a=>canViewActivity(a,model(),ui().role)));
 const perspective=createPerspectiveControl({element,storage:element.ownerDocument.defaultView.localStorage,role:ui().role});
 function remapNameSelection(from,to,selection){
  const oldKey=activityNameKey(from);if(!selection.includes(oldKey))return;
  const oldStillVisible=filterBase().some(a=>activityNameKey(a.title)===oldKey);
  dispatch(nameSelectionPatch(filterBase(),[...selection.filter(key=>key!==oldKey||oldStillVisible),activityNameKey(to)]));
 }
 function keepRenamedNameVisible(activity){
  if(!search.trim())return;
  const matches=activityNameKey(activity.title).includes(activityNameKey(search));
  if(!matches){search=activity.title;host('tools').querySelector('[data-search]').value=search;renderList();}
 }
 function updateCategory(id,checked){dispatch(toggleTreeCategory(filterBase(),ui(),id,checked,filterUniverse()));}
 function syncIndeterminate(){host('category-filters')?.querySelectorAll('[data-category-filter],[data-parent-filter]').forEach(input=>input.indeterminate=input.hasAttribute('data-indeterminate'));}
 function restoreTreeControl(selector,value){[...host('category-filters').querySelectorAll(selector)].find(input=>!input.closest('[inert]')&&input.value===value)?.focus({preventScroll:true});}
 const favorites=()=>{const names=selectedNames(filterBase(),ui());return favoriteActivities(model(),ui().importantActivityIds).filter(a=>(!ui().activityFilterIds?.length||ui().activityFilterIds.includes(a.id))&&(!names.length||names.includes(activityNameKey(a.title))));};
 const favoriteCount=()=>favoriteActivities(model(),ui().importantActivityIds).length;
 const currentList=memo(rawList);
 const shownActivities=()=>{const q=activityNameKey(search),list=currentList();if(!q)return list;const cats=getCats(model());return list.filter(a=>activityNameKey([a.title,cats[a.category]?.label,groupsFor(a).join(' '),short(a.start),short(a.end),a.start,a.end,a.start.split('-').reverse().join('/'),a.end.split('-').reverse().join('/')].join(' ')).includes(q));};
 function notify(message,{preserveActivityLink=false}={}){const n=host('notice');if(!n)return;if(preserveActivityLink&&n.querySelector('[data-reveal-activity]'))return;n.textContent=message;n.hidden=false;clearTimeout(noticeTimeout);noticeTimeout=setTimeout(()=>n.hidden=true,4300);}
 const highlightIds=()=>ui().highlightedActivityIds||[];
 const highlightButton=a=>{
  const label=`Resaltar en el calendario · ${a.title} · ${short(a.start)}${a.end===a.start?'':' – '+short(a.end)}`;
  return `<button type="button" class="planning-highlight btn btn-sm btn-link p-0" data-highlight="${esc(a.id)}" aria-pressed="${highlightIds().includes(a.id)}" title="${esc(label)}" aria-label="${esc(label)}"><i class="bi bi-highlighter" aria-hidden="true"></i></button>`;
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
   element.querySelectorAll('.highlighted-row[data-gantt-key]').forEach(row=>{if(row.dataset.ganttKey===id)row.querySelector('.isur-gantt-bar,.isur-gantt-diamond')?.classList.add('planning-highlight-pulse');});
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
  try{const next=saveImportantActivities(window.localStorage,ids.includes(id)?ids.filter(value=>value!==id):[...ids,id]);dispatch({importantActivityIds:next});if(dialog)renderDialog();restoreFocusTarget(trigger,element);}
  catch(error){notify(`No se pudo guardar la marca: ${error.message}`);}
 }
 /** R43.5: descarga lo guardado en este navegador para enviarlo a quien revisa. */
 function exportData(){
  if(!isAdmin())return;
  try{
   const now=new Date(),content=JSON.stringify(buildExport(model(),{userName:user()?.name||'',now}),null,1),url=URL.createObjectURL(new Blob([content],{type:'application/json;charset=utf-8'}));
   const link=document.createElement('a');link.href=url;link.download=exportFileName(now);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
   notify('Datos exportados. Envía el archivo .json a quien revisa.');
  }catch(error){notify(`No se pudo exportar: ${error.message}`);}
 }
 /** R43.5: carga un .json exportado. Valida todo y pide confirmación antes de reemplazar. */
 function chooseImport(){
  if(!isAdmin())return;
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;document.body.append(input);
  input.addEventListener('change',async()=>{
   const file=input.files?.[0];input.remove();if(!file)return;
   let data;try{data=readImport(await file.text());}catch(error){notify(`No se importó nada. ${error.message}`);return;}
   const summary=importSummary(data);
   openConfirmation({title:'Importar datos',name:`${summary.who} · exportado el ${summary.when}`,literalName:true,dates:summary.counts,message:'Se reemplazarán los datos guardados en este navegador por los del archivo. Si necesitas lo actual, expórtalo antes.',label:'Importar',danger:true,run:async()=>{applyImport(window.localStorage,data);window.location.reload();}});
  },{once:true});
  input.click();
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
 function openConfirmation({title,name,dates='',message,label='Retirar',danger=true,run,items=[],literalName=false,categoryWarning=false,affected=[],secondary=null}){
  const previous=confirmation;
  confirmation={trigger:previous?previous.trigger:rememberFocusTarget(document.activeElement),fallback:previous?previous.fallback:dialog?.trigger,run,secondary,busy:false};syncLayerInteraction();
  const target=host('confirmation');target.hidden=false;
  target.innerHTML=`<div class="planning-confirmation-backdrop" data-cancel-confirmation></div><section class="planning-confirmation-dialog planning-has-actions" role="alertdialog" aria-modal="true" aria-labelledby="planning-confirm-title" aria-describedby="planning-confirm-message"><header class="planning-confirmation-header d-flex align-items-center justify-content-between gap-2 p-3 border-bottom"><h2 id="planning-confirm-title">${esc(title)}</h2><button type="button" class="btn-close" data-cancel-confirmation aria-label="Cerrar"></button></header><div class="planning-confirmation-content">${categoryWarning||!message?'':`<p id="planning-confirm-message">${esc(message)}</p>`}${name?`<strong>${literalName?escapeHtml(name):esc(name)}</strong>`:''}${dates?`<p>${esc(dates)}</p>`:''}${categoryWarning?`<p>¿Desea desactivar esta categoría?</p><div id="planning-confirm-message" class="alert alert-warning d-flex align-items-start gap-2 mb-0"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i><span>${esc(message)}</span></div>`:''}${affected.length?`<div><button type="button" class="btn btn-sm btn-link p-0" data-bs-toggle="collapse" data-bs-target="#planning-confirm-affected" aria-expanded="false" aria-controls="planning-confirm-affected"><i class="bi bi-list-ul" aria-hidden="true"></i> Ver actividades</button><ul class="collapse list-group list-group-flush mt-2" id="planning-confirm-affected" data-confirm-affected>${affected.map(a=>`<li class="list-group-item px-0 py-1"><span class="d-block">${esc(a.title)}</span><small class="text-body-secondary">${esc(a.detail)}</small></li>`).join('')}</ul></div>`:''}<div class="alert alert-danger mb-0" data-confirmation-error role="alert" hidden></div></div><footer class="planning-confirmation-actions d-flex justify-content-end align-items-center gap-2 flex-shrink-0 m-0 px-3 py-2 border-top">${categoryWarning?'<button type="button" class="btn btn-sm btn-outline-secondary" data-cancel-confirmation>Cancelar</button>':''}${secondary?`<button type="button" class="btn btn-sm btn-warning me-auto" data-secondary-confirmation><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ${esc(secondary.label)}</button>`:''}<button type="button" class="btn btn-sm ${danger?'btn-danger':'btn-primary'}" data-accept-confirmation>${esc(label)}</button></footer></section>`;
  if(items.length){
   target.querySelector('button[data-cancel-confirmation]').dataset.keepSuccessors='';
   target.querySelector('[data-confirmation-error]').insertAdjacentHTML('beforebegin',`<ul class="planning-successor-summary">${items.map(m=>`<li>${esc(m.after.activityNumber)} · ${esc(m.after.title)}<br><small>${esc(short(m.before.start))} → ${esc(short(m.after.start))} – ${esc(short(m.after.end))}</small></li>`).join('')}</ul>`);
  }
  // Ronda 18: las confirmaciones (ventana al centro) llevan el botón abajo a la derecha, como el pie estándar
  // de Bootstrap. Reemplaza, solo aquí, la regla de botones arriba; las capas laterales la conservan.
  target.querySelector('button[data-cancel-confirmation]').focus();
 }
 async function acceptConfirmation(){
  const pending=confirmation;if(!pending||pending.busy)return;
  pending.busy=true;const target=host('confirmation'),error=target.querySelector('[data-confirmation-error]');error.hidden=true;
  target.querySelectorAll('button').forEach(button=>button.disabled=true);
  try{await pending.run();if(confirmation===pending)closeConfirmation();}
  catch(err){error.textContent=err.message;error.hidden=false;pending.busy=false;target.querySelectorAll('button').forEach(button=>button.disabled=false);}
 }
 // R46.2 (10/12/2026): «Retirar» quita la actividad del calendario elegido en el panel (o, sin elegir, de todos sus
 // calendarios) sin borrarla; «Eliminar» (amarillo, a la izquierda) la borra. Cada una pide «Confirme su acción».
 // Reemplaza «Retirar actividad = retirarla de todos los calendarios».
 function removableCalendars(a){const p=model();return (a?.calendarIds||[]).map(id=>p.calendars.find(c=>c.id===id&&!c.deletedAt)).filter(c=>c&&canAssociateActivity(p,user(),a,c));}
 function confirmRetirement(id){
  const a=model().activities.find(a=>a.id===id&&!a.deletedAt);if(!a)return;
  const removable=removableCalendars(a),chosen=selectedCalendarIds(ui()),inChosen=removable.filter(c=>chosen.includes(c.id)),targets=inChosen.length?inChosen:removable,canDelete=isEditable(a);
  const retire=()=>openConfirmation({title:'Confirme su acción',message:`Esto quita la actividad de ${targets.map(c=>c.name).join(', ')}.`,label:'Retirar',run:async()=>{for(const c of targets)await service.associateActivities(c.id,[a.id],{remove:true});closeDialog();notify('Actividad retirada del calendario.');}});
  const remove=()=>openConfirmation({title:'Confirme su acción',message:'Esto borra la actividad.',label:'Eliminar',run:async()=>{await service.deleteActivity(id);closeDialog();notify('Actividad eliminada.');}});
  if(!targets.length){if(canDelete)remove();return;}
  openConfirmation({title:'Retirar actividad',name:a.title,dates:`${short(a.start)} – ${short(a.end)}`,message:'',label:'Retirar',run:async()=>retire(),secondary:canDelete?{label:'Eliminar',run:remove}:null});
 }
 function confirmRemoveHoliday(id,year=null){
  if(!isManager())return;
  const holiday=model().almanaque?.find(h=>h.id===id);if(!holiday)return;
  const range=year!==null?holiday.fechas?.find(range=>range.desde.slice(0,4)===year):null;
  openConfirmation({title:'Quitar del almanaque',name:holiday.nombre,literalName:true,dates:range?holidayRangeLabel(range.desde,range.hasta):holidaySummary(holiday),message:year!==null?`Se quitará solamente la fecha de ${year}. El cambio quedará registrado en Historial.`:'Se quitará el día no laborable con todas sus fechas. El cambio quedará registrado en Historial.',label:'Quitar',run:async()=>{await service.removeHoliday(id,{year});renderAlmanac();notify('Día no laborable quitado del almanaque. El cambio quedó registrado en Historial.');}});
 }
 function offerSuccessorMoves(ids){
  const moves=service.getSuccessorMoves(ids);if(!moves.length)return false;
  if(dialog)closeDialog();
  let holidays='';try{assertHolidayWarnings(model(),moves.map(m=>m.after));}catch(error){if(error.code==='activity-holidays')holidays=' '+error.message;else throw error;}
  openConfirmation({title:'Programar sucesoras',message:successorMoveSummary(moves.length)+holidays,name:'Se conserva la duración de cada actividad.',label:'Mover sucesoras',danger:false,items:moves,run:async()=>{await service.moveSuccessors(ids,{acceptHolidays:true});notify('Sucesoras movidas. El cambio quedó registrado en Historial.',{preserveActivityLink:true});}});
  return true;
 }
 function renderTop(){
  const state=store.getState(),s=state.ui,p=state.planning;
  const range=queryRange(p,queryOptions(s));
  const calendars=selectedCalendars(p,s);
  // Ronda 11: el botón de tiempo ya dice el año o el rango; aquí solo va lo elegido (calendario o Mi calendario).
  host('view-title').textContent=calendars.length?(calendars.length>1?`${calendars.length} calendarios`:calendars[0].name):s.onlyFavorites?'Mi calendario':'';
  host('view-subtitle').textContent='';
  element.classList.toggle('planning-gantt-mode',s.view==='gantt');
  element.classList.toggle('planning-has-highlights',highlightIds().length>0);
  perspective.render(s.viewScope);
  element.querySelectorAll('[data-view-scope]').forEach(button=>{const active=button.dataset.viewScope===s.viewScope;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
  if(host('student-download'))host('student-download').disabled=false;
  host('calendar').hidden=s.view==='gantt';host('gantt').hidden=s.view!=='gantt';
  element.querySelectorAll('[data-planning-view]').forEach(btn=>{const selected=btn.dataset.planningView===s.view;btn.classList.toggle('active',selected);btn.setAttribute('aria-pressed',String(selected));});
  host('view-switch').hidden=!isAdmin();
  host('gantt-choice').hidden=!isAdmin();
  host('gantt-choice').setAttribute('aria-disabled',String(isAdmin()&&!!s.compactPanels));
  if(s.ganttMobileNotice!==lastMobileNotice){lastMobileNotice=s.ganttMobileNotice;if(isAdmin()&&lastMobileNotice)notify(GANTT_MOBILE_MESSAGE);}
  const selectedCalendar=calendars.length===1?calendars[0]:null;
  host('calendar-owner').textContent=selectedCalendar&&isAdmin()?(selectedCalendar.areaId?'Área: '+(p.areas.find(a=>a.id===selectedCalendar.areaId)?.name||''):'Institucional')+(managesCalendar(selectedCalendar.id)?'':' · '+calendarReadOnlyReason(p,user(),selectedCalendar)):'';
  element.querySelector('[data-calendar-info]').hidden=!selectedCalendar||!isAdmin();
  // Para roles de consulta studioMarkup quita los controles del panel Calendarios: el menú puede no existir.
  const calendarActions=host('calendar-actions');if(calendarActions)calendarActions.hidden=!(calendars.length===1&&managesCalendar(calendars[0].id));
  element.querySelectorAll('[data-calendar-menu-publish]').forEach(node=>node.hidden=!(calendars.length===1&&managesCalendar(calendars[0].id)&&calendarStatus(calendars[0])==='borrador'));
 }
 function isHoliday(iso){
  if(!iso)return false;
  const almanac=model()?.almanaque||[];if(holidayCache.source!==almanac)holidayCache={source:almanac,years:new Map()};
  const year=iso.slice(0,4);if(!holidayCache.years.has(year))holidayCache.years.set(year,new Set(expandHolidays(almanac,`${year}-01-01`,`${year}-12-31`).map(day=>day.fecha)));
  return holidayCache.years.get(year).has(iso);
 }
 function renderSidebar(){
  const p=model(),s=ui();
  const scope=host('scope');
  // Con calendarios elegidos, el botón de tiempo muestra sus fechas (si son varios, el intervalo sumado).
  const chosen=selectedCalendars(p,s).filter(c=>c.start&&c.end);
  const span=chosen.length?{from:chosen.reduce((m,c)=>c.start<m?c.start:m,chosen[0].start),to:chosen.reduce((m,c)=>c.end>m?c.end:m,chosen[0].end)}:null;
  dateControl?.sync(s.dateFrom||'',s.dateTo||'',s.year,span);
  if(isStudent()){
   const count=favoriteCount(),card=host('student-calendar-filter');
   if(card.dataset.favoriteCount!==String(count)){card.innerHTML=studentCalendarControl(s,count);card.dataset.favoriteCount=String(count);}
   const input=card.querySelector('[data-only-favorites]');input.checked=count>0&&s.onlyFavorites;input.disabled=!count;
  }
  const calendars=selectedCalendars(p,s),areas=s.organizationAreaIds||[];
  const count=visibleCalendars(p,s.role,user()).length;
  host('calendar-summary').textContent=calendars.length?`${calendars.length} de ${count} calendarios`:'Todos los calendarios';
  if(isAdmin())host('organization-summary').textContent=areas.length?`${areas.length} ${areas.length===1?'área':'áreas'}`:'Todas las áreas';
  renderFilterPanel();
  
 }
 function visibleCalendarGroups(){return matchingGroups(calendarGroups(model(),ui().role,'',user()),filterSearch.calendars);}
 function visibleOrganizationGroups(){return matchingGroups(organizationGroups(model()),filterSearch.organization,'areas');}
 function visibleFilterIds(kind){
  if(kind==='calendars')return visibleCalendarGroups().flatMap(group=>group.calendars.map(calendar=>calendar.id));
  return [...visibleOrganizationGroups().flatMap(group=>group.areas.map(area=>area.id))];
 }
 function renderFilterPanel(){
  const chosen=selectedCalendarIds(ui()),single=isAdmin()&&chosen.length===1?chosen[0]:null;if(lockedCalendarId!==single)lockedCalendarId=null;
  host('calendars-choices').innerHTML=calendarControls(model(),ui(),calendarExpanded,filterSearch.calendars,single?{id:single,locked:!!lockedCalendarId}:null,calendarCollapsed);
  const ids=isAdmin()?visibleFilterIds('organization'):[];if(isAdmin())host('organization-choices').innerHTML=ids.length?organizationControls(model(),ui(),organizationExpanded,filterSearch.organization):`<p class="planning-empty">${filterSearch.organization.trim()?'No hay áreas con esta búsqueda.':isAdmin()?'No hay áreas. Agrega una desde el formulario de actividad.':'No hay áreas para mostrar.'}</p>`;
  for(const kind of isAdmin()?['calendars','organization']:['calendars']){
   const selection=allSelection(visibleFilterIds(kind),kind==='calendars'?selectedCalendarIds(ui()):ui().organizationAreaIds||[]),input=element.querySelector('[data-filter-all="'+kind+'"]');
   input.checked=selection.checked;input.indeterminate=selection.indeterminate;input.disabled=selection.disabled;input.setAttribute('aria-checked',selection.indeterminate?'mixed':String(selection.checked));
  }
  element.querySelectorAll('[data-indeterminate]').forEach(input=>input.indeterminate=true);
  applyCalendarLock();
 }
 /** Ronda 15: con el candado cerrado, la lista de calendarios queda fija (solo el candado sigue activo). */
 function applyCalendarLock(){
  if(!lockedCalendarId)return; // al soltarlo, la lista se vuelve a pintar habilitada
  element.querySelectorAll('[data-calendar-choice],[data-calendar-filter-group],[data-filter-all="calendars"]').forEach(input=>{input.disabled=true;});
 }
 function renderMonths(){
  monthViews.forEach(view=>view.destroy());monthViews=[];
  const p=model(),s=ui(),calendar=host('calendar');calendar.replaceChildren();
  const range=queryRange(p,queryOptions(s));
  const months=range?monthsBetween(range.start.slice(0,7),range.end.slice(0,7)):[];
  if(!months.length){calendar.innerHTML=s.timeScope==='favorites'?'<p class="planning-empty">Aún no marcas favoritas. Usa la estrella de las actividades para armar tu calendario.</p>':'<p class="planning-empty">Selecciona una consulta de tiempo con fechas válidas.</p>';return;}
  // Sin filtro Mes (ronda 4): el calendario muestra siempre todos los meses de la consulta; el Gantt conserva su propio mes.
  const chosen=months;
  const area=monthActivities(p,currentList()).map(a=>({...a,highlighted:highlightIds().includes(a.id),favorite:isStudent()&&ui().importantActivityIds.includes(a.id),title:visibleVocabulary(a.title),calendarId:'institutional',calendarTag:'',calendarTitle:'Calendario institucional',academicCalendarId:null}));
  const grids=document.createElement('div');grids.className='months-grid combined-months';calendar.append(grids);
  for(const code of chosen){
   const [year,mo]=code.split('-').map(Number),block=document.createElement('div');block.className='planning-month-cell';grids.append(block);
   const month=createMonthGrid({element:block,eventBus});month.mount();month.render({year,month:mo-1,calendar:null,activities:area,selectedDay:s.selectedDay,inspectedEvent:s.selectedActivityId?{id:s.selectedActivityId}:null,selectedActivityKey:s.ganttActivityKey,mode:'combined',maxVisibleLanes:2,almanaque:p.almanaque||[],annotations:annotationControls?.visible()||[]});monthViews.push(month);
   const header=block.querySelector('.month-title');if(header){header.querySelector(':scope > span')?.remove();const yearNode=document.createElement('small');yearNode.className='planning-month-year';yearNode.textContent=String(year);header.append(yearNode);}
  }
  monthLayout?.observe([...calendar.querySelectorAll('section.month-card')]);
 }
 function occurrenceRow(a,withCalendars=false,favoritesOnly=false){
  const related=ui().ganttDependency&&[ui().ganttDependency.predecessorId,ui().ganttDependency.dependentId].includes(a.id);
  const c=getCats(model())[a.category]||{label:'Categoría',color:'#607080'},status=activityStatus(a,listToday);
  const calendars=groupsFor(a);
  const dates=short(a.start)+(a.end===a.start?'':' – '+short(a.end));
  const description=`${a.title} · ${dates}${withCalendars?` · ${calendars.join(', ')||'Sin calendario'}`:''} · ${status.label}${a.audience==='internal'?' · Administrativa':''}`;
  const row=`<button type="button" class="planning-list-row ${related?'bg-primary-subtle':''}" data-open-activity="${esc(a.id)}" title="${esc(description)}" aria-label="${esc(`Ver actividad ${description}`)}"><span class="planning-color" style="background:${esc(c.color)}"></span>${occurrenceCopyMarkup({title:a.title,relationship:activityRelationshipSummary(model(),a,ui().role),dates,status,administrative:a.audience==='internal',collaborates:isAdmin()&&onlyCollaborates(a,store.getState().ui.organizationAreaIds)})}</button>`;
  return `<div class="planning-list-item ${highlightIds().includes(a.id)?'planning-highlighted':''} ${related?'border border-primary rounded':''}" style="--planning-activity-color:${esc(c.color)}">${row}<div class="planning-date-actions">${favoritesOnly||withCalendars?'':highlightButton(a)}${importantButton(a)}${isEditable(a)?secondaryRowAction({attribute:'data-edit-current',id:a.id,label:'Editar actividad',icon:'pencil'}):''}</div></div>`;
 }
 function renderList(){
  listToday=todayInLima();
  const list=currentList(),shown=shownActivities();
  if(host('student-download'))host('student-download').disabled=false;
  host('list-count').textContent=`${shown.length} de ${list.length}`;
  syncClearHighlights(host('clear-selection'),highlightIds());
  syncClearFavorites(host('clear-favorites'),isStudent()?ui().importantActivityIds:[]);
  const sorted=[...shown].sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||a.title.localeCompare(b.title,'es'));
  host('activity-list').innerHTML=(sorted.length?sorted.map(a=>occurrenceRow(a)).join(''):'<p class="planning-empty">No hay actividades con esta búsqueda.</p>');
  if(isAdmin()&&!filterBase().length)host('activity-list').innerHTML='<p class="planning-empty">No hay actividades para estos filtros. Ajusta la selección o crea una con ＋ Actividad.</p>';
 }
 function renderCategoryFilters(){
  host('category-filters').innerHTML=activityTreeMarkup({activities:filterBase(),categories:getCats(model()),ui:ui(),collapsed:treeSearchClosed,search:processSearch,processes:false});
  syncIndeterminate();
 }
 function render(){if(!model())return;studioBar?.refresh();scopeControls?.refresh();userSelector?.render();calendarTrash?.refresh();annotationControls?.refresh();for(const id of Object.keys(activityCategories))if(id.startsWith('custom-')&&!model().categories.some(c=>c.id===id))delete activityCategories[id];for(const category of model().categories.filter(c=>c.id.startsWith('custom-')))activityCategories[category.id]={label:visibleVocabulary(category.label),color:category.color,priority:3};renderTop();renderSidebar();renderMonths();renderList();renderCategoryFilters();renderAlmanac();renderCategories();renderCollisions();}
 function historyView(subject){
  // R49: el Historial no muestra borradores ajenos.
  const hidden=new Set(model().calendars.filter(c=>draftHiddenFrom(c,user())).map(c=>c.id)),seenEntry=e=>!(e.entityType==='calendar'&&hidden.has(e.entityId)),seen=planningSeenBy(model(),user()),seenPlanning=hidden.size?{...seen,history:seen.history.filter(seenEntry)}:seen;
  return historyFilters(seenPlanning,{calendarId:historyCalendar,operation:historyOperation,activityId:subject,search:historySearch,entries:service.getHistory(subject,{calendarId:historyCalendar}).filter(seenEntry)})+'<div data-history-results>'+historyContent(service.getHistory(subject,{calendarId:historyCalendar,operation:historyOperation,search:historySearch}).filter(seenEntry),{search:historySearch})+'</div>';
 }
 function renderHistory(){
  if(!hasAdminPanels()||!model()){host('history-panel')?.replaceChildren();return;}
  if(historyPlanning===model()&&lastHistorySubject===historySubject&&lastHistoryCalendar===historyCalendar&&lastHistoryOperation===historyOperation&&lastHistorySearch===historySearch&&lastHistoryUser===ui().currentUserId)return;
  const body=host('history-panel');if(!body)return;
  historyPlanning=model();lastHistorySubject=historySubject;lastHistoryCalendar=historyCalendar;lastHistoryOperation=historyOperation;lastHistorySearch=historySearch;lastHistoryUser=ui().currentUserId;
  body.innerHTML=historyView(historySubject);
 }
 function openHistory(subject=null){if(!hasAdminPanels())return;historySubject=subject;historyCalendar=null;historyOperation=null;historySearch='';renderHistory();studioBar.openPanel('historial');}
 function openCalendarHistory(id){if(!hasAdminPanels())return;historySubject=null;historyCalendar=id;historyOperation=null;historySearch='';renderHistory();studioBar.openPanel('historial');}
 function currentLayers(){return dialog?.stack||(rightLayers?.depth()?rightLayers:leftLayers);}
 function renderAlmanac(){
  const list=host('almanac-panel')?.querySelector('[data-almanac-list]');if(!list||lastAlmanac===model().almanaque)return;lastAlmanac=model().almanaque;list.innerHTML=almanacListMarkup(lastAlmanac,{editable:isManager()});
 }
 // Ronda 23: panel Categorías (solo administración). Cuenta sin filtros: desactivar afecta a todas las actividades.
 function renderCategories(){
  const panel=host('categories-panel');if(!panel)return;
  panel.querySelectorAll('[data-category-state-filter]').forEach(b=>{const selected=b.dataset.categoryStateFilter===categoryStateFilter;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',String(selected));});
  panel.querySelector('[data-category-list]').innerHTML=categoryManagementMarkup(model(),{filter:categoryStateFilter,search:categorySearch,editable:isManager()});
 }
 function openAlmanac(){if(isAdmin())studioBar.openPanel('almanaque');}
 const tilesLayerId=stack=>`planning-${stack===rightLayers?'right':'left'}-almanac-tiles`;
 function openAlmanacTiles(trigger){
  if(!isManager()||dialog||confirmation)return;
  const side=triggerSide(trigger)||createSide(trigger)||'right',stack=side==='left'?leftLayers:rightLayers;
  stack.open(tilesLayerId(stack),trigger);
 }
 const collisionRows=memo(()=>{const p=model(),range=queryRange(p,queryOptions(ui()));return range?findCollisions({activities:rawList(),nonWorkingDays:expandHolidays(p.almanaque||[],range.start,range.end)}):[];});
 /** El número va en el título del panel; se usa la API pública de AppStudio (acciones.restablecer). */
 function setCollisionTitle(count){
  const state=studio?.store.getState(),panel=state?.panels.colisiones,title=`Colisiones · ${count}`;
  if(!panel||panel.title===title)return;
  studio.store.dispatch(window.AppStudio.acciones.restablecer({...state,panels:{...state.panels,colisiones:{...panel,title}}}));
 }
 function collisionText(row){
  const p=model(),find=id=>p.activities.find(a=>a.id===id),dates=(start,end)=>short(start)+(end===start?'':' – '+short(end));
  if(row.type==='almanaque'){const a=find(row.activityIds[0]),n=row.days.length;return `<i class="bi bi-calendar-x text-danger" aria-hidden="true"></i><span><strong>${esc(a?.title)}</strong> cae en ${n===1?'un día no laborable':`${n} días no laborables`}: ${row.days.slice(0,3).map(d=>`${escapeHtml(holidayTypes[d.tipo]||'No laborable')} · ${escapeHtml(d.nombre)} (${short(d.fecha)})`).join('; ')}${n>3?` y ${n-3} más`:''}</span>`;}
  const [a,b]=row.activityIds.map(find),calendar=p.calendars.find(c=>c.id===row.calendarId);
  return `<i class="bi bi-intersect text-warning-emphasis" aria-hidden="true"></i><span><strong>${esc(a?.title)}</strong> se cruza con <strong>${esc(b?.title)}</strong> · ${esc(calendar?.name||'Calendario')} · ${esc(getCats(p)[row.category]?.label||row.category)} · ${dates(row.start,row.end)}</span>`;
 }
 function renderCollisions(){
  const target=host('collisions');if(!target)return;
  const rows=collisionRows(),active=highlightIds();collisionCount=rows.length;setCollisionTitle(rows.length);
  target.innerHTML=rows.length?`<div class="list-group list-group-flush small">${rows.map(row=>{const current=row.activityIds.every(id=>active.includes(id));return `<button type="button" class="list-group-item list-group-item-action d-flex align-items-start gap-2 ${current?'active':''}" data-collision="${escapeHtml(row.id)}" aria-pressed="${current}">${collisionText(row)}</button>`;}).join('')}</div>`:'<p class="planning-empty m-0">Sin cruces</p>';
 }
 /** Resalta las actividades del cruce y va a su mes. */
 function focusCollision(id){
  const row=collisionRows().find(r=>r.id===id);if(!row)return;
  const range=queryRange(model(),queryOptions(ui())),month=(range&&row.start<range.start?range.start:row.start).slice(0,7);
  if(ui().timeScope==='year'&&ui().year!==Number(month.slice(0,4)))dispatch({year:Number(month.slice(0,4))});
  dispatch({highlightedActivityIds:[...new Set(row.activityIds.map(displayIdOf))]});
  // Va a su mes desplazándose hasta él (ya no hay filtro Mes que lo aísle).
  requestAnimationFrame(()=>element.querySelector('.highlighted-band,.highlighted-row')?.closest('.planning-month-cell,.isur-gantt-row')?.scrollIntoView({block:'start',behavior:'smooth'}));
 }
 function syncLayerInteraction(){
  userSelector?.render();const active=currentLayers(),blocked=!!confirmation||!!dialog&&!dialog.layer,layered=!!leftLayers?.depth()||!!rightLayers?.depth();
  if(studio)studio.root.inert=!!dialog||!!confirmation||layered;
  leftLayers?.suspend(blocked||active!==leftLayers&&layered);rightLayers?.suspend(blocked||active!==rightLayers&&layered);
 }

 function openDialog(kind,subject=null,draft=null,trigger=document.activeElement){
  
  if(trigger?.hasAttribute('data-row-menu-action'))trigger=trigger.closest('.dropdown').querySelector('[data-row-more]');
  if(!isAdmin()&&['detail','source-detail'].includes(kind)&&!canViewActivity(model().activities.find(activity=>activity.id===subject),model(),ui().role))return;
  const parent=dialog?.layer?dialog:null,side=parent?(parent.stack===leftLayers?'left':'right'):triggerSide(trigger)||createSide(trigger)||'right',fromFilter=!!parent||!!triggerSide(trigger)||!!createSide(trigger);
  if(kind==='history'&&!fromFilter){if(dialog)closeDialog();openHistory(subject);return;}
  if(kind==='history'){kind='filter-history';historyCalendar=null;historyOperation=null;historySearch='';}
  if(['history','filter-history'].includes(kind)&&!hasAdminPanels())return;
  if(['area','category','almanac','almanac-impact'].includes(kind)&&!isManager())return;
  if(['calendar','share-calendar','replicate-calendar','audience'].includes(kind)&&!canCreateCalendars())return;
  if(kind==='calendar'&&subject&&!managesCalendar(subject))kind='calendar-detail';
  if(['activity','rename'].includes(kind)&&subject&&!editableDialog(kind,subject))kind='source-detail';
  if(!['detail','source-detail','calendar-detail','day','history','download'].includes(kind)&&!isEditable())return;
  const stack=parent?.stack||(side==='right'?rightLayers:leftLayers),id=`planning-${side}-dialog${parent?'-'+(++dialogSequence):''}`;
  let layer=stack.get(id);
  if(!layer){layer=stack.create({id,title:'Actividad',onRequestClose:requestDialogClose,onClosed:()=>{if(dialog?.layer===layer)finishDialog(dialog);},initialFocus:()=>layer.element.querySelector('[name]:not([type="hidden"]):not([readonly]):not(:disabled)')});layer.element.classList.add('planning-dialog');}
  const originLayer=trigger?.closest?.('[data-filter-layer]');
  const scrollBody=originLayer?.querySelector('.planning-form-content')||originLayer?.querySelector('.offcanvas-body');
  dialog={kind,subject,draft,layer,stack,parent,trigger:rememberFocusTarget(trigger),returnScroll:scrollBody?{element:scrollBody,top:scrollBody.scrollTop}:null};
  if(!parent)previousBodyOverflow=document.body.style.overflow;
  syncLayerInteraction();renderDialog();stack.open(id,trigger);
 }
 function releaseFormPickers(){for(const [form,pickers] of formPickers)if(!form.isConnected){pickers.destroy();formPickers.delete(form);}}
 function releasePeople(form){personForms.get(form)?.destroy();personForms.delete(form);}
 function finishDialog(closing){
  if(dialog!==closing)return;
  const modal=host('modal');releasePeople(modal.querySelector('form'));destroyActivityTiles(modal.querySelector('form'));modal.replaceChildren();releaseFormPickers();if(!closing.layer)modal.hidden=true;
  if(closing.parent){dialog=closing.parent;host('modal').inert=false;syncLayerInteraction();if(closing.closeParent)closeDialog();return;}
  dialog=null;
  document.body.classList.remove('planning-dialog-open');document.body.style.overflow=previousBodyOverflow;syncLayerInteraction();
  if(closing.saved&&closing.kind==='almanac'&&closing.stack){const tiles=tilesLayerId(closing.stack);if(closing.stack.top()?.element.id===tiles)closing.stack.close(tiles);}
  if(closing.returnScroll)closing.returnScroll.element.scrollTop=closing.returnScroll.top;
  if(!closing.layer&&!confirmation&&!restoreFocusTarget(closing.trigger,document.body)&&closing.trigger?.panelId)element.querySelector('[data-panel="'+closing.trigger.panelId+'"] [data-planning-command="activity"]')?.focus({preventScroll:true});
 }
 function closeDialog(){
  if(!dialog)return;const closing=dialog;closeActivityTile(host('modal').querySelector('form'),{immediate:true,restoreFocus:false});
  if(closing.layer)closing.stack.close(closing.layer.element.id);else finishDialog(closing);
 }
 function requestDialogClose(){const form=host('modal').querySelector('form');if(!closeActivityTile(form)&&!closeActivityCatalog(form))closeDialog();}
 /** Ronda 20: el catálogo es un paso dentro del formulario. La flecha ← (o Escape) vuelve al formulario;
  * R41: Agregar existente y Crear a partir de esta sustituyen al guardado mientras está abierto. */
 function setActivityCatalog(form,open){
  const panel=form?.querySelector('[data-activity-catalog]');if(!panel)return false;
  const toggle=form.querySelector('[data-activity-catalog-toggle]'),add=form.querySelector('[data-catalog-add]'),use=form.querySelector('[data-catalog-use]'),submit=form.querySelector('.planning-form-actions [type="submit"]');
  panel.hidden=!open;form.classList.toggle('is-catalog-open',open);toggle.setAttribute('aria-expanded',String(open));
  toggle.hidden=open;if(submit)submit.hidden=open;use.hidden=!open;use.disabled=true;add.hidden=!open;add.disabled=true;
  if(open){const calendarId=new FormData(form).getAll('calendarIds')[0]||selectedCalendarIds(ui())[0]||'';dialog.catalogSelected=new Set();panel.innerHTML=catalogMarkup(model(),{canUse:isEditable,canAdd:a=>canAssociateActivity(model(),user(),a,model().calendars.find(c=>c.id===calendarId)),role:ui().role,areaId:user().areaId,calendarId});panel.querySelector('[data-catalog-search]').focus();}else toggle.focus({preventScroll:true});
  return true;
 }
 function syncCatalogActions(form){
  const selected=dialog.catalogSelected||new Set(),calendar=model().calendars.find(c=>c.id===form.querySelector('[data-catalog-calendar]').value);
  form.querySelector('[data-catalog-use]').disabled=selected.size!==1||![...selected].every(id=>isEditable(model().activities.find(a=>a.id===id)));
  form.querySelector('[data-catalog-add]').disabled=!selected.size||![...selected].every(id=>canAssociateActivity(model(),user(),model().activities.find(a=>a.id===id),calendar));
 }
 function renderCatalog(form,query=''){
  const panel=form.querySelector('[data-activity-catalog]'),calendarId=panel.querySelector('[data-catalog-calendar]')?.value||'',selected=dialog.catalogSelected??=new Set();
  panel.innerHTML=catalogMarkup(model(),{canUse:isEditable,canAdd:a=>canAssociateActivity(model(),user(),a,model().calendars.find(c=>c.id===calendarId)),role:ui().role,areaId:user().areaId,calendarId,search:query,user:user()});
  // R46.11: lo que ya está en el calendario elegido se oculta y deja de estar marcado.
  if(calendarId)for(const id of [...selected]){const a=model().activities.find(x=>x.id===id);if(a&&belongsToCalendar(a,calendarId,model()))selected.delete(id);}
  for(const input of panel.querySelectorAll('[name="catalogSourceActivity"]'))input.checked=selected.has(input.value);
  form.querySelector('[data-catalog-use]').disabled=selected.size!==1||![...selected].every(id=>isEditable(model().activities.find(a=>a.id===id)));form.querySelector('[data-catalog-add]').disabled=!selected.size||![...selected].every(id=>canAssociateActivity(model(),user(),model().activities.find(a=>a.id===id),model().calendars.find(c=>c.id===form.querySelector('[data-catalog-calendar]').value)));
 }
 function closeActivityCatalog(form){return form?.classList.contains('is-catalog-open')?setActivityCatalog(form,false):false;}
 function openAreaFromActivity(trigger){
  if(!isManager())return;const parent=dialog,stack=parent.stack||rightLayers,id=stack===leftLayers?'planning-left-area-dialog':'planning-right-area-dialog';
  let layer=stack.get(id);
  if(!layer){layer=stack.create({id,title:'Agregar área',onRequestClose:requestDialogClose,onClosed:()=>{if(dialog?.layer===layer)finishDialog(dialog);},initialFocus:()=>layer.element.querySelector('[name]')});layer.element.classList.add('planning-dialog');}
  host('modal').inert=true;
  dialog={kind:'area',layer,stack,parent,trigger:rememberFocusTarget(trigger)};
  renderDialog();stack.open(id,trigger);syncLayerInteraction();
 }
 /** Estado (Borrador / Publicado) y, si ya está publicado, para quién es. */
 const calendarStatusFields=c=>'<label class="planning-form-field"><span>Estado</span><select name="status" required data-calendar-status>'+options([['borrador','Borrador'],['publicado','Publicado']].filter(([v])=>v!=='borrador'||!c||calendarStatus(c)==='borrador'||canDraftCalendar(user(),c))/* R49 */,c?calendarStatus(c):'borrador')+'</select></label>'+(c&&calendarStatus(c)==='publicado'?'<label class="planning-form-field"><span>Para quién</span><select name="type" required>'+options(audienceChoices,c.type)+'</select></label>':'');
 const audienceChoices=[['administrative','Solo administración'],['academic','Todos (alumnos y público)']];
 /** Capa "¿Para quién es?": se abre al pasar un calendario de Borrador a Publicado, encima y del mismo lado. */
 function openAudience(trigger,{calendarId=null,form=null}={}){
  if(!canCreateCalendars()||calendarId&&!managesCalendar(calendarId))return;
  const parent=dialog?.layer?dialog:null,side=parent?(parent.stack===rightLayers?'right':'left'):(triggerSide(trigger)||createSide(trigger)||'left');
  const stack=parent?.stack||(side==='right'?rightLayers:leftLayers),id=`planning-${stack===rightLayers?'right':'left'}-audience-dialog`;
  let layer=stack.get(id);
  if(!layer){layer=stack.create({id,title:'¿Para quién es?',onRequestClose:requestDialogClose,onClosed:()=>{if(dialog?.layer===layer)finishDialog(dialog);},initialFocus:()=>layer.element.querySelector('[name="audienceType"]:checked')});layer.element.classList.add('planning-dialog');}
  if(parent)host('modal').inert=true;
  dialog={kind:'audience',subject:calendarId,draft:form?Object.fromEntries(new FormData(form).entries()):null,layer,stack,parent,trigger:parent?rememberFocusTarget(trigger):dialog?.trigger||rememberFocusTarget(trigger)};
  if(!parent){previousBodyOverflow=document.body.style.overflow;}
  syncLayerInteraction();renderDialog();stack.open(id,trigger);
 }
 // R46.3 (10/12/2026): al crear un calendario se pueden agregar de una vez las actividades vigentes que caen
 // completas dentro de sus fechas (las mismas actividades, sin copiarlas). Luego se quitan las que no correspondan.
 async function addExistingActivities(calendarId){
  const p=model(),c=p.calendars.find(x=>x.id===calendarId);if(!c)return;
  const ids=p.activities.filter(a=>!a.deletedAt&&a.start>=c.start&&a.end<=c.end&&canAssociateActivity(p,user(),a,c)).map(a=>a.id);
  if(ids.length)await service.associateActivities(calendarId,ids);
 }
 /** Tras guardar un calendario desde su capa: se busca y se selecciona, como hasta ahora. */
 function selectSavedCalendar(id,next){
  filterSearch.calendars='';element.querySelector('[data-filter-search="calendars"]').value='';calendarExpanded.add(next.calendars.find(calendar=>calendar.id===id).group);
  dispatch({calendarIds:[...new Set([...selectedCalendarIds(ui()),id])],visibleMonth:'all',selectedDay:null,dateFrom:'',dateTo:''});
 }
 function field(label,name,type,value='',extra=''){return `<label class="planning-form-field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value??'')}" ${extra}></label>`;}
 function calendarOwnerFields(calendar=null){
  const p=model(),areas=calendarOwnerAreaIds(p,user()),manager=isManager(),locked=!!calendar&&user().rank==='trabajador';
  const selected=calendar?calendar.areaId||'':user().rank==='trabajador'&&areas.length===1?areas[0]:'';
  const entries=[...(manager?[['','Institucional (sin área)']]:[['','Elige un área']]),...p.areas.filter(a=>areas.includes(a.id)).map(a=>[a.id,a.name])];
  // R43.4 (reemplaza la R42.3, que lo había quitado): vuelve el calendario padre, con la lista plegable de «Actividad padre».
  // R46: reemplaza «para directores (ED) el campo va oculto»: ahora lo ven y eligen entre los calendarios que administran.
  const descendants=new Set(calendar?[calendar.id]:[]);for(let grew=true;grew;){grew=false;for(const c of p.calendars)if(c.parentId&&descendants.has(c.parentId)&&!descendants.has(c.id)){descendants.add(c.id);grew=true;}}
  const parents=p.calendars.filter(c=>!c.deletedAt&&!descendants.has(c.id)&&(managesCalendar(c.id)||c.id===calendar?.parentId)).map(c=>({id:c.id,title:c.name,start:c.start,end:c.end})).sort((x,y)=>x.title.localeCompare(y.title,'es'));
  return `<label class="d-block mb-2">Área dueña<select class="form-select" name="areaId" ${manager?'':'required'} ${locked?'disabled':''}>${options(entries,selected)}</select></label>${locked?`<input type="hidden" name="areaId" value="${esc(selected)}">`:''}${parentChoiceField({noun:'calendario',options:parents,current:parents.find(c=>c.id===calendar?.parentId)||null})}`;
 }
 function formContent(){
  const s=ui(),p=model(),data=dialog?.subject,cat=getCats(p);
  if(dialog.kind==='calendar-detail'){
   const c=p.calendars.find(c=>c.id===data);return {title:'Detalle del calendario',body:c?`<h3 class="fs-6">${esc(c.name)}</h3><dl><dt>Área</dt><dd>${esc(c.areaId?p.areas.find(a=>a.id===c.areaId)?.name:'Institucional')}</dd><dt>Fechas</dt><dd>${short(c.start)} – ${short(c.end)}</dd><dt>Calendario principal</dt><dd>${esc(p.calendars.find(parent=>parent.id===c.parentId)?.name||'Ninguno')}</dd><dt>Estado</dt><dd>${esc(calendarStatus(c))}</dd><dt>Autor</dt><dd>${esc(c.authorName||'Fuente Excel 2027 v2')}</dd></dl><p class="small text-body-secondary">${esc(calendarReadOnlyReason(p,user(),c))}</p>`:'Calendario no encontrado.'};
  }
  if(dialog.kind==='filter-history')return {title:'Historial de actividad',body:historyView(data)};
  if(dialog.kind==='rename'){
   const a=p.activities.find(a=>a.id===data&&!a.deletedAt);
   return {title:'Renombrar actividad',body:`<p class="planning-form-note">Se cambiarán todas las fechas de este nombre en ${esc(cat[a.category]?.label||a.category)}.</p>${field('Nombre de la actividad','title','text',a.title,'required maxlength="120"')}<button type="submit" class="btn btn-primary">Guardar nombre</button>`};
  }
  if(dialog.kind==='download')return {title:'Descargar a mi calendario (.ics)',body:'<button type="button" class="btn btn-primary" data-download-choice="visible">Lo que estoy viendo</button> <button type="button" class="btn btn-outline-secondary" data-download-choice="favorites">Solo mis favoritas</button>'};
  if(dialog.kind==='audience'){
   const c=p.calendars.find(c=>c.id===data),current=dialog.draft?.type||c?.type||'academic',name=dialog.draft?.name||c?.name||'';
   return {title:'¿Para quién es?',body:`<p class="planning-form-note">Al publicar «${esc(name)}», ¿quién lo verá?</p><fieldset class="planning-areas-field"><legend class="visually-hidden">Para quién es</legend>${audienceChoices.map(([value,label])=>`<label class="d-flex align-items-center gap-2"><input type="radio" name="audienceType" value="${value}" ${value===current?'checked':''} required> ${label}</label>`).join('')}</fieldset><button type="submit" class="btn btn-primary">Publicar</button>`};
  }
  // R22: el responsable obligatorio se conserva al replicar; la opción sustituye copiar personas por copiar solo colaboradoras.
  if(dialog.kind==='share-calendar'){
   const c=p.calendars.find(c=>c.id===data&&!c.deletedAt);
   return {title:'Nuevo calendario con las mismas actividades',body:`<p>Se asociarán las actividades de ${esc(c.name)} sin copiarlas. Los cambios se verán en todos los calendarios que las incluyen.</p>${calendarOwnerFields()}${field('Nombre','name','text','','required maxlength="120"')}<div class="planning-form-actions"><button type="submit" class="btn btn-primary">Crear calendario</button></div>`};
  }
  if(dialog.kind==='replicate-calendar'){
   const c=p.calendars.find(c=>c.id===data&&!c.deletedAt),d=replicationDefaults(c,p);
   return {title:'Replicar calendario',body:`${calendarOwnerFields()}<div class="mb-2"><strong>${esc(c.name)}</strong></div>${field('Nombre','name','text',d.name,'required maxlength="120"')}<div class="text-danger small" data-replica-name-error hidden>Ya existe un calendario con ese nombre.</div><div class="planning-form-row">${field('Fecha inicial','start','date',d.start,'required')}${field('Fecha final','end','text','','readonly class="form-control bg-body-tertiary" aria-label="Fecha final calculada"')}</div><fieldset class="planning-areas-field"><legend>Conservar</legend><label><input type="checkbox" name="copyCategories" checked> Categorías</label><label><input type="checkbox" name="copyPeople"> Personas colaboradoras</label><label><input type="checkbox" name="copyDependencies"> Dependencias</label></fieldset><div data-replica-preview class="d-flex flex-column gap-2"></div><div class="planning-form-actions"><button type="submit" class="btn btn-primary">Replicar</button></div>`};
  }
  if(dialog.kind==='calendar'){
   const c=p.calendars.find(c=>c.id===data),groups=[...new Set(['Ingresantes','Regulares','Titulación',...p.calendars.filter(c=>!c.deletedAt&&!draftHiddenFrom(c,user())).map(c=>c.group)])].filter(Boolean);
   return {title:c?'Editar calendario':'Crear calendario',body:calendarOwnerFields(c)+field('Nombre','name','text',c?.name||'','required maxlength="120"')+'<label class="planning-form-field"><span>Grupo</span><select name="group" data-calendar-group>'+options(groups.map(g=>[g,g]),c?.group||'Ingresantes')+'</select></label><button type="button" class="planning-inline-add" data-new-group><i class="bi bi-plus-lg" aria-hidden="true"></i> Nuevo</button><div class="planning-new-category planning-new-group" data-group-editor hidden><label>Nombre del grupo<input type="text" data-group-name maxlength="70" autocomplete="off" placeholder="Ej.: Cursos de extensión"></label><button type="button" class="planning-inline-save" data-save-group>Crear y seleccionar</button><small class="planning-inline-error" data-group-error role="alert"></small></div>'+calendarStatusFields(c)+field('Fecha inicial','start','date',c?.start||s.year+'-01-01','required')+field('Fecha final','end','date',c?.end||s.year+'-12-31','required')+(c?'':'<div class="form-check mb-3"><input class="form-check-input" type="checkbox" name="withExisting" id="planning-calendar-existing"><label class="form-check-label" for="planning-calendar-existing">Agregar las actividades existentes de estas fechas</label></div>')+'<button type="submit" class="btn btn-primary">Guardar calendario</button>'};
  }
  if(dialog.kind==='area')return {title:'Agregar área',body:`<p class="planning-form-note">Selecciona la dirección del área.</p>${field('Nombre del área','name','text','','required maxlength="70"')}<label class="planning-form-field"><span>Dirección</span><select name="directionId" required>${options(p.directions.map(x=>[x.id,directionOptionLabel(x)]),s.ownDirectionId)}</select></label><button type="submit" class="btn btn-primary w-100">Agregar área</button>`};
  if(dialog.kind==='category')return {title:'Crear categoría',body:`${field('Nombre de categoría','name','text','','required maxlength="70"')}${field('Color','color','color','#246b9b','required')}<button type="submit" class="btn btn-primary w-100">Guardar categoría</button>`};
  if(dialog.kind==='activity'){
   const a=data&&p.activities.find(x=>x.id===data),proposed=dialog.draft||{};const defaults=activityDefaults(p,s),day=proposed.start??defaults.day;
   const allowed=editableAreaIds(p,user()),requested=a?.responsibleAreaId||proposed.responsibleAreaId||defaults.responsibleAreaId;const assigned=[allowed.includes(requested)?requested:allowed[0]];
   return {title:a?'Modificar actividad':'Agregar actividad',body:`${field('Nombre de la actividad','title','text',a?.title||proposed.title||'','required maxlength="120"')}<div class="planning-form-row">${field('Fecha inicial','start','date',a?.start||day,'required')}${field('Fecha final','end','date',a?.end??proposed.end??day,'required')}</div><label><input type="checkbox" data-single-date ${(a?a.start===a.end:(proposed.end??day)===day)?'checked':''}> Fecha única</label>${activityParentField(p,a||proposed)}<div class="planning-form-field"><span><label for="planning-activity-category">Categoría</label></span><div class="planning-category-picker"><select id="planning-activity-category" name="category" data-activity-category>${options(categoryChoices(p,a?.category).map(c=>[c.id??'',c.label+(c.active?'':' (inactiva)')]),(a?a.category:categoryForNewActivity(p,Object.hasOwn(proposed,'category')?proposed.category:'clases'))??'')}</select><button type="button" class="planning-inline-add" data-planning-command="new-category" data-institution-action aria-expanded="false" aria-controls="planning-new-category"><i class="bi bi-plus-lg" aria-hidden="true"></i> Nueva</button></div><div class="planning-new-category" id="planning-new-category" data-planning-host="new-category" hidden><label>Nombre de categoría<input type="text" data-new-category-name maxlength="70" autocomplete="off" placeholder="Ej.: Ceremonias"></label><label>Color<input type="color" data-new-category-color value="#246b9b" aria-label="Color de la nueva categoría"></label><button type="button" class="planning-inline-save" data-planning-command="save-inline-category">Crear y seleccionar</button><div class="planning-inline-error" role="alert" data-inline-category-error hidden></div></div></div><label class="planning-form-field"><span>Tipo</span><select name="audience">${options([['public','Académica'],['internal','Administrativa']],a?.audience||proposed.audience||'public')}</select></label><fieldset class="planning-areas-field" data-responsibility-areas><legend>Responsable</legend><input type="search" class="planning-area-search" data-area-search placeholder="Buscar área…" aria-label="Buscar área responsable">${allowed.length?p.areas.filter(area=>allowed.includes(area.id)).map(area=>areaOptionMarkup(area,p,assigned)).join(''):'<p class="planning-form-note">No hay áreas disponibles.</p>'}</fieldset><fieldset class="planning-areas-field" data-calendar-choices><legend>Calendarios</legend><input type="search" class="planning-area-search" data-calendar-search placeholder="Buscar calendario…" aria-label="Buscar calendario">${visibleCalendars(p,'administrativo',user()).map(c=>`<label data-calendar-name="${esc(c.name)}"><input type="checkbox" name="calendarIds" value="${escapeHtml(c.id)}" ${(a?.calendarIds||proposed.calendarIds||defaults.calendarIds).includes(c.id)?'checked':''}> ${esc(c.name)}</label>`).join('')}</fieldset><div class="planning-form-actions">${a?'<button type="button" class="btn btn-outline-danger" data-delete-current>Retirar actividad</button>':''}<button type="submit" class="btn btn-primary">${a?'Guardar cambios':'Registrar actividad'}</button>${a?'':'<button type="button" class="btn btn-outline-primary" data-activity-catalog-toggle aria-expanded="false"><i class="bi bi-book" aria-hidden="true"></i> Catálogo</button><button type="button" class="btn btn-primary" data-catalog-add disabled hidden><i class="bi bi-link-45deg" aria-hidden="true"></i> Agregar existente</button><button type="button" class="btn btn-outline-primary" data-catalog-use disabled hidden><i class="bi bi-check2" aria-hidden="true"></i> Crear a partir de esta</button>'}</div>${a?'<p class="planning-form-note">Las fechas pueden cambiar y el historial conserva los valores anteriores.</p>':''}`};
  }
  if(dialog.kind==='day'){
   const day=data;const items=monthActivities(model(),currentList()).filter(a=>a.start<=day&&a.end>=day);
   const holidays=expandHolidays(p.almanaque,day,day);
   const almanac=holidays.map(holiday=>`<p class="planning-form-note"><strong>${holidayTypes[holiday.tipo]}</strong> · ${escapeHtml(holiday.nombre)}</p>`).join('');
   const controls=isEditable()?`<div class="planning-form-actions"><button type="button" class="btn btn-primary" data-activity-day="${day}"><i class="bi bi-plus-lg" aria-hidden="true"></i> Actividad</button></div>`:'';
   return {title:`Detalle del día · ${formatDate(day)}`,body:almanac+controls+(items.length?items.map(a=>`<button type="button" class="planning-day-item" data-detail="${esc(a.id)}">${esc(a.title)} <small>${groupsFor(a).length?`Calendarios: ${esc(groupsFor(a).join(', '))}`:''}</small></button>`).join(''):'<p>Sin actividades visibles en esta fecha.</p>')};
  }
  if(dialog.kind==='almanac-impact')return {title:'Actividades afectadas · '+holidayTypes[dialog.draft.impact.holiday.tipo],body:almanacImpactMarkup(dialog.draft.impact)};
  if(dialog.kind==='almanac'){const type=dialog.draft?.tipo||'feriado';return {title:dialog.draft?.updateId?'Modificar día no laborable':holidayTypes[type],body:almanacFormContent(p.almanaque,{type,editingId:dialog.draft?.holidayId,updateId:dialog.draft?.updateId,year:dialog.draft?.year??ui().year})};}
  if(dialog.kind==='detail'||dialog.kind==='source-detail'){
   const a=p.activities.find(x=>x.id===data&&!x.deletedAt);if(!a||(!isAdmin()&&a.audience!=='public'))return {title:'Detalle',body:'<p>Actividad no encontrada.</p>'};
   const areas=[a.responsibleAreaId].map(id=>p.areas.find(x=>x.id===id)?.name||id);
   return {title:'Detalle de actividad',body:`<h3 class="planning-detail-title">${esc(a.title)}</h3><dl class="planning-detail"><dt>Categoría</dt><dd>${esc(getCats(p)[a.category]?.label||a.category)}</dd><dt>Inicio</dt><dd>${esc(formatDate(a.start))}</dd><dt>Fin</dt><dd>${esc(formatDate(a.end))}</dd>${detailVisibility(s,a)}${isAdmin()?`<dt>Área responsable</dt><dd>${esc(areas.join(', '))}</dd><dt>Áreas colaboradoras</dt><dd>${esc((a.collaboratorAreaIds||[]).map(id=>p.areas.find(x=>x.id===id)?.name||id).join(', ')||'Ninguna')}${onlyCollaborates(a,s.organizationAreaIds)?collaborationBadge:''}</dd>`:''}${detailPeople(s,a,p)}</dl>${detailCalendars(s,groupsFor(a))}${isAdmin()?(a.calendarIds||[]).filter(id=>p.calendars.some(c=>c.id===id&&!c.deletedAt)&&canAssociateActivity(p,user(),a,p.calendars.find(c=>c.id===id))).map(id=>`<button type="button" class="btn btn-sm btn-outline-secondary mb-2" data-unlink-calendar="${esc(id)}" data-unlink-activity="${esc(a.id)}">Quitar del calendario ${esc(p.calendars.find(c=>c.id===id).name)}</button>`).join(''):''}${detailParentage(s,a,p)}${detailEditScope(s,p,user(),a)}<div class="planning-form-actions">${importantButton(a,true)}${hasAdminPanels()?`<button type="button" class="btn btn-outline-secondary" data-history="${esc(a.id)}">Ver historial local</button>`:''}${isEditable(a)?`<button type="button" class="btn btn-primary" data-edit-current="${esc(a.id)}">Editar actividad</button>`:''}</div>`};
  }
  return {title:'Información',body:'<p>Sin contenido.</p>'};
 }
 function refreshUserDialog(){
  lastAlmanac=null;if(confirmation&&!confirmation.busy)closeConfirmation(false);
  if(!dialog)return;
  const institution=['area','category','almanac','almanac-impact'];
  if(['calendar','audience'].includes(dialog.kind)&&dialog.subject&&!managesCalendar(dialog.subject)){dialog.kind='calendar-detail';dialog.draft=null;}
  if(institution.includes(dialog.kind)&&!isManager()||['history','filter-history'].includes(dialog.kind)&&!hasAdminPanels()||dialog.kind==='activity'&&!dialog.subject&&!isEditable()){
   dialog.closeParent=!!dialog.parent;closeDialog();return;
  }
  const active=dialog;
  for(let parent=active.parent;parent;parent=parent.parent){
   if(institution.includes(parent.kind)&&!isManager()||['history','filter-history'].includes(parent.kind)&&!hasAdminPanels()){active.closeParent=true;closeDialog();return;}
   dialog=parent;
   if(['activity','rename'].includes(parent.kind)&&parent.subject&&!editableDialog(parent.kind,parent.subject)){parent.kind='source-detail';parent.draft=null;}
   renderDialog();dialog=active;
  }
  if(['activity','rename'].includes(dialog.kind)&&dialog.subject&&!editableDialog(dialog.kind,dialog.subject)){dialog.kind='source-detail';dialog.draft=null;}
  else if(dialog.kind==='activity'&&!dialog.subject){
   const form=host('modal').querySelector('form');dialog.draft={...dialog.draft,...Object.fromEntries(new FormData(form)),...personForms.get(form)?.state(),calendarIds:new FormData(form).getAll('calendarIds'),predecessorIds:new FormData(form).getAll('predecessorIds')};
   if(!editableAreaIds(model(),user()).includes(dialog.draft.responsibleAreaId)){dialog.draft.responsibleAreaId=null;dialog.draft.responsiblePersonId=null;}
  }
  renderDialog();
 }
 function renderDialog(){
  const modal=host('modal');if(!dialog){closeDialog();return;}const {title,body}=formContent();
  releasePeople(modal.querySelector('form'));
  destroyActivityTiles(modal.querySelector('form'));
  if(!dialog.parent)previousBodyOverflow=modal.hidden?document.body.style.overflow:previousBodyOverflow;
  if(!dialog.layer)modal.hidden=false;document.body.classList.add('planning-dialog-open');document.body.style.overflow='hidden';
  modal.classList.toggle('planning-replica-dialog',dialog.kind==='replicate-calendar');modal.classList.toggle('planning-readable-detail',['detail','source-detail','group'].includes(dialog.kind));modal.setAttribute('aria-label',title);
  modal.innerHTML=filterLayerHeader(title,modal.id)+`<div class="${LAYER_BODY_CLASS} planning-dialog-scroll"><form data-planning-form>`+body+'<div class="alert alert-danger small" data-dialog-error role="alert" hidden></div>'+'</form></div>';
  if(dialog.kind==='activity'&&isAdmin()){
   const a=model().activities.find(a=>a.id===dialog.subject),selected=predecessorIds(a),candidates=model().activities.filter(p=>p.id!==a?.id&&(!p.deletedAt||selected.includes(p.id))).sort((a,b)=>a.activityNumber-b.activityNumber);
   modal.querySelector('.planning-form-actions').insertAdjacentHTML('beforebegin',`<fieldset class="planning-areas-field"><legend>Predecesoras</legend><div class="planning-predecessor-tags" data-dependency-tags>${selected.map(id=>dependencyTag(model().activities.find(p=>p.id===id))).join('')}</div><input type="search" class="planning-area-search" data-dependency-search placeholder="Buscar por Id, nombre o fechas…" aria-label="Buscar predecesoras por Id, nombre o fechas"><label class="planning-form-field"><span>Agregar predecesora (opcional)</span><select data-dependency-select>${options([['','Seleccionar actividad…'],...candidates.map(p=>[p.id,`${p.activityNumber} · ${p.title} · ${short(p.start)}${p.end===p.start?'':' – '+short(p.end)}${p.deletedAt?' (retirada)':''}`])],'')}</select></label></fieldset>`);
   refreshDependencyOptions(modal.querySelector('form'));
   mountActivityTiles(modal.querySelector('form'),model());
   const form=modal.querySelector('form');if(!a){form.classList.add('planning-create-activity');form.insertAdjacentHTML('beforeend','<section data-activity-catalog hidden></section>');if(dialog.draft?.templateDuration)form.dataset.templateDuration=dialog.draft.templateDuration;}personForms.set(form,createActivityPeople({form,planning:model,allowedAreaIds:()=>editableAreaIds(model(),user()),stack:dialog.stack,activity:a||dialog.draft||{},onChange:()=>updateActivityTiles(form,model())}));
  }
  if(isAdmin()&&['detail','source-detail'].includes(dialog.kind)){
   const a=model().activities.find(a=>a.id===dialog.subject),parents=predecessorIds(a).map(id=>model().activities.find(p=>p.id===id&&!p.deletedAt)).filter(Boolean),following=model().activities.filter(p=>predecessorIds(p).includes(a?.id)&&!p.deletedAt);
   const label=p=>`<button type="button" class="planning-dependency-link" data-detail="${esc(p.id)}">${esc(p.activityNumber)} · ${esc(p.title)} · ${esc(short(p.start))}${p.end===p.start?'':' – '+esc(short(p.end))}</button>`;
   modal.querySelector('.planning-detail')?.insertAdjacentHTML('beforeend',`<dt>Predecesoras:</dt><dd>${parents.map(label).join('<br>')||'Ninguna'}</dd><dt>Sucesoras:</dt><dd>${following.map(label).join('<br>')||'Ninguna'}</dd>`);
  }
  releaseFormPickers();const pickerForm=modal.querySelector('form');if(pickerForm)formPickers.set(pickerForm,attachFormDatePickers(pickerForm,{Datepicker:window.Datepicker,DateRangePicker:pickerForm.dataset.templateDuration?null:window.DateRangePicker,isHoliday}));
  syncActivityFields(modal.querySelector('form'));
  if(dialog.kind==='replicate-calendar'){const form=modal.querySelector('form');updateReplicaPreview(form);form.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-replica-search]'))event.preventDefault();});}
  if(dialog.kind==='almanac'){modal.querySelector('form').noValidate=true;syncAlmanacForm(modal.querySelector('form'));}
  mountLayerActions(modal);scopeControls?.refresh();
  // El foco pertenece a esta apertura: no dejar callbacks que puedan intervenir
  // después de que el usuario empiece a escribir o pulse la siguiente fila.
  const initial=modal.querySelector('[name]:not([type="hidden"]):not([readonly]):not(:disabled)')||modal.querySelector('header button');
  initial?.focus({preventScroll:true});
 }
 function updateReplicaPreview(form){
  const box=form?.querySelector('[data-replica-preview]');if(!box)return;
  const excluded=dialog.replicaExcluded??=new Set();
  const expanded=box.querySelector('details.planning-replica-details')?.open??dialog.replicaExpanded??false;
  const query=dialog.replicaSearch||'';
  const previousScroll=box.querySelector('[data-replica-list]')?.scrollTop||0;
  const focused=document.activeElement?.dataset?.replicaActivity;
  try{
   const data=Object.fromEntries(new FormData(form)),preview=replicationPreview(model(),dialog.subject,{...data,excludedActivityIds:[...excluded]},user());
   form.elements.end.value=preview.end.split('-').reverse().join('/');
   const name=form.elements.name,duplicate=model().calendars.some(c=>!c.deletedAt&&activityNameKey(c.name)===activityNameKey(name.value));
   name.setCustomValidity(duplicate?'Ya existe un calendario con ese nombre.':'');
   form.querySelector('[data-replica-name-error]').hidden=!duplicate;
   const conflicts=new Set(preview.conflicts.map(a=>a.activity.id));
   const count=preview.dates.length,total=preview.candidatesDates.length;
   box.innerHTML=`${replicationNotice(preview)}${preview.outsideCount?`<div class="alert alert-warning py-2 small" role="alert">${preview.outsideCount} ${preview.outsideCount===1?'actividad está':'actividades están'} fuera del rango del calendario de origen.</div>`:''}${preview.conflicts.length?`<div class="text-danger small" role="alert">${preview.conflicts.length} actividades con nombre y fechas duplicados.</div>`:''}${data.copyDependencies&&preview.external?`<div class="text-warning small">${preview.external} dependencias de actividades no incluidas no se copiarán.</div>`:''}<details class="planning-replica-details" ${expanded?'open':''}><summary class="fw-semibold"><i class="bi bi-chevron-right" aria-hidden="true"></i> Ver actividades (${count}/${total})</summary><div class="planning-replica-selection d-flex flex-column border rounded bg-body"><label class="planning-search planning-replica-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-replica-search placeholder="Buscar actividades" aria-label="Buscar actividades a replicar" value="${esc(query)}"></label><label class="planning-replica-all d-flex align-items-start gap-2 px-3 py-2 border-bottom fw-semibold flex-shrink-0"><input type="checkbox" class="form-check-input flex-shrink-0" data-replica-all ${count===total&&total?'checked':''} ${!total?'disabled':''}> Seleccionar todas</label><div data-replica-list class="planning-replica-list list-group list-group-flush">${preview.candidatesDates.map(a=>`<label class="planning-replica-row list-group-item d-flex align-items-start gap-2 ${excluded.has(a.activity.id)?'is-excluded':''}" data-replica-name="${esc(a.activity.title)}"><input type="checkbox" class="form-check-input flex-shrink-0" data-replica-activity="${esc(a.activity.id)}" ${excluded.has(a.activity.id)?'':'checked'}><span><span class="planning-replica-title">${esc(a.activity.title)}</span><small>${excluded.has(a.activity.id)?'Excluida':esc(short(a.start))+(a.end!==a.start?' – '+esc(short(a.end)):'')}${conflicts.has(a.activity.id)?' · Duplicada':''}</small></span></label>`).join('')||'<small>Sin actividades.</small>'}<p data-replica-empty class="small text-body-secondary m-2" hidden>Sin coincidencias.</p></div></div></details>`;
   filterReplicaRows(box,query);
   const all=box.querySelector('[data-replica-all]');all.indeterminate=count>0&&count<total;
   const details=box.querySelector('details.planning-replica-details');details.addEventListener('toggle',()=>{if(!details.isConnected)return;dialog.replicaExpanded=details.open;});
   box.querySelector('[data-replica-list]').scrollTop=previousScroll;
   if(focused)Array.from(box.querySelectorAll('[data-replica-activity]')).find(n=>n.dataset.replicaActivity===focused)?.focus({preventScroll:true});
   form.querySelector('[type="submit"]').disabled=duplicate||preview.conflicts.length>0;
  }catch(error){form.elements.end.value='';box.textContent=error.message;form.querySelector('[type="submit"]').disabled=true;}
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
  if(!dialog||dialog.kind!=='activity'||!panel||!isManager())return;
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
  form.elements.end.closest('label').hidden=single;if(single)form.elements.end.value=form.elements.start.value;formPickers.get(form)?.refresh();
  if(form.querySelector('[data-calculated-parent]'))for(const input of form.querySelectorAll('[name="start"],[name="end"],[data-date-for="start"],[data-date-for="end"],[data-single-date]'))input.disabled=true;
  updateActivityTiles(form,model());
 }
 function saveAlmanac(payload,options={},updateId=null){
  return updateId?service.updateHoliday(updateId,payload,{...options,year:payload.editYear}):service.addHoliday(payload,options);
 }
 async function submitForm(form,allowOutside=false,allowOverlap=false,confirmEmpty=false,acceptHolidays=false){
  if(dialog.kind==='filter-history')return;
  syncActivityFields(form);
  const data=Object.fromEntries(new FormData(form).entries()),kind=dialog.kind,subject=dialog.subject;
  const error=form.querySelector('[data-dialog-error]');error.hidden=true;form.querySelectorAll('[data-tile-error]').forEach(item=>item.hidden=true);
  const save=form.querySelector('[type="submit"]');if(save)save.disabled=true;
  try{
   if(kind==='activity'){
    personForms.get(form).validate();
    const before=subject?model().activities.find(a=>a.id===subject):null;
    if(before&&hasActiveChildren(model(),before.id)){data.start??=before.start;data.end??=before.end;}
    const outside=outsideCalendars(model(),{start:data.start,end:data.end,calendarIds:new FormData(form).getAll('calendarIds')});
    if(!allowOutside&&outside.length){openConfirmation({title:'Fechas de la actividad',name:data.title,message:outside.map(c=>`Queda fuera de las fechas de ${c.name} (${short(c.start)} a ${short(c.end)}) y no se verá en él.`).join(' '),label:'Guardar igual',danger:false,run:async()=>{closeConfirmation(false);await submitForm(form,true,allowOverlap,confirmEmpty,acceptHolidays);}});return;}
    const next=await service.saveActivity({...before,parentId:data.parentId||null,title:data.title.trim(),start:data.start,end:data.end,category:data.category||null,audience:data.audience,responsibilityType:'area',predecessorIds:new FormData(form).getAll('predecessorIds'),calendarIds:[...new FormData(form).getAll('calendarIds'),...(before?.calendarIds||[]).filter(id=>model().calendars.some(c=>c.id===id&&c.deletedAt))],...personForms.get(form).state()},{allowOverlap,acceptHolidays});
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
    closeDialog();notify('Nombre actualizado. El cambio quedó registrado en Historial.');return;
   }
   else if(kind==='share-calendar'){
    const next=await service.shareCalendar(subject,data.name,data);selectSavedCalendar(next.calendars.at(-1).id,next);closeDialog();notify('Calendario creado con las mismas actividades.');return;
   }
   else if(kind==='replicate-calendar'){
    const preview=replicationPreview(model(),subject,{...data,excludedActivityIds:[...(dialog.replicaExcluded||[])]},user());
    if(!preview.dates.length&&!confirmEmpty){openConfirmation({title:'Calendario vacío',message:'No se replicará ninguna actividad. ¿Crear el calendario vacío?',label:'Crear calendario vacío',danger:false,run:async()=>{closeConfirmation(false);await submitForm(form,false,false,true);}});return;}
    const next=await service.replicateCalendar(subject,{...data,excludedActivityIds:[...(dialog.replicaExcluded||[])],copyCategories:!!data.copyCategories,copyPeople:!!data.copyPeople,copyDependencies:!!data.copyDependencies,confirmEmpty});
    const id=next.calendars.at(-1).id;
    lockedCalendarId=null;selectSavedCalendar(id,next);dispatch({calendarIds:[id],year:Number(data.start.slice(0,4)),visibleMonth:'all',selectedDay:null,categoryFilters:[],activityFilterIds:[],activityNameFilters:[],activityNamesRestricted:false});
    const result=next.history.findLast(entry=>entry.operation==='replicación'&&entry.entityId===id);
    closeDialog();notify(result?.entityName||'Calendario replicado.');return;
   }
   else if(kind==='calendar'){
    const existing=subject?model().calendars.find(c=>c.id===subject):null,wasPublished=!!existing&&calendarStatus(existing)==='publicado';
    if(data.status==='publicado'&&!wasPublished){openAudience(save,{calendarId:subject,form});return;} // nada se guarda hasta elegir
    const {withExisting,...calendarData}=data;
    const next=await service.saveCalendar({...calendarData,type:wasPublished?data.type:existing?.type||'academic',...(subject?{id:subject}:{})}),id=subject||next.calendars.at(-1).id;
    if(!subject&&withExisting)await addExistingActivities(id);
    if(wasPublished&&data.status==='borrador')await service.unpublishCalendar(id);
    if(dialog.layer)selectSavedCalendar(id,service.getPlanning());else dispatch({calendarIds:[id],visibleMonth:'all',selectedDay:null});
   }
   else if(kind==='audience'){
    const type=data.audienceType,draft=dialog.draft,parent=dialog.parent;
    let id=subject;
    if(draft){const {withExisting,...calendarDraft}=draft;const next=await service.saveCalendar({...calendarDraft,type,...(subject?{id:subject}:{})});id=subject||next.calendars.at(-1).id;if(!subject&&withExisting)await addExistingActivities(id);}
    await service.publishCalendar(id,type);
    if(draft)selectSavedCalendar(id,service.getPlanning());
    dialog.closeParent=!!parent;closeDialog();notify(type==='academic'?'Calendario publicado: lo verán alumnos y público.':'Calendario publicado solo para administración.');return;
   }
   else if(kind==='almanac-impact'){
    const payload=dialog.draft.payload,impact=dialog.draft.impact,fd=new FormData(form),options=impact.holiday.tipo==='receso'?{decisions:Object.fromEntries(impact.affected.map(a=>[a.id,fd.get('pauseDecision-'+a.id)]))}:{mode:data.pauseMode,selectedIds:fd.getAll('pauseSelected')};
    await saveAlmanac(payload,{...options,acceptHolidays},dialog.draft.updateId);dialog.parent.saved=true;dialog.closeParent=true;closeDialog();renderAlmanac();notify('Día no laborable y decisiones guardados.');return;
   }
   else if(kind==='almanac'){
    const previousIds=new Set(model().almanaque.map(h=>h.id)),payload=readAlmanacForm(form),next=await saveAlmanac({...payload,referenceYear:ui().year},{},dialog.draft?.updateId),entry=next.almanaque.find(h=>payload.id?h.id===payload.id:!previousIds.has(h.id));
    const updating=!!dialog.draft?.updateId;dialog.saved=true;closeDialog();renderAlmanac();
    [...host('almanac-panel').querySelectorAll('[data-holiday-record]')].find(row=>row.dataset.holidayRecord===entry?.id)?.scrollIntoView({block:'nearest'});
    if(!updating)notify('Día no laborable agregado al almanaque. El cambio quedará registrado en Historial.');
    return;
   }
   else if(kind==='area'){
    const ids=new Set(model().areas.map(area=>area.id)),next=await service.addArea(data),created=next.areas.find(area=>!ids.has(area.id));
    if(dialog.parent&&created){const form=dialog.parent.layer?.element.querySelector('form')||element.querySelector('[data-planning-host="modal"] form'),section=form.querySelector('[data-responsibility-areas]');section.querySelector('[data-tile-error]').insertAdjacentHTML('beforebegin',areaOptionMarkup(created,next,[created.id]));updateActivityTiles(form,next);}
   }
   else if(kind==='category')await service.addCategory(data);
   closeDialog();notify('Datos guardados en este navegador.');
  }catch(err){if(err.code==='activity-holidays'){
   openConfirmation({title:dialog.draft?.updateId?'Confirme su acción':'Feriados en el rango',message:err.message,label:'Aceptar',danger:false,run:async()=>{closeConfirmation(false);await submitForm(form,allowOutside,allowOverlap,confirmEmpty,true);}});
  }else if(kind==='almanac'&&err.code==='holiday-activities'){
   openConfirmation({title:dialog.draft?.updateId?'Confirme su acción':'Feriado sobre actividades',message:err.message,label:'Aceptar',danger:false,run:async()=>{closeConfirmation(false);const payload=readAlmanacForm(form);await saveAlmanac({...payload,referenceYear:ui().year},{acceptActivities:true},dialog.draft?.updateId);dialog.saved=true;closeDialog();renderAlmanac();notify('Día no laborable guardado.');}});
  }else if(kind==='almanac'&&err.code==='pause-decisions'){openDialog('almanac-impact',null,{payload:{...readAlmanacForm(form),referenceYear:ui().year},impact:err.impact,updateId:dialog.draft?.updateId},save);
  }else if(kind==='activity'&&err.conflicts){
   const entries=err.conflicts.activities;
   error.innerHTML=`<p>${esc(err.message)}</p>${entries.map(a=>`<div class="mb-2"><span>Ya existe «${esc(a.title)}» del ${esc(short(a.start))} al ${esc(short(a.end))} (${esc(a.area)}).</span><button type="button" class="btn btn-sm btn-outline-primary ms-2" data-conflict-add="${esc(a.id)}">Agregar existente</button></div>`).join('')}${err.conflicts.hidden?'<p>Hay un conflicto con otra actividad no disponible para consulta.</p>':''}<label class="d-block">Calendario<select class="form-select form-select-sm" data-conflict-calendar>${visibleCalendars(model(),ui().role).map(c=>`<option value="${esc(c.id)}" ${new FormData(form).getAll('calendarIds')[0]===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></label>${err.code==='overlap'?`<button type="button" class="btn btn-sm btn-warning mt-2" data-conflict-proceed>${subject?'Guardar de todas formas':'Crear otra de todas formas'}</button>`:''}`;error.hidden=false;
  }else if(kind==='activity'&&/responsable|colaborador/i.test(err.message)){openActivityTile(form,'areas');personForms.get(form)?.open();personForms.get(form)?.showError(err.message);}else{const section=kind==='activity'&&activityErrorSection(err.message);if(!section||!showActivityTileError(form,section,err.message)){error.textContent=err.message;error.hidden=false;}}}finally{if(save?.isConnected)save.disabled=false;}
 }
 const onClick=e=>{
  if(e.target.closest('[data-perspective-toggle]')){perspective.toggle();return;}
  if(e.target.closest('[data-perspective-badge]')){perspective.show();return;}
  const collision=e.target.closest('[data-collision]');if(collision){focusCollision(collision.dataset.collision);return;}
  if(e.target.closest('[data-history-all]')){historySubject=null;historyCalendar=null;historyOperation=null;historySearch='';if(dialog?.kind==='filter-history'){dialog.subject=null;renderDialog();}else renderHistory();return;}
  if(e.target.closest('[data-clear-dates]')){dispatch({dateFrom:'',dateTo:'',visibleMonth:'all',selectedDay:null});host('scope').querySelector('[data-date-from]').focus({preventScroll:true});return;}
  const viewScope=e.target.closest('[data-view-scope]');if(viewScope&&isAdmin()){if(viewScope.dataset.viewScope!==ui().viewScope)dispatch({viewScope:viewScope.dataset.viewScope,selectedDay:null});return;}
  const calendarChildrenToggle=e.target.closest('[data-calendar-children-toggle]');if(calendarChildrenToggle){const key=calendarChildrenToggle.dataset.calendarChildrenToggle;calendarCollapsed.has(key)?calendarCollapsed.delete(key):calendarCollapsed.add(key);renderSidebar();[...element.querySelectorAll('[data-calendar-children-toggle]')].find(b=>b.dataset.calendarChildrenToggle===key)?.focus({preventScroll:true});return;}
  const calendarToggle=e.target.closest('[data-calendar-toggle]');if(calendarToggle){const key=calendarToggle.dataset.calendarToggle;calendarExpanded.has(key)?calendarExpanded.delete(key):calendarExpanded.add(key);renderSidebar();[...element.querySelectorAll('[data-calendar-toggle]')].find(b=>b.dataset.calendarToggle===key)?.focus({preventScroll:true});return;}
  const organizationToggle=e.target.closest('[data-organization-toggle]');if(organizationToggle){const id=organizationToggle.dataset.organizationToggle;organizationExpanded.has(id)?organizationExpanded.delete(id):organizationExpanded.add(id);renderSidebar();[...element.querySelectorAll('[data-organization-toggle]')].find(b=>b.dataset.organizationToggle===id)?.focus({preventScroll:true});return;}
  const dayCreate=e.target.closest('[data-activity-day]');if(dayCreate&&isAdmin()){
   const day=dayCreate.dataset.activityDay;
   openDialog('activity',null,{start:day,end:day},dayCreate);return;
  }
  const reveal=e.target.closest('[data-reveal-activity]');if(reveal&&!confirmation){const id=reveal.dataset.revealActivity,view=ui().view;search='';host('tools').querySelector('[data-search]').value='';dispatch({...dependencyNavigation(model(),ui(),id,++jumpSequence),view,selectedDay:null});dispatch({highlightedActivityIds:[id]});host('notice').hidden=true;requestAnimationFrame(()=>{element.querySelector('.highlighted-band,.highlighted-row')?.scrollIntoView({block:'center'});});return;}
  if(e.target.closest('[data-cancel-confirmation]')){if(!confirmation?.busy){if(e.target.closest('[data-keep-successors]'))notify('Datos guardados. Las fechas se conservan y los conflictos se muestran en rojo.',{preserveActivityLink:true});closeConfirmation();}return;}
  if(e.target.closest('[data-secondary-confirmation]')){confirmation?.secondary?.run();return;}
  if(e.target.closest('[data-accept-confirmation]')){void acceptConfirmation();return;}
  if(confirmation){e.preventDefault();return;}
  if(e.target.closest('[data-conflict-proceed]')){void submitForm(e.target.closest('form'),false,true);return;}
  const unlink=e.target.closest('[data-unlink-calendar]');if(unlink){openConfirmation({title:'Quitar del calendario',message:'Solo se quitará esta asociación. La actividad se conserva en los demás calendarios.',label:'Quitar del calendario',danger:false,run:async()=>{await service.associateActivities(unlink.dataset.unlinkCalendar,[unlink.dataset.unlinkActivity],{remove:true});closeDialog();notify('Se quitó la asociación. La actividad se conserva.');}});return;}
  const associate=e.target.closest('[data-catalog-add],[data-conflict-add]');
  if(associate){
   const form=associate.closest('form'),panel=form.querySelector('[data-activity-catalog]'),ids=associate.dataset.conflictAdd?[associate.dataset.conflictAdd]:[...(dialog.catalogSelected||[])],calendarId=associate.dataset.conflictAdd?form.querySelector('[data-conflict-calendar]').value:panel.querySelector('[data-catalog-calendar]').value;
   // R46.10 (10/12/2026): confirmación corta, sin hablar de cambios: solo qué se agrega y dónde.
   const target=model().calendars.find(c=>c.id===calendarId)?.name||'el calendario';
   openConfirmation({title:'Confirme su acción',message:`Se ${ids.length===1?'agregará 1 actividad':`agregarán ${ids.length} actividades`} a ${target}.`,label:'Confirmar',danger:false,run:async()=>{await service.associateActivities(calendarId,ids);closeDialog();notify('Actividades incluidas sin crear copias.');}});return;
  }
  if(e.target.closest('[data-calendar-info]')){openDialog('calendar-detail',selectedCalendarIds(ui())[0],null,e.target);return;}
  const catalogToggle=e.target.closest('[data-activity-catalog-toggle]');
  if(catalogToggle){setActivityCatalog(catalogToggle.form,true);return;}
  const catalogAction=e.target.closest('[data-catalog-use]');
  if(catalogAction&&dialog?.kind==='activity'&&!dialog.subject&&isAdmin()){
   const form=catalogAction.form,panel=form.querySelector('[data-activity-catalog]');
   const sourceId=[...(dialog.catalogSelected||[])][0];
   if(!sourceId)return;
   try{
    const calendarId=panel.querySelector('[data-catalog-calendar]').value;if(!calendarId)throw Error('Elige un calendario vigente.');
    dialog.draft=catalogActivityDraft(model(),sourceId,activityDefaults(model(),ui()).day,[calendarId],user());
    renderDialog();
    const next=host('modal').querySelector('form');next.elements.start.value='';next.elements.end.value='';const visible=next.querySelector('[data-date-for="start"]');if(visible){visible.value='';visible.focus();}formPickers.get(next)?.refresh();
   }catch(err){const error=panel.querySelector('[data-catalog-error]');error.textContent=err.message;error.hidden=false;}
   return;
  }

  const categoryFilter=e.target.closest('[data-category-state-filter]');if(categoryFilter&&isAdmin()){categoryStateFilter=categoryFilter.dataset.categoryStateFilter;renderCategories();return;}
  const categoryToggle=e.target.closest('[data-category-toggle-state]');if(categoryToggle&&isManager()){
   const category=categoryRecords(model()).find(c=>c.id===categoryToggle.dataset.categoryToggleState);if(!category)return;
   const label=category.active?'Desactivar':'Activar';
   // Ronda 23: "Ver" lista qué actividades pasarán a Sin clasificar (nombre, fechas y calendario).
   const calendarName=id=>model().calendars.find(c=>c.id===id)?.name||'';
   const affected=model().activities.filter(a=>a.category===category.id&&!a.deletedAt).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es'));
   const count=affected.length;
   openConfirmation({title:label+' categoría',name:category.label,message:category.active?(count===1?'La actividad asociada quedará sin categoría y no se recuperará al reactivarla.':count?`Las ${count} actividades asociadas quedarán sin categoría y no se recuperarán al reactivarla.`:'No hay actividades asociadas. La categoría dejará de estar disponible.'):'La categoría volverá a estar disponible para nuevas asignaciones.',label,danger:category.active,categoryWarning:category.active,affected:category.active?affected.map(a=>({title:a.title,detail:[short(a.start)+(a.start===a.end?'':' – '+short(a.end)),...(a.calendarIds||[]).map(calendarName).filter(Boolean)].join(' · ')})):[],run:async()=>{await service.setCategoryActive(category.id,!category.active);notify(category.active?`Se desactivó la categoría ${visibleVocabulary(category.label)}.`:'Categoría activada.');}});return;
  }
  const treeToggle=e.target.closest('[data-tree-toggle]');if(treeToggle){const key=treeToggle.dataset.treeToggle,open=treeToggle.getAttribute('aria-expanded')==='true',next=toggleActivityTreeNode({collapsed:treeSearchClosed,key,open});treeSearchClosed=next.collapsed;renderCategoryFilters();[...host('category-filters').querySelectorAll('[data-tree-toggle]')].find(button=>button.dataset.treeToggle===key)?.focus({preventScroll:true});return;}
  if(e.target.closest('[data-clear-favorites]')){try{clearFavoriteActivities({storage:window.localStorage,ui:ui(),dispatch});host('tools').querySelector('[data-search]').focus({preventScroll:true});}catch(error){notify(error.message);}return;}
  if(e.target.closest('[data-clear-selection]')){dispatch({highlightedActivityIds:[]});host('tools').querySelector('[data-search]').focus({preventScroll:true});return;}
  const tile=e.target.closest('[data-activity-tile]');if(tile){openActivityTile(tile.form,tile.getAttribute('aria-expanded')==='true'?null:tile.dataset.activityTile);return;}
  const almanacAdd=e.target.closest('[data-almanac-add]');if(almanacAdd){openAlmanacTiles(almanacAdd);return;}
  const holidayTile=e.target.closest('[data-holiday-type-tile]');if(holidayTile&&isManager()){openDialog('almanac',null,{tipo:holidayTile.dataset.holidayTypeTile},holidayTile);return;}
  const editHoliday=e.target.closest('[data-edit-holiday]');if(editHoliday&&isManager()){openDialog('almanac',null,{updateId:editHoliday.dataset.editHoliday},editHoliday);return;}
  const removeHolidayYear=e.target.closest('[data-remove-holiday-year]');if(removeHolidayYear){confirmRemoveHoliday(removeHolidayYear.dataset.holidayId,removeHolidayYear.dataset.removeHolidayYear);return;}
  const removeHoliday=e.target.closest('[data-remove-holiday]');if(removeHoliday){confirmRemoveHoliday(removeHoliday.dataset.removeHoliday);return;}
  const addHolidayYear=e.target.closest('[data-holiday-add-year]');if(addHolidayYear&&isManager()){const holiday=model().almanaque.find(item=>item.id===addHolidayYear.dataset.holidayAddYear);openDialog('almanac',null,{holidayId:holiday.id,tipo:holiday.tipo},addHolidayYear);return;}
  const removePredecessor=e.target.closest('[data-remove-predecessor]');if(removePredecessor){const form=removePredecessor.closest('form');removePredecessor.closest('.planning-predecessor-tag').remove();refreshDependencyOptions(form);updateActivityTiles(form,model());return;}
  const highlight=e.target.closest('[data-highlight]');if(highlight){toggleHighlight(highlight.dataset.highlight);return;}
  const important=e.target.closest('[data-important]');if(important){toggleImportant(important.dataset.important);return;}
  if(e.target.closest('[data-download-calendar]')){if(isStudent())openDialog('download');return;}
  const download=e.target.closest('[data-download-choice]');if(download){downloadCalendar(download.dataset.downloadChoice==='favorites');closeDialog();return;}
  if(e.target.closest('[data-calendar-lock]')&&isAdmin()){const ids=selectedCalendarIds(ui());lockedCalendarId=lockedCalendarId||ids.length!==1?null:ids[0];renderFilterPanel();element.querySelector('[data-calendar-lock]')?.focus({preventScroll:true});return;}
  // Ronda 20: todas las acciones del calendario elegido viven en "⋯" (reemplaza los botones en línea).
  const calendarMenu=e.target.closest('[data-calendar-menu]');if(calendarMenu&&isAdmin()){
   const action=calendarMenu.dataset.calendarMenu,id=selectedCalendarIds(ui())[0],toggle=calendarMenu.closest('.dropdown').querySelector('[data-bs-toggle]');
   if(!managesCalendar(id))return;
   if(action==='share'){openDialog('share-calendar',id,null,toggle);return;}
   if(action==='replicate'){openDialog('replicate-calendar',id,null,toggle);return;}
   if(action==='history'){openCalendarHistory(id);return;}
   if(action==='edit'){openDialog('calendar',id);return;}
   const c=model().calendars.find(c=>c.id===id);if(!c)return;
   if(action==='retire'){openConfirmation({title:'Retirar calendario',name:c.name,dates:short(c.start)+' – '+short(c.end),message:'El calendario pasará a la papelera. Sus actividades y asociaciones se conservan.',run:async()=>{await service.deleteCalendar(c.id);notify('Calendario retirado.');}});return;}
   if(action==='publish'&&calendarStatus(c)==='borrador')openAudience(toggle,{calendarId:c.id});
   return;
  }
  if(e.target.closest('[data-new-group]')){host('modal').querySelector('[data-group-editor]').hidden=false;host('modal').querySelector('[data-group-name]').focus();return;}
  if(e.target.closest('[data-save-group]')){const input=host('modal').querySelector('[data-group-name]'),name=input.value.trim(),select=host('modal').querySelector('[data-calendar-group]');if(!name){host('modal').querySelector('[data-group-error]').textContent='Indica un nombre de grupo.';return;}const found=[...select.options].find(o=>activityNameKey(o.value)===activityNameKey(name));if(!found)select.add(new Option(name,name));select.value=found?.value||name;host('modal').querySelector('[data-group-editor]').hidden=true;return;}
  if(e.target.closest('[data-dismiss-dialog],[data-cancel-form]')){if(!closeActivityTile(host('modal').querySelector('form')))closeDialog();return;}
  const event=e.target.closest('[data-open-activity]');if(event){openDialog('detail',event.dataset.openActivity,null,event);return;}
  const nav=e.target.closest('[data-nav-year]');if(nav){if(nav.disabled||timeQuery(ui()).valid)return;const year=ui().year+Number(nav.dataset.navYear);if(year>=2000&&year<=2100){dispatch({year,visibleMonth:'all'});host('scope').querySelector(`[data-nav-year="${nav.dataset.navYear}"]`)?.focus({preventScroll:true});}return;}
  const vis=e.target.closest('[data-planning-view]');if(vis){if(vis.dataset.planningView==='gantt'){if(!isAdmin())return;if(ui().compactPanels){notify(GANTT_MOBILE_MESSAGE);return;}}dispatch({view:vis.dataset.planningView,ganttActivityKey:null});return;}
  const commandButton=e.target.closest('[data-planning-command]'),command=commandButton?.dataset.planningCommand;
  if(command==='annotation-mark'||command==='annotation-note'){if(ui().view==='gantt')dispatch({view:'year'});annotationControls.request(command==='annotation-mark'?'MA':'NO',commandButton);return;}
  if(command==='new-category'){
   if(!isManager())return;
   const panel=host('new-category');if(!panel)return;
   panel.hidden=!panel.hidden;
   e.target.setAttribute('aria-expanded',String(!panel.hidden));
   if(!panel.hidden)panel.querySelector('[data-new-category-name]')?.focus();
   return;
  }
  if(command==='save-inline-category'){void createCategoryFromActivity();return;}
  if(command==='history'){openHistory();return;}
  if(command==='almanac'){openAlmanac(commandButton);return;}
  if(command==='almanac-tiles'){openAlmanacTiles(commandButton);return;}
  if(command==='area'&&dialog?.kind==='activity'){openAreaFromActivity(commandButton);return;}
  if(command==='activity'||command==='almanac'||command==='calendar'||command==='area'||command==='category'||command==='history'){openDialog(command,null,null,commandButton);return;}
  const act=e.target.closest('[data-detail]');if(act){openDialog('detail',act.dataset.detail);return;}
  const hist=e.target.closest('[data-history]');if(hist){if(isAdmin())openDialog('history',hist.dataset.history);return;}
  const edit=e.target.closest('[data-edit-current]');if(edit){openDialog('activity',edit.dataset.editCurrent,null,edit);return;}
  if(e.target.closest('[data-delete-current]')&&isEditable()&&dialog?.subject)confirmRetirement(dialog.subject);
 };
 function onChange(e){
  if(e.target.matches('[name="pauseMode"]')){const form=e.target.form,moving=e.target.value==='reschedule';form.querySelectorAll('[data-pause-selection]').forEach(input=>input.hidden=!moving);form.querySelector('[data-pause-save]').textContent=moving?'Reprogramar automáticamente':'Seguir sin cambios';return;}
  if(e.target.matches('[data-parent-field] [name="parentId"]')){const current=e.target.closest('[data-parent-field]').querySelector('[data-parent-current]');current.textContent=e.target.dataset.parentLabel;}
  if(e.target.matches('[name="catalogSourceActivity"]')){const selected=dialog.catalogSelected??=new Set();e.target.checked?selected.add(e.target.value):selected.delete(e.target.value);const form=e.target.closest('form');syncCatalogActions(form);return;}
  if(e.target.matches('[data-catalog-calendar]')){const form=e.target.closest('form');renderCatalog(form,form.querySelector('[data-catalog-search]').value);return;}
  if(e.target.matches('[data-replica-search]'))return;
  if(e.target.matches('[data-history-calendar-filter],[data-history-operation]')){if(e.target.hasAttribute('data-history-calendar-filter'))historyCalendar=e.target.value||null;else historyOperation=e.target.value||null;const attr=e.target.hasAttribute('data-history-calendar-filter')?'data-history-calendar-filter':'data-history-operation',inDialog=dialog?.kind==='filter-history'&&e.target.form;if(inDialog)renderDialog();else renderHistory();(inDialog?host('modal'):host('history-panel')).querySelector('['+attr+']')?.focus();return;}
  if(e.target.form?.querySelector('[data-replica-preview]')){
   const excluded=dialog.replicaExcluded??=new Set();
   if(e.target.matches('[data-replica-activity]')){const id=e.target.dataset.replicaActivity;if(e.target.checked)excluded.delete(id);else excluded.add(id);}
   if(e.target.matches('[data-replica-all]')){excluded.clear();if(!e.target.checked)e.target.form.querySelectorAll('[data-replica-activity]').forEach(n=>excluded.add(n.dataset.replicaActivity));}
   updateReplicaPreview(e.target.form);return;
  }

  if(e.target.matches('[data-filter-all]')){const kind=e.target.dataset.filterAll,key=kind==='calendars'?'calendarIds':'organizationAreaIds',ids=kind==='calendars'?selectedCalendarIds(ui()):ui().organizationAreaIds||[];{const next=selectVisible(ids,visibleFilterIds(kind),e.target.checked);dispatch({[key]:next,...(kind==='calendars'&&next.length?{dateFrom:'',dateTo:''}:{})});}element.querySelector('[data-filter-all="'+kind+'"]').focus({preventScroll:true});return;}
  if(e.target.matches('[data-holiday-edit-year]')){const form=e.target.form,record=model().almanaque.find(h=>h.id===dialog.draft.updateId),range=record.fechas.find(r=>r.desde.slice(0,4)===e.target.value);for(const name of ['desde','hasta']){form.elements[name].value=range[name];form.elements[name+'Mes'].value=range[name].slice(5,7);form.elements[name+'Dia'].value=range[name].slice(8);}formPickers.get(form)?.refresh();return;}
  if(e.target.matches('[data-holiday-type],[data-holiday-recurrence]')){syncAlmanacForm(e.target.form,{proposeRecurrence:e.target.matches('[data-holiday-type]')&&!dialog?.draft?.updateId});return;}
  if(e.target.matches('[data-only-favorites]')){dispatch({onlyFavorites:e.target.checked,visibleMonth:'all'});host('student-calendar-filter').querySelector('[data-only-favorites]').focus({preventScroll:true});return;}
  if(e.target.matches('[data-calendar-choice],[data-calendar-filter-group]')){
   let ids=selectedCalendarIds(ui());const input=e.target,group=input.dataset.calendarFilterGroup;
   const changed=group?visibleCalendarGroups().find(g=>g.name===group).calendars.map(c=>c.id):[input.value];
   ids=input.checked?[...new Set([...ids,...changed])]:ids.filter(id=>!changed.includes(id));
   dispatch({calendarIds:ids,visibleMonth:'all',selectedDay:null,...(ids.length?{dateFrom:'',dateTo:''}:{})}); // el filtro de tiempo pasa a las fechas de los calendarios
   [...element.querySelectorAll(group?'[data-calendar-filter-group]':'[data-calendar-choice]')].find(node=>group?node.dataset.calendarFilterGroup===group:node.value===input.value)?.focus({preventScroll:true});return;
  }
  if(e.target.matches('[data-organization-area],[data-organization-direction]')){
   const input=e.target,value=input.value,direction=input.hasAttribute('data-organization-direction');
   const changed=direction?visibleOrganizationGroups().find(group=>group.id===value).areas.map(area=>area.id):[value];
   const ids=ui().organizationAreaIds||[];
   dispatch({organizationAreaIds:input.checked?[...new Set([...ids,...changed])]:ids.filter(id=>!changed.includes(id))});
   [...element.querySelectorAll(direction?'[data-organization-direction]':'[data-organization-area]')].find(node=>node.value===value)?.focus({preventScroll:true});return;
  }
  if(e.target.matches('[data-single-date],[name="start"],[name="responsibleAreaId"]')){const form=e.target.form;if(e.target.matches('[data-single-date]')&&form?.dataset.templateDuration&&e.target.checked)form.dataset.templateDuration='1';syncActivityFields(form);return;}
  if(e.target.matches('[name="calendarIds"]')){updateActivityTiles(e.target.form,model());return;}
  if(e.target.matches('[data-dependency-select]')){addPredecessor(e.target);return;}
  if(e.target.matches('[data-parent-filter]')){const id=e.target.value;dispatch(toggleTreeParent(filterBase(),ui(),id,e.target.checked,filterUniverse()));restoreTreeControl('[data-parent-filter]',id);return;}
  if(e.target.matches('[data-category-filter]')){const id=e.target.value;updateCategory(id,e.target.checked);restoreTreeControl('[data-category-filter]',id);return;}
  if(e.target.matches('[data-date-from],[data-date-to]')){const key=e.target.matches('[data-date-from]')?'dateFrom':'dateTo';if(ui()[key]!==e.target.value)dispatch({[key]:e.target.value,visibleMonth:'all',selectedDay:null});return;}
  if(isAdmin()&&e.target.matches('[data-institutional-view]'))dispatch({viewScope:e.target.value,selectedDay:null});
  if(e.target.matches('[data-focus-month]'))dispatch({visibleMonth:e.target.value});
 }
 function onInput(e){
  if(e.target.matches('[data-parent-search]')){filterParentRows(e.target.closest('[data-parent-field]'),e.target.value);return;}
  if(e.target.matches('[data-history-search]')){historySearch=e.target.value;const inDialog=dialog?.kind==='filter-history'&&e.target.form,scope=inDialog?host('modal'):host('history-panel'),subject=inDialog?dialog.subject:historySubject;scope.querySelector('[data-history-results]').innerHTML=historyContent(service.getHistory(subject,{calendarId:historyCalendar,operation:historyOperation,search:historySearch}),{search:historySearch});return;}
  if(e.target.matches('[data-replica-search]')){dialog.replicaSearch=e.target.value;filterReplicaRows(e.target.closest('[data-replica-preview]'),e.target.value);return;}
  if(e.target.form?.querySelector('[data-replica-preview]')){if(!e.target.matches('[type=checkbox]'))updateReplicaPreview(e.target.form);return;}
  if(e.target.matches('[data-process-search]')){processSearch=e.target.value;treeSearchClosed.clear();renderCategoryFilters();return;}
  if(e.target.matches('[data-filter-search]')){filterSearch[e.target.dataset.filterSearch]=e.target.value;renderFilterPanel();return;}
  if(e.target.matches('[data-date-from],[data-date-to]')){onChange(e);return;}
  if(e.target.matches('[data-catalog-search]')){const query=e.target.value,form=e.target.closest('form');renderCatalog(form,query);const input=form.querySelector('[data-catalog-search]');input.focus();input.setSelectionRange(query.length,query.length);return;}
  if(e.target.matches('[name="start"]')){const form=e.target.form;if(form?.dataset.templateDuration&&form.elements.start.value&&!form.querySelector('[data-single-date]').checked){try{form.elements.end.value=addDays(form.elements.start.value,Number(form.dataset.templateDuration)-1);}catch{}}syncActivityFields(form);}
  if(e.target.matches('[name="end"]')&&e.target.form?.dataset.templateDuration){const form=e.target.form;try{const duration=activityDuration({start:form.elements.start.value,end:form.elements.end.value});if(duration>0)form.dataset.templateDuration=duration;}catch{}}
  if(e.target.matches('[data-calendar-search]')){const q=activityNameKey(e.target.value);e.target.form.querySelectorAll('[data-calendar-name]').forEach(label=>label.hidden=!activityNameKey(label.dataset.calendarName).includes(q));}
  if(e.target.matches('[data-area-search]')){const q=activityNameKey(e.target.value);e.target.form.querySelectorAll('[data-area-name]').forEach(label=>label.hidden=!activityNameKey(label.dataset.areaName).includes(q));}
  if(e.target.matches('[data-search]')){search=e.target.value;renderList();}
  if(e.target.matches('[data-category-search]')){categorySearch=e.target.value;renderCategories();}
 }
 function mount(){
  monthLayout=createMonthLayout({element});
  const Offcanvas=window.bootstrap?.Offcanvas;
  if(!Offcanvas)throw Error('No se pudo cargar el componente Offcanvas de Bootstrap.');
  if(!studio)throw Error('No se pudo cargar el componente de paneles AppStudio.');
  const root=element.querySelector('.planning-root');
  studioBar=createStudioBar({root,studio,role:ui().role,user});studioBar.mount();
  scopeControls=createScopeControls({root:element,studio,user,isAdministrative:isAdmin,canCreateActivity:isEditable,planning:model});scopeControls.mount();
  if(isStudent())host('student-calendar-filter').innerHTML=studentCalendarControl(ui());
  // Formularios: una pila de offcanvas por lado; cada capa sale del lado del panel que la pidió.
  const dock=side=>studio.root.querySelector(`.as-dock[data-drop-zona="${side}"]`)||root;
  for(const side of ['left','right']){
   const layers=createFilterLayers({root,base:dock(side),Offcanvas,side,onChange:syncLayerInteraction});layers.mount();
   if(side==='left')leftLayers=layers;else rightLayers=layers;
   const id=`planning-${side}-dialog`,formLayer=layers.create({id,title:'Actividad',onRequestClose:requestDialogClose,onClosed:()=>{if(dialog?.stack===layers)finishDialog(dialog);},initialFocus:()=>layers.get(id).element.querySelector('[name]:not([type="hidden"]):not([readonly]):not(:disabled)')});
   formLayer.element.classList.add('planning-dialog');
   if(isAdmin())layers.create({id:`planning-${side}-almanac-tiles`,title:'Agregar día no laborable',content:almanacTilesMarkup()});
  }
  if(isAdmin())renderHistory();
  dateControl=createTimeDropdown({element:root,Datepicker:window.Datepicker,Dropdown:window.bootstrap.Dropdown,isHoliday,initialYear:ui().year,onApply:(dateFrom,dateTo)=>{lockedCalendarId=null;dispatch(appliedTimePatch({dateFrom,dateTo}));},onApplyYear:year=>{lockedCalendarId=null;dispatch(appliedTimePatch({year}));}});
  // Ronda 11: el año vuelve a elegirse (pestaña Año); se respeta el guardado.
  offStudioPanels=studio.bus.on('paneles:cambio',()=>setCollisionTitle(collisionCount));
  controller=new AbortController();
  // R43.5: los avisa studioBar desde el menú Paneles (Exportar / Importar datos).
  element.addEventListener('planning:export',exportData,{signal:controller.signal});element.addEventListener('planning:import',chooseImport,{signal:controller.signal});
  element.addEventListener('toggle',event=>{if(event.target.matches('[data-catalog-tree] details')){const icon=event.target.querySelector(':scope > summary .bi-chevron-right,:scope > summary .bi-chevron-down');if(icon)icon.className='bi bi-chevron-'+(event.target.open?'down':'right');}},{capture:true,signal:controller.signal});
  userSelector=createUserSelector({root:element,planning:model,ui,storage:window.localStorage,onSelect:currentUserId=>dispatch({currentUserId}),onError:notify});userSelector.mount();
  calendarTrash=createCalendarTrash({root:element,planning:model,service,notify,confirm:openConfirmation,Tooltip:window.bootstrap.Tooltip,canManage:canCreateCalendars,user,layersFor:()=>panelSide(studio,'calendario','left')==='right'?rightLayers:leftLayers});calendarTrash.mount();
  annotationControls=createAnnotationControls({root:element,calendar:()=>host('calendar'),planning:model,ui,service,notify,confirm:openConfirmation,Modal:window.bootstrap.Modal,layersFor:trigger=>triggerSide(trigger)==='left'?leftLayers:rightLayers,onStart:()=>{const preview=host('day-preview');preview.hidden=true;preview.replaceChildren();if(ui().view==='gantt')dispatch({view:'year'});}});annotationControls.mount();
  element.addEventListener('input',e=>{if(e.target.matches('[data-dependency-search]'))refreshDependencyOptions(e.target.form);},{signal:controller.signal});
  element.addEventListener('click',onClick,{signal:controller.signal});element.addEventListener('change',onChange,{signal:controller.signal});element.addEventListener('input',onInput,{signal:controller.signal});
  // Vista previa al pasar el cursor, sin abrir otra vista Día independiente.
  const preview=host('day-preview');
  let lastPreviewDay=null;
  const closePreview=()=>{lastPreviewDay=null;preview.hidden=true;preview.replaceChildren();};
  const openPreview=button=>{
   if(annotationControls.active())return;
   const day=button.dataset.day;if(lastPreviewDay===day&&!preview.hidden)return;lastPreviewDay=day;
   const items=monthActivities(model(),currentList()).filter(a=>a.start<=day&&a.end>=day);
   const holidays=expandHolidays(model().almanaque,day,day),almanac=holidays.map(h=>`<span>${esc(holidayTypes[h.tipo])} · ${esc(h.nombre)}</span>`).join('');
   const notes=annotationControls.preview(day);if(items.length<=2&&!notes&&!holidays.length){closePreview();return;}
   preview.innerHTML=`<strong>${esc(formatDate(day))} · ${items.length} actividades</strong>${almanac}${notes}${items.slice(0,12).map(a=>`<span>${esc(a.title)}</span>`).join('')}${items.length>12?`<small>+${items.length-12} restantes</small>`:''}<small>Haz clic en la fecha para consultar todas.</small>`;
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
   if(e.pointerType==='touch'||annotationControls.active())return;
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
  element.addEventListener('submit',e=>{const f=e.target.closest('[data-planning-form]');if(f){e.preventDefault();if(f.classList.contains('is-catalog-open')||f.querySelector('[data-activity-selection-panel]:not([hidden])'))return;submitForm(f);}}, {signal:controller.signal});
  element.addEventListener('keydown',e=>{
   const organizationNode=e.target.closest('[data-organization-toggle]')||e.target.closest('.planning-organization-tree [data-organization-direction]')?.closest('.planning-time-row').querySelector('[data-organization-toggle]');
   if(organizationNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if((e.key==='ArrowRight')!==(organizationNode.getAttribute('aria-expanded')==='true'))organizationNode.click();return;}
   if(e.key==='Enter'&&e.target.matches('.planning-organization-tree input[type="checkbox"]')){e.preventDefault();e.target.click();return;}
   const calendarNode=e.target.closest('[data-calendar-toggle],[data-calendar-children-toggle]');
   if(calendarNode&&['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if((e.key==='ArrowRight')!==(calendarNode.getAttribute('aria-expanded')==='true'))calendarNode.click();return;}
   if(e.target.closest('[data-category-tree]')){activityTreeKeydown(e);if(e.defaultPrevented)return;}
   if(e.key==='Enter'&&e.target.matches('[data-area-search], [data-dependency-search]')){e.preventDefault();return;}
   if(e.key==='Enter'&&e.target.matches('[data-new-category-name]')){
    e.preventDefault();void createCategoryFromActivity();
   }
  },{signal:controller.signal});
  document.addEventListener('keydown',e=>{
   if(element.querySelector('[data-annotation-modal].show'))return;
   if(e.key==='Escape'&&element.querySelector('[data-user-menu].show')){e.preventDefault();e.stopImmediatePropagation();const toggle=element.querySelector('[data-user-menu].show').closest('.dropdown').querySelector('[data-user-toggle]');window.bootstrap.Dropdown.getOrCreateInstance(toggle).hide();toggle.focus();return;}
   if(e.key==='Escape'&&document.querySelector('.datepicker-dropdown.active'))return; // El calendario incrustado no bloquea el cierre de capas.
   if(confirmation){
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!confirmation.busy)closeConfirmation();}
    if(e.key==='Tab'){const buttons=[...host('confirmation').querySelectorAll('button:not(:disabled)')];const first=buttons[0],last=buttons.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
    return;
   }
   if(e.key==='Escape'&&dialog&&currentLayers()?.top()?.element!==host('modal')){e.preventDefault();e.stopImmediatePropagation();currentLayers().requestClose();return;}
   if(e.key==='Escape'&&dialog){e.preventDefault();e.stopImmediatePropagation();requestDialogClose();return;}
   if(e.key==='Escape'&&currentLayers()?.depth()){e.preventDefault();e.stopImmediatePropagation();currentLayers().requestClose();return;}
   if(e.key==='Tab'&&dialog&&currentLayers()?.top()?.element===host('modal')){
    const controls=[...host('modal').querySelectorAll('button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]')].filter(node=>!node.closest('[hidden],[inert]')&&node.getClientRects().length),first=controls[0],last=controls.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  },{signal:controller.signal,capture:true});
  document.addEventListener('focusin',e=>{
   if(element.querySelector('[data-annotation-modal].show'))return;
   const top=confirmation?host('confirmation'):currentLayers()?.top()?.element||(dialog?host('modal'):null);if(!top||top.contains(e.target))return;
   [...top.querySelectorAll('button:not(:disabled),input:not(:disabled):not([type="hidden"]),select:not(:disabled),[tabindex="0"]')].find(node=>!node.closest('[hidden],[inert]')&&node.getClientRects().length)?.focus({preventScroll:true});
  },{signal:controller.signal});
  const gql=host('gantt'),ganttStore=createGanttStoreAdapter(store);
  ganttElement=gql;
  gantt=createGanttView({element:gql,store:ganttStore,eventBus,dependencyActions:{
   async linkActivities(ids,options){await service.linkActivities(ids,options);},
   async unlinkDependency(id,predecessorId){await service.unlinkDependency(id,predecessorId);},
   async acceptDependencyOverlap(id,predecessorId){await service.acceptDependencyOverlap(id,predecessorId);},
   async moveSuccessors(id){
    try{await service.moveSuccessors(id);}
    catch(error){if(error.code!=='activity-holidays')throw error;
     openConfirmation({title:'Feriados en el rango',message:error.message,label:'Aceptar',danger:false,run:async()=>{await service.moveSuccessors(id,{acceptHolidays:true});}});
    }
   }
  }});gantt.mount();
  eventBus.on('gantt:go-to-activity',({id})=>{if(isAdmin())dispatch(dependencyNavigation(model(),ui(),id,++jumpSequence));});
  eventBus.on('gantt:fullscreen-closed',({overflow})=>{if(dialog)previousBodyOverflow=overflow;});
  eventBus.on('calendar:daySelected',({day})=>{dispatch({selectedDay:day});openDialog('day',day);});
  eventBus.on('calendar:eventSelected',({id})=>openDialog('detail',id));
  eventBus.on('activity:edit',({id})=>{if(isEditable(model().activities.find(a=>a.id===id)))openDialog('activity',id);else openDialog('detail',id);});
  unsubscribe=store.subscribe(s=>s,(next,previous)=>{
   if(panelVisibilityOnlyChange(previous,next))return;
   if(next.ui.currentUserId!==previous?.ui.currentUserId)refreshUserDialog();
   render();renderHistory();
   if(dialog?.kind==='day'&&next.planning!==previous?.planning)renderDialog();
  },{immediate:true});
 }
 return {mount,destroy(){scopeControls?.destroy();userSelector?.destroy();calendarTrash?.destroy();annotationControls?.destroy();personForms.forEach(view=>view.destroy());personForms.clear();if(dialog?.layer)finishDialog(dialog);leftLayers?.destroy();rightLayers?.destroy();monthLayout?.destroy();gantt?.destroy();unsubscribe?.();offStudioPanels?.();dateControl?.destroy();formPickers.forEach(pickers=>pickers.destroy());formPickers.clear();studioBar?.destroy();controller?.abort();monthViews.forEach(m=>m.destroy());clearTimeout(noticeTimeout);if(confirmation)closeConfirmation(false);if(dialog)closeDialog();}};
}
