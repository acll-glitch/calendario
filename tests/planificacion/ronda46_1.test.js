import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {loadCurrentUser,testUsersEnabled,CURRENT_USER_KEY} from '../../src/planning/userSelection.js';
import {DEFAULT_USER_ID} from '../../src/planning/users.js';

// R46.1 (10/12/2026) · Selector de usuario de prueba oculto salvo con ?usuarios=1.
test('R46.1: sin ?usuarios=1 todos entran como Administrador general, aunque haya otro guardado',()=>{
 const p=createReferencePlanning(),storage={getItem:k=>k===CURRENT_USER_KEY?'director-academico':null};
 assert.equal(testUsersEnabled('?rol=administrativo'),false);
 assert.equal(loadCurrentUser(storage,p,'?rol=administrativo'),DEFAULT_USER_ID);
 assert.equal(testUsersEnabled('?rol=administrativo&usuarios=1'),true);
 assert.equal(loadCurrentUser(storage,p,'?rol=administrativo&usuarios=1'),'director-academico');
});

// R46.2 · Una actividad de varios calendarios ofrece «Quitar de …» en el formulario y «Retirar» avisa que es de todos.
test('R46.2: el formulario ofrece «Quitar de …» por calendario y «Retirar de todos» avisa',async()=>{
 const {readFile}=await import('node:fs/promises');const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/removableCalendars\(a\)\.length>1\?removableCalendars\(a\)\.map\(c=>`<button type="button" class="btn btn-outline-secondary" data-unlink-calendar=/);
 assert.match(app,/Retirarla la quita de todos\. Para quitarla de uno solo, usa «Quitar de …»/);
 const icons=await readFile(new URL('../../src/planning/iconControls.js',import.meta.url),'utf8');assert.match(icons,/label:'Retirar de todos los calendarios'/);
});
