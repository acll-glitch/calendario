import {canEditPeriodStart} from './periodStart.js';
import {selectedCalendarIds} from './calendarSelection.js';

export const PERIOD_START_SELECTION_NOTICE='Selecciona un calendario para marcar su inicio de periodo.';
const days='.range-day[data-day],.calendar-day[data-day]';
/** Modo de puntero transitorio; intercepta antes del clic normal de MonthGrid. */
export function createPeriodStartMode({root,calendar,planning,ui,save,notify,onStart=()=>{}}){
 const doc=root.ownerDocument;let calendarId=null,hovered=null,addedHover=false,controller;
 function clearHover(){if(addedHover)hovered?.classList.remove('bg-primary-subtle');hovered=null;addedHover=false;}
 function cancel(){clearHover();calendarId=null;root.removeAttribute('data-period-start-mode');}
 function start(id){
  cancel();const item=planning().calendars.find(c=>c.id===id);
  if(!canEditPeriodStart(ui(),item))return false;
  calendarId=id;root.setAttribute('data-period-start-mode',id);onStart();return true;
 }
 function request(){
  const ids=selectedCalendarIds(ui());
  if(ids.length!==1){cancel();notify(PERIOD_START_SELECTION_NOTICE);return false;}
  return start(ids[0]);
 }
 function dayAt(event){
  const area=calendar();if(!area?.contains(event.target))return null;
  const direct=event.target.closest(days);if(direct)return direct;
  const week=event.target.closest('.range-week');if(!week)return null;
  return [...week.querySelectorAll(days)].find(day=>{const r=day.getBoundingClientRect();return event.clientX>=r.left&&event.clientX<r.right&&event.clientY>=r.top&&event.clientY<r.bottom;})||null;
 }
 function pointermove(event){
  if(!calendarId)return;
  const day=dayAt(event);if(day===hovered)return;
  clearHover();if(day){hovered=day;addedHover=!day.classList.contains('bg-primary-subtle');day.classList.add('bg-primary-subtle');}
 }
 async function click(event){
  if(!calendarId)return;
  if(!calendar()?.contains(event.target)){cancel();return;}
  const day=dayAt(event);if(!day)return;
  event.preventDefault();event.stopImmediatePropagation();
  // La colocación se hace únicamente con el puntero, sin añadir navegación de teclado.
  if(event.detail===0)return;
  const id=calendarId,date=day.dataset.day;cancel();
  if(!canEditPeriodStart(ui(),planning().calendars.find(c=>c.id===id)))return;
  try{await save(id,date);}catch(error){notify(error.message);}
 }
 function keydown(event){if(calendarId&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();cancel();}}
 return {start,request,cancel,click,pointermove,keydown,active:()=>!!calendarId,
  sync(){if(calendarId&&!canEditPeriodStart(ui(),planning().calendars.find(c=>c.id===calendarId)))cancel();},
  mount(){controller=new AbortController();const options={signal:controller.signal,capture:true};doc.addEventListener('click',click,options);doc.addEventListener('pointermove',pointermove,options);doc.addEventListener('keydown',keydown,options);},
  destroy(){controller?.abort();cancel();}
 };
}
