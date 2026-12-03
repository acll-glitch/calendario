import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {prepareQueryModel} from '../../src/planning/queryModel.js';
import {visibleVocabulary} from '../../src/planning/presentation.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {categoryList,showControls} from '../../src/planning/queryControls.js';
import {planningInitialState} from '../../src/planning/state.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';

test('R26 Inicio del periodo permanece en el Excel pero no entra sin área natural',()=>{
 const p=createReferencePlanning();assert.equal(p.activities.filter(a=>a.category==='inicio').length,0);
 assert.equal(activityCategories.inicio.label,'Inicio del periodo');assert.equal(visibleVocabulary('Inicio del periodo'),'Inicio del periodo');
 assert.equal(p.activities.length,390);assert.equal(expandHolidays(p.almanaque,'2026-01-01','2027-01-01').length,25);
});
test('La carga migra datos previos una sola vez, conservando ediciones, retiros e historial',()=>{
 const p=createReferencePlanning();delete p.meta.periodStartVersion;
 p.calendars=p.calendars.filter(c=>c.id!=='excel-2026-v1-0');
 for(const a of p.activities){a.calendarIds=a.calendarIds.filter(id=>id!=='excel-2026-v1-0');if(a.category==='inicio'){a.title='Inicio del tramo';a.calendarIds=[];}}
 const first=p.activities.find(a=>a.category==='admision');first.deletedAt='2026-11-24';p.history=[{id:'conservar'}];
 const migrated=prepareQueryModel(p);
 assert.equal(migrated.activities.find(a=>a.id===first.id).title,first.title);assert.equal(migrated.activities.find(a=>a.id===first.id).deletedAt,first.deletedAt);
 assert.deepEqual(migrated.history,p.history);
 const next=migrated.activities.find(a=>a.id===first.id);next.calendarIds=[];next.title='Nombre editado';
 assert.deepEqual(prepareQueryModel(migrated),migrated);
});
test('El buscador de categorías ignora tildes y conserva el filtro aunque su casilla quede oculta',()=>{
 const p=createReferencePlanning(),ui={...planningInitialState.ui,filterMode:'category',categoryFilters:['pago']};
 const markup=categoryList(p.activities,activityCategories,ui.categoryFilters,'MATRICULA');
 assert.match(markup,/value="matricula"/);assert.doesNotMatch(markup,/value="pago"/);
 assert.deepEqual(ui.categoryFilters,['pago']);
 assert.match(categoryList(p.activities,activityCategories,ui.categoryFilters,''),/value="pago" checked/);
 assert.ok(visibleActivities(p,{categories:ui.categoryFilters}).every(a=>a.category==='pago'));
 const panel=showControls(p,ui,p.activities,activityCategories);
 assert.ok(panel.indexOf('>Todas</button>')<panel.indexOf('Buscar categoría'));
 assert.match(panel,/type="checkbox" data-category-filter/);
});
test('Varios resaltados muestran sus barras sin pintar los días aunque excedan las dos bandas anuales',()=>{
 const events=Array.from({length:5},(_,i)=>({id:`a${i}`,calendarId:'institutional',title:`Actividad ${i}`,category:'pago',start:'2026-04-06',end:'2026-04-10',highlighted:i===3||i===4}));
 const markup=renderMonthBands({year:2026,month:3,activities:events,maxVisibleLanes:2});
 assert.match(markup,/highlighted-band[^>]*data-event-id="a4"/);
 assert.equal((markup.match(/highlighted-band/g)||[]).length,2);
 assert.equal((markup.match(/highlighted-day/g)||[]).length,0);
 const oneRemoved=renderMonthBands({year:2026,month:3,activities:events.map(a=>a.id==='a4'?{...a,highlighted:false}:a),maxVisibleLanes:2});
 assert.equal((oneRemoved.match(/highlighted-band/g)||[]).length,1);assert.equal((oneRemoved.match(/highlighted-day/g)||[]).length,0);
 const cleared=renderMonthBands({year:2026,month:3,activities:events.map(a=>({...a,highlighted:false})),maxVisibleLanes:2});
 assert.doesNotMatch(cleared,/highlighted-band|highlighted-day/);assert.equal((cleared.match(/class="event-band /g)||[]).length,2);
});
