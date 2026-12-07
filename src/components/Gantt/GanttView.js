import {loadGanttOptions,saveGanttOptions,defaultGanttOptions} from './ganttOptions.js';
import {formatDate} from '../../utils/dates.js';
import {activityDuration} from '../../planning/activityCatalog.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';
import {selectVisibleActivities,sameItems} from '../../state/selectors.js';
import {actions} from '../../state/actions.js';
import {addDays,parseDate,monthNames} from '../../utils/dates.js';
import {escapeHtml as esc} from '../../utils/dom.js';
import {getGanttTimeline,fitGanttTimeline,isInsideGanttRange} from '../../domain/ganttTimeline.js';
import {drawDependencyArrows,setDependencyHighlight} from './dependencyArrows.js';
import {createDependencyControls} from './dependencyControls.js';
import {ganttDividerBounds,ganttViewportHeight,ganttScale,ganttCategoryGroups,createGanttGroupState} from './ganttPresentation.js';
import {createPointerPan} from './pointerPan.js';
import {createGanttFullscreen} from './fullscreen.js';
import {ganttAlmanacMarkup,ganttTodayMarkup} from './almanacMarkup.js';
import {ganttRowsMarkup,ganttTableHeader} from './ganttRows.js';
import {ganttToolbarMarkup} from './ganttToolbar.js';
import {todayInLima} from '../../planning/activityStatus.js';
import {expandHolidays,holidayTypes} from '../../planning/nonWorkingDays.js';

const DAY=86_400_000;
const weekdays=['D','L','M','X','J','V','S'];
const delta=(first,second)=>Math.round((parseDate(second)-parseDate(first))/DAY);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const monthEnd=(y,m)=>new Date(Date.UTC(y,m+1,0,12)).toISOString().slice(0,10);
const weekday=iso=>parseDate(iso).getUTCDay();
const monthAbbr=monthNames.map(name=>name.slice(0,3));
const firstMonthByPeriod={'I':2,'II':7,'III':9};
const selectedPeriodStartMonth=period=>firstMonthByPeriod[period?.split('-').pop()]??2;

function formatDay(d){return `${d.slice(8,10)} ${monthAbbr[Number(d.slice(5,7))-1].toLowerCase()}`;}
export function headerLabels(t,days,almanaque=[]){
 const holidays=new Map();for(const h of expandHolidays(almanaque,t.from,t.to))holidays.set(h.fecha,[holidays.get(h.fecha),`${holidayTypes[h.tipo]} · ${h.nombre}`].filter(Boolean).join(' · '));
 const months=[];
 let date=t.from;
 while(date<=t.to){
  const y=Number(date.slice(0,4)),m=Number(date.slice(5,7))-1,end=monthEnd(y,m);
  const remaining=delta(date,end)+1,width=Math.min(days-delta(t.from,date),remaining)*t.px;
  const label=`${esc(monthNames[m])} ${y}`;
  months.push(`<div class="isur-gantt-month" data-gantt-month-start="${date}" title="${esc(monthNames[m])} ${y}" style="left:${delta(t.from,date)*t.px}px;width:${width}px">${width<100?esc(monthAbbr[m])+'. '+y:label}</div>`);
  date=addDays(date,remaining);
 }
 const lower=[];
 if(t.allDays||t.major==='month'||t.major==='weeks'){
  for(let i=0;i<days;i++){
   const iso=addDays(t.from,i),weekend=[0,6].includes(weekday(iso)),holiday=holidays.get(iso);
   lower.push(`<div class="isur-gantt-tick ${weekend?'weekend':''}${holiday?' almanac-day':''}" data-gantt-day="${iso}" ${holiday?`title="${esc(holiday)}" aria-label="${esc(`${iso} · ${holiday}`)}"`:''} style="left:${i*t.px}px;width:${t.px}px">${t.allDays?'':`<span>${weekdays[weekday(iso)]}</span>`}<b>${Number(iso.slice(8,10))}</b></div>`);
  }
 } else {
  // Marcas ancladas al inicio de cada mes: ninguna etiqueta invade el siguiente.
  const interval=t.major==='year'?35:(t.px*7<68?14:7);
  let cursor=t.from;
  while(cursor<=t.to){
   const yy=Number(cursor.slice(0,4)),mm=Number(cursor.slice(5,7))-1;
   const last=monthEnd(yy,mm);
   const monthDays=delta(cursor,last)+1;
   for(let local=0;local<monthDays && addDays(cursor,local)<=t.to;local+=interval){
    const iso=addDays(cursor,local),index=delta(t.from,iso),width=Math.min(interval,monthDays-local,days-index)*t.px;
    if(width>0){const short=width<57?iso.slice(-2):formatDay(iso);lower.push(`<div class="isur-gantt-tick isur-gantt-longtick" title="${esc(formatDay(iso))}" style="left:${index*t.px}px;width:${width}px">${esc(short)}</div>`);}
   }
   cursor=addDays(cursor,monthDays);
  }
 }
 return {months:months.join(''),lower:lower.join('')+ganttAlmanacMarkup(t,almanaque,{header:true})};
}

/** Vista reactiva. Nunca almacena eventos por su cuenta: recibe datos del Store. */
export function createGanttView({element,store,eventBus,dependencyActions}){
 let off,offSelection,controller,resizerObserver,lastWidth=0;
 let taskWidth=null,taskWidthByUser=false,scrollLeft=0,scrollTop=0,dragged=false,lastDisplayedYear=null,lastFocus=null;
 let frame=null,resizing=false,deferredRender=false;
 let jumpToken=null,flashId=null,flashUntil=0,flashTimer=null,jumpFrame=null;
 let pan=null;
 let preferences=loadGanttOptions(window.localStorage),scrollFrame=null,viewportFrame=null,popupId=null;
 const groupState=createGanttGroupState();let groups=[];
 const dependencyControls=createDependencyControls({element,store,eventBus,actions:dependencyActions});
 const fullscreen=createGanttFullscreen(element,{onChange:()=>{pan?.end();render();},onExit:overflow=>eventBus.emit('gantt:fullscreen-closed',{overflow})});
 const fitViewport=()=>{
  if(element.hidden||!store.getState().ui.planningRange)return;
  const pane=element.querySelector('[data-gantt-scroll]');if(!pane)return;
  const footer=element.querySelector('.isur-gantt-foot')?.getBoundingClientRect().height||0;
  const available=ganttViewportHeight(window.innerHeight-(fullscreen.isOpen()?12:0),pane.getBoundingClientRect().top,footer,{fullscreen:fullscreen.isOpen()});
  pane.style.height=`${Math.min(available,(pane.querySelector('.isur-gantt-canvas')?.offsetHeight||available)+14)}px`;
  const handle=element.querySelector('.isur-gantt-resizer');if(handle){handle.style.height=`${pane.clientHeight}px`;handle.style.top=`${pane.offsetTop}px`;}
 };
 const scheduleFitViewport=()=>{if(viewportFrame===null)viewportFrame=requestAnimationFrame(()=>{viewportFrame=null;fitViewport();});};
 const render=()=>{
  const state=store.getState();
  if((resizing||pan?.isActive())&&state.ui.view==='gantt'){deferredRender=true;return;}
  deferredRender=false;cancelAnimationFrame(scrollFrame);scrollFrame=null;popupId=null;
  pan?.destroy();pan=null;
  dependencyControls.onRender();
  if((state.ui.view!=='gantt'||state.ui.accessMode!=='admin')&&fullscreen.isOpen())fullscreen.exit({render:false,focus:false});
  element.hidden=state.ui.view!=='gantt';if(element.hidden)return;
  const project=!!state.ui.planningRange;
  const dependencyAdmin=project&&state.ui.accessMode==='admin'&&state.ui.canViewAdminPanels!==false;
  const actualWidth=element.getBoundingClientRect().width||900;
  const bounds=project?ganttDividerBounds(actualWidth):{min:230,max:620};
  // Mientras el usuario no mueva el divisor, la tabla recupera su ancho normal cuando vuelve a haber espacio.
  if(taskWidth===null||!taskWidthByUser)taskWidth=project?(preferences.tableMode==='days'?320:390):385;
  taskWidth=clamp(taskWidth,bounds.min,bounds.max);
  element.classList.toggle('project-gantt',project);
  element.dataset.ganttTableMode=preferences.tableMode;element.dataset.ganttRowHeight=String(preferences.rowHeight);element.dataset.ganttHideNames=String(preferences.hideNames);element.dataset.ganttHideArrows=String(preferences.hideArrows);
  const minTaskWidth=bounds.min,maxTaskWidth=bounds.max;
  const visible=selectVisibleActivities(state);
  const availableWidth=Math.max(640,element.getBoundingClientRect().width||900);
  const fitted=fitGanttTimeline(getGanttTimeline({...state.ui,ganttScale:ganttScale(state.ui.ganttScale)},visible),availableWidth,taskWidth);
  const px=Math.max((availableWidth-taskWidth)/fitted.days,fitted.px*preferences.columnWidth/100),t={...fitted,px,width:Math.ceil(fitted.days*px)};
  const days=t.days,width=t.width,headers=headerLabels(t,days,state.ui.almanaque);
  const activities=visible.filter(a=>isInsideGanttRange(a,t));
  groups=ganttCategoryGroups(activities,state.ui.ganttCategories);
  if(dependencyAdmin&&state.ui.ganttJump&&state.ui.ganttJump.token!==jumpToken){const target=activities.find(a=>a.id===state.ui.ganttJump.id);if(target){const group=groups.find(g=>g.activities.some(a=>a.id===target.id));if(group)groupState.open(group.id);if(target.parentId)groupState.openParent(target.parentId);}}
  const rendered=ganttRowsMarkup({groups,groupState,t,ui:state.ui,project,dependencyAdmin,controls:dependencyControls,tableMode:preferences.tableMode,flashId,flashUntil});
  const today=todayInLima();
  const optionsOpen=!!element.querySelector('[data-gantt-options][open]');
  element.innerHTML=ganttToolbarMarkup({ui:state.ui,activities,dependencyToolbar:dependencyControls.toolbar(),fullscreen:fullscreen.isOpen(),allowFullscreen:dependencyAdmin,preferences,optionsOpen})+`
  <div class="isur-gantt-scroll" style="height:${project?520:Math.min(650,Math.max(350,105+activities.length*53))}px" data-gantt-scroll tabindex="0" aria-label="Cronograma desplazable con el mouse">
   <div class="isur-gantt-canvas gantt-all-days" style="--gantt-date-width:${t.from.slice(0,4)!==t.to.slice(0,4)?52:40}px;--isur-task-width:${taskWidth}px;--isur-chart-width:${width}px;--day-width:${t.px}px;--weekend-offset:${((weekday(t.from)+6)%7)*t.px}px">
    <div class="isur-gantt-header"><div class="isur-gantt-task isur-gantt-labels">${ganttTableHeader(project,preferences.tableMode)}</div><div class="isur-gantt-head-track">${headers.months}${headers.lower}${ganttTodayMarkup(t,today,{header:true})}</div></div>
    ${rendered.html||'<div class="isur-gantt-empty">No hay actividades en estas fechas con los filtros actuales. Elige otro mes, calendario o filtro.</div>'}
    <div class="gantt-almanac-layer" aria-hidden="true">${ganttAlmanacMarkup(t,state.ui.almanaque)}${ganttTodayMarkup(t,today)}</div>
   </div>
  </div>
  <div class="isur-gantt-foot"><span><i class="isur-gantt-legendbar"></i> Intervalos</span><span><i class="isur-gantt-legenddiamond"></i> Un día</span>${state.ui.planningRange?'<span><i class="bi bi-arrow-right" aria-hidden="true"></i> Predecesora</span><span><i class="gantt-holiday-key"></i> Almanaque</span>':''}<span title="Arrastra para explorar el cronograma; arrastra el divisor para ajustar las columnas."><i class="bi bi-hand-index" aria-hidden="true"></i> Arrastra para explorar · ajusta el divisor</span></div>
  <div class="isur-gantt-resizer" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Ajustar ancho de la lista de actividades" title="Arrastra horizontalmente para ajustar las columnas"></div>`;
  const pane=element.querySelector('[data-gantt-scroll]');
  element.querySelectorAll('.isur-gantt-name').forEach((node,i)=>node.title=rendered.visibleActivities[i].title);
  if(lastDisplayedYear!==state.ui.year){
    const focus=`${state.ui.year}-01-01`;
    if(focus>=t.from&&focus<=t.to){
      scrollLeft=Math.max(0,delta(t.from,focus)*t.px-16);
    }else if(state.ui.year===Number(t.from.slice(0,4))){scrollLeft=0;}
    lastDisplayedYear=state.ui.year;
  }
  pane.scrollLeft=scrollLeft;pane.scrollTop=scrollTop;
  if(state.ui.planningRange){
   const focus=state.ui.visibleMonth==='all'?state.ui.planningRange.from:`${state.ui.visibleMonth}-01`,signature=`${focus}:${t.from}:${t.to}`;
   if(signature!==lastFocus){pane.scrollLeft=Math.max(0,delta(t.from,focus)*t.px);scrollLeft=pane.scrollLeft;lastFocus=signature;}
  }

  const resize=element.querySelector('.isur-gantt-resizer');
  const updateHandle=()=>{if(element.querySelector('[data-gantt-scroll]')!==pane)return;resize.style.left=`${clamp(taskWidth,0,pane.clientWidth)}px`;resize.style.top=`${pane.offsetTop}px`;resize.style.height=`${pane.clientHeight}px`;resize.setAttribute('aria-valuemin',minTaskWidth);resize.setAttribute('aria-valuemax',maxTaskWidth);resize.setAttribute('aria-valuenow',taskWidth);const arrows=element.querySelector('.gantt-dependencies');if(arrows)arrows.style.clipPath=`inset(0 0 0 ${taskWidth+pane.scrollLeft}px)`;};
  if(project)drawDependencyArrows(element,rendered.visibleActivities,{interactive:dependencyAdmin&&state.ui.canEditActivities!==false});
  const updateScroll=()=>{scrollFrame=null;scrollLeft=pane.scrollLeft;scrollTop=pane.scrollTop;const arrows=element.querySelector('.gantt-dependencies');if(arrows)arrows.style.clipPath=`inset(0 0 0 ${taskWidth+scrollLeft}px)`;};
  updateHandle();pane.addEventListener('scroll',()=>{if(scrollFrame===null)scrollFrame=requestAnimationFrame(updateScroll);},{passive:true,signal:controller.signal});
  renderSelection();
  fitViewport();
  if(dependencyAdmin&&state.ui.ganttJump&&state.ui.ganttJump.token!==jumpToken){
   jumpToken=state.ui.ganttJump.token;flashId=state.ui.ganttJump.id;flashUntil=Date.now()+1500;
   clearTimeout(flashTimer);cancelAnimationFrame(jumpFrame);
   jumpFrame=requestAnimationFrame(()=>{
    const currentPane=element.querySelector('[data-gantt-scroll]');if(!currentPane)return;
    const row=[...element.querySelectorAll('[data-gantt-key]')].find(r=>r.dataset.ganttKey===flashId);
    if(!row)return;
    row.classList.add('gantt-jump-highlight');
    currentPane.scrollTop=Math.max(0,row.offsetTop-currentPane.clientHeight/2+row.offsetHeight/2);
    const bar=row.querySelector('.isur-gantt-bar,.isur-gantt-diamond');if(bar)currentPane.scrollLeft=Math.max(0,bar.offsetLeft-20);
    row.focus({preventScroll:true});
    flashTimer=setTimeout(()=>{flashId=null;element.querySelectorAll('.gantt-jump-highlight').forEach(r=>r.classList.remove('gantt-jump-highlight'));},Math.max(0,flashUntil-Date.now()));
   });
  }
  resize.onpointerdown=e=>{e.preventDefault();e.stopPropagation();resizing=true;taskWidthByUser=true;const startX=e.clientX,initial=taskWidth;resize.setPointerCapture(e.pointerId);
   const move=ev=>{taskWidth=clamp(initial+ev.clientX-startX,minTaskWidth,maxTaskWidth);element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-task-width',`${taskWidth}px`);updateHandle();if(project)drawDependencyArrows(element,rendered.visibleActivities,{interactive:dependencyAdmin&&state.ui.canEditActivities!==false});renderSelection()};
   const finish=()=>{resizing=false;resize.removeEventListener('pointermove',move);resize.removeEventListener('pointerup',finish);resize.removeEventListener('pointercancel',finish);resize.removeEventListener('lostpointercapture',finish);requestAnimationFrame(render)};
   resize.addEventListener('pointermove',move);resize.addEventListener('pointerup',finish);resize.addEventListener('pointercancel',finish);resize.addEventListener('lostpointercapture',finish);
  };
  resize.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();taskWidthByUser=true;taskWidth=clamp(taskWidth+(e.key==='ArrowRight'?20:-20),minTaskWidth,maxTaskWidth);element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-task-width',`${taskWidth}px`);updateHandle();requestAnimationFrame(render)}};
  pan=createPointerPan(pane,{onStart:()=>{dragged=false;},onMove:()=>{dragged=true;},onEnd:()=>{if(deferredRender){cancelAnimationFrame(frame);frame=requestAnimationFrame(render);}}});
 };
 function renderSelection(){
  dependencyControls.updateSelection();
  const selected=store.getState().ui.ganttActivityKey,edge=store.getState().ui.ganttDependency;
  element.querySelectorAll('[data-gantt-key]').forEach(row=>{const active=row.dataset.ganttKey===selected;row.classList.toggle('selected',active);row.setAttribute('aria-pressed',String(active));row.classList.toggle('gantt-edge-activity',!!edge&&[edge.predecessorId,edge.dependentId].includes(row.dataset.ganttKey));});
 }
 function closePopup(){element.querySelector('[data-gantt-popup]')?.remove();popupId=null;}
 function openPopup(id){
  closePopup();const a=store.getState().calendars.flatMap(c=>c.activities).find(a=>a.id===id);if(!a)return;
  popupId=id;element.insertAdjacentHTML('beforeend',`<section class="gantt-popup card shadow p-3" data-gantt-popup role="dialog" aria-label="Actividad"><div class="d-flex justify-content-between gap-3"><strong>${esc(a.title)}</strong><button class="btn-close" type="button" data-gantt-popup-close aria-label="Cerrar"></button></div><p class="small my-2">${esc(formatDate(a.start))} – ${esc(formatDate(a.end))} · ${activityDuration(a)} d</p><button class="btn btn-sm btn-outline-primary align-self-start" type="button" data-gantt-popup-detail="${esc(a.id)}">Ver detalle</button></section>`);
  element.querySelector('[data-gantt-popup-detail]').focus({preventScroll:true});
 }
 function toggleParent(id){cancelAnimationFrame(frame);frame=null;groupState.toggleParent(id);render();[...element.querySelectorAll('[data-gantt-parent-toggle]')].find(node=>node.dataset.ganttParentToggle===id)?.focus({preventScroll:true});}
 function toggleGroup(id){cancelAnimationFrame(frame);frame=null;groupState.toggle(id);render();[...element.querySelectorAll('[data-gantt-group]')].find(node=>node.dataset.ganttGroup===id)?.focus({preventScroll:true});}
 return {
  mount(){controller=new AbortController();element.className='isur-gantt';dependencyControls.mount(controller.signal);fullscreen.mount(controller.signal);window.addEventListener('resize',scheduleFitViewport,{signal:controller.signal});window.addEventListener('scroll',scheduleFitViewport,{passive:true,signal:controller.signal});element.addEventListener('click',e=>{
    if(e.target.closest('[data-gantt-popup-close]')){closePopup();return;}
    const popupDetail=e.target.closest('[data-gantt-popup-detail]');if(popupDetail){const id=popupDetail.dataset.ganttPopupDetail;closePopup();eventBus.emit('calendar:eventSelected',{id});return;}
    if(e.target.closest('button[data-gantt-table-mode]')){preferences={...preferences,tableMode:preferences.tableMode==='days'?'dates':'days'};saveGanttOptions(window.localStorage,preferences);render();element.querySelector('[data-gantt-table-mode]')?.focus();return;}
    if(e.target.closest('[data-gantt-options-reset]')){preferences={...defaultGanttOptions};saveGanttOptions(window.localStorage,preferences);render();return;}
    if(e.target.closest('[data-gantt-fullscreen]')){const pane=element.querySelector('[data-gantt-scroll]');scrollLeft=pane.scrollLeft;scrollTop=pane.scrollTop;fullscreen.toggle();return;}
    const parent=e.target.closest('[data-gantt-parent-toggle]');if(parent){toggleParent(parent.dataset.ganttParentToggle);return;}
    const group=e.target.closest('[data-gantt-group]');if(group){if(dragged){dragged=false;return;}toggleGroup(group.dataset.ganttGroup);return;}
    if(e.target.closest('[data-gantt-expand-all]')){groupState.expandAll(groups);render();element.querySelector('[data-gantt-expand-all]')?.focus({preventScroll:true});return;}
    if(e.target.closest('[data-gantt-collapse-all]')){groupState.collapseAll();render();element.querySelector('[data-gantt-collapse-all]')?.focus({preventScroll:true});return;}
    const monthNav=e.target.closest('[data-gantt-month]');
    if(monthNav){const ui=store.getState().ui,focus=ui.visibleMonth==='all'?ui.planningRange.from.slice(0,7):ui.visibleMonth;const [y,m]=focus.split('-').map(Number),date=new Date(Date.UTC(y,m-1+Number(monthNav.dataset.ganttMonth),1,12));store.dispatch(actions.setVisibleMonth(date.toISOString().slice(0,7)));return;}
    const scale=e.target.closest('[data-gantt-scale]')?.dataset.ganttScale;
    if(scale){
      store.dispatch(actions.setGanttScale(scale));
      if(!store.getState().ui.planningRange&&['month','weeks'].includes(scale)&&store.getState().ui.visibleMonth==='all'){
        store.dispatch(actions.setVisibleMonth(selectedPeriodStartMonth(store.getState().ui.selectedPeriods?.[0])));
      }
      return;
    }
    const edit=e.target.closest('[data-gantt-edit]')?.dataset.ganttEdit;
    if(edit&&!isReadOnlyScope(store.getState().ui)){eventBus.emit('activity:edit',{id:edit});return;}
    const row=e.target.closest('[data-gantt-key]');if(row){if(dragged){dragged=false;return;}store.dispatch(actions.selectGanttActivity(row.dataset.ganttKey));if(e.target.closest('.isur-gantt-bar,.isur-gantt-diamond'))openPopup(row.dataset.ganttKey);}
  },{signal:controller.signal});
  element.addEventListener('dblclick',e=>{if(e.target.closest('[data-gantt-parent-toggle]'))return;const row=e.target.closest('[data-gantt-key]');if(!row||dragged||isReadOnlyScope(store.getState().ui))return;closePopup();eventBus.emit('activity:edit',{id:row.dataset.ganttKey});},{signal:controller.signal});
  element.addEventListener('keydown',e=>{const group=e.target.closest('[data-gantt-group]');if(group&&(e.key==='Enter'||e.key===' ')){e.preventDefault();toggleGroup(group.dataset.ganttGroup);return;}if(e.target.closest('[data-gantt-parent-toggle]'))return;const row=e.target.closest('[data-gantt-key]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();store.dispatch(actions.selectGanttActivity(row.dataset.ganttKey));}},{signal:controller.signal});
  element.addEventListener('change',e=>{if(e.target.matches('[data-gantt-option]')){const key=e.target.dataset.ganttOption;preferences={...preferences,[key]:e.target.type==='checkbox'?e.target.checked:Number(e.target.value)};saveGanttOptions(window.localStorage,preferences);render();element.querySelector('[data-gantt-option="'+key+'"]')?.focus();return;}if(e.target.matches('[data-gantt-focus-month]'))store.dispatch(actions.setVisibleMonth(e.target.value));},{signal:controller.signal});
  element.addEventListener('pointerover',e=>{const bar=e.target.closest('.isur-gantt-bar,.isur-gantt-diamond'),path=e.target.closest('.gantt-dependency');if(bar?.closest('[data-gantt-key]'))setDependencyHighlight(element,{activityId:bar.closest('[data-gantt-key]').dataset.ganttKey});else if(path)setDependencyHighlight(element,path.dataset.predecessors?{predecessorIds:JSON.parse(path.dataset.predecessors),dependentId:path.dataset.dependent}:{predecessorId:path.dataset.predecessor,dependentId:path.dataset.dependent});},{signal:controller.signal});
  element.addEventListener('pointerout',e=>{if(e.target.closest('.isur-gantt-bar,.isur-gantt-diamond,.gantt-dependency')&&!e.relatedTarget?.closest?.('.isur-gantt-bar,.isur-gantt-diamond,.gantt-dependency'))setDependencyHighlight(element,null);},{signal:controller.signal});
  off=store.subscribe(s=>[s.calendars,s.ui.selectedCalendarIds,s.ui.selectedPeriods,s.ui.category,s.ui.categoryFilters,s.ui.view,s.ui.year,s.ui.visibleMonth,s.ui.ganttScale,s.ui.ganttJump,s.ui.accessMode,s.ui.area,s.ui.audienceFilter],render,{equals:sameItems,immediate:true});
  offSelection=store.subscribe(s=>[s.ui.ganttActivityKey,s.ui.ganttDependency],renderSelection,{equals:sameItems});
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||document.querySelector('[data-filter-layer].show,[role="alertdialog"],.gantt-dependency-modal'))return;const options=element.querySelector('[data-gantt-options][open]');if(popupId||options){e.preventDefault();e.stopImmediatePropagation();if(popupId)closePopup();else options.open=false;}},{capture:true,signal:controller.signal});
  document.addEventListener('click',e=>{if(!e.target.closest('[data-gantt-popup],.isur-gantt-bar,.isur-gantt-diamond'))closePopup();const options=element.querySelector('[data-gantt-options]');if(options&&!e.target.closest('[data-gantt-options]'))options.open=false;},{signal:controller.signal});
  if(typeof ResizeObserver!=='undefined'){resizerObserver=new ResizeObserver(entries=>{
   const newWidth=Math.round(entries[0]?.contentRect.width||0);
   if(store.getState().ui.view!=='gantt'||Math.abs(newWidth-lastWidth)<5)return;
   lastWidth=newWidth;cancelAnimationFrame(frame);frame=requestAnimationFrame(render);
  });resizerObserver.observe(element);}
  },
  destroy(){off?.();offSelection?.();resizerObserver?.disconnect();pan?.destroy();fullscreen.destroy();cancelAnimationFrame(frame);cancelAnimationFrame(jumpFrame);cancelAnimationFrame(scrollFrame);cancelAnimationFrame(viewportFrame);clearTimeout(flashTimer);dependencyControls.destroy();controller?.abort();element.replaceChildren()}
 };
}
