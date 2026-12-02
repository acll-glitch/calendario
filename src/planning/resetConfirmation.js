export const RESET_MESSAGE='Se restablecerá la vista original de los paneles.';
import {mountLayerActions} from './layerActions.js';
export function resetConfirmationMarkup(){
 return `<div class="modal-dialog modal-dialog-centered"><div class="modal-content"><div class="modal-header"><h2 class="modal-title fw-semibold">Restablecer distribución</h2><button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button></div><div class="modal-body">${RESET_MESSAGE}</div><div class="modal-footer"><button type="button" class="btn btn-sm btn-primary" data-reset-accept>Restablecer</button></div></div></div>`;
}
export function createResetConfirmation({root,studio}){
 const doc=root.ownerDocument,element=doc.createElement('div');element.className='modal fade';element.tabIndex=-1;element.dataset.studioResetConfirmation='';element.setAttribute('aria-label','Restablecer distribución');element.innerHTML=resetConfirmationMarkup();root.append(element);
 mountLayerActions(element.querySelector('.modal-content'));
 const modal=new doc.defaultView.bootstrap.Modal(element);
 const accept=()=>{const current=studio.store.getState(),initial=structuredClone(studio.inicial);initial.ui.compacto=!!current.ui.compacto;studio.persistencia.limpiar();studio.store.dispatch(doc.defaultView.AppStudio.acciones.restablecer(initial));modal.hide();};
 const focus=()=>root.querySelector('[data-studio-panels]')?.focus({preventScroll:true});
 element.querySelector('[data-reset-accept]').addEventListener('click',accept);element.addEventListener('hidden.bs.modal',focus);
 return {show:()=>modal.show(),destroy(){modal.dispose();element.remove();}};
}
