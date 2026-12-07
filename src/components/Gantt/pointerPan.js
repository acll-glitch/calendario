/** Conserva el puntero y agrupa su movimiento en un único scroll por frame. */
export function createPointerPan(pane,{view=window,onStart=()=>{},onMove=()=>{},onEnd=()=>{}}={}){
 const controller=new AbortController();let gesture=null,frame=null,pending=null;
 const request=view.requestAnimationFrame?.bind(view)||globalThis.requestAnimationFrame||((fn)=>setTimeout(fn,0));
 const cancel=view.cancelAnimationFrame?.bind(view)||globalThis.cancelAnimationFrame||clearTimeout;
 function flush(){frame=null;if(!gesture||!pending)return;pane.scrollLeft=pending.left;pane.scrollTop=pending.top;pending=null;onMove();}
 function end(){
  if(!gesture)return;
  if(frame!==null){cancel(frame);frame=null;}flush();
  const previous=gesture;gesture=null;pane.classList.remove('grabbing');
  if(previous.target.hasPointerCapture(previous.id))previous.target.releasePointerCapture(previous.id);
  onEnd(previous.moved);
 }
 pane.addEventListener('pointerdown',e=>{
  if(e.button!==0||!(e.buttons&1)||e.target.closest('button,input,select,textarea,a,.isur-gantt-bar,.isur-gantt-diamond,[data-dependency-edge]'))return;
  end();const target=e.target.closest('[data-gantt-key],[data-gantt-group]')||pane;
  gesture={id:e.pointerId,target,x:e.clientX,y:e.clientY,left:pane.scrollLeft,top:pane.scrollTop,moved:false};
  target.setPointerCapture(e.pointerId);pane.classList.add('grabbing');onStart();
 },{passive:true,signal:controller.signal});
 pane.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  if(!(e.buttons&1)){end();return;}
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(Math.abs(dx)+Math.abs(dy)>6)gesture.moved=true;
  if(gesture.moved){pending={left:gesture.left-dx,top:gesture.top-dy};if(frame===null)frame=request(flush);}
 },{passive:true,signal:controller.signal});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(type,e=>{if(gesture?.id===e.pointerId)end();},{passive:true,signal:controller.signal});
 view.addEventListener('blur',end,{signal:controller.signal});
 return {end,isActive:()=>!!gesture,destroy(){end();controller.abort();}};
}
