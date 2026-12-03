import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {formatDate} from '../src/utils/dates.js';
const require=createRequire(import.meta.url);
const playwright=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/acardenas/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
const origin=process.env.DEMO_ORIGIN||'http://127.0.0.1:5183';
const storageKey='isur:planificacion:prueba-v1_3-consultas-v6';
for(const engine of process.env.BROWSER_ENGINE?[process.env.BROWSER_ENGINE]:['firefox','webkit','chromium']){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{channel:'chrome'}:{})});
 try{for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,locale:'es-PE',timezoneId:'America/Lima',...(engine!=='firefox'?{isMobile:mobile}:{})}),page=await context.newPage(),errors=[];
  const model=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),storageKey);
  const access=id=>page.locator(`[data-panel-access="${id}"]`),panel=id=>page.locator(`[data-panel="${id}"]`);
  const settle=()=>page.waitForFunction(()=>!document.querySelector('.offcanvas.showing,.offcanvas.hiding,[data-month-layout-pending]'));
  async function open(id){if(await access(id).getAttribute('aria-pressed')!=='true')await access(id).click();await page.waitForFunction(id=>document.querySelector(`[data-panel="${id}"]`)?.matches('.show,.docked-panel:not([hidden])'),id);await settle();}
  async function close(id){await panel(id).locator('[data-panel-close]').click();await settle();}
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${origin}/administracion.html?rol=administrativo`);
  await page.locator('[data-open-activity]').first().waitFor({state:'attached'});
  if(!process.argv.includes('--student-only')){
  await page.evaluate(()=>{
   window.events37=[];
   for(const type of ['pointerdown','mousedown','focusin','change','input','click','submit'])document.addEventListener(type,event=>{
    if(event.target.closest('.planning-modal,[data-panel="activities"]'))window.events37.push({type,target:event.target.outerHTML?.slice(0,150),values:[...document.querySelectorAll('.planning-modal input')].map(input=>[input.name,input.value])});
   },true);
   window.modalRepaints37=0;new MutationObserver(()=>window.modalRepaints37++).observe(document.querySelector('[data-planning-host="modal"]'),{childList:true});
  });
  await page.locator('[data-panel-access="almanac"]').click();
  await page.locator('[name="recurrencia"]').selectOption('ninguna');
  await page.evaluate(()=>window.holidayForm37=document.querySelector('[data-planning-form]'));
  const from=page.locator('[name="desde"]'),to=page.locator('[name="hasta"]'),name=page.locator('[name="nombre"]');
  await from.fill('2027-05-14');await to.fill('2027-05-15');await name.fill('Aniversario institucional');
  await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>window.holidayForm37===document.querySelector('[data-planning-form]')),true,'Blur no reemplaza el formulario');
  assert.deepEqual(await page.locator('.planning-dialog input').evaluateAll(nodes=>nodes.map(n=>n.value)),['2027-05-14','2027-05-15','Aniversario institucional']);
  await page.locator('.planning-dialog [type="submit"]').click();
  try{await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).almanaque.some(day=>day.desde==='2027-05-14'&&day.nombre==='Aniversario institucional'),storageKey,{timeout:3000});}
  catch(error){console.log(engine,'ALMANAQUE',await page.evaluate(()=>({events:window.events37,repaints:window.modalRepaints37,error:document.querySelector('[data-dialog-error]')?.textContent})));throw error;}
  const days=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).almanaque.filter(day=>day.nombre==='Aniversario institucional'),storageKey);assert.equal(days.length,1);assert.equal(days[0].hasta,'2027-05-15');
  assert.equal((await model()).history.length,1);assert.match(await page.locator(`[data-holiday-record="${days[0].id}"]`).innerText(),/14–15 may\. 2027.*Aniversario institucional/);
  await page.locator('[name="recurrencia"]').selectOption('ninguna');await from.fill('2027-05-14');await name.fill('Duplicado');await page.getByRole('button',{name:'Agregar día no laborable',exact:true}).click();await page.locator('[data-dialog-error]:not([hidden])').waitFor();assert.equal(await name.inputValue(),'Duplicado');assert.equal((await model()).history.length,1);
  await page.keyboard.press('Escape');
  await page.reload();await page.locator('[data-open-activity]').first().waitFor({state:'attached'});assert.equal((await model()).almanaque.filter(day=>day.nombre==='Aniversario institucional').length,1);
  await open('activities');
  for(const pinned of mobile?[false]:[false,true]){
  if(pinned){await panel('activities').locator('[data-panel-pin]').click();await settle();}
  await page.evaluate(()=>{window.listChanges37=0;window.listObserver37?.disconnect();window.listObserver37=new MutationObserver(()=>window.listChanges37++);window.listObserver37.observe(document.querySelector('[data-planning-host="activity-list"]'),{childList:true});});
  const points=await page.locator('[data-open-activity]').evaluateAll(nodes=>nodes.slice(0,4).map(node=>{const rect=node.getBoundingClientRect();return {x:rect.x+rect.width/2,y:rect.y+rect.height/2};}));
  assert.equal(points.length,4);assert.ok(points.every(point=>point.y>0&&point.y<(mobile?844:900)),'Cuatro filas dentro de la pantalla');
  for(let i=0;i<12;i++){
   if(mobile)await page.touchscreen.tap(points[i%4].x,points[i%4].y);else await page.mouse.click(points[i%4].x,points[i%4].y,{delay:80});
   try{await page.locator('.planning-dialog').waitFor({timeout:3000});}catch(error){console.log(engine,'CLIC',i,await page.evaluate(()=>window.events37?.slice(-30)));throw error;}
   await page.keyboard.press('Escape');await page.locator('.planning-dialog').waitFor({state:'detached'});
   assert.equal(await access('activities').getAttribute('aria-pressed'),'true');
  }
  assert.equal(await page.evaluate(()=>window.listChanges37),0,'Foco y clic no reconstruyen la lista');
  }
  const rows=await page.locator('.planning-list-item').evaluateAll(nodes=>nodes.map(node=>({height:node.getBoundingClientRect().height,title:node.querySelector('strong')?.textContent,tooltip:node.querySelector('[data-open-activity]')?.title,label:node.querySelector('[data-open-activity]')?.getAttribute('aria-label'),badges:[...node.querySelectorAll('.badge')].map(n=>n.textContent)})));
  assert.ok(rows.every(row=>row.height===72&&row.tooltip.includes(row.title)&&row.label.includes(row.title)&&row.badges.some(text=>['Vencida','En curso','Pendiente'].includes(text))),JSON.stringify(rows.slice(0,4)));
  assert.equal(await page.locator('.planning-past-label,.planning-administrative-mark').count(),0);
  assert.equal(await page.locator('.planning-occurrence-copy>strong').first().evaluate(node=>getComputedStyle(node).webkitLineClamp),'2');
  assert.equal(await page.locator('.planning-occurrence-badges .badge').evaluateAll(nodes=>{
   const lum=color=>color.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((total,n,i)=>total+n*[.2126,.7152,.0722][i],0);
   return nodes.every(node=>{const style=getComputedStyle(node),a=lum(style.color),b=lum(style.backgroundColor);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)>=4.5;});
  }),true,'Insignias con contraste 4,5:1');
  if(process.env.SCREENSHOT_DIR)await page.screenshot({path:join(process.env.SCREENSHOT_DIR,`isur-37-${engine}-${mobile?'mobile':'desktop'}.png`)});
  await page.locator('[data-list-tab="category"]').click();await page.locator('[data-search]').fill('2026');assert.ok(await page.locator('.planning-tree-date .badge').count()>0);assert.equal(await page.locator('.planning-tree-date .planning-list-item').first().evaluate(node=>node.getBoundingClientRect().height),72);await page.locator('[data-clear-selection]').click();await close('activities');
  console.log(`${engine} ${mobile?'táctil':'PC'}: Almanaque, 12 detalles por modalidad, filas e insignias: OK`);

  await open('filters');
  for(const selector of ['h3','[data-filter-open="calendars"]>span:first-child','[data-filter-open="organization"]>span:first-child'])assert.equal(await panel('filters').locator(selector).first().evaluate(node=>getComputedStyle(node).fontSize),'14px');
  await page.locator('[data-filter-open="organization"]').click();assert.equal(await page.locator('.planning-organization-tree>.planning-time-row input').getAttribute('value'),'area-institucional');
  assert.equal(await page.evaluate(()=>{const first=document.querySelector('[data-organization-area][value="area-institucional"]'),next=document.querySelector('[data-organization-direction]');return Math.abs(first.getBoundingClientRect().left-next.getBoundingClientRect().left)<1&&Math.abs(first.closest('.planning-time-row').getBoundingClientRect().height-next.closest('.planning-time-row').getBoundingClientRect().height)<1;}),true,'Institucional alineado con las direcciones');
  await page.keyboard.press('Escape');assert.equal(await access('filters').getAttribute('aria-pressed'),'true');
  await page.locator('[data-filter-open="calendars"]').click();await page.locator('[data-calendar-toggle="Regulares"]').click();await page.locator('[data-calendar-choice][value="excel-2026-v1-1"]').check();await page.keyboard.press('Escape');
  const calendar=(await model()).calendars.find(c=>c.id==='excel-2026-v1-1');assert.equal(await page.locator('[data-planning-host="view-subtitle"]').textContent(),`${formatDate(calendar.start)} a ${formatDate(calendar.end)}`);assert.equal(await page.locator('[data-using-dates]').innerText(),'Usando calendarios');assert.ok(await page.locator('[data-focus-month] option[value="2027-01"]').count());
  await page.locator('[data-date-from]').fill('2026-12-01');await page.locator('[data-date-to]').fill('2027-01-08');assert.equal(await page.locator('[data-using-dates]').innerText(),'Usando fechas');assert.equal(await page.locator('section.month-card').count(),2);await page.locator('[data-clear-dates]').click();assert.equal(await page.locator('[data-using-dates]').innerText(),'Usando calendarios');
  await page.locator('[data-filter-open="calendars"]').click();await page.locator('[data-calendar-choice][value="excel-2026-v1-1"]').uncheck();await page.keyboard.press('Escape');assert.equal(await page.locator('[data-planning-host="view-subtitle"]').textContent(),'');assert.equal(await page.locator('.planning-year-muted').count(),0);await close('filters');
  if(!mobile){
   assert.equal(await page.locator('.planning-view-tabs.nav-tabs').isVisible(),true);assert.equal(await page.locator('[data-institutional-view]').isVisible(),false);assert.equal(await page.locator('.planning-view-tabs').evaluate(node=>!!node.closest('.planning-calendar-wrapper.card')),true);
   await page.locator('[data-view-scope="administrative"]').click();assert.equal(await page.locator('[data-institutional-view]').inputValue(),'administrative');await page.locator('[data-view-scope="all"]').click();await page.setViewportSize({width:991,height:900});assert.equal(await page.locator('[data-institutional-view]').isVisible(),true);assert.equal(await page.locator('.planning-view-tabs').isVisible(),false);await page.locator('[data-institutional-view]').selectOption('academic');await page.setViewportSize({width:1440,height:900});assert.equal(await page.locator('[data-view-scope="academic"]').getAttribute('aria-pressed'),'true');await page.locator('[data-view-scope="all"]').click();
   await access('calendar').click();await page.locator('[name="name"]').fill('2027 - 1 Regulares');await page.locator('[name="group"]').selectOption('Regulares');await page.locator('[name="start"]').fill('2026-12-01');await page.locator('[name="end"]').fill('2027-08-31');await page.getByRole('button',{name:'Guardar calendario',exact:true}).click();await page.locator('.planning-dialog').waitFor({state:'detached'});assert.equal(await page.locator('[data-planning-host="view-subtitle"]').textContent(),'1 dic. 2026 a 31 ago. 2027');assert.equal(await page.locator('section.month-card').count(),9);
   await open('activities');await page.locator('[data-list-tab="all"]').click();await panel('activities').locator('[data-planning-command="activity"]').click();await page.locator('[name="title"]').fill('Actividad del calendario 2027');await page.locator('[name="start"]').fill('2027-01-12');await page.getByRole('button',{name:'Registrar actividad',exact:true}).click();await page.locator('.planning-dialog').waitFor({state:'detached'});assert.equal(await page.locator('[data-open-activity]').count(),1,JSON.stringify(await page.evaluate(key=>({last:JSON.parse(localStorage.getItem(key)).activities.at(-1),count:document.querySelector('[data-planning-host=\"view-count\"]').textContent,notice:document.querySelector('[data-planning-host=\"notice\"]').textContent,title:document.querySelector('[data-planning-host=\"view-title\"]').textContent}),storageKey)));assert.ok(await page.locator('.event-band[data-event-id]').count());await close('activities');
   await page.locator('[data-planning-view="gantt"]').click();await page.locator('.isur-gantt-resizer').waitFor();assert.equal(await page.locator('.planning-view-tabs').isVisible(),true);await page.locator('[data-planning-view="year"]').click();await page.emulateMedia({media:'print'});assert.equal(await page.locator('.planning-view-header').isVisible(),false);await page.emulateMedia({media:'screen'});
   for(const width of [1920,2560]){await page.setViewportSize({width,height:width===1920?1080:1440});await open('filters');assert.equal(await page.locator('.offcanvas-backdrop').evaluate(node=>getComputedStyle(node).backdropFilter||'none'),'none');assert.equal(await panel('filters').evaluate(node=>getComputedStyle(node).transitionProperty.includes('width')),false);await close('filters');await access('almanac').click();assert.equal(await page.locator('.planning-backdrop').evaluate(node=>getComputedStyle(node).backdropFilter||'none'),'none');await page.keyboard.press('Escape');}
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  }
  await page.goto(`${origin}/publico.html?rol=alumno`);await page.locator('[data-open-activity]').first().waitFor({state:'attached'});await open('filters');assert.equal(await page.locator('[data-planning-host="filter-main"]>*').first().getAttribute('data-planning-host'),'student-calendar-filter');assert.match(await page.locator('.planning-my-calendar-row').innerText(),/MI CALENDARIO/);assert.equal(await page.locator('.planning-my-calendar-row h3').evaluate(node=>getComputedStyle(node).fontSize),'14px');assert.equal(await page.locator('[data-only-favorites]').evaluate(node=>{const r=node.getBoundingClientRect();return r.width>=2*r.height&&parseFloat(getComputedStyle(node).borderTopLeftRadius)>4;}),true,'Mi calendario conserva la forma de interruptor Bootstrap');assert.equal(await page.locator('.planning-my-calendar-row .bi-star-fill').evaluate(node=>getComputedStyle(node).color),'rgb(154, 103, 0)');assert.equal(await page.locator('.planning-my-calendar-row').evaluate(node=>{const a=node.querySelector('h3').getBoundingClientRect(),b=node.querySelector('.form-switch').getBoundingClientRect();return b.left>a.right&&Math.abs(a.top+a.height/2-b.top-b.height/2)<2;}),true,'Interruptor a la derecha del rotulo');if(process.env.SCREENSHOT_DIR)await page.screenshot({path:join(process.env.SCREENSHOT_DIR,`isur-37-filter-${engine}-${mobile?'mobile':'desktop'}.png`)});assert.equal(await page.locator('.planning-view-tabs').isVisible(),false);await close('filters');
  await open('activities');await page.locator('[data-important]').first().click();await close('activities');await open('filters');await page.locator('[data-only-favorites]').check();await close('filters');await open('activities');assert.equal(await page.locator('[data-open-activity]').count(),1);assert.equal(await page.locator('[data-important][aria-pressed="true"]').count(),1);
  await page.goto(`${origin}/publico.html`);await page.locator('[data-open-activity]').first().waitFor({state:'attached'});await open('filters');assert.equal(await page.locator('[data-only-favorites]').count(),0);assert.equal(await page.locator('[data-filter-open="organization"]').isVisible(),false);assert.equal(await page.locator('.planning-view-tabs').isVisible(),false);
  assert.deepEqual(errors,[]);console.log(`${engine} ${mobile?'390×844 táctil':'PC y pantalla completa'}: ${process.argv.includes('--student-only')?'Mi calendario, interruptor y permisos':'rangos, Vista, filtros, roles y fondos'}: OK`);await context.close();
 }}finally{await browser.close();}
}
