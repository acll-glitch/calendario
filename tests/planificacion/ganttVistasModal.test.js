import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencyCandidates,dependencyNoticeSummary} from '../../src/components/Gantt/dependencyModal.js';
import {ganttDividerBounds,ganttTableWidth} from '../../src/components/Gantt/ganttPresentation.js';
import {headerLabels} from '../../src/components/Gantt/GanttView.js';
import {dependencyPort,dependencyRoute,segmentHitsBar,setDependencyHighlight} from '../../src/components/Gantt/dependencyArrows.js';
import {getGanttTimeline,fitGanttTimeline} from '../../src/domain/ganttTimeline.js';


test('Buscador modal ignora tildes y mayúsculas, busca Id y fechas y excluye propia, retiradas y ciclos en cualquier rama',()=>{
 const catalog=[
  {id:'a',activityNumber:1,title:'Matrículas',start:'2026-03-16',end:'2026-03-18',predecessorIds:[]},
  {id:'b',activityNumber:2,title:'Bienvenida',start:'2026-03-23',end:'2026-03-23',predecessorIds:['a']},
  {id:'c',activityNumber:3,title:'Clases',start:'2026-03-24',end:'2026-03-26',predecessorIds:['b']},
  {id:'d',activityNumber:4,title:'Pago',start:'2026-03-21',end:'2026-03-21',predecessorIds:[]},
  {id:'e',activityNumber:5,title:'Retirada',start:'2026-03-21',end:'2026-03-21',predecessorIds:[],deletedAt:'retirada'}
 ];
 for(const q of ['MATRICULAS','1','16–18 MAR.','16 MAR.','2026-03-18','16/03/2026'])assert.deepEqual(dependencyCandidates(catalog,'b',[],q).map(a=>a.id),['a']);
 assert.deepEqual(dependencyCandidates(catalog,'a').map(a=>a.id),['d']);
 assert.deepEqual(dependencyCandidates(catalog,'b',['a']).map(a=>a.id),['d']);
});

test('Resumen de avisos usa singular y plural',()=>{
 assert.equal(dependencyNoticeSummary(1),'1 aviso de dependencias');assert.equal(dependencyNoticeSummary(2),'2 avisos de dependencias');
});

test('Meses tiene cada día, meses reales y fines de semana incluso en un rango largo bisiesto',()=>{
 const range={from:'2024-02-01',to:'2025-03-31'};
 const t=fitGanttTimeline(getGanttTimeline({planningRange:range,ganttScale:'months',visibleMonth:'all'},[]),900,400);
 assert.equal(t.allDays,true);assert.ok(t.px>=20);assert.equal(t.days,425);assert.ok(t.width>=8500);
 const labels=headerLabels(t,t.days);
 assert.equal((labels.lower.match(/data-gantt-day=/g)||[]).length,425);
 assert.match(labels.lower,/data-gantt-day="2024-02-29"/);assert.equal((labels.months.match(/class="isur-gantt-month"/g)||[]).length,14);
 assert.match(labels.lower,/weekend" data-gantt-day="2024-02-03"/);assert.match(labels.lower,/weekend" data-gantt-day="2024-02-04"/);
 assert.doesNotMatch(labels.lower,/weekend" data-gantt-day="2024-02-05"/);
});

test('Límites del divisor reservan 260 px y limitan el ancho al 60%; las columnas tienen ancho propio',()=>{
 for(const width of [500,800,1200]){
  const bounds=ganttDividerBounds(width);assert.equal(bounds.min,260);assert.equal(bounds.max,Math.floor(width*.6));
  assert.ok(ganttTableWidth(bounds.min)>=260);assert.ok(ganttTableWidth(bounds.max)>=bounds.max);
 }
});

test('Puertos se reparten en la altura de barras; entradas y salidas tienen carriles de 10 px sin cruces',()=>{
 const source={left:150,right:230,top:20,bottom:35},target={left:90,right:103,top:182,bottom:195};
 const obstacles=[source,target,{left:230,right:280,top:74,bottom:89}],used=[];
 const from=[],to=[];
 for(let i=0;i<3;i++){
  from.push(dependencyPort(source,'end',i,3));to.push(dependencyPort(target,'start',i,3));
  const route=dependencyRoute(from[i],to[i],{obstacles,used,sourceRow:{top:0,bottom:54},targetRow:{top:162,bottom:216},sourceLane:i,targetLane:i});
  assert.equal(route[1].x,source.right+8+i*10);
  const arrival=route.at(-2);assert.equal(arrival.x,target.left-8-i*10);
  for(let j=1;j<route.length;j++)for(const r of obstacles)assert.equal(segmentHitsBar(route[j-1],route[j],r,0),false);
  used.push(route);
 }
 assert.ok(from[0].y<from[1].y&&from[1].y<from[2].y);assert.ok(to[0].y<to[1].y&&to[1].y<to[2].y);
 assert.equal(to[1].y,(target.top+target.bottom)/2);
});

test('Resalta vínculos incidentes o un solo conector y atenúa los demás',()=>{
 const nodes=[['a','b'],['a','c'],['b','d']].map(([predecessor,dependent])=>({dataset:{predecessor,dependent},flags:{},classList:{toggle(name,value){this.owner.flags[name]=value;}}}));
 for(const n of nodes)n.classList.owner=n;
 const element={querySelectorAll:()=>nodes};setDependencyHighlight(element,{activityId:'a'});
 assert.deepEqual(nodes.map(n=>n.flags['gantt-connector-active']),[true,true,false]);assert.equal(nodes[2].flags['gantt-connector-muted'],true);
 setDependencyHighlight(element,{predecessorId:'a',dependentId:'b'});assert.deepEqual(nodes.map(n=>n.flags['gantt-connector-active']),[true,false,false]);
 setDependencyHighlight(element,null);assert.ok(nodes.every(n=>!n.flags['gantt-connector-active']&&!n.flags['gantt-connector-muted']));
});
