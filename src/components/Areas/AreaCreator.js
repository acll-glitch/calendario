import {actions} from '../../state/actions.js';
import {isReadOnlyScope} from '../../domain/areaContext.js';
export function createAreaCreator({element,store,eventBus}){
 let controller,off;
 return {mount(){controller=new AbortController();element.innerHTML=`<dialog class="isur-category-dialog" aria-label="Agregar área"><form method="dialog" class="p-4"><div class="d-flex justify-content-between align-items-center"><h3>Nueva área administrativa</h3><button type="button" class="btn-close" data-cancel aria-label="Cerrar"></button></div><p class="small text-secondary">Prototipo: la nueva área se conserva en este navegador. Los permisos institucionales están pendientes.</p><label class="form-label">Nombre</label><input name="name" class="form-control mb-3" maxlength="70" required placeholder="Ej. Biblioteca"><p class="small text-danger" data-error role="alert"></p><div class="d-flex justify-content-end gap-2"><button type="submit" class="btn btn-success">Agregar área</button></div></form></dialog>`;
  const dialog=element.querySelector('dialog'),form=dialog.querySelector('form');
  off=eventBus.on('area:new',()=>{if(isReadOnlyScope(store.getState().ui))return;form.reset();form.querySelector('[data-error]').textContent='';dialog.showModal();form.elements.name.focus();});
  form.querySelector('[data-cancel]').addEventListener('click',()=>dialog.close(),{signal:controller.signal});
  form.addEventListener('submit',e=>{e.preventDefault();try{
   const name=form.elements.name.value.trim();if(!name)throw Error('Escribe el nombre del área.');
   const stem=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40);
   const id=stem.length<3?'area-'+stem:stem;
   if(store.getState().customAreas.some(a=>a.name.toLowerCase()===name.toLowerCase()))throw Error('Esa área ya existe.');
   const previous=store.getState().customAreas.length;store.dispatch(actions.addArea({id,name,theme:'#426b91',description:'Área incorporada en esta demostración.',short:name}));
   if(store.getState().customAreas.length===previous)throw Error('El nombre coincide con un área existente o no es válido.');
   dialog.close();store.dispatch(actions.setArea(id));eventBus.emit('notify',{message:'Área agregada en este navegador'});
  }catch(error){form.querySelector('[data-error]').textContent=error.message;}},{signal:controller.signal});
 },destroy(){controller?.abort();off?.();element.replaceChildren()}};
}
