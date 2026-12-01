import test from 'node:test';
import assert from 'node:assert/strict';
import {timeControls,syncTimeControls} from '../../src/planning/queryControls.js';

const ui={year:2026,dateFrom:'',dateTo:'',calendarIds:[]};
test('Las tarjetas de tiempo proponen año, fechas o calendarios y conservan los controles existentes',()=>{
 for(const [patch,scope] of [[{},'year'],[{calendarIds:['regulares']},'calendar'],[{dateFrom:'2027-05-01',dateTo:'2027-05-31',calendarIds:['regulares']},'dates']]){
  const html=timeControls({}, {...ui,...patch});
  assert.ok(html.includes(`data-time-display="${scope}"`));
  for(const attr of ['data-nav-year','data-date-from','data-date-to','data-clear-dates','data-time-error','data-using-dates'])assert.ok(html.includes(attr));
  assert.match(html,/Usando año/);assert.match(html,/planning-date-footer/);
 }
});
test('Solo un intervalo completo y válido deshabilita ambos botones del año',()=>{
 for(const [dateFrom,dateTo,disabled] of [['','',false],['2027-05-01','',false],['','2027-05-31',false],['2027-05-31','2027-05-01',false],['inválida','2027-05-31',false],['2027-05-01','2027-05-01',true]]){
  const html=timeControls({}, {...ui,dateFrom,dateTo});
  const buttons=[...html.matchAll(/<button data-nav-year="[^"]+"[^>]*>/g)].map(match=>match[0]);
  assert.equal(buttons.length,2);assert.ok(buttons.every(button=>button.includes('disabled')===disabled));
  assert.ok(html.includes(`<small data-year-unavailable ${disabled?'':'hidden'}>Limpia las fechas para usar el año</small>`));
 }
});
test('Actualizar las tarjetas reactiva el año sin reconstruir los campos ni perder sus valores',()=>{
 const selectors=['.planning-time-control','.planning-year-query','.planning-year-nav strong','[data-year-unavailable]','[data-using-dates]','[data-time-error]','[data-clear-dates]','[data-date-from]','[data-date-to]'];
 const nodes=Object.fromEntries(selectors.map(selector=>[selector,{value:'',dataset:{},classList:{toggle(){}}}])),buttons=[{},{}];
 const scope={querySelector:selector=>nodes[selector],querySelectorAll:()=>buttons};
 syncTimeControls(scope,{...ui,dateFrom:'2027-05-01',dateTo:'2027-05-31'});
 assert.ok(buttons.every(button=>button.disabled));assert.equal(nodes['[data-year-unavailable]'].hidden,false);assert.equal(nodes['[data-date-from]'].value,'2027-05-01');
 syncTimeControls(scope,{...ui,dateFrom:'2027-05-01'});
 assert.ok(buttons.every(button=>!button.disabled));assert.equal(nodes['[data-year-unavailable]'].hidden,true);assert.equal(nodes['.planning-time-control'].dataset.timeDisplay,'year');assert.equal(nodes['[data-time-error]'].hidden,false);
 syncTimeControls(scope,ui);assert.equal(nodes['[data-time-error]'].hidden,true);assert.equal(nodes['[data-clear-dates]'].disabled,true);
});
