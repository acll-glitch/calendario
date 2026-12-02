import {baseOptions,maskDate,parseDisplayDate,displayFromIso,dateFromIso,isoFromDate} from './datePickers.js';

export function readTimeRange(fromText,toText){
 const a=fromText.trim(),b=toText.trim();if(!a&&!b)return ['',''];
 const from=a?parseDisplayDate(a):parseDisplayDate(b),to=b?parseDisplayDate(b):from;
 if(!from||!to)throw Error('Fecha no válida');
 if(to<from)throw Error('Revisa el rango');
 return [from,to];
}
/** Año escrito (4 dígitos, 1900–2100). */
export function readYear(text){
 const value=String(text??'').trim();
 if(!/^\d{4}$/.test(value)||Number(value)<1900||Number(value)>2100)throw Error('Año no válido');
 return Number(value);
}
/** Texto del botón: lo que está aplicado, el rango o el año (ronda 11, institucional 7). */
export const timeRangeLabel=(from,to,year=new Date().getFullYear())=>from&&to?`${displayFromIso(from)} al ${displayFromIso(to)}`:String(year);

/** Decide si Aceptar cambia la consulta respecto a lo mostrado al abrir, incluido el calendario. */
export function changedTimeSelection(opened,next){return opened.tab!==next.tab||(next.tab==='year'?opened.year!==next.year:opened.from!==next.from||opened.to!==next.to);}
/** Filtrar por tiempo: desplegable con pestañas Año | Rango (ronda 11, institucional 6).
 * - Los calendarios se abren SOLO con el ícono de cada campo; en el campo se escribe con "/" automáticas.
 * - Año usa la vista de años de vanillajs-datepicker.
 * - Lo elegido es un borrador: se aplica solo con Aceptar o Enter; clic afuera o Escape lo descartan. */
export function createTimeDropdown({element,Datepicker,Dropdown,onApply,onApplyYear,isHoliday=()=>false,initialYear=new Date().getFullYear()}){
 const doc=element.ownerDocument,menu=element.querySelector('[data-time-menu]'),toggle=element.querySelector('[data-time-toggle]');
 const from=menu.querySelector('[data-range-from]'),to=menu.querySelector('[data-range-to]'),yearField=menu.querySelector('[data-year-field]'),warning=menu.querySelector('[data-range-invalid]');
 const tabs=[...menu.querySelectorAll('[data-time-tab]')],panes=[...menu.querySelectorAll('[data-time-pane]')];
 const controller=new AbortController(),signal=controller.signal;
 let confirmed={from:'',to:'',year:initialYear},span=null,draft={...confirmed},tab='year',painting=false,opened=null;
 const dropdown=Dropdown.getOrCreateInstance(toggle,{autoClose:'outside',popperConfig:{strategy:'fixed',modifiers:[{name:'preventOverflow',options:{padding:8}}]}});
 // Los selectores viven dentro del menú: así un clic en ellos no cuenta como "afuera" y no cierra el desplegable.
 const common={...baseOptions(isHoliday),container:menu,showOnClick:false,showOnFocus:false,autohide:true,todayButton:false,clearButton:false};
 // Cada calendario marca solo su fecha (sin tramo pintado entre Desde y Hasta).
 const pickers=[from,to].map(field=>new Datepicker(field,common));
 const yearPicker=new Datepicker(yearField,{...common,beforeShowDay:undefined,format:'yyyy',pickLevel:2,startView:2});
 const all=[...pickers,yearPicker];

 const hidePickers=()=>all.forEach(dp=>{if(dp.active)dp.hide();});
 function clearWarning(){warning.hidden=true;for(const field of [from,to,yearField])field.classList.remove('is-invalid');}
 function showWarning(message,field){warning.textContent=message;warning.hidden=false;field.classList.add('is-invalid');}
 function paint(){
  painting=true;
  try{pickers[0].setDate(dateFromIso(draft.from)??{clear:true});pickers[1].setDate(dateFromIso(draft.to)??{clear:true});yearPicker.setDate(new Date(draft.year,0,1));}
  finally{painting=false;}
  from.value=displayFromIso(draft.from);to.value=displayFromIso(draft.to);yearField.value=String(draft.year);
 }
 function setTab(name){
  tab=name;hidePickers();clearWarning();
  for(const button of tabs){const on=button.dataset.timeTab===name;button.classList.toggle('active',on);button.setAttribute('aria-selected',String(on));}
  for(const pane of panes)pane.hidden=pane.dataset.timePane!==name;
 }
 function label(){
  const shown=confirmed.from?confirmed:span||confirmed; // sin rango aplicado: las fechas del calendario elegido
  const text=timeRangeLabel(shown.from,shown.to,confirmed.year);
  toggle.querySelector('[data-time-label]').textContent=text;
  toggle.setAttribute('aria-label',`Filtrar por tiempo: ${text}`);toggle.title='Filtrar por tiempo';
  toggle.classList.toggle('active',!!confirmed.from);
 }
 function restore(){draft=confirmed.from||!span?{...confirmed}:{...confirmed,from:span.from,to:span.to};paint();setTab(draft.from?'range':'year');opened={...draft,tab};}
 function accept(){
  try{
   const next=tab==='year'?{tab,year:readYear(yearField.value)}:{tab,...Object.fromEntries(readTimeRange(from.value,to.value).map((value,i)=>[i?'to':'from',value]))};
   // Ronda 21: aceptar sin cambios solo cierra; reemplaza aplicar siempre al calendario precargado.
   if(changedTimeSelection(opened,next)){
    if(tab==='year'){confirmed={from:'',to:'',year:next.year};span=null;label();onApplyYear(next.year);}
    else{confirmed={...confirmed,from:next.from,to:next.to};span=null;label();onApply(next.from,next.to);}
   }
   dropdown.hide();
  }catch(error){showWarning(error.message,tab==='year'?yearField:(!parseDisplayDate(from.value)?from:to));}
 }

 // Rango: escribir con "/" automáticas; el borrador sigue a lo escrito.
 for(const [index,field] of [from,to].entries()){
  const key=index?'to':'from';
  field.addEventListener('focus',()=>setTimeout(()=>field.select()),{signal});
  field.addEventListener('beforeinput',event=>{if(event.inputType==='insertText'&&field.value.length>=10&&field.selectionStart===field.selectionEnd)field.value='';},{signal});
  // Lo escrito se le pasa también a la librería; si no, al salir del campo ella lo redibuja con su fecha vieja (vacía).
  const quiet=iso=>{painting=true;try{pickers[index].setDate(dateFromIso(iso));}finally{painting=false;}};
  field.addEventListener('input',event=>{clearWarning();if(!event.inputType?.startsWith('delete')&&field.selectionStart===field.value.length)field.value=maskDate(field.value);draft[key]=parseDisplayDate(field.value)||'';},{signal});
  field.addEventListener('blur',()=>{const iso=parseDisplayDate(field.value);if(iso){draft[key]=iso;quiet(iso);field.value=displayFromIso(iso);}},{capture:true,signal});
  field.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();accept();}},{capture:true,signal});
  pickers[index].element.addEventListener('changeDate',()=>{
   if(painting)return;const iso=isoFromDate(pickers[index].getDate());if(!iso)return;
   clearWarning();draft[key]=iso;paint(); // la otra fecha no cambia sola; el orden se revisa al Aceptar
  },{signal});
 }
 // Año: solo dígitos; el selector de años lo completa.
 yearField.addEventListener('focus',()=>setTimeout(()=>yearField.select()),{signal});
 yearField.addEventListener('input',()=>{clearWarning();yearField.value=yearField.value.replace(/\D/g,'').slice(0,4);if(/^\d{4}$/.test(yearField.value))draft.year=Number(yearField.value);},{signal});
 yearField.addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();accept();}},{capture:true,signal});
 yearPicker.element.addEventListener('changeDate',()=>{if(painting)return;const date=yearPicker.getDate();if(!date)return;clearWarning();draft.year=date.getFullYear();yearField.value=String(draft.year);},{signal});

 // El calendario se abre SOLO con el ícono.
 const open=dp=>{if(dp.active){dp.hide();return;}hidePickers();dp.show();};
 // Un campo vacío abre en el mes de la otra fecha (ej. "Hasta" abre en el mes de "Desde"), no en el mes actual.
 menu.querySelectorAll('[data-range-open]').forEach(button=>button.addEventListener('click',()=>{
  const index=Number(button.dataset.rangeOpen),own=index?draft.to:draft.from,other=index?draft.from:draft.to;
  if(!own&&other)pickers[index].setOptions({defaultViewDate:dateFromIso(other)});
  open(pickers[index]);
 },{signal}));
 menu.querySelector('[data-year-open]').addEventListener('click',()=>open(yearPicker),{signal});
 tabs.forEach(button=>button.addEventListener('click',()=>setTab(button.dataset.timeTab),{signal}));
 menu.querySelector('[data-range-clear]').addEventListener('click',()=>{draft={...draft,from:'',to:''};clearWarning();paint();},{signal});
 menu.querySelector('[data-time-today]').addEventListener('click',()=>{
  const now=new Date();clearWarning();
  if(tab==='year')draft.year=now.getFullYear();else draft={...draft,from:isoFromDate(now),to:isoFromDate(now)};
  paint();
 },{signal});
 menu.querySelector('[data-time-accept]').addEventListener('click',accept,{signal});
 toggle.addEventListener('show.bs.dropdown',restore,{signal});
 toggle.addEventListener('hidden.bs.dropdown',()=>{hidePickers();restore();},{signal});
 // Escape: primero cierra el calendario abierto; si no hay ninguno, cierra el desplegable.
 // Va en window (captura): Bootstrap escucha Escape en la captura del documento y, si no, cerraría todo antes.
 doc.defaultView.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||!menu.classList.contains('show'))return;
  event.preventDefault();event.stopImmediatePropagation();
  if(all.some(dp=>dp.active)){hidePickers();return;}
  dropdown.hide();toggle.focus({preventScroll:true});
 },{capture:true,signal});
 restore();label();
 return {
  /** Lo aplicado viene del Store (deshacer, cambiar de consulta, recargar). */
  sync(a='',b='',year=confirmed.year,calendarSpan=null){
   const same=a===confirmed.from&&b===confirmed.to&&year===confirmed.year&&calendarSpan?.from===span?.from&&calendarSpan?.to===span?.to;if(same)return;
   confirmed={from:a,to:b,year};span=calendarSpan;label();if(!menu.classList.contains('show'))restore();
  },
  destroy(){controller.abort();all.forEach(dp=>dp.destroy());dropdown.dispose();}
 };
}
