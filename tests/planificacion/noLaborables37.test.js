import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {createReferencePlanning,validatePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {expandHolidays,holidaySummary,validateAlmanac} from '../../src/planning/nonWorkingDays.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {ganttAlmanacMarkup} from '../../src/components/Gantt/almanacMarkup.js';
import {headerLabels} from '../../src/components/Gantt/GanttView.js';

async function fixture(){
 const db=new Map(),storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)};
 const repository=createLocalPlanningRepository({storage,key:'nolaborables'}),store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),service=createPlanningService({store,repository});
 await service.initialize();return {service,repository,db,model:()=>service.getPlanning()};
}
const dates=(records,year)=>expandHolidays(records,`${year}-01-01`,`${year}-12-31`).map(day=>day.fecha);

test('Un fijo se expande en todos los años, admite 29 de febrero y se quita completo con constancia',async()=>{
 const f=await fixture();await f.service.addHoliday({tipo:'feriado',recurrencia:'fija',desde:'02-28',hasta:'03-01',nombre:'Descanso bisiesto'},{acceptActivities:true,mode:'skip'});const record=f.model().almanaque.find(h=>h.nombre==='Descanso bisiesto');
 assert.deepEqual(dates([record],2027),['2027-02-28','2027-03-01']);assert.deepEqual(dates([record],2028),['2028-02-28','2028-02-29','2028-03-01']);assert.equal(f.model().history.length,1);
 await f.service.removeHoliday(record.id);assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);const removal=f.model().history.at(-1).id;assert.deepEqual(f.model().history.at(-1).before,record);
});

test('Variable: una fecha por año, añadir/quitar un año y quitar todo tienen historial completo',async()=>{
 const f=await fixture(),payload={tipo:'suspension',recurrencia:'variable',nombre:'Cierre itinerante',desde:'2026-02-10',hasta:'2026-02-11'};
 await f.service.addHoliday(payload,{acceptActivities:true,mode:'skip'});const record=f.model().almanaque.find(h=>h.nombre===payload.nombre),creation=f.model().history.at(-1).id;
 await f.service.addHoliday({...payload,id:record.id,desde:'2027-02-17',hasta:'2027-02-18'},{acceptActivities:true,mode:'skip'});const addedYear=f.model().history.at(-1).id;assert.equal(f.model().almanaque.filter(h=>h.nombre===payload.nombre).length,1);assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,2);assert.deepEqual(dates([f.model().almanaque.find(h=>h.id===record.id)],2028),[]);
 const before=f.model();await assert.rejects(f.service.addHoliday({...payload,id:record.id,desde:'2027-02-20',hasta:'2027-02-20'},{acceptActivities:true,mode:'skip'}),/Ya hay una fecha cargada para 2027/);assert.strictEqual(f.model(),before);
 await f.service.removeHoliday(record.id,{year:'2026'});const removedYear=f.model().history.at(-1).id;assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,1);assert.equal(f.model().history.at(-1).before.fechas.length,2);
 await f.service.removeHoliday(record.id);const removedAll=f.model().history.at(-1).id;assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);assert.equal(f.model().history.at(-1).before.fechas.length,1);
 assert.ok(f.model().history.some(e=>e.id===addedYear));assert.ok(f.model().history.some(e=>e.id===creation));assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);
});

test('R43: coincidencias entre tipos se admiten; mismo tipo fijo/variable se rechaza sin guardar',async()=>{
 const f=await fixture();
 const receso={id:'receso-distinto',tipo:'receso',nombre:'Descanso',recurrencia:'fija',desde:'07-29',hasta:'07-29'};
 assert.equal(validateAlmanac([...f.model().almanaque,receso]),true);
 await f.service.addHoliday({tipo:'suspension',desde:'2030-02-15',nombre:'Fecha ocupada'},{mode:'skip'});const saved=f.model();
 await assert.rejects(f.service.addHoliday({tipo:'suspension',recurrencia:'fija',desde:'02-15',nombre:'Fijo mismo tipo'}),/ya está en el almanaque/);assert.strictEqual(f.model(),saved);
 await f.service.addHoliday({tipo:'feriado',recurrencia:'fija',desde:'02-15',nombre:'Feriado compatible'},{acceptActivities:true});
 assert.equal(f.model().almanaque.filter(h=>h.nombre==='Feriado compatible').length,1);
});

test('Las validaciones de orden, fecha, 31 días y nombre se aplican a las tres recurrencias',async()=>{
 const f=await fixture(),before=f.model();
 for(const recurrencia of ['ninguna','variable','fija']){
  const fixed=recurrencia==='fija',desde=fixed?'06-08':'2028-06-08',hasta=fixed?'06-07':'2028-06-07';
  await assert.rejects(f.service.addHoliday({recurrencia,desde,hasta,nombre:'Invertido'},{acceptActivities:true,mode:'skip'}),/igual o posterior/);
  await assert.rejects(f.service.addHoliday({recurrencia,desde:fixed?'06-01':'2028-06-01',hasta:fixed?'07-02':'2028-07-02',nombre:'Largo'},{acceptActivities:true,mode:'skip'}),/31 días/);
  await assert.rejects(f.service.addHoliday({recurrencia,desde,nombre:'x'.repeat(121)},{acceptActivities:true,mode:'skip'}),/120/);
 }
 await assert.rejects(f.service.addHoliday({recurrencia:'fija',desde:'02-30',nombre:'Imposible'},{acceptActivities:true,mode:'skip'}),/inválida/);assert.strictEqual(f.model(),before);
});

test('Las barras, los días y el Gantt usan el tipo y la recurrencia sin convertirlos en actividades',()=>{
 const records=[{id:'fixed',tipo:'feriado',recurrencia:'fija',nombre:'Fecha anual',desde:'05-10',hasta:'05-11'},{id:'one',tipo:'suspension',recurrencia:'ninguna',nombre:'Mantenimiento',desde:'2027-05-20',hasta:'2027-05-21'},{id:'moving',tipo:'receso',recurrencia:'variable',nombre:'Descanso',fechas:[{desde:'2027-05-25',hasta:'2027-05-26'}]}];
 const html=renderMonthBands({year:2027,month:4,activities:[],almanaque:records});for(const label of ['Feriado · Fecha anual','Suspensión · Mantenimiento','Receso · Descanso'])assert.ok(html.includes(label));assert.doesNotMatch(html,/data-event-id=/);
 const next=renderMonthBands({year:2028,month:4,activities:[],almanaque:records});assert.match(next,/Feriado · Fecha anual/);assert.doesNotMatch(next,/Suspensión · Mantenimiento|Receso · Descanso/);
 const timeline={from:'2027-05-01',to:'2027-05-31',px:20,days:31,allDays:true};assert.match(headerLabels(timeline,31,records).lower,/Suspensión · Mantenimiento/);assert.match(ganttAlmanacMarkup(timeline,records),/data-gantt-holiday="2027-05-20"/);
});

test('Quitar un rango deja constancia y permite otra entidad en esas fechas',async()=>{
 const f=await fixture(),fixed=f.model().almanaque.find(h=>h.desde==='2027-12-25');await f.service.removeHoliday(fixed.id);const removal=structuredClone(f.model().history.at(-1));await f.service.addHoliday({tipo:'receso',desde:'2030-12-25',nombre:'Descanso diferente'},{acceptActivities:true,mode:'skip'});
 assert.ok(!f.model().almanaque.some(h=>h.id===fixed.id));assert.deepEqual(f.model().history.find(e=>e.id===removal.id),removal);assert.equal(f.service.undoChange,undefined);assert.throws(()=>validateAlmanac([fixed,fixed]),/duplicada/);
});
