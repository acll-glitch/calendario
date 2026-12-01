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
export function drawDependencyArrows(element,activities){
 const canvas=element.querySelector('.isur-gantt-canvas');if(!canvas)return;
 canvas.querySelector('.gantt-dependencies')?.remove();
 const bounds=canvas.getBoundingClientRect(),bars=new Map();
 for(const row of canvas.querySelectorAll('[data-gantt-key]')){
  const bar=row.querySelector('.isur-gantt-bar,.isur-gantt-diamond');if(!bar)continue;
  const rect=bar.getBoundingClientRect(),rowRect=row.getBoundingClientRect(),id=row.dataset.ganttKey.split('::')[1];
  bars.set(id,{left:rect.left-bounds.left,right:rect.right-bounds.left,top:rect.top-bounds.top,bottom:rect.bottom-bounds.top,row:{top:rowRect.top-bounds.top,bottom:rowRect.bottom-bounds.top},start:{x:rect.left-bounds.left,y:rect.top-bounds.top+rect.height/2},end:{x:rect.right-bounds.left,y:rect.top-bounds.top+rect.height/2}});
 }
 const used=[],obstacles=[...bars.values()],paths=[];
 const byId=new Map(activities.map(a=>[a.id,a]));
 const edges=activities.flatMap(a=>predecessorIds(a).filter(id=>bars.has(a.id)&&bars.has(id)&&byId.has(id)).map(id=>({a,id})));
 for(const edge of edges){
  const {a,id}=edge,incoming=edges.filter(e=>e.a.id===a.id),outgoing=edges.filter(e=>e.id===id);
  const sourceLane=outgoing.indexOf(edge),targetLane=incoming.indexOf(edge);
  const predecessor=byId.get(id),notice=dependencyNotice(a,predecessor),source=bars.get(id),target=bars.get(a.id);
  const merge=a.start===a.end&&incoming.length>1;
  const from=dependencyPort(source,'end',sourceLane,outgoing.length),to=dependencyPort(target,'start',targetLane,incoming.length);
  if(merge)to.x-=14;
  const route=dependencyRoute(from,to,{obstacles,used,sourceRow:source.row,targetRow:target.row,sourceLane,targetLane});used.push(route);
  if(merge)route.push({x:target.left-16,y:target.start.y});
  const d=route.map((p,i)=>!i?`M ${p.x} ${p.y}`:p.y===route[i-1].y?`H ${p.x}`:`V ${p.y}`).join(' ');
  paths.push(`<path class="gantt-dependency${notice?` dependency-${notice.level}`:''}" data-predecessor="${esc(id)}" data-dependent="${esc(a.id)}" d="${d}" ${merge?'':`marker-end="url(#gantt-arrow-${notice?.level==='conflict'?'red':notice?'amber':'neutral'})"`}><title>${esc(notice?.message||`${a.title} · Predecesora: ${predecessor.title}`)}</title></path>`);
  if(merge&&targetLane===incoming.length-1){
   const notices=incoming.map(e=>dependencyNotice(a,byId.get(e.id))).filter(Boolean),conflict=notices.some(n=>n.level==='conflict'),level=conflict?'conflict':notices.length?'warning':'';
   const stem=[{x:target.left-16,y:target.start.y},{x:target.left-2,y:target.start.y}];used.push(stem);
   paths.push(`<path class="gantt-dependency gantt-dependency-merge${level?` dependency-${level}`:''}" data-predecessors="${esc(JSON.stringify(incoming.map(e=>e.id)))}" data-dependent="${esc(a.id)}" d="M ${stem[0].x} ${stem[0].y} H ${stem[1].x}" marker-end="url(#gantt-arrow-${conflict?'red':level?'amber':'neutral'})"><title>${esc(notices.map(n=>n.message).join('\n')||`Predecesoras de ${a.title}`)}</title></path>`);
  }
 }
 const extent=Math.max(canvas.scrollWidth,...used.flat().map(p=>p.x+8));
 if(paths.length)canvas.insertAdjacentHTML('beforeend',`<svg class="gantt-dependencies" width="${extent}" height="${canvas.scrollHeight}" aria-label="Predecesoras de actividades"><defs>${[['neutral','#344054'],['red','#b42318'],['amber','#E0A030']].map(([id,color])=>`<marker id="gantt-arrow-${id}" viewBox="0 0 6 6" refX="6" refY="3" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto"><path d="M 0 0 L 6 3 L 0 6 Z" fill="${color}"/></marker>`).join('')}</defs>${paths.join('')}</svg>`);
 setDependencyHighlight(element,element.dependencyHighlight);
}
