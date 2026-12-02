import {rememberFocusTarget,restoreFocusTarget} from './focusReturn.js';
import {filterLayerHeader,LAYER_BODY_CLASS} from './filterLayersMarkup.js';
import {mountLayerActions} from './layerActions.js';

/** Hojas Bootstrap independientes: solo la superior recibe foco y clics. */
/** Bootstrap sitúa cada hoja en el borde de la ventana; el panel solo determina el lado. */
export function createFilterLayers({root,base,Offcanvas,side='left',onChange=()=>{},minWidth=400,maxWidth=470}){
 const entries=new Map(),stack=[],view=root.ownerDocument.defaultView,fit=value=>Math.min(maxWidth,Math.max(minWidth,value));let controller,resize,width=fit(460),suspended=false;
 const top=()=>stack.at(-1);
 const syncWidth=()=>{for(const entry of entries.values())entry.element.style.setProperty('--planning-filter-width',`${width}px`);};
 function sync(){
  stack.forEach(entry=>{
   const active=entry===top()&&!suspended&&!entry.closing;entry.element.inert=!active;entry.element.setAttribute('aria-modal',String(active));
   const trap=entry.instance._focustrap;if(!active)trap?.deactivate();else if(entry.element.classList.contains('show')){const autofocus=trap._config.autofocus;trap._config.autofocus=false;trap.activate();trap._config.autofocus=autofocus;}
  });
  onChange();
 }
 function focus(entry){if(entry!==top()||suspended||entry.closing)return;const target=entry.initialFocus?.()||entry.element.querySelector('[data-filter-layer-back]');if(!entry.element.contains(root.ownerDocument.activeElement))target?.focus({preventScroll:true});}
 return {
  mount(){
   controller=new AbortController();
   resize=new view.ResizeObserver(records=>{const record=records[0],next=record.borderBoxSize?.[0]?.inlineSize||record.contentRect.width;if(next>0&&fit(next)!==width){width=fit(next);syncWidth();}});resize.observe(base);
   root.addEventListener('click',event=>{const button=event.target.closest('[data-filter-layer-back],[data-filter-layer-close]');if(button&&button.closest('[data-filter-layer]')===top()?.element){event.preventDefault();top().requestClose();}},{signal:controller.signal});
  },
  create({id,title,content='',onClosed=()=>{},onRequestClose,initialFocus}){
   const element=root.ownerDocument.createElement('section');element.id=id;element.className=`offcanvas offcanvas-${side==='right'?'end':'start'} planning-filter-layer no-print`;element.dataset.filterLayer=id;element.dataset.layerSide=side;element.tabIndex=-1;element.hidden=true;element.setAttribute('aria-labelledby',id+'-title');element.innerHTML=filterLayerHeader(title,id)+`<div class="${LAYER_BODY_CLASS}">${content}</div>`;root.append(element);
   mountLayerActions(element);
   const instance=new Offcanvas(element,{backdrop:true,scroll:true,keyboard:false}),entry={element,instance,onClosed,initialFocus,closing:false,requestClose:()=>onRequestClose?onRequestClose():this.close(id)};
   if(instance._backdrop._config)instance._backdrop._config.clickCallback=()=>{if(entry===top()&&!entry.closing)entry.requestClose();};
   entries.set(id,entry);syncWidth();
   element.addEventListener('shown.bs.offcanvas',event=>{if(event.target!==element)return;sync();focus(entry);},{signal:controller.signal});
   element.addEventListener('hide.bs.offcanvas',event=>{if(event.target!==element)return;if(entry!==top()){event.preventDefault();return;}entry.closing=true;},{signal:controller.signal});
   element.addEventListener('hidden.bs.offcanvas',event=>{
    if(event.target!==element)return;
    if(entry!==top())return;stack.pop();element.hidden=true;element.inert=false;entry.closing=false;if(entry.trigger?.element?.hasAttribute('aria-controls'))entry.trigger.element.setAttribute('aria-expanded','false');sync();entry.onClosed();
    if(!suspended&&!restoreFocusTarget(entry.trigger,root)){const parent=top()?.element||base;(parent.querySelector('[data-planning-command]')||parent.querySelector('[data-filter-layer-back]'))?.focus({preventScroll:true});}
    root.ownerDocument.body.classList.toggle('planning-overlay-open',!!stack.length||!!root.ownerDocument.querySelector('.offcanvas.show,.offcanvas.showing'));
   },{signal:controller.signal});
   return entry;
  },
  open(id,trigger){
   const entry=entries.get(id);if(!entry||stack.includes(entry)||top()?.closing)return;
   entry.trigger=rememberFocusTarget(trigger||root.ownerDocument.activeElement);stack.push(entry);entry.element.hidden=false;entry.element.style.zIndex=String(2000+stack.length*20);if(trigger?.hasAttribute('aria-controls'))trigger.setAttribute('aria-expanded','true');root.ownerDocument.body.classList.add('planning-overlay-open');
   entry.instance._backdrop._getElement().style.zIndex=String(1990+stack.length*20);entry.instance._focustrap._config.autofocus=false;
   sync();entry.instance.show();focus(entry);
  },
  close(id=top()?.element.id){const entry=entries.get(id);if(!entry||entry!==top()||entry.closing)return;entry.instance.hide();},
  requestClose(){if(top()&&!top().closing)top().requestClose();},
  suspend(value){if(suspended===value)return;suspended=value;sync();},
  get: id=>entries.get(id),top,depth:()=>stack.length,
  remove(id){const entry=entries.get(id);if(!entry||stack.includes(entry))return;entry.instance.dispose();entry.element.remove();entries.delete(id);},
  destroy(){resize?.disconnect();controller?.abort();for(const entry of entries.values()){entry.instance.dispose();entry.element.remove();}entries.clear();stack.length=0;}
 };
}
