/** El gesto conserva su puntero incluso al salir del cronograma. */
export function createPointerPan(pane,{view=window,onStart=()=>{},onMove=()=>{},onEnd=()=>{}}={}){
 const controller=new AbortController();let gesture=null;
 function end(){
  if(!gesture)return;
  const previous=gesture;gesture=null;pane.classList.remove('grabbing');
  if(previous.target.hasPointerCapture(previous.id))previous.target.releasePointerCapture(previous.id);
  onEnd(previous.moved);
 }
 pane.addEventListener('pointerdown',e=>{
  if(e.button!==0||!(e.buttons&1)||e.target.closest('button,input,select,textarea,a,[data-predecessor-cell],[data-gantt-readonly]'))return;
  end();const target=e.target.closest('[data-gantt-key],[data-gantt-group]')||pane;
  gesture={id:e.pointerId,target,x:e.clientX,y:e.clientY,left:pane.scrollLeft,top:pane.scrollTop,moved:false};
  target.setPointerCapture(e.pointerId);pane.classList.add('grabbing');onStart();
 },{signal:controller.signal});
 pane.addEventListener('pointermove',e=>{
  if(!gesture||gesture.id!==e.pointerId)return;
  if(!(e.buttons&1)){end();return;}
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
  if(Math.abs(dx)+Math.abs(dy)>6)gesture.moved=true;
  if(gesture.moved){pane.scrollLeft=gesture.left-dx;pane.scrollTop=gesture.top-dy;onMove();}
 },{signal:controller.signal});
 for(const type of ['pointerup','pointercancel','lostpointercapture'])pane.addEventListener(type,e=>{if(gesture?.id===e.pointerId)end();},{signal:controller.signal});
 view.addEventListener('blur',end,{signal:controller.signal});
 return {end,isActive:()=>!!gesture,destroy(){end();controller.abort();}};
}
