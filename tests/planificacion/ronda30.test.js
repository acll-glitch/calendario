import test from 'node:test';
import assert from 'node:assert/strict';
import dataset from '../../src/data/calendario-2027.json' with {type:'json'};
import {createSourceCalendars,createSourceAlmanac,excelSources,sourceAudit} from '../../src/data/calendarData.js';
import {createReferencePlanning,initialYear,activeYears,visibleActivities,validatePlanning} from '../../src/planning/domain.js';
import {createLocalPlanningRepository,discardLegacyPlanning,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {IMPORTANT_STORAGE_KEY,loadImportantActivities,saveImportantActivities} from '../../src/planning/studentTools.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {expandHolidays} from '../../src/planning/nonWorkingDays.js';
import {revisionMarkdown} from '../../scripts/importar-2027.mjs';

const memory=entries=>{
 const db=new Map(entries);
 return {db,storage:{get length(){return db.size;},key:i=>[...db.keys()][i]??null,getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}};
};

// 07/12/2026: la fuente pasa a «2027 Aprobado Tere» (reemplaza a «2027 v2»): agrega PES y une los pagos de REG.
test('2027 Tere: carga el JSON exacto, seis calendarios, 135 registros y 25 feriados',()=>{
 const calendars=createSourceCalendars(),almanac=createSourceAlmanac();
 assert.deepEqual(calendars,dataset.calendars);assert.deepEqual(almanac,dataset.almanac);
 assert.deepEqual(excelSources,[dataset.source]);assert.deepEqual(sourceAudit(),dataset.report);
 assert.equal(dataset.source.file,'Calendario Academico 2027.xls Aprobado Tere.xls.xlsx');assert.match(dataset.source.sha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(calendars.map(c=>[c.name,c.activities.length]),[
  ['Regulares 2027',31],['Ingresantes marzo 2027',31],['Ingresantes abril 2027',15],['Ingresantes agosto 2027',12],['Ingresantes octubre 2027 (2027-III)',13],['PES 2027',33]
 ]);
 const activities=calendars.flatMap(c=>c.activities);
 assert.equal(activities.length,135);assert.equal(new Set(activities.map(a=>a.id)).size,135);
 assert.equal(almanac.length,25);assert.equal(new Set(almanac.map(h=>h.date)).size,25);
 assert.deepEqual(new Set(activities.map(a=>a.category)),new Set(['clases','matricula','modificatoria','pago','registro','evaluacion','bienvenida','admision','cierre']));
 for(const c of calendars)for(const a of c.activities){assert.equal(a.calendarId,c.id);assert.equal(a.sheet,c.sheet);assert.ok(a.cells.length);assert.ok(a.start<=a.end);}
 calendars[0].activities[0].cells.push('ZZ999');almanac[0].title='Modificado';
 assert.deepEqual(createSourceCalendars(),dataset.calendars);assert.deepEqual(createSourceAlmanac(),dataset.almanac);
});

test('2027 Tere: no completa bienvenida ni pagos sin fecha; los pagos de REG van en un solo rango; conserva el informe',()=>{
 const regular=dataset.calendars.find(c=>c.id==='reg-2027'),april=dataset.calendars.find(c=>c.id==='ing-abril-2027');
 assert.ok(!regular.activities.some(a=>a.category==='bienvenida'));
 assert.deepEqual(april.activities.filter(a=>a.category==='pago').map(a=>[a.start,a.end]),[['2027-08-17','2027-08-20']]);
 assert.ok(!april.activities.some(a=>a.category==='pago'&&a.start.startsWith('2027-04')));
 assert.ok(!dataset.calendars.flatMap(c=>c.activities).some(a=>/cuota/i.test(a.title)));
 const omitted=dataset.report.find(r=>r.sheet===regular.sheet);
 assert.deepEqual(omitted.unknown,{});assert.ok(omitted.white>0);assert.ok(omitted.emptyPayments.length>0);assert.ok(omitted.letters.length>0);
 assert.deepEqual(regular.activities.filter(a=>a.category==='pago'&&a.start<'2027-04-01').map(a=>[a.start,a.end]),[['2027-02-22','2027-03-12']]);
 const markdown=revisionMarkdown(dataset);assert.match(markdown,/PES 2027/);assert.match(markdown,/25 feriados distintos/);assert.doesNotMatch(markdown,/#5f497a/);
});

test('2027 Tere: une registros compatibles; mantiene todos sus orígenes, fechas, celdas y títulos',()=>{
 const source=createSourceCalendars(),before=structuredClone(source),planning=createReferencePlanning(source);
 assert.deepEqual(source,before);assert.equal(planning.activities.length,96);assert.equal(planning.calendars.length,6);
 for(const c of source){
  const calendar=planning.calendars.find(item=>item.id===c.id);
  assert.equal(calendar.name,c.name);assert.equal(calendar.group,c.group);assert.equal(calendar.start,c.start);assert.equal(calendar.end,c.end);assert.equal(calendar.status,'publicado');assert.equal(calendar.type,'academic');
  for(const original of c.activities){
   const a=planning.activities.find(a=>a.source.origins.some(o=>o.originalActivityId===original.id));
   for(const field of ['title','category','start','end'])assert.equal(a[field],original[field]);
   assert.ok(a.calendarIds.includes(c.id));const origin=a.source.origins.find(o=>o.originalActivityId===original.id);assert.deepEqual(origin.cells,original.cells);assert.equal(origin.sheet,original.sheet);assert.equal(a.source.file,dataset.source.file);
   assert.ok(a.responsibleAreaId&&a.responsiblePersonId);
  }
 }
 assert.deepEqual(planning.history,[]);assert.ok(planning.activities.every(a=>a.predecessorIds.length===0&&!a.highlighted&&!a.favorite));
 assert.ok(planning.calendars.every(c=>!Object.hasOwn(c,'periodStart')));assert.deepEqual(planning.categories,[]);
 assert.ok(Object.keys(planning.meta).every(key=>!key.endsWith('Version')));validatePlanning(planning);
});

test('2027 Tere: tres tramos exactos, 17 internas y almanaque limitado a las fechas de origen',()=>{
 const planning=createReferencePlanning();
 assert.deepEqual(planning.periods.map(p=>[p.code,p.start,p.end]),[
  ['2027-I','2027-03-23','2027-08-05'],['2027-II','2027-09-01','2028-01-14'],['2027-III','2027-10-26','2028-03-03']
 ]);
 assert.equal(planning.activities.filter(a=>a.audience==='internal').length,17);
 for(const a of planning.activities.filter(a=>a.source.kind==='excel-reference'))assert.equal(a.audience,['registro','cierre'].includes(a.category)?'internal':'public');
 for(const role of ['alumno','publico']){
  const result=visibleActivities(planning,{scope:'dates',from:'2027-01-01',to:'2028-04-30',role});
  assert.equal(result.length,79);assert.ok(result.every(a=>a.audience==='public'));
 }
 const holidays=expandHolidays(planning.almanaque,'2027-01-01','2028-04-30');
 assert.equal(holidays.length,25);assert.deepEqual(holidays.map(h=>[h.fecha,h.nombre]),dataset.almanac.map(h=>[h.date,h.title]));
 assert.deepEqual(expandHolidays(planning.almanaque,'2026-01-01','2026-12-31'),[]);
 assert.deepEqual(expandHolidays(planning.almanaque,'2029-01-01','2029-12-31'),[]);
});

test('2027 v2: Unidad Académica en Dirección Académica y consolidado; matrícula y admisión conservan sus áreas',()=>{
 const planning=createReferencePlanning();assert.equal(planning.areas.length,7);assert.equal(planning.directions.length,5);assert.equal(planning.people.length,21);
 const area=planning.areas.find(a=>a.name==='Unidad Académica');assert.equal(area.directionId,'direccion-2');
 assert.deepEqual(planning.people.filter(p=>p.areaId===area.id).map(p=>p.name),['Carmen Cáceres','Víctor Navarro','Isabel Aguilar']);
 assert.deepEqual(planning.people.slice(0,3).map(p=>p.name),['Carlos Mendoza','Teresa Quispe','Jorge Salazar']);
 const consolidated=planning.activities.filter(a=>a.title==='Consolidado del periodo académico');assert.ok(consolidated.length);
 for(const a of consolidated){assert.equal(a.category,'cierre');assert.equal(a.responsibleAreaId,area.id);assert.deepEqual(a.collaboratorAreaIds,[]);}
 for(const a of planning.activities.filter(a=>a.category==='admision'))assert.equal(a.responsibleAreaId,'demo-admision');
 const reviews=planning.activities.filter(a=>a.title==='Revisión de grupos a cerrar');assert.ok(reviews.length);
 for(const a of reviews){assert.equal(a.category,'matricula');assert.equal(a.responsibleAreaId,'demo-registro-academico');assert.deepEqual(a.collaboratorAreaIds,['demo-tesoreria']);}
});

test('v10: descarta todas las claves de datos anteriores y conserva paneles, tema, menú y perspectiva',async()=>{
 const old=['isur:planificacion:prueba-v1_3-consultas-v8','isur:planificacion:alumno-importantes-v1','isur:planificacion:alumno-mi-calendario-v1','isur:planificacion:base-funcional-v1','isur:planificacion:paneles-prueba-v1_3','isur:planificacion:otra-version','calendario-academico:v1','isur-v2:categorias','isur-periodos-v8','isur:own-direction','isur:own-area'];
 const keep=['appstudio.v4.panels','appstudio.v4.theme','appstudio.v4.sidebar','appstudio.v4.otro-diseno','isur:calendario:tema','isur:calendario:menu-lateral','isur:calendario:perspectiva-visible','otra-aplicacion'];
 const {db,storage}=memory([...old.map(k=>[k,'datos inválidos']),...keep.map(k=>[k,'conservar'])]);
 const repository=createLocalPlanningRepository({storage});assert.equal(await repository.load(),null);
 assert.deepEqual([...db.keys()],keep);assert.deepEqual(loadImportantActivities(storage),[]);
 assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v15');
 const model=createReferencePlanning();model.activities[0].title='Edición v9';model.history.push({id:'historial-v9'});
 await repository.save(model);saveImportantActivities(storage,[model.activities[1].id]);discardLegacyPlanning(storage);
 assert.deepEqual(await repository.load(),model);assert.deepEqual(loadImportantActivities(storage),[model.activities[1].id]);assert.ok(db.has(IMPORTANT_STORAGE_KEY));
 for(const key of keep)assert.equal(db.get(key),'conservar');for(const key of old)assert.equal(db.has(key),false);
});

test('2027 v2: abre 2027 cuando hoy es 2026; usa el año actual cuando contiene actividades',t=>{
 const planning=createReferencePlanning();
 assert.equal(initialYear(planning,2026),2027);assert.equal(initialYear(planning,2028),2028);assert.equal(initialYear(planning,2030),2027);
 assert.deepEqual(activeYears(planning),[2027,2028]);
 t.mock.timers.enable({apis:['Date'],now:new Date('2026-12-03T12:00:00Z')});
 for(const role of ['administrativo','publico','alumno']){
  const state=planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),year:2026,role}},planningActions.hydrate(planning));
  assert.equal(state.ui.year,2027);assert.deepEqual(state.ui.importantActivityIds,[]);assert.ok(!state.ui.highlightedActivityIds?.length);
  assert.ok(visibleActivities(planning,{year:state.ui.year,role}).length>0);
 }
 assert.equal(initialYear({activities:[]},2026),2026);
});

test('2027 Tere: PES carga los sábados de clase como hijas de dos padres, uno por semestre',()=>{
 const pes=dataset.calendars.find(c=>c.id==='pes-2027');assert.equal(pes.group,'Titulación');
 const classes=pes.activities.filter(a=>a.category==='clases');assert.equal(classes.length,32);
 assert.ok(classes.every(a=>a.title==='Dictado de clases PES'&&a.start===a.end&&new Date(a.start+'T00:00:00Z').getUTCDay()===6&&a.parent));
 const planning=createReferencePlanning(),parents=planning.activities.filter(a=>a.source.kind==='excel-parent');
 assert.deepEqual(parents.map(a=>[a.title,a.start,a.end,planning.activities.filter(c=>c.parentId===a.id).length]),[
  ['Dictado de clases 2027-I (sábados)','2027-04-24','2027-08-14',16],['Dictado de clases 2027-II (sábados)','2027-09-04','2027-12-18',16]]);
 assert.ok(parents.every(a=>a.calendarIds.join()==='pes-2027'&&a.audience==='public'));
 assert.ok(!planning.activities.some(a=>/Matrícula periodo/.test(a.title)),'sin los procesos ficticios de demostración');
});
