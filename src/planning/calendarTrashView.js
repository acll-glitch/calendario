import {canManageCalendar} from './permissions.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {retiredCalendars,calendarNameConflict} from './calendarTrash.js';
import {planningSeenBy} from './access.js';

// R48: SVG propio autorizado; papelera y reciclaje caben en 16×16, a 1em y currentColor.
const recyclingPath="M7.5 6.7a.6.6 0 0 1 1 0l1 1.7.6-.4-.3 1.6-1.6-.5.6-.3L8 7.4l-.7 1.2-.8-.4zm3 2.6 1 1.7a.6.6 0 0 1-.5.9H9.1v.7l-1.2-1.1 1.2-1.1v.7h1.5l-.9-1.4zm-3 3H5a.6.6 0 0 1-.5-.9l1-1.6-.6-.4 1.6-.4.4 1.6-.6-.3-.8 1.3h2z";
const emptyTrashPath="M3 5h10l-.75 9a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1z M4.1 6l.67 8h6.46l.67-8z";
const fullTrashPath="M3 5h10l-.75 9a1 1 0 0 1-1 1h-6.5a1 1 0 0 1-1-1z";
export const trashIconMarkup=(full=false)=>`<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" data-trash-state="${full?'lleno':'vacio'}"><path fill-rule="evenodd" d="M6 1h4a1 1 0 0 1 1 1v1h2v1H3V3h2V2a1 1 0 0 1 1-1zm0 2h4V2H6z"/><path fill-rule="evenodd" d="${full?fullTrashPath+' '+recyclingPath:emptyTrashPath}"/>${full?'':`<path d="${recyclingPath}"/>`}</svg>`;
export function trashButtonMarkup(count){
 return `${trashIconMarkup(!!count)}${count?`<span class="badge bg-danger rounded-pill ms-1">${count}</span>`:''}`;
}
export function trashRowsMarkup(planning,search='',user=null){
 const visible=user?{...planning,calendars:planning.calendars.filter(c=>canManageCalendar(planning,user,c))}:planning;
 const calendars=retiredCalendars(visible,search);
 return calendars.map(calendar=>`<div class="list-group-item" data-trash-row="${esc(calendar.id)}"><div class="d-flex align-items-start gap-2"><i class="bi bi-calendar3" aria-hidden="true"></i><div class="flex-grow-1 overflow-hidden"><strong class="d-block text-break">${esc(calendar.name)}</strong><small class="text-body-secondary">Retirado: ${esc(calendar.deletedAt.slice(0,10).split('-').reverse().join('/'))}</small></div><button type="button" class="btn btn-sm btn-outline-primary flex-shrink-0" data-recover-calendar="${esc(calendar.id)}"><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Recuperar</button></div><div class="mt-2" data-recovery-editor hidden><label class="form-label w-100">Otro nombre<input type="text" class="form-control form-control-sm" data-recovery-name maxlength="120" value="${esc(calendar.name)}"></label></div><p class="small text-danger mb-0 mt-1" role="alert" data-recovery-error hidden></p></div>`).join('')||`<p class="text-body-secondary">${retiredCalendars(visible).length?'No hay calendarios con ese nombre.':'No hay calendarios retirados.'}</p>`;
}
export function createCalendarTrash({root,planning,layersFor,service,notify,Tooltip,canManage=()=>true,user=()=>null,confirm=null}){
 const visible=()=>user()?{...planning(),calendars:planning().calendars.filter(c=>canManageCalendar(planning(),user(),c))}:planning();
 const button=root.querySelector('[data-calendar-trash]');let controller,entry,stack,search='',tooltip;const ids=new Map();
 function renderRows(){if(!entry||entry.element.hidden)return;const empty=entry.element.querySelector('[data-empty-trash]');if(empty)empty.disabled=!retiredCalendars(visible()).length;entry.element.querySelector('[data-trash-count]').textContent=`${retiredCalendars(visible()).length} ${retiredCalendars(visible()).length===1?'calendario':'calendarios'}`;entry.element.querySelector('[data-trash-rows]').innerHTML=trashRowsMarkup(planning(),search,user());}
 function refresh(){
  if(!button)return;button.hidden=!canManage();if(!canManage()&&entry&&!entry.element.hidden){stack.close(entry.element.id);return;}const count=retiredCalendars(visible()).length;
  button.innerHTML=trashButtonMarkup(count);button.setAttribute('aria-label',`Papelera (${count} ${count===1?'calendario retirado':'calendarios retirados'})`);
  renderRows();
 }
 function open(){
  if(!canManage())return;
  stack=layersFor(button);if(!ids.has(stack))ids.set(stack,`planning-calendar-trash-${ids.size+1}`);const id=ids.get(stack);
  entry=stack.get(id);
  if(!entry)entry=stack.create({id,title:'Papelera de calendarios',content:'<label class="planning-search"><i class="bi bi-search" aria-hidden="true"></i><input type="search" data-trash-search placeholder="Buscar calendarios" aria-label="Buscar en papelera"></label><div class="d-flex justify-content-end mt-2"><button type="button" class="btn btn-sm btn-outline-danger" data-empty-trash><i class="bi bi-trash3" aria-hidden="true"></i> Limpiar papelera</button></div><div class="list-group mt-2" data-trash-rows></div>',initialFocus:()=>entry.element.querySelector('[data-trash-search]')});
  if(!entry.element.querySelector('[data-trash-count]'))entry.element.querySelector('.offcanvas-header .btn-close').insertAdjacentHTML('beforebegin','<small class="text-body-secondary text-nowrap ms-2" data-trash-count></small>');
  search='';entry.element.querySelector('[data-trash-search]').value='';stack.open(id,button);renderRows();
 }
 async function recover(button){
  const row=button.closest('[data-trash-row]'),calendar=planning().calendars.find(c=>c.id===button.dataset.recoverCalendar),editor=row.querySelector('[data-recovery-editor]'),input=row.querySelector('[data-recovery-name]'),error=row.querySelector('[data-recovery-error]');
  if(editor.hidden&&calendarNameConflict(planningSeenBy(planning(),user()),calendar.name,calendar.id)){editor.hidden=false;error.textContent='Ya existe un calendario con ese nombre. Elige otro nombre para recuperarlo.';error.hidden=false;input.focus();input.select();return;}
  button.disabled=true;
  try{const next=await service.recoverCalendar(calendar.id,editor.hidden?undefined:input.value);const restored=next.calendars.find(c=>c.id===calendar.id);refresh();renderRows();notify(`Se recuperó el calendario ${restored.name}`);entry.element.querySelector('[data-trash-search]').focus();}
  catch(reason){error.textContent=reason.message;error.hidden=false;if(!editor.hidden){input.classList.add('is-invalid');input.focus();}}
  finally{if(button.isConnected)button.disabled=false;}
 }
 function emptyTrash(){
  const count=retiredCalendars(visible()).length;if(!count||!confirm)return;
  confirm({title:'Confirme su acción',message:`Esto elimina definitivamente ${count===1?'el calendario':`los ${count} calendarios`} de la papelera.`,label:'Limpiar papelera',run:async()=>{await service.emptyCalendarTrash();refresh();renderRows();notify('Papelera limpia.');}});
 }
 return {refresh,mount(){
  if(!button)return;controller=new AbortController();const signal=controller.signal;
  tooltip=Tooltip.getOrCreateInstance(button,{title:'Papelera',container:root});
  root.addEventListener('click',event=>{if(event.target.closest('[data-calendar-trash]')){tooltip.hide();open();return;}if(event.target.closest('[data-empty-trash]')&&entry?.element.contains(event.target)){emptyTrash();return;}const target=event.target.closest('[data-recover-calendar]');if(target&&entry?.element.contains(target))void recover(target);},{signal});
  root.addEventListener('input',event=>{if(event.target.matches('[data-trash-search]')){search=event.target.value;renderRows();}},{signal});
  root.addEventListener('keydown',event=>{if(event.key==='Enter'&&event.target.matches('[data-recovery-name]')){event.preventDefault();event.target.closest('[data-trash-row]').querySelector('[data-recover-calendar]').click();}},{signal});refresh();
 },destroy(){controller?.abort();tooltip?.dispose();}};
}
