import {actions} from '../../state/actions.js';
import {defaultDockWidths,dockWidthBounds,fitDockWidths} from '../../domain/workspaceLayout.js';

export function createDockResize({element,store,view=element.ownerDocument.defaultView,defaultWidths=defaultDockWidths,resolveWidths=widths=>widths,fitWidths=fitDockWidths,widthBounds=dockWidthBounds}){
  let controller,off,observer,resizeObserver,drag,frame,areaWidth=view.innerWidth,lastWidths=defaultWidths;
  const zones={left:element.querySelector('[data-dock="left"]'),right:element.querySelector('[data-dock="right"]')};
  const visibility=()=>({left:!zones.left.hidden,right:!zones.right.hidden});
  function limits(side){const other=side==='left'?'right':'left';return widthBounds(side,areaWidth,zones[other].hidden?0:lastWidths[other],visibility());}
  function render(){
    const visible=visibility();
    const widths=fitWidths(resolveWidths(store.getState().ui.dockWidths,view.innerWidth),areaWidth,visible);
    lastWidths=widths;
    const boundsBySide=Object.fromEntries(Object.keys(zones).map(side=>[side,widthBounds(side,areaWidth,visible[side==='left'?'right':'left']?widths[side==='left'?'right':'left']:0,visible)]));
    for(const [side,zone] of Object.entries(zones))if(zone.style.getPropertyValue('--dock-width')!==`${widths[side]}px`)zone.style.setProperty('--dock-width',`${widths[side]}px`);
    for(const [side,zone] of Object.entries(zones)){
      const bounds=boundsBySide[side],width=widths[side];
      const handle=zone.querySelector('[data-dock-resize]');
      for(const [name,value] of Object.entries({'aria-valuemin':bounds.min,'aria-valuemax':bounds.max,'aria-valuenow':width,'aria-valuetext':`${width} píxeles`}))if(handle.getAttribute(name)!==String(value))handle.setAttribute(name,value);
    }
  }
  function measureNextFrame(){
    view.cancelAnimationFrame(frame);frame=view.requestAnimationFrame(()=>{areaWidth=element.querySelector('.app-layout').clientWidth;render();});
  }
  function resize(side,width){const bounds=limits(side);store.dispatch(actions.setDockWidth(side,Math.min(bounds.max,Math.max(bounds.min,width))));}
  function end(){
    if(!drag)return;
    const {handle,pointerId}=drag;drag=null;
    if(handle.hasPointerCapture(pointerId))handle.releasePointerCapture(pointerId);
    element.ownerDocument.documentElement.classList.remove('dock-resizing');
    handle.classList.remove('is-resizing');
  }
  return {
    mount(){
      controller=new AbortController();const options={signal:controller.signal};
      for(const [side,zone] of Object.entries(zones)){
        const handle=element.ownerDocument.createElement('div');handle.className='dock-resize-handle';handle.dataset.dockResize=side;
        zone.id=`dock-${side}-zone`;handle.setAttribute('aria-controls',zone.id);
        handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');
        handle.setAttribute('aria-label',`Ancho de paneles ${side==='left'?'izquierdos':'derechos'}`);
        handle.title='Arrastra para ajustar el ancho · Doble clic para restablecer';zone.append(handle);
        handle.addEventListener('pointerdown',event=>{
          if(event.button!==0||view.matchMedia('(max-width:760px)').matches)return;
          event.preventDefault();drag={side,handle,pointerId:event.pointerId,x:event.clientX,width:zone.getBoundingClientRect().width};
          handle.setPointerCapture(event.pointerId);handle.focus({preventScroll:true});handle.classList.add('is-resizing');element.ownerDocument.documentElement.classList.add('dock-resizing');
        },options);
        handle.addEventListener('pointermove',event=>{
          if(drag?.handle!==handle||drag.pointerId!==event.pointerId)return;
          resize(side,drag.width+(event.clientX-drag.x)*(side==='left'?1:-1));
        },options);
        handle.addEventListener('pointerup',end,options);handle.addEventListener('pointercancel',end,options);handle.addEventListener('lostpointercapture',end,options);
        handle.addEventListener('dblclick',()=>resize(side,resolveWidths(defaultWidths,view.innerWidth)[side]),options);
        handle.addEventListener('keydown',event=>{
          if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
          event.preventDefault();const bounds=limits(side),width=zone.getBoundingClientRect().width;
          resize(side,event.key==='Home'?bounds.min:event.key==='End'?bounds.max:width+(event.key==='ArrowRight'?1:-1)*(side==='left'?1:-1)*(event.shiftKey?32:8));
        },options);
      }
      off=store.subscribe(s=>s.ui.dockWidths,render,{immediate:true});
      observer=new view.MutationObserver(render);Object.values(zones).forEach(zone=>observer.observe(zone,{attributes:true,attributeFilter:['hidden']}));
      resizeObserver=new view.ResizeObserver(entries=>{const width=entries[0]?.contentRect?.width;if(Number.isFinite(width)){areaWidth=width;render();}else measureNextFrame();});resizeObserver.observe(element.querySelector('.app-layout'));
      view.addEventListener('resize',measureNextFrame,options);view.addEventListener('blur',end,options);
    },
    destroy(){end();view.cancelAnimationFrame(frame);controller?.abort();off?.();observer?.disconnect();resizeObserver?.disconnect();Object.values(zones).forEach(zone=>zone.querySelector('[data-dock-resize]')?.remove());},
  };
}
