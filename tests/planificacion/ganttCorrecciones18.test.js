import test from 'node:test';
import assert from 'node:assert/strict';
import {createPointerPan} from '../../src/components/Gantt/pointerPan.js';
import {ganttViewportHeight} from '../../src/components/Gantt/ganttPresentation.js';
import {headerLabels} from '../../src/components/Gantt/GanttView.js';
import {getGanttTimeline,fitGanttTimeline} from '../../src/domain/ganttTimeline.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {GANTT_MOBILE_MESSAGE} from '../../src/planning/ganttAvailability.js';

function panFixture(){
 const pane=new EventTarget(),view=new EventTarget(),captures=new Set(),classes=new Set();let moves=0,ends=0;
 Object.assign(pane,{scrollLeft:200,scrollTop:300,closest:()=>null,classList:{add:n=>classes.add(n),remove:n=>classes.delete(n)},setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id)});
 let pending=null;view.requestAnimationFrame=fn=>{pending=fn;return 1;};view.cancelAnimationFrame=()=>pending=null;
 const pan=createPointerPan(pane,{view,onMove:()=>moves++,onEnd:()=>ends++});
 function send(type,patch={}){const e=new Event(type);for(const [key,value] of Object.entries({pointerId:7,button:0,buttons:1,clientX:100,clientY:100,...patch}))Object.defineProperty(e,key,{value});pane.dispatchEvent(e);}
 return {pane,view,pan,send,flush:()=>{const fn=pending;pending=null;fn?.();},captures,classes,moves:()=>moves,ends:()=>ends};
}
for(const reason of ['pointerup','pointercancel','lostpointercapture','blur'])test(`La mano captura el puntero y se libera con ${reason}`,()=>{
 const f=panFixture();f.send('pointerdown');assert.ok(f.captures.has(7));assert.ok(f.classes.has('grabbing'));
 f.send('pointermove',{clientX:80,clientY:60});assert.equal(f.pane.scrollLeft,200);f.flush();assert.equal(f.pane.scrollLeft,220);assert.equal(f.pane.scrollTop,340);
 reason==='blur'?f.view.dispatchEvent(new Event('blur')):f.send(reason,{buttons:0});
 const end=[f.pane.scrollLeft,f.pane.scrollTop];f.send('pointermove',{buttons:0,clientX:20,clientY:20});
 assert.deepEqual([f.pane.scrollLeft,f.pane.scrollTop],end);assert.equal(f.pan.isActive(),false);assert.equal(f.classes.has('grabbing'),false);assert.equal(f.captures.size,0);assert.equal(f.ends(),1);f.pan.destroy();
});
test('La mano nunca mueve sin el botón pulsado y no termina por eventos de otro puntero',()=>{
 const f=panFixture();f.send('pointerdown',{buttons:0});assert.equal(f.pan.isActive(),false);
 f.send('pointerdown');f.send('pointerup',{pointerId:8,buttons:0});assert.equal(f.pan.isActive(),true);
 f.send('pointermove',{buttons:0,clientX:10});assert.equal(f.moves(),0);assert.equal(f.pan.isActive(),false);f.pan.destroy();
});

test('Encabezados de Año tienen exactamente el ancho de sus días, sin huecos y con abreviaturas completas',()=>{
 const t=fitGanttTimeline(getGanttTimeline({planningRange:{from:'2024-01-01',to:'2024-12-31'},ganttScale:'year'},[]),1000,500);
 const html=headerLabels(t,t.days).months;
 const headers=[...html.matchAll(/data-gantt-month-start="([^"]+)"[^>]*left:([\d.]+)px;width:([\d.]+)px[^>]*>([^<]+)</g)];
 assert.equal(headers.length,12);let end=0;
 for(const h of headers){assert.ok(Math.abs(Number(h[2])-end)<1e-8);end+=Number(h[3]);assert.match(h[4],/^(Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)/);assert.doesNotMatch(h[4],/…/);}
 assert.equal(Number(headers[0][3]),31*t.px);assert.equal(Number(headers[1][3]),29*t.px);assert.equal(Number(headers[3][3]),30*t.px);assert.ok(Math.abs(end-366*t.px)<1e-8);
});
test('Meses y Semanas mantienen el borde del cambio de mes en el día exacto',()=>{
 for(const scale of ['months','month','weeks']){
  const t=fitGanttTimeline(getGanttTimeline({planningRange:{from:'2027-02-01',to:'2027-03-31'},visibleMonth:'2027-03',ganttScale:scale},[]),1000,500);
  const headers=[...headerLabels(t,t.days).months.matchAll(/data-gantt-month-start="([^"]+)"[^>]*left:([\d.]+)px;width:([\d.]+)px/g)];
  let end=0;for(const h of headers){assert.ok(Math.abs(Number(h[2])-end)<1e-8);end+=Number(h[3]);}assert.ok(Math.abs(end-t.days*t.px)<1e-8);
 }
});
test('Altura normal aprovecha el borde inferior y conserva un mínimo de 520; pantalla completa se ajusta al espacio',()=>{
 assert.equal(ganttViewportHeight(1100,300,40),752);assert.equal(ganttViewportHeight(900,450,40),520);assert.equal(ganttViewportHeight(800,160,40,{fullscreen:true}),592);
});

test('Entrar desde celular, cambiar de escritorio a celular y reabrir una vista guardada vuelven a Clásico con aviso',()=>{
 const planning=createReferencePlanning(),base={planning,ui:{...structuredClone(planningInitialState.ui),role:'administrativo',view:'gantt',ganttScale:'month',visibleMonth:'2027-03'}};
 const mobile=planningReducer(base,{type:'planning/dockViewport',payload:{compact:true,dock:base.ui.dock}});
 assert.equal(mobile.ui.view,'year');assert.equal(mobile.ui.ganttMobileNotice,1);assert.equal(mobile.ui.ganttScale,'month');assert.equal(mobile.ui.visibleMonth,'2027-03');
 const restored=planningReducer({...base,ui:{...base.ui,compactPanels:true}},planningActions.hydrate(planning));assert.equal(restored.ui.view,'year');assert.equal(restored.ui.ganttMobileNotice,1);
 const requested=planningReducer(mobile,planningActions.ui({view:'gantt'}));assert.equal(requested.ui.view,'year');assert.equal(requested.ui.ganttMobileNotice,2);
 const desktop=planningReducer(mobile,{type:'planning/dockViewport',payload:{compact:false,dock:base.ui.dock}});assert.equal(desktop.ui.view,'year');assert.equal(desktop.ui.ganttMobileNotice,1);
 assert.equal(planningReducer(base,{type:'planning/dockViewport',payload:{compact:false,dock:base.ui.dock}}).ui.view,'gantt');
 assert.equal(GANTT_MOBILE_MESSAGE,'El cronograma Gantt no está disponible en celular. Ábrelo en una computadora.');
});
