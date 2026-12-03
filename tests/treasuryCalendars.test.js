import test from 'node:test';
import assert from 'node:assert/strict';
import {separateTreasuryCalendars,paymentPeriod} from '../src/domain/treasuryCalendars.js';
import {createSourceCalendars} from '../src/data/calendarData.js';
import {validateCalendars} from '../src/domain/calendarValidator.js';
import {createStore} from '../src/core/createStore.js';
import {initialState} from '../src/state/initialState.js';
import {reducer} from '../src/state/reducer.js';
import {actions} from '../src/state/actions.js';
import {selectPaymentCalendars,selectVisibleActivities} from '../src/state/selectors.js';
import {createCalendarService} from '../src/services/calendarService.js';

test('payments move to linked Treasury calendars per period without losing events or sources',()=>{
 const original=createSourceCalendars(),organized=separateTreasuryCalendars(original);validateCalendars(organized);
 assert.equal(organized.flatMap(c=>c.activities).length,original.flatMap(c=>c.activities).length);
 const regular=organized.find(c=>c.id==='excel-2026-v1-1');assert.equal(regular.activities.some(a=>a.category==='pago'),false);
 const payments=organized.filter(c=>c.parentCalendarId===regular.id);assert.deepEqual(payments.map(c=>c.period),['2026-I','2026-II']);
 const cuota=payments[0].activities.find(a=>a.title==='Cuota 2 · 2026-I');assert.equal(cuota.start,'2026-04-15');assert.deepEqual(cuota.source.cells,['AN10','AO10']);
 assert.ok(payments.every(c=>c.department==='Tesorería'&&c.activities.every(a=>a.category==='pago')));
 assert.equal(original[0].activities.some(a=>a.category==='pago'),true);
 assert.equal(separateTreasuryCalendars(organized),organized);
});
test('January ESP payments retain the preceding academic period',()=>{
 const organized=separateTreasuryCalendars(createSourceCalendars());
 const c=organized.find(c=>c.parentCalendarId==='excel-2026-v1-5'&&c.period==='2026-II');
 assert.ok(c.activities.some(a=>a.title==='Pago ESP · 2026-II'&&a.start==='2027-01-05'));
 assert.equal(paymentPeriod({title:'',start:'2027-01-05'},{start:'2026-04-20'}),'2026-II');
});
test('payment calendars are selected independently, including without their academic parent',()=>{
 const s=createStore(reducer,initialState);s.dispatch(actions.hydrate(separateTreasuryCalendars(createSourceCalendars())));
 // Limitar explícitamente la prueba al calendario regular y sus dos calendarios de pagos.
 const regular=s.getState().calendars.find(c=>c.id==='excel-2026-v1-1');
 s.dispatch(actions.selectCalendars([regular.id,...regular.paymentCalendarIds]));
 assert.equal(selectPaymentCalendars(s.getState()).length,2);
 assert.ok(selectVisibleActivities(s.getState()).some(a=>a.category==='pago'&&a.academicCalendarId==='excel-2026-v1-1'));
 const [first,second]=selectPaymentCalendars(s.getState());
 s.dispatch(actions.toggleCalendar('excel-2026-v1-1'));assert.equal(selectPaymentCalendars(s.getState()).length,2);assert.ok(selectVisibleActivities(s.getState()).every(a=>a.category==='pago'));
 s.dispatch(actions.toggleCalendar(first.id));assert.deepEqual(selectPaymentCalendars(s.getState()).map(c=>c.id),[second.id]);
 s.dispatch(actions.toggleCalendar(second.id));assert.equal(selectVisibleActivities(s.getState()).length,0);
 s.dispatch(actions.toggleCalendar('excel-2026-v1-1'));assert.ok(selectVisibleActivities(s.getState()).every(a=>a.category!=='pago'));
 s.dispatch(actions.selectAllCalendars());assert.equal(s.getState().ui.selectedCalendarIds.length,s.getState().calendars.length);
});
test('migration preserves edited payments and never recreates deleted Treasury events on reload',()=>{
 let saved=createSourceCalendars();saved[0].activities.find(a=>a.title==='Cuota 2 · 2026-I').start='2026-04-16';saved[0].activities.find(a=>a.title==='Cuota 2 · 2026-I').end='2026-04-16';
 const repository={load:()=>structuredClone(saved),save:calendars=>{saved=structuredClone(calendars)}};
 const store=createStore(reducer,initialState);const service=createCalendarService({store,repository,sampleFactory:()=>[],referenceFactory:createSourceCalendars,organizeCalendars:separateTreasuryCalendars});service.initialize();
 const financial=store.getState().calendars.find(c=>c.parentCalendarId==='excel-2026-v1-1'&&c.period==='2026-I');
 store.dispatch(actions.setArea('administracion'));
 const activity=financial.activities.find(a=>a.title==='Cuota 2 · 2026-I');assert.equal(activity.start,'2026-04-16');service.removeActivity(financial.id,activity.id);service.destroy();
 const next=createStore(reducer,initialState);const reloaded=createCalendarService({store:next,repository,sampleFactory:()=>[],referenceFactory:createSourceCalendars,organizeCalendars:separateTreasuryCalendars});reloaded.initialize();
 assert.ok(!next.getState().calendars.find(c=>c.id===financial.id).activities.some(a=>a.id===activity.id));reloaded.destroy();
});
test('new periods get an empty payment calendar and enforce the department boundary',()=>{
 const store=createStore(reducer,initialState);
 const service=createCalendarService({store,repository:{load:()=>[],save:()=>{}},sampleFactory:()=>[],organizeCalendars:separateTreasuryCalendars});service.initialize();
 store.dispatch(actions.setArea('administracion'));
 const academicId=service.createPeriod({title:'Periodo nuevo',group:'Pregrado',start:'2026-08-24',weeks:16});
 const payments=store.getState().calendars.find(c=>c.kind==='treasury'&&c.parentCalendarId===academicId);
 assert.equal(payments.period,'2026-II');assert.equal(payments.activities.length,0);
 const payment={id:'new-payment',title:'Cuota 1',category:'pago',start:'2026-08-22',end:'2026-08-22'};
 assert.throws(()=>service.saveActivity(academicId,payment),/Tesorería/);
 service.saveActivity(payments.id,payment);
 assert.equal(store.getState().calendars.find(c=>c.id===payments.id).activities[0].title,'Cuota 1');
 assert.throws(()=>service.saveActivity(payments.id,{...payment,category:'clases'}),/únicamente/);service.destroy();
});
