import {addDays,parseDate} from '../utils/dates.js';

// Los vínculos usan la clave interna; activityNumber es el Id visible e inmutable.
export const predecessorIds=activity=>activity?.predecessorIds??(activity?.predecessorId?[activity.predecessorId]:[]);
export function validateDependency(activity,planning){
 const ids=predecessorIds(activity);
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!planning.activities.some(a=>a.id===id)))throw Error('Selecciona una actividad predecesora válida.');
 if(new Set(ids).size!==ids.length)throw Error('No repitas una predecesora.');
 if(ids.includes(activity.id))throw Error('Una actividad no puede depender de sí misma.');
 const previous=planning.activities.find(a=>a.id===activity.id);
 if(ids.some(id=>planning.activities.find(a=>a.id===id).deletedAt&&!predecessorIds(previous).includes(id)))throw Error('La actividad predecesora está retirada.');
 const byId=new Map(planning.activities.map(a=>[a.id,a]));byId.set(activity.id,activity);
 const visiting=new Set(),done=new Set();
 function visit(id){
  if(visiting.has(id))throw Error('La dependencia formaría un ciclo.');
  if(done.has(id))return;
  visiting.add(id);for(const parent of predecessorIds(byId.get(id)))visit(parent);
  visiting.delete(id);done.add(id);
 }
 visit(activity.id);
}
export function dependencyNotice(activity,predecessor){
 if(!predecessor||predecessor.deletedAt||activity.start>predecessor.end)return null;
 const conflict=activity.start<predecessor.end;
 return {activityId:activity.id,predecessorId:predecessor.id,level:conflict?'conflict':'warning',message:conflict?`Empieza antes de que termine ${predecessor.title}`:`Empieza el mismo día en que termina ${predecessor.title}`};
}
export const dependencyWarning=(activity,predecessor)=>dependencyNotice(activity,predecessor)?.message||'';
export function dependencyNotices(activity,planning){
 return predecessorIds(activity).map(id=>dependencyNotice(activity,planning.activities.find(p=>p.id===id))).filter(Boolean);
}
export function resolvePredecessorNumbers(text,planning,existing=[]){
 if(!String(text).trim())return [];
 const tokens=String(text).split(';').map(n=>n.trim());
 if(tokens.some(n=>!/^\d+$/.test(n)))throw Error('Escribe los Id separados por ";", por ejemplo 13;16.');
 const ids=tokens.map(n=>{
  const found=planning.activities.find(a=>a.activityNumber===Number(n)&&(!a.deletedAt||existing.includes(a.id)));
  if(!found)throw Error(`No existe una actividad con Id ${n}.`);
  return found.id;
 });
 if(new Set(ids).size!==ids.length)throw Error('No repitas una predecesora.');
 return ids;
}
export const successorMoveSummary=count=>count===1?'Se moverá 1 actividad':`Se moverán ${count} actividades`;

/** Migración única después de depurar: no vuelve a imponer el ejemplo al editarlo. */
export function prepareDependencyDemo(planning){
 if(planning.meta?.dependencyDemoVersion===2)return planning;
 const specs=[['admision','2026-02-07','2026-02-07'],['matricula','2026-03-16','2026-03-18'],['bienvenida','2026-03-23','2026-03-23'],['clases','2026-03-24',null]];
 const chain=specs.map(([category,start,end])=>planning.activities.find(a=>a.category===category&&a.start===start&&(!end||a.end===end)&&(category!=='clases'||a.source?.origins?.some(o=>o.calendarId==='excel-2026-v1-2'))));
 const payment=planning.activities.find(a=>a.start==='2026-03-21'&&/^Pago de matrícula/i.test(a.title));
 const assignments=new Map();
 if(chain.every(Boolean))for(let i=1;i<chain.length;i++)assignments.set(chain[i].id,[chain[i-1].id,...(i===2&&payment?[payment.id]:[])]);
 const numbers=new Map();
 let next=Math.max(1,planning.meta?.nextActivityNumber||1);
 // También se reservan los Id de actividades cuya creación ya fue deshecha.
 for(const a of [...planning.activities,...planning.history.flatMap(e=>e.entityType==='activity'||e.activityId?[e.before,e.after].filter(Boolean):[])]){
  if(Number.isSafeInteger(a.activityNumber)&&a.activityNumber>0){numbers.set(a.id,a.activityNumber);next=Math.max(next,a.activityNumber+1);}
 }
 for(const a of [...planning.activities].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id))){
  if(!numbers.has(a.id))numbers.set(a.id,next++);
 }
 function migrate(a,demo=false){
  if(!a)return a;
  const {predecessorId,...rest}=a;
  const explicit=Object.hasOwn(a,'predecessorIds')||Object.hasOwn(a,'predecessorId');
  let ids=[...predecessorIds(a)];
  if(demo&&assignments.has(a.id)){
   if(!explicit)ids=assignments.get(a.id);
   else if(planning.meta?.dependencyDemoVersion===1&&a.id===chain[2]?.id&&payment&&ids.length===1&&ids[0]===chain[1]?.id)ids=[...ids,payment.id];
  }
  if(!numbers.has(a.id))numbers.set(a.id,next++);
  return {...rest,activityNumber:numbers.get(a.id),predecessorIds:ids};
 }
 const activities=planning.activities.map(a=>migrate(a,true));
 const history=planning.history.map(e=>e.entityType==='activity'||e.activityId?{...e,before:migrate(e.before),after:migrate(e.after)}:e);
 return {...planning,activities,history,meta:{...planning.meta,dependencyDemoVersion:2,nextActivityNumber:next}};
}

/** Simulación sin mutaciones, en orden topológico y solo en la cadena afectada. */
export function successorMoves(planning,rootId){
 const active=planning.activities.filter(a=>!a.deletedAt),byId=new Map(active.map(a=>[a.id,a]));
 const affected=new Set(Array.isArray(rootId)?rootId:[rootId]),queue=[...affected];
 for(let i=0;i<queue.length;i++)for(const a of active)if(predecessorIds(a).includes(queue[i])&&!affected.has(a.id)){affected.add(a.id);queue.push(a.id);}
 const done=new Set(),moves=[];
 function visit(id){
  if(done.has(id)||!byId.has(id))return;
  const original=byId.get(id);done.add(id);
  for(const parent of predecessorIds(original))visit(parent);
  if(!affected.has(id))return;
  const parents=predecessorIds(original).map(p=>byId.get(p)).filter(Boolean);
  const latest=parents.reduce((last,p)=>p.end>last?p.end:last,'');
  if(latest&&original.start<=latest){
   const start=addDays(latest,1),duration=Math.round((parseDate(original.end)-parseDate(original.start))/86400000);
   const after={...original,start,end:addDays(start,duration)};
   moves.push({before:original,after});byId.set(id,after);
  }
 }
 for(const id of affected)visit(id);
 return moves;
}
