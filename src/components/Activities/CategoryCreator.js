import {isReadOnlyScope} from '../../domain/areaContext.js';
/** Cuadro de categoría propia. No altera los colores de categorías institucionales. */
export function createCategoryCreator({element,categoryService,eventBus,store}){
 let controller,off;
 return {
  mount(){controller=new AbortController();element.innerHTML=`<dialog class="isur-category-dialog" aria-label="Crear categoría"><form method="dialog" class="p-4"><div class="d-flex justify-content-between align-items-center"><h3>Crear categoría propia</h3><button type="button" class="btn-close" data-cancel aria-label="Cerrar"></button></div><p class="small text-secondary">Su color se mostrará en el calendario y Gantt.</p><label class="form-label">Nombre</label><input class="form-control mb-3" name="name" maxlength="70" placeholder="Ej. Preparación administrativa" required><label class="form-label">Color</label><input type="color" class="form-control form-control-color mb-3" name="color" value="#098c7e"><div role="alert" class="small text-danger mb-2" data-error></div><div class="d-flex gap-2 justify-content-end"><button class="btn btn-success" type="submit">Guardar categoría</button></div></form></dialog>`;
   const dialog=element.querySelector('dialog'),form=dialog.querySelector('form');
   off=eventBus.on('category:new',()=>{if(store&&isReadOnlyScope(store.getState().ui))return;form.reset();form.querySelector('[data-error]').textContent='';dialog.showModal();form.elements.name.focus()});
   form.querySelector('[data-cancel]').addEventListener('click',()=>dialog.close(),{signal:controller.signal});
   form.addEventListener('submit',e=>{e.preventDefault();try{if(store&&isReadOnlyScope(store.getState().ui))throw Error('La vista TODOS es solo de consulta.');const id=categoryService.create(form.elements.name.value,form.elements.color.value);dialog.close();eventBus.emit('category:created',{id});eventBus.emit('notify',{message:'Categoría creada: '+form.elements.name.value.trim()});}catch(err){form.querySelector('[data-error]').textContent=err.message;}},{signal:controller.signal});
  },destroy(){controller?.abort();off?.();element.replaceChildren()}
 };
}
