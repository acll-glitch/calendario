// R22: comprueba los dos casos de fechas solicitados en un perfil aislado; no usa los datos del usuario.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {mkdir,readFile,writeFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),artifacts=path.join(root,'.ronda22-browser'),profile=path.join(artifacts,'perfil-'+Date.now());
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
 // Perfil aislado: solo los dos casos de calendario pedidos y revisión de nombres de las capas.
 await send('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://isur.test/administracion.html?rol=administrativo'});
 await until(`document.readyState==='complete'&&!!document.querySelector('[data-calendar-choice]')&&!!document.querySelector('[data-planning-host="view-count"]')?.textContent`);
 const key='isur:planificacion:prueba-v1_3-consultas-v8';
 const saved=()=>evaluate(`JSON.parse(localStorage.getItem('${key}'))`);
 const form='[data-planning-form]';
 async function type(selector,value,key='Tab'){
  await evaluate(`(()=>{const n=document.querySelector(${JSON.stringify(selector)});n.value=${JSON.stringify(value)};n.setSelectionRange(n.value.length,n.value.length);n.dispatchEvent(new InputEvent('input',{bubbles:true,inputType:'insertText'}));n.dispatchEvent(new KeyboardEvent('keydown',{key:${JSON.stringify(key)},bubbles:true,cancelable:true}));n.dispatchEvent(new Event('blur'));})()`);
 }
 await click('[data-planning-command="calendar"]');await until(`!!document.querySelector('[data-date-for="start"]')`);
 await type(form+' [name="name"]','Calendario R22 navegador');
 await type('[data-date-for="start"]','01/03/2027');await type('[data-date-for="end"]','31/12/2027');await shot('crear-calendario.png');
 await click(form+' [type="submit"]');await until(`JSON.parse(localStorage.getItem('${key}')).calendars.some(c=>c.name==='Calendario R22 navegador')`);
 const created=(await saved()).calendars.find(c=>c.name==='Calendario R22 navegador');assert.deepEqual([created.start,created.end],['2027-03-01','2027-12-31']);report.checks.push('Crear calendario guarda 01/03/2027 – 31/12/2027');
 await delay(350);
 const source=(await saved()).calendars.find(c=>c.name==='Regulares 2026');
 await evaluate(`(()=>{const n=[...document.querySelectorAll('[data-calendar-choice]')].find(n=>n.checked);if(n){n.checked=false;n.dispatchEvent(new Event('change',{bubbles:true}));}const target=[...document.querySelectorAll('[data-calendar-choice]')].find(n=>n.value===${JSON.stringify(source.id)});target.checked=true;target.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await click('[data-calendar-menu="edit"]');await until(`!!document.querySelector('[data-date-for="start"]')`);
 await type('[data-date-for="start"]','22/03/2027','Enter');await type('[data-date-for="end"]','07/01/2028','Enter');await shot('editar-regulares.png');
 await click(form+' [type="submit"]');await until(`JSON.parse(localStorage.getItem('${key}')).calendars.find(c=>c.name==='Regulares 2026').start==='2027-03-22'`);
 const edited=(await saved()).calendars.find(c=>c.id===source.id);assert.deepEqual([edited.start,edited.end],['2027-03-22','2028-01-07']);report.checks.push('Editar Regulares guarda 22/03/2027 – 07/01/2028');
 await delay(350);await click('[data-planning-command="activity"]');await until(`!!document.querySelector('[data-activity-tile="areas"]')`);
 for(const tile of ['areas','collaborators']){await click('[data-activity-tile="'+tile+'"]');await delay(350);const text=await evaluate(`document.querySelector('[data-activity-section="${tile}"]').innerText`);assert.doesNotMatch(text,/simulación|ficticio|ejemplo|Persona [ABC](?:\s|·)/iu);await shot(tile+'.png');await click('[data-activity-panel-done]');await delay(350);}
 report.checks.push('Responsable y Colaboradores sin etiquetas antiguas');
 assert.deepEqual(report.errors,[]);report.status='passed';
}catch(error){report.status=/denied|blocked|EPERM|EACCES|bloquead|crash server failed/i.test(error.message)?'blocked':'failed';report.errors.push(error.message);process.exitCode=1;}
finally{
 if(browser?.exitCode===null){await send('Browser.close',{},true).catch(()=>{});browser.kill();}
 // Solo se elimina el perfil creado por esta ejecución dentro de la carpeta de artefactos.
 if(path.resolve(profile).startsWith(path.resolve(artifacts)+path.sep)&&path.basename(profile).startsWith('perfil-'))await rm(profile,{recursive:true,force:true,maxRetries:3}).catch(()=>{});
 await writeFile(path.join(artifacts,'resultado.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
