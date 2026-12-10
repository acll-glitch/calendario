import {viewHelpText} from './organization.js';
const rules=[
 ['[data-view-info]','info-circle',viewHelpText],
 ['[data-panel-access="filters"]','funnel','Filtros'],['[data-panel-access="activities"]','list-ul','Actividades'],
 ['[data-panel-access="calendar"]','calendar-plus','Crear calendario'],['[data-panel-access="almanac"]','calendar-event','Almanaque'],['[data-panel-access="history"]','clock-history','Historial'],
 ['[data-edit-current],[data-gantt-edit]','pencil','Editar actividad'],['[data-edit-calendar]','pencil','Editar calendario'],
 ['[data-panel-close]','x-lg','Cerrar panel'],['[data-dismiss-dialog]','x-lg','Cerrar'],
 ['[data-activity-panel-back]','arrow-left','Volver al formulario'],
 ['[data-filter-layer-back]','arrow-left','Volver'],
 ['[data-perspective-toggle]','eye','Mostrar perspectiva'],
 ['[data-tree-add-date]','calendar-plus','Agregar fecha'],['[data-tree-rename]','pencil-square','Renombrar'],['[data-tree-add-category]','plus-lg','Agregar actividad'],
 ['[data-delete-current]','trash','Retirar actividad'],['[data-retire-calendar]','trash','Retirar calendario'],
 ['[data-planning-command="area"]','plus-lg','Agregar área'],['[data-download-calendar]','download','Descargar .ics'],
 ['[data-nav-year="-1"]','chevron-left','Año anterior'],['[data-nav-year="1"]','chevron-right','Año siguiente'],
 ['[data-gantt-month="-1"]','chevron-left','Mes anterior'],['[data-gantt-month="1"]','chevron-right','Mes siguiente'],
 ['[data-remove-holiday]','trash','Quitar del almanaque'],['[data-remove-predecessor],[data-modal-remove]','x-lg','Quitar predecesora'],
];
/** Evita la caja y la letra forzadas de los accesos grandes en lápices y tachos. */
export function syncCompactAction(button,icon){
 if(!['pencil','pencil-square','trash'].includes(icon))return false;
 button.classList.remove?.('planning-icon-button','p-0');
 for(const name of ['btn','btn-sm','px-1','py-1','lh-1'])if(!button.classList.contains(name))button.classList.add(name);
 if(!button.hasAttribute('data-compact-icon'))button.setAttribute('data-compact-icon','');
 return true;
}
export function iconDescriptor(button){
 if(button.matches('[data-filter-layer-close],[data-row-menu-action]'))return null;
 if(button.matches('[data-area-create]'))return null;
 if(button.matches('[type="submit"],[data-accept-confirmation],[data-cancel-confirmation]'))return null;
 const active=button.getAttribute('aria-pressed')==='true';
 // Ronda 6 sustituye el resaltador con ✕ de la parte 36 por un botón con texto.
 if(button.matches('[data-clear-selection]')||button.matches('[data-clear-favorites]'))return null;
 if(button.matches('[data-perspective-toggle]'))return {icon:active?'eye-slash':'eye',label:active?'Ocultar perspectiva':'Mostrar perspectiva'};
 if(button.matches('[data-panel-pin]'))return {icon:active?'pin-angle-fill':'pin-angle',label:active?'Soltar panel':'Fijar panel'};
 if(button.matches('[data-important]'))return {icon:active?'star-fill':'star',label:active?'Quitar de favoritas':'Marcar como favorita'};
 if(button.matches('[data-highlight]'))return {icon:'highlighter',label:button.getAttribute('aria-label')||'Resaltar',tooltip:active?'Quitar resaltado':'Resaltar'};
 if(button.matches('[data-gantt-fullscreen]'))return {icon:active?'fullscreen-exit':'fullscreen',label:active?'Salir de pantalla completa':'Pantalla completa'};
 if(button.matches('[data-delete-current]')&&button.textContent.trim()==='Retirar de todos')return {icon:'trash',label:'Retirar de todos los calendarios'};
 if(button.matches('[data-modal-cancel]')&&(button.textContent.trim()==='Cerrar'||button.getAttribute('aria-label')==='Cerrar'))return {icon:'x-lg',label:'Cerrar'};
 const rule=rules.find(([selector])=>button.matches(selector));return rule?{icon:rule[1],label:rule[2]}:null;
}

export function workModeTooltip(button){
 const mode=button.getAttribute('data-planning-view');
 if(mode==='year')return 'Meses';
 if(mode==='gantt')return 'Presentación';
 return null;
}

/** Foco visible = llegó por teclado. Un navegador sin :focus-visible lo trata como teclado. */
const keyboardFocus=button=>{try{return button.matches(':focus-visible');}catch{return true;}};

/** Incluye paneles y ventanas que se trasladan fuera de #app; limpia avisos al repintar. */
export function createIconControls({root,Tooltip,Observer=root.ownerDocument.defaultView.MutationObserver}){
 const instances=new Map(),view=root.ownerDocument.defaultView;let observer,stopped=false;
 const selector=[...rules.flatMap(([rule])=>rule.split(',')),'[data-panel-pin]','[data-important]','[data-highlight]','[data-gantt-fullscreen]','[data-modal-cancel]','[data-planning-view]'].map(rule=>`button${rule}`).join(',');
 const tooltipLabel=button=>{const descriptor=iconDescriptor(button);return workModeTooltip(button)||descriptor?.tooltip||descriptor?.label;};
 const ignored='[data-day],[data-event-id],.tooltip';
 const visible=button=>root.contains(button)&&button.getClientRects().length&&!button.closest('[hidden]')&&root.ownerDocument.defaultView.getComputedStyle(button).visibility!=='hidden';
 function dispose(button){const entry=instances.get(button);if(entry){view.cancelAnimationFrame(entry.frame);entry.tooltip?.dispose();instances.delete(button);}}
 function collect(node,buttons){
  if(node.nodeType!==1||node.closest(ignored))return;
  if(node.matches(selector))buttons.add(node);
  node.querySelectorAll(selector).forEach(button=>{if(!button.closest(ignored))buttons.add(button);});
 }
 function sync(buttons){
  if(stopped)return;
  for(const button of buttons){
   if(!root.contains(button)){dispose(button);continue;}
   const modeLabel=workModeTooltip(button),descriptor=modeLabel?null:iconDescriptor(button);if(!modeLabel&&!descriptor){dispose(button);continue;}
   const label=modeLabel||descriptor.label;let changed=false;
   if(descriptor){
    const {icon,badge}=descriptor,markup=`<i class="bi bi-${icon}" aria-hidden="true"></i>${badge?`<i class="bi bi-${badge} planning-clear-badge position-absolute" aria-hidden="true"></i>`:''}`;
    changed=button.innerHTML!==markup;
    if(changed)button.innerHTML=markup;
    if(!syncCompactAction(button,icon)&&!button.classList.contains('planning-icon-button'))button.classList.add('planning-icon-button');
    if(badge&&!button.classList.contains('position-relative'))button.classList.add('position-relative');
    if(button.getAttribute('aria-label')!==label)button.setAttribute('aria-label',label);
   }
   if(button.getAttribute('title')!=='')button.setAttribute('title','');
   const current=instances.get(button);
   // Solo los avisos en uso necesitan medir visibilidad; pintar no crea instancias.
   if(current&&(changed||current.label!==tooltipLabel(button)||button.closest('[hidden]')||current.tooltip&&!visible(button)))dispose(button);
  }
 }
 function mutations(records){
  const buttons=new Set();
  for(const record of records){
   const target=record.target;
   if(target.nodeType!==1||target.closest(ignored))continue;
   if(record.type==='attributes'){
    // Ocultar o mostrar un panel no cambia sus iconos. Solo los avisos en uso
    // necesitan comprobar si su botón continúa visible.
    if(record.attributeName==='hidden'){for(const button of instances.keys())if(target.contains(button))buttons.add(button);}
    else if(target.matches(selector))buttons.add(target);
   }else{
    const button=target.closest('button');if(button?.matches(selector))buttons.add(button);
    for(const node of record.addedNodes)collect(node,buttons);
    for(const node of record.removedNodes)collect(node,buttons);
   }
  }
  sync(buttons);
 }
 function interaction(event,kind,enter){
  const button=event.target.closest?.('button');
  if(!button||!button.matches(selector)||button.closest(ignored)||!root.contains(button)||button.disabled)return;
  if(event.relatedTarget&&button.contains(event.relatedTarget))return;
  if(enter){
   if(button.hasAttribute('data-favorites-guide-anchor'))return;
   // R43.1: el foco que llega solo (al abrir una capa o tras un clic) no muestra el aviso; con Tab, sí.
   if(kind==='focus'&&!keyboardFocus(button))return;
   const current=instances.get(button);if(current){current[kind]=true;return;}
   sync([button]);const label=tooltipLabel(button);if(!label)return;
   const entry={label,hover:false,focus:false,tooltip:null,frame:null};entry[kind]=true;instances.set(button,entry);
   // Hover, foco y clic pueden llegar en la misma tarea. Medir el aviso en el
   // siguiente cuadro evita crearlo dos veces o justo antes de abrir una ventana.
   const show=()=>{
    if(instances.get(button)!==entry)return;
    if(button.disabled||!visible(button)){dispose(button);return;}
    if(button.closest('.offcanvas.showing,.offcanvas.hiding')){entry.frame=view.requestAnimationFrame(show);return;}
    entry.tooltip=new Tooltip(button,{title:entry.label,trigger:'manual',container:root.ownerDocument.body,animation:false});entry.tooltip.show();
   };
   entry.frame=view.requestAnimationFrame(show);
  }else{
   const entry=instances.get(button);if(!entry)return;entry[kind]=false;
   if(!entry.hover&&!entry.focus)dispose(button);
  }
 }
 const over=event=>interaction(event,'hover',true),out=event=>interaction(event,'hover',false),focus=event=>interaction(event,'focus',true),blur=event=>interaction(event,'focus',false);
 const hide=()=>{for(const button of [...instances.keys()])dispose(button);};
 const guideAnchor=event=>dispose(event.target.closest?.('button'));
 const events=[['mouseover',over],['mouseout',out],['focusin',focus],['focusout',blur],['click',hide,true],['hide.bs.offcanvas',hide],['planning:guide-anchor',guideAnchor]];
 return {
  mount(){const buttons=new Set();collect(root,buttons);sync(buttons);observer=new Observer(mutations);observer.observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed','aria-disabled','aria-label','title','hidden']});for(const [name,handler,capture] of events)root.addEventListener(name,handler,capture);},
  destroy(){stopped=true;observer?.disconnect();for(const [name,handler,capture] of events)root.removeEventListener(name,handler,capture);hide();},
 };
}
