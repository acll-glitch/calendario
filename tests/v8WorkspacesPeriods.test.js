import test from 'node:test';
import assert from 'node:assert/strict';
import {createAnnualCalendar,monthAfter,monthCount} from '../src/domain/periodDefinitions.js';
const storage=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}};
const calendar={id:'base',title:'Calendario institucional',group:'Pregrado',start:'2026-10-01',weeks:16,activities:[
 {id:'a',title:'Preparar matrícula',category:'matricula',start:'2026-10-24',end:'2026-10-24',periodId:'2026-III',areaIds:['marketing','gestion']},
 {id:'b',title:'Pago de febrero',category:'pago',start:'2027-02-03',end:'2027-02-03',periodId:'2026-III',areaIds:['administracion']},
 {id:'c',title:'Evaluación',category:'evaluacion',start:'2026-11-03',end:'2026-11-03',periodId:'2026-II',areaIds:['gestion']}
]};
test('V8: crear calendario en año natural y personalización produce exactamente 12 meses y cero fechas falsas',()=>{
 const factory=()=>`cal-${Math.random().toString(36).slice(2)}`;
 const greg=createAnnualCalendar({title:'Año 2027',group:'General',studyLevel:'pregrado',startMonth:'2027-07',format:'natural'},factory);
 const custom=createAnnualCalendar({title:'Octubre',group:'General',studyLevel:'pregrado',startMonth:'2026-10',format:'personalizado'},factory);
 assert.equal(greg.startMonth,'2027-01');assert.equal(greg.endMonth,'2027-12');
 assert.equal(custom.startMonth,'2026-10');assert.equal(custom.endMonth,'2027-09');
 assert.equal(monthCount(custom.startMonth,custom.endMonth),12);
 assert.deepEqual(greg.activities,[]);assert.deepEqual(custom.activities,[]);
 assert.equal(monthAfter('2026-12',2),'2027-02');
});
