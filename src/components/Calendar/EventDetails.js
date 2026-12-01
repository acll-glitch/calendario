import {createDockablePanel} from '../shared/DockablePanel.js';
import {selectVisibleActivities,sameItems} from '../../state/selectors.js';
import {formatDate} from '../../utils/dates.js';
import {escapeHtml as html} from '../../utils/dom.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';

export function selectEventDetails(state){
  if(state.ui.view!=='year')return null;
  const events=selectVisibleActivities(state),selected=state.ui.inspectedEvent;
  if(selected){const activity=events.find(a=>a.id===selected.id&&a.calendarId===selected.calendarId);return activity?{activity}:null;}
  if(state.ui.selectedDay)return {day:state.ui.selectedDay,events:events.filter(a=>a.start<=state.ui.selectedDay&&a.end>=state.ui.selectedDay&&(!state.ui.dayCalendarId||a.calendarId===state.ui.dayCalendarId))};
  return null;
}
export function renderEventDetails(model,canEdit=true){
  const a=model.activity;
  return `${a?`<span class="calendar-id-tag">${html(a.calendarTag)}</span><p class="detail-calendar">${html(a.calendarTitle)}</p><h3>${html(a.title)}</h3><dl class="detail-dates"><dt>Inicio</dt><dd><time datetime="${a.start}">${formatDate(a.start)}</time></dd><dt>Fin</dt><dd><time datetime="${a.end}">${formatDate(a.end)}</time></dd></dl>${canEdit?`<button type="button" class="btn btn-sm btn-outline-success" data-edit-event="${html(a.id)}" data-owner="${html(a.calendarId)}">Cambiar fechas / editar</button>`:''}`:`<p class="detail-calendar">${model.events.length} actividades</p><ul class="day-event-list">${model.events.map(event=>`<li><button type="button" data-inspect-event="${html(event.id)}" data-owner="${html(event.calendarId)}"><span class="calendar-id-tag">${html(event.calendarTag)}</span><strong>${html(event.title)}</strong><span>${formatDate(event.start)} – ${formatDate(event.end)}</span></button></li>`).join('')}</ul>`}`;
}
export function createEventDetails({element,store,eventBus,Offcanvas,panelFactory=createDockablePanel}){
  let off,controller,panel;
  return {
    mount(){
      panel=panelFactory({element,store,Offcanvas,id:'details',title:'Detalle del evento',onHidden:()=>eventBus.emit('calendar:inspectionClosed')});panel.mount();
      panel.body().classList.add('event-details');controller=new AbortController();
      panel.body().addEventListener('click',event=>{
        const edit=!isReadOnlyScope(store.getState().ui)?event.target.closest('[data-edit-event]'):null;
        if(edit){if(!panel.isPinned())panel.collapse();eventBus.emit('activity:edit',{id:edit.dataset.editEvent,calendarId:edit.dataset.owner});}
        const inspect=event.target.closest('[data-inspect-event]');
        if(inspect)eventBus.emit('calendar:eventSelected',{id:inspect.dataset.inspectEvent,calendarId:inspect.dataset.owner});
      },{signal:controller.signal});
      off=store.subscribe(state=>[state.calendars,state.ui.selectedCalendarIds,state.ui.category,state.ui.categoryFilters,state.ui.view,state.ui.selectedDay,state.ui.dayCalendarId,state.ui.inspectedEvent,state.ui.area,state.ui.accessMode],()=>{
        const model=selectEventDetails(store.getState());
        if(!model){panel.hide();return;}
        panel.setTitle(model.activity?'Detalle del evento':formatDate(model.day));
        panel.body().innerHTML=renderEventDetails(model,!isReadOnlyScope(store.getState().ui));panel.body().scrollTop=0;panel.show();
      },{equals:sameItems,immediate:true});
    },
    destroy(){off?.();controller?.abort();panel?.destroy();},
  };
}
