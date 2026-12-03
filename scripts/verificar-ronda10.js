// OBSOLETO desde R20: usa botones de calendario retirados. Sustituido para revisión puntual por verificar-ronda21.mjs; no ejecutar como verificación vigente.
// Chrome real, perfil aislado y datos de prueba: nunca usa el localStorage del usuario.
// Ejecutar: npm run test:browser. CHROME_PATH indica otro Chromium; R10_RESUME=1 retoma casos pendientes.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const artifacts=path.join(root,'.ronda10-browser');
const profile=path.join(artifacts,`perfil-${Date.now()}`);
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(chrome,'Indica CHROME_PATH con la ruta de Chrome o Edge.');
await mkdir(profile,{recursive:true});
// CDP por tuberias: funciona tambien cuando el entorno bloquea sockets locales.
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-pipe',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
let browserLog='';browser.stderr.on('data',chunk=>browserLog+=chunk);browser.on('error',error=>browserLog+=error.message);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label){for(let i=0;i<120;i++){try{const value=await fn();if(value)return value;}catch{}await delay(100);}throw Error(`Tiempo agotado: ${label}`);}
const previous=process.env.R10_RESUME==='1'?JSON.parse(await readFile(path.join(artifacts,'resultado.json'),'utf8')):null;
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
 const ready=()=>until(()=>evaluate(`!window.__r10Navigating && document.readyState==='complete' && !!document.querySelector('[data-planning-host="view-count"]')?.textContent && !!document.querySelector('.month-card')`),'calendario');
 async function load(url){await evaluate('window.__r10Navigating=true');await send('Page.navigate',{url});await ready();await delay(80);}
 async function reload(){await evaluate('window.__r10Navigating=true');await send('Page.reload');await ready();}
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
  const actions=await evaluate(`(()=>{const n=${topSheet},bar=n.querySelector(':scope>[data-layer-actions],:scope>.offcanvas-body>form>[data-layer-actions]'),buttons=[...n.querySelectorAll('button[type="submit"],[data-cancel-form],[data-people-done],[data-activity-panel-done]')].filter(b=>b.closest('.offcanvas')===n&&!b.closest('.offcanvas-header'));if(!buttons.length)return {needed:false};const header=n.querySelector(':scope>.offcanvas-header').getBoundingClientRect(),r=bar?.getBoundingClientRect(),scroll=n.querySelector('.planning-form-content')||n.querySelector(':scope>.offcanvas-body');const top=r?.top;scroll.scrollTop=scroll.scrollHeight;const after=bar?.getBoundingClientRect().top,changed=scroll.scrollTop>0;scroll.scrollTop=0;return {needed:true,all:buttons.every(b=>bar?.contains(b)),below:r?.top>=header.bottom-1,visible:r?.bottom<=innerHeight,stable:Math.abs(top-after)<1,form:buttons.filter(b=>b.type==='submit').every(b=>b.form===n.querySelector('form')),changed};})()`);
  if(actions.needed){for(const key of ['all','below','visible','stable','form'])assert.equal(actions[key],true,`${current}: franja ${key} ${JSON.stringify(actions)}`);}
  return info;
 }
 async function closeSheet(method='escape'){
  if(method==='escape')await evaluate(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  else await evaluate(`(()=>{const layer=${topSheet};const button=layer.querySelector(${JSON.stringify(method==='back'?'[data-filter-layer-back],[data-activity-panel-back]':method==='cancel'?'[data-filter-layer-close]':'[data-filter-layer-close],[data-activity-panel-done]')});button.focus({preventScroll:true});button.click();})()`);
  await settled();
 }
 async function panel(id){await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.abrir',${JSON.stringify(id)})`);await delay(50);}
 async function screenshot(name){const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,name+'.png'),Buffer.from(shot.data,'base64'));}
 const planningKey='isur:planificacion:prueba-v1_3-consultas-v8';
 const model=`JSON.parse(localStorage.getItem('${planningKey}'))`;
 async function outside(side='right'){
  const x=side==='right'?4:await evaluate('innerWidth-4');
  // En móvil, la hoja ocupa todo el ancho: el fondo se activa directamente.
  if(await evaluate('innerWidth<=760'))await evaluate(`(()=>{const backdrop=[...document.querySelectorAll('.offcanvas-backdrop.show')].at(-1);backdrop.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));})()`);
  else{await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y:450,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y:450,button:'left',clickCount:1});}
  await settled();
 }
 async function closeAll(){for(let i=0;i<8&&await evaluate(`!!(${topSheet})`);i++)await closeSheet();}
 async function actualDetail(){await sheet('right');for(let i=0;i<3&&await evaluate(`!!(${topSheet})?.querySelector('[data-detail-source]')`);i++){await evaluate(`(${topSheet}).querySelector('[data-detail-source]').click()`);await sheet('right');}}
 async function editRow(id){
  const direct=await evaluate(`[...document.querySelectorAll('[data-edit-current="${id}"]')].some(n=>n.checkVisibility()&&!n.closest('[hidden],[inert]'))`);
  if(direct)await click(`[data-edit-current="${id}"]`);
  else{await click(`.planning-date-actions [data-row-more="${id}"]`);await click(`.dropdown-menu.show [data-edit-current="${id}"]`);}
  await sheet('right');
 }
 async function timeAndBars(width){
  const originalTheme=await evaluate("document.documentElement.dataset.bsTheme");
  await click('[data-studio-theme]');
  assert.notEqual(await evaluate("document.documentElement.dataset.bsTheme"),originalTheme,current);
  await click('[data-studio-theme]');
  assert.equal(await evaluate("document.documentElement.dataset.bsTheme"),originalTheme,current);
  const originalMenu=await evaluate(`document.querySelector('[data-portal-menu]').getAttribute('aria-pressed')`);
  await click('[data-portal-menu]');
  assert.notEqual(await evaluate(`document.querySelector('[data-portal-menu]').getAttribute('aria-pressed')`),originalMenu,current);
  if(width>=992)assert.equal(await evaluate(`getComputedStyle(document.querySelector('.isur-portal-side')).display`),'none',current);
  await click('[data-portal-menu]');
  assert.equal(await evaluate(`document.querySelector('[data-portal-menu]').getAttribute('aria-pressed')`),originalMenu,current);
  await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const bars=await evaluate(`(()=>{const p=document.querySelector('.planning-portal-bar'),c=document.querySelector('.planning-calendar-bar'),title=p.querySelector('h1'),subtitle=c.querySelector('[data-view-heading]');return {portal:p.getBoundingClientRect().toJSON(),calendar:c.getBoundingClientRect().toJSON(),title:getComputedStyle(title).fontSize,subtitle:getComputedStyle(subtitle).fontSize,theme:!!p.querySelector('[data-studio-theme]'),time:!!c.querySelector('[data-time-toggle]'),panels:AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).paneles().map(p=>p.id),overflow:document.documentElement.scrollWidth>innerWidth};})()`);
  assert.ok(bars.calendar.top>=bars.portal.bottom-1,current);assert.equal(bars.title,'20px',current);assert.equal(bars.subtitle,'12px',current);assert.equal(bars.theme&&bars.time,true,current);assert.equal(bars.panels.includes('tiempo'),false,current);assert.equal(bars.overflow,false,current);
  const heading=await evaluate(`document.querySelector('[data-view-heading]').textContent`);
  const fill=async(from,to)=>evaluate(`(()=>{for(const [selector,value] of [['[data-range-from]',${JSON.stringify(from)}],['[data-range-to]',${JSON.stringify(to)}]]){const n=document.querySelector(selector);n.focus();n.value=value;n.setSelectionRange(value.length,value.length);n.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));}})()`);
  const open=async()=>{await click('[data-time-toggle]');await evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');};
  const hidden=()=>evaluate(`!document.querySelector('[data-time-menu]').classList.contains('show')`);
  assert.equal(await hidden(),true,current);await open();
  const menu=await evaluate(`(()=>{const n=document.querySelector('[data-time-menu]'),r=n.getBoundingClientRect();return {inline:!!n.querySelector('.datepicker-inline.active'),popup:!!document.querySelector('.datepicker-dropdown.active'),inside:r.left>=0&&r.right<=innerWidth+1,footer:['.today-button','[data-cancelar]','[data-aceptar]'].every(s=>n.querySelector(s)?.checkVisibility())};})()`);
  assert.deepEqual(menu,{inline:true,popup:false,inside:true,footer:true},current);
  await fill('01042026','10042026');
  assert.equal(await evaluate(`document.querySelector('[data-range-from]').value`),'01/04/2026',current);
  assert.equal(await evaluate(`document.querySelector('[data-view-heading]').textContent`),heading,current);
  await click('[data-time-menu] [data-cancelar]');assert.equal(await hidden(),true,current);await open();
  assert.equal(await evaluate(`document.querySelector('[data-range-from]').value`),'',current);
  await fill('01042026','10042026');
  await evaluate(`document.querySelector('[data-range-to]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))`);
  assert.equal(await hidden(),true,current);
  assert.match(await evaluate(`document.querySelector('[data-time-toggle]').getAttribute('aria-label')`),/01\/04 – 10\/04/);
  assert.notEqual(await evaluate(`document.querySelector('[data-view-heading]').textContent`),heading,current);
  await open();await fill('02052026','05052026');
  await evaluate(`document.querySelector('[data-range-to]').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);
  assert.equal(await hidden(),true,current);await open();
  assert.equal(await evaluate(`document.querySelector('[data-range-from]').value`),'01/04/2026',current);
  await fill('03062026','06062026');await click('[data-view-heading]');assert.equal(await hidden(),true,current);await open();
  assert.equal(await evaluate(`document.querySelector('[data-range-from]').value`),'01/04/2026',current);
  await fill('31042026','10042026');await click('[data-time-menu] [data-aceptar]');
  assert.equal(await hidden(),false,current);assert.equal(await evaluate(`document.querySelector('[data-range-invalid]').hidden`),false,current);
  await fill('01012026','02012026');
  assert.ok(await evaluate(`[...document.querySelectorAll('[data-time-calendar] .datepicker-cell.feriado')].length>0`),current);
  await click('[data-time-menu] .today-button');
  assert.ok(await evaluate(`document.querySelector('[data-range-from]').value===document.querySelector('[data-range-to]').value&&document.querySelector('[data-range-from]').value.length===10`),current);
  // Elegir dos días usa el mismo calendario, sin ventanas flotantes adicionales.
  await fill('01042026','10042026');await click('[data-range-from]');
  await evaluate(`(()=>{const cells=[...document.querySelectorAll('[data-time-calendar] .datepicker-cell.day:not(.prev):not(.next)')];cells.find(n=>n.textContent==='3').click();})()`);
  assert.equal(await evaluate(`document.querySelector('[data-range-from]').value`),'03/04/2026',current);
  await evaluate(`[...document.querySelectorAll('[data-time-calendar] .datepicker-cell.day:not(.prev):not(.next)')].find(n=>n.textContent==='8').click()`);
  assert.equal(await evaluate(`document.querySelector('[data-range-to]').value`),'08/04/2026',current);
  if(width===375||width===1366)await screenshot(current+'-tiempo');
  await click('[data-range-clear]');
  assert.equal(await evaluate(`document.querySelector('[data-time-toggle]').getAttribute('aria-label')`),'Tiempo · 01/04 – 10/04',current);
  await click('[data-time-menu] [data-aceptar]');assert.equal(await hidden(),true,current);
  assert.equal(await evaluate(`document.querySelector('[data-time-toggle]').getAttribute('aria-label')`),'Tiempo',current);
  assert.equal(await evaluate(`document.querySelector('[data-view-heading]').textContent`),heading,current);
 }
 async function otherForms(){
  await panel('calendario');await click('[data-planning-command="calendar"]');await sheet('left');
  assert.equal(await evaluate(`(${topSheet}).querySelector('h2').textContent`),'Crear calendario',current);
  await evaluate(`(${topSheet}).querySelector('form').requestSubmit()`);
  assert.equal(await evaluate(`(${topSheet}).querySelector('[name="name"]').validity.valueMissing`),true,current);
  if(current.includes('-1366-'))await screenshot(current+'-formulario-calendario');
  await closeSheet('cancel');
  await click('[data-calendar-toggle]');
  await click('[data-calendar-choice]');await click('[data-edit-calendar]');await sheet('left');await closeSheet('cancel');
  await click('[data-retire-calendar]');
  assert.equal(await evaluate(`!!document.querySelector('.planning-confirmation-dialog > header + [data-layer-actions] [data-accept-confirmation]')`),true,current);
  await click('button[data-cancel-confirmation]');
  await evaluate(`(()=>{const input=document.querySelector('[data-filter-all="calendars"]');input.checked=false;input.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  // Mosaico del Almanaque y cada variante de formulario conservan la pila.
  await panel('almanaque');await click('[data-almanac-add]');await sheet('right');
  for(const type of ['feriado','suspension','receso']){
   await click(`[data-holiday-type-tile="${type}"]`);await sheet('right');
   await evaluate(`(${topSheet}).querySelector('form').requestSubmit()`);
   assert.equal(await evaluate(`(${topSheet}).querySelector('[data-dialog-error]').hidden`),false,current);
   assert.equal(await evaluate(`(()=>{const e=(${topSheet}).querySelector('[data-dialog-error]'),r=e.getBoundingClientRect();return !!e.closest('[data-layer-actions]')&&r.top>=0&&r.bottom<=innerHeight;})()`),true,current);
   await closeSheet('cancel');await sheet('right');
  }
  await closeAll();await panel('actividades');
 }
 for(const page of ['administracion','publico'])for(const role of ['administrativo','alumno','publico'])for(const width of [1366,1920,375])for(const theme of ['light','dark']){
  current=`${page}-${role}-${width}-${theme}`;
  if(process.env.R10_CASE&&current!==process.env.R10_CASE)continue;
  if(report.some(entry=>entry.case===current)){if(!process.env.R10_CASE)continue;report.splice(report.findIndex(entry=>entry.case===current),1);}
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.clear();localStorage.setItem('isur:calendario:tema',${JSON.stringify(theme)})`});
  await load(`http://isur.test/${page}.html${role==='publico'?'':`?rol=${role}`}`);await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});
  await timeAndBars(width);
  if(role!=='administrativo'){
   // Prueba de privacidad con personas ya guardadas, en el perfil aislado de Chrome.
   await evaluate(`(()=>{const p=${model};for(const a of p.activities){const person=p.people.find(person=>a.areaIds.includes(person.areaId));a.responsiblePersonId=person.id;a.collaboratorPersonIds=[p.people.find(other=>other.id!==person.id).id];}localStorage.setItem('${planningKey}',JSON.stringify(p));})()`);await reload();
  }
  assert.equal(await evaluate(`!!document.querySelector('[data-as="app-studio-panel"][data-id="colisiones"]')`),role==='administrativo',current);
  assert.equal(await evaluate(`!!document.querySelector('[data-studio-toggle="colisiones"]')`),role==='administrativo',current);
  if(role!=='administrativo')assert.equal(await evaluate(`!!document.querySelector('.as-edge-tab[data-flyout="colisiones"]')`),false,current);
  assert.equal(await evaluate(`!!document.querySelector('[data-choose-favorites],[data-favorites-search],[data-favorites-guide-anchor]')`),false,current);
  await click('[data-studio-panels]');await click('[data-studio-reset]');await until(()=>evaluate(`!!document.querySelector('[data-studio-reset-confirmation].show')`),'confirmar distribución');
  await until(()=>evaluate(`!bootstrap.Modal.getInstance(document.querySelector('[data-studio-reset-confirmation]'))._isTransitioning`),'animación de confirmación');
  assert.equal(await evaluate(`document.querySelector('[data-studio-reset-confirmation] .modal-body').textContent`),'Se restablecerá la vista original de los paneles.',current);
  assert.equal(await evaluate(`document.querySelector('[data-reset-accept]').textContent`),'Restablecer',current);
  assert.equal(await evaluate(`!!document.querySelector('[data-studio-reset-confirmation] .modal-header + [data-layer-actions] [data-reset-accept]')`),true,current);
  await click('[data-studio-reset-confirmation] .modal-header [data-bs-dismiss="modal"]');await until(()=>evaluate(`getComputedStyle(document.querySelector('[data-studio-reset-confirmation]')).display==='none'`),'cerrar confirmación');
  await panel('actividades');await click('[data-list-tab="all"]');
  const card=await evaluate(`(()=>{const n=document.querySelector('[data-planning-host="activity-list"] .planning-list-item'),s=getComputedStyle(n);return {left:s.borderLeftWidth,border:s.borderTopWidth,swatch:getComputedStyle(n.querySelector('.planning-color')).display};})()`);
  assert.deepEqual(card,{left:'4px',border:'1px',swatch:'none'},current);
  const first=await evaluate(`document.querySelector('[data-highlight]').dataset.highlight`);
  await click(`[data-highlight="${first}"]`);
  assert.equal(await evaluate(`document.querySelectorAll('.highlighted-day').length`),0,current);
  assert.ok(await evaluate(`document.querySelectorAll('.highlighted-band').length>0`),current);
  assert.ok(await evaluate(`[...document.querySelectorAll('.planning-list-row strong,.event-band-label')].every(n=>Number(getComputedStyle(n).fontWeight)<=500)`),`${current}: pesos normales`);
  await click('[data-clear-selection]');
  await click('[data-list-tab="category"]');await evaluate(`(()=>{const input=document.querySelector('[data-search]');input.value='a';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const margin=await evaluate(`(()=>{const ul=[...document.querySelectorAll('.planning-tree-name>ul:not([hidden])')].find(n=>n.checkVisibility());const s=getComputedStyle(ul);return {gap:parseFloat(s.gap),bottom:parseFloat(s.paddingBottom)};})()`);
  assert.ok(margin.bottom>=margin.gap&&margin.bottom>0,current);
  assert.equal(await evaluate("document.querySelectorAll('.planning-tree-date [data-highlight]').length"),0,current);
  assert.equal(await evaluate("[...document.querySelectorAll('button')].some(n=>n.textContent.trim()==='Cancelar')"),false,current);
  const sizes=await evaluate(`[...document.querySelectorAll('.planning-tree-actions .planning-icon-button,.planning-date-actions .planning-icon-button,[data-tree-add-category]')].filter(n=>n.checkVisibility()).slice(0,12).map(n=>{const s=getComputedStyle(n);return {width:s.width,height:s.height,padding:parseFloat(s.paddingLeft)}})`);
  assert.ok((role!=='administrativo'||sizes.length)&&sizes.every(s=>s.width==='24px'&&s.height==='24px'&&s.padding>=3),JSON.stringify(sizes));
  const tree=await evaluate(`(()=>{const ul=[...document.querySelectorAll('.planning-tree-name>ul:not([hidden])')].find(n=>n.checkVisibility()),name=ul.parentElement.querySelector('.planning-name-heading'),category=ul.closest('.planning-tree-category').querySelector('.planning-category-heading'),row=ul.querySelector('.planning-list-item'),s=getComputedStyle(row);return {background:getComputedStyle(category).backgroundColor,border:s.borderTopWidth,childBorder:getComputedStyle(name).borderTopWidth,nameIndent:name.getBoundingClientRect().left-category.getBoundingClientRect().left,rowIndent:row.getBoundingClientRect().left-name.getBoundingClientRect().left,height:row.getBoundingClientRect().height};})()`);
  assert.equal(tree.background,'rgba(0, 0, 0, 0)',current);assert.equal(tree.border,'0px',current);assert.equal(tree.childBorder,'0px',current);
  assert.ok(Math.abs(tree.nameIndent-12)<1&&Math.abs(tree.rowIndent-12)<1&&tree.height>=42,`${current}: sangría ${JSON.stringify(tree)}`);
  if(width===1366||width===375)await screenshot(current+'-categoria');
  await evaluate(`(()=>{const input=document.querySelector('[data-search]');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);await click('[data-list-tab="all"]');
  if(role==='alumno'){
   await panel('mi-calendario');assert.match(await evaluate(`document.querySelector('.planning-student-calendar-card').textContent`),/Marca favoritas con ★/);
   assert.equal(await evaluate(`document.querySelector('.planning-student-calendar-card').classList.contains('is-empty')`),true,current);
   await panel('actividades');const favorite=await evaluate(`document.querySelector('[data-important]').dataset.important`);await click(`[data-important="${favorite}"]`);
   await panel('mi-calendario');assert.match(await evaluate(`document.querySelector('.planning-student-calendar-card').textContent`),/1 favorita/);assert.equal(await evaluate(`document.querySelector('[data-only-favorites]').disabled`),false,current);
   await panel('actividades');await click(`[data-important="${favorite}"]`);
  }
  if(role==='administrativo'){
   await otherForms();
   const initial=await evaluate(`JSON.stringify((${model}).activities)`),initialCount=await evaluate(`(${model}).activities.length`);
   await click('[data-planning-host="tools"] [data-planning-command="activity"]');await sheet('right');
   await evaluate(`(()=>{const f=(${topSheet}).querySelector('form');f.querySelector('[name="title"]').value='Actividad R8 de prueba';f.querySelectorAll('[name="calendarIds"]').forEach(n=>n.checked=false);f.requestSubmit();})()`);await sheet('right');
   assert.equal(await evaluate(`(${topSheet}).querySelector('h2').textContent`),'Personas',current);
   assert.match(await evaluate(`(${topSheet}).querySelector('[data-person-error]').textContent`),/Elige un responsable/);
   assert.equal(await evaluate(`(()=>{const e=(${topSheet}).querySelector('[data-person-error]'),r=e.getBoundingClientRect();return !!e.closest('[data-layer-actions]')&&r.top>=0&&r.bottom<=innerHeight;})()`),true,current);
   await outside();assert.equal(await evaluate(`document.querySelector('[data-activity-selection-panel].show')!==null`),true,current);
   await outside();assert.equal(await evaluate(`document.querySelector('[data-activity-selection-panel].show')!==null`),false,current);
   assert.equal(await evaluate(`(${topSheet}).querySelector('[name="title"]').value`),'Actividad R8 de prueba',current);
   for(const tile of ['calendars','predecessors']){await click(`[data-activity-tile="${tile}"]`);await sheet('right');await outside();assert.equal(await evaluate(`(${topSheet}).querySelector('[name="title"]').value`),'Actividad R8 de prueba',current);}
   assert.equal(await evaluate(`!!document.querySelector('[data-area-create]')`),false,current);
   await click('[data-activity-tile="areas"]');await sheet('right');
   const area=await evaluate(`[...document.querySelectorAll('[name="areaIds"]')].find(n=>!n.checked).value`);
   await click(`[name="areaIds"][value="${area}"]`);await sheet('right');
   assert.equal(await evaluate(`(${topSheet}).querySelectorAll('[data-person-responsible]').length`),3,current);
   assert.ok(await evaluate(`[...(${topSheet}).querySelectorAll('[data-person-responsible]')].every(input=>(${model}).people.find(person=>person.id===input.value).areaId==='${area}')`),`${current}: responsables del área elegida`);
   await evaluate(`(()=>{const n=(${topSheet}).querySelector('[data-person-search="responsible"]');n.value='Persona B';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   assert.equal(await evaluate(`(${topSheet}).querySelectorAll('[data-person-responsible]').length`),1,current);
   await evaluate(`(()=>{const n=(${topSheet}).querySelector('[data-person-search="responsible"]');n.value='';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   await click('[data-person-responsible]');const responsible=await evaluate(`document.querySelector('[name="responsiblePersonId"]').value`);
   assert.equal(await evaluate(`(${topSheet}).querySelectorAll('[data-person-responsible]:checked').length`),1,current);
   assert.equal(await evaluate(`(${topSheet}).querySelector('[data-person-collaborator][value="${responsible}"]').disabled`),true,current);
   const collabs=await evaluate(`(${model}).people.filter(p=>p.areaId!=='${area}').slice(0,2).map(p=>p.id)`);
   await evaluate(`(()=>{const n=(${topSheet}).querySelector('[data-person-search="collaborators"]');n.value='Persona C';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   assert.equal(await evaluate(`(${topSheet}).querySelectorAll('[data-person-collaborator]').length`),await evaluate(`(${model}).areas.length`),current);
   await evaluate(`(()=>{const n=(${topSheet}).querySelector('[data-person-search="collaborators"]');n.value='';n.dispatchEvent(new Event('input',{bubbles:true}));})()`);
   for(const id of collabs)await click(`[data-person-collaborator][value="${id}"]`);
   if(page==='administracion'&&width===1366)await screenshot('personas-'+theme);
   await click('[data-people-done]');await settled();assert.equal(await evaluate(`!!document.querySelector('[data-activity-selection-panel].show')`),false,current);
   await click('[data-activity-tile="areas"]');const changedArea=await evaluate(`[...document.querySelectorAll('[name="areaIds"]')].find(n=>!n.checked).value`);await click(`[name="areaIds"][value="${changedArea}"]`);await sheet('right');
   assert.equal(await evaluate(`document.querySelector('[name="responsiblePersonId"]').value`),'',current);await click('[data-person-responsible]');await click('[data-people-done]');await settled();
   assert.match(await evaluate(`document.querySelector('[data-activity-tile="areas"] [data-tile-summary]').textContent`),/Responsable: Persona A/);
   const selected=await evaluate(`({responsible:document.querySelector('[name="responsiblePersonId"]').value,collaborators:[...document.querySelectorAll('[name="collaboratorPersonIds"]')].map(n=>n.value)})`);
   await evaluate(`(()=>{const p=${model},f=(${topSheet}).querySelector('form'),day=f.querySelector('[name="start"]').value,c=p.calendars.find(c=>c.start<=day&&c.end>=day);if(c)f.querySelector('[name="calendarIds"][value="'+c.id+'"]').checked=true;f.requestSubmit();})()`);
   await until(()=>evaluate(`(${model}).activities.length===${initialCount+1}`),'guardar actividad');await settled();
   const saved=await evaluate(`(${model}).activities.at(-1)`);assert.equal(saved.responsiblePersonId,selected.responsible,current);assert.deepEqual(saved.collaboratorPersonIds,selected.collaborators,current);
   assert.equal(await evaluate(`JSON.stringify((${model}).activities.slice(0,${initialCount}))`),initial,`${current}: actividades existentes intactas`);
   await panel('historial');const history=await evaluate(`document.querySelector('.planning-history-entry').textContent`);assert.match(history,/Usuario actual/);assert.match(history,/Calendarios:/);
   if(page==='administracion'&&width===1366)await screenshot('historial-'+theme);
   const undo=await evaluate(`(()=>{const article=document.querySelector('.planning-history-entry'),b=article.querySelector('[data-undo-change]').getBoundingClientRect(),copy=article.firstElementChild.getBoundingClientRect();return b.left>=copy.right;})()`);assert.equal(undo,true,current);
   await panel('actividades');await click('[data-list-tab="all"]');await click(`[data-open-activity="${saved.id}"]`);await actualDetail();
   assert.match(await evaluate(`(${topSheet}).textContent`),/Responsable.*Persona A/s);await closeAll();
   await editRow(first);await evaluate(`(${topSheet}).querySelector('form').requestSubmit()`);await sheet('right');assert.equal(await evaluate(`(${topSheet}).querySelector('h2').textContent`),'Personas',current);await closeAll();
   if(width!==375){await click('[data-planning-view="gantt"]');await delay(100);assert.ok(await evaluate(`[...document.querySelectorAll('.isur-gantt-row')].every(n=>Number(getComputedStyle(n).fontWeight)<=500)`),current);await click('[data-planning-view="year"]');}
   if(page==='administracion'&&width===1366&&theme==='light'){
    await evaluate(`(()=>{const studio=AppStudio.instancia(document.querySelector('[data-as="app-studio"]'));studio.store.dispatch(AppStudio.acciones.panelMover('actividades','left'));})()`);
    await click('[data-studio-panels]');await click('[data-studio-reset]');await until(()=>evaluate(`!bootstrap.Modal.getInstance(document.querySelector('[data-studio-reset-confirmation]'))._isTransitioning`),'confirmación de restablecer');await click('[data-reset-accept]');
    await until(()=>evaluate(`getComputedStyle(document.querySelector('[data-studio-reset-confirmation]')).display==='none'`),'restablecer distribución');
    assert.equal(await evaluate(`AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).paneles().find(p=>p.id==='actividades').zona`),'right',current);
   }
   if(page==='administracion')await screenshot(current+'-final');
  }else{
   await panel('actividades');await click('[data-list-tab="all"]');await click(`[data-open-activity="${first}"]`);await actualDetail();
   const publicView=page==='publico'&&role==='publico';
   const detail=await evaluate(`(()=>{const n=${topSheet};return {visibility:[...n.querySelectorAll('dt')].some(n=>n.textContent==='Visibilidad'),calendars:!!n.querySelector('[data-detail-calendars]'),cancel:!!n.querySelector('[data-cancel-form]'),people:!!n.querySelector('[data-detail-responsible],[data-detail-collaborators]'),text:n.textContent};})()`);
   assert.equal(detail.visibility,!publicView,current);assert.equal(detail.cancel,false,current);if(publicView)assert.equal(detail.calendars,false,current);assert.equal(detail.people,false,current);assert.doesNotMatch(detail.text,/Grupos:|Persona [ABC]/);
   if(page==='publico')await screenshot(current+'-detalle');await closeAll();
   assert.doesNotMatch(await evaluate(`document.body.textContent`),/Persona [ABC]/);
  }
  assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),current);
  assert.deepEqual(errors.filter(e=>e.case===current),[],`${current}: consola`);
  report.push({case:current,consoleErrors:0});await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify({cases:report,errors},null,2));console.log(`OK ${current}`);
 }
 assert.deepEqual(errors,[],'Errores de consola o recursos');
 console.log(`${report.length} combinaciones verificadas, sin errores de consola.`);
}catch(error){
 console.error(`Fallo en ${current}: ${error.message}`);
 await send('Page.captureScreenshot',{format:'png'}).then(shot=>writeFile(path.join(artifacts,'fallo.png'),Buffer.from(shot.data,'base64'))).catch(()=>{});
 await send('Runtime.evaluate',{expression:`JSON.stringify({header:document.querySelector('.planning-view-header')?.outerHTML,rect:document.querySelector('.planning-view-header')?.getBoundingClientRect().toJSON(),rows:[...document.querySelectorAll('.planning-tree-date .planning-list-item')].slice(0,3).map(r=>({html:r.outerHTML,rect:r.getBoundingClientRect().toJSON()}))})`,returnByValue:true}).then(result=>writeFile(path.join(artifacts,'fallo.json'),result.result.value||'{}')).catch(()=>{});
 await send('Runtime.evaluate',{expression:`JSON.stringify({forms:[...document.querySelectorAll('[data-planning-form]')].map(form=>({values:[...new FormData(form).entries()],invalid:[...form.querySelectorAll(':invalid')].map(n=>({name:n.name,value:n.value,message:n.validationMessage})),text:form.textContent})),confirmation:document.querySelector('[data-planning-host="confirmation"]')?.textContent})`,returnByValue:true}).then(result=>writeFile(path.join(artifacts,'fallo-formularios.json'),result.result.value||'{}')).catch(()=>{});
 throw error;
}finally{
 await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify({cases:report,errors},null,2));
 await send('Browser.close',{},true).catch(()=>{});browser.kill();await delay(700);
 // La eliminación recursiva queda limitada al perfil temporal creado dentro del proyecto.
 const safe=path.resolve(profile),parent=path.resolve(artifacts)+path.sep;
 assert.ok(safe.startsWith(parent)&&path.basename(safe).startsWith('perfil-'));
 await rm(safe,{recursive:true,force:true,maxRetries:5,retryDelay:250}).catch(()=>{});
}
