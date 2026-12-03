// Revisión puntual R21 mediante Chrome/CDP, sin dependencias ni flujos de creación/guardado.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),artifacts=path.join(root,'.ronda21-browser'),profile=path.join(artifacts,'perfil-'+Date.now());
await mkdir(profile,{recursive:true});
const report={status:'running',checks:[],screenshots:[],errors:[]};
const chrome=process.env.CHROME_PATH||['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
let browser,sessionId,sequence=0,buffer='',browserLog='';const pending=new Map();
const send=(method,params={},global=false)=>new Promise((resolve,reject)=>{
 const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(Error('CDP '+method+': '+browserLog));},12000);
 pending.set(id,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});
 browser.stdio[3].write(JSON.stringify({id,method,params,...(!global&&sessionId?{sessionId}:{})})+'\0');
});
const types={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.woff':'font/woff','.woff2':'font/woff2'};
async function message(data){
 if(data.id){const task=pending.get(data.id);if(task){pending.delete(data.id);data.error?task.reject(Error(JSON.stringify(data.error))):task.resolve(data.result);}return;}
 if(data.method==='Fetch.requestPaused'){
  const {requestId,request}=data.params;
  try{const url=new URL(request.url),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));assert.equal(url.origin,'http://isur.test');assert.ok(file.startsWith(path.resolve(root)+path.sep));await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders:[{name:'Content-Type',value:types[path.extname(file)]||'application/octet-stream'}],body:(await readFile(file)).toString('base64')});}
  catch{await send('Fetch.fulfillRequest',{requestId,responseCode:404,body:''});}
 }
 if(data.method==='Runtime.exceptionThrown')report.errors.push(JSON.stringify(data.params.exceptionDetails));
}
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(expression){for(let i=0;i<60;i++){if(await evaluate(expression))return;await delay(100);}throw Error('No se cargó el prototipo; posible navegación bloqueada: '+await evaluate('location.href'));}
const click=selector=>evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});if(!n)throw Error('Falta '+${JSON.stringify(selector)});n.click();})()`);
async function shot(name){await delay(300);const r=await send('Page.captureScreenshot',{format:'png'});await writeFile(path.join(artifacts,name),Buffer.from(r.data,'base64'));report.screenshots.push(name);}
async function select(){await evaluate(`(()=>{const n=document.querySelector('[data-calendar-choice]');n.checked=true;n.dispatchEvent(new Event('change',{bubbles:true}));})()`);}
try{
 assert.ok(chrome,'No hay Chrome o Edge disponible');
 browser=spawn(chrome,['--headless=new','--no-first-run','--no-default-browser-check','--remote-debugging-pipe','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe','pipe','pipe'],windowsHide:true});
 browser.on('error',e=>{browserLog+=e.message;for(const task of pending.values())task.reject(e);pending.clear();});browser.stderr.on('data',data=>browserLog+=String(data));
 browser.stdio[3].on('error',e=>{for(const task of pending.values())task.reject(e);pending.clear();});
 browser.stdio[4].on('data',data=>{buffer+=String(data);let index;while((index=buffer.indexOf('\0'))>=0){const json=buffer.slice(0,index);buffer=buffer.slice(index+1);if(json)void message(JSON.parse(json)).catch(e=>report.errors.push(e.message));}});
 await send('Browser.getVersion',{},true);const {targetId}=await send('Target.createTarget',{url:'about:blank'},true);({sessionId}=await send('Target.attachToTarget',{targetId,flatten:true},true));await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});await send('Runtime.enable');await send('Page.enable');
 for(const width of [1440,375])for(const [file,role] of [['administracion.html','administrativo'],['publico.html','publico'],['publico.html','alumno']]){
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await evaluate('window.__r21Ready=false');await send('Page.navigate',{url:'http://isur.test/'+file+'?rol='+role});await until(`location.pathname===${JSON.stringify('/'+file)}&&location.search===${JSON.stringify('?rol='+role)}&&document.readyState==='complete'&&!!document.querySelector('[data-calendar-choice]')&&!!document.querySelector('[data-planning-host="view-count"]')?.textContent`);
  await select();if(role==='administrativo')await click('[data-calendar-lock]');await click('[data-time-toggle]');assert.equal(await evaluate(`document.querySelector('[data-time-tab="range"]').getAttribute('aria-selected')`),'true');await shot(`tiempo-${role}-${width}.png`);
  await click('[data-time-accept]');assert.equal(await evaluate(`document.querySelectorAll('[data-calendar-choice]:checked').length`),1);
  await click('[data-time-toggle]');await click('[data-time-tab="year"]');await click('[data-time-accept]');assert.equal(await evaluate(`document.querySelectorAll('[data-calendar-choice]:checked').length`),0);assert.equal(await evaluate(`document.querySelector('[data-planning-host="view-title"]').textContent`),'');assert.match(await evaluate(`document.querySelector('[data-time-label]').textContent`),/^\d{4}$/);
  await select();await click('[data-time-toggle]');await evaluate(`(()=>{for(const [sel,value] of [['[data-range-from]','01/01/2026'],['[data-range-to]','31/12/2026']]){const n=document.querySelector(sel);n.value=value;n.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));}})()`);await click('[data-time-accept]');assert.equal(await evaluate(`document.querySelectorAll('[data-calendar-choice]:checked').length`),0);
  await click('[data-time-toggle]');await click('[data-range-clear]');await click('[data-time-accept]');assert.match(await evaluate(`document.querySelector('[data-time-label]').textContent`),/^\d{4}$/);report.checks.push(`Tiempo y contexto: ${role}, ${width}px`);
  if(role==='administrativo'){
   await select();await click('[data-calendar-menu="replicate"]');await until(`!!document.querySelector('.planning-replica-dialog [name="end"]')`);assert.equal(await evaluate(`document.querySelector('.planning-replica-dialog [name="end"]').readOnly`),true);await click('.planning-replica-dialog summary');await shot(`replica-${width}.png`);
   await evaluate(`document.querySelector('.planning-replica-dialog [data-filter-layer-close]').click()`);await delay(350);await click('[data-planning-command="activity"]');await click('[data-activity-catalog-toggle]');await shot(`catalogo-${width}.png`);report.checks.push(`Presentación réplica y catálogo sin guardar: ${width}px`);
  }
 }
 assert.deepEqual(report.errors,[]);report.status='passed';
}catch(error){report.status=/denied|blocked|EPERM|EACCES|bloquead|crash server failed/i.test(error.message)?'blocked':'failed';report.errors.push(error.message);process.exitCode=1;}
finally{
 if(browser?.exitCode===null){await send('Browser.close',{},true).catch(()=>{});browser.kill();}
 // Solo se elimina el perfil creado por esta ejecución dentro de la carpeta de artefactos.
 if(path.resolve(profile).startsWith(path.resolve(artifacts)+path.sep)&&path.basename(profile).startsWith('perfil-'))await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
