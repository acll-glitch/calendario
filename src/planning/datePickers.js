/** Fechas con vanillajs-datepicker (la librería del portal), en toda la aplicación.
 * Comportamiento de la maqueta probada: español, dd/mm/aaaa, lunes primero, "/" automáticas, 1/ → 01/,
 * año de 2 dígitos → 20xx, "Fecha no válida", texto seleccionado al entrar, feriados en rojo y "hoy" con
 * contorno azul (los colores del tema están en appstudio-shell.css). El desplegable va en body para que
 * ningún panel ni capa lo recorte.
 * - Panel Tiempo: rango con Hoy · Cancelar · Aceptar; se aplica solo con Aceptar o Enter.
 * - Formularios: el valor queda en el campo al elegir o escribir (Hoy · Borrar); el campo original sigue
 *   con su name y en ISO (aaaa-mm-dd), así el envío y las validaciones no cambian. */

/** Arma dd/mm/aaaa mientras se escribe. Un día que empieza con 4–9 ya está completo (5 → 05/);
 * un mes que empieza con 2–9 también (4 → 04/). Una "/" tras un solo dígito lo completa con 0. */
export function maskDate(text=''){
 let d='',m='',a='',step=0;
 for(const c of String(text).replace(/[.\-\s]/g,'/')){
  if(c==='/'){
   if(step===0&&d){d=d.padStart(2,'0');step=1;}
   else if(step===1&&m){m=m.padStart(2,'0');step=2;}
   continue;
  }
  if(!/\d/.test(c))continue;
  if(step===0){d+=c;if(d.length===2||c>'3'){d=d.padStart(2,'0');step=1;}}
  else if(step===1){m+=c;if(m.length===2||c>'1'){m=m.padStart(2,'0');step=2;}}
  else if(a.length<4)a+=c;
 }
 return d+(step>=1?'/'+m:'')+(step>=2?'/'+a:'');
}
/** Lee dd/mm/aa o dd/mm/aaaa y devuelve la fecha ISO solo si existe (31/02 no existe). */
export function parseDisplayDate(text=''){
 const r=String(text).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);if(!r)return null;
 const d=Number(r[1]),m=Number(r[2]),a=r[3].length===2?2000+Number(r[3]):Number(r[3]);
 const f=new Date(Date.UTC(a,m-1,d));
 if(f.getUTCFullYear()!==a||f.getUTCMonth()!==m-1||f.getUTCDate()!==d)return null;
 return `${String(a).padStart(4,'0')}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}
export const isoFromDate=date=>date?`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`:'';
export const dateFromIso=iso=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(iso||''))return undefined;const [y,m,d]=iso.split('-').map(Number);return new Date(y,m-1,d);};
export const displayFromIso=iso=>/^\d{4}-\d{2}-\d{2}$/.test(iso||'')?iso.split('-').reverse().join('/'):'';
/** Sin rango aceptado (o al limpiarlo con ✕) se consulta el año actual completo. */
export const currentYearPatch=(now=new Date())=>({dateFrom:'',dateTo:'',year:now.getFullYear(),visibleMonth:'all',selectedDay:null});

// updateOnBlur:false: al salir del campo manda nuestra lectura (dd/mm/aa → 20aa), no la de la librería.
// orientation 'left': alineado con el borde izquierdo del campo (con 'auto' se salía por la izquierda de la pantalla).
const baseOptions=isHoliday=>({updateOnBlur:false,orientation:'left',language:'es',format:'dd/mm/yyyy',weekStart:1,container:document.body,buttonClass:'btn btn-sm',todayHighlight:true,
 beforeShowDay:date=>isHoliday(isoFromDate(date))?{classes:'feriado'}:{}});

/** Al abrirse, el desplegable queda completo dentro de la pantalla (4 px de margen). */
function keepInView(dp,signal){
 dp.element.addEventListener('show',()=>requestAnimationFrame(()=>{
  const picker=dp.picker.element,rect=picker.getBoundingClientRect(),max=window.innerWidth-rect.width-4;
  const shift=Math.min(Math.max(rect.left,4),Math.max(4,max))-rect.left;if(shift)picker.style.left=`${parseFloat(picker.style.left||'0')+shift}px`;
 }),{signal});
}
/** Escritura directa en un campo del selector. onComplete(iso) recibe cada fecha completa y válida. */
function typing(dp,{signal,clearInvalid,onComplete=()=>{}}){
 const field=dp.element;
 field.addEventListener('focus',()=>setTimeout(()=>field.select()),{signal});
 field.addEventListener('beforeinput',e=>{if(e.inputType==='insertText'&&field.value.length>=10&&field.selectionStart===field.selectionEnd)field.value='';},{signal});
 field.addEventListener('input',e=>{
  clearInvalid(field);
  if(e.inputType?.startsWith('delete')||field.selectionStart!==field.value.length){onComplete(parseDisplayDate(field.value)||'',field.value);return;}
  field.value=maskDate(field.value);
  const iso=field.value.length===10&&parseDisplayDate(field.value);if(iso)dp.setDate(dateFromIso(iso));
  onComplete(iso||'',field.value); // dd/mm/aa se completa al salir del campo o con Enter
 },{signal});
}

/** Panel Tiempo. onApply(desdeIso, hastaIso) se llama solo al aceptar o al limpiar. */
export function createDateRangeControl({element,DateRangePicker,onApply,isHoliday=()=>false}){
 const box=element.querySelector('[data-date-range]'),warning=element.querySelector('[data-range-invalid]');
 const range=new DateRangePicker(box,{...baseOptions(isHoliday),todayButton:true,todayButtonMode:1,clearButton:false});
 let confirmed=['',''],accepting=false;
 const controller=new AbortController(),signal=controller.signal;
 const clearInvalid=field=>{field.classList.remove('is-invalid');warning.hidden=true;};
 const restore=()=>{range.setDates(dateFromIso(confirmed[0])??{clear:true},dateFromIso(confirmed[1])??{clear:true});box.querySelectorAll('.is-invalid').forEach(clearInvalid);};
 const apply=values=>{confirmed=values;onApply(...values);};
 const accept=dp=>{accepting=true;apply(range.getDates().map(isoFromDate));dp.hide();accepting=false;};
 range.datepickers.forEach(dp=>{
  const field=dp.element;
  typing(dp,{signal,clearInvalid});keepInView(dp,signal);
  field.addEventListener('blur',()=>setTimeout(()=>{if(!accepting&&!box.contains(document.activeElement)&&!range.datepickers.some(x=>x.active))restore();}),{signal});
  field.addEventListener('keydown',e=>{
   if(e.key!=='Enter')return;e.preventDefault();e.stopImmediatePropagation();
   const iso=parseDisplayDate(field.value);if(!iso){field.classList.add('is-invalid');warning.hidden=false;return;}
   dp.setDate(dateFromIso(iso));accept(dp);
  },{capture:true,signal});
  const controls=dp.picker.element.querySelector('.datepicker-footer .datepicker-controls');
  controls.insertAdjacentHTML('beforeend','<button type="button" class="btn btn-sm btn-primary" data-aceptar>Aceptar</button>');
  controls.addEventListener('click',e=>{if(e.target.closest('[data-aceptar]'))accept(dp);if(e.target.closest('[data-cancelar]')){restore();dp.hide();}},{signal});
  field.addEventListener('hide',()=>setTimeout(()=>{if(!accepting&&!range.datepickers.some(x=>x.active))restore();}),{signal});
 });
 box.querySelector('[data-range-clear]').addEventListener('click',()=>{range.setDates({clear:true},{clear:true});apply(['','']);},{signal});
 return {
  /** Lo confirmado viene del Store (por ejemplo, al deshacer o al cambiar de consulta). */
  sync(from='',to=''){if(from===confirmed[0]&&to===confirmed[1])return;confirmed=[from,to];if(!range.datepickers.some(x=>x.active))restore();},
  destroy(){controller.abort();range.destroy();}
 };
}

/** R22 reemplaza el intercambio automático: la última fecha editada manda y ajusta solo su pareja. */
export function reconcileDatePair(start,end,changed){
 if(start&&end&&start>end)return changed==='start'?[start,start]:[end,end];
 return [start,end];
}
const RANGE_PAIRS=[['start','end'],['desde','hasta']];
/** R22: calendario y Almanaque mantienen dos selectores independientes, en lugar del rango que intercambiaba fechas.
 * Actividad conserva su rango anterior para Fecha única, Catálogo y avisos de fuera de rango.
 * Los selectores de día y mes sin año (recurrencia anual fija) no son type="date" y quedan como están. */
export function attachFormDatePickers(form,{Datepicker,DateRangePicker,isHoliday=()=>false}){
 const natives=[...form.querySelectorAll('input[type="date"]')];
 if(!natives.length||!Datepicker)return {refresh(){},destroy(){}};
 const controller=new AbortController(),signal=controller.signal,doc=form.ownerDocument,pickers=[],fields=new Map();
 const fire=hidden=>{hidden.dispatchEvent(new Event('input',{bubbles:true}));hidden.dispatchEvent(new Event('change',{bubbles:true}));};
 const setHidden=(hidden,iso)=>{if(hidden.value===iso)return;hidden.value=iso;fire(hidden);};
 const clearInvalid=field=>{field.classList.remove('is-invalid');field.setCustomValidity('');};
 for(const hidden of natives){
  const text=doc.createElement('input');
  Object.assign(text,{type:'text',className:hidden.className||'form-control',placeholder:'dd/mm/aaaa',autocomplete:'off',inputMode:'numeric',maxLength:10,required:hidden.required,value:displayFromIso(hidden.value)});
  text.dataset.dateFor=hidden.name;
  hidden.type='hidden';hidden.removeAttribute('required');
  hidden.before(text);
  const note=doc.createElement('div');note.className='invalid-feedback';note.textContent='Fecha no válida';text.after(note);
  fields.set(hidden.name,{hidden,text});
 }
 const wire=(dp,hidden,onDate=iso=>setHidden(hidden,iso))=>{
  dp.element.addEventListener('changeDate',()=>onDate(isoFromDate(dp.getDate())||''),{signal});
  keepInView(dp,signal);
  typing(dp,{signal,clearInvalid,onComplete:(iso,text)=>{if(iso||!text)onDate(iso);}});
  // Lo escrito se confirma ANTES que la librería reaccione (captura): si no, ella reescribe su fecha anterior.
  const commit=()=>{const value=dp.element.value.trim(),iso=parseDisplayDate(value);if(iso){if(isoFromDate(dp.getDate())!==iso)dp.setDate(dateFromIso(iso));onDate(iso);}else if(!value)onDate('');if(value&&!iso){dp.element.classList.add('is-invalid');dp.element.setCustomValidity('Fecha no válida');}};
  dp.element.addEventListener('blur',commit,{capture:true,signal});
  dp.element.addEventListener('keydown',e=>{if(e.key==='Tab')commit();},{capture:true,signal});
  // Enter confirma la fecha escrita y no envía el formulario desde el campo de fecha.
  dp.element.addEventListener('keydown',e=>{
   if(e.key!=='Enter')return;e.preventDefault();e.stopImmediatePropagation();
   const value=dp.element.value.trim(),iso=parseDisplayDate(value);
   if(value&&!iso){dp.element.classList.add('is-invalid');dp.element.setCustomValidity('Fecha no válida');return;}
   if(iso){dp.setDate(dateFromIso(iso));onDate(iso);}dp.hide();
  },{capture:true,signal});
 };
 const options={...baseOptions(isHoliday),todayButton:true,todayButtonMode:1,clearButton:true};
 const used=new Set();
 for(const [a,b] of RANGE_PAIRS){
  const first=fields.get(a),second=fields.get(b);if(!first||!second)continue;
  if(!form.querySelector('[data-single-date]')){
   // R22: calendario/almanaque usan dos Datepicker independientes; actividad conserva su rango anterior.
   const pair=[first,second],dps=pair.map(field=>new Datepicker(field.text,options));let syncing=false;
   const apply=(index,iso)=>{
    if(syncing)return;syncing=true;
    try{
     const values=pair.map(field=>field.hidden.value);values[index]=iso;
     const next=reconcileDatePair(...values,index===0?'start':'end'),changed=[];
     pair.forEach((field,i)=>{
      if(field.hidden.value!==next[i])changed.push(field.hidden);
      field.hidden.value=next[i];
      // No completar un texto parcial del campo editado; el otro siempre refleja su ISO.
      if(i!==index||iso){field.text.value=displayFromIso(next[i]);clearInvalid(field.text);}
      if(isoFromDate(dps[i].getDate())!==next[i])dps[i].setDate(dateFromIso(next[i])??{clear:true});
     });
     changed.forEach(fire); // ambos ISO y ambos textos ya coinciden al avisar al formulario.
    }finally{syncing=false;}
   };
   dps.forEach((dp,i)=>{wire(dp,pair[i].hidden,iso=>apply(i,iso));pickers.push({picker:dp,parts:[[dp,pair[i]]]});});
   used.add(a);used.add(b);continue;
  }
  if(!DateRangePicker)continue;
  const range=new DateRangePicker(form,{...options,inputs:[first.text,second.text]});
  range.datepickers.forEach((dp,i)=>wire(dp,[first,second][i].hidden));
  pickers.push({picker:range,parts:[[range.datepickers[0],first],[range.datepickers[1],second]]});used.add(a);used.add(b);
 }
 for(const [name,field] of fields){if(used.has(name))continue;const dp=new Datepicker(field.text,options);wire(dp,field.hidden);pickers.push({picker:dp,parts:[[dp,field]]});}
 return {
  /** El formulario cambió un valor oculto por su cuenta (por ejemplo, "Fecha única"): se refleja en el campo visible. */
  refresh(){for(const {parts} of pickers)for(const [dp,{hidden,text}] of parts){if(parseDisplayDate(text.value)===hidden.value||(!hidden.value&&!text.value))continue;text.value=displayFromIso(hidden.value);clearInvalid(text);dp.setDate(dateFromIso(hidden.value)??{clear:true});}},
  destroy(){controller.abort();pickers.forEach(({picker})=>picker.destroy());pickers.length=0;}
 };
}

export {baseOptions};
