import {escapeHtml as esc} from '../utils/dom.js';
import {createDayPlacementMode} from './dayPlacementMode.js';
import {annotationContent,annotationOrigin,annotationTypes,annotationsEnabled,visibleAnnotations,canEditAnnotation,canDeleteAnnotation,canMoveAnnotation} from './annotations.js';
import {currentUser} from './users.js';
import {selectedCalendarIds} from './calendarSelection.js';
import {annotationPreview} from './annotationMarkup.js';

const date=iso=>iso.split('-').reverse().join('/');
/** Control de pantalla; permisos, identidad, unicidad y fechas pertenecen al dominio. */
export function createAnnotationControls({root,calendar,planning,ui,service,layersFor,notify,confirm,Modal,onStart}){
 const doc=root.ownerDocument,view=doc.defaultView,entries=new Map();let controller,sequence=0,modal=null,modalInstance=null,modalDone=null,lastPlanning,lastContext,drag=null,suppressClick=false;
 const user=()=>currentUser(planning(),ui().currentUserId);
 const allowed=()=>annotationsEnabled(ui())&&user().rank!=='consultor';
 const visible=()=>visibleAnnotations(planning(),ui()).map(a=>({...a,canEdit:canEditAnnotation(planning(),user(),a)}));
 const placement=createDayPlacementMode({root,calendar,canPlace:allowed,context:()=>ui().currentUserId,notify,onStart});
 function clearPreview(){const preview=root.querySelector('[data-planning-host="day-preview"]');if(preview){preview.hidden=true;preview.replaceChildren();}}
 function openLayer(title,content,trigger,meta={}){
  const stack=layersFor(trigger),id=`planning-annotation-${++sequence}`;
  const entry=stack.create({id,title,content,initialFocus:()=>entry.element.querySelector('input,textarea,button[data-annotation-action],button[data-annotation-id]'),onClosed:()=>{
   const done=entry.afterClose;entry.afterClose=null;
   queueMicrotask(()=>{entries.delete(id);stack.remove(id);refresh();done?.();});
  }});
  Object.assign(entry,{stack,...meta});entries.set(id,entry);stack.open(id,trigger);return entry;
 }
 function detailMarkup(a){
  const p=planning(),actor=user(),editable=canEditAnnotation(p,actor,a),deletable=canDeleteAnnotation(p,actor,a),movable=canMoveAnnotation(p,actor,a);
  const origin=a.areaId?p.areas.find(area=>area.id===a.areaId)?.name:p.directions.find(d=>d.id===a.directionId)?.name;
  const calendarName=a.calendarId?p.calendars.find(c=>c.id===a.calendarId)?.name:null;
  return `<div data-annotation-detail="${esc(a.id)}"><dl class="row g-2"><dt class="col-4">Tipo</dt><dd class="col-8">${annotationTypes[a.type]}</dd><dt class="col-4">Contenido</dt><dd class="col-8 text-break">${esc(a.content)}</dd><dt class="col-4">Autor</dt><dd class="col-8 text-break">${esc(a.authorName)}</dd><dt class="col-4">Origen</dt><dd class="col-8 text-break">${esc(origin||'—')}</dd>${calendarName?`<dt class="col-4">Calendario</dt><dd class="col-8 text-break">${esc(calendarName)}</dd>`:''}<dt class="col-4">Inicio</dt><dd class="col-8">${date(a.start)}</dd><dt class="col-4">Fin</dt><dd class="col-8">${date(a.end)}</dd></dl><div class="d-flex flex-wrap gap-2">${editable?'<button type="button" class="btn btn-sm btn-outline-primary" data-annotation-action="text">Editar texto</button>':''}${editable&&a.type==='NO'?'<button type="button" class="btn btn-sm btn-outline-primary" data-annotation-action="end">Cambiar fecha final</button>':''}${movable?'<button type="button" class="btn btn-sm btn-outline-primary" data-annotation-action="move">Mover</button>':''}${deletable?'<button type="button" class="btn btn-sm btn-outline-danger" data-annotation-action="delete">Eliminar</button>':''}</div>${editable?`<div class="mt-3" data-annotation-edit-box="text" data-annotation-fields hidden><label class="form-label w-100">Contenido<textarea class="form-control" maxlength="150" rows="3" data-annotation-text>${esc(a.content)}</textarea></label><small class="text-body-secondary d-block" data-annotation-counter>${[...a.content].length}/150</small><button type="button" class="btn btn-sm btn-primary mt-2" data-annotation-update="content">Guardar</button> <button type="button" class="btn btn-sm btn-light mt-2" data-annotation-edit-cancel>Cancelar</button></div>${a.type==='NO'?`<div class="mt-3" data-annotation-edit-box="end" hidden><label class="form-label w-100">Fecha final<input class="form-control" type="date" min="${a.start}" value="${a.end}" data-annotation-end></label><button type="button" class="btn btn-sm btn-primary" data-annotation-update="end">Guardar</button> <button type="button" class="btn btn-sm btn-light" data-annotation-edit-cancel>Cancelar</button></div>`:''}`:''}<p class="small text-danger mt-2" role="alert" data-annotation-error hidden></p></div>`;
 }
 function openDetail(id,trigger){const a=visible().find(a=>a.id===id);if(a)openLayer(annotationTypes[a.type],detailMarkup(a),trigger,{annotationId:id});}
 function dayMarkup(day,notes){return `<p>${date(day)}</p><div class="list-group">${notes.map(a=>`<button type="button" class="list-group-item list-group-item-action text-break d-flex gap-2" data-annotation-id="${esc(a.id)}"><i class="bi bi-sticky" aria-hidden="true"></i><span>${esc(a.content)}</span></button>`).join('')}</div>`;}
 function openDay(day,trigger){const notes=visible().filter(a=>a.type==='NO'&&a.start<=day&&a.end>=day);openLayer('Notas del día',dayMarkup(day,notes),trigger,{day});}
 function request(type,trigger){
  if(!allowed())return false;
  const actor=user(),ids=selectedCalendarIds(ui()).filter(id=>planning().calendars.some(c=>c.id===id&&!c.deletedAt));
  if(type==='NO'&&actor.rank==='trabajador'&&!ids.length){notify('Debes elegir un calendario.');return false;}
  if(modal)return false;
  const p=planning(),isNote=type==='NO',title=isNote?'Nueva nota':'Nueva marca',label=isNote?'Contenido de la nota':'Nombre de la marca';
  modal=doc.createElement('div');modal.className='modal fade';modal.tabIndex=-1;modal.dataset.annotationModal=type;modal.setAttribute('aria-label',title);
  modal.innerHTML=`<div class="modal-dialog modal-dialog-centered"><div class="modal-content"><form data-annotation-create><div class="modal-header"><h2 class="modal-title fs-5">${title}</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button></div><div class="modal-body"><div data-annotation-fields><label class="form-label w-100">${label}${isNote?'<textarea class="form-control" rows="3" name="content" maxlength="150" required data-annotation-text></textarea>':'<input type="text" class="form-control" name="content" maxlength="150" required>'}</label>${isNote?'<small class="text-body-secondary d-block" data-annotation-counter>0/150</small>':''}</div>${actor.rank==='administrador-general'?`<label class="form-label w-100 mt-2">Dirección<select class="form-select" name="directionId" required><option value="">Elige una dirección</option>${p.directions.filter(d=>!d.deletedAt&&d.active!==false).map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></label>`:''}${isNote&&actor.rank==='trabajador'&&ids.length>1?`<label class="form-label w-100 mt-2">Calendario<select class="form-select" name="calendarId" required>${ids.map(id=>`<option value="${esc(id)}">${esc(p.calendars.find(c=>c.id===id).name)}</option>`).join('')}</select></label>`:''}<p class="small text-danger mt-2" role="alert" data-annotation-error hidden></p></div><div class="modal-footer"><button type="button" class="btn btn-light" data-bs-dismiss="modal">Cancelar</button><button type="submit" class="btn btn-primary">Aceptar</button></div></form></div></div>`;
  root.append(modal);modalInstance=new Modal(modal);
  modal.addEventListener('shown.bs.modal',()=>modal?.querySelector('[name="content"]').focus(),{once:true});
  modal.addEventListener('hidden.bs.modal',()=>{const done=modalDone;modalDone=null;modalInstance.dispose();modal.remove();modal=null;modalInstance=null;done?.();trigger?.focus?.({preventScroll:true});},{once:true});
  modal.querySelector('form').addEventListener('submit',event=>{
   event.preventDefault();event.stopPropagation();const form=event.currentTarget,error=form.querySelector('[data-annotation-error]');
   try{
    const data={type,content:annotationContent(form.elements.content.value),directionId:form.elements.directionId?.value||null,calendarId:form.elements.calendarId?.value||ids[0]||null};
    annotationOrigin(planning(),user(),{...data,calendarIds:ids});
    modalDone=()=>{if(allowed()&&ui().currentUserId===actor.id)placement.start({icon:isNote?'sticky':'flag',onPlace:async start=>{await service.createAnnotation({...data,start,end:start});notify(`${annotationTypes[type]} creada.`);}});};
    modalInstance.hide();
   }catch(reason){error.textContent=reason.message;error.hidden=false;}
  });
  modalInstance.show();return true;
 }
 async function click(event){
  if(suppressClick){event.preventDefault();event.stopImmediatePropagation();return;}
  const command=event.target.closest('[data-annotation-action],[data-annotation-update],[data-annotation-edit-cancel],button[data-annotation-id],[data-annotations-day]');
  if(!command)return;event.preventDefault();event.stopImmediatePropagation();
  if(command.hasAttribute('data-annotations-day')){openDay(command.dataset.annotationsDay,command);return;}
  if(command.hasAttribute('data-annotation-id')){openDetail(command.dataset.annotationId,command);return;}
  const detail=command.closest('[data-annotation-detail]'),a=visible().find(a=>a.id===detail?.dataset.annotationDetail);if(!a)return;
  const entry=[...entries.values()].find(e=>e.element.contains(command)),error=detail.querySelector('[data-annotation-error]');
  try{
   if(command.hasAttribute('data-annotation-edit-cancel')){command.closest('[data-annotation-edit-box]').hidden=true;return;}
   const action=command.dataset.annotationAction;
   if(action==='text'||action==='end'){detail.querySelectorAll('[data-annotation-edit-box]').forEach(box=>box.hidden=box.dataset.annotationEditBox!==action);detail.querySelector(`[data-annotation-edit-box="${action}"] input,[data-annotation-edit-box="${action}"] textarea`).focus();return;}
   if(action==='move'){entry.afterClose=()=>placement.start({icon:'flag',onPlace:async start=>{await service.moveAnnotation(a.id,start);notify('Marca movida.');}});entry.stack.close(entry.element.id);return;}
   if(action==='delete'){confirm({title:`Eliminar ${annotationTypes[a.type].toLowerCase()}`,name:a.content,message:'Se eliminará esta anotación. El historial conservará la constancia.',label:'Eliminar',run:async()=>{await service.deleteAnnotation(a.id);notify(`Se eliminó la ${annotationTypes[a.type].toLowerCase()}.`);}});return;}
   if(command.dataset.annotationUpdate){command.disabled=true;await service.editAnnotation(a.id,command.dataset.annotationUpdate==='content'?{content:detail.querySelector('[data-annotation-text]').value}:{end:detail.querySelector('[data-annotation-end]').value});notify('Anotación actualizada.');}
  }catch(reason){error.textContent=reason.message;error.hidden=false;}finally{if(command.isConnected)command.disabled=false;}
 }
 function dragDay(event){return [...calendar().querySelectorAll('.range-day[data-day],.calendar-day[data-day]')].find(day=>{const r=day.getBoundingClientRect();return event.clientX>=r.left&&event.clientX<r.right&&event.clientY>=r.top&&event.clientY<r.bottom;});}
 function clearDrag(){if(drag?.hoverAdded)drag.hover?.classList.remove('bg-primary-subtle');root.removeAttribute('data-annotation-dragging');}
 function pointerdown(event){
  const handle=event.target.closest('[data-annotation-resize]');if(!handle||event.button!==0)return;
  const a=visible().find(a=>a.id===handle.dataset.annotationResize);if(!a||!canEditAnnotation(planning(),user(),a))return;
  event.preventDefault();event.stopImmediatePropagation();drag={id:a.id,start:a.start,end:a.end,pointerId:event.pointerId,handle};root.setAttribute('data-annotation-dragging','');clearPreview();handle.setPointerCapture(event.pointerId);
 }
 function pointermove(event){
  if(!drag||event.pointerId!==drag.pointerId)return;const day=dragDay(event);if(!day)return;
  if(drag.hoverAdded)drag.hover?.classList.remove('bg-primary-subtle');drag.hover=day;drag.hoverAdded=!day.classList.contains('bg-primary-subtle');day.classList.add('bg-primary-subtle');drag.end=day.dataset.day<drag.start?drag.start:day.dataset.day;
 }
 async function finishDrag(event,save=true){
  if(!drag||event.pointerId!==undefined&&event.pointerId!==drag.pointerId)return;
  const task=drag;clearDrag();drag=null;if(task.handle.hasPointerCapture(task.pointerId))task.handle.releasePointerCapture(task.pointerId);
  suppressClick=true;setTimeout(()=>suppressClick=false,0);
  if(save)try{await service.editAnnotation(task.id,{end:task.end});notify('Fecha final actualizada.');}catch(error){notify(error.message);}
 }
 function refresh(){
  placement.sync();const context=JSON.stringify([ui().currentUserId,selectedCalendarIds(ui()),ui().view]);
  if(lastPlanning===planning()&&lastContext===context)return;
  if(lastContext!==undefined&&lastContext!==context){placement.cancel();if(drag){clearDrag();drag=null;}modalDone=null;modalInstance?.hide();}
  lastPlanning=planning();lastContext=context;clearPreview();
  const notes=visible();for(const entry of entries.values()){
   if(entry.element.hidden)continue;
   if(entry.annotationId){const a=notes.find(a=>a.id===entry.annotationId);if(a)entry.element.querySelector('.offcanvas-body').innerHTML=detailMarkup(a);else if(entry.stack.top()===entry)entry.stack.close(entry.element.id);}
   else if(entry.day){const matches=notes.filter(a=>a.type==='NO'&&a.start<=entry.day&&a.end>=entry.day);if(matches.length)entry.element.querySelector('.offcanvas-body').innerHTML=dayMarkup(entry.day,matches);else if(entry.stack.top()===entry)entry.stack.close(entry.element.id);}
  }
 }
 return {request,visible,refresh,active:()=>placement.active()||!!drag,preview:day=>annotationPreview(visible().filter(a=>a.type==='NO'&&a.start<=day&&a.end>=day)),
  mount(){
   controller=new AbortController();const signal=controller.signal;placement.mount();
   root.addEventListener('click',click,{signal,capture:true});root.addEventListener('pointerdown',pointerdown,{signal,capture:true});doc.addEventListener('pointermove',pointermove,{signal,capture:true});doc.addEventListener('pointerup',event=>void finishDrag(event),{signal,capture:true});doc.addEventListener('pointercancel',event=>void finishDrag(event,false),{signal,capture:true});
   doc.addEventListener('keydown',event=>{if(drag&&event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();void finishDrag(event,false);}},{signal,capture:true});
   root.addEventListener('input',event=>{if(event.target.matches('[data-annotation-text]')){const counter=event.target.closest('[data-annotation-fields]')?.querySelector('[data-annotation-counter]');if(counter)counter.textContent=`${[...event.target.value].length}/150`;}},{signal});refresh();
  },destroy(){controller?.abort();placement.destroy();if(drag)clearDrag();modalDone=null;modalInstance?.hide();}
 };
}
