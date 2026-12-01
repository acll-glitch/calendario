import {actions} from '../../state/actions.js';
import {periodsForLevel,studyLevels} from '../../domain/calendarScope.js';
import {sameItems} from '../../state/selectors.js';
import {escapeHtml as html} from '../../utils/dom.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';

const firstMonth={I:2,II:7,III:9};

/** Selección por nivel y por periodos; el Store selecciona los calendarios asociados. */
export function createPeriodSelector({element,store,eventBus}){
 let unsubscribe,controller;
 function render(){
  const s=store.getState(),level=s.ui.studyLevel,available=periodsForLevel(s.calendars,level,s.ui.area,s.periodDefinitions);
  const active=s.ui.selectedPeriods.filter(p=>available.includes(p));
  element.innerHTML=`
   <div class="isur-period-top"><div><b>Periodos académicos</b><small>Selecciona el nivel y sus periodos</small></div><span class="isur-period-count">${active.length} seleccionados</span></div>
   <div class="isur-level-options" role="group" aria-label="Nivel o tipo de proceso">${Object.entries(studyLevels).map(([id,item])=>
     `<button type="button" data-study-level="${id}" class="${level===id?'active':''}" aria-pressed="${level===id}" title="${html(item.hint)}">${html(item.name)}</button>`).join('')}</div>
   <div class="isur-period-options" role="group" aria-label="Periodos disponibles">${available.map(p=>{
     const definition=s.periodDefinitions.find(d=>d.id===p);
     return `<div class="v8-period-line"><label class="isur-period-choice ${active.includes(p)?'active':''}"><input type="checkbox" data-period="${html(p)}" ${active.includes(p)?'checked':''}><span>${html(p)}</span>${definition?`<small class="isur-period-months">${html(definition.startMonth)} → ${html(definition.endMonth)}</small>`:''}</label>${definition&&!isReadOnlyScope(s.ui)?`<button class="v8-extend-period" data-extend-period="${html(p)}" type="button" title="Ampliar los meses del periodo">＋ Meses</button>`:''}</div>`;
   }).join('')||'<p class="isur-period-no-data">Todavía no existen calendarios confirmados para este nivel.</p>'}</div>
   ${available.length?'<div class="isur-period-shortcuts"><button type="button" data-periods-command="all">Seleccionar todos</button><button type="button" data-periods-command="none">Limpiar</button></div>':''}
   <p class="isur-period-disclaimer">${level==='posgrado'?'Incluye los calendarios PES (Examen de Suficiencia Profesional para Egresado), clasificados como Posgrado por indicación recibida.':'Los calendarios del nivel se seleccionan automáticamente al marcar sus periodos.'} El tercer periodo y las demás reglas siguen pendientes de validación.</p>`;
 }
 return {
  mount(){
   controller=new AbortController();
   element.addEventListener('click',e=>{
    const extend=e.target.closest('[data-extend-period]')?.dataset.extendPeriod;if(extend&&!isReadOnlyScope(store.getState().ui)){eventBus.emit('period:extend',{id:extend});return;}
    const level=e.target.closest('[data-study-level]')?.dataset.studyLevel;
    if(level){store.dispatch(actions.setStudyLevel(level));return;}
    const command=e.target.closest('[data-periods-command]')?.dataset.periodsCommand;
    if(command){
     const s=store.getState(),periods=periodsForLevel(s.calendars,s.ui.studyLevel,s.ui.area,s.periodDefinitions);
     store.dispatch(actions.selectPeriods(command==='all'?periods:[]));
    }
   },{signal:controller.signal});
   element.addEventListener('change',e=>{
    const period=e.target.closest('[data-period]')?.dataset.period;
    if(!period)return;
    store.dispatch(actions.togglePeriod(period));
    const ui=store.getState().ui;
    if(ui.selectedPeriods.length===1){
      const selected=ui.selectedPeriods[0],month=firstMonth[selected.split('-').pop()]??2;
      if(ui.year!==Number(selected.slice(0,4)))store.dispatch(actions.setYear(Number(selected.slice(0,4))));
      if(ui.view==='gantt'&&['month','weeks'].includes(ui.ganttScale))store.dispatch(actions.setVisibleMonth(month));
    }
   },{signal:controller.signal});
   unsubscribe=store.subscribe(s=>[s.calendars,s.periodDefinitions,s.ui.selectedPeriods,s.ui.studyLevel,s.ui.area],render,{equals:sameItems,immediate:true});
  },
  destroy(){unsubscribe?.();controller?.abort();element.replaceChildren()}
 };
}
