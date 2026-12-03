import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createReferencePlanning,activityNameKey} from '../../src/planning/domain.js';
import {catalogMarkup,catalogActivityDraft,activityDuration} from '../../src/planning/activityCatalog.js';
import {activityCategories} from '../../src/domain/activityCategories.js';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const rows=markup=>[...markup.matchAll(/<label[^>]*data-catalog-name="([^"]*)"[^>]*>(.*?)<\/label>/gs)].map(([,name,html])=>({name,html,id:/name="catalogSourceActivity" value="([^"]+)"/.exec(html)[1]}));

test('R31: el catálogo 2027 muestra Bienvenida una vez y solo nombre y categoría, en orden español',()=>{
 const planning=createReferencePlanning(),before=structuredClone(planning),catalog=rows(catalogMarkup(planning));
 assert.ok(planning.activities.filter(a=>a.title==='Bienvenida a alumnos').length>1);
 assert.equal(catalog.filter(row=>row.name==='Bienvenida a alumnos').length,1);
 assert.equal(catalog.length,new Set(planning.activities.filter(a=>!a.deletedAt).map(a=>activityNameKey(a.title))).size);
 assert.deepEqual(catalog.map(row=>row.name),catalog.map(row=>row.name).sort((a,b)=>a.localeCompare(b,'es')));
 for(const row of catalog){
  const activity=planning.activities.find(a=>a.id===row.id);
  assert.match(row.html,/<strong>[^<]+<\/strong>/);
  assert.ok(row.html.includes(`<small>${activityCategories[activity.category].label}</small>`));
  assert.doesNotMatch(row.html,/\d{2}\/\d{2}\/\d{4}|\d{4}-\d{2}-\d{2}|\d+ días?/);
 }
 assert.deepEqual(planning,before);
});

test('R31: elegir el nombre reutiliza la ocurrencia de inicio más reciente con las fechas nuevas del usuario',()=>{
 const planning=createReferencePlanning(),activity=planning.activities.find(a=>a.title==='Dictado de clases');
 const occurrences=planning.activities.filter(a=>activityNameKey(a.title)===activityNameKey(activity.title)&&!a.deletedAt);
 const latest=occurrences.reduce((a,b)=>a.start>=b.start?a:b);
 const selected=rows(catalogMarkup(planning)).find(row=>activityNameKey(row.name)===activityNameKey(activity.title));
 assert.equal(selected.id,latest.id);
 const draft=catalogActivityDraft(planning,selected.id,'2031-02-10',['calendario-nuevo']);
 assert.equal(draft.start,'2031-02-10');assert.equal(activityDuration(draft),activityDuration(latest));
 for(const key of ['category','responsibleAreaId','responsiblePersonId','collaboratorAreaIds','collaboratorPersonIds'])assert.deepEqual(draft[key],latest[key]);
 assert.deepEqual(draft.calendarIds,['calendario-nuevo']);assert.equal(draft.id,undefined);
});

test('R31: tildes, mayúsculas y espacios forman una fila aun con categorías distintas; ignora retiradas',()=>{
 const planning=createReferencePlanning(),base=planning.activities[0];
 const older={...base,id:'anterior',title:'Matrícula especial',category:'matricula',start:'2028-01-01',end:'2030-01-01'};
 const latest={...base,id:'reciente',title:'  MATRICULA   ESPECIAL ',category:'pago',start:'2029-06-01',end:'2029-06-03',responsibleAreaId:'demo-tesoreria',responsiblePersonId:'persona-demo-tesoreria-A',collaboratorAreaIds:['demo-registro-academico'],collaboratorPersonIds:['persona-demo-registro-academico-B']};
 const retired={...latest,id:'retirada',title:'matrícula especial',start:'2030-01-01',end:'2030-01-01',deletedAt:'2030-01-02'};
 const onlyRetired={...retired,id:'solo-retirada',title:'Nombre retirado'};
 for(const activities of [[latest,older,retired,onlyRetired],[retired,older,latest,onlyRetired]]){
  const model={...planning,activities},catalog=rows(catalogMarkup(model));
  assert.equal(catalog.length,1);assert.equal(catalog[0].id,'reciente');assert.match(catalog[0].html,/<small>Pagos<\/small>/);
  const draft=catalogActivityDraft(model,catalog[0].id,'2031-02-10');
  assert.equal(draft.category,'pago');assert.equal(draft.end,'2031-02-12');
  for(const key of ['responsibleAreaId','responsiblePersonId','collaboratorAreaIds','collaboratorPersonIds'])assert.deepEqual(draft[key],latest[key]);
 }
 assert.match(catalogMarkup({...planning,activities:[onlyRetired]}),/Sin actividades/);
});

test('R31: ningún rol tiene contador junto al ojo y los roles de consulta no dejan una cabecera vacía',()=>{
 const app=read('src/planning/app.js'),studio=read('src/planning/studioMarkup.js');
 assert.doesNotMatch(app,/view-count|displayRecordCount|registros?['"`] de origen/);
 assert.doesNotMatch(studio,/view-count/);
 for(const role of ['administrativo','alumno','publico'])for(const page of ['administracion.html','publico.html']){
  const html=read(page);assert.doesNotMatch(html,/view-count/);assert.match(html,/data-perspective-toggle/);assert.match(html,/data-view-scope="academic"/);
  const header={hidden:false};
  const document={querySelectorAll:selector=>selector==='.planning-view-header'?[header]:[],querySelector:()=>null,documentElement:{setAttribute(){}},body:{dataset:{}}};
  runInNewContext(studio,{URLSearchParams,document,window:{location:{search:'?rol='+role},localStorage:{getItem:()=>null}}});
  assert.equal(header.hidden,role!=='administrativo');
 }
});
