import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {visibleVocabulary} from '../../src/planning/presentation.js';
import {activityCategories} from '../../src/domain/activityCategories.js';
import {activityTreeMarkup} from '../../src/planning/activityTree.js';
import {planningInitialState} from '../../src/planning/state.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';

test('El buscador de categorías ignora tildes y conserva el filtro aunque su casilla quede oculta',()=>{
 const p=createReferencePlanning(),ui={...planningInitialState.ui,filterMode:'category',categoryFilters:['pago']};
 const markup=activityTreeMarkup({activities:p.activities,categories:activityCategories,ui,search:'MATRICULA'});
 assert.match(markup,/value="matricula"/);assert.doesNotMatch(markup,/value="pago"/);
 assert.deepEqual(ui.categoryFilters,['pago']);
 assert.match(activityTreeMarkup({activities:p.activities,categories:activityCategories,ui}),/value="pago"[^>]*checked/);
 assert.ok(visibleActivities(p,{categories:ui.categoryFilters}).every(a=>a.category==='pago'));
 const panel=activityTreeMarkup({activities:p.activities,categories:activityCategories,ui});
 assert.doesNotMatch(panel,/data-show-mode/);
 assert.match(panel,/type="checkbox" data-category-filter/);
});
test('Varios resaltados muestran sus barras sin pintar los días aunque excedan las dos bandas anuales',()=>{
 const events=Array.from({length:5},(_,i)=>({id:`a${i}`,calendarId:'institutional',title:`Actividad ${i}`,category:'pago',start:'2027-04-06',end:'2027-04-10',highlighted:i===3||i===4}));
 const markup=renderMonthBands({year:2027,month:3,activities:events,maxVisibleLanes:2});
 assert.match(markup,/highlighted-band[^>]*data-event-id="a4"/);
 assert.equal((markup.match(/highlighted-band/g)||[]).length,2);
 assert.equal((markup.match(/highlighted-day/g)||[]).length,0);
 const oneRemoved=renderMonthBands({year:2027,month:3,activities:events.map(a=>a.id==='a4'?{...a,highlighted:false}:a),maxVisibleLanes:2});
 assert.equal((oneRemoved.match(/highlighted-band/g)||[]).length,1);assert.equal((oneRemoved.match(/highlighted-day/g)||[]).length,0);
 const cleared=renderMonthBands({year:2027,month:3,activities:events.map(a=>({...a,highlighted:false})),maxVisibleLanes:2});
 assert.doesNotMatch(cleared,/highlighted-band|highlighted-day/);assert.equal((cleared.match(/class="event-band /g)||[]).length,2);
});
