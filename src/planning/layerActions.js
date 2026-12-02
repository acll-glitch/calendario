/** Conserva los botones dentro de su formulario y mueve solo su presentación. */
export function mountLayerActions(layer){
 const doc=layer.ownerDocument,body=layer.querySelector(':scope > .offcanvas-body,:scope > .modal-body');
 const form=body?.querySelector(':scope > form[data-planning-form]');
 const owner=form||body||layer;
 const controls=[...owner.children].filter(node=>
  node.matches('.planning-form-actions,.planning-confirmation-actions')&&node.querySelector('button,a')||
  node.matches('button[type="submit"],button[data-people-done],button[data-download-choice]'));
 const footers=[...layer.children].filter(node=>node.matches('footer,.modal-footer')&&node.querySelector('button'));
 const actions=[...controls,...footers];if(!actions.length)return null;
 const previous=layer.querySelector(':scope > [data-layer-actions]')||form?.querySelector(':scope > [data-layer-actions]');if(previous)return previous;
 const focused=doc.activeElement,bar=doc.createElement('div');bar.className='planning-layer-actions d-flex flex-wrap align-items-center gap-2 px-3 py-2 border-bottom bg-body';bar.dataset.layerActions='';
 for(const action of actions){bar.append(action);action.classList.remove('mt-3');for(const button of action.matches('button')?[action]:action.querySelectorAll('button'))button.classList.remove('w-100');}
 // Al guardar desde arriba, el aviso también debe seguir a la vista.
 for(const error of [...owner.children].filter(node=>node.matches('[data-dialog-error],[data-person-error],[data-confirmation-error]'))){
  error.classList.add('w-100');error.classList.add('mb-0');error.classList.remove('mt-2');bar.append(error);
 }
 if(form){
  const content=doc.createElement('div');content.className='planning-form-content';
  for(const node of [...form.childNodes])if(!(node.nodeType===1&&node.matches('.offcanvas')))content.append(node);
  form.prepend(bar,content);form.classList.add('planning-layer-form');body.classList.add('planning-layer-body-fixed');
 }else{
  const header=layer.querySelector(':scope > .offcanvas-header,:scope > .modal-header,:scope > .planning-confirmation-header,:scope > h2');header?.after(bar);
  if(!body){const content=doc.createElement('div');content.className='planning-confirmation-content';for(const node of [...layer.childNodes])if(node!==header&&node!==bar)content.append(node);layer.append(content);layer.classList.add('planning-has-actions');}
 }
 if(focused&&layer.contains(focused)&&doc.activeElement!==focused)focused.focus({preventScroll:true});
 return bar;
}
