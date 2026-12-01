export const panelIds=['calendars','treasury','activities','details','activity','period','backup'];
export const defaultPanelOrder={left:['calendars'],right:['activities','treasury','details','activity','period','backup']};
export function normalizePanelOrder(order={}){
  const result={left:[],right:[]},seen=new Set();
  for(const side of ['left','right'])for(const id of Array.isArray(order?.[side])?order[side]:[]){
    if(panelIds.includes(id)&&!seen.has(id)){result[side].push(id);seen.add(id);}
  }
  for(const side of ['left','right'])for(const id of defaultPanelOrder[side])if(!seen.has(id))result[side].push(id);
  return result;
}
export const panelSide=(order,id)=>order?.left?.includes(id)?'left':order?.right?.includes(id)?'right':defaultPanelOrder.left.includes(id)?'left':'right';
export function movePanelOrder(order,{id,side,beforeId=null}){
  if(!panelIds.includes(id)||!['left','right'].includes(side)||beforeId===id)return order;
  if(beforeId!==null&&!order[side].includes(beforeId))return order;
  const next={left:order.left.filter(value=>value!==id),right:order.right.filter(value=>value!==id)};
  const index=beforeId===null?next[side].length:next[side].indexOf(beforeId);next[side].splice(index,0,id);
  return ['left','right'].every(key=>next[key].join(',')===order[key].join(','))?order:next;
}
export const defaultDockWidths={left:280,right:360};
export const dockLimits={left:{min:220,max:640},right:{min:260,max:640}};
export function normalizeDockWidth(side,width){
  if(!Object.hasOwn(dockLimits,side)||!Number.isFinite(width))return null;
  return Math.round(Math.max(dockLimits[side].min,Math.min(dockLimits[side].max,width)));
}
export function dockWidthBounds(side,viewport,otherWidth=0){
  const min=dockLimits[side].min;
  return {min,max:Math.max(min,Math.min(dockLimits[side].max,viewport-otherWidth-400))};
}
export function fitDockWidths(requested,viewport,visible){
  const widths={...requested},sides=['left','right'].filter(side=>visible[side]);
  if(viewport<=760)return widths;
  const minimum=sides.reduce((sum,side)=>sum+dockLimits[side].min,0);
  const available=Math.max(minimum,viewport-400);
  const total=sides.reduce((sum,side)=>sum+widths[side],0);
  if(total>available){
    const slack=total-minimum,remaining=available-minimum;
    for(const side of sides)widths[side]=dockLimits[side].min+Math.floor((widths[side]-dockLimits[side].min)*remaining/slack);
  }
  return widths;
}

// Remember tool preferences, not unsaved forms or stale event selections.
export function workspacePreferences({panels={},dockWidths={},panelOrder={}}){
  return {
    panelOrder:normalizePanelOrder(panelOrder),
    panels:Object.fromEntries(panelIds.map(id=>[id,{
      pinned:panels[id]?.pinned===true||(id==='activities'&&!Object.hasOwn(panels,id)),
      open:(['calendars','treasury','activities'].includes(id)&&panels[id]?.pinned===true&&panels[id]?.open===true)||(id==='activities'&&!Object.hasOwn(panels,id)),
    }])),
    dockWidths:Object.fromEntries(Object.entries(defaultDockWidths).map(([side,width])=>[side,normalizeDockWidth(side,dockWidths[side])??width])),
  };
}
