import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const playwright=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
const origin=process.env.DEMO_ORIGIN||'http://127.0.0.1:5183';
for(const engine of process.env.BROWSER_ENGINE?[process.env.BROWSER_ENGINE]:['webkit','firefox','chromium']){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{channel:'chrome'}:{})});
 try{for(const mobile of [false,true]){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900},hasTouch:mobile,...(engine!=='firefox'?{isMobile:mobile}:{})}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));await page.goto(`${origin}/administracion.html?rol=administrativo`);await page.locator('[data-open-activity]').first().waitFor({state:'attached'});
  const access=id=>page.locator(`[data-panel-access="${id}"]`),panel=id=>page.locator(`[data-panel="${id}"]`);
  const settle=()=>page.waitForFunction(()=>!document.querySelector('.offcanvas.showing,.offcanvas.hiding,[data-month-layout-pending]'));
  async function open(id){if(await access(id).getAttribute('aria-pressed')!=='true')await access(id).click();await page.waitForFunction(id=>{const node=document.querySelector(`[data-panel="${id}"]`);return node&&!node.hidden&&(node.classList.contains('show')||node.classList.contains('docked-panel'));},id);await settle();}
  assert.equal(await page.locator('[data-panel-access][aria-pressed="true"]').count(),0);
  assert.equal(await page.locator('[data-panel-pin][aria-pressed="true"]').count(),0);
  await open('filters');assert.equal(await panel('filters').locator('[data-time-toggle],[data-time-scope],input[type=radio]').count(),0);
  await panel('filters').locator('[data-date-from]').fill('2026-03-01');await panel('filters').locator('[data-date-to]').fill('2026-03-31');await page.locator('.planning-year-muted').waitFor();
  assert.match(await panel('filters').innerText(),/Usando fechas/);
  await panel('filters').locator('[data-filter-open="calendars"]').click();
  assert.equal(await page.locator('[data-planning-host="filter-main"]').evaluate(node=>node.inert),true);
  await panel('filters').locator('[data-calendar-toggle="Regulares"]').click();await panel('filters').locator('[data-calendar-choice][value="excel-2026-v1-1"]').check();
  assert.equal(await page.locator('[data-planning-host="view-title"]').textContent(),'Regulares 2026');assert.equal(await page.locator('[data-planning-host="calendar-actions"]').isVisible(),true);
  await page.keyboard.press('Escape');assert.equal(await page.locator('[data-planning-host="filter-panel"]').isVisible(),false);assert.equal(await access('filters').getAttribute('aria-pressed'),'true');
  assert.equal(await page.evaluate(()=>document.activeElement.matches('[data-filter-open="calendars"]')),true);
  await panel('filters').locator('[data-clear-dates]').click();assert.equal(await page.locator('[data-date-from]').inputValue(),'');assert.equal(await page.locator('[data-using-dates]').innerText(),'Usando calendarios');
  await panel('filters').locator('[data-filter-open="calendars"]').click();await panel('filters').locator('[data-calendar-choice][value="excel-2026-v1-1"]').uncheck();await panel('filters').locator('[data-filter-back]').click();
  assert.equal(await page.locator('[data-planning-host="calendar-summary"]').textContent(),'Todos');assert.equal(await page.locator('[data-planning-host="calendar-actions"]').isVisible(),false);
  await panel('filters').locator('[data-filter-open="organization"]').click();await panel('filters').locator('[data-organization-toggle="direccion-2"]').click();await panel('filters').locator('[data-organization-area][value="demo-docencia"]').check();
  assert.equal(await panel('filters').locator('[data-organization-direction][value="direccion-2"]').getAttribute('aria-checked'),'mixed');
  await panel('filters').locator('[data-organization-area][value="demo-docencia"]').uncheck();await page.keyboard.press('Escape');await page.keyboard.press('Escape');assert.equal(await access('filters').getAttribute('aria-pressed'),'false');
  if(!mobile){await page.locator('[data-view-scope="administrative"]').click();assert.equal(await page.locator('[data-institutional-view]').inputValue(),'administrative');await page.locator('[data-view-scope="all"]').click();}
  else {await page.locator('[data-institutional-view]').selectOption('academic');assert.equal(await page.locator('[data-view-scope="academic"]').getAttribute('aria-pressed'),'true');await page.locator('[data-institutional-view]').selectOption('all');}
  await open('activities');
  await page.evaluate(()=>{const trap=bootstrap.Offcanvas.getInstance(document.querySelector('[data-panel="activities"]'))._focustrap,activate=trap.activate;window.resumedFocus=[];trap.activate=function(){window.resumedFocus.push(this._config.autofocus);return activate.call(this);};});
  // Clics reales y toques: comprobar las cuatro primeras y otras cuatro sin repintado.
  for(const pinned of mobile?[false]:[false,true]){
   if(pinned){await panel('activities').locator('[data-panel-pin]').click();await settle();}
   await page.evaluate(()=>{window.clickLog=[];window.listChanges=0;window.listObserver?.disconnect();window.listObserver=new MutationObserver(()=>window.listChanges++);window.listObserver.observe(document.querySelector('[data-planning-host="activity-list"]'),{childList:true});});
   for(let i=0;i<8;i++){
    const row=page.locator('[data-open-activity]').nth(i);await row.evaluate(node=>window.lastOpener=node);
    if(mobile)await row.tap();else await row.click();await page.locator('.planning-dialog').waitFor();await page.keyboard.press('Escape');await page.locator('.planning-dialog').waitFor({state:'detached'});
    assert.equal(await access('activities').getAttribute('aria-pressed'),'true');await page.waitForFunction(()=>document.activeElement===window.lastOpener);
   }
   assert.equal(await page.evaluate(()=>window.listChanges),0,`${engine}: foco y clic no repintan la lista`);
   if(!pinned)assert.equal(await page.evaluate(()=>window.resumedFocus.length>=8&&window.resumedFocus.every(value=>value===false)),true,'Reactivar la trampa no enfoca el contenedor');
  }
  const clear=page.locator('[data-clear-selection]');assert.equal(await clear.isDisabled(),true);
  await page.locator('[data-highlight]').first().click();await page.locator('[data-search]').fill('Matrícula');await page.locator('[data-list-tab="category"]').click();await page.locator('[data-category-filter]').first().check();await clear.click();
  assert.equal(await page.locator('[data-search]').inputValue(),'');assert.equal(await clear.isDisabled(),true);assert.equal(await page.locator('[data-highlight][aria-pressed="true"]').count(),0);
  assert.equal(await page.evaluate(()=>document.activeElement.matches('[data-search]')),true);assert.equal(await clear.locator('.bi-highlighter').count(),1);assert.equal(await clear.locator('.bi-x-circle-fill[aria-hidden=true]').count(),1);
  assert.equal(await page.locator('[data-category-filter]:checked,[data-activity-name]:checked').count(),0);
  await panel('activities').locator('[data-panel-close]').click();
  // El salto mantiene los meses disponibles con content-visibility.
  await page.locator('[data-focus-month]').selectOption('2026-12');assert.equal(await page.locator('section.month-card').count(),1);await page.locator('[data-focus-month]').selectOption('all');assert.equal(await page.locator('section.month-card').count(),12);
  assert.equal(await page.locator('section.month-card').last().getAttribute('aria-hidden'),null);
  if(engine!=='webkit')assert.equal(await page.evaluate(()=>{document.activeElement.blur();getSelection().removeAllRanges();return window.find('Diciembre',false,false,true);}),true);
  await page.emulateMedia({media:'print'});assert.equal(await page.locator('section.month-card').last().evaluate(node=>getComputedStyle(node).contentVisibility),'visible');await page.emulateMedia({media:'screen'});
  if(!mobile){
   await page.setViewportSize({width:991,height:900});assert.equal(await page.locator('[data-institutional-view]').isVisible(),true);assert.equal(await page.locator('.planning-view-tabs').isVisible(),false);
   await page.locator('[data-institutional-view]').selectOption('academic');await page.setViewportSize({width:1440,height:900});assert.equal(await page.locator('[data-view-scope="academic"]').getAttribute('aria-pressed'),'true');await page.locator('[data-view-scope="all"]').click();
   for(const id of ['filters','activities']){await open(id);const pin=panel(id).locator('[data-panel-pin]');if(await pin.getAttribute('aria-pressed')==='false'){await pin.click();await settle();}}
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Vista con ambos paneles fijados cabe en la pantalla');
   assert.ok(await page.locator('.planning-calendar-wrapper').evaluate(node=>node.getBoundingClientRect().width)>=640);
   assert.equal(await page.evaluate(()=>{const controls=[...document.querySelectorAll('[data-panel-access],[data-focus-month]')].filter(node=>node.getClientRects().length).map(node=>node.getBoundingClientRect());return controls.every((rect,index)=>!index||rect.left>=controls[index-1].right);}),true,'Mes no se superpone a los accesos');
   for(const id of ['filters','activities']){await panel(id).locator('[data-panel-close]').click();await settle();}
  }
  if(engine==='chromium'&&!mobile&&process.env.CHECK_PERFORMANCE==='1'){
   await page.locator('[data-planning-view="gantt"]').click();await page.locator('.isur-gantt-resizer').waitFor();await page.locator('[data-planning-view="year"]').click();
   await page.reload();await page.locator('[data-open-activity]').first().waitFor({state:'attached'});await page.evaluate(()=>window.scrollTo(0,0));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));const cdp=await context.newCDPSession(page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Performance.enable');
   await page.evaluate(()=>{window.longTasks=[];new PerformanceObserver(list=>window.longTasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:false});});
   const timings=[];
   async function measure(selector){
    await page.locator(selector).hover();
    const before=(await cdp.send('Performance.getMetrics')).metrics;
    const result=await page.evaluate(selector=>new Promise(resolve=>{const start=performance.now();document.querySelector(selector).click();const click=performance.now()-start;const finish=()=>{if(document.querySelector('[data-month-layout-pending]')){setTimeout(finish,16);return;}requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({click:Math.round(click),longest:Math.round(Math.max(0,...window.longTasks.filter(t=>t.start>=start-1).map(t=>t.duration)))})));};setTimeout(finish,320);}),selector);
    timings.push({selector,...result});const after=(await cdp.send('Performance.getMetrics')).metrics;console.log(selector,result,Object.fromEntries(after.filter(m=>['ScriptDuration','LayoutDuration','RecalcStyleDuration'].includes(m.name)).map(m=>[m.name,Math.round((m.value-before.find(b=>b.name===m.name).value)*1000)])));await settle();
   }
   for(const pinned of [false,true]){
    for(const id of ['filters','activities','history']){
     await open(id);const pin=panel(id).locator('[data-panel-pin]');if((await pin.getAttribute('aria-pressed')==='true')!==pinned){await pin.click();await settle();}await panel(id).locator('[data-panel-close]').click();await settle();
     await measure(`[data-panel-access="${id}"]`);await measure(`[data-panel="${id}"] [data-panel-close]`);
    }
    for(const id of ['almanac','calendar']){await measure(`[data-panel-access="${id}"]`);await measure('button[data-dismiss-dialog]');}
   }
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1});console.log('CPU 4×, mayor clic/tarea (ms):',Math.max(...timings.map(t=>t.click)),Math.max(...timings.map(t=>t.longest)));assert.ok(timings.every(t=>t.click<=60&&t.longest<=60),JSON.stringify(timings));
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
  await page.goto(`${origin}/publico.html?rol=alumno`);await page.locator('[data-open-activity]').first().waitFor({state:'attached'});await open('activities');await page.locator('[data-important]').first().click();await panel('activities').locator('[data-panel-close]').click();await open('filters');await page.locator('[data-only-favorites]').check();await panel('filters').locator('[data-panel-close]').click();await open('activities');assert.equal(await page.locator('[data-open-activity]').count(),1);
  await page.locator('[data-highlight]').first().click();await page.locator('[data-clear-selection]').click();assert.equal(await page.locator('[data-important][aria-pressed="true"]').count(),1);assert.equal(await page.locator('[data-only-favorites]').isChecked(),true);
  assert.equal(await page.locator('.planning-view-tabs').isVisible(),false);
  assert.deepEqual(errors,[]);console.log(`${engine} ${mobile?'390×844 táctil':'1440×900'}: tiempo, paneles por capas, Vista, selección, impresión y detalles consecutivos: OK`);await context.close();
 }}finally{await browser.close();}
}
