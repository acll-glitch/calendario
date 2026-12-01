import test from 'node:test';
import assert from 'node:assert/strict';
import {findCollisions,isClassDictation} from '../src/domain/collisions.js';
import {createReferencePlanning} from '../src/planning/domain.js';
import {expandHolidays} from '../src/planning/nonWorkingDays.js';

const act=(id,title,start,end,{category='evaluacion',calendarIds=['c1'],deletedAt=null}={})=>({id,title,start,end,category,calendarIds,deletedAt});
const feriado=(fecha,nombre='Feriado de prueba')=>({fecha,nombre,tipo:'feriado'});

test('Colisiones: una actividad que cae en un día no laborable se informa con sus días',()=>{
 const rows=findCollisions({activities:[act('a','Examen parcial','2026-05-01','2026-05-02')],nonWorkingDays:[feriado('2026-05-01','Día del Trabajo'),feriado('2026-06-29')]});
 assert.equal(rows.length,1);
 assert.deepEqual(rows[0],{id:'almanaque:a',type:'almanaque',activityIds:['a'],start:'2026-05-01',end:'2026-05-01',days:[{fecha:'2026-05-01',nombre:'Día del Trabajo',tipo:'feriado'}]});
});

test('Colisiones: "Dictado de clases" no cuenta contra el almanaque, sin importar tildes ni mayúsculas',()=>{
 assert.equal(isClassDictation({title:'  DICTADO de  clases · Ingresantes'}),true);
 assert.equal(isClassDictation({title:'Inicio del dictado de clases'}),false);
 const rows=findCollisions({activities:[act('d','Dictado de clases','2026-04-01','2026-04-30',{category:'clases'})],nonWorkingDays:[feriado('2026-04-02')]});
 assert.deepEqual(rows,[]);
});

test('Colisiones: dos actividades del mismo calendario y categoría que se superponen',()=>{
 const rows=findCollisions({activities:[
  act('a','Examen A','2026-03-10','2026-03-14'),
  act('b','Examen B','2026-03-13','2026-03-20'),
  act('c','Examen C','2026-03-21','2026-03-22'),            // contigua, no superpuesta
  act('d','Pago','2026-03-12','2026-03-12',{category:'pago'}), // otra categoría
  act('e','Examen E','2026-03-11','2026-03-11',{calendarIds:['c2']}) // otro calendario
 ]});
 assert.deepEqual(rows.map(row=>[row.type,row.activityIds,row.start,row.end,row.calendarId,row.category]),[['superposicion',['a','b'],'2026-03-13','2026-03-14','c1','evaluacion']]);
});

test('Colisiones: se informa una vez por calendario compartido y se ignoran retiradas o fechas inválidas',()=>{
 const rows=findCollisions({activities:[
  act('a','A','2026-07-01','2026-07-05',{calendarIds:['c1','c2','c1']}),
  act('b','B','2026-07-03','2026-07-03',{calendarIds:['c2','c1']}),
  act('x','Retirada','2026-07-01','2026-07-10',{deletedAt:'2026-11-01T00:00:00Z'}),
  act('y','Invertida','2026-07-09','2026-07-01'),
  {id:'z',title:'Sin calendarios',start:'2026-07-02',end:'2026-07-02',category:'evaluacion'}
 ]});
 assert.deepEqual(rows.map(row=>row.calendarId).sort(),['c1','c2']);
 assert.ok(rows.every(row=>row.activityIds.join()==='a,b'));
});

test('Colisiones: sin datos o sin cruces devuelve una lista vacía y no altera la entrada',()=>{
 assert.deepEqual(findCollisions(),[]);
 const activities=Object.freeze([Object.freeze(act('a','A','2026-01-05','2026-01-06'))]),days=Object.freeze([Object.freeze(feriado('2026-01-01'))]);
 assert.deepEqual(findCollisions({activities,nonWorkingDays:days}),[]);
});

test('Colisiones: la planificación de referencia produce filas ordenadas y con actividades existentes',()=>{
 const planning=createReferencePlanning(),rows=findCollisions({activities:planning.activities,nonWorkingDays:expandHolidays(planning.almanaque,'2026-01-01','2026-12-31')});
 const ids=new Set(planning.activities.map(activity=>activity.id));
 assert.ok(rows.length>0);
 assert.ok(rows.every(row=>row.activityIds.every(id=>ids.has(id))));
 assert.deepEqual(rows.map(row=>row.start),[...rows.map(row=>row.start)].sort());
 assert.ok(rows.filter(row=>row.type==='almanaque').every(row=>!isClassDictation(planning.activities.find(a=>a.id===row.activityIds[0]))));
});
