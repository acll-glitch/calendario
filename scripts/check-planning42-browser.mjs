import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,relative,extname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createReferencePlanning} from '../src/planning/domain.js';
const require=createRequire(import.meta.url),playwright=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/acardenas/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
const root=fileURLToPath(new URL('../',import.meta.url)),origin='http://isur.test',key='isur:planificacion:prueba-v1_3-consultas-v8';
const widths=process.env.CHECK_WIDTHS?process.env.CHECK_WIDTHS.split(',').map(Number):[1366,1920,375];
for(const engine of process.env.BROWSER_ENGINE?[process.env.BROWSER_ENGINE]:['chromium','webkit']){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{channel:'chrome'}:{})});
 try{for(const width of widths)for(const role of ['administrativo','alumno','publico']){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:width===375});
  await context.route('**/*',async route=>{const url=new URL(route.request().url());if(url.origin!==origin)return route.abort();const file=resolve(root,'.'+decodeURIComponent(url.pathname));if(relative(root,file).startsWith('..'))return route.abort();try{await route.fulfill({contentType:{'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.woff2':'font/woff2','.woff':'font/woff'}[extname(file)]||'application/octet-stream',body:await readFile(file)});}catch{await route.fulfill({status:404,body:'No encontrado'});}});
  const seed=createReferencePlanning();seed.activities[0].title='Edición conservada 42';seed.activities[1].deletedAt='2026-11-30T12:00:00Z';seed.history=[{id:'previo42',entityType:'activity',operation:'retiro',entityId:seed.activities[1].id,before:{...seed.activities[1],deletedAt:null},after:seed.activities[1]}];
  await context.addInitScript(({key,seed})=>{if(!localStorage.getItem('seed42')){localStorage.setItem(key,JSON.stringify(seed));localStorage.setItem('seed42','1');}},{key,seed});
  const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
  const model=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key),filter=page.locator('[data-panel="filters"]'),access=page.locator('[data-panel-access="filters"]');
  const settle=()=>page.waitForFunction(()=>!document.querySelector('.offcanvas.showing,.offcanvas.hiding,[data-month-layout-pending]')&&![...document.querySelectorAll('.offcanvas')].some(n=>n.getAnimations().some(a=>a.playState==='running')));
  async function shot(stage){if(process.env.CHECK_SCREENSHOTS==='1'&&role==='administrativo'){const file=join(tmpdir(),`isur-42-${engine}-${width}-${stage}.png`);await page.screenshot({path:file,animations:'disabled'});console.log('Captura: '+file);}}
  async function close(layer){await page.keyboard.press('Escape');await layer.waitFor({state:'hidden'});await settle();}
  await page.goto(`${origin}/${role==='administrativo'?'administracion':'publico'}.html?rol=${role}`);await access.waitFor();await page.evaluate(()=>document.fonts.ready);await settle();
  assert.equal(await page.locator('.v13-dark-band').count(),0);
  const header=page.locator('.planning-top');assert.equal(await header.evaluate(n=>getComputedStyle(n).borderBottom),'2px solid rgb(224, 160, 48)');assert.equal(await header.locator('[data-planning-command="area"]').count(),0);assert.equal(await header.locator('[data-planning-host="own-organization"]').count(),0);
  assert.equal(await header.locator('h1').innerText(),'Calendario institucional');assert.ok(await header.locator('[data-planning-host="view-title"]').innerText());assert.equal(await page.locator('[data-planning-host="toolbar"] [data-planning-host="view-switch"]').isVisible(),role==='administrativo');
  assert.equal(await page.locator('body').evaluate(n=>getComputedStyle(n).fontFamily.replaceAll('"','').startsWith('DM Sans')),true);await shot('cabecera');
  await access.click();await settle();assert.equal(await filter.locator('[data-filter-open="organization"]').count(),role==='administrativo'?1:0);assert.equal(await filter.locator('.planning-other-filters').count(),1);
  const prev=filter.locator('[data-nav-year="-1"]'),next=filter.locator('[data-nav-year="1"]'),from=filter.locator('[data-date-from]'),to=filter.locator('[data-date-to]'),year=filter.locator('.planning-year-nav strong');
  assert.equal(await prev.isDisabled(),false);await from.fill('2027-05-01');await from.press('Tab');assert.equal(await next.isDisabled(),false);await to.fill('2027-05-31');await to.press('Tab');assert.equal(await prev.isDisabled(),true);assert.equal(await next.isDisabled(),true);assert.equal(await filter.locator('[data-year-unavailable]').isVisible(),true);assert.equal(await filter.locator('[data-using-dates]').innerText(),'Usando fechas');
  const unchanged=await year.innerText();await next.evaluate(n=>n.click());assert.equal(await year.innerText(),unchanged);await shot('filtro');
  await to.fill('');await to.press('Tab');assert.equal(await next.isDisabled(),false);await next.click();assert.equal(Number(await year.innerText()),Number(unchanged)+1);
  await to.fill('2027-05-31');await to.press('Tab');assert.equal(await prev.isDisabled(),true);await filter.locator('[data-clear-dates]').click();assert.equal(await prev.isDisabled(),false);assert.equal(await from.inputValue(),'');assert.equal(await to.inputValue(),'');assert.equal(await filter.locator('[data-year-unavailable]').isVisible(),false);
  await filter.locator('[data-filter-open="calendars"]').click();const calendars=page.locator('#planning-filter-calendars');await settle();assert.equal(await filter.evaluate(n=>n.inert),true);await calendars.locator('[data-filter-search]').fill('Regulares');await calendars.locator('[data-filter-all]').check();await shot('calendarios');await close(calendars);assert.equal(await next.isDisabled(),false);assert.equal(await filter.locator('[data-using-dates]').innerText(),'Usando calendarios');
  if(role==='administrativo'){
   await filter.locator('[data-filter-open="activities"]').click();const activities=page.locator('#planning-filter-activities');await settle();assert.equal(await activities.locator('[data-list-tab="category"]').getAttribute('aria-pressed'),'true');await shot('actividades');
   await activities.locator('[data-list-tab="all"]').click();await close(activities);await filter.locator('[data-filter-open="activities"]').click();await settle();assert.equal(await activities.locator('[data-list-tab="category"]').getAttribute('aria-pressed'),'true');
   await activities.locator('[data-planning-command="activity"]').click();const form=page.locator('#planning-filter-dialog');await settle();const title=form.locator('[name="title"]');await title.fill('Borrador que no se pierde');await form.locator('[data-activity-tile="areas"]').click();const createArea=form.locator('[data-area-create]');await createArea.click();const area=page.locator('#planning-filter-area-dialog');await settle();assert.equal(await form.evaluate(n=>n.inert),true);assert.equal(await area.evaluate(n=>n.classList.contains('offcanvas-start')),true);assert.ok(Math.abs((await area.boundingBox()).width-(await form.boundingBox()).width)<1);
   await area.locator('[name="name"]').fill('Área agregada 42');await area.locator('[type="submit"]').click();await area.waitFor({state:'hidden'});await settle();assert.equal(await title.inputValue(),'Borrador que no se pierde');assert.equal(await createArea.evaluate(n=>document.activeElement===n),true);assert.equal(await form.locator('[data-area-name="Área agregada 42"] input').isChecked(),true);
   await createArea.click();await settle();await close(area);assert.equal(await createArea.evaluate(n=>document.activeElement===n),true);await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelector('[data-activity-selection-panel]').hidden);await close(form);await close(activities);
  }
  await close(filter);
  if(role==='administrativo'){
   await page.locator('[data-panel-access="almanac"]').click();const almanac=page.locator('#planning-almanac-panel');await settle();
   const geometry=await almanac.evaluate(n=>{const body=n.querySelector('.offcanvas-body'),list=n.querySelector('[data-almanac-list]'),b=body.getBoundingClientRect(),l=list.getBoundingClientRect();return {bodyBottom:b.bottom,listBottom:l.bottom,height:l.height,scroll:getComputedStyle(list).overflowY,tiles:n.querySelectorAll('[data-holiday-type-tile]').length};});
   assert.ok(geometry.bodyBottom-geometry.listBottom>=12&&geometry.bodyBottom-geometry.listBottom<=16,JSON.stringify(geometry));assert.ok(geometry.height>100,JSON.stringify(geometry));assert.equal(geometry.scroll,'auto');assert.equal(geometry.tiles,3);await shot('almanaque');
   const tile=almanac.locator('[data-holiday-type-tile="suspension"]');await tile.click();const form=page.locator('#planning-almanac-dialog');await settle();assert.equal(await form.evaluate(n=>n.classList.contains('offcanvas-end')),true);await shot('formulario');await close(form);assert.equal(await tile.evaluate(n=>document.activeElement===n),true);await close(almanac);
   if(width>760){await page.locator('[data-planning-view="gantt"]').click();await page.locator('[data-gantt-scale]').first().waitFor();await shot('gantt');await page.locator('[data-planning-view="year"]').click();}
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  const before=await model();await page.reload();await access.waitFor();const after=await model();assert.deepEqual(after,before);assert.deepEqual(after.activities,seed.activities);assert.deepEqual(after.calendars,seed.calendars);assert.deepEqual(after.history[0],seed.history[0]);assert.deepEqual(errors,[]);
  console.log(`${engine} ${width} px ${role}: Interfaz v3, año, capas, foco, Almanaque y datos: OK`);await context.close();
 }
 if(process.env.HOLD_CAPTURE==='1')await new Promise(resolve=>setTimeout(resolve,55000));
 }finally{await browser.close();}
}
