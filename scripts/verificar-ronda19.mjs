import {existsSync,readdirSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const cache=path.join(process.env.LOCALAPPDATA||'', 'npm-cache','_npx');
const cached=existsSync(cache)?readdirSync(cache).map(id=>path.join(cache,id,'node_modules','playwright','index.mjs')).find(existsSync):null;
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||(cached?pathToFileURL(cached).href:'playwright'));
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
const page=await browser.newPage({viewport:{width:1440,height:1000}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto('http://127.0.0.1:5181/administracion.html?rol=administrativo');await page.waitForTimeout(1500);

await page.locator('[data-planning-command="activity"]').first().evaluate(n=>n.click());
await page.locator('[data-activity-tile="areas"]').waitFor();assert.equal(await page.locator('[data-activity-tile]').count(),4);
await page.locator('[data-activity-tile="areas"]').click();await page.locator('[data-role-field="responsibleAreaId"]').first().check();await page.locator('[data-role-field="responsiblePersonId"]').first().check();
await page.keyboard.press('Escape');await page.waitForTimeout(350);assert.equal(await page.locator('[data-activity-tile="areas"]').evaluate(n=>n===document.activeElement),true);
await page.locator('[data-activity-tile="collaborators"]').click();
const choice=page.locator('[data-role-field="collaboratorAreaIds"]:not(:disabled)').first();const area=await choice.inputValue();await choice.check();await page.locator('[data-role-field="collaboratorPersonIds"]:not(:disabled)').last().check();await page.keyboard.press('Escape');await page.waitForTimeout(350);
assert.match(await page.locator('[data-activity-tile="collaborators"]').innerText(),/1 áreas · 1 personas/);
await page.locator('[data-activity-tile="areas"]').click();await page.locator('[data-role-field="responsibleAreaId"][value="'+area+'"]').check();assert.equal(await page.locator('[name="collaboratorAreaIds"]').count(),0);assert.equal(await page.locator('[name="responsiblePersonId"]').inputValue(),'');assert.equal(await page.locator('[data-role-notice="person"]').isVisible(),true);
await page.locator('[data-role-field="responsiblePersonId"]').first().check();await page.keyboard.press('Escape');await page.waitForTimeout(350);
const grid=await page.locator('.planning-activity-tiles').evaluate(n=>getComputedStyle(n).gridTemplateColumns);assert.equal(grid.split(' ').length,2);
await page.setViewportSize({width:390,height:844});assert.equal((await page.locator('.planning-activity-tiles').evaluate(n=>getComputedStyle(n).gridTemplateColumns)).split(' ').length,2);await page.setViewportSize({width:1440,height:1000});
await page.locator('[name="title"]').fill('Prueba navegador R19');await page.locator('form [type="submit"]').filter({visible:true}).first().click();await page.waitForTimeout(600);const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('isur:planificacion:prueba-v1_3-consultas-v5')).activities.find(a=>a.title==='Prueba navegador R19'));assert.ok(saved?.responsibleAreaId);assert.ok(saved?.responsiblePersonId);assert.equal(Object.hasOwn(saved,'areaIds'),false);assert.deepEqual(errors,[]);console.log('R19 navegador: 4 mosaicos, 2 columnas, selección por rol, promoción y foco verificados.');
}finally{await browser.close();}

