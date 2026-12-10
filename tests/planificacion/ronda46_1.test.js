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
