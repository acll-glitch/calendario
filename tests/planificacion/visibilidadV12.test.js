import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,visibleActivities} from '../../src/planning/domain.js';
import {groupDisplayActivities,displayRecordCount} from '../../src/planning/displayGroups.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {panelVisibilityOnlyChange} from '../../src/planning/layout.js';

test('las coincidencias de ocho fuentes ya están consolidadas antes de mostrarlas',()=>{
 const p=createReferencePlanning(),raw=visibleActivities(p,{role:'administrativo',scope:'year',year:2026}),shown=groupDisplayActivities(raw);
 assert.equal(p.activities.length,128);
 assert.equal(raw.length,123);
 assert.equal(shown.length,123);
 assert.equal(displayRecordCount(shown),123);
 assert.equal(new Set(p.activities.map(a=>a.id)).size,128);
});

test('matrícula del 18 de marzo es un registro con dos procedencias preservadas',()=>{
 const p=createReferencePlanning(),shown=groupDisplayActivities(visibleActivities(p,{role:'administrativo',year:2026}));
 const found=shown.filter(a=>a.title==='Matrículas'&&a.start<='2026-03-18'&&a.end>='2026-03-18');
 assert.equal(found.length,1);
 assert.equal(found[0].displayMembers.length,1);
 assert.equal(found[0].source.origins.length,2);
 assert.equal(new Set(found[0].source.origins.map(origin=>origin.calendarId)).size,2);
});

test('los feriados son 25 días del almanaque y no aparecen como actividades',()=>{
 const p=createReferencePlanning(),shown=groupDisplayActivities(visibleActivities(p,{role:'administrativo',year:2026}));
 assert.ok(shown.every(a=>a.category!=='feriado'));
 assert.equal(expandHolidays(p.almanaque,'2026-01-01','2027-01-01').length,25);
 assert.deepEqual(expandHolidays(p.almanaque,'2026-01-01','2026-01-02').map(({fecha,nombre})=>({fecha,nombre})).find(entry=>entry.fecha==='2026-01-01'),{fecha:'2026-01-01',nombre:'Año Nuevo'});
 assert.deepEqual(expandHolidays(p.almanaque,'2026-01-01','2026-01-02').map(({fecha,nombre})=>({fecha,nombre})).find(entry=>entry.fecha==='2026-01-02'),{fecha:'2026-01-02',nombre:'Día no laborable (por confirmar)'});
});

test('no agrupa registros manuales, orígenes dentro de la misma hoja ni áreas distintas',()=>{
 const one={id:'a',periodId:'p',title:'Cierre',start:'2026-01-01',end:'2026-01-02',category:'cierre',audience:'public',responsibleAreaId:'',collaboratorAreaIds:[],source:{kind:'excel-reference',calendarId:'sheet-1'}};
 const two={...one,id:'b',source:{kind:'excel-reference',calendarId:'sheet-2'}};
 const sameSheet={...one,id:'c'};
 const manual={...one,id:'d',source:{kind:'manual'}};
 const assigned={...two,id:'e',responsibleAreaId:'area-1',collaboratorAreaIds:[]};
 const groups=groupDisplayActivities([one,two,sameSheet,manual,assigned]);
 assert.equal(groups.length,4);
 assert.equal(groups[0].displayMembers.length,2);
 assert.equal(groups[1].displayMembers.length,1);
});

test('el calendario de planificación limita las bandas visibles a dos y conserva indicadores por día',()=>{
 const events=Array.from({length:5},(_,index)=>({id:`test-${index}`,calendarId:'reference',calendarTag:'2026-I',title:`Evento ${index}`,category:'clases',start:'2026-04-06',end:'2026-04-10'}));
 const compact=renderMonthBands({year:2026,month:3,activities:events,maxVisibleLanes:2});
 assert.equal((compact.match(/class="event-band /g)||[]).length,2);
 assert.ok(compact.includes('--band-lanes:2'));
 assert.ok(compact.includes('>+3</span>'));
 assert.ok(compact.includes('data-day="2026-04-08"'));
 const full=renderMonthBands({year:2026,month:3,activities:events});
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
 assert.match(app,/\['history','almanac','filter-history'\]\.includes\(kind\)&&!isAdmin\(\)/);
 assert.match(app,/isAdmin\(\)\?[^\n]*Ver historial local/);
 // Prototipo AppStudio: el panel Historial existe solo para el rol administrativo (studioMarkup.js lo quita a los demás).
 for(const name of ['administracion','publico'])assert.match(await readFile(new URL(`../../${name}.html`,import.meta.url),'utf8'),/data-id="historial"[^>]*data-roles="administrativo"/);
 assert.match(app,/function openHistory\(subject=null\)\{if\(!isAdmin\(\)\)return;/);
});
