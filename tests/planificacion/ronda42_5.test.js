import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {canViewActivity} from '../../src/planning/access.js';
import {detailVisibility} from '../../src/planning/activityDetail.js';
// Ronda 42.5 (07/12/2026): «Visibilidad» pasa a «Tipo» con los nombres de la perspectiva (Académica / Administrativa),
// y una actividad sin calendario publicado no llega al público ni al alumno (reemplaza «sin calendario se ve»).
const planning={calendars:[
 {id:'pub',name:'Regulares 2027',type:'academic',status:'publicado'},
 {id:'borr',name:'Regulares 2028',type:'academic',status:'borrador'},
 {id:'adm',name:'Solo administración',type:'administrative',status:'publicado'},
]};
const act=(calendarIds,audience='public')=>({id:'x',title:'Prueba',start:'2027-03-01',end:'2027-03-01',audience,calendarIds});
test('R42.5: la académica se ve en público solo con un calendario publicado para todos',()=>{
 for(const role of ['publico','alumno']){
  assert.equal(canViewActivity(act(['pub']),planning,role),true,'calendario publicado');
  assert.equal(canViewActivity(act(['borr']),planning,role),false,'calendario en borrador');
  assert.equal(canViewActivity(act(['adm']),planning,role),false,'calendario solo de administración');
  assert.equal(canViewActivity(act([]),planning,role),false,'sin calendario (antes se veía)');
  assert.equal(canViewActivity(act(['borr','pub']),planning,role),true,'basta un calendario publicado');
 }
});
test('R42.5: la administrativa nunca llega al público; el administrativo ve todo',()=>{
 for(const role of ['publico','alumno'])assert.equal(canViewActivity(act(['pub'],'internal'),planning,role),false);
 for(const a of [act([]),act(['borr']),act(['pub'],'internal')])assert.equal(canViewActivity(a,planning,'administrativo'),true);
});
test('R42.5: formulario y ficha dicen «Tipo» con Académica / Administrativa',async()=>{
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/<span>Tipo<\/span><select name="audience">\$\{options\(\[\['public','Académica'\],\['internal','Administrativa'\]\]/);
 assert.doesNotMatch(app,/<span>Visibilidad<\/span>/);
 assert.equal(detailVisibility({page:'admin',role:'administrativo'},act(['pub'])),'<dt>Tipo</dt><dd>Académica</dd>');
 assert.equal(detailVisibility({page:'admin',role:'administrativo'},act(['pub'],'internal')),'<dt>Tipo</dt><dd>Administrativa</dd>');
 assert.equal(detailVisibility({page:'public',role:'alumno'},act(['pub'])),'','el alumno no ve el tipo');
});
