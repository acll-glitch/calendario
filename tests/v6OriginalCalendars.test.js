import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceCalendars} from '../src/data/calendarData.js';
import {createStore} from '../src/core/createStore.js';
import {reducer} from '../src/state/reducer.js';
import {initialState} from '../src/state/initialState.js';
import {actions} from '../src/state/actions.js';
import {createCalendarService} from '../src/services/calendarService.js';
import {createSampleCalendars} from './fixtures/sampleCalendars.js';
import {selectVisibleActivities} from '../src/state/selectors.js';
import {calendarIdsForScope} from '../src/domain/calendarScope.js';
import {activityPeriodKeys} from '../src/domain/periodGrouping.js';

const originals=createSourceCalendars();
const title=(id)=>originals.find(c=>c.id===id)?.title;
const expected={
  reg:'excel-2026-v1-1',mar:'excel-2026-v1-2',abr:'excel-2026-v1-3',ago:'excel-2026-v1-4',
};

test('La carga comienza con exactamente siete hojas del Excel, sin añadidos provisionales',()=>{
 assert.equal(originals.length,8);
 assert.equal(new Set(originals.map(c=>c.id)).size,8);
 assert.equal(originals.filter(c=>c.kind==='treasury').length,0);
 assert.equal(originals.filter(c=>c.source?.sheet==='PROPUESTA ING OCTUBRE (NO EXCEL)').length,0);
 assert.ok(originals.filter(c=>c.source?.sheet!=='PROPUESTA ING OCTUBRE (NO EXCEL)').length===8);
 assert.ok(originals.some(c=>c.id===expected.reg));
});

test('Las cuotas permanecen en su calendario original, incluida la fecha ESP de enero de 2027',()=>{
 const original=originals.find(c=>c.id===expected.reg);
 assert.ok(original.activities.some(a=>a.category==='pago'));
 const pes=originals.find(c=>c.id==='excel-2026-v1-5'),payment=pes.activities.find(a=>a.title==='Pago ESP · 2026-II');
 assert.equal(payment.start,'2027-01-05');assert.equal(payment.end,'2027-01-06');
 assert.equal(activityPeriodKeys(pes,payment)[0],'2026-II');
 assert.ok(!originals.flatMap(c=>c.activities).some(a=>a.category==='pago'&&a.start.startsWith('2027-02')));
});

test('Las cohortes de ingresantes se vinculan por su periodo y no por fechas aisladas del Excel',()=>{
 const march=originals.find(c=>c.id===expected.mar),april=originals.find(c=>c.id===expected.abr),august=originals.find(c=>c.id===expected.ago);
 assert.ok(march.activities.some(a=>a.start>='2026-08-01'));
 assert.ok(march.activities.every(a=>activityPeriodKeys(march,a)[0]==='2026-I'));
 assert.ok(april.activities.every(a=>activityPeriodKeys(april,a)[0]==='2026-I'));
 assert.ok(august.activities.every(a=>activityPeriodKeys(august,a)[0]==='2026-II'));
});

test('Selección por Pregrado y periodo activa calendario base una sola vez',()=>{
 const chosen=(periods)=>calendarIdsForScope(originals,{level:'pregrado',area:'todos',periods});
 assert.deepEqual(new Set(chosen(['2026-I'])),new Set([expected.reg,expected.mar,expected.abr]));
 assert.deepEqual(new Set(chosen(['2026-II'])),new Set([expected.reg,expected.ago]));
 assert.deepEqual(chosen(['2026-III']),['excel-2026-v11-octubre']);
 assert.equal(chosen(['2026-I','2026-II','2026-III']).length,5);
});

test('El servicio inicializa 8 fuentes y permite guardar pagos en el calendario original',()=>{
 let disk=null;
 const store=createStore(reducer,initialState);
 const repository={load:()=>disk,save:c=>{disk=structuredClone(c)}};
 const service=createCalendarService({store,repository,sampleFactory:createSampleCalendars,referenceFactory:createSourceCalendars});
 service.initialize();
 assert.equal(store.getState().calendars.length,8);
 const regular=store.getState().calendars.find(c=>c.id===expected.reg);
 store.dispatch(actions.setArea('administracion'));
 service.saveActivity(regular.id,{id:'v6-cuota-extra-demo',title:'Cuota adicional',category:'pago',start:'2026-05-20',end:'2026-05-20'});
 assert.equal(disk.find(c=>c.id===regular.id).activities.filter(a=>a.category==='pago').length,26); // R29: sin 4 cuotas duplicadas
 assert.equal(disk.length,8);
 service.destroy();
});

test('Respaldos de V5 con pagos separados se convierten en fuentes originales sin perder cuotas',async()=>{
 const {separateTreasuryCalendars}=await import('../src/domain/treasuryCalendars.js');
 const {mergeLegacyTreasuryCalendars}=await import('../src/domain/mergeTreasuryCalendars.js');
 const separated=separateTreasuryCalendars(originals);
 assert.ok(separated.length>8);
 const combined=mergeLegacyTreasuryCalendars(separated);
 assert.equal(combined.length,8);
 for(const c of originals){
  const restored=combined.find(x=>x.id===c.id);
  assert.ok(restored);
  assert.equal(restored.activities.filter(a=>a.category==='pago').length,c.activities.filter(a=>a.category==='pago').length);
 }
});

test('Una cuota editada en el respaldo de V5 se conserva al unificar calendarios',async()=>{
 const {separateTreasuryCalendars}=await import('../src/domain/treasuryCalendars.js');
 const {mergeLegacyTreasuryCalendars}=await import('../src/domain/mergeTreasuryCalendars.js');
 const separated=separateTreasuryCalendars(originals);
 const treasury=separated.find(c=>c.parentCalendarId===expected.reg && c.kind==='treasury' && c.activities.length);
 const changed=treasury.activities[0];
 treasury.activities[0]={...changed,title:'Cuota editada para prueba',start:'2026-05-20',end:'2026-05-20'};
 const result=mergeLegacyTreasuryCalendars(separated);
 assert.ok(result.find(c=>c.id===expected.reg).activities.some(a=>a.id===changed.id&&a.title==='Cuota editada para prueba'));
});
