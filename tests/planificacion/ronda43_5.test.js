import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {PLANNING_STORAGE_KEY} from '../../src/planning/storageKeys.js';
import {buildExport,readImport,importSummary,applyImport,exportFileName,EXPORT_FORMAT} from '../../src/planning/dataTransfer.js';

// R43.5 · Quien prueba en GitHub Pages exporta lo de su navegador y quien revisa lo importa.
test('Exportar e importar devuelven los mismos datos y el resumen describe el archivo',()=>{
 const planning=createReferencePlanning(),now=new Date(2027,2,5,9,7);
 const file=JSON.stringify(buildExport(planning,{userName:'María Chanamé',now}));
 const data=readImport(file);
 assert.equal(data.formato,EXPORT_FORMAT);assert.equal(data.clave,PLANNING_STORAGE_KEY);assert.equal(data.usuario,'María Chanamé');
 assert.deepEqual(data.planificacion,JSON.parse(JSON.stringify(planning)));
 assert.equal(exportFileName(now),'isur-calendario-datos-2027-03-05-0907.json');
 const summary=importSummary(data);assert.equal(summary.who,'María Chanamé');assert.match(summary.counts,/^\d+ actividades · \d+ calendarios · \d+ días no laborables · \d+ cambios? en Historial$/);
 const db=new Map(),storage={setItem:(k,v)=>db.set(k,v)};applyImport(storage,data);
 assert.deepEqual(JSON.parse(db.get(PLANNING_STORAGE_KEY)),data.planificacion);
});

test('Un archivo ajeno, de otra versión o con datos inválidos no se importa',()=>{
 const planning=createReferencePlanning(),good=buildExport(planning);
 assert.throws(()=>readImport('no es json'),/no es un JSON válido/);
 assert.throws(()=>readImport('{"hola":1}'),/no es una exportación del calendario/);
 assert.throws(()=>readImport(JSON.stringify({...good,clave:'isur:planificacion:prueba-v1_3-consultas-v13'})),/otra versión/);
 assert.throws(()=>readImport(JSON.stringify({...good,planificacion:{...planning,activities:'roto'}})),/datos inválidos/);
});

test('El menú Paneles ofrece exportar e importar solo en administración',async()=>{
 const bar=await readFile(new URL('../../src/planning/studioBar.js',import.meta.url),'utf8'),app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(bar,/role==='administrativo'&&canViewAdminPanels\(user\(\)\)\?'<li><hr class="dropdown-divider"><\/li><li><h6 class="dropdown-header text-uppercase small">Datos de prueba/);
 assert.match(bar,/data-studio-export/);assert.match(bar,/data-studio-import/);
 assert.match(app,/function exportData\(\)\{\n  if\(!isAdmin\(\)\)return;/);assert.match(app,/function chooseImport\(\)\{\n  if\(!isAdmin\(\)\)return;/);
 assert.match(app,/openConfirmation\(\{title:'Importar datos'/,'Importar siempre pide confirmación');
});
