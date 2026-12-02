// Chrome real, perfil aislado y datos de prueba: nunca usa el localStorage del usuario.
// Ejecutar: npm run test:browser. CHROME_PATH permite indicar otro Chromium local.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root=fileURLToPath(new URL('../',import.meta.url));
const artifacts=path.join(root,'.ronda6-browser');
const profile=path.join(artifacts,`perfil-${Date.now()}`);
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
assert.ok(chrome,'Indica CHROME_PATH con la ruta de Chrome o Edge.');
await mkdir(profile,{recursive:true});
// CDP por tuberias: funciona tambien cuando el entorno bloquea sockets locales.
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-pipe',`--user-data-dir=${profile}`,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
let browserLog='';browser.stderr.on('data',chunk=>browserLog+=chunk);browser.on('error',error=>browserLog+=error.message);
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn,label){for(let i=0;i<120;i++){try{const value=await fn();if(value)return value;}catch{}await delay(100);}throw Error(`Tiempo agotado: ${label}`);}
const report=[],errors=[];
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
 const click=selector=>evaluate(`(()=>{const button=document.querySelector(${JSON.stringify(selector)});if(!button)throw Error('Falta el control: '+${JSON.stringify(selector)});button.focus({preventScroll:true});button.click();})()`);
 const ready=()=>until(()=>evaluate(`!window.__r6Navigating && document.readyState==='complete' && !!document.querySelector('[data-planning-host="view-count"]')?.textContent && !!document.querySelector('.month-card')`),'calendario');
 async function load(url){await evaluate('window.__r6Navigating=true');await send('Page.navigate',{url});await ready();await delay(80);}
 async function reload(){await evaluate('window.__r6Navigating=true');await send('Page.reload');await ready();}
 await send('Runtime.enable');await send('Log.enable');await send('Page.enable');
 for(const page of ['administracion','publico'])for(const role of ['administrativo','alumno','publico'])for(const width of [1366,1920,375])for(const theme of ['light','dark']){
  current=`${page}-${role}-${width}-${theme}`;
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await load(`http://isur.test/${page}.html?rol=${role}`);
  await evaluate(`localStorage.clear();localStorage.setItem('isur:calendario:tema',${JSON.stringify(theme)})`);
  await load(`http://isur.test/${page}.html?rol=${role}`);
  assert.equal(await evaluate(`document.documentElement.dataset.bsTheme`),theme,current);
  assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-tabs"]').hidden`),true,current);
  assert.equal(await evaluate(`document.querySelector('[data-clear-selection]').hidden`),true,current);
  assert.equal(await evaluate(`document.querySelector('[data-perspective-toggle]').hidden`),role!=='administrativo',current);
  // La geometría del logo se conserva al alternar el tema, incluso con el menú móvil abierto.
  if(width===375)await click('[data-portal-menu]');
  const logos=await evaluate(`(()=>{const box=document.querySelector('.isur-portal-logo'),normal=document.querySelector('.isur-logo-normal'),light=document.querySelector('.isur-logo-claro');const before=box.getBoundingClientRect().toJSON();const active={normal:getComputedStyle(normal).visibility,light:getComputedStyle(light).display};document.documentElement.dataset.bsTheme='${theme==='dark'?'light':'dark'}';const after=box.getBoundingClientRect().toJSON();document.documentElement.dataset.bsTheme='${theme}';return {before,after,active,loaded:[...box.querySelectorAll('img')].every(img=>img.complete&&img.naturalWidth>0)};})()`);
  assert.deepEqual(logos.before,logos.after,current);assert.equal(logos.loaded,true,current);assert.equal(logos.active.normal,theme==='dark'?'hidden':'visible',current);assert.equal(logos.active.light,theme==='dark'?'flex':'none',current);
  if(width===375)await click('[data-portal-menu]');
  if(role==='administrativo'){
   const compact=await evaluate(`document.querySelector('.planning-view-header').getBoundingClientRect().height`);
   await click('[data-perspective-toggle]');
   assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-tabs"]').hidden`),false,current);
   assert.equal(await evaluate(`document.querySelector('[data-perspective-toggle]').getAttribute('aria-pressed')`),'true',current);
   assert.ok(await evaluate(`document.querySelector('.planning-view-header').getBoundingClientRect().height`)>compact,current);
   await reload();
   assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-tabs"]').hidden`),false,`${current}: recordar visible`);
   for(const scope of ['academic','administrative']){
    await click(`[data-view-scope="${scope}"]`);await click('[data-perspective-toggle]');
    assert.equal(await evaluate(`document.querySelector('[data-perspective-badge]').hidden`),false,current);
    assert.equal(await evaluate(`document.querySelector('[data-perspective-badge]').textContent`),scope==='academic'?'Académica':'Administrativa',current);
    await click('[data-perspective-badge]');assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-tabs"]').hidden`),false,current);
   }
   await click('[data-view-scope="all"]');await click('[data-perspective-toggle]');await reload();
   assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-tabs"]').hidden`),true,`${current}: recordar oculta`);
  }
  // Abre el panel por la API del mismo AppStudio, incluidos los roles sin edición.
  await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.abrir','actividades')`);
  await click('[data-list-tab="all"]');
  const ids=await evaluate(`[...document.querySelectorAll('[data-highlight]')].slice(0,2).map(b=>b.dataset.highlight)`);assert.equal(ids.length,2,current);
  for(const id of ids)await click(`[data-highlight="${id}"]`);
  assert.equal(await evaluate(`document.querySelector('[data-clear-selection]').textContent`),'Quitar resaltados (2)',current);
  assert.equal(await evaluate(`document.querySelector('[data-clear-selection]').hidden`),false,current);
  const blue=await evaluate(`(()=>{const row=document.querySelector('.planning-highlighted'),day=document.querySelector('.highlighted-day'),bar=document.querySelector('.highlighted-band'),probe=document.createElement('div');probe.style.color='var(--bs-primary)';probe.style.background='var(--bs-primary-bg-subtle)';document.body.append(probe);const expected=getComputedStyle(probe),result={row:getComputedStyle(row).borderLeftColor,day:day&&getComputedStyle(day).backgroundColor,bar:bar&&getComputedStyle(bar).outlineColor,primary:expected.color,subtle:expected.backgroundColor};probe.remove();return result;})()`);
  assert.equal(blue.row,blue.primary,current);if(blue.day)assert.equal(blue.day,blue.subtle,current);if(blue.bar)assert.equal(blue.bar,blue.primary,current);
  await click('[data-clear-selection]');assert.equal(await evaluate(`document.querySelector('[data-clear-selection]').hidden`),true,current);
  assert.equal(await evaluate(`document.querySelectorAll('.planning-highlighted,.highlighted-day,.highlighted-band').length`),0,current);
  await click('[data-list-tab="category"]');
  // Una búsqueda amplia abre también las ocurrencias, donde antes saltaban los botones.
  await evaluate(`(()=>{const input=document.querySelector('[data-search]');input.value='a';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  const rows=await evaluate(`[...document.querySelectorAll('.planning-tree-date .planning-list-item')].filter(r=>r.querySelector('strong').checkVisibility({contentVisibilityAuto:true})).map(row=>{const title=row.querySelector('strong'),actions=row.querySelector('.planning-date-actions'),rect=row.getBoundingClientRect(),buttons=[...actions.children].map(b=>b.getBoundingClientRect()),style=getComputedStyle(title);return {height:rect.height,ellipsis:style.textOverflow,nowrap:style.whiteSpace,tooltip:title.title,text:title.textContent,size:style.fontSize,inside:buttons.every(b=>b.top>=rect.top&&b.bottom<=rect.bottom&&b.right<=rect.right+1),aligned:buttons.every(b=>Math.abs(b.top-buttons[0].top)<1)};})`);
  assert.ok(rows.length>0,current);for(const row of rows){assert.equal(row.ellipsis,'ellipsis',current);assert.equal(row.nowrap,'nowrap',current);assert.equal(row.tooltip,row.text,current);assert.equal(row.size,'13px',current);assert.ok(row.inside&&row.aligned,current);assert.ok(row.height<=40,`${current}: fila ${JSON.stringify(row)}`);}
  const headings=await evaluate(`[...document.querySelectorAll('.planning-name-heading')].filter(n=>n.checkVisibility({contentVisibilityAuto:true})).map(row=>{const rect=row.getBoundingClientRect(),actions=row.querySelector('.planning-tree-actions')?.getBoundingClientRect(),category=row.closest('.planning-tree-category').firstElementChild.getBoundingClientRect();return {height:rect.height,categoryHeight:category.height,aligned:!actions||actions.top>=rect.top&&actions.bottom<=rect.bottom,columns:getComputedStyle(row).gridTemplateColumns.split(' ').length};})`);
  for(const row of headings){assert.ok(row.aligned,current);assert.equal(row.columns,4,current);assert.equal(row.height,row.categoryHeight,`${current}: altura de nombre y categoría`);}
  // Captura la vista principal y abre un detalle real del día y un formulario.
  await evaluate(`(()=>{const input=document.querySelector('[data-search]');input.value='';input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  if(width===375)await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.cerrar','actividades')`);
  await delay(120);
  assert.ok(await evaluate(`document.documentElement.scrollWidth<=innerWidth`),`${current}: desbordamiento horizontal`);
  if(page==='administracion'){
   const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,`${current}.png`),Buffer.from(shot.data,'base64'));
  }
  await evaluate(`(()=>{const day=[...document.querySelectorAll('.range-day[data-day]')].find(b=>b.getAttribute('aria-label').includes(':'));day.focus({preventScroll:true});day.click();})()`);
  await until(()=>evaluate(`!!document.querySelector('.planning-dialog:not([hidden]) .planning-day-item')||!!document.querySelector('.planning-dialog:not([hidden])')`),'detalle del día');
  const sizes=await evaluate(`[...document.querySelectorAll('.planning-dialog h2,.planning-dialog h3,.planning-day-item,.planning-dialog .planning-form-note')].filter(n=>n.getClientRects().length).map(n=>({tag:n.tagName,size:getComputedStyle(n).fontSize}))`);
  assert.ok(sizes.length>0,current);for(const entry of sizes)assert.ok(['13px','12px'].includes(entry.size),`${current}: detalle ${entry.size}`);
  assert.ok(await evaluate(`[...document.querySelectorAll('.planning-day-item')].some(n=>n.getClientRects().length)`),`${current}: detalle con actividades`);
  if(page==='administracion'&&role==='administrativo'&&width===1366){const shot=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,`detalle-${theme}.png`),Buffer.from(shot.data,'base64'));}
  await evaluate(`[...document.querySelectorAll('.planning-dialog [data-dismiss-dialog],.planning-dialog [data-filter-layer-close]')].find(b=>!b.closest('[hidden]')).click()`);await delay(250);
  if(role==='administrativo'){
   await evaluate(`window.AppStudio.instancia(document.querySelector('[data-as="app-studio"]')).comandos.ejecutar('panel.abrir','actividades')`);
   await click('[data-planning-host="tools"] [data-planning-command="activity"]');await delay(250);
   const formSizes=await evaluate(`[...document.querySelectorAll('.planning-dialog input,.planning-dialog select,.planning-dialog button,.planning-dialog h2,.planning-dialog h3')].filter(n=>n.checkVisibility({contentVisibilityAuto:true})&&!n.closest('[hidden]')).map(n=>getComputedStyle(n).fontSize)`);
   assert.ok(formSizes.length>0,current);assert.ok(formSizes.every(size=>size==='13px'),`${current}: escala de formulario ${formSizes}`);
   await evaluate(`[...document.querySelectorAll('.planning-dialog [data-dismiss-dialog],.planning-dialog [data-filter-layer-close]')].find(b=>!b.closest('[hidden]')).click()`);await delay(250);
  }
  if(role==='administrativo'&&width!==375){
   await click('[data-planning-view="gantt"]');await delay(100);assert.ok(await evaluate(`document.querySelectorAll('.isur-gantt-row').length>0`),current);
   await click('[data-list-tab="all"]');await evaluate(`document.querySelector('[data-highlight]').click()`);
   assert.ok(await evaluate(`(()=>{const bar=document.querySelector('.highlighted-row .isur-gantt-bar,.highlighted-row .isur-gantt-diamond');return bar&&getComputedStyle(bar).fontSize==='13px'&&getComputedStyle(bar).outlineColor===getComputedStyle(document.querySelector('.planning-highlighted')).borderLeftColor;})()`),`${current}: resaltado y escala de Gantt`);
   await click('[data-clear-selection]');
   await click('[data-planning-view="year"]');
  }
  report.push({case:current,rows:rows.length,dayText:sizes,consoleErrors:errors.filter(e=>e.case===current).length});
  console.log(`OK ${current}`);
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
