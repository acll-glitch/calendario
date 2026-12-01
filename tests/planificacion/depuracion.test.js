import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,validatePlanning} from '../../src/planning/domain.js';
import {normalizedReferenceName} from '../../src/planning/referenceCleanup.js';
import {createExcelCalendars} from '../../src/data/excelCalendars.js';
import {renderMonthBands} from '../../src/components/Calendar/renderMonthBands.js';
import {activityProvenance} from '../../src/planning/presentation.js';

const activity=(id,title,start,end=start,periodId='2026-I',category='clases')=>({id,title,start,end,periodId,category});
const calendar=(id,activities)=>({id,title:id,start:'2026-01-01',weeks:52,activities});
const anchors=calendar('anchors',['I','II','III'].map((code,index)=>activity(`anchor-${code}`,`Ancla ${code}`,`2026-0${index+1}-01`,undefined,`2026-${code}`,'cierre')));
const build=(...sources)=>createReferencePlanning([anchors,...sources]);

test('La construcción consolida nombre normalizado y fechas, también dentro de una misma hoja',()=>{
 const first={...activity('one','Matrícula','2026-03-10'),source:{sheet:'Hoja A',cells:['A1']}};
 const second={...activity('two','  MATRÍCULAS  ','2026-03-10'),category:'matricula',audience:'internal',source:{sheet:'Hoja B',cells:['B2']}};
 const third={...activity('three','matricula','2026-03-10'),source:{sheet:'Hoja A',cells:['C3']}};
 const differentDate=activity('other','Matrículas','2026-03-10','2026-03-11');
 const model=build(calendar('a',[first,third,differentDate]),calendar('b',[second]));
 const matches=model.activities.filter(a=>normalizedReferenceName(a.title)==='matricula');
 assert.equal(matches.length,2);
 const merged=matches.find(a=>a.end==='2026-03-10');
 assert.equal(merged.source.origins.length,3);
 assert.equal(merged.audience,'public');
 assert.deepEqual(new Set(merged.source.origins.flatMap(o=>o.cells)),new Set(['A1','B2','C3']));
 assert.match(activityProvenance(merged),/Hoja A · A1, C3/);
 assert.match(activityProvenance(merged),/Hoja B · B2/);
});

test('Por clasificar se renombra en los datos y conserva la etiqueta original en la procedencia',()=>{
 const source=calendar('unknown',[activity('one','Actividad sin etiqueta en la leyenda','2026-03-10',undefined,'2026-I','sin_clasificar')]);
 const model=build(source),found=model.activities.find(a=>a.title==='Por clasificar (consultar)');
 assert.ok(found);
 assert.equal(found.source.origins[0].originalTitle,'Actividad sin etiqueta en la leyenda');
 assert.equal(source.activities[0].title,'Actividad sin etiqueta en la leyenda');
});

test('Clases: un hueco de seis días se une y uno de ocho días queda como corte',()=>{
 const source=calendar('teaching',[
  activity('c','Dictado de clases','2026-01-18','2026-01-19'),
  activity('a','Dictado de clases','2026-01-01','2026-01-02'),
  activity('b','Dictado de clases','2026-01-09','2026-01-09')
 ]);
 const model=build(source),blocks=model.activities.filter(a=>a.source.teachingBlock);
 assert.deepEqual(blocks.map(a=>[a.start,a.end]),[['2026-01-01','2026-01-09'],['2026-01-18','2026-01-19']]);
 assert.deepEqual(blocks[0].source.origins.map(o=>o.originalActivityId),['a','b']);
});

test('Bloques idénticos entre grupos se consolidan después de unir cada grupo por separado',()=>{
 const first=calendar('group-a',[activity('a','Dictado de clases','2026-01-01','2026-01-02'),activity('b','Dictado de clases','2026-01-06','2026-01-07')]);
 const second=calendar('group-b',[activity('a','Dictado de clases','2026-01-01','2026-01-02'),activity('b','Dictado de clases','2026-01-06','2026-01-07')]);
 const blocks=build(first,second).activities.filter(a=>a.source.teachingBlock);
 assert.equal(blocks.length,1);
 assert.deepEqual([...new Set(blocks[0].source.origins.map(o=>o.calendarTitle))],['group-a','group-b']);
 assert.equal(blocks[0].source.origins.length,4);
});

test('Los 419 orígenes y sus celdas se conservan sin modificar el Excel cargado',()=>{
 const source=createExcelCalendars(),before=structuredClone(source),model=createReferencePlanning(source);
 assert.deepEqual(source,before);
 const origins=[...model.activities.flatMap(a=>a.source.origins),...Object.values(model.meta.almanacOrigins).flat()];
 const byId=new Map(origins.map(o=>[`${o.calendarId}::${o.originalActivityId}`,o]));
 assert.equal(byId.size,413);
 for(const c of source.filter(c=>!c.id.startsWith('provisional-')))for(const a of c.activities){
  const origin=byId.get(`${c.id}::${a.id}`);
  assert.ok(origin);
  assert.equal(origin.originalTitle,a.title);
  assert.equal(origin.start,a.start);assert.equal(origin.end,a.end);
  assert.equal(origin.sheet,a.source?.sheet);
  assert.deepEqual(origin.cells,a.source?.cells);
 }
 const identities=model.activities.map(a=>JSON.stringify([normalizedReferenceName(a.title),a.start,a.end]));
 assert.equal(new Set(identities).size,model.activities.length);
 assert.equal(model.activities.length,128);
});

test('Los bloques reales conservan los cortes propios de cada grupo',()=>{
 const model=createReferencePlanning();
 const counts=createExcelCalendars().map(calendar=>model.activities.filter(a=>a.source.teachingBlock&&a.source.origins.some(o=>o.calendarId===calendar.id)).length);
 assert.deepEqual(counts,[6,0,4,4,3,2,2,0]);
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
