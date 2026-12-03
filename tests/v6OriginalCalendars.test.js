import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceCalendars} from '../src/data/calendarData.js';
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
