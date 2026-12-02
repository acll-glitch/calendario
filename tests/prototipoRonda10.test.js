import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Ronda 10: roles en el portal y herramientas antes del contexto del calendario',()=>{
 for(const page of ['administracion','publico']){
  const html=read(page+'.html'),portal=html.match(/<nav class="planning-portal-bar[\s\S]*?<\/nav>/)[0],calendar=html.match(/<nav class="planning-studio-bar[\s\S]*?<\/nav>/)[0];
  for(const [bar,order] of [[portal,['data-portal-menu','Calendario Institucional','data-role-switch','data-studio-theme','data-studio-fullscreen','Notificaciones','WhatsApp']],[calendar,['data-time-toggle','planning-studio-context','data-studio-new','data-studio-panels','data-planning-view="year"']] /* ronda 15: Nuevo junto a Paneles */]){
   const positions=order.map(mark=>bar.indexOf(mark));assert.ok(positions.every((n,i)=>n>=0&&(!i||n>positions[i-1])),order.join(','));
  }
  assert.doesNotMatch(calendar,/data-role-link/);assert.doesNotMatch(calendar,/btn-close[^>]+data-cancelar/); // ronda 11: el desplegable Filtrar ya no tiene fila de título ni ✕ (se cierra con Aceptar, Escape o clic afuera)
 }
});
test('Ronda 10: cierre visible y Cancelar solo en la desactivación de categorías aprobada',()=>{
 for(const path of ['src/planning/app.js','src/planning/timeDropdown.js','src/planning/datePickers.js','src/planning/resetConfirmation.js','src/components/Gantt/dependencyModal.js','src/components/Areas/AreaCreator.js','src/components/Activities/CategoryCreator.js']){const source=read(path);const exception="categoryWarning?'<button type=\"button\" class=\"btn btn-sm btn-outline-secondary\" data-cancel-confirmation>Cancelar</button>':''";if(path==='src/planning/app.js'){assert.ok(source.includes(exception));assert.doesNotMatch(source.replace(exception,''),/<button[^>]*>Cancelar<\/button>/);}else assert.doesNotMatch(source,/<button[^>]*>Cancelar<\/button>/);}
 assert.match(read('src/planning/app.js'),/btn-close[^>]+data-cancel-confirmation aria-label="Cerrar"/);
 assert.match(read('src/planning/app.js'),/favoritesOnly\|\|withCalendars\?'':highlightButton/);
});
