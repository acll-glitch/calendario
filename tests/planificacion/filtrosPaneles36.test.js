import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,queryRange,queryOptions,visibleActivities} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {timeControls,calendarControls} from '../../src/planning/queryControls.js';
import {timeQuery} from '../../src/planning/timeQuery.js';
import {defaultDock,restoredDockPreferences} from '../../src/planning/dockAdapter.js';
import {iconDescriptor} from '../../src/planning/iconControls.js';
const planning=createReferencePlanning();
const ui=patch=>({...structuredClone(planningInitialState.ui),role:'administrativo',...patch});

test('Fechas válidas mandan sobre el año; limpiar vuelve al año y un rango incompleto avisa',()=>{
 let state=planningReducer({...structuredClone(planningInitialState),ui:ui({year:2026})},planningActions.hydrate(planning));
 state=planningReducer(state,planningActions.ui({dateFrom:'2026-07-01',dateTo:'2026-08-31'}));
 assert.equal(state.ui.timeScope,'dates');assert.deepEqual(queryRange(planning,queryOptions(state.ui)),{start:'2026-07-01',end:'2026-08-31'});
 state=planningReducer(state,planningActions.ui({year:2027}));assert.equal(state.ui.timeScope,'dates');assert.equal(queryRange(planning,queryOptions(state.ui)).start,'2026-07-01');
 state=planningReducer(state,planningActions.ui({dateFrom:'',dateTo:''}));assert.equal(state.ui.timeScope,'year');assert.deepEqual(queryRange(planning,queryOptions(state.ui)),{start:'2027-01-01',end:'2027-12-31'});
 assert.deepEqual(timeQuery({...state.ui,dateFrom:'2026-03-01'}),{scope:'year',hasDates:true,valid:false,error:true});
 assert.equal(timeQuery({...state.ui,dateFrom:'2026-03-31',dateTo:'2026-03-01'}).error,true);
});
test('Los calendarios seleccionados muestran su unión completa o se limitan a las fechas válidas',()=>{
 const ids=planning.calendars.slice(0,3).map(c=>c.id);
 for(const patch of [{year:2026},{dateFrom:'2026-03-01',dateTo:'2026-03-31'}]){
  const s=ui(patch),all=visibleActivities(planning,queryOptions(s)),selected=visibleActivities(planning,queryOptions({...s,calendarIds:ids}));
  const union=new Set(ids.flatMap(calendarId=>visibleActivities(planning,queryOptions({...s,calendarIds:[calendarId]}))).map(a=>a.id));
  assert.deepEqual(new Set(selected.map(a=>a.id)),union);if(patch.dateFrom)assert.ok(selected.every(a=>all.some(item=>item.id===a.id)));
  assert.deepEqual(visibleActivities(planning,queryOptions({...s,calendarIds:[]})),all);
 }
 const calendar={...planning.calendars[0],id:'past',start:'2025-01-01',end:'2025-12-31'},activity={...planning.activities[0],calendarIds:['past'],start:'2025-12-01',end:'2026-02-01'};
 assert.deepEqual(visibleActivities({...planning,calendars:[calendar],activities:[activity]},queryOptions(ui({year:2026,calendarIds:['past']}))),[activity]);
});
test('El modo guardado Por calendario conserva sus casillas y usa el rango completo',()=>{
 const calendarIds=[planning.calendars[0].id],s=planningReducer({...structuredClone(planningInitialState),ui:ui({timeScope:'calendar',year:2020,calendarIds,dateFrom:'2020-01-01',dateTo:'2020-12-31'})},planningActions.hydrate(planning));
 assert.equal(s.ui.timeScope,'calendar');assert.equal(s.ui.year,new Date().getFullYear());assert.deepEqual(s.ui.calendarIds,calendarIds);assert.equal(s.ui.dateFrom,'');assert.equal(s.ui.dateTo,'');
});
test('Por tiempo muestra año y fechas sin árbol; los calendarios se pintan por separado y sin aviso de selección vacía',()=>{
 const html=timeControls(planning,ui());assert.ok(html.indexOf('planning-year-query')<html.indexOf('planning-date-section'));
 assert.match(html,/Limpiar fechas/);assert.doesNotMatch(html,/type="radio"|data-calendar-choice|data-time-toggle/);
 const tree=calendarControls(planning,ui());assert.match(tree,/data-calendar-choice/);assert.doesNotMatch(tree,/Marca al menos un calendario/);
 assert.match(timeControls(planning,ui({dateFrom:'2026-03-01',dateTo:'2026-03-31'})),/planning-year-muted/);
});
test('Arranque y preferencias restauradas dejan todos los paneles cerrados y sin fijar, conservando anchos',()=>{
 assert.ok(Object.values(defaultDock.panels).every(p=>!p.open&&!p.pinned));
 const restored=restoredDockPreferences({panels:{filters:{open:true,pinned:true},activities:{open:true,pinned:true},history:{open:true,pinned:true}},dockWidths:{left:390,right:420}});
 assert.ok(Object.values(restored.panels).every(p=>!p.open&&!p.pinned));assert.deepEqual(restored.dockWidths,{left:390,right:420});
});
test('Quitar selección y resaltados tiene resaltador y distintivo de cierre con nombre accesible',()=>{
 const descriptor=iconDescriptor({matches:selector=>selector==='[data-clear-selection]',getAttribute:()=>null});
 assert.deepEqual(descriptor,{icon:'highlighter',label:'Quitar selección y resaltados',badge:'x-circle-fill'});
});
