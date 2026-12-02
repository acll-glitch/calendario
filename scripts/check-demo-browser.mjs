// OBSOLETO desde R20: usa botones de calendario retirados. Sustituido para revisión puntual por verificar-ronda21.mjs; no ejecutar como verificación vigente.
// Chrome CDP en 9229 y scripts/serve.js en 5183. Datos en contexto aislado.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {GANTT_MOBILE_MESSAGE} from '../src/planning/ganttAvailability.js';
const origin=process.env.DEMO_ORIGIN||'http://127.0.0.1:5183',debug=process.env.CHROME_DEBUG_URL||'http://127.0.0.1:9229';
const {webSocketDebuggerUrl}=await (await fetch(`${debug}/json/version`)).json();
const socket=new WebSocket(webSocketDebuggerUrl),pending=new Map(),errors=[];let serial=0,sessionId;
socket.addEventListener('message',({data})=>{
 const m=JSON.parse(data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}
 if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
});
await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
function call(method,params={},session=sessionId){return new Promise((resolve,reject)=>{const id=++serial;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params,...(session?{sessionId:session}:{})}));});}
async function evaluate(expression,session=sessionId){
 const r=await call('Runtime.evaluate',{expression:`(()=>eval(${JSON.stringify(expression)}))()`,awaitPromise:true,returnByValue:true},session);
 if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;
}
async function until(expression,session=sessionId){
 const end=Date.now()+10000;while(Date.now()<end){if(await evaluate(expression,session))return;await new Promise(r=>setTimeout(r,80));}throw Error(`No se cumplió: ${expression}`);
}
async function key(key,code=key,virtualKey=key==='Enter'?13:key==='Escape'?27:9){
 await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode:virtualKey,...(key==='Enter'?{text:'\r'}:{})});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode:virtualKey});
}
async function clickControl(selector){
 await evaluate(`document.querySelector(${JSON.stringify(selector)}).scrollIntoView({block:'nearest'})`);await settle();
 const point=await evaluate(`const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();({x:r.left+r.width/2,y:r.top+r.height/2})`);
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',...point});await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...point});await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...point});
}
async function dragDivider(toX){
 const point=await evaluate(`const r=document.querySelector('.isur-gantt-resizer').getBoundingClientRect();({x:r.left+r.width/2,y:r.top+100})`);
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x,y:point.y});
 await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:point.x,y:point.y});
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:toX,y:point.y});
 await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:toX,y:point.y});
}
const {browserContextId}=await call('Target.createBrowserContext',{},null);
try{
 const {targetId}=await call('Target.createTarget',{url:'about:blank',browserContextId},null);
 ({sessionId}=await call('Target.attachToTarget',{targetId,flatten:true},null));await call('Runtime.enable');await call('Page.enable');
 await call('Page.bringToFront');
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`const NativeObserver=window.MutationObserver;window.MutationObserver=class extends NativeObserver{observe(target,options){if(target===document.body&&options.attributeFilter?.includes('aria-pressed'))window.iconObserverForTest={observer:this,target,options};return super.observe(target,options);}};`});
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:`${origin}/administracion.html?rol=administrativo`});await until(`!!document.querySelector('[data-planning-view="gantt"]')`);
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-icon-button')].filter(b=>bootstrap.Tooltip.getInstance(b)).length`),0,'Pintar los botones no debe crear avisos');
 await installPageTools();
 if(process.argv.includes('--filters34-only')){await checkFilters34();assert.deepEqual(errors,[]);}else if(process.argv.includes('--layers-only')){await checkPanelLayers33();assert.deepEqual(errors,[]);}else{
 await until(`document.querySelectorAll('.gantt-dependency[data-predecessor]').length===4`);
 assert.equal(await evaluate(`document.querySelectorAll('[data-gantt-day]').length`),365);
 assert.ok(await evaluate(`document.querySelector('.isur-gantt-canvas').scrollWidth>=7300`));
 assert.match(await evaluate(`getComputedStyle(document.querySelector('.isur-gantt-track'),'::before').backgroundImage`),/repeating-linear-gradient/);
 assert.deepEqual(await evaluate(`[...document.querySelectorAll('.isur-gantt-labels b')].map(n=>n.textContent)`),['N.º','Id','Actividad','Inicio','Fin','Predecesoras']);
 await checkGanttCorrections();
 // Divisor en sus límites y desplazamiento independiente de las columnas.
 await evaluate(`for(let i=0;i<40;i++)document.querySelector('.isur-gantt-resizer').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));`);
 await until(`document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow')==='260'`);
 assert.equal(await evaluate(`const c=document.querySelector('.isur-gantt-cells').children;const a=[...c].slice(0,3).map(n=>n.getBoundingClientRect());a[0].right<=a[1].left&&a[1].right<=a[2].left&&a[2].width>=50`),true);
 await evaluate(`const s=document.querySelector('[data-gantt-table-scroll]');s.scrollLeft=s.scrollWidth;s.dispatchEvent(new Event('scroll'))`);
 assert.equal(await evaluate(`const cell=row(17).querySelector('[data-predecessor-cell]').getBoundingClientRect(),task=row(17).querySelector('.isur-gantt-task').getBoundingClientRect();cell.left>=task.left&&cell.right<=task.right+1`),true);
 await dragDivider(await evaluate(`document.querySelector('.isur-gantt').getBoundingClientRect().left+document.querySelector('.isur-gantt').getBoundingClientRect().width*.85`));
 await until(`+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow')===+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuemax')`);
 await dragDivider(await evaluate(`document.querySelector('.isur-gantt').getBoundingClientRect().left-100`));
 await until(`document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow')==='260'`);
 await evaluate(`for(let i=0;i<50;i++)document.querySelector('.isur-gantt-resizer').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));`);
 await until(`+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow')===+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuemax')`);
 assert.equal(await evaluate(`+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuemax')===Math.floor(document.querySelector('.isur-gantt').getBoundingClientRect().width*.6)`),true);
 await evaluate(`document.querySelector('[data-gantt-scroll]').scrollLeft=1200`);
 await until(`Math.abs(document.querySelector('.isur-gantt-resizer').getBoundingClientRect().left+5-document.querySelector('.isur-gantt').getBoundingClientRect().left-Number(document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow')))<1`);
 // title nativo; el número y la celda abren la misma modal.
 assert.equal(await evaluate(`row(17).querySelector('.gantt-predecessor-id').title`),'13 · Matrículas · 16–18 mar. 2026');
 await evaluate(`row(17).querySelector('.gantt-predecessor-id').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))`);
 assert.equal(await evaluate(`!!document.querySelector('.gantt-dependency-popover,[data-predecessor-editor],.gantt-dependency-modal')`),false);
 await evaluate(`row(17).querySelector('.gantt-predecessor-id').click()`);
 assert.equal(await evaluate(`document.querySelector('#gantt-dependency-title').textContent`),'Predecesoras de Bienvenida a alumnos');
 await until(`document.activeElement.matches('[data-modal-search]')&&document.querySelector('#app').inert`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-predecessor-modal] button[type=submit]')).backgroundColor`),'rgb(0, 48, 96)');
 await evaluate(`document.querySelector('button[data-modal-cancel]').focus()`);await key('Tab');
 await until(`document.activeElement.matches('[data-modal-go]')`);
 assert.equal(await evaluate(`document.querySelectorAll('[data-modal-current] .gantt-modal-item').length`),2);
 assert.equal(await evaluate(`!!document.querySelector('[data-modal-add="'+activity(17).id+'"],[data-modal-add="'+activity(18).id+'"]')`),false);
 await evaluate(`document.querySelector('[data-modal-remove="'+activity(13).id+'"]').click();search('MATRICULAS')`);
 assert.equal(await evaluate(`!!document.querySelector('[data-modal-add="'+activity(13).id+'"]')`),true);
 await evaluate(`search('13')`);assert.equal(await evaluate(`document.querySelectorAll('[data-modal-results] .gantt-modal-item').length`),1);
 await evaluate(`document.querySelector('[data-modal-add]').click();search('2026-03-21')`);
 assert.equal(await evaluate(`!!document.querySelector('[data-modal-add="'+activity(15).id+'"]')`),true);
 await evaluate(`document.querySelector('[data-modal-remove="'+activity(16).id+'"]').click();document.activeElement.blur()`);
 await key('Escape');assert.equal(await evaluate(`activity(17).predecessorIds.length`),2);assert.equal(await evaluate(`model().history.length`),0);
 // Ir cierra la modal, cambia el mes y revela la fila con resaltado temporal.
 await evaluate(`showMonth('2026-03');scale('month');cell(13);document.querySelector('[data-modal-go="'+activity(5).id+'"]').click()`);
 await until(`!!row(5)?.classList.contains('gantt-jump-highlight')`);
 assert.equal(await evaluate(`document.querySelector('[data-focus-month]').value`),'2026-02');
 assert.equal(await evaluate(`!!document.querySelector('.gantt-dependency-modal')||document.querySelector('#app').inert`),false);
 await until(`!row(5).classList.contains('gantt-jump-highlight')`);
 // Guardar una eliminación y una adición se audita y se deshace.
 await evaluate(`showMonth('2026-03');cell(17);document.querySelector('[data-modal-remove="'+activity(16).id+'"]').click();saveModal()`);
 await until(`activity(17).predecessorIds.length===1&&!document.querySelector('.gantt-dependency-modal')`);
 await evaluate(`cell(17);search('16');document.querySelector('[data-modal-add]').click();saveModal()`);
 await until(`activity(17).predecessorIds.length===2&&!document.querySelector('.gantt-dependency-modal')`);
 assert.equal(await evaluate(`model().history.length`),2);
 for(const count of [1,2]){
  await evaluate(`document.querySelector('[data-planning-command="history"]').click();document.querySelector('[data-undo-change]:not(:disabled)').click();document.querySelector('[data-accept-confirmation]').click()`);
  await until(`activity(17).predecessorIds.length===${count}`);await evaluate(`closeSurface()`);
 }
 await evaluate(`scale('months');edit(5);const f=document.querySelector('[data-planning-form]');f.elements.start.value='2026-03-16';f.elements.end.value='2026-03-16';f.requestSubmit()`);
 await until(`document.querySelector('#planning-confirm-message')?.textContent==='Se moverá 1 actividad'`);await evaluate(`document.querySelector('button[data-cancel-confirmation]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-dependency-notices]').textContent.trim()`),'1 aviso de dependencias');
 assert.equal(await evaluate(`getComputedStyle(row(13).querySelector('.isur-gantt-bar')).borderTopColor`),'rgb(224, 160, 48)');
 await evaluate(`document.querySelector('[data-dependency-notices]').click();document.querySelector('[data-modal-go]').click()`);await until(`row(13).classList.contains('gantt-jump-highlight')`);
 // La modal usa la confirmación común; mover en cadena queda como un cambio.
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click()`);
 await evaluate(`cell(13);search('16');document.querySelector('[data-modal-add]').click();saveModal()`);
 await until(`document.querySelector('#planning-confirm-message')?.textContent==='Se moverán 3 actividades'`);
 assert.equal(await evaluate(`const b=document.querySelector('[data-accept-confirmation]'),r=b.getBoundingClientRect();document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===b`),true);
 await evaluate(`document.querySelector('[data-accept-confirmation]').click()`);await until(`activity(13).start==='2026-03-22'`);
 assert.equal(await evaluate(`model().history.at(-1).batch.length`),3);
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click()`);
 await evaluate(`document.querySelector('[data-planning-command="history"]').click();document.querySelector('[data-undo-change]:not(:disabled)').click();document.querySelector('[data-accept-confirmation]').click()`);await until(`activity(13).start==='2026-03-16'`);
 await evaluate(`closeSurface();cell(13);document.querySelector('[data-modal-remove="'+activity(16).id+'"]').click();saveModal()`);
 await until(`document.querySelector('#planning-confirm-message')?.textContent==='Se moverá 1 actividad'`);await evaluate(`document.querySelector('button[data-cancel-confirmation]').click()`);
 // Ruteo con posiciones DOM, incluyendo las barras de resumen como obstáculos.
 await evaluate(`window.checkRoutes=async()=>{const {segmentHitsBar}=await import('./src/components/Gantt/dependencyArrows.js');const canvas=document.querySelector('.isur-gantt-canvas').getBoundingClientRect();const rects=[...document.querySelectorAll('.isur-gantt-bar,.isur-gantt-diamond')].map(b=>{const r=b.getBoundingClientRect();return {left:r.left-canvas.left,right:r.right-canvas.left,top:r.top-canvas.top,bottom:r.bottom-canvas.top};});let hits=0;for(const path of document.querySelectorAll('.gantt-dependency')){let p;for(const [,kind,a,b] of path.getAttribute('d').matchAll(/([MHV]) (-?[\\d.]+)(?: (-?[\\d.]+))?/g)){const n=kind==='M'?{x:+a,y:+b}:kind==='H'?{x:+a,y:p.y}:{x:p.x,y:+a};if(p)for(const r of rects)if(segmentHitsBar(p,n,r,-.05))hits++;p=n;}}return hits;};`);
 assert.equal(await evaluate(`checkRoutes()`),0);
 for(const value of ['year','month','weeks','months']){await evaluate(`scale('${value}')`);assert.equal(await evaluate(`checkRoutes()`),0);}
 // Más de una salida y entrada, distintas alturas y carriles separados.
 await evaluate(`cell(18);search('13');document.querySelector('[data-modal-add]').click();saveModal()`);await until(`document.querySelectorAll('.gantt-dependency[data-predecessor]').length===5&&!document.querySelector('.gantt-dependency-modal')`);
 assert.equal(await evaluate(`checkRoutes()`),0);
 assert.equal(await evaluate(`document.querySelectorAll('[data-dependent="'+activity(17).id+'"][marker-end]').length`),1);
 assert.equal(await evaluate(`const ps=[...document.querySelectorAll('[data-predecessor="'+activity(13).id+'"]')];new Set(ps.map(p=>p.getAttribute('d').match(/^M [\\d.]+ ([\\d.]+)/)[1])).size`),2);
 await evaluate(`row(17).querySelector('.isur-gantt-diamond').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))`);
 assert.equal(await evaluate(`document.querySelectorAll('.gantt-connector-active').length`),4);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.gantt-connector-muted')).opacity`),'0.25');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.gantt-connector-active')).strokeWidth`),'3px');
 await evaluate(`document.querySelector('.gantt-dependency').dispatchEvent(new PointerEvent('pointerover',{bubbles:true}))`);assert.equal(await evaluate(`document.querySelectorAll('.gantt-connector-active').length`),1);
 await evaluate(`document.querySelector('.gantt-dependency').dispatchEvent(new PointerEvent('pointerout',{bubbles:true,relatedTarget:document.body}))`);assert.equal(await evaluate(`document.querySelectorAll('.gantt-connector-muted').length`),0);
 const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-gantt-deps.png',Buffer.from(shot.data,'base64'));
 await evaluate(`cell(17)`);
 const modalShot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-desktop.png',Buffer.from(modalShot.data,'base64'));
 await key('Escape');
 await checkAlmanac();
 await checkMobileGantt();
 await checkPanels29();
 await checkTwenty();
 await checkThirty();
 await checkAccordion32();
 await checkTreeDetails();
 await checkHeader();
 await checkIcons();
 await checkTiles();
 await checkSelectedDay();
 await checkActivityForms();
 await benchmarkYear();
 await checkPanelLayers33();
 for(const role of ['publico','alumno']){
  if(role==='alumno')await evaluate(`localStorage.removeItem('isur:planificacion:alumno-importantes-v1')`);
  await call('Page.navigate',{url:`${origin}/administracion.html?rol=${role}`});await until(`!!document.querySelector('[data-planning-host="activity-list"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-gantt-fullscreen],[data-predecessor-cell],.gantt-dependency-modal')`),false);
  assert.equal(await evaluate(`document.querySelector('[data-institutional-view]').parentElement.hidden`),true);
  assert.equal(await evaluate(`!!document.querySelector('[data-important-only],[data-planning-host="student-tree-options"]')`),false);
  assert.equal(await evaluate(`!!document.querySelector('[data-only-favorites]')`),role==='alumno');
  await evaluate(`if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="activities"]').click()`);
  await evaluate(`document.querySelector('[data-clear-dates]').click()`);
  await treeSearch('Matrículas');
  assert.equal(await evaluate(`!!document.querySelector('[data-planning-host="activity-list"] [data-edit-current]')`),false);
  if(role==='alumno'){
   assert.deepEqual(await evaluate(`[...document.querySelector('.planning-date-actions').children].map(b=>b.hasAttribute('data-highlight')?'resaltar':b.hasAttribute('data-important')?'favorita':'editar')`),['resaltar','favorita']);
   await evaluate(`document.querySelector('[data-important]').click()`);await settle();
   assert.equal(await evaluate(`!!document.querySelector('.planning-date-actions [data-important][aria-pressed="true"] .bi-star-fill')`),true);
   await evaluate(`if(!document.querySelector('[data-only-favorites]').checked)document.querySelector('[data-only-favorites]').click();document.querySelector('[data-list-tab="all"]').click()`);
   assert.equal(await evaluate(`!!document.querySelector('.planning-activity-tree')`),false);
   assert.equal(await evaluate(`document.querySelectorAll('[data-open-activity]').length`),1);
   assert.match(await evaluate(`document.querySelector('[data-planning-host="activity-list"]').textContent`),/Vencida/);
  }else assert.equal(await evaluate(`!!document.querySelector('[data-important]')`),false);
 }
 assert.deepEqual(errors,[]);
 console.log('Chrome: almanaque editable, día, confirmaciones, historial y deshacer, recarga y sincronización con público/alumno; sin consultas ni creación de tramos; regresiones del Gantt y permisos: OK.');
 }
}finally{await call('Target.disposeBrowserContext',{browserContextId},null);socket.close();}

async function settle(){await evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);await until(`!document.querySelector('.offcanvas.showing,.offcanvas.hiding,[data-month-layout-pending]')`);}
async function checkFilters34(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();document.querySelector('[data-clear-dates]').click();showMonth('all');if(document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="filters"]').click();`);await settle();
 assert.equal(await evaluate(`document.querySelector('[data-panel="filters"] h2').textContent`),'Filtrar por');
 await evaluate(`const from=document.querySelector('[data-date-from]'),to=document.querySelector('[data-date-to]');from.value='2026-03-01';from.dispatchEvent(new Event('change',{bubbles:true}));to.value='2026-03-31';to.dispatchEvent(new Event('change',{bubbles:true}));`);
 assert.equal(await evaluate(`document.querySelector('[data-using-dates]').hidden`),false);
 await evaluate(`document.querySelector('[data-clear-dates]').click();document.querySelector('[data-filter-open="calendars"]').click();document.querySelector('[data-calendar-choice][value="excel-2026-v1-2"]').click();document.querySelector('[data-calendar-choice][value="excel-2026-v1-3"]').click();`);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-title"]').textContent`),'2 calendarios');
 await evaluate(`while(document.querySelector('[data-calendar-choice]:checked'))document.querySelector('[data-calendar-choice]:checked').click();document.querySelector('[data-filter-back]').click();document.querySelector('[data-panel="filters"] [data-panel-close]').click()`);await settle();
 // Rangos: lista agrupada, error atómico, quitar y deshacer todo.
 await evaluate(`document.querySelector('[data-planning-command="almanac"]').click()`);
 await evaluate(`const recurrence=document.querySelector('[name="recurrencia"]');recurrence.value='ninguna';recurrence.dispatchEvent(new Event('change',{bubbles:true}));`);
 assert.equal(await evaluate(`document.querySelector('[name="desde"]').required&&!document.querySelector('[name="hasta"]').required`),true);
 const historyBefore=await evaluate(`model().history.length`);
 await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.desde.value='2026-06-08';f.elements.hasta.value='2026-06-10';f.elements.nombre.value='Feriado por rango';f.requestSubmit()`);
 await until(`model().history.length===${historyBefore+1}`);
 const addId=await evaluate(`model().history.at(-1).id`);
 assert.equal(await evaluate(`model().almanaque.filter(h=>h.nombre==='Feriado por rango').length`),1);
 assert.equal(await evaluate(`model().almanaque.find(h=>h.nombre==='Feriado por rango').hasta`),'2026-06-10');
 assert.equal(await evaluate(`document.querySelectorAll('.holiday-band[data-day="2026-06-08"]').length`),1);
 assert.equal(await evaluate(`document.querySelector('.holiday-band[data-day="2026-06-08"]').style.gridRow`),'2');
 assert.equal(await evaluate(`document.querySelector('.holiday-band[data-day="2026-06-08"]').parentElement.querySelector('.event-band[data-event-id]')?.style.gridRow!=='2'`),true);
 await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.recurrencia.value='ninguna';f.elements.recurrencia.dispatchEvent(new Event('change',{bubbles:true}));f.elements.desde.value='2026-06-08';f.elements.hasta.value='2026-06-11';f.elements.nombre.value='Ocupado';f.requestSubmit()`);
 await until(`!document.querySelector('[data-dialog-error]').hidden`);assert.match(await evaluate(`document.querySelector('[data-dialog-error]').textContent`),/8 jun\. 2026.*Feriado por rango/);
 assert.equal(await evaluate(`model().history.length`),historyBefore+1);
 await evaluate(`document.querySelector('[data-remove-holiday="'+model().almanaque.find(h=>h.nombre==='Feriado por rango').id+'"]').click();document.querySelector('[data-accept-confirmation]').click()`);await until(`!model().almanaque.some(h=>h.nombre==='Feriado por rango')`);
 const removeId=await evaluate(`model().history.at(-1).id`);
 await evaluate(`closeSurface();document.querySelector('[data-planning-command="history"]').click();document.querySelector('[data-undo-change="${removeId}"]').click();document.querySelector('[data-accept-confirmation]').click()`);await until(`model().almanaque.filter(h=>h.nombre==='Feriado por rango').length===1`);
 await evaluate(`document.querySelector('[data-undo-change="${addId}"]').click();document.querySelector('[data-accept-confirmation]').click()`);await until(`!model().almanaque.some(h=>h.nombre==='Feriado por rango')`);
 // Un único acceso desde el día; fechas iguales y cierre de la capa superior.
 {
  await evaluate(`showMonth('2026-06');document.querySelector('.range-day[data-day="2026-06-08"]').click()`);
  assert.equal(await evaluate(`!!document.querySelector('[data-mark-holiday],[data-remove-holiday]')`),false);
  assert.equal(await evaluate(`document.querySelectorAll('.planning-dialog .planning-form-actions button').length`),1);
  assert.equal(await evaluate(`document.querySelector('[data-activity-day]').textContent.trim()`),'Actividad');
  await evaluate(`document.querySelector('[data-activity-day]').click()`);
  assert.equal(await evaluate(`document.querySelector('[name="start"]').value`),'2026-06-08');
  assert.equal(await evaluate(`document.querySelector('[name="end"]').value`),'2026-06-08');
  assert.equal(await evaluate(`document.querySelector('[data-single-date]').checked`),true);
  await evaluate(`document.querySelector('[data-single-date]').click();document.querySelector('[name="end"]').value='2026-06-10'`);
  assert.equal(await evaluate(`!document.querySelector('[name="end"]').closest('label').hidden&&document.querySelector('[name="end"]').value==='2026-06-10'`),true);
  await key('Escape');assert.equal(await evaluate(`!document.querySelector('[data-planning-form]')&&document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true'`),true);
 }
 // Guardar cierra el formulario y actualiza la lista, sin cerrar Actividades.
 await evaluate(`document.querySelector('.range-day[data-day="2026-06-08"]').click();document.querySelector('[data-activity-day]').click();const f=document.querySelector('[data-planning-form]');f.elements.title.value='Actividad desde el día 34';f.requestSubmit()`);
 await until(`!document.querySelector('[data-planning-form]')`);
 const activityChange=await evaluate(`model().history.at(-1).id`);
 assert.equal(await evaluate(`document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')`),'true');
 assert.match(await evaluate(`document.querySelector('[data-planning-host="activity-list"]').textContent`),/Actividad desde el día 34/);
 await evaluate(`document.querySelector('[data-planning-command="history"]').click();document.querySelector('[data-undo-change="${activityChange}"]').click();document.querySelector('[data-accept-confirmation]').click();showMonth('all')`);await settle();
 // Comparación con CPU 4x: apertura y ambas pestañas incluyendo el siguiente pintado.
 await evaluate(`if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true')document.querySelector('[data-panel-access="activities"]').click()`);await settle();
 await call('Emulation.setCPUThrottlingRate',{rate:4});
 await call('Performance.enable');
 const timings={};
 for(const [name,selector] of [['abrir','[data-panel-access="activities"]'],['categoria','[data-list-tab="category"]'],['lista','[data-list-tab="all"]']]){
  const before=(await call('Performance.getMetrics')).metrics;
  const result=await evaluate(`new Promise(resolve=>{const start=performance.now();document.querySelector(${JSON.stringify(selector)}).click();const sync=performance.now()-start;requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({total:Math.round(performance.now()-start),sync:Math.round(sync)})))})`);
  timings[name]=result.total;
  const after=(await call('Performance.getMetrics')).metrics;
  console.log(name,result,Object.fromEntries(after.filter(m=>['LayoutDuration','RecalcStyleDuration','ScriptDuration','LayoutCount'].includes(m.name)).map(m=>[m.name,Math.round((m.value-before.find(b=>b.name===m.name).value)*1000)])));
 }
 await call('Emulation.setCPUThrottlingRate',{rate:1});
 console.log('CPU 4× (ms):',timings);assert.ok(timings.abrir<=120,`Abrir: ${timings.abrir} ms`);assert.ok(timings.categoria<=250,`Categoría: ${timings.categoria} ms`);assert.ok(timings.lista<=250,`Lista: ${timings.lista} ms`);
 // Celular y alumno: sin pestaña de favoritas, la estrella sigue creando Mi calendario.
 for(const role of ['alumno','publico']){
  await call('Page.navigate',{url:`${origin}/publico.html?rol=${role}`});await until(`!!document.querySelector('[data-date-from]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-list-tab="favorites"]')`),false);
  assert.equal(await evaluate(`!!document.querySelector('[data-organization-toggle]')`),false);
  assert.equal(await evaluate(`!!document.querySelector('[data-only-favorites]')`),role==='alumno');
  if(role==='alumno'){
   await evaluate(`document.querySelector('[data-important]').click();if(!document.querySelector('[data-only-favorites]').checked)document.querySelector('[data-only-favorites]').click()`);assert.equal(await evaluate(`document.querySelectorAll('[data-important][aria-pressed="true"]').length`)>0,true);
   await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await settle();assert.equal(await evaluate(`document.documentElement.scrollWidth<=390`),true);
  }
  await evaluate(`document.querySelector('.range-day[data-day]').click()`);
  assert.equal(await evaluate(`!!document.querySelector('[data-activity-day]')`),false,'Crear desde el día es solo administrativo');
  await key('Escape');
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});
 await call('Page.navigate',{url:`${origin}/administracion.html?rol=administrativo`});await until(`!!document.querySelector('[data-planning-view="gantt"]')`);await installPageTools();
 console.log('Parte 34: árbol de tiempo, calendarios múltiples, organización, rangos de feriados, día, capas, flechas y favoritas: OK.');
}
async function treeSearch(value){await evaluate(`document.querySelector('[data-list-tab="category"]').click();const input=document.querySelector('[data-search]');input.value=${JSON.stringify(value)};input.dispatchEvent(new Event('input',{bubbles:true}))`);}
async function checkPanelLayers33(){
 await evaluate(`window.model=()=>JSON.parse(localStorage.getItem('isur:planificacion:prueba-v1_3-consultas-v5'));window.showMonth=value=>{const s=document.querySelector('[data-focus-month]');s.value=value;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();if(document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="filters"]').click()`);await settle();
 assert.equal(await evaluate(`!!document.querySelector('.planning-panel-footer,[data-planning-host="activity-footer"],[data-reset-selection],[data-view-results]')`),false);
 assert.equal(await evaluate(`document.querySelector('[data-panel="filters"] h3').textContent`),'Por tiempo');
 await evaluate(`document.querySelector('[data-clear-dates]').click()`);
 await evaluate(`while(+document.querySelector('.planning-year-nav strong').textContent>2026)document.querySelector('[data-nav-year="-1"]').click();showMonth('all');if(document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')==='true')document.querySelector('[data-panel-access="filters"]').click()`);
 for(const width of [1600,390]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:1000,deviceScaleFactor:1,mobile:false});await settle();
  await evaluate(`const p=document.querySelector('[data-panel="activities"] [data-panel-pin]');if(p.getAttribute('aria-pressed')==='true')p.click();if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="activities"]').click();document.querySelector('[data-list-tab="all"]').click();const q=document.querySelector('[data-search]');q.value='';q.dispatchEvent(new Event('input',{bubbles:true}))`);
  await until(`document.querySelector('[data-panel="activities"]').classList.contains('show')&&!document.querySelector('.offcanvas.showing,.offcanvas.hiding')`);
  const add='[data-panel="activities"] [data-planning-command="activity"]';
  for(const mode of ['x','escape',...(width>760?['outside']:[])]){
   await evaluate(`window.layerOpener=document.querySelector(${JSON.stringify(add)})`);await clickControl(add);
   await until(`document.activeElement.matches('[name="title"]')&&document.querySelector('[data-panel="activities"]').inert`);
   if(mode==='x')await clickControl('button[data-dismiss-dialog]');
   if(mode==='escape')await key('Escape');
   if(mode==='outside')await clickControl('.planning-backdrop');
   await until(`!document.querySelector('[data-planning-form]')`);
   await until(`document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true'&&document.querySelector('[data-panel="activities"]').classList.contains('show')&&!document.querySelector('[data-panel="activities"]').inert&&document.activeElement===layerOpener`);
  }
  await clickControl(add);await clickControl('[data-activity-tile="calendars"]');await key('Escape');await until(`document.querySelector('[data-activity-selection-panel]').hidden`);
  await until(`!!document.querySelector('[data-planning-form]')&&document.activeElement.matches('[data-activity-tile="calendars"]')`);
  if(width>760){await clickControl('[data-activity-tile="calendars"]');await clickControl('.planning-backdrop');await until(`document.querySelector('[data-activity-selection-panel]').hidden`);assert.equal(await evaluate(`!!document.querySelector('[data-planning-form]')&&document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true'`),true);}
  await key('Escape');await until(`!document.querySelector('[data-planning-form]')`);
  await clickControl(add);
  const title=`Capas 33 ${width}`;
  await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.title.value=${JSON.stringify(title)};f.elements.start.value='2026-05-10';f.elements.start.dispatchEvent(new Event('input',{bubbles:true}));f.requestSubmit()`);
  await until(`!document.querySelector('[data-planning-form]')&&model().activities.some(a=>a.title===${JSON.stringify(title)})`);
  const id=await evaluate(`model().activities.find(a=>a.title===${JSON.stringify(title)}).id`);
  await until(`document.activeElement===layerOpener&&document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true'`);
  await evaluate(`const q=document.querySelector('[data-search]');q.value=${JSON.stringify(title)};q.dispatchEvent(new Event('input',{bubbles:true}))`);
  const edit=`[data-edit-current="${id}"]`;
  await evaluate(`window.layerOpener=document.querySelector(${JSON.stringify(edit)})`);await clickControl(edit);await key('Escape');
  await until(`document.activeElement===layerOpener&&!document.querySelector('[data-planning-form]')`);
  await clickControl(edit);await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.start.value='2026-05-11';f.elements.start.dispatchEvent(new Event('input',{bubbles:true}));f.requestSubmit()`);await until(`!document.querySelector('[data-planning-form]')`);
  await until(`!layerOpener.isConnected&&document.activeElement.getAttribute('data-edit-current')===${JSON.stringify(id)}`);
  await treeSearch(title);const addDate=`[data-tree-add-date="${id}"]`,rename=`[data-tree-rename="${id}"]`;
  assert.equal(await evaluate(`[...document.querySelectorAll('.planning-tree-heading')].filter(h=>h.getClientRects().length&&!h.closest('[inert]')).every(h=>{const t=h.querySelector('.planning-tree-expander').getBoundingClientRect(),c=h.querySelector('input').getBoundingClientRect(),n=h.querySelector('.planning-tree-label-button').getBoundingClientRect();return t.right<=c.left&&c.right<=n.left})`),true);
  assert.equal(await evaluate(`const c=document.querySelector('.planning-category-heading').getBoundingClientRect(),n=document.querySelector('.planning-name-heading').getBoundingClientRect();n.left-c.left>=11.9`),true);
  await evaluate(`window.layerOpener=document.querySelector(${JSON.stringify(addDate)})`);await clickControl(addDate);await key('Escape');await until(`document.activeElement===layerOpener`);
  await clickControl(addDate);await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.start.value='2026-05-12';f.elements.start.dispatchEvent(new Event('input',{bubbles:true}));f.requestSubmit()`);await until(`!document.querySelector('[data-planning-form]')`);
  await until(`document.activeElement.getAttribute('data-tree-add-date')===${JSON.stringify(id)}&&model().activities.filter(a=>a.title===${JSON.stringify(title)}).length===2`);
  await evaluate(`window.layerOpener=document.querySelector(${JSON.stringify(rename)})`);await clickControl(rename);await clickControl('button[data-dismiss-dialog]');await until(`document.activeElement===layerOpener`);
  await clickControl(rename);const renamed=`Renombrada 33 ${width}`;await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.title.value=${JSON.stringify(renamed)};f.requestSubmit()`);await until(`!document.querySelector('[data-planning-form]')`);
  await until(`document.activeElement.getAttribute('data-tree-rename')===${JSON.stringify(id)}&&model().activities.filter(a=>a.title===${JSON.stringify(renamed)}).length===2&&document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='true'`);
  await key('Escape');await until(`!document.querySelector('.offcanvas.show,.offcanvas.hiding,.offcanvas.showing')`);
  console.log('Chrome: formularios sobre Actividades, guardado y retorno de foco a '+width+' px: OK.');
 }
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 console.log('Chrome: sin pies, árbol de tiempo inmediato, triángulos y sangría, cierres por capas y foco tras crear/editar/agregar fecha/renombrar en PC y celular: OK.');
}
async function checkAccordion32(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();showMonth('all')`);await treeSearch('');
 await evaluate(`document.querySelectorAll('.planning-category-heading>.planning-tree-expander[aria-expanded="true"]').forEach(b=>b.click())`);
 await until(`document.querySelector('[data-planning-host="activity-list"]').getAnimations({subtree:true}).length===0`);
 await evaluate(`document.querySelectorAll('.planning-category-heading>.planning-tree-expander')[0].click()`);
 assert.ok((await evaluate(`[...document.querySelector('[data-planning-host="activity-list"]').getAnimations({subtree:true})].map(a=>a.effect.getTiming().duration)`)).includes(200));
 await evaluate(`document.querySelectorAll('.planning-category-heading>.planning-tree-expander')[1].click()`);
 assert.equal(await evaluate(`document.querySelectorAll('[aria-hidden="true"][inert]').length>0`),true);
 assert.equal(await evaluate(`document.querySelectorAll('.planning-category-heading>.planning-tree-expander[aria-expanded="true"]').length`),1);
 await until(`document.querySelector('[data-planning-host="activity-list"]').getAnimations({subtree:true}).length===0`);
 assert.equal(await evaluate(`document.querySelectorAll('.planning-tree-category>ul[inert]').length`),0,'Cambiar de categoría rápidamente no deja contenido cerrado en pantalla');
 await treeSearch('2026');
 assert.ok(await evaluate(`document.querySelectorAll('.planning-category-heading>.planning-tree-expander[aria-expanded="true"]').length>1`));
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-tree-category')].every(c=>{const nums=[...c.querySelectorAll('.planning-tree-order')];return nums.every((n,i)=>n.textContent===String(i+1).padStart(2,'0'))})`),true);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-tree-count')).borderRadius`),'999px');
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await evaluate(`document.querySelector('.planning-category-heading>.planning-tree-expander').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="activity-list"]').getAnimations({subtree:true}).length`),0);
 await call('Emulation.setEmulatedMedia',{features:[]});await treeSearch('Matrículas');await settle();
 assert.deepEqual(await evaluate(`[...document.querySelector('.planning-date-actions').children].map(b=>b.hasAttribute('data-highlight')?'resaltar':b.hasAttribute('data-important')?'favorita':'editar')`),['resaltar','editar']);
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-date-actions,.planning-tree-actions,.panel-window-actions')].filter(n=>n.getClientRects().length).every(n=>{const r=[...n.children].filter(b=>b.getClientRects().length).map(b=>b.getBoundingClientRect());return r.every((b,i)=>!i||b.left-r[i-1].right>=9.9)})`),true);
 assert.equal(await evaluate(`const c=document.querySelector('.planning-list-item').getBoundingClientRect(),a=document.querySelector('.planning-date-actions').getBoundingClientRect();c.right-a.right>=12`),true);
 assert.equal(await evaluate(`const n=document.querySelector('.planning-name-heading'),p=n.querySelector('.planning-tree-count').getBoundingClientRect(),a=n.querySelector('.planning-tree-actions').getBoundingClientRect();a.top>=p.bottom?Math.abs(a.top-n.querySelector('.planning-tree-label-button').getBoundingClientRect().bottom-12)<1:Math.abs(a.left-p.right-12)<1`),true);
 assert.equal(await evaluate(`const a=document.querySelector('[data-planning-host="admin-actions"]').getBoundingClientRect(),s=document.querySelector('.planning-tree-search').getBoundingClientRect(),q=document.querySelector('.planning-tree-search>.planning-search').getBoundingClientRect(),b=document.querySelector('[data-clear-selection]').getBoundingClientRect();Math.abs(s.top-a.bottom-12)<1&&Math.abs(b.left-q.right-12)<1`),true);
 const before=await evaluate(`const b=document.querySelector('.planning-date-actions [data-highlight]');getComputedStyle(b).backgroundColor`);
 await evaluate(`document.querySelector('.planning-date-actions [data-highlight]').click()`);await settle();
 assert.equal(await evaluate(`const b=document.querySelector('.planning-date-actions [data-highlight][aria-pressed="true"]'),s=getComputedStyle(b);b.querySelector('.bi-highlighter')&&s.borderWidth==='2px'&&s.borderRadius==='50%'`),true);
 assert.notEqual(await evaluate(`getComputedStyle(document.querySelector('.planning-date-actions [data-highlight][aria-pressed="true"]')).backgroundColor`),before);
 assert.equal(await evaluate(`(()=>{const lum=c=>c.match(/[0-9.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((s,n,i)=>s+n*[.2126,.7152,.0722][i],0),b=document.querySelector('.planning-date-actions [data-highlight][aria-pressed="true"]'),s=getComputedStyle(b),a=lum(s.color),z=lum(s.backgroundColor);return(Math.max(a,z)+.05)/(Math.min(a,z)+.05)>=3})()`),true);
 await evaluate(`document.querySelector('.planning-date-actions [data-highlight][aria-pressed="true"]').click();document.querySelector('.planning-date-actions [data-edit-current]').focus()`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-date-actions [data-edit-current]')).color`),'rgb(0, 48, 96)');
 await evaluate(`document.activeElement.blur()`);await treeSearch('');await evaluate(`document.querySelector('[data-planning-view="gantt"]').click()`);
 console.log('Chrome: acordeón exclusivo, búsqueda múltiple, deslizamiento/reducción de movimiento, filas numeradas, espacios y acciones distinguibles: OK.');
}
async function checkThirty(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();showMonth('all');document.querySelector('[data-clear-selection]').click()`);await treeSearch('');
 for(const title of ['Consolidado del periodo académico','Inicio del periodo']){
  const key=title.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  await evaluate(`const a=model().activities.find(a=>a.title===${JSON.stringify(title)}&&!a.deletedAt),toggle=[...document.querySelectorAll('[data-tree-toggle]')].find(b=>b.dataset.treeToggle==='category:'+a.category);if(toggle.getAttribute('aria-expanded')==='false')toggle.click()`);
  const node=await evaluate(`const a=model().activities.find(a=>a.title===${JSON.stringify(title)}&&!a.deletedAt);'name:'+a.category+':'+${JSON.stringify(key)}`);
  await evaluate(`const toggle=[...document.querySelectorAll('[data-tree-toggle]')].find(b=>b.dataset.treeToggle===${JSON.stringify(node)});if(toggle.getAttribute('aria-expanded')==='true')toggle.click()`);
  assert.equal(await evaluate(`const toggle=[...document.querySelectorAll('[data-tree-toggle]')].find(b=>b.dataset.treeToggle===${JSON.stringify(node)});toggle.getAttribute('aria-expanded')`),'false');
  await evaluate(`[...document.querySelectorAll('[data-tree-toggle]')].find(b=>b.dataset.treeToggle===${JSON.stringify(node)}).click()`);
  assert.equal(await evaluate(`const toggle=[...document.querySelectorAll('[data-tree-toggle]')].find(b=>b.dataset.treeToggle===${JSON.stringify(node)});toggle.getAttribute('aria-expanded')==='true'&&document.getElementById(toggle.getAttribute('aria-controls')).querySelectorAll('[data-open-activity]').length>0`),true);
  await evaluate(`[...document.querySelectorAll('[data-activity-name]')].find(b=>b.value===${JSON.stringify(key)}).click()`);
  assert.equal(await evaluate(`[...document.querySelectorAll('[data-activity-name]')].find(b=>b.value===${JSON.stringify(key)}).checked`),true);
  assert.equal(await evaluate(`const ids=[...document.querySelectorAll('.event-band[data-event-id]')].map(b=>b.dataset.eventId);ids.length>0&&ids.every(id=>model().activities.find(a=>a.id===id).title===${JSON.stringify(title)})`),true);
  await evaluate(`document.querySelector('[data-clear-selection]').click()`);
 }
 assert.equal(await evaluate(`/(^|[^a-z])tramos?([^a-z]|$)/i.test(document.body.innerText)`),false);
 for(const width of [1600,1279,1280]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();
  const expected=460;
  await evaluate(`if(document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="filters"]').click()`);await settle();
  await evaluate(`document.querySelector('[data-panel="filters"] [data-panel-pin]').click()`);await settle();
  assert.equal(await evaluate(`document.querySelector('[data-panel="filters"]').getBoundingClientRect().width`),expected);
  await evaluate(`document.querySelector('[data-panel="filters"] [data-panel-pin]').click()`);await settle();
  assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
 }
 await evaluate(`document.querySelector('[data-panel="filters"] [data-panel-close]').click();if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="activities"]').click()`);await settle();
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});await evaluate(`document.activeElement.blur()`);await treeSearch('Matrículas');await settle();
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-icon-button')].filter(b=>bootstrap.Tooltip.getInstance(b)).length`),0,'Repintar el árbol no crea avisos');
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-date-actions>.planning-icon-button')].every(b=>{const r=b.getBoundingClientRect(),s=getComputedStyle(b);return r.width===28&&r.height===28&&s.borderWidth==='0px'&&getComputedStyle(b.querySelector('.bi')).fontSize==='14px'})`),true);
 await evaluate(`window.lazyIcon=document.querySelector('.planning-list-item [data-highlight]');lazyIcon.focus()`);await until(`!!bootstrap.Tooltip.getInstance(lazyIcon)`);
 await evaluate(`lazyIcon.blur()`);assert.equal(await evaluate(`bootstrap.Tooltip.getInstance(lazyIcon)`),null);
 await evaluate(`document.querySelector('[data-list-tab="all"]').click()`);
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-date-actions>.planning-icon-button')].every(b=>b.getBoundingClientRect().width===28&&!bootstrap.Tooltip.getInstance(b))`),true);
 await treeSearch('');await evaluate(`document.querySelector('[data-planning-view="gantt"]').click()`);
 console.log('Chrome: claves de periodo despliegan y filtran, paneles adaptables, acciones de 28 px y avisos solo al usarlos: OK.');
}
async function checkPanels29(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();showMonth('all')`);
 assert.equal(await evaluate(`document.querySelector('[data-list-tab="all"]').getAttribute('aria-pressed')`),'true');
 assert.equal(await evaluate(`document.querySelector('[data-list-tab="category"]').textContent`),'Por categoría');
 assert.equal(await evaluate(`!!document.querySelector('[data-planning-host="activity-footer"],.planning-panel-footer,[data-reset-selection],[data-view-results]')`),false);
 assert.equal(await evaluate(`!!document.querySelector('.planning-activity-tree')`),false);
 assert.equal(await evaluate(`const dates=[...document.querySelectorAll('[data-open-activity]')].map(b=>model().activities.find(a=>a.id===b.dataset.openActivity).start);dates.every((d,i)=>!i||dates[i-1]<=d)`),true);
 assert.match(await evaluate(`getComputedStyle(document.body).fontFamily`),/DM Sans/);
 await evaluate(`document.fonts.ready`);assert.equal(await evaluate(`document.fonts.check('15px "DM Sans"')`),true);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-panel="activities"] h2')).fontSize`),'22px');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-panel="activities"] [data-panel-close]')).borderRadius`),'50%');
 await treeSearch('Matrículas');
 assert.match(await evaluate(`document.querySelector('.planning-tree-date').textContent`),/2026 · .+/);
 await evaluate(`document.querySelector('[data-tree-add-date="'+activity(13).id+'"]').click()`);
 assert.deepEqual(await evaluate(`const f=document.querySelector('[data-planning-form]');({title:f.elements.title.value,category:f.elements.category.value,audience:f.elements.audience.value,start:f.elements.start.value,end:f.elements.end.value,calendars:f.querySelectorAll('[name="calendarIds"]:checked').length,areas:[...f.querySelectorAll('[name="areaIds"]:checked')].map(a=>a.value)})`),await evaluate(`const a=activity(13);({title:a.title,category:a.category,audience:a.audience,start:'',end:'',calendars:0,areas:a.areaIds})`));
 await key('Escape');
 await evaluate(`document.querySelector('[data-tree-add-category="matricula"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="category"]').value`),'matricula');await key('Escape');
 const count=await evaluate(`model().activities.filter(a=>!a.deletedAt&&a.category===activity(13).category&&a.title==='Matrículas').length`);
 await evaluate(`document.querySelector('[data-activity-name][value="matriculas"]').click();document.querySelector('[data-tree-rename="'+activity(13).id+'"]').click();const f=document.querySelector('[data-planning-form]');f.elements.title.value='Inscripciones agrupadas';f.requestSubmit()`);
 await until(`!document.querySelector('[data-planning-form]')`);
 assert.equal(await evaluate(`model().activities.filter(a=>a.title==='Inscripciones agrupadas').length`),count);
 assert.equal(await evaluate(`model().history.at(-1).batch.length`),count);
 assert.equal(await evaluate(`document.querySelector('[data-search]').value`),'Inscripciones agrupadas');
 assert.equal(await evaluate(`document.querySelector('[data-activity-name][value="inscripciones agrupadas"]').checked`),true);
 await evaluate(`document.querySelector('[data-panel-access="history"]').click();document.querySelector('[data-undo-change]:not(:disabled)').click();document.querySelector('[data-accept-confirmation]').click()`);
 await until(`activity(13).title==='Matrículas'`);
 await evaluate(`closeSurface();document.querySelector('[data-panel-access="activities"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-search]').value`),'Matrículas');assert.equal(await evaluate(`document.querySelector('[data-activity-name][value="matriculas"]').checked`),true);
 await evaluate(`document.querySelector('[data-clear-selection]').click()`);
 await treeSearch('');
 await evaluate(`document.querySelector('[data-category-filter][value="matricula"]').click();document.querySelector('[data-list-tab="all"]').click()`);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-open-activity]')].every(b=>model().activities.find(a=>a.id===b.dataset.openActivity).category==='matricula')`),true);
 await evaluate(`document.querySelector('[data-list-tab="category"]').click();document.querySelector('[data-clear-selection]').click()`);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-category-filter]')].every(n=>!n.checked)`),true);
 console.log('Chrome: Lista inicial cronológica, DM Sans, paneles, selección compartida, agregar fecha/categoría y renombrar con deshacer: OK.');
}
async function checkTreeDetails(){
 await treeSearch('matricula');
 await evaluate(`document.querySelector('[data-activity-name][value="matriculas"]').focus()`);await key('Enter');
 assert.equal(await evaluate(`document.querySelector('[data-category-filter][value="matricula"]').indeterminate`),true);
 await key(' ','Space',32);assert.equal(await evaluate(`document.querySelector('[data-activity-name][value="matriculas"]').checked`),false);
 await evaluate(`document.querySelector('[data-open-activity="'+activity(13).id+'"]').click()`);
 assert.match(await evaluate(`document.querySelector('.planning-dialog').textContent`),/Matrículas/);await key('Escape');
 await evaluate(`document.querySelector('[data-planning-host="activity-list"] [data-edit-current="'+activity(13).id+'"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="title"]').value`),'Matrículas');await key('Escape');
 const desktop=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-tree-desktop.png',Buffer.from(desktop.data,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-switch"]').parentElement===document.querySelector('[data-planning-host="visual-band"]')`),true);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-planning-host="visual-band"]>b')).display!=='none'&&document.querySelector('[data-planning-host="visual-band"]').getBoundingClientRect().height>=46`),true);
 await evaluate(`if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="activities"]').click()`);await until(`!!document.querySelector('[data-panel="activities"].show')`);
 assert.equal(await evaluate(`const p=document.querySelector('[data-panel="activities"] .offcanvas-body');p.scrollWidth<=p.clientWidth+1&&document.documentElement.scrollWidth<=innerWidth`),true);
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-date-actions>.planning-icon-button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=32&&r.height>=32&&getComputedStyle(b).visibility==='visible'})`),true);
 assert.equal(await evaluate(`const n=document.querySelector('.planning-name-heading'),label=n.querySelector('.planning-tree-label').getBoundingClientRect(),toggle=n.querySelector('.planning-tree-label-button').getBoundingClientRect(),actions=n.querySelector('.planning-tree-actions').getBoundingClientRect();label.width>=100&&actions.top-toggle.bottom>=11.9`),true);
 if(process.env.AXE_SOURCE_PATH){const violations=await evaluate(`axe.run(document.querySelector('[data-panel="activities"]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})))`);assert.deepEqual(violations,[]);console.log('axe: árbol desplegado a 390 px sin infracciones.');}
 const mobile=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-tree-mobile.png',Buffer.from(mobile.data,'base64'));
 await evaluate(`document.querySelector('[data-panel="activities"] [data-panel-close]').click()`);await until(`!document.querySelector('.offcanvas.show,.offcanvas.hiding,.offcanvas.showing')`);
 assert.equal(await evaluate(`document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')`),'false');
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 await treeSearch('');await evaluate(`document.querySelector('[data-clear-selection]').click();document.querySelector('[data-planning-view="gantt"]').click()`);
 console.log('Chrome: árbol con Enter/Espacio, detalle, edición y ancho móvil: OK.');
}
async function finishTile(){await evaluate(`document.querySelector('[data-activity-panel-done]').click()`);await until(`document.querySelector('[data-activity-selection-panel]').hidden`);}
async function checkSelectedDay(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();showMonth('all')`);
 for(const month of ['all','2026-04']){
  await evaluate(`showMonth('${month}')`);
  const sizes=[];
  for(const day of ['2026-04-05','2026-04-02']){
   const before=await evaluate(`const s=getComputedStyle(document.querySelector('[data-day="${day}"]'));({background:s.backgroundColor,border:s.borderColor,shadow:s.boxShadow})`);
   await evaluate(`document.querySelector('[data-day="${day}"]').click();closeSurface()`);
   const after=await evaluate(`const e=document.querySelector('[data-day="${day}"]'),s=getComputedStyle(e),n=e.querySelector('.range-day-number'),v=getComputedStyle(n);({background:s.backgroundColor,border:s.borderColor,shadow:s.boxShadow,pressed:e.getAttribute('aria-pressed'),numberBackground:v.backgroundColor,numberColor:v.color,radius:v.borderRadius,size:n.getBoundingClientRect().width})`);
   assert.deepEqual({background:after.background,border:after.border,shadow:after.shadow},before);
   assert.equal(after.pressed,'true');assert.equal(after.numberBackground,'rgb(0, 48, 96)');assert.equal(after.numberColor,'rgb(255, 255, 255)');assert.equal(after.radius,'50%');sizes.push(after.size);
  }
  assert.ok(sizes[1]>sizes[0]);
 }
 await treeSearch('Matrículas');
 await evaluate(`showMonth('2026-03');const a=model().activities.find(a=>a.title==='Matrículas'&&a.start==='2026-03-16');document.querySelector('[data-highlight="'+a.id+'"]').click();document.querySelector('[data-day="2026-03-16"]').click();closeSurface()`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-day="2026-03-16"]')).backgroundColor`),'rgb(255, 228, 92)');
 await call('Page.bringToFront');await evaluate(`document.querySelector('[data-day="2026-03-16"]').focus()`);await key('Tab');
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
 await until(`document.activeElement.matches('[data-day="2026-03-16"]')`);
 assert.equal(await evaluate(`document.querySelector('[data-day="2026-03-16"]').matches(':focus-visible')&&getComputedStyle(document.querySelector('[data-day="2026-03-16"]')).outlineStyle!=='none'`),true);
 await evaluate(`document.querySelector('[data-clear-selection]').click();document.querySelector('[data-planning-view="gantt"]').click();showMonth('2026-03')`);
 await treeSearch('');
 console.log('Chrome: día elegido solo en el número, feriados más grandes, resaltado amarillo y foco conservados: OK.');
}
async function checkTiles(){
 assert.equal(await evaluate(`const d=document.querySelector('[data-planning-host="own-direction"]').getBoundingClientRect(),a=document.querySelector('[data-planning-host="own-area"]').getBoundingClientRect(),b=document.querySelector('[data-planning-command="area"]').getBoundingClientRect();Math.abs(d.top-a.top)<3&&Math.abs(b.top-d.top)<3`),true);
 await evaluate(`document.querySelector('[data-planning-command="activity"]').click()`);
 assert.equal(await evaluate(`document.querySelectorAll('[data-activity-tile]').length`),3);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-activity-tile]')].every(b=>b.getAttribute('aria-expanded')==='false'&&document.getElementById(b.getAttribute('aria-controls')).hidden)`),true);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="areas"] [data-tile-count]').textContent`),'1');
 assert.equal(await evaluate(`new Set([...document.querySelectorAll('[data-activity-tile]')].map(b=>Math.round(b.getBoundingClientRect().top))).size`),1);
 assert.ok(await evaluate(`[...document.querySelectorAll('[data-activity-tile]')].every(b=>b.getBoundingClientRect().height<=82)`));
 await evaluate(`document.querySelector('[data-activity-tile="areas"]').click();document.querySelectorAll('[name="areaIds"]:checked').forEach(input=>input.click());document.querySelector('[name="areaIds"][value="area-institucional"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="title"]').closest('[inert]')!==null&&document.querySelector('.planning-dialog>header').inert`),true);
 await evaluate(`document.querySelector('[data-activity-panel-back]').focus();document.querySelector('[name="title"]').focus()`);
 await until(`document.activeElement.matches('[data-activity-panel-back]')`);
 await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:8});
 await until(`document.activeElement.matches('[data-activity-panel-done]')`);await key('Tab');
 await until(`document.activeElement.matches('[data-activity-panel-back]')`);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="areas"] [data-tile-summary]').textContent`),'Institucional');
 await finishTile();await until(`document.activeElement.matches('[data-activity-tile="areas"]')`);
 await evaluate(`document.querySelector('[data-activity-tile="calendars"]').click();[...document.querySelectorAll('[name="calendarIds"]')].slice(0,2).forEach(b=>b.click())`);
 assert.equal(await evaluate(`document.querySelector('[data-activity-section="areas"]').hidden`),true);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="calendars"] [data-tile-count]').textContent`),'2');
 assert.match(await evaluate(`document.querySelector('[data-activity-tile="calendars"] [data-tile-summary]').textContent`),/y 1 más/);
 await until(`const panel=document.querySelector('[data-activity-selection-panel]').getBoundingClientRect(),dialog=document.querySelector('.planning-dialog').getBoundingClientRect();Math.abs(panel.right-dialog.right)<1&&Math.abs(panel.width-400)<1&&Math.abs(panel.top-dialog.top)<1&&Math.abs(panel.height-dialog.height)<1`);
 assert.equal(await evaluate(`document.querySelector('.planning-activity-panel-body').scrollWidth<=document.querySelector('.planning-activity-panel-body').clientWidth+1`),true);
 const panelShot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-gantt-deps.png',Buffer.from(panelShot.data,'base64'));
 await evaluate(`document.querySelector('[data-activity-panel-back]').click()`);await until(`document.querySelector('[data-activity-selection-panel]').hidden`);
 await evaluate(`document.querySelector('[data-activity-tile="predecessors"]').click();const s=document.querySelector('[data-dependency-select]');s.value=activity(5).id;s.dispatchEvent(new Event('change',{bubbles:true}))`);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="predecessors"] [data-tile-count]').textContent`),'1');
 await evaluate(`document.querySelector('[data-remove-predecessor]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="predecessors"] [data-tile-summary]').textContent`),'Ninguna');
 await finishTile();
 assert.equal(await evaluate(`document.querySelectorAll('[data-activity-section]:not([hidden])').length`),0);
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await evaluate(`document.querySelector('[data-activity-tile="predecessors"]').click()`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-activity-selection-panel]')).animationName`),'none');await key('Escape');
 await until(`document.querySelector('[data-activity-selection-panel]').hidden&&document.activeElement.matches('[data-activity-tile="predecessors"]')`);
 await call('Emulation.setEmulatedMedia',{features:[]});
 const desktop=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-desktop.png',Buffer.from(desktop.data,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`new Set([...document.querySelectorAll('[data-activity-tile]')].map(b=>Math.round(b.getBoundingClientRect().top))).size`),3);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-activity-tile]')].every(b=>b.getBoundingClientRect().height<=54&&getComputedStyle(b.querySelector('[data-tile-summary]')).textOverflow==='ellipsis')`),true);
 assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth&&document.querySelector('.planning-dialog').scrollWidth<=document.querySelector('.planning-dialog').clientWidth+1`),true);
 const mobile=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-mobile.png',Buffer.from(mobile.data,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 await evaluate(`document.querySelector('[data-activity-tile="predecessors"]').click();const s=document.querySelector('[data-dependency-select]');s.value=activity(5).id;s.dispatchEvent(new Event('change',{bubbles:true}))`);await finishTile();
 await evaluate(`document.querySelector('[name="title"]').value='Actividad de mosaicos';document.querySelector('[data-planning-form]').requestSubmit()`);
 if(await evaluate(`!!document.querySelector('#planning-confirm-title')&&document.querySelector('#planning-confirm-title').textContent==='Fechas de la actividad'`))await evaluate(`document.querySelector('[data-accept-confirmation]').click()`);
 await until(`model().activities.some(a=>a.title==='Actividad de mosaicos')&&!document.querySelector('[data-planning-form]')`);
 const saved=await evaluate(`model().activities.find(a=>a.title==='Actividad de mosaicos')`);
 assert.equal(saved.calendarIds.length,2);assert.equal(saved.responsibilityType,'area');assert.equal(saved.areaIds.length,1);
 assert.deepEqual(saved.predecessorIds,[await evaluate(`activity(5).id`)]);
 const creation=await evaluate(`model().history.at(-1).id`);
 await evaluate(`document.querySelector('[data-panel-access="history"]').click();document.querySelector('[data-undo-change="${creation}"]').click();document.querySelector('[data-accept-confirmation]').click()`);
 await until(`!model().activities.some(a=>a.id==='${saved.id}')`);await evaluate(`closeSurface()`);
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click();showMonth('2026-03');edit(13)`);
 const history=await evaluate(`model().history.length`);
 await evaluate(`const s=document.querySelector('[data-dependency-select]');s.value=activity(17).id;s.dispatchEvent(new Event('change',{bubbles:true}))`);
 assert.match(await evaluate(`document.querySelector('[data-activity-section="predecessors"] [data-tile-error]').textContent`),/ciclo/);
 assert.equal(await evaluate(`document.querySelector('[data-activity-tile="predecessors"]').getAttribute('aria-expanded')`),'true');
 // También un error al guardar despliega la sección sin perder las otras selecciones.
 await finishTile();
 await evaluate(`const input=document.createElement('input');input.type='hidden';input.name='predecessorIds';input.value=activity(17).id;document.querySelector('[data-dependency-tags]').append(input);document.querySelector('[data-planning-form]').requestSubmit()`);
 if(await evaluate(`!!document.querySelector('#planning-confirm-title')&&document.querySelector('#planning-confirm-title').textContent==='Fechas de la actividad'`))await evaluate(`document.querySelector('[data-accept-confirmation]').click()`);
 await until(`document.querySelector('[data-activity-tile="predecessors"]').getAttribute('aria-expanded')==='true'&&!document.querySelector('[data-activity-section="predecessors"] [data-tile-error]').hidden`);
 assert.equal(await evaluate(`model().history.length`),history);await key('Escape');await until(`document.querySelector('[data-activity-selection-panel]').hidden`);
 assert.ok(await evaluate(`!!document.querySelector('[data-planning-form]')`));await until(`document.activeElement.matches('[data-activity-tile="predecessors"]')`);await key('Escape');
 console.log('Chrome: mosaicos plegados, exclusivos, resúmenes, conservación de valores, error de ciclo y diseño PC/celular: OK.');
}
async function benchmarkYear(){
 const result=await evaluate(`(async()=>{document.querySelector('[data-planning-view="year"]').click();const frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),{observer,target,options}=window.iconObserverForTest;const samples={enabled:[],disabled:[]};for(let i=0;i<12;i++){const enabled=i%4===0||i%4===3;if(enabled)observer.observe(target,options);else observer.disconnect();document.querySelector('[data-nav-year="1"]').click();await frame();const start=performance.now();document.querySelector('[data-nav-year="-1"]').click();await frame();if(i>=4)samples[enabled?'enabled':'disabled'].push(performance.now()-start);}observer.observe(target,options);const median=a=>{a.sort((x,y)=>x-y);return (a[1]+a[2])/2;};return {enabledMs:median(samples.enabled),disabledMs:median(samples.disabled)};})()`);
 console.log(`Chrome: cambio de año, mediana con observador ${result.enabledMs.toFixed(1)} ms; sin observador ${result.disabledMs.toFixed(1)} ms (${(result.enabledMs/result.disabledMs).toFixed(2)}×).`);
}
async function checkIcons(){
 await call('Page.bringToFront');await settle();
 await treeSearch('Matrículas');
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-icon-button')].every(b=>!!b.getAttribute('aria-label')&&!b.textContent.trim()&&!!b.querySelector('.bi[aria-hidden="true"]'))`),true);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-panel-access]')].map(b=>b.getAttribute('aria-label')).join(';')`),'Filtros;Actividades;Crear calendario;Almanaque;Historial');
 assert.ok(await evaluate(`document.fonts.check('18px bootstrap-icons')`));
 await evaluate(`document.querySelector('[aria-label="Filtros"]').blur();document.querySelector('[aria-label="Filtros"]').focus()`);
 assert.equal(await evaluate(`document.activeElement===document.querySelector('[aria-label="Filtros"]')`),true,JSON.stringify(await evaluate(`({active:document.activeElement?.outerHTML.slice(0,220),focus:document.hasFocus(),inert:document.querySelector('#app').inert,panels:[...document.querySelectorAll('.offcanvas')].map(e=>({panel:e.dataset.panel,classes:e.className})),tip:!!bootstrap.Tooltip.getInstance(document.querySelector('[aria-label="Filtros"]'))})`)));
 await until(`document.querySelector('.tooltip-inner')?.textContent==='Filtros'`);
 assert.equal(await evaluate(`document.querySelector('[aria-label="Filtros"]').getAttribute('aria-describedby')===document.querySelector('.tooltip').id`),true);
 await evaluate(`document.querySelector('[aria-label="Filtros"]').blur();document.querySelector('[aria-label="Filtros"]').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))`);
 await until(`document.querySelector('.tooltip-inner')?.textContent==='Filtros'`);
 await evaluate(`document.querySelector('[aria-label="Filtros"]').dispatchEvent(new MouseEvent('mouseout',{bubbles:true,relatedTarget:document.body}));window.oldIcon=document.querySelector('.planning-list-item [data-highlight]');oldIcon.focus()`);
 await until(`!!document.querySelector('.tooltip-inner')`);
 await evaluate(`document.querySelector('[data-nav-year="1"]').click()`);await settle();
 assert.equal(await evaluate(`!oldIcon.isConnected&&bootstrap.Tooltip.getInstance(oldIcon)===null`),true);
 assert.equal(await evaluate(`[...document.querySelectorAll('.tooltip')].every(t=>document.querySelector('[aria-describedby="'+t.id+'"]'))`),true);
 await evaluate(`document.querySelector('[data-nav-year="-1"]').click();showMonth('2026-03');document.querySelector('[aria-label="Almanaque"]').click()`);await settle();
 await evaluate(`window.oldClose=document.querySelector('[data-dismiss-dialog].planning-icon-button');oldClose.focus()`);
 await until(`document.querySelector('.tooltip-inner')?.textContent==='Cerrar'`);
 await key('Escape');await settle();
 await until(`!oldClose.isConnected&&bootstrap.Tooltip.getInstance(oldClose)===null&&document.activeElement.matches('[data-panel-access="almanac"]')`);
 await evaluate(`document.activeElement.blur()`);assert.equal(await evaluate(`document.querySelectorAll('.tooltip').length`),0);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="own-direction"]').title===document.querySelector('[data-planning-host="own-direction"]').textContent`),true);
 assert.ok(await evaluate(`document.querySelector('[data-planning-host="own-direction"]').getBoundingClientRect().width<=261`));
 await treeSearch('');
 console.log('Chrome: iconos con nombres accesibles, tooltip al enfocar y pasar el mouse, dispose tras repintar y cerrar: OK.');
}
async function checkHeader(){
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="visual-band"]').getBoundingClientRect().height`),30);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-planning-host="visual-band"]>b')).display`),'none');
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-switch"]').parentElement===document.querySelector('[data-planning-host="title-row"]')`),true);
 assert.ok(await evaluate(`document.querySelector('[data-planning-host="own-direction"]').getBoundingClientRect().height<=28`));
 for(const width of [1366,992]){await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await settle();assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true,`Desbordamiento a ${width}px`);}
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 assert.ok(await evaluate(`const colors=getComputedStyle(document.querySelector('[data-planning-host="own-direction"]').previousElementSibling).backgroundColor.match(/[0-9]+/g).map(Number),rgb=colors.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4),lum=rgb.reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);1.05/(lum+.05)>=4.5`));
 assert.deepEqual(await evaluate(`const r=document.querySelector('.v13-brand-logo').getBoundingClientRect();[r.width,r.height]`),[190,76]);
 await checkCorrection31();
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-planning-host="own-direction"]').previousElementSibling).color`),'rgb(255, 255, 255)');
 await evaluate(`document.querySelector('[data-panel-access="history"]').click();const pin=document.querySelector('[data-panel="history"] [data-panel-pin]');if(pin.getAttribute('aria-pressed')==='false')pin.click()`);
 assert.equal(await evaluate(`document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')`),'false');
 assert.equal(await evaluate(`document.querySelector('[data-panel="history"] [data-panel-pin]').getAttribute('aria-pressed')`),'true');
 await evaluate(`document.querySelector('[data-panel="history"] [data-panel-pin]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-panel="history"] [data-panel-pin]').getAttribute('aria-pressed')`),'false');
 await evaluate(`document.querySelector('[data-panel="history"] [data-panel-pin]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-panel="history"] [data-panel-pin]').getAttribute('aria-pressed')`),'true');
 await evaluate(`document.querySelector('[data-panel="history"] [data-undo-change]:not(:disabled)').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-accept-confirmation]').classList.contains('btn-danger')`),true);await key('Escape');
 await evaluate(`document.querySelector('[data-panel-access="activities"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-panel-access="history"]').getAttribute('aria-pressed')`),'false');
 await until(`document.querySelector('[data-panel="history"]').hidden&&!document.querySelector('.offcanvas.hiding,.offcanvas.showing')`);
 await treeSearch('Matrículas');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-tree-heading button')).fontSize`),'15px');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-list-row small')).fontSize`),'13px');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-tree-heading button')).fontSize`),'15px');await treeSearch('');
 const desktopShot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-desktop.png',Buffer.from(desktopShot.data,'base64'));
 assert.equal(await evaluate(`!!document.querySelector('[data-audience-filter]')`),false);
 assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-planning-host="admin-actions"] [data-planning-command]')].map(b=>b.dataset.planningCommand)`),['activity']);
 assert.equal(await evaluate(`document.querySelector('[data-planning-command="almanac"]').closest('.planning-panel-access-row')!==null&&document.querySelector('[data-planning-command="history"]').closest('.planning-panel-access-row')!==null`),true);
 await evaluate(`document.querySelector('[data-planning-command="area"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="directionId"]').value`),'direccion-1');await key('Escape');
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),true);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-panel-access]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=40&&r.width>=40&&b.querySelector('.bi[aria-hidden="true"]')&&!!b.getAttribute('aria-label')})`),true);
 assert.equal(await evaluate(`new Set([...document.querySelectorAll('[data-panel-access]')].map(b=>Math.round(b.getBoundingClientRect().top))).size`),1);
 assert.equal(await evaluate(`const row=document.querySelector('.planning-panel-access-row').getBoundingClientRect();[...document.querySelectorAll('[data-panel-access]')].every(b=>{const r=b.getBoundingClientRect();return r.left>=row.left&&r.right<=row.right})`),true);
 for(const kind of ['almanac','history']){
  await evaluate(`document.querySelector('[data-panel-access="${kind}"]').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-panel-access="${kind}"]').getAttribute('aria-pressed')`),'true');
  if(kind==='history')await evaluate(`document.querySelector('[data-panel="history"] [data-panel-close]').click()`);else await key('Escape');assert.equal(await evaluate(`document.querySelector('[data-panel-access="${kind}"]').getAttribute('aria-pressed')`),'false');
 }
 await evaluate(`document.querySelector('[data-panel-access="filters"]').click()`);await settle();
 const pressed=await evaluate(`document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')`);
 await evaluate(`document.querySelector('[data-panel-access="filters"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));document.querySelector('[data-panel-access="filters"]').click()`);await settle();
 assert.notEqual(await evaluate(`document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')`),pressed);
 await evaluate(`if(document.querySelector('[data-panel-access="filters"]').getAttribute('aria-pressed')==='true')document.querySelector('[data-panel="filters"] [data-panel-close]').click()`);await until(`!document.querySelector('.offcanvas.show,.offcanvas.showing,.offcanvas.hiding')`);
 const shot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-mobile.png',Buffer.from(shot.data,'base64'));
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click()`);
 console.log('Chrome: cabecera, dirección/área encadenadas y barra a 390 px: OK.');
}
async function checkCorrection31(){
 await evaluate(`for(const id of ['filters','activities']){const button=document.querySelector('[data-panel-access="'+id+'"]');if(button.getAttribute('aria-pressed')==='false')button.click();const pin=document.querySelector('[data-panel="'+id+'"] [data-panel-pin]');if(pin.getAttribute('aria-pressed')==='false')pin.click();}`);await settle();

 await call('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`const controls=[...document.querySelectorAll('[data-panel-access],[data-focus-month]')].filter(b=>b.getClientRects().length);controls.every(b=>b.closest('[data-planning-host="toolbar"]'))&&controls.every((b,i)=>{const r=b.getBoundingClientRect(),first=controls[0].getBoundingClientRect();return Math.abs(r.top+r.height/2-first.top-first.height/2)<1&&(!i||r.left>=controls[i-1].getBoundingClientRect().right)})`),true);
 assert.deepEqual(await evaluate(`[...document.querySelectorAll('[data-panel-access],[data-focus-month]')].filter(b=>b.getClientRects().length).map(b=>b.dataset.panelAccess||(b.classList.contains('planning-view-tabs')?'Vista':'Mes'))`),['filters','Mes','activities','calendar','almanac','history']);
 assert.equal(await evaluate(`const f=document.querySelector('[data-panel-access="filters"]').getBoundingClientRect(),m=document.querySelector('[data-focus-month]').getBoundingClientRect();Math.abs(m.left-f.right-16)<1&&document.querySelector('.planning-view-tabs').closest('.planning-calendar-wrapper')!==null`),true);
 assert.equal(await evaluate(`document.querySelectorAll('.planning-view-strip small').length`),0);
 assert.equal(await evaluate(`const s=document.querySelector('[data-institutional-view]'),d=document.getElementById(s.getAttribute('aria-describedby'));d.classList.contains('visually-hidden')&&d.textContent==='Perspectiva de visualización'`),true);
 await evaluate(`[...document.querySelectorAll('[data-view-info]')].find(b=>b.getClientRects().length).focus()`);await until(`document.querySelector('.tooltip-inner')?.textContent==='Perspectiva de visualización'`);
 assert.equal(await evaluate(`document.querySelector('.tooltip-inner').textContent===document.querySelector('#planning-view-description').textContent`),true);
 await evaluate(`document.activeElement.blur()`);assert.equal(await evaluate(`bootstrap.Tooltip.getInstance([...document.querySelectorAll('[data-view-info]')].find(b=>b.getClientRects().length))`),null);
 const geometry=await evaluate(`const l=document.querySelector('[data-dock="left"]>.docked-panel').getBoundingClientRect(),r=document.querySelector('[data-dock="right"]>.docked-panel:not([hidden])').getBoundingClientRect(),c=document.querySelector('.planning-content').getBoundingClientRect(),g=document.querySelector('.planning-calendar-wrapper').getBoundingClientRect();({left:l.width,right:r.width,center:c.width,calendar:g.width,leftGap:c.left-l.right,rightGap:r.left-c.right,overflow:document.documentElement.scrollWidth>innerWidth})`);
 assert.ok(geometry.left>=360&&geometry.right>=360&&geometry.left<=380&&geometry.right<=380,JSON.stringify(geometry));assert.ok(geometry.calendar>=640,JSON.stringify(geometry));assert.equal(geometry.overflow,false);
 assert.ok(Math.abs(geometry.leftGap-12)<1&&Math.abs(geometry.rightGap-12)<1,JSON.stringify(geometry));
 await evaluate(`document.querySelector('[data-panel="filters"] [data-panel-close]').click()`);await settle();
 assert.equal(await evaluate(`document.querySelector('[data-dock="right"]').getBoundingClientRect().width`),460);
 await evaluate(`document.querySelector('[data-panel-access="filters"]').click()`);await settle();
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-strip"]').parentElement===document.querySelector('[data-planning-host="context"]')&&document.querySelector('[data-planning-host="view-switch"]').parentElement===document.querySelector('[data-planning-host="visual-band"]')&&document.documentElement.scrollWidth<=innerWidth`),true);
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 console.log('Chrome: una fila de herramientas, ayuda accesible y diferida, calendario de '+geometry.calendar+' px a 1440, separaciones de 12 px y disposición móvil conservada: OK.');
}
async function checkTwenty(){
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();showMonth('all');if(document.querySelector('[data-panel-access="activities"]').getAttribute('aria-pressed')==='false')document.querySelector('[data-panel-access="activities"]').click()`);
 await settle();
 await treeSearch('');
 assert.equal(await evaluate(`!!document.querySelector('[data-show-mode], [data-name-search], [data-category-search]')`),false);
 assert.equal(await evaluate(`[...document.querySelectorAll('.planning-activity-tree>li>div>[data-tree-toggle]')].every(b=>b.getAttribute('aria-expanded')==='false')`),true);
 await evaluate(`document.querySelector('[data-category-filter][value="matricula"]').focus()`);await key('ArrowRight');
 await until(`document.querySelector('[data-planning-host="activity-list"]').getAnimations({subtree:true}).length===0`);
 assert.equal(await evaluate(`document.querySelector('[data-tree-toggle="category:matricula"]').getAttribute('aria-expanded')`),'true');await key('Enter');
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-activity-name]')].every(n=>n.checked)&&!!document.querySelector('[data-category-filter]:not(:checked)')`),true);
 await evaluate(`document.querySelector('[data-activity-name]:checked').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-category-filter][value="matricula"]').indeterminate`),true);
 await evaluate(`document.querySelector('[aria-label="Quitar selección y resaltados"]').click()`);
 assert.equal(await evaluate(`[...document.querySelectorAll('[data-category-filter]')].every(b=>!b.checked&&!b.indeterminate)`),true);
 assert.ok(await evaluate(`document.querySelectorAll('.event-band').length>0`));
 await treeSearch('2026-03-16');
 assert.ok(await evaluate(`document.querySelectorAll('.planning-tree-date').length>0&&[...document.querySelectorAll('[data-tree-toggle]')].every(b=>b.getAttribute('aria-expanded')==='true')`));
 assert.equal(await evaluate(`document.querySelector('[data-open-activity]').getAttribute('aria-label').includes('16 mar.')`),true);
 if(process.env.AXE_SOURCE_PATH){await call('Runtime.evaluate',{expression:await readFile(process.env.AXE_SOURCE_PATH,'utf8')});const violations=await evaluate(`axe.run(document.querySelector('[data-panel="activities"]'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','best-practice']}}).then(r=>r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>n.target)})))`);assert.deepEqual(violations,[]);console.log('axe: panel Actividades con árbol, búsqueda y acciones sin infracciones.');}
 await treeSearch('');
 assert.equal(await evaluate(`/\b(prueba|simulación|demostración|transversal)\b/i.test(document.body.innerText)`),false);
 assert.equal(await evaluate(`model().calendars.some(c=>c.id==='provisional-2026-ing-octubre')`),false);
 const ratio=await evaluate(`const h=document.querySelector('.range-day.almanac-day .range-day-number'),n=document.querySelector('.range-day:not(.almanac-day) .range-day-number');parseFloat(getComputedStyle(h).fontSize)/parseFloat(getComputedStyle(n).fontSize)`);
 assert.ok(Math.abs(ratio-1.25)<.01);
 await evaluate(`document.querySelector('[data-day="2026-03-23"]').click()`);
 const desktop=await evaluate(`parseFloat(getComputedStyle(document.querySelector('.planning-day-item')).fontSize)`);assert.ok(desktop>=14.2);
 await call('Emulation.setDeviceMetricsOverride',{width:760,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.planning-day-item')).fontSize`),'13px');
 await evaluate(`closeSurface()`);
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click();showMonth('2026-03')`);
 console.log('Chrome: filtros combinados y todos desmarcados, almanaque 1,25×, detalle PC/móvil, textos y octubre: OK.');
}
async function checkActivityForms(){
 await evaluate(`document.querySelector('[data-planning-command="calendar"]').click();const f=document.querySelector('[data-planning-form]');f.elements.name.value='Calendario prueba formulario';f.elements.start.value='2026-05-10';f.elements.end.value='2026-05-20';f.requestSubmit()`);
 await until(`!document.querySelector('[data-planning-form]')`);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-title"]').textContent==='Calendario prueba formulario'`),true);
 assert.equal(await evaluate(`document.querySelector('[data-edit-calendar]').closest('[data-planning-host="title-line"]')!==null`),true);
 await evaluate(`document.querySelector('[data-planning-command="activity"]').click()`);
 const own='demo-vida-estudiantil';
 assert.equal(await evaluate(`document.querySelector('[name="start"]').value`),'2026-05-10');
 assert.equal(await evaluate(`document.querySelector('[name="end"]').closest('label').hidden&&document.querySelector('[data-single-date]').checked`),true);
 assert.equal(await evaluate(`document.querySelector('[name="areaIds"]:checked').value`),own);
 assert.equal(await evaluate(`document.querySelectorAll('[name="calendarIds"]:checked').length`),1);
 assert.equal(await evaluate(`!!document.querySelector('[data-responsibility-type]')`),false);
 await evaluate(`const f=document.querySelector('[data-planning-form]');f.elements.title.value='Actividad fuera de vista';f.elements.audience.value='internal';f.elements.start.value='2027-02-02';f.querySelector('[data-activity-tile="areas"]').click();f.querySelectorAll('[name="areaIds"]:checked').forEach(input=>input.click());f.querySelector('[name="areaIds"][value="area-institucional"]').click()`);
 assert.equal(await evaluate(`[...document.querySelectorAll('[name="areaIds"]:checked')].map(input=>input.value).join(',')`),'area-institucional');
 await finishTile();
 await evaluate(`document.querySelector('[data-planning-form]').requestSubmit()`);
 await until(`document.querySelector('#planning-confirm-title')?.textContent==='Fechas de la actividad'`);
 assert.match(await evaluate(`document.querySelector('#planning-confirm-message').textContent`),/Queda fuera.*Calendario prueba formulario.*no se verá/);
 assert.equal(await evaluate(`document.querySelector('button[data-cancel-confirmation]').textContent`),'Corregir fechas');
 await evaluate(`document.querySelector('button[data-cancel-confirmation]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="title"]').value`),'Actividad fuera de vista');
 await evaluate(`document.querySelector('[data-planning-form]').requestSubmit();document.querySelector('[data-accept-confirmation]').click()`);
 await until(`!!document.querySelector('[data-reveal-activity]')`);
 assert.match(await evaluate(`document.querySelector('[data-planning-host="notice"]').textContent`),/No aparece.*fechas/);
 const saved=await evaluate(`model().activities.find(a=>a.title==='Actividad fuera de vista')`);
 assert.equal(saved.end,'2027-02-02');assert.equal(saved.responsibilityType,'area');
 await evaluate(`document.querySelector('[data-reveal-activity]').click()`);
 await until(`document.querySelector('[data-focus-month]').value==='2027-02'&&!!document.querySelector('.highlighted-row')`);
 assert.match(await evaluate(`document.querySelector('.highlighted-row').textContent`),/Administrativa/);
 await evaluate(`document.querySelector('.highlighted-row [data-gantt-edit]').click();document.querySelector('[data-single-date]').click()`);
 assert.equal(await evaluate(`document.querySelector('[name="end"]').closest('label').hidden`),false);
 await evaluate(`document.querySelector('[data-activity-tile="areas"]').click();document.querySelector('[name="areaIds"][value="area-institucional"]').click();document.querySelector('[name="areaIds"]:not([value="area-institucional"])').click()`);await finishTile();
 await evaluate(`document.querySelector('[name="end"]').value='2027-02-04';document.querySelector('[data-planning-form]').requestSubmit();document.querySelector('[data-accept-confirmation]').click()`);
 await until(`!document.querySelector('[data-planning-form]')`);
 assert.equal(await evaluate(`model().activities.find(a=>a.id==='${saved.id}').end`),'2027-02-04');
 assert.equal(await evaluate(`model().activities.find(a=>a.id==='${saved.id}').responsibilityType`),'area');
 await treeSearch(saved.title);
 await evaluate(`document.querySelector('[data-planning-view="year"]').click();document.querySelector('[data-open-activity="${saved.id}"]').click();document.querySelector('[data-edit-current]').click();const s=document.querySelector('[data-institutional-view]');s.value='academic';s.dispatchEvent(new Event('change',{bubbles:true}));document.querySelector('[data-planning-form]').requestSubmit();document.querySelector('[data-accept-confirmation]').click()`);
 await until(`!!document.querySelector('[data-reveal-activity]')`);
 assert.match(await evaluate(`document.querySelector('[data-planning-host="notice"]').textContent`),/filtros seleccionados/);
 await evaluate(`document.querySelector('[data-reveal-activity]').click()`);
 await until(`!!document.querySelector('.highlighted-band[data-event-id="${saved.id}"]')`);
 assert.equal(await evaluate(`document.querySelector('[data-institutional-view]').value`),'all');
 await call('Page.reload');await until(`!!document.querySelector('[data-planning-host="own-area"]')`);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="own-area"]').textContent`),'Vida Estudiantil');
 assert.match(await evaluate(`document.querySelector('[data-planning-host="own-direction"]').textContent`),/Formaci\u00f3n Humana/);
 console.log('Chrome: propuestas, fecha única, áreas, confirmación de fechas, aviso y Ver actividad, Tu área persistente: OK.');
}
async function checkGanttCorrections(){
 assert.equal(await evaluate(`!!document.querySelector('[data-gantt-presentation],.gantt-summary-row,.gantt-summary-bar')`),false);
 assert.equal(await evaluate(`document.querySelectorAll('[data-gantt-key]').length`),123);
 assert.equal(await evaluate(`const p=row(17).querySelector('[data-predecessor-cell]').getBoundingClientRect(),t=row(17).querySelector('.isur-gantt-task').getBoundingClientRect();p.left>=t.left&&p.right<=t.right`),true);
 assert.equal(await evaluate(`row(17).querySelector('.isur-gantt-name').title`),'Bienvenida a alumnos');
 assert.ok(await evaluate(`document.querySelector('[data-gantt-scroll]').getBoundingClientRect().height>=520`));
 for(const value of ['year','month','weeks','months']){
  await evaluate(`scale('${value}')`);await settle();
  assert.equal(await evaluate(`const t=document.querySelector('.isur-gantt-head-track').getBoundingClientRect(),headers=[...document.querySelectorAll('.isur-gantt-month')],px=parseFloat(document.querySelector('.isur-gantt-canvas').style.getPropertyValue('--day-width')),first=headers[0].dataset.ganttMonthStart;headers.every((h,i)=>{const r=h.getBoundingClientRect(),days=(Date.parse(h.dataset.ganttMonthStart)-Date.parse(first))/86400000;return Math.abs(r.left-t.left-days*px)<.1&&(!i||Math.abs(headers[i-1].getBoundingClientRect().right-r.left)<.1)&&h.scrollWidth<=h.clientWidth+1&&!h.textContent.includes('…')&&/^(Ene|Feb|Mar|Abr|May|Jun|Jul|Ago|Sep|Oct|Nov|Dic)/.test(h.textContent)})`),true);
 }
 // Captura real del puntero: soltar fuera o perder foco no deja la mano pegada.
 await evaluate(`const p=document.querySelector('[data-gantt-scroll]');p.scrollLeft=1000;p.scrollTop=300;p.dispatchEvent(new Event('scroll'))`);await settle();
 for(const blur of [false,true]){
  const p=await evaluate(`const p=document.querySelector('[data-gantt-scroll]'),r=p.getBoundingClientRect(),w=+document.querySelector('.isur-gantt-resizer').getAttribute('aria-valuenow');({x:r.left+w+60,y:r.top+130,out:Math.min(innerWidth-5,r.right+50)})`);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});
  await call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,x:p.x,y:p.y});
  assert.equal(await evaluate(`document.querySelector('[data-gantt-scroll]').classList.contains('grabbing')&&[...document.querySelectorAll('[data-gantt-key],[data-gantt-scroll]')].some(n=>n.hasPointerCapture(1))`),true);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',button:'left',buttons:1,x:p.out,y:p.y-25});
  if(blur)await evaluate(`window.dispatchEvent(new Event('blur'))`);
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:p.out,y:p.y-25});await settle();
  const position=await evaluate(`const p=document.querySelector('[data-gantt-scroll]');[p.scrollLeft,p.scrollTop]`);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',buttons:0,x:p.x-40,y:p.y+20});await settle();
  assert.deepEqual(await evaluate(`const p=document.querySelector('[data-gantt-scroll]');[p.scrollLeft,p.scrollTop]`),position);
  assert.equal(await evaluate(`document.querySelector('[data-gantt-scroll]').classList.contains('grabbing')`),false);
 }
 // La misma instancia permanece operativa en pantalla completa y conserva la consulta.
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click()`);await until(`!!document.querySelector('.gantt-fullscreen-shell')`);await settle();
 assert.equal(await evaluate(`const r=document.querySelector('.gantt-fullscreen-shell').getBoundingClientRect();r.left===0&&r.top===0&&r.width===innerWidth&&r.height===innerHeight`),true,JSON.stringify(await evaluate(`const r=document.querySelector('.gantt-fullscreen-shell').getBoundingClientRect();({x:r.x,y:r.y,w:r.width,h:r.height,win:[innerWidth,innerHeight],client:document.documentElement.clientWidth,overflow:document.body.style.overflow})`)));
 assert.ok(await evaluate(`document.querySelector('[data-gantt-scroll]').clientHeight>600`));
 await evaluate(`const s=document.querySelector('[data-gantt-focus-month]');s.value='2026-03';s.dispatchEvent(new Event('change',{bubbles:true}));scale('month');cell(17)`);
 await key('Escape');assert.equal(await evaluate(`!!document.querySelector('.gantt-fullscreen-shell')&&!document.querySelector('.gantt-dependency-modal')`),true);
 await evaluate(`edit(17)`);await until(`document.activeElement.closest('.planning-modal')!==null`);
 await key('Escape');assert.equal(await evaluate(`!!document.querySelector('.gantt-fullscreen-shell')`),true);
 await key('Escape');await until(`!document.querySelector('.gantt-fullscreen-shell')`);
 assert.equal(await evaluate(`document.querySelector('[data-focus-month]').value`),'2026-03');assert.equal(await evaluate(`document.querySelector('[data-gantt-scale="month"]').classList.contains('active')`),true);
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click();scale('months');const p=document.querySelector('[data-gantt-scroll]');p.scrollLeft=1400;p.scrollTop=700;p.dispatchEvent(new Event('scroll'))`);await settle();
 const position=await evaluate(`const p=document.querySelector('[data-gantt-scroll]');[p.scrollLeft,p.scrollTop]`);
 const fullShot=await call('Page.captureScreenshot',{format:'png'});await writeFile('.tmp-query-mobile.png',Buffer.from(fullShot.data,'base64'));
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click()`);await settle();
 assert.deepEqual(await evaluate(`const p=document.querySelector('[data-gantt-scroll]');[p.scrollLeft,p.scrollTop]`),position);
 assert.equal(await evaluate(`document.body.style.overflow`),'');
 await evaluate(`showMonth('all');scale('months');const p=document.querySelector('[data-gantt-scroll]');p.scrollLeft=0;p.scrollTop=0;p.dispatchEvent(new Event('scroll'))`);await settle();
}
async function checkMobileGantt(){
 await evaluate(`document.querySelector('[data-gantt-fullscreen]').click();cell(17)`);
 await call('Emulation.setDeviceMetricsOverride',{width:760,height:1000,deviceScaleFactor:1,mobile:false});
 await until(`document.querySelector('[data-planning-view="gantt"]').getAttribute('aria-disabled')==='true'&&document.querySelector('[data-planning-host="gantt"]').hidden`);
 assert.equal(await evaluate(`!!document.querySelector('.gantt-fullscreen-shell,.gantt-dependency-modal')`),false);
 assert.equal(await evaluate(`document.body.style.overflow`),'');
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="notice"]').textContent`),GANTT_MOBILE_MESSAGE);
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click()`);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="notice"]').textContent`),GANTT_MOBILE_MESSAGE);
 assert.equal(await evaluate(`document.querySelector('[data-planning-host="gantt"]').hidden`),true);
 await call('Emulation.setDeviceMetricsOverride',{width:761,height:1000,deviceScaleFactor:1,mobile:false});
 await until(`document.querySelector('[data-planning-view="gantt"]').getAttribute('aria-disabled')==='false'`);
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click()`);await until(`!document.querySelector('[data-planning-host="gantt"]').hidden`);
 await call('Emulation.setDeviceMetricsOverride',{width:1600,height:1000,deviceScaleFactor:1,mobile:false});await settle();
}

async function checkAlmanac(){await checkFilters34();await installPageTools();await evaluate(`showMonth('2026-03')`);}

async function installPageTools(){
 await evaluate(`document.querySelector('[data-planning-view="gantt"]').click();window.closeSurface=()=>{const close=document.querySelector('button[data-dismiss-dialog]')||document.querySelector('[data-panel="history"] [data-panel-close]');close?.click();};window.model=()=>JSON.parse(localStorage.getItem('isur:planificacion:prueba-v1_3-consultas-v5'));window.activity=n=>model().activities.find(a=>a.activityNumber===n);window.row=n=>[...document.querySelectorAll('[data-gantt-key]')].find(r=>r.querySelector('.isur-gantt-id').textContent===String(n));window.edit=n=>row(n).querySelector('[data-gantt-edit]').click();window.cell=n=>row(n).querySelector('[data-predecessor-cell]').click();window.search=q=>{const input=document.querySelector('[data-modal-search]');input.value=q;input.dispatchEvent(new Event('input',{bubbles:true}));};window.saveModal=()=>document.querySelector('[data-predecessor-modal]').requestSubmit();window.showMonth=m=>{const s=document.querySelector('[data-focus-month]');s.value=m;s.dispatchEvent(new Event('change',{bubbles:true}));};window.scale=value=>document.querySelector('[data-gantt-scale="'+value+'"]').click();`);
}
