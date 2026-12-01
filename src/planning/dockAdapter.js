/** Adaptador mínimo para usar los componentes de anclaje originales V9 sobre el Store
 * institucional. No replica ni el arrastre ni el sistema de ventanas. */
import {normalizeDockWidth,fitDockWidths,dockWidthBounds} from '../domain/workspaceLayout.js';
const ids=['filters','activities','history'];
const centerWidth=640+24; // Calendario y relleno horizontal del centro.
function exclusiveRight(dock,preferred='activities'){
 if(dock.panels.activities.open&&dock.panels.history.open)return {...dock,panels:{...dock.panels,[preferred==='history'?'activities':'history']:{...dock.panels[preferred==='history'?'activities':'history'],open:false}}};
 return dock;
}
export const dockStorageKey=compact=>`isur:planificacion:paneles-prueba-v1_3${compact?':movil':''}`;
export const defaultDock={
 panels:{filters:{open:false,pinned:false},activities:{open:false,pinned:false},history:{open:false,pinned:false}},
 panelOrder:{left:['filters'],right:['activities','history']},dockWidths:{left:400,right:400}
};
/** Los anchos predeterminados siguen el escritorio; un ajuste manual distinto se conserva. */
export function planningDockWidths(widths,viewport,visible={left:true,right:true}){
 if(viewport<=760)return {...widths};
 const preferred=visible.left&&visible.right?380:460;
 return Object.fromEntries(Object.entries(widths).map(([side,width])=>[side,[400,480].includes(width)?preferred:width]));
}
export function fitPlanningDockWidths(requested,viewport,visible){
 const widths=planningDockWidths(requested,viewport,visible),sides=['left','right'].filter(side=>visible[side]);
 if(viewport<=760||!sides.length)return widths;
 const available=viewport-centerWidth-12*sides.length,minimum=360*sides.length;
 // En ventanas menores se mantiene el ajuste de los paneles existentes.
 if(available<minimum)return fitDockWidths(widths,viewport-12*sides.length,visible);
 for(const side of sides)widths[side]=Math.max(360,widths[side]);
 const total=sides.reduce((sum,side)=>sum+widths[side],0);
 if(total>available)for(const side of sides)widths[side]=360+Math.floor((widths[side]-360)*(available-minimum)/(total-minimum));
 return widths;
}
export function planningDockBounds(side,viewport,otherWidth,visible){
 const count=Number(visible.left)+Number(visible.right),space=viewport-12*count;
 if(space-centerWidth<360*count)return dockWidthBounds(side,space,otherWidth);
 return {min:360,max:Math.max(360,Math.min(640,space-centerWidth-otherWidth))};
}
export function dockReduce(current,action){
 if(action.type==='ui/panel'){
  const {id,patch={}}=action.payload||{};if(!ids.includes(id))return current;
  const prev=current.panels[id],next={...prev,...Object.fromEntries(Object.entries(patch).filter(([k,v])=>['open','pinned'].includes(k)&&typeof v==='boolean'))};
  if(next.open===prev.open&&next.pinned===prev.pinned)return current;
  const panels={...current.panels,[id]:next};
  if(next.open&&!next.pinned)for(const other of ids)if(other!==id&&!panels[other].pinned&&panels[other].open)panels[other]={...panels[other],open:false};
  return exclusiveRight({...current,panels},id);
 }
 if(action.type==='ui/movePanel'){
  const {id,side,beforeId=null}=action.payload||{};
  if(!ids.includes(id)||!['left','right'].includes(side)||beforeId===id||beforeId!==null&&!current.panelOrder[side].includes(beforeId))return current;
  const order={left:current.panelOrder.left.filter(x=>x!==id),right:current.panelOrder.right.filter(x=>x!==id)};
  const idx=beforeId===null?order[side].length:order[side].indexOf(beforeId);order[side].splice(idx,0,id);
  return exclusiveRight({...current,panelOrder:order,panels:{...current.panels,[id]:{open:true,pinned:true}}},id);
 }
 if(action.type==='ui/dockWidth'){
  const {side,width}=action.payload||{};const normalized=normalizeDockWidth(side,width);
  if(normalized===null||current.dockWidths[side]===normalized)return current;
  return {...current,dockWidths:{...current.dockWidths,[side]:normalized}};
 }
 return current;
}
export function safeDockPreferences(value){
 if(!value||typeof value!=='object')return structuredClone(defaultDock);
 const panels=Object.fromEntries(ids.map(id=>{
  const p=value.panels?.[id]||{},pinned=p.pinned!==false;
  return [id,{open:p.open===true,pinned}];
 }));
 const order={left:[],right:[]};for(const side of ['left','right'])for(const id of value.panelOrder?.[side]||[])if(ids.includes(id)&&!order.left.includes(id)&&!order.right.includes(id))order[side].push(id);
 for(const id of ids)if(!order.left.includes(id)&&!order.right.includes(id))order[id==='filters'?'left':'right'].push(id);
 return exclusiveRight({panels,panelOrder:order,dockWidths:{left:normalizeDockWidth('left',value.dockWidths?.left)??400,right:normalizeDockWidth('right',value.dockWidths?.right)??400}});
}
export function restoredDockPreferences(value){
 const dock=safeDockPreferences(value);
 return {...dock,panels:Object.fromEntries(ids.map(id=>[id,{open:false,pinned:false}]))};
}
/** En celular solo se permite una ventana superpuesta abierta. */
export function mobileDockPreferences(value){
 const dock=safeDockPreferences(value);let openFound=false;
 for(const panel of Object.values(dock.panels)){
  const open=panel.open&&!openFound;openFound||=open;
  Object.assign(panel,{open,pinned:false});
 }
 return dock;
}
export function createPlanningDockAdapter(store){
 const view=()=>({ui:store.getState().ui.dock});
 return {
  getState:view,
  dispatch(action){if(['ui/panel','ui/movePanel','ui/dockWidth'].includes(action.type))store.dispatch({type:'planning/dock',payload:action});},
  subscribe(selector,listener,options={}){return store.subscribe(state=>selector({ui:state.ui.dock}),listener,options);}
 };
}
