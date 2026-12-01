/** Reparte el cambio de geometría por cuadros, empezando por los meses visibles.
 * El DOM, los textos y los controles siguen disponibles para búsqueda y accesibilidad.
 */
export function createMonthLayout({element,view=element.ownerDocument.defaultView}){
 let frame,queue=[],records=new Map();
 const release=record=>{if(!record?.frozen)return;record.frozen=false;record.node.style.removeProperty('inline-size');record.node.style.removeProperty('max-inline-size');};
 const releaseAll=()=>{view.cancelAnimationFrame(frame);queue=[];records.forEach(release);element.removeAttribute('data-month-layout-pending');};
 function next(){
  let record;while(queue.length&&!(record=queue.shift()).frozen)record=null;
  release(record);if(queue.length)frame=view.requestAnimationFrame(next);else element.removeAttribute('data-month-layout-pending');
 }
 const sizes=new view.ResizeObserver(entries=>{for(const entry of entries){const record=records.get(entry.target);if(record)record.width=entry.borderBoxSize?.[0]?.inlineSize||entry.contentRect.width;}});
 const visibility=new view.IntersectionObserver(entries=>{for(const entry of entries){const record=records.get(entry.target);if(!record)continue;const visible=entry.isIntersecting&&entry.intersectionRatio>.12;if(visible&&!record.visible)release(record);record.visible=visible;}},{threshold:[0,.12]});
 const controller=new AbortController(),options={signal:controller.signal};
 element.addEventListener('focusin',event=>release(records.get(event.target.closest('section.month-card'))),options);
 element.addEventListener('beforematch',releaseAll,options);view.addEventListener('beforeprint',releaseAll,options);
 element.ownerDocument.addEventListener('selectionchange',()=>{const node=element.ownerDocument.getSelection()?.focusNode,elementNode=node?.nodeType===1?node:node?.parentElement;release(records.get(elementNode?.closest('section.month-card')));},options);
 element.ownerDocument.addEventListener('keydown',event=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='f')releaseAll();},options);
 return {
  observe(nodes){releaseAll();sizes.disconnect();visibility.disconnect();records=new Map(nodes.map(node=>[node,{node,width:0,visible:true,frozen:false}]));for(const node of nodes){sizes.observe(node);visibility.observe(node);}},
  prepare(){
   view.cancelAnimationFrame(frame);queue=[];
   for(const record of records.values())if(record.width){record.frozen=true;record.node.style.inlineSize=`${record.width}px`;record.node.style.maxInlineSize='none';queue.push(record);}
   queue.sort((a,b)=>Number(b.visible)-Number(a.visible));
   if(queue.length){element.setAttribute('data-month-layout-pending','');frame=view.requestAnimationFrame(()=>{frame=view.requestAnimationFrame(next);});}else element.removeAttribute('data-month-layout-pending');
  },
  destroy(){releaseAll();controller.abort();sizes.disconnect();visibility.disconnect();records.clear();}
 };
}
