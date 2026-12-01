import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const playwright=require(process.env.PLAYWRIGHT_MODULE||'C:/Users/acardenas/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/playwright');
const origin=process.env.DEMO_ORIGIN||'http://127.0.0.1:5183',label='Quitar selección y resaltados';
for(const engine of process.env.BROWSER_ENGINE?[process.env.BROWSER_ENGINE]:['firefox','webkit','chromium']){
 const browser=await playwright[engine].launch({headless:true,...(engine==='chromium'?{channel:'chrome'}:{})});
 try{for(const mobile of [false,true])for(const role of ['administrativo','alumno','publico']){
  const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1440,height:900}}),page=await context.newPage(),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(`${origin}/${role==='administrativo'?'administracion':'publico'}.html?rol=${role}`);await page.locator('[data-focus-month] option[value="2026-03"]').waitFor({state:'attached'});await page.locator('[data-focus-month]').selectOption('2026-03');
  await page.locator('[data-panel-access="activities"]').click();await page.waitForFunction(()=>document.querySelector('[data-panel="activities"]').classList.contains('show'));await page.evaluate(()=>document.fonts.ready);
  const clear=page.locator('[data-clear-selection]'),search=page.locator('[data-search]');
  async function geometry(){
   const result=await clear.evaluate(button=>{
    const rect=button.getBoundingClientRect(),badge=button.querySelector('.planning-clear-badge'),cross=badge.getBoundingClientRect(),field=button.parentElement.querySelector('.planning-search').getBoundingClientRect(),content=button.closest('.planning-tool-content').getBoundingClientRect(),panel=button.closest('[data-panel]').getBoundingClientRect();
    let clipped=false;for(let parent=button.parentElement;parent;parent=parent.parentElement){const style=getComputedStyle(parent),bounds=parent.getBoundingClientRect();if(['hidden','clip','auto','scroll'].includes(style.overflowX)&&(rect.left<bounds.left-.5||rect.right>bounds.right+.5))clipped=true;if(['hidden','clip','auto','scroll'].includes(style.overflowY)&&(rect.top<bounds.top-.5||rect.bottom>bounds.bottom+.5))clipped=true;}
    return {width:rect.width,height:rect.height,icon:getComputedStyle(button.querySelector('.bi-highlighter')).fontSize,crossFont:getComputedStyle(badge).fontSize,crossInside:cross.left>=rect.left&&cross.right<=rect.right&&cross.top>=rect.top&&cross.bottom<=rect.bottom,transform:getComputedStyle(badge).transform,gap:rect.left-field.right,center:Math.abs(rect.top+rect.height/2-field.top-field.height/2),contentSpace:content.right-rect.right,panelSpace:panel.right-rect.right,clipped};
   });
   assert.equal(result.width,32);assert.equal(result.height,32);assert.equal(result.icon,'16px');assert.equal(result.crossFont,'10px');assert.equal(result.crossInside,true);assert.equal(result.transform,'none');assert.ok(result.gap>=10&&result.gap<=12,JSON.stringify(result));assert.ok(result.center<.6,JSON.stringify(result));assert.ok(result.contentSpace>=4&&result.panelSpace>=4,JSON.stringify(result));assert.equal(result.clipped,false,JSON.stringify(result));
  }
  assert.equal(await clear.getAttribute('aria-label'),label);assert.equal(await clear.isDisabled(),true);await geometry();const count=await page.locator('[data-open-activity]').count();
  let favorite;
  if(role==='alumno'){favorite=await page.locator('[data-important]').first().getAttribute('data-important');await page.locator('[data-important]').first().click();assert.equal(await clear.isDisabled(),true);}
  await page.locator('[data-list-tab="category"]').click();await page.locator('[data-category-filter]').first().check();await page.locator('[data-list-tab="all"]').click();await page.locator('[data-highlight]').first().click();await search.fill('Sin coincidencias para verificar limpieza');
  assert.equal(await clear.isDisabled(),false);await geometry();await clear.hover();await page.waitForFunction(text=>document.querySelector('.tooltip-inner')?.textContent===text,label);await page.mouse.move(0,0);await search.focus();await page.keyboard.press('Tab');assert.equal(await clear.evaluate(node=>document.activeElement===node),true);await page.waitForFunction(text=>document.querySelector('.tooltip-inner')?.textContent===text,label);
  await clear.click();assert.equal(await search.inputValue(),'');assert.equal(await clear.isDisabled(),true);assert.equal(await search.evaluate(node=>document.activeElement===node),true);assert.equal(await page.locator('[data-highlight][aria-pressed="true"]').count(),0);assert.equal(await page.locator('.planning-has-highlights').count(),0);assert.equal(await page.locator('[data-open-activity]').count(),count);assert.equal(await page.locator('[data-focus-month]').inputValue(),'2026-03');
  if(favorite)assert.equal(await page.locator(`[data-important="${favorite}"]`).getAttribute('aria-pressed'),'true');
  await page.locator('[data-list-tab="category"]').click();assert.equal(await page.locator('[data-category-filter]:checked,[data-activity-name]:checked').count(),0);await geometry();assert.deepEqual(errors,[]);
  console.log(`${engine} ${mobile?'390×844':'1440×900'} ${role}: botón 32 px, cruz interior, separación, aviso y limpieza: OK`);await context.close();
 }}finally{await browser.close();}
}
