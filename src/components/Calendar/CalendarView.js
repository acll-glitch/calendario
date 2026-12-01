import { createMonthGrid } from './MonthGrid.js';
import { selectSelectedCalendars, selectVisibleActivities, sameItems } from '../../state/selectors.js';
import { calendarLegend,appearanceStyle } from '../../domain/eventAppearance.js';
import { calendarTag } from '../../domain/calendarIdentity.js';
import { escapeHtml as html } from '../../utils/dom.js';
export function createCalendarView({ element, store, eventBus, monthFactory = createMonthGrid }) {
  let months = [], unsubscribe,offPayment;
  return {
    mount() {
      element.className = 'calendar-canvas';
      offPayment=eventBus.on('calendar:paymentSelected',({day})=>queueMicrotask(()=>{[...element.querySelectorAll('[data-day]')].find(button=>button.dataset.day===day)?.scrollIntoView({block:'center',behavior:'smooth'});}));
      unsubscribe = store.subscribe(state => [state.calendars,state.ui.selectedCalendarIds,state.ui.selectedPeriods,state.ui.mode, state.ui.year,state.ui.visibleMonth, state.ui.category, state.ui.selectedDay,state.ui.inspectedEvent, state.ui.view,state.ui.ganttActivityKey,state.ui.accessMode,state.ui.area,state.ui.audienceFilter], () => {
        const state = store.getState(); element.hidden = state.ui.view !== 'year';
        months.forEach(month=>month.destroy());months=[];element.replaceChildren();
        const calendars=selectSelectedCalendars(state),activities=selectVisibleActivities(state);
        if(!calendars.length){element.innerHTML='<p class="empty-message">Selecciona al menos un calendario para comenzar.</p>';return;}
        const views=state.ui.mode==='combined'?[null]:calendars;
        for(const calendar of views){
          const section=document.createElement('section'); section.className='calendar-sheet';element.append(section);
          if(calendar){
            section.innerHTML=`<h3 class="comparison-title"><span class="calendar-id-tag">${html(calendarTag(calendar,state.calendars.indexOf(calendar)))}</span> ${html(calendar.title)}</h3><div class="sheet-legend">${calendarLegend(calendar).map(item=>`<span><i style="${appearanceStyle(item.appearance)}"></i>${html(item.label)}</span>`).join('')}</div>`;
          }
          else{const hint=document.createElement('p');hint.className='calendar-range-hint';hint.textContent='Selecciona una franja o un día para consultar el detalle al costado. ‹ y › indican continuación.';section.append(hint);}
          const grid=document.createElement('div');grid.className=`months-grid ${calendar?'excel-months':'combined-months'} ${state.ui.visibleMonth!=='all'?'focused-month':''}`;section.append(grid);
          const custom=state.ui.visibleMonth==='all'&&calendars.length===1&&calendars[0].calendarType==='custom'?calendars[0]:null;
          const indices=state.ui.visibleMonth==='all'?Array.from({length:12},(_,i)=>{
            if(!custom)return {year:state.ui.year,month:i};
            const first=new Date(Date.UTC(Number(custom.startMonth.slice(0,4)),Number(custom.startMonth.slice(5,7))-1+i,1));
            return {year:first.getUTCFullYear(),month:first.getUTCMonth()};
          }):[{year:state.ui.year,month:state.ui.visibleMonth}];
          for(const {year,month:index} of indices){
            const host=document.createElement('div');grid.append(host);
            const month=monthFactory({element:host,eventBus});month.mount();months.push(month);
            month.render({year,month:index,calendar,activities:calendar?activities.filter(a=>a.calendarId===calendar.id):activities,selectedDay:state.ui.selectedDay,inspectedEvent:state.ui.inspectedEvent,selectedActivityKey:state.ui.ganttActivityKey,mode:state.ui.mode});
          }
        }
      }, { equals: sameItems, immediate: true });
    },
    destroy() { unsubscribe?.();offPayment?.(); months.forEach(month => month.destroy()); element.replaceChildren(); months = []; },
  };
}
