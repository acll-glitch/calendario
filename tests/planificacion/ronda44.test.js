import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {activityConflicts} from '../../src/planning/activityConflicts.js';

// 07/12/2026 · Hallazgos de los flujos con los datos «2027 Aprobado Tere».
test('R44: los sábados de PES se llaman «Dictado de clases PES» y moverlos no choca con el semestre de otros calendarios',()=>{
 const p=createReferencePlanning(),parent=p.activities.find(a=>a.title==='Dictado de clases 2027-I (sábados)');
 const saturdays=p.activities.filter(a=>a.parentId===parent.id).sort((a,b)=>a.start.localeCompare(b.start));
 assert.equal(saturdays.length,16);assert.ok(saturdays.every(a=>a.title==='Dictado de clases PES'));
 assert.ok(p.activities.some(a=>a.title==='Dictado de clases'&&a.start<='2027-04-17'&&a.end>='2027-04-17'),'el semestre de otros calendarios cruza el 17/04');
 assert.equal(activityConflicts(p,{...saturdays[0],start:'2027-04-17',end:'2027-04-17'}).kind,null);
});
test('R44: al editar, el aviso de cruce dice «Guardar de todas formas»; al crear, «Crear otra de todas formas»',async()=>{
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/\$\{subject\?'Guardar de todas formas':'Crear otra de todas formas'\}/);
});
