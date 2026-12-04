import {isReadOnlyScope} from '../../domain/areaContext.js';
import {selectVisibleActivities,sameItems} from '../../state/selectors.js';
import {activityCategories} from '../../domain/activityCategories.js';
import {actions} from '../../state/actions.js';
import {formatDate,addDays,parseDate,monthNames} from '../../utils/dates.js';
import {escapeHtml as esc} from '../../utils/dom.js';
import {getGanttTimeline,fitGanttTimeline,isInsideGanttRange} from '../../domain/ganttTimeline.js';
import {drawDependencyArrows,setDependencyHighlight} from './dependencyArrows.js';
import {createDependencyControls} from './dependencyControls.js';
import {ganttDividerBounds,ganttTableWidth,ganttViewportHeight} from './ganttPresentation.js';
import {createPointerPan} from './pointerPan.js';
import {createGanttFullscreen} from './fullscreen.js';
import {ganttAlmanacMarkup} from './almanacMarkup.js';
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

function colorFor(a){return activityCategories[a.category??'sin_clasificar']?.color||'#597c9e';}
function formatDay(d){return `${d.slice(8,10)} ${monthAbbr[Number(d.slice(5,7))-1].toLowerCase()}`;}
export function headerLabels(t,days,almanaque=[]){
 const holidays=new Map(expandHolidays(almanaque,t.from,t.to).map(h=>[h.fecha,`${holidayTypes[h.tipo]} · ${h.nombre}`]));
 const months=[];
 let date=t.from;
 while(date<=t.to){
  const y=Number(date.slice(0,4)),m=Number(date.slice(5,7))-1,end=monthEnd(y,m);
  const remaining=delta(date,end)+1,width=Math.min(days-delta(t.from,date),remaining)*t.px;
  const compactYear=String(y).slice(-2);
  const label=width<66?esc(monthAbbr[m]):width<135?`${esc(monthAbbr[m])} ${compactYear}`:`${esc(monthNames[m])} ${y}`;
  months.push(`<div class="isur-gantt-month" data-gantt-month-start="${date}" title="${esc(monthNames[m])} ${y}" style="left:${delta(t.from,date)*t.px}px;width:${width}px;font-size:${width<28?8:11}px">${label}</div>`);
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
 let off,controller,resizerObserver,lastWidth=0;
 let taskWidth=null,scrollLeft=0,scrollTop=0,dragged=false,lastDisplayedYear=null,lastFocus=null;
 let frame=null,resizing=false;
 let jumpToken=null,flashId=null,flashUntil=0,flashTimer=null,jumpFrame=null;
 let tableScroll=0,pan=null;
 const dependencyControls=createDependencyControls({element,store,eventBus,actions:dependencyActions});
 const fullscreen=createGanttFullscreen(element,{onChange:()=>{pan?.end();render();},onExit:overflow=>eventBus.emit('gantt:fullscreen-closed',{overflow})});
 const fitViewport=()=>{
  if(element.hidden||!store.getState().ui.planningRange)return;
  const pane=element.querySelector('[data-gantt-scroll]');if(!pane)return;
  const footer=element.querySelector('.isur-gantt-foot')?.getBoundingClientRect().height||0;
  pane.style.height=`${ganttViewportHeight(window.innerHeight-(fullscreen.isOpen()?12:0),pane.getBoundingClientRect().top,footer,{fullscreen:fullscreen.isOpen()})}px`;
  const handle=element.querySelector('.isur-gantt-resizer');if(handle){handle.style.height=`${pane.clientHeight}px`;handle.style.top=`${pane.offsetTop}px`;}
 };
 const render=()=>{
  const state=store.getState();
  if((resizing||pan?.isActive())&&state.ui.view==='gantt')return;
  pan?.destroy();pan=null;
  dependencyControls.onRender();
  if((state.ui.view!=='gantt'||state.ui.accessMode!=='admin')&&fullscreen.isOpen())fullscreen.exit({render:false,focus:false});
  element.hidden=state.ui.view!=='gantt';if(element.hidden)return;
  const project=!!state.ui.planningRange;
  const dependencyAdmin=project&&state.ui.accessMode==='admin'&&state.ui.canViewAdminPanels!==false;
  const actualWidth=element.getBoundingClientRect().width||900;
  const bounds=project?ganttDividerBounds(actualWidth):{min:230,max:620};
  if(taskWidth===null)taskWidth=project?500:385;
  taskWidth=clamp(taskWidth,bounds.min,bounds.max);
  element.classList.toggle('project-gantt',project);
  const minTaskWidth=bounds.min,maxTaskWidth=bounds.max;
  const visible=selectVisibleActivities(state);
  const availableWidth=Math.max(640,element.getBoundingClientRect().width||900);
  const t=fitGanttTimeline(getGanttTimeline(state.ui,visible),availableWidth,taskWidth);
  const days=t.days,width=t.width,headers=headerLabels(t,days,state.ui.almanaque);
  const activities=visible.filter(a=>isInsideGanttRange(a,t));
  const selected=state.ui.ganttActivityKey;
  const gridStep=t.allDays?t.px:t.major==='year'?t.px*28:t.major==='months'?t.px*7:t.px;
  const taskCells=html=>project?`<div class="isur-gantt-cells">${html}</div>`:html;
  const rows=activities.map((a,n)=>{
   const key=`${a.calendarId}::${a.id}`;
   const begin=a.start<t.from?t.from:a.start,last=a.end>t.to?t.to:a.end;
   const left=delta(t.from,begin)*t.px,barWidth=Math.max(4,(delta(begin,last)+1)*t.px-2);
   const markerSize=9;
   const markerLeft=Math.max(7,Math.min(t.width-markerSize-7,left+t.px/2-markerSize/2));
   const rangeLeft=Math.max(4,left);
   const rangeWidth=Math.max(4,barWidth-(rangeLeft-left));
   const oneDay=a.start===a.end;
   const category=activityCategories[a.category]?.label||'Sin clasificar';
   const stroke=colorFor(a);
   return `<div class="isur-gantt-row ${selected===key?'selected':''} ${a.highlighted?'highlighted-row':''} ${a.dependencyLevel?`dependency-${a.dependencyLevel}-row`:''} ${a.id===flashId&&Date.now()<flashUntil?'gantt-jump-highlight':''}" data-gantt-key="${esc(key)}" tabindex="0" role="button" aria-pressed="${selected===key}" title="${esc(a.dependencyWarning||`${a.title} · ${a.start} a ${a.end}`)}">
      <div class="isur-gantt-task">${taskCells(`${dependencyAdmin?dependencyControls.number(a,n):`<span class="isur-gantt-num">${String(n+1).padStart(2,'0')}</span>`}${project?`<span class="isur-gantt-id">${esc(a.activityNumber)}</span>`:''}<div class="isur-gantt-name"><strong>${dependencyAdmin&&a.dependencyLevel?`<span class="gantt-dependency-icon dependency-${a.dependencyLevel}" title="${esc(a.dependencyWarning)}" aria-label="${esc(a.dependencyWarning)}"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i></span> `:''}${esc(a.title)}</strong><small><i style="background:${stroke}"></i>${esc(category)}${a.audience==='internal'?' · Administrativa':''}</small>${!isReadOnlyScope(state.ui)&&a.editable!==false?`<button class="isur-gantt-edit" type="button" data-gantt-edit="${esc(key)}" aria-label="Editar ${esc(a.title)}" title="Editar actividad">✎</button>`:''}</div><span class="isur-gantt-date">${esc(formatDate(a.start).replace(/ de /g,' '))}</span><span class="isur-gantt-date">${esc(formatDate(a.end).replace(/ de /g,' '))}</span>${project?(dependencyAdmin?dependencyControls.cell(a):`<span class="isur-gantt-predecessors">${esc(a.predecessorNumbers||'')}</span>`):''}`)}</div>
      <div class="isur-gantt-track" style="--day-width:${t.px}px;--grid-step:${gridStep}px;background-size:${gridStep}px 100%">
        <div class="${oneDay?'isur-gantt-diamond':'isur-gantt-bar'}" ${a.editable===false?'data-gantt-readonly aria-readonly="true"':''} ${a.dependencyWarning?`title="${esc(a.dependencyWarning)}"`:''} style="left:${oneDay?markerLeft:rangeLeft}px;width:${oneDay?markerSize:rangeWidth}px;--bar-color:${stroke}"></div>
      </div></div>`;
  });
  const monthOptions=[];
  if(dependencyAdmin&&fullscreen.isOpen()){
   for(let date=state.ui.planningRange.from.slice(0,7)+'-01';date<=state.ui.planningRange.to;date=addDays(date,delta(date,monthEnd(Number(date.slice(0,4)),Number(date.slice(5,7))-1))+1)){
    const value=date.slice(0,7);monthOptions.push(`<option value="${value}" ${value===state.ui.visibleMonth?'selected':''}>${monthNames[Number(date.slice(5,7))-1]} ${date.slice(0,4)}</option>`);
   }
  }
  element.innerHTML=`<div class="isur-gantt-caption"><div><b>Cronograma</b><p>Las barras muestran las actividades de la consulta elegida, sin duplicar registros.</p></div><span data-gantt-count>${activities.length} actividades visibles</span></div>
  <div class="isur-gantt-scale" role="group" aria-label="Escala temporal">
    ${[['year','Año'],['months','Meses'],['month','Mes'],['weeks','Semanas']].map(([k,v])=>`<button type="button" class="${state.ui.ganttScale===k?'active':''}" data-gantt-scale="${k}" aria-pressed="${state.ui.ganttScale===k}">${v}</button>`).join('')}
    ${dependencyAdmin?`<button type="button" data-gantt-fullscreen aria-pressed="${fullscreen.isOpen()}">${fullscreen.isOpen()?'⤡ Salir de pantalla completa':'⤢ Pantalla completa'}</button>`:''}
    ${monthOptions.length?`<label class="gantt-month-picker">Mes <select data-gantt-focus-month aria-label="Mes visible del Gantt"><option value="all" ${state.ui.visibleMonth==='all'?'selected':''}>Todos los meses</option>${monthOptions.join('')}</select></label>`:''}
    ${state.ui.planningRange&&state.ui.ganttScale==='month'?`<button type="button" data-gantt-month="-1" aria-label="Mes anterior" ${(state.ui.visibleMonth==='all'?state.ui.planningRange.from.slice(0,7):state.ui.visibleMonth)<=state.ui.planningRange.from.slice(0,7)?'disabled':''}>‹</button><button type="button" data-gantt-month="1" aria-label="Mes siguiente" ${(state.ui.visibleMonth==='all'?state.ui.planningRange.from.slice(0,7):state.ui.visibleMonth)>=state.ui.planningRange.to.slice(0,7)?'disabled':''}>›</button>`:''}
    <span class="isur-gantt-tip"><i class="bi bi-hand-index" aria-hidden="true"></i> Arrastra para explorar · <i class="bi bi-arrows" aria-hidden="true"></i> ajusta el divisor</span>
  </div>
  ${dependencyControls.toolbar()}
  ${project?`<div class="gantt-table-scroll" data-gantt-table-scroll tabindex="0" aria-label="Desplazar columnas de la tabla" style="width:${taskWidth}px"><div style="width:${ganttTableWidth(taskWidth)}px;height:1px"></div></div>`:''}
  <div class="isur-gantt-scroll" style="height:${project?520:Math.min(650,Math.max(350,105+activities.length*53))}px" data-gantt-scroll tabindex="0" aria-label="Cronograma desplazable con el mouse">
   <div class="isur-gantt-canvas ${t.allDays?'gantt-all-days':''}" style="--isur-task-width:${taskWidth}px;--isur-chart-width:${width}px;--isur-table-scroll:${tableScroll}px;--day-width:${t.px}px;--weekend-offset:${((weekday(t.from)+6)%7)*t.px}px">
    <div class="isur-gantt-header"><div class="isur-gantt-task isur-gantt-labels">${taskCells(`<b>N.º</b>${project?'<b>Id</b>':''}<b>${project?'Actividad':'Actividad y origen'}</b><b>Inicio</b><b>Fin</b>${project?'<b>Predecesoras</b>':''}`)}</div><div class="isur-gantt-head-track">${headers.months}${headers.lower}</div></div>
    ${rows.join('')||'<div class="isur-gantt-empty">No hay actividades en estas fechas con los filtros actuales. Elige otro mes, calendario o filtro.</div>'}
    <div class="gantt-almanac-layer" aria-hidden="true">${ganttAlmanacMarkup(t,state.ui.almanaque)}</div>
   </div>
  </div>
  <div class="isur-gantt-foot"><span><i class="isur-gantt-legendbar"></i> Intervalos</span><span><i class="isur-gantt-legenddiamond"></i> Un día</span>${state.ui.planningRange?'<span><i class="bi bi-arrow-right" aria-hidden="true"></i> Predecesora</span><span><i class="gantt-holiday-key"></i> Almanaque</span>':''}<span>Las fechas usan los días reales del calendario, también al cruzar de año.</span></div>
  <div class="isur-gantt-resizer" role="separator" tabindex="0" aria-orientation="vertical" aria-label="Ajustar ancho de la lista de actividades" title="Arrastra horizontalmente para ajustar las columnas"></div>`;
  const pane=element.querySelector('[data-gantt-scroll]');
  element.querySelectorAll('.isur-gantt-name').forEach((node,i)=>node.title=activities[i].title);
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
   if(state.ui.visibleMonth!=='all'&&focus>=t.from&&focus<=t.to){
    const extra=Math.max(0,delta(t.from,focus)*t.px+pane.clientWidth-taskWidth-t.width);
    element.querySelector('.isur-gantt-canvas').style.width=`calc(var(--isur-task-width) + var(--isur-chart-width) + ${Math.ceil(extra)}px)`;
   }
   if(signature!==lastFocus){pane.scrollLeft=Math.max(0,delta(t.from,focus)*t.px);scrollLeft=pane.scrollLeft;lastFocus=signature;}
  }
  pane.onscroll=()=>{scrollLeft=pane.scrollLeft;scrollTop=pane.scrollTop};
  const resize=element.querySelector('.isur-gantt-resizer');
  const tablePane=element.querySelector('[data-gantt-table-scroll]');
  if(tablePane){tablePane.scrollLeft=tableScroll;tableScroll=tablePane.scrollLeft;tablePane.onscroll=()=>{tableScroll=tablePane.scrollLeft;element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-table-scroll',`${tableScroll}px`);};}
  const updateHandle=()=>{if(element.querySelector('[data-gantt-scroll]')!==pane)return;resize.style.left=`${clamp(taskWidth,0,pane.clientWidth)}px`;resize.style.top=`${pane.offsetTop}px`;resize.style.height=`${pane.clientHeight}px`;resize.setAttribute('aria-valuemin',minTaskWidth);resize.setAttribute('aria-valuemax',maxTaskWidth);resize.setAttribute('aria-valuenow',taskWidth);if(tablePane){tablePane.style.width=`${taskWidth}px`;tablePane.firstElementChild.style.width=`${ganttTableWidth(taskWidth)}px`;tableScroll=tablePane.scrollLeft;element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-table-scroll',`${tableScroll}px`);}if(project)drawDependencyArrows(element,activities);const arrows=element.querySelector('.gantt-dependencies');if(arrows)arrows.style.clipPath=`inset(0 0 0 ${taskWidth+pane.scrollLeft}px)`;};
  updateHandle();pane.addEventListener('scroll',updateHandle,{signal:controller.signal});
  fitViewport();
  if(dependencyAdmin&&state.ui.ganttJump&&state.ui.ganttJump.token!==jumpToken){
   jumpToken=state.ui.ganttJump.token;flashId=state.ui.ganttJump.id;flashUntil=Date.now()+1500;
   clearTimeout(flashTimer);cancelAnimationFrame(jumpFrame);
   jumpFrame=requestAnimationFrame(()=>{
    const currentPane=element.querySelector('[data-gantt-scroll]');if(!currentPane)return;
    const row=[...element.querySelectorAll('[data-gantt-key]')].find(r=>r.dataset.ganttKey.split('::')[1]===flashId);
    if(!row)return;
    row.classList.add('gantt-jump-highlight');
    currentPane.scrollTop=Math.max(0,row.offsetTop-currentPane.clientHeight/2+row.offsetHeight/2);
    const bar=row.querySelector('.isur-gantt-bar,.isur-gantt-diamond');if(bar)currentPane.scrollLeft=Math.max(0,bar.offsetLeft-20);
    row.focus({preventScroll:true});
    flashTimer=setTimeout(()=>{flashId=null;element.querySelectorAll('.gantt-jump-highlight').forEach(r=>r.classList.remove('gantt-jump-highlight'));},Math.max(0,flashUntil-Date.now()));
   });
  }
  resize.onpointerdown=e=>{e.preventDefault();e.stopPropagation();resizing=true;const startX=e.clientX,initial=taskWidth;resize.setPointerCapture(e.pointerId);
   const move=ev=>{taskWidth=clamp(initial+ev.clientX-startX,minTaskWidth,maxTaskWidth);element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-task-width',`${taskWidth}px`);updateHandle()};
   const finish=()=>{resizing=false;resize.removeEventListener('pointermove',move);resize.removeEventListener('pointerup',finish);resize.removeEventListener('pointercancel',finish);resize.removeEventListener('lostpointercapture',finish);requestAnimationFrame(render)};
   resize.addEventListener('pointermove',move);resize.addEventListener('pointerup',finish);resize.addEventListener('pointercancel',finish);resize.addEventListener('lostpointercapture',finish);
  };
  resize.onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();taskWidth=clamp(taskWidth+(e.key==='ArrowRight'?20:-20),minTaskWidth,maxTaskWidth);element.querySelector('.isur-gantt-canvas')?.style.setProperty('--isur-task-width',`${taskWidth}px`);updateHandle();requestAnimationFrame(render)}};
  pan=createPointerPan(pane,{onStart:()=>{dragged=false;},onMove:()=>{dragged=true;},onEnd:()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(render);}});
 };
 return {
  mount(){controller=new AbortController();element.className='isur-gantt';dependencyControls.mount(controller.signal);fullscreen.mount(controller.signal);window.addEventListener('resize',fitViewport,{signal:controller.signal});window.addEventListener('scroll',fitViewport,{passive:true,signal:controller.signal});element.addEventListener('click',e=>{
    if(e.target.closest('[data-gantt-fullscreen]')){const pane=element.querySelector('[data-gantt-scroll]');scrollLeft=pane.scrollLeft;scrollTop=pane.scrollTop;fullscreen.toggle();return;}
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
    if(edit&&!isReadOnlyScope(store.getState().ui)){const [calendarId,id]=edit.split('::');eventBus.emit('activity:edit',{calendarId,id});return;}
    const row=e.target.closest('[data-gantt-key]');if(row){if(dragged){dragged=false;return;}store.dispatch(actions.selectGanttActivity(row.dataset.ganttKey));}
  },{signal:controller.signal});
  element.addEventListener('dblclick',e=>{const row=e.target.closest('[data-gantt-key]');if(!row||dragged||isReadOnlyScope(store.getState().ui))return;const [calendarId,id]=row.dataset.ganttKey.split('::');eventBus.emit('activity:edit',{calendarId,id});},{signal:controller.signal});
  element.addEventListener('keydown',e=>{const row=e.target.closest('[data-gantt-key]');if(row&&(e.key==='Enter'||e.key===' ')){e.preventDefault();store.dispatch(actions.selectGanttActivity(row.dataset.ganttKey));}},{signal:controller.signal});
  element.addEventListener('change',e=>{if(e.target.matches('[data-gantt-focus-month]'))store.dispatch(actions.setVisibleMonth(e.target.value));},{signal:controller.signal});
  element.addEventListener('pointerover',e=>{const bar=e.target.closest('.isur-gantt-bar,.isur-gantt-diamond'),path=e.target.closest('.gantt-dependency');if(bar)setDependencyHighlight(element,{activityId:bar.closest('[data-gantt-key]').dataset.ganttKey.split('::')[1]});else if(path)setDependencyHighlight(element,path.dataset.predecessors?{predecessorIds:JSON.parse(path.dataset.predecessors),dependentId:path.dataset.dependent}:{predecessorId:path.dataset.predecessor,dependentId:path.dataset.dependent});},{signal:controller.signal});
  element.addEventListener('pointerout',e=>{if(e.target.closest('.isur-gantt-bar,.isur-gantt-diamond,.gantt-dependency')&&!e.relatedTarget?.closest?.('.isur-gantt-bar,.isur-gantt-diamond,.gantt-dependency'))setDependencyHighlight(element,null);},{signal:controller.signal});
  off=store.subscribe(s=>[s.calendars,s.ui.selectedCalendarIds,s.ui.selectedPeriods,s.ui.category,s.ui.categoryFilters,s.ui.view,s.ui.year,s.ui.visibleMonth,s.ui.ganttScale,s.ui.ganttActivityKey,s.ui.ganttJump,s.ui.accessMode,s.ui.area,s.ui.audienceFilter],render,{equals:sameItems,immediate:true});
  if(typeof ResizeObserver!=='undefined'){resizerObserver=new ResizeObserver(entries=>{
   const newWidth=Math.round(entries[0]?.contentRect.width||0);
   if(store.getState().ui.view!=='gantt'||Math.abs(newWidth-lastWidth)<5)return;
   lastWidth=newWidth;cancelAnimationFrame(frame);frame=requestAnimationFrame(render);
  });resizerObserver.observe(element);}
  },
  destroy(){off?.();resizerObserver?.disconnect();pan?.destroy();fullscreen.destroy();cancelAnimationFrame(frame);cancelAnimationFrame(jumpFrame);clearTimeout(flashTimer);dependencyControls.destroy();controller?.abort();element.replaceChildren()}
 };
}
