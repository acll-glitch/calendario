import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,validatePlanning} from '../../src/planning/domain.js';
import {createSourceCalendars} from '../../src/data/calendarData.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {activityProvenance} from '../../src/planning/presentation.js';

const activity=(id,title,start,end=start,periodId='2026-I',category='clases')=>({id,title,start,end,periodId,category});
const calendar=(id,activities)=>({id,title:id,start:'2026-01-01',weeks:52,activities});
const anchors=calendar('anchors',['I','II','III'].map((code,index)=>activity(`anchor-${code}`,`Ancla ${code}`,`2026-0${index+1}-01`,undefined,`2026-${code}`,'cierre')));
const build=(...sources)=>createReferencePlanning([anchors,...sources]);

test('R26 conserva registros de distinto calendario, nombre exacto o fechas',()=>{
 const first={...activity('one','Matrícula','2026-03-10'),source:{sheet:'Hoja A',cells:['A1']}};
 const second={...first,id:'two',title:'MATRÍCULAS',source:{sheet:'Hoja B',cells:['B2']}};
 const model=build(calendar('a',[first,{...first,id:'range',end:'2026-03-11'}]),calendar('b',[second]));
 assert.equal(model.activities.length,3);assert.equal(new Set(model.activities.map(a=>a.id)).size,3);
 assert.equal(model.activities.find(a=>a.end==='2026-03-11').source.origins[0].end,'2026-03-11');
});

test('R26 Sin clasificar permanece en la fuente y no recibe un área inventada',()=>{
 const source=calendar('unknown',[activity('one','Actividad sin etiqueta en la leyenda','2026-03-10',undefined,'2026-I','sin_clasificar')]);
 assert.equal(build(source).activities.length,0);assert.equal(source.activities[0].title,'Actividad sin etiqueta en la leyenda');
});

test('R26 conserva los extremos de cada registro de clases sin rellenar huecos',()=>{
 const source=calendar('teaching',[activity('c','Dictado de clases','2026-01-18','2026-01-19'),activity('a','Dictado de clases','2026-01-01','2026-01-02'),activity('b','Dictado de clases','2026-01-09')]);
 assert.deepEqual(build(source).activities.map(a=>[a.start,a.end]),source.activities.map(a=>[a.start,a.end]));
});

test('R26 fechas iguales en calendarios diferentes mantienen registros separados',()=>{
 const items=[activity('a','Dictado de clases','2026-01-01','2026-01-02'),activity('b','Dictado de clases','2026-01-06','2026-01-07')];
 const result=build(calendar('group-a',items),calendar('group-b',items)).activities;
 assert.equal(result.length,4);assert.ok(result.every(a=>a.source.origins.length===1));
});

test('R26 conserva celdas de los registros admitidos y del almanaque sin mutar el JSON',()=>{
 const source=createSourceCalendars(),before=structuredClone(source),model=createReferencePlanning(source);
 assert.deepEqual(source,before);
 const origins=[...model.activities.flatMap(a=>a.source.origins),...Object.values(model.meta.almanacOrigins).flat()];
 for(const c of source)for(const a of c.activities){
  const expected=a.source.origins,actual=origins.filter(o=>o.calendarId===c.id&&o.originalActivityId===a.id);
  if(['inicio','cierre','sin_clasificar'].includes(a.category)){assert.equal(actual.length,0);continue;}
  for(const o of expected)assert.ok(actual.some(x=>x.file===o.file&&x.sheet===o.sheet&&JSON.stringify(x.cells)===JSON.stringify(o.cells)));
 }
 assert.equal(model.activities.length,390);
});

test('R26 conserva todos los registros de clases por calendario',()=>{
 const model=createReferencePlanning();
 assert.deepEqual(model.calendars.map(c=>model.activities.filter(a=>a.category==='clases'&&a.calendarIds.includes(c.id)).length),[52,24,20,18,31,30,16,0]);
});

test('Almanaque: un registro por día, nombres solicitados y siete días pendientes de confirmar',()=>{
 const model=createReferencePlanning(),byDate=Object.fromEntries(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').map(e=>[e.fecha,e.nombre]));
 assert.equal(expandHolidays(model.almanaque,'2026-01-01','2027-01-01').length,25);
 assert.equal(Object.keys(byDate).length,25);
 const expected={
  '2026-01-01':'Año Nuevo','2027-01-01':'Año Nuevo','2026-04-02':'Jueves y Viernes Santo','2026-04-03':'Jueves y Viernes Santo',
  '2026-05-01':'Día del Trabajo','2026-06-07':'Batalla de Arica y Día de la Bandera','2026-06-29':'San Pedro y San Pablo',
  '2026-07-23':'Día de la Fuerza Aérea del Perú','2026-07-28':'Fiestas Patrias','2026-07-29':'Fiestas Patrias',
  '2026-08-06':'Batalla de Junín','2026-08-15':'Aniversario de Arequipa (feriado local)','2026-08-30':'Santa Rosa de Lima',
  '2026-10-08':'Combate de Angamos','2026-11-01':'Día de Todos los Santos','2026-12-08':'Inmaculada Concepción',
  '2026-12-09':'Batalla de Ayacucho','2026-12-25':'Navidad'
 };
 for(const day of ['2026-01-02','2026-04-04','2026-09-23','2026-11-11','2026-12-24','2026-12-30','2026-12-31'])expected[day]='Día no laborable (por confirmar)';
 assert.deepEqual(byDate,expected);
 assert.ok(model.activities.every(a=>a.category!=='feriado'));
 for(const role of ['administrativo','alumno','publico'])assert.ok(visibleActivities(model,{role}).every(a=>a.category!=='feriado'));
 validatePlanning(model);
});

test('Clásico marca los días del almanaque aun sin actividades con barras de feriado',()=>{
 const model=createReferencePlanning();
 const markup=renderMonthBands({year:2026,month:0,activities:[],almanaque:model.almanaque});
 assert.match(markup,/almanac-day[^>]*data-day="2026-01-01"[^>]*title="Feriado · Año Nuevo"/);
 assert.match(markup,/almanac-day[^>]*data-day="2026-01-02"[^>]*title="Feriado · Día no laborable \(por confirmar\)"/);
 assert.match(markup,/class="event-band holiday-band /);assert.doesNotMatch(markup,/data-event-id=/);
 const nextYear=renderMonthBands({year:2027,month:0,activities:[],almanaque:model.almanaque});
 assert.match(nextYear,/data-day="2027-01-01"[^>]*title="Feriado · Año Nuevo"/);
});

test('Las barras sin prefijo muestran el nombre tanto en un día como en intervalos',()=>{
 const events=[{...activity('one','Por clasificar (consultar)','2026-01-06'),calendarTag:'',category:'cierre'},{...activity('two','Admisión','2026-01-08','2026-01-10'),calendarTag:'',category:'admision'}];
 const markup=renderMonthBands({year:2026,month:0,activities:events});
 assert.match(markup,/<span class="event-band-label">Por clasificar \(consultar\)<\/span>/);
 assert.match(markup,/<span class="event-band-label">Admisión<\/span>/);
 assert.doesNotMatch(markup,/<span class="event-band-label">·/);
});
