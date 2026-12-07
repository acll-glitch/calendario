import {escapeHtml as esc} from '../../utils/dom.js';
import {predecessorIds,dependencyNotice} from '../../planning/dependencies.js';

const overlaps=(a,b,c,d)=>Math.max(Math.min(a,b),Math.min(c,d))<Math.min(Math.max(a,b),Math.max(c,d));
export function segmentHitsBar(a,b,r,padding=1){
 if(a.x===b.x)return a.x>r.left-padding&&a.x<r.right+padding&&overlaps(a.y,b.y,r.top-padding,r.bottom+padding);
 return a.y>r.top-padding&&a.y<r.bottom+padding&&overlaps(a.x,b.x,r.left-padding,r.right+padding);
}
function sharesSegment(a,b,used){
 return used.some(points=>points.slice(1).some((p,i)=>{
  const q=points[i];
  return a.x===b.x&&p.x===q.x&&Math.abs(a.x-p.x)<9.9&&overlaps(a.y,b.y,p.y,q.y)||a.y===b.y&&p.y===q.y&&Math.abs(a.y-p.y)<2.9&&overlaps(a.x,b.x,p.x,q.x);
 }));
}
/** Las rectas largas usan bordes de fila y una columna exterior libre de barras. */
export function dependencyRoute(from,to,{obstacles=[],used=[],sourceRow,targetRow,sourceLane,targetLane}={}){
 const down=to.y>from.y;
 const sourceGap=sourceRow?(down?sourceRow.bottom:sourceRow.top):(from.y+to.y)/2;
 const targetGap=targetRow?(down?targetRow.top:targetRow.bottom):sourceGap;
 // Las entradas y salidas de cada actividad tienen carriles separados por 10 px.
 const exit=from.x+8+10*(sourceLane??used.filter(p=>p[0].x===from.x&&p[0].y===from.y).length);
 const entry=to.x-8-10*(targetLane??used.filter(p=>p.at(-1).x===to.x-2&&p.at(-1).y===to.y).length);
 const maxX=Math.max(exit,...obstacles.map(r=>r.right))+20+used.length*10;
 let corridor=exit;
 // El corredor incluye holgura para poder separar los carriles de los bordes.
 while(corridor<=maxX&&(obstacles.some(r=>segmentHitsBar({x:corridor,y:Math.min(sourceGap,targetGap)-12},{x:corridor,y:Math.max(sourceGap,targetGap)+12},r,2))||sharesSegment({x:corridor,y:sourceGap},{x:corridor,y:targetGap},used)))corridor+=10;
 const offsets=[0,3,-3,6,-6,9,-9,12,-12];
 function gap(base,x1,x2){
  return offsets.map(n=>base+n).find(y=>!obstacles.some(r=>segmentHitsBar({x:x1,y},{x:x2,y},r,2))&&!sharesSegment({x:x1,y},{x:x2,y},used))??base;
 }
 const y1=gap(sourceGap,exit,corridor),y2=sourceGap===targetGap?gap(targetGap,Math.min(exit,entry),corridor):gap(targetGap,entry,corridor);
 const points=[from,{x:exit,y:from.y},{x:exit,y:y1},{x:corridor,y:y1},{x:corridor,y:y2},{x:entry,y:y2},{x:entry,y:to.y},{x:to.x-2,y:to.y}];
 return points.filter((p,i)=>!i||p.x!==points[i-1].x||p.y!==points[i-1].y);
}
export function dependencyPort(rect,side,index,count){
 const center=(rect.top+rect.bottom)/2,spread=Math.max(0,(rect.bottom-rect.top)/2-2);
 return {x:side==='start'?rect.left:rect.right,y:center+(count>1?(index/(count-1)*2-1)*spread:0)};
}
export function setDependencyHighlight(element,focus){
 element.dependencyHighlight=focus;
 for(const path of element.querySelectorAll?.('.gantt-dependency')||[]){
  const parents=path.dataset.predecessors?JSON.parse(path.dataset.predecessors):[path.dataset.predecessor];
  const selected=!!focus&&(focus.activityId?path.dataset.dependent===focus.activityId||parents.includes(focus.activityId):path.dataset.dependent===focus.dependentId&&parents.some(id=>(focus.predecessorIds||[focus.predecessorId]).includes(id)));
  path.classList.toggle('gantt-connector-active',selected);path.classList.toggle('gantt-connector-muted',!!focus&&!selected);
 }
}
export function dependencyPath(from,to,options){
 const points=dependencyRoute(from,to,options);
 return points.map((p,i)=>!i?`M ${p.x} ${p.y}`:p.y===points[i-1].y?`H ${p.x}`:`V ${p.y}`).join(' ');
}

/** Una relación por id de predecesora/sucesora: nunca se fusionan las zonas de clic. */
export function dependencyEdgeMarkup(activity,predecessor,d,{interactive=false,x=0,y=0}={}){
 const notice=dependencyNotice(activity,predecessor),accepted=(activity.acceptedOverlapIds||[]).includes(predecessor.id)&&activity.start<=predecessor.end;
 const editable=interactive&&activity.editable!==false,attrs=`data-predecessor="${esc(predecessor.id)}" data-dependent="${esc(activity.id)}"`,label=notice?.message||`${predecessor.title} → ${activity.title}`;
 return `<g data-dependency-edge ${attrs} ${editable?'data-dependency-control tabindex="0" role="button"':''} aria-label="${esc(label)}" class="${accepted?'gantt-edge-accepted ':''}${notice?'gantt-edge-pending':''}"><title>${esc(label)}</title><path class="gantt-dependency-hit" d="${d}"/><path class="gantt-dependency${notice?' dependency-warning':''}" ${attrs} d="${d}" marker-end="url(#gantt-arrow-${notice?'amber':'neutral'})"/>${notice&&editable?`<foreignObject class="gantt-edge-actions" x="${x}" y="${y}" width="100" height="36"><div xmlns="http://www.w3.org/1999/xhtml" class="d-flex ps-3"><div class="btn-group btn-group-sm bg-body shadow rounded"><button type="button" class="btn btn-outline-secondary" data-edge-decision="accept" aria-label="Dejar así" title="Dejar así"><i class="bi bi-border-style" aria-hidden="true"></i></button><button type="button" class="btn btn-outline-secondary" data-edge-decision="move" aria-label="Mover" title="Mover"><i class="bi bi-hand-index" aria-hidden="true"></i></button></div></div></foreignObject>`:''}</g>`;
}
export function drawDependencyArrows(element,activities,{interactive=false}={}){
 const canvas=element.querySelector('.isur-gantt-canvas');if(!canvas)return;
 canvas.querySelector('.gantt-dependencies')?.remove();
 const bounds=canvas.getBoundingClientRect(),bars=new Map();
 for(const row of canvas.querySelectorAll('[data-gantt-key]')){
  const bar=row.querySelector('.isur-gantt-bar,.isur-gantt-diamond');if(!bar)continue;
  const rect=bar.getBoundingClientRect(),rowRect=row.getBoundingClientRect(),id=row.dataset.ganttKey;
  bars.set(id,{left:rect.left-bounds.left,right:rect.right-bounds.left,top:rect.top-bounds.top,bottom:rect.bottom-bounds.top,row:{top:rowRect.top-bounds.top,bottom:rowRect.bottom-bounds.top}});
 }
 const used=[],obstacles=[...bars.values()],paths=[],byId=new Map(activities.map(a=>[a.id,a]));
 const edges=activities.flatMap(a=>predecessorIds(a).filter(id=>bars.has(a.id)&&bars.has(id)&&byId.has(id)).map(id=>({a,id})));
 for(const edge of edges){
  const {a,id}=edge,incoming=edges.filter(e=>e.a.id===a.id),outgoing=edges.filter(e=>e.id===id),source=bars.get(id),target=bars.get(a.id);
  const sourceLane=outgoing.indexOf(edge),targetLane=incoming.indexOf(edge);
  const from=dependencyPort(source,'end',sourceLane,outgoing.length),to=dependencyPort(target,'start',targetLane,incoming.length);
  const route=dependencyRoute(from,to,{obstacles,used,sourceRow:source.row,targetRow:target.row,sourceLane,targetLane});used.push(route);
  const d=route.map((p,i)=>!i?`M ${p.x} ${p.y}`:p.y===route[i-1].y?`H ${p.x}`:`V ${p.y}`).join(' ');
  const width=bounds.width||canvas.scrollWidth;
  let remaining=route.slice(1).reduce((n,p,i)=>n+Math.abs(p.x-route[i].x)+Math.abs(p.y-route[i].y),0)/2,anchor=route[0];
  for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],length=Math.abs(b.x-a.x)+Math.abs(b.y-a.y);if(remaining<=length){anchor={x:a.x+(b.x-a.x)*remaining/(length||1),y:a.y+(b.y-a.y)*remaining/(length||1)};break;}remaining-=length;}
  paths.push(dependencyEdgeMarkup(a,byId.get(id),d,{interactive,x:Math.max(0,Math.min(width-100,anchor.x)),y:Math.max(0,anchor.y-18)}));
 }
 // El SVG no puede ampliar el área desplazable y dejar un tramo sin cuadrícula.
 if(paths.length)canvas.insertAdjacentHTML('beforeend',`<svg class="gantt-dependencies" width="${bounds.width||canvas.scrollWidth}" height="${canvas.scrollHeight}" aria-label="Predecesoras de actividades"><defs>${[['neutral','var(--bs-secondary-color)'],['amber','var(--bs-warning)']].map(([id,color])=>`<marker id="gantt-arrow-${id}" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 6 3 L 0 6 Z" fill="${color}"/></marker>`).join('')}</defs>${paths.join('')}</svg>`);
 setDependencyHighlight(element,element.dependencyHighlight);
}
