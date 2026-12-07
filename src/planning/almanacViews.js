import {escapeHtml as esc} from '../utils/dom.js';
import {monthNames,formatDate} from '../utils/dates.js';
import {holidayTypes,holidayRecurrences,variableRangeLabel,fixedRangeLabel} from './nonWorkingDays.js';
import {holidayRangeLabel} from './holidayRanges.js';

const options=(entries,value)=>entries.map(([id,label])=>`<option value="${esc(id)}" ${id===value?'selected':''}>${esc(label)}</option>`).join('');
const monthDayFields=(name,label,required=false)=>`<fieldset class="border-0 p-0 m-0"><legend class="form-label fs-6">${label}</legend><div class="row g-2"><label class="col form-label">Mes<select class="form-select" name="${name}Mes" aria-label="Mes de ${label}" ${required?'required':''}>${options([['','Mes'],...monthNames.map((month,i)=>[String(i+1).padStart(2,'0'),month])],'')}</select></label><label class="col form-label">Día<select class="form-select" name="${name}Dia" aria-label="Día de ${label}" ${required?'required':''}>${options([['','Día'],...Array.from({length:31},(_,i)=>[String(i+1).padStart(2,'0'),String(i+1)])],'')}</select></label></div></fieldset>`;
export const nonWorkingTiles=[
 {id:'feriado',icon:'calendar-event',description:'Día de descanso por celebración.'},
 {id:'suspension',icon:'pause-circle',description:'Interrupción temporal de actividades.'},
 {id:'receso',icon:'cup-hot',description:'Pausa programada de actividades.'},
];
/** Los tres mosaicos (Feriado / Suspensión / Receso): en el prototipo AppStudio van en su propia capa. */
export function almanacTilesMarkup(){
 return `<div class="planning-holiday-tiles">${nonWorkingTiles.map(tile=>`<button type="button" class="planning-activity-tile" data-holiday-type-tile="${tile.id}" aria-haspopup="dialog"><i class="bi bi-${tile.icon}" aria-hidden="true"></i><span class="planning-tile-title">${holidayTypes[tile.id]}</span><span data-tile-summary>${tile.description}</span></button>`).join('')}</div>`;
}
export function almanacContent(){
 return `<h3 class="planning-almanac-heading mt-0">Agregar día no laborable</h3>${almanacTilesMarkup()}<h3 class="planning-almanac-heading">Días no laborables</h3><div class="planning-almanac-list" data-almanac-list></div>`;
}
const typeBadges={feriado:'bg-danger-subtle text-danger-emphasis',suspension:'bg-warning-subtle text-warning-emphasis',receso:'bg-info-subtle text-info-emphasis'};
const keyOf=text=>String(text).trim().toLowerCase();
/** R43.2: dos líneas por fila (nombre con insignias; fechas debajo) y tacho sin borde. El tipo no se repite si el nombre ya lo dice («Feriado»). */
export function almanacListMarkup(records,{editable=true}={}){
 return records.map(record=>{
  const type=holidayTypes[record.tipo]||'Feriado',variable=record.recurrencia==='variable';
  const badges=(keyOf(record.nombre)===keyOf(type)?'':`<span class="badge rounded-pill ${typeBadges[record.tipo]||typeBadges.feriado}">${esc(type)}</span>`)+(record.recurrencia==='fija'?'<span class="badge rounded-pill text-bg-light border">Cada año</span>':'')+(variable?'<span class="badge rounded-pill text-bg-light border">Fecha variable</span>':'');
  const dates=record.recurrencia==='fija'?fixedRangeLabel(record.desde,record.hasta):variable?'':holidayRangeLabel(record.desde||record.fecha,record.hasta||record.fecha);
  const years=variable?`<ul class="list-unstyled small text-body-secondary mb-0">${record.fechas.map(range=>`<li class="d-flex align-items-center gap-1">${range.desde.slice(0,4)}: ${esc(variableRangeLabel(range))}${editable?`<button type="button" class="btn btn-link btn-sm link-danger p-0 ms-auto small" data-remove-holiday-year="${range.desde.slice(0,4)}" data-holiday-id="${esc(record.id)}" aria-label="Quitar fecha de ${range.desde.slice(0,4)}">Quitar fecha</button>`:''}</li>`).join('')}</ul>${editable?`<button type="button" class="btn btn-link btn-sm p-0 small" data-holiday-add-year="${esc(record.id)}"><i class="bi bi-calendar-plus" aria-hidden="true"></i> Fecha de otro año</button>`:''}`:'';
  return `<div class="d-flex align-items-center gap-2 border-bottom py-2" data-holiday-record="${esc(record.id)}"><div class="flex-grow-1 text-break"><div class="d-flex flex-wrap align-items-center gap-1"><span class="fw-semibold me-1">${esc(record.nombre)}</span>${badges}</div>${dates?`<div class="small text-body-secondary">${esc(dates)}</div>`:''}${years}</div>${editable?`<button type="button" class="btn btn-sm btn-link link-danger flex-shrink-0" data-remove-holiday="${esc(record.id)}">Quitar</button>`:''}</div>`;
 }).join('')||'<p class="small text-body-secondary">No hay días no laborables en el almanaque.</p>';
}
export function almanacFormContent(records,{type='feriado',editingId=null}={}){
 const editing=records.find(record=>record.id===editingId&&record.recurrencia==='variable'),tipo=editing?.tipo||type,recurrence=editing?.recurrencia||(tipo==='feriado'?'fija':'ninguna');
 return `<input type="hidden" name="tipo" data-holiday-type value="${esc(tipo)}">${editing?`<input type="hidden" data-almanac-id value="${esc(editing.id)}"><p class="planning-form-note">Fecha de otro año · ${esc(editing.nombre)}</p>`:''}<label class="planning-form-field"><span>Nombre</span><input class="form-control" name="nombre" required maxlength="120" value="${esc(editing?.nombre||'')}" ${editing?'readonly':''}></label><fieldset class="border-0 p-0 m-0" data-holiday-fixed-fields><legend class="form-label fs-6">Fechas</legend>${monthDayFields('desde','Desde',true)}${monthDayFields('hasta','Hasta (opcional)')}</fieldset><fieldset class="border-0 p-0 m-0" data-holiday-dated-fields><legend class="form-label fs-6">Fechas</legend><label class="planning-form-field"><span>Desde</span><input type="date" class="form-control" name="desde" required></label><label class="planning-form-field"><span>Hasta (opcional)</span><input type="date" class="form-control" name="hasta"></label></fieldset><label class="planning-form-field"><span>Recurrencia</span><select class="form-select" name="recurrencia" data-holiday-recurrence ${editing?'disabled':''}>${options(Object.entries(holidayRecurrences),recurrence)}</select></label><button type="submit" class="btn btn-primary">Agregar día no laborable</button>`;
}

export function almanacImpactMarkup(impact){
 const recess=impact.holiday.tipo==='receso';
 return `<p class="small">Las actividades se comparten: el cambio se verá en todos sus calendarios</p>${recess?'':`<label class="d-block"><input type="radio" name="pauseMode" value="skip" checked> Seguir sin cambios</label><label class="d-block mb-2"><input type="radio" name="pauseMode" value="reschedule"> Reprogramar</label>`}<ul class="list-group mb-2">${impact.affected.map(a=>`<li class="list-group-item py-2"><div class="d-flex align-items-start gap-2">${recess?'':`<input type="checkbox" class="form-check-input" name="pauseSelected" value="${esc(a.id)}" data-pause-selection checked hidden>`}<span class="flex-grow-1"><strong>${esc(a.title)}</strong><small class="d-block text-body-secondary">${esc(formatDate(a.start))} – ${esc(formatDate(a.end))}</small></span>${recess?`<select class="form-select form-select-sm w-auto" name="pauseDecision-${esc(a.id)}" aria-label="Acción para ${esc(a.title)}"><option value="reschedule">Reprogramar</option><option value="retire">Suspender</option></select>`:''}</div></li>`).join('')}</ul><button type="submit" class="btn btn-primary" data-pause-save>${recess?'Aplicar decisiones':'Seguir sin cambios'}</button>`;
}
