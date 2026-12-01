import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {GANTT_MOBILE_MESSAGE} from '../src/planning/ganttAvailability.js';
import {viewHelpText} from '../src/planning/organization.js';
const require=createRequire(import.meta.url);
const playwright=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/acardenas/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
const origin=process.env.DEMO_ORIGIN||'http://127.0.0.1:5183';
const traditionalText='Calendario',ganttText='Presentación';
for(const engine of process.env.BROWSER_ENGINE?[process.env.BROWSER_ENGINE]:['firefox','webkit','chromium']){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{channel:'chrome'}:{})});
 try{for(const mobile of [false,true])for(const role of ['administrativo','alumno','publico']){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${origin}/${role==='administrativo'?'administracion':'publico'}.html?rol=${role}`);
  const traditional=page.locator('[data-planning-view="year"]'),gantt=page.locator('[data-planning-view="gantt"]');await traditional.waitFor({state:'attached'});
  assert.equal((await traditional.innerText()).trim(),'Calendario');assert.equal(await traditional.getAttribute('aria-label'),'Calendario');assert.equal(await traditional.evaluate(node=>node.classList.contains('planning-icon-button')),false);
  assert.doesNotMatch(await page.locator('body').innerText(),/clásico/i);assert.equal(await traditional.evaluate(node=>bootstrap.Tooltip.getInstance(node)),null);
  async function keyboardFocus(button){
   await button.evaluate(node=>{const controls=[...document.querySelectorAll('a[href],button,input,select,[tabindex="0"]')].filter(item=>!item.disabled&&!item.closest('[hidden],[inert]')&&item.getClientRects().length&&getComputedStyle(item).visibility!=='hidden');controls[controls.indexOf(node)-1].focus({preventScroll:true});});
   await page.keyboard.press('Tab');assert.equal(await button.evaluate(node=>document.activeElement===node),true);
  }
  async function noTooltip(button){
   await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());await button.hover();
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await button.evaluate(node=>bootstrap.Tooltip.getInstance(node)),null);assert.ok(!await button.getAttribute('title'));
   await page.mouse.move(0,0);await keyboardFocus(button);await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.equal(await button.evaluate(node=>bootstrap.Tooltip.getInstance(node)),null);assert.equal(await page.locator('.tooltip').count(),0);await page.evaluate(()=>document.activeElement.blur());
  }
  async function tooltip(button,label){
   await page.mouse.move(0,0);await page.evaluate(()=>document.activeElement.blur());
   await button.hover();await page.waitForFunction(text=>document.querySelector('.tooltip-inner')?.textContent===text,label);assert.equal(await button.evaluate(node=>bootstrap.Tooltip.getInstance(node)!==null),true);
   await page.mouse.move(0,0);await page.waitForFunction(()=>!document.querySelector('.tooltip'));
   // Tab real desde el control anterior, sin enfocar directamente el botón probado.
   await keyboardFocus(button);
   await page.waitForFunction(text=>document.querySelector('.tooltip-inner')?.textContent===text,label);await page.keyboard.press('Shift+Tab');assert.equal(await button.evaluate(node=>bootstrap.Tooltip.getInstance(node)),null);await page.evaluate(()=>document.activeElement.blur());await page.waitForFunction(()=>!document.querySelector('.tooltip'));
  }
  if(role==='administrativo')await tooltip(traditional,traditionalText);else assert.equal(await traditional.isVisible(),false);
  if(role==='administrativo'){
   assert.equal((await gantt.innerText()).trim(),'Gantt');await tooltip(gantt,ganttText);
   if(!mobile)for(const scope of ['all','academic','administrative']){const tab=page.locator(`[data-view-scope="${scope}"]`),text=await tab.innerText(),name=await tab.getAttribute('aria-label');await noTooltip(tab);assert.equal(await tab.innerText(),text);assert.equal(await tab.getAttribute('aria-label'),name);assert.equal(await tab.evaluate(node=>node.classList.contains('planning-icon-button')),false);}
   const info=page.locator('[data-view-info]:visible');assert.equal(await info.getAttribute('aria-label'),'Perspectiva de visualización');await tooltip(info,viewHelpText);
   if(mobile){const box=await gantt.boundingBox();await page.mouse.click(box.x+box.width/2,box.y+box.height/2);}else await gantt.click();
   if(mobile){assert.equal(await gantt.getAttribute('aria-disabled'),'true');assert.equal(await page.locator('[data-planning-host="notice"]').innerText(),GANTT_MOBILE_MESSAGE);assert.equal(await traditional.getAttribute('aria-pressed'),'true');}
   else{await page.locator('.isur-gantt-resizer').waitFor();await traditional.click();await gantt.hover();await page.waitForFunction(text=>document.querySelector('.tooltip-inner')?.textContent===text,ganttText);await page.setViewportSize({width:390,height:844});await page.waitForFunction(()=>document.querySelector('[data-planning-view="gantt"]').getAttribute('aria-disabled')==='true');await tooltip(gantt,ganttText);}
   assert.equal((await traditional.innerText()).trim(),'Calendario');assert.equal(await traditional.getAttribute('data-planning-view'),'year');
  }else assert.equal(await gantt.isVisible(),false);
  await page.locator('[data-panel-access="filters"]').click();await page.waitForFunction(()=>document.querySelector('[data-panel="filters"]').classList.contains('show'));
  for(const selector of ['.planning-year-query>span','.planning-date-query>label'])assert.equal(await page.locator(selector).evaluateAll(nodes=>nodes.every(node=>getComputedStyle(node).fontSize==='14px')),true,'Año, Desde y Hasta a 14 px');
  await page.locator('[data-panel="filters"] [data-panel-close]').click();await page.waitForFunction(()=>!document.querySelector('.offcanvas.show,.offcanvas.showing,.offcanvas.hiding'));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);assert.deepEqual(errors,[]);
  console.log(`${engine} ${mobile?'celular':'PC'} ${role}: texto, hover, Tab, limpieza y disponibilidad: OK`);await context.close();
 }}finally{await browser.close();}
}
