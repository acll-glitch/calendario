// Chrome real, perfil aislado y datos de prueba: nunca usa el localStorage del usuario.
// Ejecutar: npm run test:browser. CHROME_PATH indica otro Chromium; R7_RESUME=1 retoma casos pendientes.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const artifacts=path.join(root,'.ronda7-browser');
const profile=path.join(artifacts,`perfil-${Date.now()}`);
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(chrome,'Indica CHROME_PATH con la ruta de Chrome o Edge.');
await mkdir(profile,{recursive:true});
// CDP por tuberias: funciona tambien cuando el entorno bloquea sockets locales.
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-pipe',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
let browserLog='';browser.stderr.on('data',chunk=>browserLog+=chunk);browser.on('error',error=>browserLog+=error.message);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label){for(let i=0;i<120;i++){try{const value=await fn();if(value)return value;}catch{}await delay(100);}throw Error(`Tiempo agotado: ${label}`);}
const previous=process.env.R7_RESUME==='1'?JSON.parse(await readFile(path.join(artifacts,'resultado.json'),'utf8')):null;
assert.ok(!previous?.errors?.length,'Solo se retoman reportes sin errores de la aplicación.');
const report=previous?.cases||[],errors=[];
let sequence=0,sessionId,current='inicio',buffer='';const pending=new Map();
browser.stdio[3].on('error',error=>{for(const task of pending.values())task.reject(error);pending.clear();});
const send=(method,params={},browserCommand=false)=>new Promise((resolve,reject)=>{
 const id=++sequence;const timer=setTimeout(()=>{pending.delete(id);reject(Error(`CDP: ${method}: ${browserLog}`));},15000);
 pending.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});
 browser.stdio[3].write(JSON.stringify({id,method,params,...(sessionId&&!browserCommand?{sessionId}:{})})+'\0');
});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2','.json':'application/json'};
async function messageReceived(message){
 if(message.id){const task=pending.get(message.id);if(task){pending.delete(message.id);message.error?task.reject(Error(JSON.stringify(message.error))):task.resolve(message.result);}return;}
 if(message.method==='Fetch.requestPaused'){
  const {requestId,request}=message.params;
  try{
   const url=new URL(request.url);assert.equal(url.origin,'http://isur.test');
   const filename=path.resolve(root,'.'+decodeURIComponent(url.pathname));assert.ok(filename.startsWith(path.resolve(root)+path.sep));
   const body=await readFile(filename);
   await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:types[path.extname(filename)]||'application/octet-stream'},{name:'Cache-Control',value:'no-store'}],body:body.toString('base64')});
  }catch(error){errors.push({case:current,resource:request.url,error:error.message});await send('Fetch.fulfillRequest',{requestId,responseCode:404,body:''});}
 }
 if(message.method==='Runtime.exceptionThrown')errors.push({case:current,exception:message.params.exceptionDetails});
 if(message.method==='Runtime.consoleAPICalled'&&message.params.type==='error')errors.push({case:current,console:message.params.args});
 if(message.method==='Log.entryAdded'&&message.params.entry.level==='error')errors.push({case:current,log:message.params.entry});
}
browser.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let index;while((index=buffer.indexOf('\0'))>=0){const json=buffer.slice(0,index);buffer=buffer.slice(index+1);if(json)void messageReceived(JSON.parse(json)).catch(error=>errors.push({case:current,driver:error.message}));}});
try{
 await send('Browser.getVersion');
 const {targetId}=await send('Target.createTarget',{url:'about:blank'},true);
 ({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true},true));
 await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
 async function evaluate(expression){const result=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;}
 const click=selector=>evaluate(`(async()=>{const button=[...document.querySelectorAll(${JSON.stringify(selector)})].find(n=>n.checkVisibility()&&!n.closest('[hidden],[inert]'));if(!button)throw Error('Falta el control visible: '+${JSON.stringify(selector)});button.scrollIntoView({block:'nearest'});await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));button.focus({preventScroll:true});button.click();})()`);
 const ready=()=>until(()=>evaluate(`!window.__r7Navigating && document.readyState==='complete' && !!document.querySelector('[data-planning-host="view-count"]')?.textContent && !!document.querySelector('.month-card')`),'calendario');
 async function load(url){await evaluate('window.__r7Navigating=true');await send('Page.navigate',{url});await ready();await delay(80);}
 async function reload(){await evaluate('window.__r7Navigating=true');await send('Page.reload');await ready();}
 await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
 const visible=`n=>n.checkVisibility({contentVisibilityAuto:true})&&!n.closest('[hidden],[inert]')`;
 const topSheet=`[...document.querySelectorAll('.offcanvas.show[aria-modal="true"]')].filter(${visible}).at(-1)`;
 async function settled(){await until(()=>evaluate(`!document.querySelector('.offcanvas.showing,.offcanvas.hiding')&&[...document.querySelectorAll('.offcanvas')].every(n=>n.getAnimations().every(a=>a.playState!=='running'))`),'transición');await evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);}
 async function sheet(side){
  await settled();
  const info=await evaluate(`(()=>{const n=${topSheet};if(!n)return null;const r=n.getBoundingClientRect(),backdrop=[...document.querySelectorAll('.offcanvas-backdrop.show')].at(-1);return {id:n.id,bootstrap:!!bootstrap.Offcanvas.getInstance(n),header:!!n.querySelector(':scope>.offcanvas-header'),panel:n.classList.contains('as-group'),top:r.top,left:r.left,right:r.right,width:r.width,height:r.height,viewport:innerWidth,backdrop:backdrop&&+getComputedStyle(backdrop).opacity,title:n.querySelector('h2')?.textContent};})()`);
  assert.ok(info,current);assert.equal(info.bootstrap,true,current);assert.equal(info.header,true,current);assert.equal(info.panel,false,current);
  assert.ok(Math.abs(info.top)<1&&Math.abs(info.height-900)<1,`${current}: altura ${JSON.stringify(info)}`);
  assert.ok(info.backdrop>0,`${current}: fondo atenuado`);
  if(info.viewport===375)assert.equal(info.width,375,current);
  else assert.ok(info.width>=400&&info.width<=470,`${current}: ancho ${info.width}`);
  assert.ok(side==='left'?Math.abs(info.left)<1:Math.abs(info.right-info.viewport)<1,`${current}: lado ${side} ${JSON.stringify(info)}`);
  return info;
 }
 async function closeSheet(method='escape'){
  if(method==='escape')await evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  else await evaluate(`(()=>{const layer=${topSheet};const button=layer.querySelector(${JSON.stringify(method==='back'?'[data-filter-layer-back],[data-activity-panel-back]':method==='cancel'?'[data-cancel-form]':'[data-filter-layer-close],[data-activity-panel-done]')});button.focus({preventScroll:true});button.click();})()`);
  await settled();
 }
 async function panel(id){await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.abrir',${JSON.stringify(id)})`);await delay(50);}
 async function screenshot(name){const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,name+'.png'),Buffer.from(shot.data,'base64'));}
 for(const page of ['administracion','publico'])for(const role of ['administrativo','alumno','publico'])for(const width of [1366,1920,375])for(const theme of ['light','dark']){
  current=`${page}-${role}-${width}-${theme}`;
  if(report.some(entry=>entry.case===current))continue;
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  // Limpiar antes de que AppStudio lea preferencias; pagehide puede guardar el caso anterior.
  const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.clear();localStorage.setItem('isur:calendario:tema',${JSON.stringify(theme)})`});
  await load(`http://isur.test/${page}.html?rol=${role}`);
  await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  const identity=await evaluate(`(()=>{const title=document.querySelector('.planning-studio-identity h1'),sub=document.querySelector('[data-view-heading]');return {title:getComputedStyle(title).fontSize,weight:getComputedStyle(title).fontWeight,sub:getComputedStyle(sub).fontSize,cut:title.scrollWidth>title.clientWidth};})()`);
  assert.deepEqual([identity.title,identity.weight,identity.sub],['16px','600','12px'],current);if(width!==375)assert.equal(identity.cut,false,`${current}: título completo`);
  await panel('actividades');await click('[data-list-tab="all"]');
  const dates=await evaluate(`[...document.querySelectorAll('[data-planning-host="activity-list"] .planning-occurrence-dates,[data-planning-host="activity-list"] .badge')].filter(${visible}).map(n=>{const r=n.getBoundingClientRect(),parent=n.closest('.planning-list-row').getBoundingClientRect();return {text:n.textContent,overflow:getComputedStyle(n).textOverflow,clipped:n.scrollWidth>n.clientWidth+1||r.right>parent.right+1||r.left<parent.left-1};})`);
  assert.ok(dates.length>0,current);for(const d of dates){assert.notEqual(d.overflow,'ellipsis',current);assert.equal(d.clipped,false,`${current}: fecha/insignia cortada ${d.text}`);}
  const first=await evaluate(`document.querySelector('[data-highlight]').dataset.highlight`);
  const before=await evaluate(`(()=>{const r=document.querySelector('[data-highlight]').getBoundingClientRect();return [r.width,r.height];})()`);
  await click(`[data-highlight="${first}"]`);
  const active=await evaluate(`(()=>{const b=document.querySelector('[data-highlight][aria-pressed="true"]'),s=getComputedStyle(b),r=b.getBoundingClientRect();return {color:getComputedStyle(b.querySelector('.bi')).color,bg:s.backgroundColor,size:[r.width,r.height],clear:document.querySelector('[data-clear-selection]').className,icon:!!document.querySelector('[data-clear-selection] .bi-x-circle'),text:document.querySelector('[data-clear-label]').textContent};})()`);
  assert.deepEqual(active.size,before,current);assert.notEqual(active.color,active.bg,current);assert.equal(active.color,'rgb(255, 255, 255)',current);assert.match(active.clear,/btn-outline-primary/);assert.equal(active.icon,true,current);assert.equal(active.text,'Quitar resaltados (1)',current);
  await click('[data-clear-selection]');assert.equal(await evaluate(`document.querySelector('[data-clear-selection]').hidden`),true,current);
  if(role==='administrativo'){
   const direct=await evaluate(`[...document.querySelectorAll('.planning-date-actions [data-edit-current]')].some(${visible})`);
   if(direct)await click('.planning-date-actions [data-edit-current]');
   else{await click('.planning-date-actions [data-row-more]');await click('.dropdown-menu.show [data-edit-current]');}
   await sheet('right');assert.ok(await evaluate(`!!(${topSheet}).querySelector('[data-activity-tile]')`),current);await closeSheet('cancel');
  }
  await click('[data-list-tab="category"]');
  await evaluate(`(()=>{const n=document.querySelector('[data-search]');n.value='a';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const names=await evaluate(`[...document.querySelectorAll('.planning-name-heading .planning-tree-label')].filter(${visible}).map(n=>({width:n.getBoundingClientRect().width,title:n.title,text:n.textContent,overflow:getComputedStyle(n).textOverflow}))`);
  assert.ok(names.length>0,current);for(const n of names){assert.ok(n.width>=70,`${current}: nombre de ${n.width}px`);assert.equal(n.title,n.text,current);assert.equal(n.overflow,'ellipsis',current);}
  if(role==='administrativo'){
   const more=await evaluate(`[...document.querySelectorAll('.planning-name-heading [data-row-more]')].find(${visible})?.dataset.rowMore`);
   if(more){
    await click(`.planning-name-heading [data-row-more="${more}"]`);await delay(100);
    const menu=await evaluate(`(()=>{const m=document.querySelector('.dropdown-menu.show'),r=m.getBoundingClientRect();return {visible:m.checkVisibility(),left:r.left,right:r.right,bottom:r.bottom};})()`);
    assert.equal(menu.visible,true,current);assert.ok(menu.left>=0&&menu.right<=width&&menu.bottom<=900,`${current}: menú dentro de pantalla`);
    await click('.planning-name-heading .dropdown-menu.show [data-tree-rename]');await sheet('right');await closeSheet('cancel');
    assert.equal(await evaluate(`document.activeElement.dataset.rowMore`),more,`${current}: foco al menú de origen`);
   }
  }
  if(page==='administracion')await screenshot(current+'-categorias');
  await evaluate(`(()=>{const n=document.querySelector('[data-search]');n.value='';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  if(width===375)await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.cerrar','actividades')`);
  await evaluate(`(()=>{const n=[...document.querySelectorAll('.range-day[data-day]')].find(n=>n.getAttribute('aria-label').includes(':'));n.focus({preventScroll:true});n.click();})()`);await sheet('right');
  if(role==='administrativo'){
   const dayId=await evaluate(`(${topSheet}).id`);await evaluate(`(${topSheet}).querySelector('[data-activity-day]').click()`);await sheet('right');
   await closeSheet('escape');assert.equal((await sheet('right')).id,dayId,current);assert.equal(await evaluate(`document.activeElement.hasAttribute('data-activity-day')`),true,current);
  }
  await closeSheet('back');
  if(role==='administrativo'){
   await panel('actividades');await click('[data-planning-host="tools"] [data-planning-command="activity"]');await sheet('right');
   const formId=await evaluate(`(${topSheet}).id`);
   for(const tile of ['areas','calendars','predecessors']){
    await click(`[data-activity-tile="${tile}"]`);await sheet('right');
    await closeSheet('back');assert.equal((await sheet('right')).id,formId,current);
    assert.equal(await evaluate(`document.activeElement.dataset.activityTile`),tile,current);
   }
   await click('[data-activity-tile="areas"]');await sheet('right');
   await evaluate(`(${topSheet}).querySelector('[data-area-create]').click()`);await sheet('right');await closeSheet('cancel');
   assert.equal(await evaluate(`document.querySelector('[data-activity-selection-panel].show')!==null`),true,current);
   await closeSheet('escape');await closeSheet('cancel');
   await panel('calendario');await click('[data-as="app-studio-panel"][data-id="calendario"] [data-planning-command="calendar"]');await sheet('left');
   await evaluate(`(()=>{const form=(${topSheet}).querySelector('form');form.querySelector('[name="name"]').value='Calendario de prueba';form.querySelector('[name="start"]').value='2026-01-01';form.querySelector('[name="end"]').value='2026-12-31';form.querySelector('[name="status"]').value='publicado';form.requestSubmit();})()`);await sheet('left');
   assert.equal(await evaluate(`(${topSheet}).querySelector('h2').textContent`),'¿Para quién es?',current);
   await closeSheet('escape');assert.equal(await evaluate(`(${topSheet}).querySelector('[name="name"]').value`),'Calendario de prueba',current);await closeSheet('cancel');
   await click('[data-calendar-toggle]');await click('[data-calendar-choice]');await click('[data-edit-calendar]');await sheet('left');
   assert.equal(await evaluate(`(${topSheet}).querySelector('h2').textContent`),'Editar calendario',current);await closeSheet('cancel');
   await panel('almanaque');await click('[data-almanac-add]');await sheet('right');await click('[data-holiday-type-tile="feriado"]');await sheet('right');await closeSheet('cancel');
   assert.equal(await evaluate(`document.activeElement.dataset.holidayTypeTile`),'feriado',current);await closeSheet('escape');
  }else if(role==='alumno'){
   await panel('mi-calendario');await click('[data-choose-favorites]');await sheet('right');await closeSheet('escape');
   // La guía consume el primer Escape; cerrar luego la hoja vuelve al botón de origen.
   if(await evaluate(`!!(${topSheet})`))await closeSheet('back');
   await evaluate(`(()=>{const studio=window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]'));studio.store.dispatch(window.AppStudio.acciones.panelMover('mi-calendario','left'));})()`);
   await panel('mi-calendario');await click('[data-choose-favorites]');await sheet('left');await closeSheet('back');
  }
  assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),`${current}: sin desbordamiento horizontal`);
  if(page==='administracion')await screenshot(current+'-final');
  assert.deepEqual(errors.filter(e=>e.case===current),[],`${current}: sin errores de consola`);
  report.push({case:current,names:names.length,dates:dates.length,consoleErrors:errors.filter(e=>e.case===current).length});
  await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify({cases:report,errors},null,2));console.log(`OK ${current}`);
 }
 assert.deepEqual(errors,[],'Errores de consola o recursos');
 console.log(`${report.length} combinaciones verificadas, sin errores de consola.`);
}catch(error){
 console.error(`Fallo en ${current}: ${error.message}`);
 await send('Page.captureScreenshot',{format:'png'}).then(shot=>writeFile(path.join(artifacts,'fallo.png'),Buffer.from(shot.data,'base64'))).catch(()=>{});
 await send('Runtime.evaluate',{expression:`JSON.stringify({header:document.querySelector('.planning-view-header')?.outerHTML,rect:document.querySelector('.planning-view-header')?.getBoundingClientRect().toJSON(),rows:[...document.querySelectorAll('.planning-tree-date .planning-list-item')].slice(0,3).map(r=>({html:r.outerHTML,rect:r.getBoundingClientRect().toJSON()}))})`,returnByValue:true}).then(result=>writeFile(path.join(artifacts,'fallo.json'),result.result.value||'{}')).catch(()=>{});
 throw error;
}finally{
 await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify({cases:report,errors},null,2));
 await send('Browser.close',{},true).catch(()=>{});browser.kill();await delay(700);
 // La eliminación recursiva queda limitada al perfil temporal creado dentro del proyecto.
 const safe=path.resolve(profile),parent=path.resolve(artifacts)+path.sep;
 assert.ok(safe.startsWith(parent)&&path.basename(safe).startsWith('perfil-'));
 await rm(safe,{recursive:true,force:true,maxRetries:5,retryDelay:250}).catch(()=>{});
}
