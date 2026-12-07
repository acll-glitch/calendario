import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createReferencePlanning,validatePlanning,validatePeriod} from '../../src/planning/domain.js';
import {timeControls,studentCalendarControl} from '../../src/planning/queryControls.js';
import {historyContent} from '../../src/planning/historyPanel.js';
import {projectGanttState} from '../../src/planning/ganttAdapter.js';
import {headerLabels} from '../../src/components/Gantt/GanttView.js';
import {ganttAlmanacMarkup} from '../../src/components/Gantt/almanacMarkup.js';
import {getGanttTimeline,fitGanttTimeline} from '../../src/domain/ganttTimeline.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import {formatDate} from '../../src/utils/dates.js';

const fecha='2027-06-02',nombre='Día <Sur> & período';
async function fixture({role='administrativo',shared,ui={}}={}){
 const db=shared||new Map();let fail=false;
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');db.set(k,v);}};
 const repository=createLocalPlanningRepository({storage,key:'almanaque-test'});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role,...ui}});
 const service=createPlanningService({store,repository});await service.initialize();
 return {store,service,repository,db,model:()=>service.getPlanning(),fail:()=>{fail=true;}};
}

test('Agregar y quitar fechas no modifica actividades, fuentes ni tramos; historial usa un Id estable',async()=>{
 const f=await fixture(),before=structuredClone(f.model());
 await f.service.addHoliday({fecha,nombre:`  ${nombre}  `},{acceptActivities:true,mode:'skip'});const entry=f.model().history.at(-1);
 const record=f.model().almanaque.find(h=>h.desde===fecha);assert.deepEqual(record,{id:entry.entityId,nombre,tipo:'feriado',recurrencia:'ninguna',desde:fecha,hasta:fecha});assert.equal(entry.entityType,'almanac');assert.ok(entry.entityName.includes(nombre));
 assert.equal(entry.before,null);assert.deepEqual(entry.after,record);
 assert.deepEqual(f.model().activities,before.activities);assert.deepEqual(f.model().periods,before.periods);assert.deepEqual(f.model().meta,before.meta);
 assert.deepEqual(await f.repository.load(),f.model());validatePlanning(f.model());
 const markup=historyContent(f.service.getHistory());assert.match(markup,/Almanaque/);assert.ok(markup.includes('Día &lt;Sur&gt; &amp; período'));assert.ok(markup.includes(formatDate(fecha)));
 await f.service.removeHoliday(record.id);const removal=f.model().history.at(-1);assert.equal(removal.operation,'retiro');assert.deepEqual(removal.before,record);assert.equal(removal.after,null);
 assert.deepEqual(f.model().almanaque,before.almanaque);
});

test('Fechas y nombres son obligatorios, no se duplican fechas y el nombre admite hasta 120 caracteres',async()=>{
 const f=await fixture(),before=f.model();
 for(const data of [{nombre},{fecha:'2027-02-29',nombre},{fecha:'2027-06-31',nombre},{fecha:'02/06/2027',nombre},{fecha},{fecha,nombre:''},{fecha,nombre:'   '},{fecha,nombre:'a'.repeat(121)},{fecha,nombre:123},{fecha:'2027-01-01',nombre:'Otro nombre'}])await assert.rejects(f.service.addHoliday(data,{acceptActivities:true,mode:'skip'}));
 await assert.rejects(f.service.removeHoliday(fecha),/no encontrada/);assert.strictEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
 await f.service.addHoliday({fecha,nombre:'á'.repeat(120)},{acceptActivities:true,mode:'skip'});assert.equal(f.model().almanaque.find(h=>h.desde===fecha).nombre.length,120);
 await assert.rejects(f.service.addHoliday({fecha,nombre:'Otra'},{acceptActivities:true,mode:'skip'}),/ya está/);
});

test('Agregar y quitar almanaque persiste y registra estados anteriores sin acciones de recuperacion',async()=>{
 const f=await fixture();await f.service.addHoliday({fecha,nombre},{acceptActivities:true,mode:'skip'});const entry=f.model().history.at(-1),record=f.model().almanaque.find(h=>h.nombre===nombre);await f.service.removeHoliday(record.id);assert.equal(f.model().almanaque.some(h=>h.id===record.id),false);assert.deepEqual(f.model().history.at(-1).before,record);assert.ok(f.model().history.some(h=>h.id===entry.id));assert.deepEqual((await f.repository.load()).almanaque,f.model().almanaque);assert.deepEqual((await fixture({shared:f.db})).model(),f.model());
});

test('Una fecha quitada se puede agregar con otro nombre conservando ambas constancias',async()=>{
 const f=await fixture(),original=f.model().almanaque.find(h=>h.recurrencia==='ninguna');await f.service.removeHoliday(original.id);const entry=structuredClone(f.model().history.at(-1));await f.service.addHoliday({fecha:original.desde,nombre:'Nombre nuevo'},{acceptActivities:true,mode:'skip'});assert.deepEqual(f.model().history.find(e=>e.id===entry.id),entry);assert.ok(f.model().almanaque.some(h=>h.nombre==='Nombre nuevo'));assert.equal(f.service.undoChange,undefined);
});

test('Una escritura fallida no cambia el almanaque, el historial ni la copia guardada',async()=>{
 for(const operation of ['add','remove']){
  const f=await fixture();const before=f.model();f.fail();
  const request=operation==='add'?f.service.addHoliday({fecha,nombre},{acceptActivities:true,mode:'skip'}):f.service.removeHoliday(before.almanaque[0].id);
  await assert.rejects(request,/Cuota llena/);assert.strictEqual(f.model(),before);assert.deepEqual(await f.repository.load(),before);
 }
});

test('Público y alumno leen el almanaque actualizado pero no pueden agregar, quitar sin acciones de historial',async()=>{
 const admin=await fixture(),readers=await Promise.all(['publico','alumno'].map(role=>fixture({role,shared:admin.db})));
 await admin.service.addHoliday({fecha,nombre},{acceptActivities:true,mode:'skip'});const id=admin.model().history.at(-1).id;
 for(const reader of readers){
  await reader.service.refresh();assert.deepEqual(reader.model().almanaque,admin.model().almanaque);
  await assert.rejects(reader.service.addHoliday({fecha:'2027-06-03',nombre},{acceptActivities:true,mode:'skip'}),/consulta/);await assert.rejects(reader.service.removeHoliday(fecha),/consulta/);assert.equal(reader.service.undoChange,undefined);
 }
 await admin.service.removeHoliday('2027-01-01');
 const reopened=await fixture({role:'publico',shared:admin.db});assert.equal(expandHolidays(reopened.model().almanaque,'2027-01-01','2027-01-01').length,0);assert.equal(expandHolidays(reopened.model().almanaque,fecha,fecha).length,1);
});

test('Actualizar desde un almacenamiento inválido conserva la consulta y los datos previos',async()=>{
 const f=await fixture(),before=f.model(),corrupt=structuredClone(before);corrupt.almanaque.push(corrupt.almanaque[0]);
 const bad=JSON.stringify(corrupt);f.db.set('almanaque-test',bad);await assert.rejects(f.service.refresh(),/duplicada/);assert.strictEqual(f.model(),before);assert.equal(f.db.get('almanaque-test'),bad);
});

test('Calendario y Gantt muestran y retiran el feriado sin crear barras de actividad',async()=>{
 const f=await fixture(),before=f.model().activities.length;await f.service.addHoliday({fecha,nombre},{acceptActivities:true,mode:'skip'});
 for(const role of ['administrativo','alumno','publico']){
  const ui={...f.store.getState().ui,role,view:'gantt',ganttScale:'month',visibleMonth:'2027-06'};
  const projection=projectGanttState({planning:f.model(),ui}),timeline=fitGanttTimeline(getGanttTimeline(projection.ui,projection.calendars[0].activities),1000,500);
  assert.deepEqual(projection.ui.almanaque,f.model().almanaque);
  const calendar=renderMonthBands({year:2027,month:5,activities:[],almanaque:f.model().almanaque});assert.match(calendar,/almanac-day[^>]*data-day="2027-06-02"/);assert.ok(calendar.includes('Día &lt;Sur&gt; &amp; período'));
  const headers=headerLabels(timeline,timeline.days,projection.ui.almanaque);assert.match(headers.lower,/almanac-day" data-gantt-day="2027-06-02"/);assert.ok(headers.lower.includes('Día &lt;Sur&gt; &amp; período'));
  assert.match(ganttAlmanacMarkup(timeline,projection.ui.almanaque),/data-gantt-holiday="2027-06-02"/);
 }
 await f.service.removeHoliday(fecha);const t={from:'2027-06-01',to:'2027-06-03',px:20};assert.equal(ganttAlmanacMarkup(t,f.model().almanaque),'');assert.equal(f.model().activities.length,before);
});

test('La interfaz elimina Por tramo y restaura estados anteriores a Año completo sin alterar los datos internos',async()=>{

 for(const role of ['administrativo','alumno','publico']){
  const f=await fixture({role,ui:{timeScope:'period',periodId:'ref-period-2027-III',visibleMonth:'2027-02'}}),ui=f.store.getState().ui;
  assert.equal(ui.timeScope,'year');assert.equal(ui.visibleMonth,'all');assert.equal(f.model().periods.length,3);
  for(const scope of ['year','calendar','dates','period']){
   const markup=timeControls(f.model(),{...ui,timeScope:scope})+studentCalendarControl(ui);assert.doesNotMatch(markup,/Por tramo|data-select-period|value="period"|Tramo: todo/);assert.equal(markup.includes('data-only-favorites'),role==='alumno');
  }
 }
 const planning=createReferencePlanning(),original=structuredClone(planning.periods);validatePlanning(planning);assert.deepEqual(planning.periods,original);
 assert.throws(()=>validatePeriod({...original[0],code:'inválido'}),/código/);
 assert.ok(!planning.activities.some(a=>a.title==='Inicio del periodo'));
});
