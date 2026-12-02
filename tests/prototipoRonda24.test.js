// Ronda 24: "Calendario" queda solo para el panel de calendarios; la vista se llama "Meses".
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {workModeTooltip} from '../src/planning/iconControls.js';

const pages=['administracion.html','publico.html'].map(f=>readFileSync(new URL(`../${f}`,import.meta.url),'utf8'));

test('La vista "Meses" no comparte nombre ni ícono con el panel "Calendarios" y se separa de las acciones',()=>{
 for(const html of pages){
  const start=html.indexOf('data-planning-host="view-switch"'),views=html.slice(start,html.indexOf('</div></nav>',start));
  assert.match(views,/role="group" aria-label="Vista" hidden>\s*<div class="vr mx-2" aria-hidden="true"><\/div>/);
  assert.match(views,/data-planning-view="year" aria-label="Meses" aria-pressed="true"><i class="bi bi-grid-3x3-gap" aria-hidden="true"><\/i><span class="d-none d-sm-inline"> Meses<\/span>/);
  assert.doesNotMatch(views,/Calendario|bi-calendar3/);
  assert.match(html,/data-id="calendario" data-title="Calendarios" data-icono="&#xF214;"/);
 }
 assert.equal(workModeTooltip({getAttribute:()=> 'year'}),'Meses');
});
