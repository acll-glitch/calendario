import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningActions,planningReducer} from '../../src/planning/state.js';
import {createReferencePlanning,visibleActivities,queryOptions,queryRange} from '../../src/planning/domain.js';
import {createPlanningService} from '../../src/planning/service.js';
import {timeControls,calendarControls} from '../../src/planning/queryControls.js';
import {calendarGroups,calendarGroupSelection} from '../../src/planning/calendarSelection.js';
import {holidayDates,groupHolidays,holidayRangeLabel} from '../../src/planning/holidayRanges.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {formatDate,parseDate} from '../../src/utils/dates.js';
import {expandHolidays} from '../../src/planning/nonWorkingDays.js';

const planning=createReferencePlanning();
const state=patch=>planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',...patch}},planningActions.hydrate(planning));

test('CalendarId guardado migra a calendarIds; favoritos a Lista y filtros antiguos a Todas',()=>{
 const id=planning.calendars[0].id,s=state({calendarId:id,timeScope:'calendar',listTab:'favorites',directionId:'direccion-2',areaId:'demo-docencia'});
 assert.deepEqual(s.ui.calendarIds,[id]);assert.equal(Object.hasOwn(s.ui,'calendarId'),false);
 assert.equal(Object.hasOwn(s.ui,'listTab'),false);assert.deepEqual(s.ui.organizationAreaIds,[]);assert.equal(Object.hasOwn(s.ui,'organizationScope'),false);
 const none=planningReducer(s,planningActions.ui({calendarIds:[]}));assert.deepEqual(none.ui.calendarIds,[]);
 assert.deepEqual(visibleActivities(planning,queryOptions(none.ui)),visibleActivities(planning,{role:'administrativo'}));
 assert.doesNotMatch(timeControls(planning,none.ui),/Marca al menos un calendario/);
});

test('Varios calendarios forman la unión, sin duplicados y respetando sus propios intervalos y permisos',()=>{
 for(const role of ['administrativo','alumno','publico']){
  const ids=planning.calendars.slice(0,3).map(c=>c.id),query={scope:'calendar',calendarIds:ids,role};
  const expected=new Set(ids.flatMap(calendarId=>visibleActivities(planning,{scope:'calendar',calendarId,role})).map(a=>a.id));
  const union=visibleActivities(planning,query);assert.deepEqual(new Set(union.map(a=>a.id)),expected);assert.equal(union.length,expected.size);
  const ranges=ids.map(calendarId=>queryRange(planning,{scope:'calendar',calendarId,role})).filter(Boolean);
  assert.deepEqual(queryRange(planning,query),{start:ranges.map(r=>r.start).sort()[0],end:ranges.map(r=>r.end).sort().at(-1)});
 }
 const p={...planning,calendars:[{id:'a',name:'A',start:'2027-01-01',end:'2027-01-31',type:'academic'},{id:'b',name:'B',start:'2027-03-01',end:'2027-03-31',type:'administrative'}],activities:[{...planning.activities[0],id:'gap',calendarIds:['a'],start:'2027-02-01',end:'2027-02-01'},{...planning.activities[0],id:'secret',audience:'public',calendarIds:['b'],start:'2027-03-01',end:'2027-03-01'}]};
 assert.deepEqual(visibleActivities(p,{scope:'calendar',calendarIds:['a','b'],role:'alumno'}),[]);
 assert.deepEqual(visibleActivities(p,{scope:'calendar',calendarIds:['a','b'],role:'administrativo'}).map(a=>a.id),['secret']);
});

async function serviceFixture(){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});let saved;
 const service=createPlanningService({store,repository:{load:async()=>saved,save:async value=>{saved=structuredClone(value);}}});await service.initialize();
 return {service,model:()=>store.getState().planning,saved:()=>saved};
}

test('Agregar y quitar rango guarda un registro y un cambio con constancias completas y persistencia',async()=>{
 const {service,model,saved}=await serviceFixture(),before=structuredClone(model()),nombre='Semana institucional';
 await service.addHoliday({desde:'2027-06-08',hasta:'2027-06-10',nombre},{acceptActivities:true,mode:'skip'});
 const entry=model().history.at(-1),record=model().almanaque.find(h=>h.nombre===nombre);assert.equal(model().history.length,before.history.length+1);assert.equal(entry.entityId,record.id);assert.equal(entry.batch,undefined);
 assert.equal(entry.entityName,`Feriado agregado: ${nombre} · 8–10 jun. 2027`);
 assert.deepEqual(model().almanaque.filter(h=>h.nombre===nombre),[{id:record.id,nombre,tipo:'feriado',recurrencia:'ninguna',desde:'2027-06-08',hasta:'2027-06-10'}]);assert.equal(expandHolidays([record],'2027-01-01','2027-12-31').length,3);
 assert.deepEqual(saved(),model());assert.deepEqual(model().activities,before.activities);
 await service.removeHoliday(record.id);const removal=model().history.at(-1);assert.equal(removal.batch,undefined);assert.deepEqual(model().almanaque,before.almanaque);
 assert.equal(service.undoChange,undefined);assert.ok(model().history.some(e=>e.id===removal.id));
 assert.ok(model().history.some(e=>e.id===entry.id));assert.deepEqual(saved().almanaque,model().almanaque);
});

test('Rango inválido, más de 31 días o cualquier fecha ocupada rechazan todo sin historial parcial',async()=>{
 const {service,model}=await serviceFixture(),before=model();
 await assert.rejects(service.addHoliday({desde:'2027-06-08',hasta:'2027-06-07',nombre:'Uno'},{acceptActivities:true,mode:'skip'}),/igual o posterior/);
 await assert.rejects(service.addHoliday({desde:'2027-06-01',hasta:'2027-07-02',nombre:'Uno'},{acceptActivities:true,mode:'skip'}),/31 días/);
 const occupied=expandHolidays(before.almanaque,'2027-07-29','2027-07-29')[0];
 await assert.rejects(service.addHoliday({desde:'2027-07-27',hasta:'2027-07-30',nombre:'Uno'},{acceptActivities:true,mode:'skip'}),error=>error.message.includes('ya está en el almanaque como')&&error.message.includes('jul. 2027'));
 assert.strictEqual(model(),before);assert.ok(occupied);
 assert.equal(holidayDates('2027-06-01','2027-07-01').length,31);
 await service.addHoliday({desde:'2027-06-08',hasta:'',nombre:'Uno'},{acceptActivities:true,mode:'skip'});assert.equal(model().history.at(-1).entityId,model().almanaque.find(h=>h.nombre==='Uno').id);
});

test('Feriados consecutivos se agrupan por nombre, con barras en primera fila, cortes de semana/mes y sin sumar +N',()=>{
 const almanaque=holidayDates('2026-06-28','2026-07-02').map(fecha=>({fecha,nombre:'Fiesta'}));
 assert.equal(groupHolidays(almanaque).length,1);assert.equal(holidayRangeLabel('2026-07-28','2026-07-29'),'28–29 jul. 2026');
 const activities=Array.from({length:3},(_,i)=>({...planning.activities[0],id:`a${i}`,title:`Actividad ${i}`,start:'2026-06-29',end:'2026-06-30'}));
 const html=renderMonthBands({year:2026,month:5,activities,almanaque,maxVisibleLanes:2});
 const bars=[...html.matchAll(/<button[^>]*class="event-band holiday-band[^>]*>/g)].map(m=>m[0]);assert.equal(bars.length,2);
 for(const bar of bars){assert.match(bar,/grid-row:2/);assert.doesNotMatch(bar,/data-event-id/);assert.match(bar,/aria-label="Feriado · Fiesta"/);}
 assert.match(bars[1],/grid-column:2\/4/);assert.match(html,/grid-row:3;/);assert.equal((html.match(/range-overflow[^>]*>\+1/g)||[]).length,2);assert.doesNotMatch(html,/range-overflow[^>]*>\+2/);
 const july=renderMonthBands({year:2026,month:6,activities:[],almanaque});assert.equal((july.match(/class="event-band holiday-band/g)||[]).length,1);
 assert.equal(groupHolidays([...almanaque,{fecha:'2026-07-03',nombre:'Otra'}]).length,2);
});

test('formatDate conserva exactamente el texto anterior, incluso al consultar la misma fecha muchas veces',()=>{
 for(const iso of ['2024-02-29','2027-01-01','2027-03-21','2027-07-29','2027-12-31','2027-08-03']){
  const previous=parseDate(iso).toLocaleDateString('es-PE',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  assert.equal(formatDate(iso),previous);assert.equal(formatDate(iso),previous);
 }
 assert.throws(()=>formatDate('2027-02-30'),/Fecha inválida/);
});
