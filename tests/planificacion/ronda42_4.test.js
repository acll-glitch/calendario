import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {activityParentField,parentChoiceLabel} from '../../src/planning/activityFormContext.js';
// Ronda 42.4: «Actividad padre» pasa de desplegable a lista plegable con buscador (como «Ver actividades» de Replicar).
const planning={activities:[
 {id:'padre',title:'Matrícula periodo 1',start:'2027-02-01',end:'2027-03-22',calendarIds:['reg-2027'],parentId:null},
 {id:'hija',title:'Matrículas',start:'2027-03-15',end:'2027-03-17',calendarIds:['reg-2027'],parentId:'padre'},
 {id:'dictado-1',title:'Dictado de clases',start:'2027-03-29',end:'2027-07-10',calendarIds:['reg-2027','ing-2027'],parentId:null},
 {id:'dictado-2',title:'Dictado de clases',start:'2027-08-30',end:'2027-12-11',calendarIds:['reg-2027'],parentId:null},
 {id:'feriado',title:'Pagos',start:'2027-02-22',end:'2027-02-22',calendarIds:[],parentId:null},
],calendars:[{id:'reg-2027',name:'Regulares 2027'},{id:'ing-2027',name:'Ingresantes 2027'}]};
const rows=html=>[...html.matchAll(/<label class="list-group-item[^>]*data-parent-name="([^"]*)"[^>]*>([\s\S]*?)<\/label>/g)].map(m=>({name:m[1],body:m[2]}));
test('R42.4: lista con «Sin actividad padre» primero y una fila por posible padre, sin desplegable',()=>{
 const html=activityParentField(planning,null);
 assert.doesNotMatch(html,/<select|<option/);
 const list=rows(html);
 assert.equal(list[0].body.includes('Sin actividad principal'),true);
 assert.match(list[0].body,/value=""[^>]*checked/,'una actividad nueva empieza sin padre');
 assert.deepEqual(list.slice(1).map(r=>r.name),['Dictado de clases','Dictado de clases','Matrícula periodo 1','Pagos'],'las hijas no se ofrecen como padre');
 assert.ok(list.every(r=>/type="radio"[^>]*name="parentId"/.test(r.body)),'una sola elección por formulario');
});
test('R42.4: cada fila distingue las repetidas con sus fechas, sin calendarios',()=>{
 const [,d1,d2]=rows(activityParentField(planning,null));
 assert.match(d1.body,/>29 mar\. 2027 – 10 jul\. 2027<\/small>/);
 assert.match(d2.body,/>30 ago\. 2027 – 11 dic\. 2027<\/small>/);
 assert.doesNotMatch(activityParentField(planning,null),/Regulares 2027|Ingresantes 2027/,'los calendarios no se muestran');
 assert.match(rows(activityParentField(planning,null)).at(-1).body,/>22 feb\. 2027<\/small>/,'fecha única: sin guion');
});
test('R42.4: el resumen muestra lo elegido y la hija marca a su padre',()=>{
 const html=activityParentField(planning,planning.activities[1]);
 assert.match(html,/data-parent-current>Matrícula periodo 1 · 1 feb\. 2027 – 22 mar\. 2027</);
 assert.match(html,/value="padre"[^>]*checked/);
 assert.doesNotMatch(html,/value=""[^>]*checked/);
 assert.match(activityParentField(planning,null),/data-parent-current>Ninguna</);
 assert.equal(parentChoiceLabel(null),'Ninguna');
});
test('R42.4: un padre con hijas no puede elegir padre (todo deshabilitado)',()=>{
 const html=activityParentField(planning,planning.activities[0]);
 assert.ok(rows(html).every(r=>/name="parentId" disabled/.test(r.body)));
 assert.match(html,/data-parent-search[^>]*disabled/);
 assert.match(html,/data-calculated-parent/);
});
test('R42.4: app.js filtra filas en lugar de opciones y la lista tiene alto máximo',async()=>{
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8'),css=await readFile(new URL('../../assets/css/appstudio-shell.css',import.meta.url),'utf8');
 assert.match(app,/filterParentRows\(e\.target\.closest\('\[data-parent-field\]'\),e\.target\.value\)/);
 assert.doesNotMatch(app,/\[name="parentId"\] option/);
 assert.match(css,/\.planning-parent-list \{max-height:240px;\}/);
 assert.match(css,/\.planning-parent-list>\[hidden\] \{display:none!important;\}/);
});
