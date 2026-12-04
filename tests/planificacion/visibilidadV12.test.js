import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {panelVisibilityOnlyChange} from '../../src/planning/layout.js';

test('los registros de 2027 se muestran sin duplicar sus identificadores',()=>{
 const p=createReferencePlanning(),raw=visibleActivities(p,{role:'administrativo',scope:'year',year:2027});
 assert.equal(p.activities.length,74);
 assert.equal(raw.length,65);
 assert.equal(new Set(p.activities.map(a=>a.id)).size,74);
});

test('el calendario de planificación limita las bandas visibles a dos y conserva indicadores por día',()=>{
 const events=Array.from({length:5},(_,index)=>({id:`test-${index}`,calendarId:'reference',calendarTag:'2027-I',title:`Evento ${index}`,category:'clases',start:'2027-04-06',end:'2027-04-10'}));
 const compact=renderMonthBands({year:2027,month:3,activities:events,maxVisibleLanes:2});
 assert.equal((compact.match(/class="event-band /g)||[]).length,2);
 assert.ok(compact.includes('--band-lanes:2'));
 assert.ok(compact.includes('>+3</span>'));
 assert.ok(compact.includes('data-day="2027-04-08"'));
 const full=renderMonthBands({year:2027,month:3,activities:events});
 assert.equal((full.match(/class="event-band /g)||[]).length,5);
 assert.ok(full.includes('--band-lanes:5'));
});

test('la chincheta y la posición de paneles son independientes del filtrado',()=>{
 const store=createStore(planningReducer,{...planningInitialState,ui:{...planningInitialState.ui,role:'administrativo'}});
 const before=store.getState();
 store.dispatch(planningActions.dock({type:'ui/panel',payload:{id:'filters',patch:{pinned:false}}}));
 assert.ok(panelVisibilityOnlyChange(before,store.getState()));
 
 assert.equal(store.getState().ui.dock.panels.activities.pinned,false);
 const next=store.getState();
 store.dispatch(planningActions.dock({type:'ui/movePanel',payload:{id:'activities',side:'left'}}));
 assert.ok(panelVisibilityOnlyChange(next,store.getState()));
 assert.deepEqual(store.getState().ui.dock.panelOrder.left,['filters','activities']);
});

test('solo el rol administrativo muestra el historial general y el historial de actividad',async()=>{
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/\['history','filter-history'\]\.includes\(kind\)&&!hasAdminPanels\(\)/);
 assert.match(app,/hasAdminPanels\(\)\?[^\n]*Ver historial local/);
 // Prototipo AppStudio: el panel Historial existe solo para el rol administrativo (studioMarkup.js lo quita a los demás).
 for(const name of ['administracion','publico'])assert.match(await readFile(new URL(`../../${name}.html`,import.meta.url),'utf8'),/data-id="historial"[^>]*data-roles="administrativo"/);
 assert.match(app,/function openHistory\(subject=null\)\{if\(!hasAdminPanels\(\)\)return;/);
});
