import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,validatePlanning} from '../../src/planning/domain.js';
import {prepareDependencyDemo,successorMoves} from '../../src/planning/dependencies.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createStore} from '../../src/core/createStore.js';
import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';
import {dependencyRoute,segmentHitsBar,drawDependencyArrows} from '../../src/components/Gantt/dependencyArrows.js';

async function fixture(){
 const data=new Map();let fail=false;
 const repository=createLocalPlanningRepository({key:'project-test',storage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');data.set(k,v);}}});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository});await service.initialize();
 return {store,service,repository,model:()=>service.getPlanning(),fail:()=>{fail=true;}};
}
const payload=(title,patch={})=>({title,start:'2026-06-01',end:'2026-06-03',category:'clases',audience:'public',responsibleAreaId:'area-institucional',responsiblePersonId:'persona-'+'area-institucional'+'-A',collaboratorAreaIds:[],responsibilityType:'area',...patch});
async function add(f,title,patch){await f.service.saveActivity(payload(title,patch));return f.model().activities.at(-1);}

test('Id inicial por fecha y nombre; es fijo, persiste y no se reutiliza al retirar o deshacer',async()=>{
 const f=await fixture(),ordered=[...f.model().activities].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id));
 assert.deepEqual(ordered.map(a=>a.activityNumber),Array.from({length:ordered.length},(_,i)=>i+1));
 const a=await add(f,'Id nuevo');
 await f.service.saveActivity({...a,activityNumber:2,start:'2025-01-01',end:'2025-01-03'});
 assert.equal(f.model().activities.find(x=>x.id===a.id).activityNumber,a.activityNumber);
 await f.service.deleteActivity(a.id);
 const b=await add(f,'Después de retirar');assert.equal(b.activityNumber,a.activityNumber+1);
 await f.service.undoChange(f.model().history.at(-1).id);
 const c=await add(f,'Después de deshacer');assert.equal(c.activityNumber,b.activityNumber+1);
 assert.deepEqual(await f.repository.load(),f.model());
 const corrupt=structuredClone(f.model());corrupt.activities[1].activityNumber=corrupt.activities[0].activityNumber;
 assert.throws(()=>validatePlanning(corrupt),/Id numérico/);
});

test('Migra Depende de e instantáneas sin imponer de nuevo elecciones; añade el segundo vínculo del ejemplo anterior',()=>{
 const original=createReferencePlanning(),legacy=structuredClone(original);
 const welcome=legacy.activities.find(a=>a.title==='Bienvenida a alumnos'&&a.start==='2026-03-23');
 for(const a of legacy.activities){a.predecessorId=a.predecessorIds[0]||null;delete a.predecessorIds;delete a.activityNumber;}
 legacy.meta.dependencyDemoVersion=1;delete legacy.meta.nextActivityNumber;
 legacy.history=[{id:'old',entityType:'activity',entityId:welcome.id,before:{...welcome,predecessorId:null},after:{...welcome}}];
 const migrated=prepareDependencyDemo(legacy),updated=migrated.activities.find(a=>a.id===welcome.id);
 assert.equal(updated.predecessorIds.length,2);assert.equal(updated.activityNumber,17);
 assert.equal(Object.hasOwn(updated,'predecessorId'),false);
 assert.equal(migrated.history[0].before.activityNumber,17);assert.deepEqual(migrated.history[0].before.predecessorIds,[]);
 assert.equal(migrated.history[0].after.predecessorIds.length,1);
 updated.predecessorIds=[];assert.strictEqual(prepareDependencyDemo(migrated),migrated);
 validatePlanning(migrated);
});

test('La primera carga de datos anteriores guarda los Id y vínculos migrados sin esperar una edición',async()=>{
 const legacy=createReferencePlanning();legacy.meta.dependencyDemoVersion=1;delete legacy.meta.nextActivityNumber;
 for(const a of legacy.activities){a.predecessorId=a.predecessorIds[0]||null;delete a.predecessorIds;delete a.activityNumber;}
 let raw=JSON.stringify(legacy),writes=0;
 const repository=createLocalPlanningRepository({storage:{getItem:()=>raw,setItem:(_key,value)=>{raw=value;writes++;}}});
 const loaded=await repository.load();assert.equal(writes,1);assert.deepEqual(JSON.parse(raw),loaded);
 await repository.load();assert.equal(writes,1);
 assert.equal(loaded.activities.find(a=>a.activityNumber===17).predecessorIds.length,2);
});

test('Varias predecesoras se proyectan con Id y nombres aun filtradas; agregar y quitar se deshace',async()=>{
 const f=await fixture(),a=await add(f,'Primera',{category:'admision'}),b=await add(f,'Segunda',{category:'admision'}),c=await add(f,'Con dos');
 await f.service.saveActivity({...c,predecessorIds:[a.id,b.id]});const linked=f.model().activities.find(x=>x.id===c.id),addition=f.model().history.at(-1);
 assert.deepEqual(addition.changes.predecessorIds,{from:[],to:[a.id,b.id]});
 const state=projectGanttState({planning:f.model(),ui:{...f.store.getState().ui,categoryFilters:['clases']}}),row=state.calendars[0].activities.find(x=>x.id===c.id);
 assert.equal(row.predecessorNumbers,`${a.activityNumber};${b.activityNumber}`);assert.match(row.predecessorNames,/Primera/);assert.match(row.predecessorNames,/Segunda/);
 await f.service.saveActivity({...linked,predecessorIds:[b.id]});const removal=f.model().history.at(-1);
 assert.deepEqual(removal.changes.predecessorIds,{from:[a.id,b.id],to:[b.id]});
 await f.service.undoChange(removal.id);assert.deepEqual(f.model().activities.find(x=>x.id===c.id),linked);
 await f.service.undoChange(addition.id);assert.deepEqual(f.model().activities.find(x=>x.id===c.id),c);
});

test('Rechaza ciclos en cualquier rama, autorreferencias y repetidas de forma atómica',async()=>{
 const f=await fixture(),a=await add(f,'A'),b=await add(f,'B'),c=await add(f,'C',{predecessorIds:[a.id,b.id]}),d=await add(f,'D',{predecessorIds:[c.id]});
 const before=f.model();
 await assert.rejects(f.service.saveActivity({...b,predecessorIds:[a.id,d.id]}),/ciclo/);
 await assert.rejects(f.service.saveActivity({...c,predecessorIds:[a.id,c.id]}),/sí misma/);
 await assert.rejects(f.service.saveActivity({...c,predecessorIds:[a.id,a.id]}),/repitas/);
 await assert.rejects(f.service.saveActivity({...c,predecessorIds:'invalid'}),/predecesora válida/);
 assert.strictEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
});

async function chainFixture(){
 const f=await fixture();
 const a=await add(f,'Raíz',{start:'2026-06-01',end:'2026-06-03'});
 const b=await add(f,'Otra predecesora',{start:'2026-06-01',end:'2026-06-20'});
 const c=await add(f,'Sucesora',{start:'2026-06-05',end:'2026-06-07',predecessorIds:[a.id,b.id]});
 const d=await add(f,'Hito sucesor',{start:'2026-06-09',end:'2026-06-09',predecessorIds:[c.id]});
 const e=await add(f,'Final',{start:'2026-06-10',end:'2026-06-13',predecessorIds:[d.id,a.id]});
 await add(f,'Sin conflicto',{start:'2026-08-01',end:'2026-08-03',predecessorIds:[a.id]});
 return {...f,a,b,c,d,e};
}

test('Previsualiza sin mover; propaga usando la predecesora más tardía y deshace las tres juntas',async()=>{
 const f=await chainFixture(),before=structuredClone(f.model()),moves=f.service.getSuccessorMoves(f.a.id);
 assert.deepEqual(moves.map(m=>[m.after.title,m.after.start,m.after.end]),[
  ['Sucesora','2026-06-21','2026-06-23'],['Hito sucesor','2026-06-24','2026-06-24'],['Final','2026-06-25','2026-06-28']
 ]);
 assert.deepEqual(f.model(),before); // Dejar como está no escribe ni reprograma.
 await f.service.moveSuccessors(f.a.id);const change=f.model().history.at(-1);
 assert.equal(f.model().history.length,before.history.length+1);assert.equal(change.batch.length,3);
 assert.equal(f.service.getHistory(f.e.id)[0].id,change.id);
 for(const {after} of moves)assert.deepEqual(f.model().activities.find(a=>a.id===after.id),after);
 assert.equal(f.service.getSuccessorMoves(f.a.id).length,0);
 await f.service.undoChange(change.id);
 assert.deepEqual(f.model().activities,before.activities);assert.equal(f.model().history.at(-1).undoOf,change.id);
 assert.deepEqual(await f.repository.load(),f.model());
});

test('Mover sucesoras exige permiso, falla sin mutaciones si no persiste y respeta cambios posteriores al deshacer',async()=>{
 const f=await chainFixture();await f.service.moveSuccessors(f.a.id);const change=f.model().history.at(-1),moved=f.model().activities.find(a=>a.id===f.e.id);
 await f.service.saveActivity({...moved,title:'Final editado'});const edit=f.model().history.at(-1);
 await assert.rejects(f.service.undoChange(change.id),/cambios posteriores/);
 await f.service.undoChange(edit.id);await f.service.undoChange(change.id);
 f.store.dispatch(planningActions.ui({role:'publico'}));await assert.rejects(f.service.moveSuccessors(f.a.id),/consulta/);
 f.store.dispatch(planningActions.ui({role:'administrativo'}));const before=f.model();f.fail();
 await assert.rejects(f.service.moveSuccessors(f.a.id),/Cuota/);assert.strictEqual(f.model(),before);
});

test('También programa la actividad que acaba de recibir predecesoras y la advertencia del mismo día',()=>{
 const base={id:'a',title:'A',start:'2026-06-01',end:'2026-06-03',predecessorIds:[]};
 const b={id:'b',title:'B',start:'2026-06-01',end:'2026-06-01',predecessorIds:['a']};
 assert.equal(successorMoves({activities:[base,b]},'b')[0].after.start,'2026-06-04');
 assert.equal(successorMoves({activities:[base,{...b,start:base.end,end:base.end}]},'a')[0].after.start,'2026-06-04');
});

function assertClear(points,rects){
 for(let i=1;i<points.length;i++)for(const r of rects)assert.equal(segmentHitsBar(points[i-1],points[i],r,0),false,`Tramo ${JSON.stringify([points[i-1],points[i]])} cruza ${JSON.stringify(r)}`);
}
const bar=(left,right,top,bottom)=>({left,right,top,bottom});
test('Conector en S sale a la derecha y entra 2 px antes de la izquierda, entre filas, hacia arriba y abajo',()=>{
 for(const upward of [false,true]){
  const from={x:210,y:upward?175:25},to={x:70,y:upward?25:175};
  const sourceRow=upward?{top:150,bottom:200}:{top:0,bottom:50},targetRow=upward?{top:0,bottom:50}:{top:150,bottom:200};
  const rects=[bar(150,210,from.y-8,from.y+8),bar(70,130,to.y-8,to.y+8),bar(190,260,67,83),bar(30,80,117,133)];
  const points=dependencyRoute(from,to,{obstacles:rects,sourceRow,targetRow});
  assert.deepEqual(points[1],{x:218,y:from.y});assert.deepEqual(points.at(-1),{x:68,y:to.y});
  assert.ok(points.some((p,i)=>i&&p.x<points[i-1].x));
  assert.ok(Math.max(...points.map(p=>p.x))>260);assertClear(points,rects);
  for(let i=1;i<points.length;i++)if(points[i].y===points[i-1].y&&Math.abs(points[i].x-points[i-1].x)>12)assert.ok(points[i].y%50===0);
 }
});

test('Conectores evitan barras y rombos y separan corredores compartidos en 10 px',()=>{
 const rects=[bar(50,100,17,33),bar(108,200,67,83),bar(300,313,167,180)];
 const options={obstacles:rects,sourceRow:{top:0,bottom:50},targetRow:{top:150,bottom:200}};
 const first=dependencyRoute({x:100,y:25},{x:300,y:174},options);
 const second=dependencyRoute({x:100,y:25},{x:300,y:174},{...options,used:[first]});
 assertClear(first,rects);assertClear(second,rects);
 const longVertical=points=>points.slice(1).map((p,i)=>[points[i],p]).find(([a,b])=>a.x===b.x&&Math.abs(a.y-b.y)>60);
 assert.equal(longVertical(second)[0].x-longVertical(first)[0].x,10);
 assert.notDeepEqual(second,first);
});

test('Ruteo entre filas con obstáculos variables y ramificaciones conserva libres todos los segmentos',()=>{
 let state=42;const random=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
 for(let iteration=0;iteration<200;iteration++){
  const rects=Array.from({length:8},(_,i)=>{const left=20+Math.floor(random()*350);return bar(left,left+10+random()*120,i*54+19,i*54+34);});
  const used=[];
  for(let edge=0;edge<6;edge++){
   const s=Math.floor(random()*8);let t=Math.floor(random()*8);if(t===s)t=(t+1)%8;
   const points=dependencyRoute({x:rects[s].right,y:s*54+26.5},{x:rects[t].left,y:t*54+26.5},{obstacles:rects,used,sourceRow:{top:s*54,bottom:(s+1)*54},targetRow:{top:t*54,bottom:(t+1)*54}});
   assertClear(points,rects);used.push(points);
  }
 }
});

test('SVG conserva los vínculos y los une antes del hito con una única flecha, debajo de las barras',async()=>{
 const rect=(left,top,width,height)=>({left,right:left+width,top,bottom:top+height,height,width});
 const rows=[['a',rect(200,19,100,15),rect(0,0,600,53)],['b',rect(80,73,13,13),rect(0,53,600,53)],['c',rect(40,126,13,13),rect(0,106,600,53)]];
 let html='';const canvas={querySelector:()=>null,getBoundingClientRect:()=>rect(0,0,600,159),scrollWidth:600,scrollHeight:159,querySelectorAll:()=>rows.map(([id,bar,row])=>({dataset:{ganttKey:`project::${id}`},getBoundingClientRect:()=>row,querySelector:()=>({getBoundingClientRect:()=>bar})})),insertAdjacentHTML:(_,text)=>{html=text;}};
 drawDependencyArrows({querySelector:()=>canvas},[
  {id:'a',title:'Tardía',start:'2026-06-01',end:'2026-06-20',predecessorIds:[]},
  {id:'b',title:'Hito',start:'2026-06-10',end:'2026-06-10',predecessorIds:['a','c']},
  {id:'c',title:'Temprana',start:'2026-06-01',end:'2026-06-01',predecessorIds:[]}
 ]);
 assert.equal((html.match(/data-dependent="b"/g)||[]).length,3);
 assert.equal((html.match(/data-predecessor="/g)||[]).length,2);
 assert.equal((html.match(/marker-end=/g)||[]).length,1);
 assert.match(html,/gantt-dependency-merge dependency-conflict/);
 assert.match(html,/d="M 64 79\.5 H 78"/);
 assert.equal((html.match(/gantt-dependency dependency-conflict/g)||[]).length,1);
 assert.match(html,/<title>Empieza antes de que termine Tardía<\/title>/);
 assert.match(html,/H 78" marker-end/);
 const css=await readFile(new URL('../../assets/css/planning.css',import.meta.url),'utf8');
 assert.match(css,/\.gantt-dependencies\{[^}]*z-index:2/);assert.match(css,/\.project-gantt \.isur-gantt-diamond\{[^}]*z-index:3/);
 assert.match(css,/stroke-width:1\.5/);
});
