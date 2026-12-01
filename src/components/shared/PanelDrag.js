import {actions} from '../../state/actions.js';
import {panelSide} from '../../domain/workspaceLayout.js';
import {panelDropTarget} from '../../domain/panelDropTarget.js';

export function createPanelDrag({element,store,view=element.ownerDocument.defaultView}){
  let controller,drag,guide,ghost,hints;
  const doc=element.ownerDocument;
  function zones(){return Object.fromEntries(['left','right'].map(side=>{
    const zone=element.querySelector(`[data-dock="${side}"]`);
    return [side,{rect:zone.hidden?null:zone.getBoundingClientRect(),panels:[...zone.querySelectorAll('[data-panel]:not([hidden])')].map(panel=>{
      const rect=panel.getBoundingClientRect();return {id:panel.dataset.panel,top:rect.top,bottom:rect.bottom};
    })}];
  }));}
  function targetAt(event){return panelDropTarget({x:event.clientX,y:event.clientY,width:doc.documentElement.clientWidth,height:doc.documentElement.clientHeight,zones:zones(),draggedId:drag.id});}
  function preview(event){
    drag.target=targetAt(event);ghost.style.left=`${Math.min(event.clientX+14,doc.documentElement.clientWidth-230)}px`;ghost.style.top=`${Math.max(8,event.clientY+14)}px`;
    guide.hidden=!drag.target;if(!drag.target)return;
    const {side,lineY}=drag.target,zone=zones()[side],width=zone.rect?.width||Math.min(store.getState().ui.dockWidths[side],doc.documentElement.clientWidth*.4);
    guide.style.width=`${width}px`;guide.style.left=`${zone.rect?.left??(side==='left'?0:doc.documentElement.clientWidth-width)}px`;
    guide.querySelector('.dock-insertion-line').style.top=`${Math.max(6,Math.min(doc.documentElement.clientHeight-12,lineY))}px`;
    guide.querySelector('span').textContent=`Anclar a la ${side==='left'?'izquierda':'derecha'}`;
  }
  function clear(){
    if(!drag)return;const current=drag;drag=null;
    if(current.header.hasPointerCapture(current.pointerId))current.header.releasePointerCapture(current.pointerId);
    current.panel.classList.remove('is-dragging');doc.documentElement.classList.remove('panel-dragging');
    guide.hidden=true;ghost.hidden=true;hints.hidden=true;
  }
  return {
    mount(){
      controller=new AbortController();const options={signal:controller.signal};
      guide=doc.createElement('div');guide.className='dock-drop-preview no-print';guide.hidden=true;guide.innerHTML='<span></span><i class="dock-insertion-line"></i>';
      ghost=doc.createElement('div');ghost.className='panel-drag-ghost no-print';ghost.hidden=true;
      hints=doc.createElement('div');hints.className='dock-drop-hints no-print';hints.hidden=true;hints.innerHTML='<span>← Izquierda</span><span>Derecha →</span>';
      element.append(guide,ghost,hints);
      element.addEventListener('pointerdown',event=>{
        const header=event.target.closest('.tool-panel-header');
        if(!header||event.button!==0||event.target.closest('button,a,input,select,textarea'))return;
        const panel=header.closest('[data-panel]');if(!panel)return;
        event.preventDefault();drag={id:panel.dataset.panel,header,panel,pointerId:event.pointerId,x:event.clientX,y:event.clientY,active:false,target:null};
        header.setPointerCapture(event.pointerId);
      },options);
      element.addEventListener('pointermove',event=>{
        if(!drag||event.pointerId!==drag.pointerId)return;
        if(!drag.active){
          if(Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6)return;
          drag.active=true;drag.panel.classList.add('is-dragging');doc.documentElement.classList.add('panel-dragging');
          ghost.textContent=drag.header.querySelector('h2').textContent;ghost.hidden=false;hints.hidden=false;
        }
        preview(event);
      },options);
      element.addEventListener('pointerup',event=>{
        if(!drag||event.pointerId!==drag.pointerId)return;
        const drop=drag.active?targetAt(event):null,id=drag.id;clear();
        if(drop)store.dispatch(actions.movePanel(id,drop.side,drop.beforeId));
      },options);
      element.addEventListener('pointercancel',clear,options);
      element.addEventListener('lostpointercapture',event=>{if(drag?.header===event.target)clear();},options);
      doc.addEventListener('keydown',event=>{
        if(drag&&event.key==='Escape'){event.preventDefault();event.stopPropagation();clear();return;}
        const header=event.target.closest('.tool-panel-header');
        if(!header||!event.altKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
        event.preventDefault();const id=header.closest('[data-panel]').dataset.panel,order=store.getState().ui.panelOrder,side=panelSide(order,id);
        if(event.key==='ArrowLeft'||event.key==='ArrowRight')store.dispatch(actions.movePanel(id,event.key==='ArrowLeft'?'left':'right'));
        else {
          const visible=order[side].filter(key=>{const panel=element.querySelector(`[data-panel="${key}"]`);return panel&&!panel.hidden&&panel.classList.contains('docked-panel');}),index=visible.indexOf(id);
          if(index<0||event.key==='ArrowUp'&&index===0||event.key==='ArrowDown'&&index===visible.length-1)return;
          store.dispatch(actions.movePanel(id,side,event.key==='ArrowUp'?visible[index-1]:visible[index+2]??null));
        }
        header.focus({preventScroll:true});
      },{...options,capture:true});
      view.addEventListener('blur',clear,options);
    },
    destroy(){clear();controller?.abort();guide?.remove();ghost?.remove();hints?.remove();},
  };
}
