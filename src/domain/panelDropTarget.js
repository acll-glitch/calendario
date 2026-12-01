/** Resolve an insertion point without mutating layout during a drag. */
export function panelDropTarget({x,y,width,height,zones,draggedId}){
  if(x<0||x>width||y<0||y>height)return null;
  const edge=Math.max(72,Math.min(160,width*.16));
  let side=['left','right'].find(key=>{
    const r=zones[key]?.rect;return r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;
  });
  if(!side)side=x<=edge?'left':x>=width-edge?'right':null;
  if(!side)return null;
  const panels=(zones[side]?.panels||[]).filter(p=>p.id!==draggedId).sort((a,b)=>a.top-b.top);
  const before=panels.find(p=>y<(p.top+p.bottom)/2);
  return {side,beforeId:before?.id??null,lineY:before?.top??panels.at(-1)?.bottom??12};
}
