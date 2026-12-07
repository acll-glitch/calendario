import {canManageInstitution,canViewAdminPanels,canOpenPlanningPanel} from './permissions.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {resetConfirmationMarkup,resetLayout} from './resetConfirmation.js';

/** Íconos de Bootstrap Icons de cada panel (el maquetado usa el mismo glifo en data-icono). */
export const studioPanelIcons=Object.freeze({tiempo:'calendar-week',calendario:'calendar3','filtro-categorias':'funnel',organizacion:'diagram-3',colisiones:'exclamation-triangle',actividades:'list-ul',historial:'clock-history',almanaque:'calendar-event',categorias:'tags','mi-calendario':'star'});
const zoneLabels={left:'Izquierda',right:'Derecha',bottom:'Abajo',top:'Arriba',floating:'Flotante'};
export const THEME_KEY='isur:calendario:tema',MENU_KEY='isur:calendario:menu-lateral';

/** ＋ Nuevo = solo crear, y solo para administración. */
export function newMenuModel(role,{page='admin',user={rank:'administrador-general'}}={}){
 if(role!=='administrativo'||!canViewAdminPanels(user))return [];
 return [{title:'Crear',items:[
  {label:'Actividad',icon:'plus-lg',attrs:{'data-planning-command':'activity','data-create-panel':'actividades'}},
  ...(canViewAdminPanels(user)?[{label:'Calendario',icon:'calendar-plus',attrs:{'data-planning-command':'calendar','data-create-panel':'calendario'}}]:[]),
  ...(page==='public'?[]:[{label:'Marca',icon:'flag',attrs:{'data-planning-command':'annotation-mark'}},{label:'Nota',icon:'sticky',attrs:{'data-planning-command':'annotation-note'}}]),
  ...(canManageInstitution(user)?[{label:'Día no laborable',icon:'calendar-x',attrs:{'data-planning-command':'almanac-tiles','data-create-panel':'almanaque'}}]:[])
 ]}];
}
/** Paneles = ver y ordenar, agrupados por función (no por zona). */
export function panelsMenuModel(panels,role,user={rank:'administrador-general'}){
 const byId=new Map(panels.map(panel=>[panel.id,panel]));
 const groups=[
  {title:'Filtros',ids:['calendario','filtro-categorias',...(role==='administrativo'?['organizacion']:[])]},
  {title:'Actividades',ids:['actividades',...(role==='alumno'?['mi-calendario']:[]),...(role==='administrativo'?['colisiones']:[])]},
  ...(role==='administrativo'?[{title:'Administración',ids:['almanaque','categorias','historial']}]:[])
 ];
 return groups.map(group=>({title:group.title,items:group.ids.filter(id=>byId.has(id)&&canOpenPlanningPanel(user,id)).map(id=>{const panel=byId.get(id);return {id,label:panel.titulo,icon:studioPanelIcons[id]||'window',open:panel.abierto,zone:!panel.abierto?'':panel.autoOcultar?'Oculto':zoneLabels[panel.zona]||''};})})).filter(group=>group.items.length);
}

/** Lado de pantalla de un panel: por su posición real si se ve; si no, por su zona en AppStudio. */
function dockSide(element){
 const flyout=element?.closest?.('.as-flyout-left,.as-flyout-right');
 if(flyout)return flyout.classList.contains('as-flyout-left')?'left':'right';
 const zone=element?.closest?.('[data-drop-zona]')?.dataset.dropZona;
 return zone==='left'||zone==='right'?zone:null;
}
export function panelSide(studio,panelId,fallback='right'){
 const section=studio?.root.querySelector(`[data-as="app-studio-panel"][data-id="${CSS.escape(panelId)}"]`);
 const side=dockSide(section);if(side)return side;
 const rect=section&&!section.closest('[hidden],.as-parking')?section.getBoundingClientRect():null;
 if(rect?.width)return rect.left+rect.width/2<window.innerWidth/2?'left':'right';
 const zone=studio?.paneles().find(panel=>panel.id===panelId)?.zona;
 return zone==='left'||zone==='right'?zone:fallback;
}
/** Lado del elemento que pide una capa: el de su capa, el de su panel o ninguno (centro). */
export function triggerSide(trigger){
 const layer=trigger?.closest?.('[data-filter-layer]');if(layer)return layer.dataset.layerSide==='right'?'right':'left';
 const side=dockSide(trigger);if(side)return side;
 const panel=trigger?.closest?.('[data-as="app-studio-panel"],.as-flyout,.as-float-win');
 if(!panel||!trigger.isConnected)return null;
 const rect=panel.getBoundingClientRect();if(!rect.width)return null;
 return rect.left+rect.width/2<window.innerWidth/2?'left':'right';
}

/** Dos barras: controles del portal y herramientas propias del calendario. */
export function createStudioBar({root,studio,role,user=()=>({rank:'administrador-general'})}){
 const doc=root.ownerDocument,view=doc.defaultView,bar=root.querySelector('[data-studio-bars]'),newMenu=bar.querySelector('[data-studio-new-menu]'),panelsMenu=bar.querySelector('[data-studio-panels-menu]'),themeButton=bar.querySelector('[data-studio-theme]'),fullButton=bar.querySelector('[data-studio-fullscreen]'),menuButton=bar.querySelector('[data-portal-menu]');
 let controller,offPanels;
 const icon=name=>`<i class="bi bi-${name}" aria-hidden="true"></i>`;
 const attrs=values=>Object.entries(values).map(([k,v])=>`${k}="${esc(v)}"`).join(' ');
 const save=(key,value)=>{try{view.localStorage.setItem(key,value);}catch{/* sin almacenamiento: dura hasta recargar */}};
 function renderNew(){
  if(!newMenu)return;
  newMenu.closest('.dropdown').hidden=role!=='administrativo'||!canViewAdminPanels(user());
  newMenu.innerHTML=newMenuModel(role,{user:user(),page:doc.body?.dataset?.studioPage==='publico'?'public':'admin'}).map(group=>`<li><h6 class="dropdown-header text-uppercase small">${group.title}</h6></li>`+group.items.map(item=>`<li><button type="button" class="dropdown-item d-flex align-items-center gap-2" ${attrs(item.attrs)}>${icon(item.icon)} ${item.label}</button></li>`).join('')).join('');
 }
 function renderPanels(){
  panelsMenu.innerHTML=panelsMenuModel(studio.paneles(),role,user()).map(group=>`<li><h6 class="dropdown-header text-uppercase small">${group.title}</h6></li>`+group.items.map(item=>`<li><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-studio-toggle="${esc(item.id)}" data-abierto="${item.open}" aria-pressed="${item.open}"><i class="bi bi-check2 text-primary ${item.open?'':'invisible'}" aria-hidden="true"></i>${icon(item.icon)}<span class="flex-grow-1">${esc(item.label)}</span><small class="text-body-secondary ps-3">${item.zone}</small></button></li>`).join('')).join('')
   +'<li><hr class="dropdown-divider"></li><li><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-studio-reset><i class="bi bi-arrow-counterclockwise" aria-hidden="true"></i> Restablecer distribución</button></li>'
   // R43.5: exportar e importar los datos guardados en este navegador (solo administración).
   +(role==='administrativo'&&canViewAdminPanels(user())?'<li><hr class="dropdown-divider"></li><li><h6 class="dropdown-header text-uppercase small">Datos de prueba</h6></li><li><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-studio-export><i class="bi bi-download" aria-hidden="true"></i> Exportar mis datos (.json)</button></li><li><button type="button" class="dropdown-item d-flex align-items-center gap-2" data-studio-import><i class="bi bi-upload" aria-hidden="true"></i> Importar datos (.json)</button></li>':'');
 }
 function focusPanel(id){
  requestAnimationFrame(()=>{
   const section=studio.root.querySelector(`[data-as="app-studio-panel"][data-id="${CSS.escape(id)}"]`);if(!section||section.closest('[hidden],.as-parking'))return;
   const target=section.querySelector('input:not([type="hidden"]):not(:disabled),select:not(:disabled),button:not(:disabled)');
   if(target)target.focus({preventScroll:true});else{section.tabIndex=-1;section.focus({preventScroll:true});}
  });
 }
 function openPanel(id){if(!canOpenPlanningPanel(user(),id))return;studio.comandos.ejecutar('panel.abrir',id);focusPanel(id);}
 function applyTheme(theme){
  doc.documentElement.setAttribute('data-bs-theme',theme);
  themeButton.setAttribute('aria-pressed',String(theme==='dark'));themeButton.title=theme==='dark'?'Tema oscuro (pulsa para claro)':'Tema claro (pulsa para oscuro)';
 }
 const wide=()=>view.matchMedia('(min-width: 992px)').matches;
 function syncMenu(){const open=wide()?doc.body.dataset.menuLateral!=='oculto':doc.body.dataset.menuLateralMovil==='abierto';menuButton.setAttribute('aria-pressed',String(open));}
 function syncFullscreen(){
  const on=!!doc.fullscreenElement;fullButton.setAttribute('aria-pressed',String(on));
  fullButton.querySelector('.bi').className=`bi bi-${on?'fullscreen-exit':'fullscreen'}`;
  const label=on?' Salir de pantalla completa':' Pantalla completa';fullButton.querySelectorAll('[data-fullscreen-label],[data-fullscreen-label-sr]').forEach(node=>node.textContent=label);fullButton.title=label.trim();
 }
 return {
  openPanel,refresh(){renderNew();renderPanels();},
  mount(){
   controller=new AbortController();const signal=controller.signal;
   applyTheme(doc.documentElement.getAttribute('data-bs-theme')==='dark'?'dark':'light');syncMenu();syncFullscreen();
   bar.querySelectorAll('[data-role-link]').forEach(link=>{
    const active=link.dataset.roleLink===role;if(active)link.setAttribute('aria-current','page');
    if(link.classList.contains('btn')){link.classList.toggle('btn-primary',active);link.classList.toggle('btn-outline-secondary',!active);}else link.classList.toggle('active',active);
   });
   renderNew();renderPanels();
   offPanels=studio.bus.on('paneles:cambio',renderPanels);
   bar.querySelector('[data-studio-panels]').addEventListener('show.bs.dropdown',renderPanels,{signal});
   doc.addEventListener('fullscreenchange',syncFullscreen,{signal});
   view.matchMedia('(min-width: 992px)').addEventListener('change',syncMenu,{signal});
   bar.addEventListener('click',event=>{
    // Ronda 13: elegir un panel cierra el menú. En celular (modo compacto) los paneles son pestañas laterales:
    // elegirlo lo despliega desde su costado (nunca lo cierra). En PC sigue siendo mostrar u ocultar.
    const toggle=event.target.closest('[data-studio-toggle]');if(toggle){
     const id=toggle.dataset.studioToggle;if(!canOpenPlanningPanel(user(),id))return;const open=toggle.dataset.abierto==='true',compact=!!studio.store.getState().ui?.compacto;
     view.bootstrap.Dropdown.getOrCreateInstance(bar.querySelector('[data-studio-panels]')).hide();
     if(compact){if(open)studio.store.dispatch(view.AppStudio.acciones.flyoutMostrar(id));else studio.comandos.ejecutar('panel.abrir',id);focusPanel(id);return;}
     studio.comandos.ejecutar(open?'panel.cerrar':'panel.abrir',id);if(!open)focusPanel(id);return;
    }
    // Ronda 12: la confirmación reemplaza a "Restablecer distribución" en el mismo renglón del menú.
    const reset=event.target.closest('[data-studio-reset]');if(reset){const slot=reset.closest('li');slot.innerHTML=resetConfirmationMarkup();slot.querySelector('[data-studio-reset-accept]').focus({preventScroll:true});return;}
    if(event.target.closest('[data-studio-reset-accept]')){resetLayout({studio,view});const paneles=bar.querySelector('[data-studio-panels]');view.bootstrap.Dropdown.getOrCreateInstance(paneles).hide();paneles.focus({preventScroll:true});return;}
    const transfer=event.target.closest('[data-studio-export],[data-studio-import]');if(transfer){view.bootstrap.Dropdown.getOrCreateInstance(bar.querySelector('[data-studio-panels]')).hide();root.dispatchEvent(new view.CustomEvent(transfer.hasAttribute('data-studio-export')?'planning:export':'planning:import',{bubbles:true}));return;}
    if(event.target.closest('[data-portal-menu]')){
     if(wide()){const next=doc.body.dataset.menuLateral==='oculto'?'visible':'oculto';doc.body.dataset.menuLateral=next;save(MENU_KEY,next);}
     else doc.body.dataset.menuLateralMovil=doc.body.dataset.menuLateralMovil==='abierto'?'cerrado':'abierto';
     syncMenu();return;
    }
    if(event.target.closest('[data-studio-theme]')){const theme=doc.documentElement.getAttribute('data-bs-theme')==='dark'?'light':'dark';applyTheme(theme);save(THEME_KEY,theme);return;}
    if(event.target.closest('[data-studio-fullscreen]')){
     const request=doc.fullscreenElement?doc.exitFullscreen?.():doc.documentElement.requestFullscreen?.();
     request?.catch?.(()=>{/* el navegador puede negarlo: no se cambia nada */});return;
    }
   },{signal});
   // Marco del portal: maqueta. Todo responde al clic, pero no navega ni ejecuta nada.
   doc.addEventListener('click',event=>{
    if(event.target.closest('[data-maqueta] a,[data-maqueta] button'))event.preventDefault();
    if(doc.body.dataset.menuLateralMovil==='abierto'&&!wide()&&!event.target.closest('.isur-portal-side,[data-portal-menu]')){doc.body.dataset.menuLateralMovil='cerrado';syncMenu();}
   },{signal});
   // Colisiones queda oculto como pestaña: se despliega también al pasar el mouse.
   studio.root.addEventListener('mouseover',event=>{
    const tab=event.target.closest('.as-edge-tab[data-flyout]');if(!tab||tab.dataset.flyout!=='colisiones'||studio.store.getState().ui.flyout===tab.dataset.flyout)return;
    studio.store.dispatch(view.AppStudio.acciones.flyoutMostrar(tab.dataset.flyout));
   },{signal});
  },
  destroy(){controller?.abort();offPanels?.();}
 };
}
