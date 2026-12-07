import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createReferencePlanning,activityNameKey} from '../../src/planning/domain.js';
import {catalogMarkup,catalogActivityDraft,activityDuration} from '../../src/planning/activityCatalog.js';
import {activityCategories} from '../../src/domain/activityCategories.js';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
const rows=markup=>[...markup.matchAll(/<label[^>]*data-catalog-name="([^"]*)"[^>]*>(.*?)<\/label>/gs)].map(([,name,html])=>({name,html,id:/name="catalogSourceActivity" value="([^"]+)"/.exec(html)[1]}));

test('R41 reemplaza R31: nombres iguales con fechas distintas son filas reales separadas',()=>{
 const p=createReferencePlanning(),catalog=rows(catalogMarkup(p));assert.equal(catalog.length,p.activities.filter(a=>!a.deletedAt).length);assert.ok(catalog.filter(row=>row.name==='Bienvenida a alumnos').length>1);assert.equal(new Set(catalog.map(row=>row.id)).size,catalog.length);for(const row of catalog)assert.match(row.html,/\d{4}/);
});
test('R41: crear a partir del id elegido conserva su duración y no busca otra ocurrencia',()=>{
 const p=createReferencePlanning(),a=p.activities.find(a=>a.title==='Dictado de clases'),draft=catalogActivityDraft(p,a.id,'2031-02-10',['nuevo']);assert.equal(activityDuration(draft),activityDuration(a));assert.equal(draft.id,undefined);assert.deepEqual(draft.calendarIds,['nuevo']);
});
test('R41: el árbol ignora retiradas y conserva ids aun si los nombres se normalizan igual',()=>{
 const p=createReferencePlanning(),a=p.activities[0],activities=[{...a,id:'uno',title:'Matrícula'},{...a,id:'dos',title:'MATRICULA',start:'2030-01-01'},{...a,id:'retirada',deletedAt:'2030-01-01'}];assert.equal(rows(catalogMarkup({...p,activities})).length,2);assert.match(catalogMarkup({...p,activities:[activities[2]]}),/Sin actividades/);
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
