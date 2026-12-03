import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAnnualCalendar,monthCount,monthAfter,calendarRangeWeeks} from '../src/domain/periodDefinitions.js';
const get = file => readFileSync(new URL(file, import.meta.url),'utf8');
const opts={title:'Calendario de prueba',group:'Institucional',studyLevel:'pregrado',startMonth:'2026-10'};

test('La prueba institucional tiene administración y página pública con entrada modular única',()=>{
 const admin=get('../administracion.html'),publica=get('../publico.html');
 assert.match(admin,/data-page-mode="admin"/);assert.match(publica,/data-page-mode="public"/);
 for(const page of [admin,publica]){
  assert.match(page,/src\/planning\/main\.js/);
  assert.match(page,/assets\/css\/v13-layout\.css/);
 }
 // Prototipo AppStudio: el componente local (sin CDN) adopta el maquetado; studioMarkup.js poda por rol antes.
 for(const page of [admin,publica]){
  const order=['assets/vendor/bootstrap/bootstrap.bundle.min.js','src/planning/studioMarkup.js','assets/vendor/appstudio/appstudio.js','src/planning/main.js'].map(file=>page.indexOf(file));
  assert.ok(order.every((position,i)=>position>0&&(i===0||position>order[i-1])),order.join());
  assert.match(page,/data-as="app-studio"/);assert.doesNotMatch(page,/cdn\.jsdelivr|https?:\/\//);
 }
 assert.match(get('../src/planning/app.js'),/createStudioBar/);
});

test('V9: calendario por intervalo conserva meses y fechas reales, incluso entre años',()=>{
 const c=createAnnualCalendar({...opts,format:'intervalo',endMonth:'2027-02'},()=> 'nuevo');
 assert.equal(c.startMonth,'2026-10');assert.equal(c.endMonth,'2027-02');assert.equal(c.activities.length,0);
 assert.equal(monthCount(c.startMonth,c.endMonth),5);
 assert.equal(c.weeks,calendarRangeWeeks('2026-10','2027-02'));
});

test('V9: modalidad de 12 meses sigue siendo exactamente 12; periodo natural inicia en enero',()=>{
 const fixed=createAnnualCalendar({...opts,format:'personalizado'},()=> 'fijo');
 assert.equal(fixed.endMonth,'2027-09');assert.equal(monthCount(fixed.startMonth,fixed.endMonth),12);
 const natural=createAnnualCalendar({...opts,format:'natural'},()=> 'natural');
 assert.equal(natural.startMonth,'2026-01');assert.equal(natural.endMonth,'2026-12');
});

test('V9: intervalo inválido o mayor de 60 meses no se acepta',()=>{
 assert.throws(()=>createAnnualCalendar({...opts,format:'intervalo',endMonth:'2026-09'},()=> 'x'),/intervalo/);
 assert.throws(()=>createAnnualCalendar({...opts,format:'intervalo',endMonth:'2032-01'},()=> 'x'),/intervalo/);
 assert.throws(()=>createAnnualCalendar({...opts,format:'otro'},()=> 'x'),/opción/);
});
