import test from 'node:test';
import assert from 'node:assert/strict';
import {getGanttTimeline,fitGanttTimeline} from '../src/domain/ganttTimeline.js';
const october=[{start:'2026-10-24',end:'2026-10-24'}, {start:'2027-02-03',end:'2027-02-03'}];
const model={year:2026,selectedPeriods:['2026-III'],visibleMonth:'all'};
test('Año muestra 12 meses consecutivos, aunque comience en octubre',()=>{
 const year=getGanttTimeline({...model,ganttScale:'year'},october);
 assert.equal(year.from,'2026-10-01');assert.equal(year.to,'2027-09-30');
 assert.equal(year.major,'year');
});
test('Meses se ajusta al periodo y respeta el cruce de 2026 a 2027',()=>{
 const months=getGanttTimeline({...model,ganttScale:'months'},october);
 assert.equal(months.from,'2026-10-01');assert.equal(months.to,'2027-02-28');
});
test('Mes y semanas llenan el ancho disponible sin alterar los límites de fecha',()=>{
 for(const scale of ['month','weeks']){
  const time=getGanttTimeline({...model,ganttScale:scale,visibleMonth:9},october);
  const fitted=fitGanttTimeline(time,1400,385);
  assert.ok(fitted.width>=1400-385-4);
  assert.equal(fitted.from,time.from);assert.equal(fitted.to,time.to);
 }
});