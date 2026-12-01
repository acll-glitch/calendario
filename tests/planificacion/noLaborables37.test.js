import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {createReferencePlanning,validatePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {expandHolidays,migrateAlmanac,prepareNonWorkingPlanning,holidaySummary,validateAlmanac} from '../../src/planning/nonWorkingDays.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {ganttAlmanacMarkup} from '../../src/components/Gantt/almanacMarkup.js';
import {headerLabels} from '../../src/components/Gantt/GanttView.js';

async function fixture(){
 const db=new Map(),storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)};
 const repository=createLocalPlanningRepository({storage,key:'nolaborables'}),store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),service=createPlanningService({store,repository});
 await service.initialize();return {service,repository,db,model:()=>service.getPlanning()};
}
const dates=(records,year)=>expandHolidays(records,`${year}-01-01`,`${year}-12-31`).map(day=>day.fecha);

test('La base reúne los fijos sin año y Semana Santa solo en los años cargados',()=>{
 const model=createReferencePlanning(),newYear=model.almanaque.find(h=>h.nombre==='Año Nuevo'),holy=model.almanaque.find(h=>h.nombre==='Jueves y Viernes Santo');
 assert.equal(newYear.recurrencia,'fija');assert.equal(newYear.desde,'01-01');assert.equal(Object.hasOwn(newYear,'fecha'),false);assert.equal(Object.hasOwn(newYear,'fechas'),false);
 assert.deepEqual(holy.fechas,[{desde:'2026-04-02',hasta:'2026-04-03'},{desde:'2027-03-25',hasta:'2027-03-26'}]);assert.deepEqual(dates([holy],2028),[]);assert.deepEqual(dates([newYear],2032),['2032-01-01']);
 assert.equal(model.almanaque.filter(h=>h.nombre==='Fiestas Patrias').length,1);assert.equal(holidaySummary(model.almanaque.find(h=>h.nombre==='Fiestas Patrias')),'28–29 jul. · Fiestas Patrias · Feriado · cada año');validatePlanning(model);
});

test('La migración conserva los demás datos y preserva el Historial al actualizar a la parte 38, también al recargar',async()=>{
 const original=createReferencePlanning();original.activities[0].title='Edición que se conserva';original.calendars[0].name='Calendario conservado';original.areas.push({id:'mi-area',name:'Área conservada',directionId:original.directions[0].id});original.categories.push({id:'custom-conservada',label:'Categoría conservada',color:'#003060'});
 original.history=[{id:'historial-viejo',entityType:'activity',entityId:original.activities[0].id}];delete original.meta.almanacRecurrenceVersion;delete original.meta.historyResetVersion;
 original.almanaque=[{fecha:'2026-01-01',nombre:'Año Nuevo'},{fecha:'2027-01-01',nombre:'Año Nuevo'},{fecha:'2026-04-02',nombre:'Jueves Santo'},{fecha:'2026-04-03',nombre:'Viernes Santo'},{fecha:'2027-05-20',nombre:'Descanso conservado'},{fecha:'2026-06-10',nombre:'Encuentro anual'},{fecha:'2027-06-10',nombre:'Encuentro anual'}];
 let raw=JSON.stringify(original),writes=0;const repository=createLocalPlanningRepository({storage:{getItem:()=>raw,setItem:(_,value)=>{raw=value;writes++;}},key:'migracion'});
 const migrated=await repository.load();for(const key of ['activities','calendars','areas','directions','periods','categories'])assert.deepEqual(migrated[key],original[key]);assert.deepEqual(migrated.history,original.history);assert.equal(writes,1);assert.equal(migrated.almanaque.find(h=>h.nombre==='Encuentro anual').recurrencia,'fija');assert.equal(migrated.almanaque.find(h=>h.nombre==='Descanso conservado').recurrencia,'ninguna');
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}}),service=createPlanningService({store,repository});await service.initialize();await service.addHoliday({desde:'2028-05-20',nombre:'Cambio nuevo',tipo:'suspension'});assert.equal(service.getPlanning().history.length,2);
 const reopened=await repository.load();assert.equal(reopened.history.length,2);assert.strictEqual(prepareNonWorkingPlanning(reopened),reopened);assert.equal(JSON.parse(raw).history.length,2);
});

test('Un fijo se expande en todos los años, admite 29 de febrero y se quita/deshace completo',async()=>{
 const f=await fixture();await f.service.addHoliday({tipo:'feriado',recurrencia:'fija',desde:'02-28',hasta:'03-01',nombre:'Descanso bisiesto'});const record=f.model().almanaque.find(h=>h.nombre==='Descanso bisiesto');
 assert.deepEqual(dates([record],2027),['2027-02-28','2027-03-01']);assert.deepEqual(dates([record],2028),['2028-02-28','2028-02-29','2028-03-01']);assert.equal(f.model().history.length,1);
 await f.service.removeHoliday(record.id);assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);const removal=f.model().history.at(-1).id;await f.service.undoChange(removal);assert.deepEqual(f.model().almanaque.find(h=>h.id===record.id),record);
});

test('Variable: una fecha por año, añadir/quitar un año y quitar todo tienen deshacer atómico',async()=>{
 const f=await fixture(),payload={tipo:'suspension',recurrencia:'variable',nombre:'Cierre itinerante',desde:'2026-02-10',hasta:'2026-02-11'};
 await f.service.addHoliday(payload);const record=f.model().almanaque.find(h=>h.nombre===payload.nombre),creation=f.model().history.at(-1).id;
 await f.service.addHoliday({...payload,id:record.id,desde:'2027-02-17',hasta:'2027-02-18'});const addedYear=f.model().history.at(-1).id;assert.equal(f.model().almanaque.filter(h=>h.nombre===payload.nombre).length,1);assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,2);assert.deepEqual(dates([f.model().almanaque.find(h=>h.id===record.id)],2028),[]);
 const before=f.model();await assert.rejects(f.service.addHoliday({...payload,id:record.id,desde:'2027-02-20',hasta:'2027-02-20'}),/Ya hay una fecha cargada para 2027/);assert.strictEqual(f.model(),before);
 await f.service.removeHoliday(record.id,{year:'2026'});const removedYear=f.model().history.at(-1).id;assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,1);await f.service.undoChange(removedYear);assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,2);
 await f.service.removeHoliday(record.id);const removedAll=f.model().history.at(-1).id;assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);await f.service.undoChange(removedAll);assert.equal(f.model().almanaque.find(h=>h.id===record.id).fechas.length,2);
 await f.service.undoChange(addedYear);assert.deepEqual(f.model().almanaque.find(h=>h.id===record.id),record);await f.service.undoChange(creation);assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);
});

test('No pisar fechas se comprueba entre tipos, fijos y años variables; un fallo no guarda parcialmente',async()=>{
 const f=await fixture(),before=f.model();
 for(const payload of [
  {tipo:'receso',recurrencia:'fija',desde:'07-29',nombre:'Duplicado fijo'},
  {tipo:'suspension',recurrencia:'ninguna',desde:'2031-07-29',nombre:'Duplicado futuro'},
  {tipo:'receso',recurrencia:'variable',desde:'2027-03-25',nombre:'Duplicado variable'}
 ])await assert.rejects(f.service.addHoliday(payload),/ya está en el almanaque/);
 assert.strictEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
 await f.service.addHoliday({tipo:'suspension',desde:'2028-02-15',nombre:'Fecha ocupada'});const saved=f.model();await assert.rejects(f.service.addHoliday({tipo:'feriado',recurrencia:'fija',desde:'02-15',nombre:'Fijo nuevo'}),/15 feb\. 2028.*Fecha ocupada/);assert.strictEqual(f.model(),saved);
});

test('Las validaciones de orden, fecha, 31 días y nombre se aplican a las tres recurrencias',async()=>{
 const f=await fixture(),before=f.model();
 for(const recurrencia of ['ninguna','variable','fija']){
  const fixed=recurrencia==='fija',desde=fixed?'06-08':'2028-06-08',hasta=fixed?'06-07':'2028-06-07';
  await assert.rejects(f.service.addHoliday({recurrencia,desde,hasta,nombre:'Invertido'}),/igual o posterior/);
  await assert.rejects(f.service.addHoliday({recurrencia,desde:fixed?'06-01':'2028-06-01',hasta:fixed?'07-02':'2028-07-02',nombre:'Largo'}),/31 días/);
  await assert.rejects(f.service.addHoliday({recurrencia,desde,nombre:'x'.repeat(121)}),/120/);
 }
 await assert.rejects(f.service.addHoliday({recurrencia:'fija',desde:'02-30',nombre:'Imposible'}),/inválida/);assert.strictEqual(f.model(),before);
});

test('Las barras, los días y el Gantt usan el tipo y la recurrencia sin convertirlos en actividades',()=>{
 const records=[{id:'fixed',tipo:'feriado',recurrencia:'fija',nombre:'Fecha anual',desde:'05-10',hasta:'05-11'},{id:'one',tipo:'suspension',recurrencia:'ninguna',nombre:'Mantenimiento',desde:'2027-05-20',hasta:'2027-05-21'},{id:'moving',tipo:'receso',recurrencia:'variable',nombre:'Descanso',fechas:[{desde:'2027-05-25',hasta:'2027-05-26'}]}];
 const html=renderMonthBands({year:2027,month:4,activities:[],almanaque:records});for(const label of ['Feriado · Fecha anual','Suspensión · Mantenimiento','Receso · Descanso'])assert.ok(html.includes(label));assert.doesNotMatch(html,/data-event-id=/);
 const next=renderMonthBands({year:2028,month:4,activities:[],almanaque:records});assert.match(next,/Feriado · Fecha anual/);assert.doesNotMatch(next,/Suspensión · Mantenimiento|Receso · Descanso/);
 const timeline={from:'2027-05-01',to:'2027-05-31',px:20,days:31,allDays:true};assert.match(headerLabels(timeline,31,records).lower,/Suspensión · Mantenimiento/);assert.match(ganttAlmanacMarkup(timeline,records),/data-gantt-holiday="2027-05-20"/);
});

test('Una restauración de rango se rechaza si otra entidad ocupa uno de sus años',async()=>{
 const f=await fixture(),fixed=f.model().almanaque.find(h=>h.nombre==='Navidad');await f.service.removeHoliday(fixed.id);const removal=f.model().history.at(-1).id;
 await f.service.addHoliday({tipo:'receso',desde:'2030-12-25',nombre:'Descanso diferente'});const creation=f.model().history.at(-1).id;
 await assert.rejects(f.service.undoChange(removal),/ya está en el almanaque/);await f.service.undoChange(creation);await f.service.undoChange(removal);assert.deepEqual(f.model().almanaque.find(h=>h.id===fixed.id),fixed);
 assert.throws(()=>validateAlmanac([fixed,fixed]),/duplicada/);assert.deepEqual(migrateAlmanac([]),[]);
});
