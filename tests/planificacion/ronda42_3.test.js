import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {activityParentField} from '../../src/planning/activityFormContext.js';
// Ronda 42.3: por ahora, sin calendario padre en pantalla y sin el campo «Actividad padre» para directores (ED).
const read=path=>readFile(new URL(`../../${path}`,import.meta.url),'utf8');
const planning={activities:[
 {id:'padre',title:'Matrícula periodo 1',start:'2027-02-01',end:'2027-03-22',category:'matricula',calendarIds:['reg-2027'],parentId:null},
 {id:'hija',title:'Matrículas',start:'2027-03-15',end:'2027-03-17',category:'matricula',calendarIds:['reg-2027'],parentId:'padre'},
 {id:'suelta',title:'Pagos',start:'2027-02-22',end:'2027-02-28',category:'pagos',calendarIds:['reg-2027'],parentId:null},
],calendars:[{id:'reg-2027',name:'Regulares 2027'}]};
// R43.4 reemplaza esta parte de la R42.3: el calendario padre vuelve, con la lista de «Actividad padre» (ronda43_1.test.js).
test('R42.3: para directores el campo Actividad padre se oculta pero sigue en el formulario',()=>{
 const child=activityParentField(planning,planning.activities[1],{hidden:true});
 assert.match(child,/<div class="mb-3" data-parent-field[^>]*\shidden>/);
 assert.match(child,/name="parentId"/,'sin el campo, guardar soltaría la hija de su padre');
 assert.match(child,/name="parentId"\s+value="padre"[^>]*checked/);
 const parent=activityParentField(planning,planning.activities[0],{hidden:true});
 assert.match(parent,/data-calculated-parent/,'las fechas del padre deben seguir bloqueadas');
});
// R46 (10/12/2026) reemplaza la parte de directores de la R42.3: ahora todos, también los directores, ven el campo.
test('R46: todos los usuarios, también los directores, ven el campo Actividad principal',async()=>{
 assert.doesNotMatch(activityParentField(planning,planning.activities[2]),/data-parent-field[^>]*\shidden>/);
 const app=await read('src/planning/app.js');assert.match(app,/activityParentField\(p,a\|\|proposed\)/);assert.doesNotMatch(app,/hidden:user\(\)\?\.rank==='director'/);
});
