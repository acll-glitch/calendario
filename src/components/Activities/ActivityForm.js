import { actions } from '../../state/actions.js';
import { activityCategories } from '../../domain/activityCategories.js';
import { createDockablePanel } from '../shared/DockablePanel.js';
import { areaContexts,areaDefaultForActivity,activityAreaIds,isReadOnlyScope } from '../../domain/areaContext.js';
import { escapeHtml as esc } from '../../utils/dom.js';
import {calendarStudyLevel} from '../../domain/calendarScope.js';

/** Formulario del área administrativa: edición, movimiento de rango y visibilidad. */
export function createActivityForm({element,store,eventBus,calendarService,Offcanvas,categoryService}) {
 let panel,controller,unsubscribe,off=[];
 const categoryOptions=()=>Object.entries(activityCategories).map(([id,cat])=>`<option value="${esc(id)}">${esc(cat.label)}</option>`).join('');
 const areaOptions=()=>{const state=store.getState();return [...Object.entries(areaContexts).filter(([id,a])=>id!=='todos'&&!a.legacy).map(([id,a])=>({id,name:a.name})),...state.customAreas];};
 const canEdit=()=>!isReadOnlyScope(store.getState().ui);
 function open(activity,calendarId){
  if(!canEdit())return;
  const s=store.getState(),calendar=s.calendars.find(c=>c.id===(calendarId||s.ui.selectedCalendarId))||s.calendars.find(c=>c.studyLevel===s.ui.studyLevel)||s.calendars.find(c=>s.ui.selectedCalendarIds.includes(c.id));
  if(!calendar)return;
  const start=s.ui.selectedDay||calendar.start;
  const form=activity?{...activity,calendarId:calendar.id,responsibleAreaId:activity.responsibleAreaId||activityAreaIds(calendar,activity)[0],collaboratorAreaIds:activity.collaboratorAreaIds||activityAreaIds(calendar,activity).slice(1)}:{id:'',title:'',category:'clases',start,end:start,calendarId:calendar.id,audience:'public',periodId:s.ui.selectedPeriods[0]||'',responsibleAreaId:s.ui.area,collaboratorAreaIds:[]};
  store.dispatch(actions.openDialog({kind:'activity',calendarId:calendar.id,form}));
 }
 function sync(dialog,previous){
  if(dialog?.kind!=='activity'){if(previous?.kind==='activity')panel.hide();return;}
  const body=panel.body(),form=body.querySelector('form');
  const state=store.getState(),calendar=state.calendars.find(c=>c.id===dialog.form.calendarId);
  const selected=state.calendars.filter(c=>dialog.form.id?c.id===dialog.calendarId:calendarStudyLevel(c,state.calendars)===state.ui.studyLevel);
  const currentOptions=form.elements.calendarId;
  const ids=selected.map(c=>c.id).join(',');
  if(currentOptions.dataset.ids!==ids){currentOptions.innerHTML=selected.map(c=>`<option value="${esc(c.id)}">${esc(c.title)}</option>`).join('');currentOptions.dataset.ids=ids;}
  const categoryList=form.elements.category;
  if(categoryList.options.length!==Object.keys(activityCategories).length)categoryList.innerHTML=categoryOptions();
  const financial=calendar?.kind==='treasury';
  for(const opt of categoryList.options)opt.disabled=financial&&opt.value!=='pago';
  ['title','category','start','end','calendarId','audience','periodId'].forEach(key=>{const field=form.elements[key];if(!field)return;const value=String(dialog.form[key]??(key==='audience'?'public':key==='ownerArea'?'academica':''));if(field.value!==value)field.value=value;});
  form.elements.calendarId.disabled=!!dialog.form.id;
  const areaHost=body.querySelector('[data-activity-areas]');
  if(areaHost)areaHost.innerHTML=areaOptions().map(a=>`<label class="v8-area-checkbox"><input type="radio" name="responsibleAreaId" value="${esc(a.id)}" ${dialog.form.responsibleAreaId===a.id?'checked':''}><span>${esc(a.name)}</span></label>`).join('');
  const periods=[...new Set([...state.ui.selectedPeriods,...state.periodDefinitions.filter(d=>d.studyLevel===state.ui.studyLevel).map(d=>d.id)])];
  const periodSelect=form.elements.periodId;periodSelect.innerHTML='<option value="">Sin vínculo explícito (origen Excel)</option>'+periods.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('');periodSelect.value=dialog.form.periodId||'';
  body.querySelector('[data-delete]').hidden=!dialog.form.id;
  body.querySelector('[data-move-block]').hidden=!dialog.form.id;
  const alert=body.querySelector('[data-form-error]');alert.hidden=!dialog.error;alert.textContent=dialog.error||'';
  if(previous?.kind!=='activity'){body.querySelector('[data-move-start]').value=dialog.form.start;panel.show();}
 }
 return {
  mount(){
   panel=createDockablePanel({element,store,Offcanvas,id:'activity',title:'Agregar / editar actividad',onHidden:()=>{if(store.getState().ui.dialog?.kind==='activity')store.dispatch(actions.closeDialog());}});
   panel.mount();controller=new AbortController();
   panel.body().innerHTML=`<form novalidate>
    <div class="alert alert-danger py-2 small" data-form-error role="alert" hidden></div>
    <label class="form-label" for="act-target">Calendario de destino</label><select class="form-select mb-3" name="calendarId" id="act-target"></select>
    <label class="form-label" for="act-title">Nombre de la actividad</label><input class="form-control mb-3" name="title" id="act-title" maxlength="120" required placeholder="Ej. Coordinación de matrículas">
    <div class="row g-2 mb-3"><div class="col-6"><label class="form-label" for="act-start">Inicio</label><input class="form-control" id="act-start" name="start" type="date" required></div><div class="col-6"><label class="form-label" for="act-end">Fin</label><input class="form-control" id="act-end" name="end" type="date" required></div></div>
    <label class="form-label" for="act-category">Categoría</label><div class="d-flex gap-2 mb-3"><select class="form-select flex-grow-1" id="act-category" name="category">${categoryOptions()}</select><button class="btn btn-outline-success" type="button" data-add-category title="Crear una categoría propia">＋</button></div>
    <div class="row g-2 mb-3"><div class="col-6"><label class="form-label" for="act-audience">Visibilidad</label><select class="form-select" id="act-audience" name="audience"><option value="public">Pública</option><option value="internal">Administrativa</option></select></div><div class="col-6"><label class="form-label" for="act-period">Periodo asociado</label><select class="form-select" id="act-period" name="periodId"></select></div></div><fieldset class="mb-3"><legend class="form-label fs-6">Áreas asociadas (selección múltiple)</legend><div data-activity-areas class="v8-area-choices"></div></fieldset>
    <div class="border rounded-3 p-3 mb-3" data-move-block hidden><label class="form-label" for="act-move-start">☞ Mover solo esta actividad</label><div class="d-flex gap-2"><input class="form-control" id="act-move-start" type="date" data-move-start><button type="button" class="btn btn-outline-success" data-move-range>Mover</button></div><small class="text-secondary">Mantiene la duración, no desplaza las demás actividades.</small></div>
    <div class="d-flex gap-2 justify-content-between"><button type="button" class="btn btn-outline-danger" data-delete>Eliminar</button><button class="btn btn-success" type="submit">Guardar actividad</button></div>
    <p class="small text-secondary mt-3 mb-0">La visibilidad y el área son datos de demostración: aún no existe autenticación real.</p></form>`;
   const body=panel.body(),form=body.querySelector('form');
   form.addEventListener('input',e=>{if(!e.target.name)return;const patch={[e.target.name]:e.target.value};if(e.target.name==='calendarId'){const c=store.getState().calendars.find(c=>c.id===e.target.value);if(c?.kind==='treasury')patch.category='pago';}store.dispatch(actions.patchDialog(patch));},{signal:controller.signal});
   form.addEventListener('submit',e=>{e.preventDefault();const d=store.getState().ui.dialog;if(d?.kind!=='activity')return;try{const {calendarId,...activity}=d.form;const dest=calendarId||d.calendarId;if(!activity.responsibleAreaId)throw Error('Elige el área responsable');calendarService.saveActivity(dest,activity);store.dispatch(actions.closeDialog());eventBus.emit('notify',{message:activity.id?'Actividad actualizada':'Actividad guardada'});}catch(err){store.dispatch(actions.dialogError(err.message));}},{signal:controller.signal});
   body.querySelector('[data-move-range]').addEventListener('click',()=>{const d=store.getState().ui.dialog;if(d?.kind!=='activity'||!d.form.id)return;try{calendarService.moveActivityRange(d.calendarId,d.form.id,body.querySelector('[data-move-start]').value);store.dispatch(actions.closeDialog());eventBus.emit('notify',{message:'Actividad desplazada conservando su duración'});}catch(err){store.dispatch(actions.dialogError(err.message));}},{signal:controller.signal});
   body.querySelector('[data-delete]').addEventListener('click',()=>{const d=store.getState().ui.dialog;if(d?.kind!=='activity'||!d.form.id)return;if(!confirm('¿Eliminar esta actividad?'))return;calendarService.removeActivity(d.calendarId,d.form.id);store.dispatch(actions.closeDialog());eventBus.emit('notify',{message:'Actividad eliminada'});},{signal:controller.signal});
   body.querySelector('[data-add-category]').addEventListener('click',()=>eventBus.emit('category:new'),{signal:controller.signal});
   off=[eventBus.on('activity:new',({calendarId}={})=>open(null,calendarId)),eventBus.on('activity:edit',({id,calendarId})=>{const c=store.getState().calendars.find(c=>c.id===calendarId);const a=c?.activities.find(a=>a.id===id);if(a)open(a,calendarId);}),eventBus.on('category:created',({id})=>{const d=store.getState().ui.dialog;if(d?.kind==='activity'){form.elements.category.innerHTML=categoryOptions();store.dispatch(actions.patchDialog({category:id}));panel.show();}})];
   unsubscribe=store.subscribe(s=>s.ui.dialog,sync,{immediate:true});
  },
  destroy(){controller?.abort();unsubscribe?.();off.forEach(fn=>fn());panel?.destroy()}
 };
}
