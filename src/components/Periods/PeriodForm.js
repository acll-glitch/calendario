import {actions} from '../../state/actions.js';
import {studyLevels} from '../../domain/calendarScope.js';
import {monthAfter,monthCount,validatePeriodDefinition} from '../../domain/periodDefinitions.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';
import {escapeHtml as esc} from '../../utils/dom.js';
import {createDockablePanel} from '../shared/DockablePanel.js';

const levels=Object.entries(studyLevels).map(([id,o])=>`<option value="${id}">${esc(o.name)}</option>`).join('');
const field=(label,name,value,extra='')=>`<label class="form-label" for="period-${name}">${label}</label><input class="form-control mb-3" id="period-${name}" name="${name}" value="${esc(value||'')}" ${extra} required>`;
/** Periodo = meses elegidos. Calendario = exactamente 12 meses. Ninguno inventa clases o pagos. */
export function createPeriodForm({element,store,eventBus,calendarService,Offcanvas,periodRepository,panelFactory=createDockablePanel}){
 let panel,controller,off=[];
 const open=mode=>{
  const s=store.getState();if(isReadOnlyScope(s.ui))return;
  const now=`${s.ui.year}-${String(s.ui.visibleMonth==='all'?3:Number(s.ui.visibleMonth)+1).padStart(2,'0')}`;
  const form=mode==='period'?{id:`${s.ui.year+1}-I`,title:`Periodo ${s.ui.year+1}-I`,studyLevel:s.ui.studyLevel,startMonth:now,endMonth:monthAfter(now,4)}:
    {title:`Calendario ${s.ui.year}`,group:'Institucional',studyLevel:s.ui.studyLevel,startMonth:`${s.ui.year}-01`,format:'natural',endMonth:`${s.ui.year}-12`,periodId:s.ui.selectedPeriods[0]||''};
  store.dispatch(actions.openDialog({kind:mode==='period'?'period-create':'calendar-create',form}));
 };
 function show(){
  const s=store.getState(),dialog=s.ui.dialog;
  if(!['period-create','calendar-create','period-extend','calendar-extend'].includes(dialog?.kind)){panel.hide();return;}
  const kind=dialog.kind,period=kind==='period-extend'?s.periodDefinitions.find(p=>p.id===dialog.form.id):null;
  const calendar=kind==='calendar-extend'?s.calendars.find(c=>c.id===dialog.form.id):null;
  if(kind==='period-extend'&&!period||kind==='calendar-extend'&&!calendar)return;
  const f=dialog.form;
  panel.setTitle(kind==='period-create'?'Crear periodo':kind==='period-extend'?'Ampliar periodo':kind==='calendar-extend'?'Ampliar calendario':'Crear calendario');
  let fields='';
  if(kind==='period-create')fields=`<p class="small text-secondary">Define un intervalo por meses. Las actividades se vinculan al periodo mediante su código, no por el mes de su fecha.</p>
   ${field('Código único (ej. 2027-I)','id',f.id,'maxlength="24" pattern="20[0-9]{2}-(I|II|III|IV|V|[A-Z][A-Za-z0-9_-]*)"')}
   ${field('Nombre del periodo','title',f.title,'maxlength="120"')}
   <label class="form-label">Nivel</label><select class="form-select mb-3" name="studyLevel">${levels}</select>
   ${field('Mes inicial','startMonth',f.startMonth,'type="month"')}${field('Mes final','endMonth',f.endMonth,'type="month"')}`;
  else if(kind==='period-extend')fields=`<p><strong>${esc(period.title)}</strong></p><p class="small text-secondary">Inicio: ${esc(period.startMonth)} · Fin actual: ${esc(period.endMonth)}. Solo se amplía el límite de meses; ninguna actividad cambia de fecha o periodo.</p>${field('Nuevo último mes','endMonth',monthAfter(period.endMonth,1),'type="month"')}`;
  else if(kind==='calendar-extend')fields=`<p class="small text-secondary"><strong>${esc(calendar.title)}</strong> · Hasta ${esc(calendar.endMonth)}.</p>${field('Nuevo último mes','endMonth',monthAfter(calendar.endMonth,1),'type="month"')}<p class="v9-form-note">Ampliar el rango no cambia las fechas de las actividades.</p>`;
  else fields=`<p class="v9-form-intro">Elige cómo se organizarán los meses del calendario.</p>
   ${field('Nombre del calendario','title',f.title,'maxlength="120"')}${field('Grupo','group',f.group,'maxlength="120"')}
   <label class="form-label">Nivel</label><select class="form-select mb-3" name="studyLevel">${levels}</select>
   <label class="form-label">Formato</label><select class="form-select mb-3" name="format"><option value="natural">Año natural (enero a diciembre)</option><option value="personalizado">12 meses desde el mes elegido</option><option value="intervalo">Intervalo personalizado (mes inicial y final)</option></select>
   <div data-calendar-month-start>${field('Mes inicial','startMonth',f.startMonth,'type="month"')}</div>
   <div data-calendar-month-end>${field('Mes final','endMonth',f.endMonth||monthAfter(f.startMonth,11),'type="month"')}</div>
   <label class="form-label">Vincular a periodo (opcional)</label><select class="form-select mb-3" name="periodId"><option value="">Sin vinculación inicial</option>${[...new Set([...s.ui.selectedPeriods,...s.periodDefinitions.filter(d=>d.studyLevel===s.ui.studyLevel).map(d=>d.id)])].map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join('')}</select>
   <p class="v9-form-note"><strong>Puedes ampliar los meses más adelante.</strong> No necesitas crear otro calendario si deseas extender su intervalo.</p>`;
  panel.body().innerHTML=`<form data-temporal-form>${fields}<div class="alert alert-danger small" data-temporal-error role="alert" hidden></div><button type="submit" class="btn btn-success w-100">${kind==='period-extend'?'Ampliar periodo':kind==='calendar-extend'?'Ampliar calendario':kind==='period-create'?'Guardar periodo':'Crear calendario'}</button></form>`;
  const form=panel.body().querySelector('form');for(const name of ['studyLevel','format','periodId'])if(form.elements[name])form.elements[name].value=f[name]||form.elements[name].value;
  if(kind==='calendar-create'){
   const syncCalendarFormat=()=>{
    const custom=form.elements.format.value;
    const start=form.querySelector('[data-calendar-month-start]');
    const end=form.querySelector('[data-calendar-month-end]');
    const endInput=form.elements.endMonth;
    end.hidden=custom!=='intervalo';endInput.disabled=custom!=='intervalo';
    start.querySelector('label').textContent=custom==='natural'?'Año de referencia':'Primer mes';
    if(custom==='natural')form.elements.startMonth.setAttribute('aria-description','Se usará enero del año elegido');
    else form.elements.startMonth.removeAttribute('aria-description');
   };
   form.elements.format.addEventListener('change',syncCalendarFormat);
   syncCalendarFormat();
  }
  panel.show();
 }
 return {
  mount(){panel=panelFactory({element,store,Offcanvas,id:'period',title:'Periodos y calendarios',onHidden:()=>{if(['period-create','calendar-create','period-extend','calendar-extend'].includes(store.getState().ui.dialog?.kind))store.dispatch(actions.closeDialog());}});panel.mount();controller=new AbortController();
   panel.body().addEventListener('submit',e=>{
    const form=e.target.closest('[data-temporal-form]');if(!form)return;e.preventDefault();
    const s=store.getState();if(isReadOnlyScope(s.ui))return;
    const d=s.ui.dialog,data=Object.fromEntries(new FormData(form).entries());
    try{
     if(d.kind==='period-create'){
      const next={id:data.id.trim().toUpperCase(),title:data.title.trim(),studyLevel:data.studyLevel,startMonth:data.startMonth,endMonth:data.endMonth};
      validatePeriodDefinition(next,s.periodDefinitions);
      store.dispatch(actions.addPeriodDefinition(next));
      store.dispatch(actions.setStudyLevel(next.studyLevel));
      store.dispatch(actions.selectPeriods([next.id]));
     }else if(d.kind==='period-extend'){
      const original=s.periodDefinitions.find(p=>p.id===d.form.id);
      if(!original||monthCount(original.endMonth,data.endMonth)<2)throw Error('El nuevo mes debe ser posterior al último mes actual.');
      store.dispatch(actions.extendPeriod(original.id,data.endMonth));
     }else if(d.kind==='calendar-extend'){
      calendarService.extendCalendarMonths(d.form.id,data.endMonth);
     }else if(d.kind==='calendar-create'){
      calendarService.createAnnualCalendar({...data,periodIds:data.periodId?[data.periodId]:[],areaIds:s.ui.area==='todos'?[]:[s.ui.area]});
     }
     store.dispatch(actions.closeDialog());eventBus.emit('notify',{message:'Guardado en este navegador (demostración)'});
    }catch(error){const target=panel.body().querySelector('[data-temporal-error]');target.textContent=error.message;target.hidden=false;}
   },{signal:controller.signal});
   off.push(eventBus.on('period:new',()=>open('period')));
   off.push(eventBus.on('calendar:new',()=>open('calendar')));
   off.push(eventBus.on('calendar:extend',({id})=>{const c=store.getState().calendars.find(c=>c.id===id);if(!c||c.calendarType!=='custom'||isReadOnlyScope(store.getState().ui))return;store.dispatch(actions.openDialog({kind:'calendar-extend',form:{id}}));}));
   off.push(eventBus.on('period:extend',({id})=>{const p=store.getState().periodDefinitions.find(p=>p.id===id);if(!p||isReadOnlyScope(store.getState().ui))return;store.dispatch(actions.openDialog({kind:'period-extend',form:{id}}));}));
   off.push(store.subscribe(s=>s.ui.dialog,(dialog,previous)=>{
    const relevant=d=>['period-create','calendar-create','period-extend','calendar-extend'].includes(d?.kind);
    if(relevant(dialog)){if(dialog!==previous)show();}
    else if(relevant(previous))panel.hide();
   },{immediate:true}));
  },destroy(){controller?.abort();off.forEach(fn=>fn());panel?.destroy();}
 };
}
