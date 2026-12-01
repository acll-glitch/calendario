import {selectPaymentCalendars,sameItems} from '../../state/selectors.js';
import {calendarTag} from '../../domain/calendarIdentity.js';
import {formatDate} from '../../utils/dates.js';
import {escapeHtml as html} from '../../utils/dom.js';

export function createPaymentCalendar({element,store,eventBus}){
  let controller,unsubscribe;
  function rows(activities,calendar){
    const state=store.getState();
    return activities.slice().sort((a,b)=>a.start.localeCompare(b.start)||Number(!/matrícula/i.test(a.title))-Number(!/matrícula/i.test(b.title))||a.title.localeCompare(b.title)).map(a=>{
      const title=a.title.replace(/\s*·\s*20\d{2}-(II|I)$/,'').replace(/^Pago de matrícula$/,'Matrícula');
      const short=date=>date.slice(0,4)===calendar.period.slice(0,4)?formatDate(date).replace(` ${date.slice(0,4)}`,''):formatDate(date);
      const dateLabel=a.start===a.end?short(a.start):`${short(a.start)} – ${short(a.end)}`;
      const limit=/^Hasta /i.test(a.source?.originalText||'')?'Hasta ':'';
      const active=state.ui.selectedDay&&a.start<=state.ui.selectedDay&&a.end>=state.ui.selectedDay;
      return `<tr class="${active?'payment-selected':''}"><td><button type="button" class="payment-date-link" data-payment-calendar="${html(calendar.id)}" data-payment-day="${a.start}" title="Ver en el calendario">${html(title)}</button></td><td><span class="payment-due">${limit}${html(dateLabel)}</span><button type="button" class="payment-edit" data-edit-payment="${html(a.id)}" data-payment-owner="${html(calendar.id)}" aria-label="Editar ${html(title)} de ${html(calendar.title)}">Editar</button></td></tr>`;
    }).join('');
  }
  function render(){
    const state=store.getState();
    const calendars=selectPaymentCalendars(state).filter(c=>c.period.startsWith(String(state.ui.year))||c.activities.some(a=>a.start.startsWith(String(state.ui.year))||a.end.startsWith(String(state.ui.year))));
    element.innerHTML=`<div class="payments-heading"><div><span class="department-label">TESORERÍA</span><h2>Calendario de pagos</h2></div></div><p class="payments-context">Fechas de los calendarios de pagos seleccionados en Mis calendarios.</p><div class="payment-calendars">${calendars.length?calendars.map(c=>{
      const parent=state.calendars.find(p=>p.id===c.parentCalendarId);
      const tag=parent?calendarTag(parent,state.calendars.indexOf(parent)):'';
      const due=c.activities.filter(a=>!a.source||a.source.method==='payment-table');
      const windows=c.activities.filter(a=>a.source&&a.source.method!=='payment-table');
      return `<section class="payment-period" aria-label="Pagos ${html(c.period)} de ${html(parent?.title||'')}"><header><strong>${html(c.period)}</strong><span class="calendar-id-tag" title="${html(parent?.title||'')}">${html(tag)}</span></header><p class="payment-parent">${html(parent?.title||c.title)}</p>${due.length?`<table class="payment-table"><thead><tr><th scope="col">Concepto</th><th scope="col">Fecha</th></tr></thead><tbody>${rows(due,c)}</tbody></table>`:'<p class="payments-empty">Sin fechas de pago registradas.</p>'}${windows.length?`<details class="payment-windows"><summary>Plazos de pago (${windows.length})</summary><table class="payment-table"><tbody>${rows(windows,c)}</tbody></table></details>`:''}<button type="button" class="add-payment" data-add-payment="${html(c.id)}">+ Añadir fecha de pago</button></section>`;
    }).join(''):'<p class="payments-empty">Selecciona un calendario de Tesorería en Mis calendarios para consultar sus fechas.</p>'}</div>`;
  }
  return{
    mount(){
      element.className='payments-panel';controller=new AbortController();const options={signal:controller.signal};
      element.addEventListener('click',event=>{
        const day=event.target.closest('[data-payment-day]');if(day)eventBus.emit('calendar:paymentSelected',{day:day.dataset.paymentDay,calendarId:day.dataset.paymentCalendar});
        const edit=event.target.closest('[data-edit-payment]');if(edit)eventBus.emit('activity:edit',{id:edit.dataset.editPayment,calendarId:edit.dataset.paymentOwner});
        const add=event.target.closest('[data-add-payment]');if(add)eventBus.emit('activity:new',{calendarId:add.dataset.addPayment});
      },options);
      unsubscribe=store.subscribe(s=>[s.calendars,s.ui.selectedCalendarIds,s.ui.year,s.ui.selectedDay],render,{equals:sameItems,immediate:true});
    },
    destroy(){unsubscribe?.();controller?.abort();element.replaceChildren();},
  };
}
