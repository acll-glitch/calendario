import {panelSide} from '../../domain/workspaceLayout.js';
import {sameItems} from '../../state/selectors.js';
import {actions} from '../../state/actions.js';

/** Bootstrap handles floating panels; the Store controls visibility and docking. */
export function createDockablePanel({element,store,Offcanvas,id,title,side='right',fixedSide=false,onHidden=()=>{},beforeLayoutChange=()=>{}}){
  let instance,off,controller,body,pin,origin,appliedPinned=false,switching=false,hideRequested=false,appliedSide=side,interactionSuspended=false,previousInert=false,showFrame,opener,returnRequested=false;
  const view=element.ownerDocument.defaultView;
  const state=()=>store.getState().ui.panels[id]||{open:false,pinned:false};
  const update=patch=>store.dispatch(actions.setPanel(id,patch));
  function returnFocus(){if(returnRequested&&!state().open){returnRequested=false;if(opener?.isConnected&&!opener.closest('[hidden],[inert]'))opener.focus({preventScroll:true});}}
  function updateZones(){
    element.ownerDocument.querySelectorAll('[data-dock]').forEach(zone=>{const hidden=![...zone.children].some(child=>child.matches('[data-panel]:not([hidden])'));if(zone.hidden!==hidden)zone.hidden=hidden;});
  }
  function hideFloating(){
    view.cancelAnimationFrame(showFrame);
    if(element.matches('.show,.showing')){hideRequested=true;instance.hide();}
  }
  function showFloating(){
    view.cancelAnimationFrame(showFrame);
    showFrame=view.requestAnimationFrame(()=>{if(state().open&&!state().pinned&&!element.classList.contains('hiding'))instance.show();});
  }
  function releaseFloatingFocus(){
    // Una transición pendiente puede terminar después de fijar o cerrar el panel.
    if((interactionSuspended||state().pinned||!state().open)&&instance?._focustrap?._isActive)instance._focustrap.deactivate();
    if(interactionSuspended&&element.hasAttribute('aria-modal'))element.setAttribute('aria-modal','false');
  }
  function sync(){
    const value=state(),targetSide=fixedSide?side:panelSide(store.getState().ui.panelOrder,id);
    const index=store.getState().ui.panelOrder[targetSide].indexOf(id);
    if(value.pinned!==appliedPinned||targetSide!==appliedSide||appliedPinned&&element.hidden===value.open)beforeLayoutChange();
    if(element.style.order!==String(index))element.style.order=index;
    const label=value.pinned?'Soltar panel':'Fijar panel';
    if(pin.getAttribute('aria-pressed')!==String(value.pinned))pin.setAttribute('aria-pressed',String(value.pinned));
    if(pin.getAttribute('aria-label')!==label)pin.setAttribute('aria-label',label);
    pin.classList.toggle('is-pinned',value.pinned);
    const width=`${store.getState().ui.dockWidths[targetSide]}px`;if(element.style.getPropertyValue('--bs-offcanvas-width')!==width)element.style.setProperty('--bs-offcanvas-width',width);
    if(value.pinned!==appliedPinned||targetSide!==appliedSide){
      if(element.matches('.show,.showing,.hiding')){switching=true;hideFloating();return;}
      appliedPinned=value.pinned;appliedSide=targetSide;
      element.classList.remove('offcanvas-start','offcanvas-end');
      if(appliedPinned){
        element.classList.remove('offcanvas');
        element.classList.add('docked-panel');
        element.removeAttribute('aria-modal');element.setAttribute('role','region');
        element.ownerDocument.querySelector(`[data-dock="${targetSide}"]`).append(element);
      }else{
        element.classList.remove('docked-panel');element.classList.add('offcanvas',`offcanvas-${targetSide==='left'?'start':'end'}`);
        element.removeAttribute('role');origin.after(element);
      }
    }
    if(appliedPinned){if(element.hidden===value.open)element.hidden=!value.open;returnFocus();}
    else {if(element.hidden)element.hidden=false;if(value.open){if(!element.matches('.show,.showing,.hiding'))showFloating();}else hideFloating();}
    releaseFloatingFocus();
    updateZones();
  }
  return {
    mount(){
      controller=new AbortController();origin=element.ownerDocument.createComment(`panel:${id}`);element.before(origin);
      element.className=`offcanvas offcanvas-${side==='left'?'start':'end'} tool-panel no-print`;
      element.id=element.id||`${id}-panel`;
      element.dataset.panel=id;element.tabIndex=-1;element.setAttribute('aria-labelledby',`${id}-panel-title`);
      element.innerHTML=`<header class="offcanvas-header tool-panel-header"><h2 class="offcanvas-title" id="${id}-panel-title"></h2><div class="panel-window-actions"><button type="button" class="panel-pin" aria-pressed="false" data-panel-pin><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M16 9V3l1-1H7l1 1v6l-3 3v2h14v-2l-3-3Z"/><path d="M12 14v8"/></svg></button><button type="button" class="btn-close" data-panel-close aria-label="Cerrar panel"></button></div></header><div class="offcanvas-body"></div>`;
      const header=element.querySelector('.tool-panel-header');header.tabIndex=0;header.title='Arrastra para mover o reordenar · Alt + flechas';
      element.querySelector('h2').textContent=title;body=element.querySelector('.offcanvas-body');pin=element.querySelector('[data-panel-pin]');
      // Al desplegar una ventana flotante se bloquea el fondo; los paneles anclados
      // siguen formando parte del diseño y no generan backdrop.
      // El CSS bloquea el fondo y reserva su scrollbar; Bootstrap no necesita
      // medirlo ni compensar el ancho de todo el calendario al abrir.
      instance=new Offcanvas(element,{backdrop:true,scroll:true,keyboard:true});
      element.addEventListener('show.bs.offcanvas',()=>element.ownerDocument.body.classList.add('planning-overlay-open'),{signal:controller.signal});
      element.addEventListener('shown.bs.offcanvas',releaseFloatingFocus,{signal:controller.signal});
      element.addEventListener('click',event=>{
        if(event.target.closest('[data-panel-pin]'))update({pinned:!state().pinned});
        if(event.target.closest('[data-panel-close]')){returnRequested=true;update({open:false});}
      },{signal:controller.signal});
      element.ownerDocument.addEventListener('pointerdown',event=>{
        if(!interactionSuspended&&state().open&&!state().pinned&&!element.contains(event.target)&&!event.target.closest(`[data-open-panel="${id}"]`))update({open:false});
      },{signal:controller.signal});
      element.ownerDocument.addEventListener('keydown',event=>{
        if(event.key!=='Escape'||event.defaultPrevented||interactionSuspended||!state().open)return;
        const panels=[...element.ownerDocument.querySelectorAll('[data-panel]')].filter(panel=>!panel.hidden&&(panel.classList.contains('docked-panel')||panel.classList.contains('show')));
        const target=panels.find(panel=>panel.classList.contains('show'))||event.target.closest('[data-panel]')||panels.at(-1);
        if(target!==element)return;
        event.preventDefault();event.stopImmediatePropagation();returnRequested=true;update({open:false});
      },{signal:controller.signal});
      element.addEventListener('hidden.bs.offcanvas',()=>{
        element.ownerDocument.body.classList.toggle('planning-overlay-open',!!element.ownerDocument.querySelector('.offcanvas.show,.offcanvas.showing'));
        const requested=hideRequested;hideRequested=false;
        if(switching){switching=false;sync();}
        else if(requested){if(state().open)sync();}
        else if(!state().pinned&&state().open)update({open:false});
        returnFocus();
      },{signal:controller.signal});
      off=store.subscribe(s=>[s.ui.panels[id],s.ui.dockWidths,s.ui.panelOrder],(value,previous)=>{
        sync();
        if(previous?.[0]?.open&&!value[0]?.open)onHidden();
      },{equals:sameItems,immediate:true});
    },
    body:()=>body,
    setTitle(value){element.querySelector('.offcanvas-title').textContent=value;},
    show(trigger){opener=trigger||element.ownerDocument.activeElement;returnRequested=false;update({open:true});},
    hide(){update({open:false});},
    collapse(){update({open:false});},
    isPinned:()=>state().pinned,
    suspendInteraction(value){
      if(value===interactionSuspended)return;
      if(value&&!state().open)return;
      interactionSuspended=value;
      if(value){previousInert=element.inert;element.inert=true;releaseFloatingFocus();}
      else{
        element.inert=previousInert;
        if(!state().pinned&&state().open&&element.classList.contains('show')){
          element.setAttribute('aria-modal','true');
          // El formulario devuelve el foco a su botón. Reactivar la trampa no
          // debe enfocar primero el contenedor (WebKit no enfoca botones al pulsar).
          const trap=instance?._focustrap;
          if(trap){const autofocus=trap._config.autofocus;trap._config.autofocus=false;trap.activate();trap._config.autofocus=autofocus;}
        }
      }
    },
    destroy(){view.cancelAnimationFrame(showFrame);off?.();controller?.abort();instance?.dispose();element.remove();origin?.remove();updateZones();element.ownerDocument.body.classList.toggle('planning-overlay-open',!!element.ownerDocument.querySelector('.offcanvas.show,.offcanvas.showing'));},
  };
}
