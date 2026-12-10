import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {loadCurrentUser,testUsersEnabled,CURRENT_USER_KEY} from '../../src/planning/userSelection.js';
import {DEFAULT_USER_ID} from '../../src/planning/users.js';

// R46.4 (10/12/2026) · El selector vuelve a mostrarse siempre; ?usuarios=0 lo oculta (reemplaza R46.1).
test('R46.4: el selector se muestra por defecto y ?usuarios=0 entra como Administrador general',()=>{
 const p=createReferencePlanning(),storage={getItem:k=>k===CURRENT_USER_KEY?'director-academico':null};
 assert.equal(testUsersEnabled('?rol=administrativo'),true);
 assert.equal(loadCurrentUser(storage,p,'?rol=administrativo'),'director-academico');
 assert.equal(testUsersEnabled('?rol=administrativo&usuarios=0'),false);
 assert.equal(loadCurrentUser(storage,p,'?rol=administrativo&usuarios=0'),DEFAULT_USER_ID);
});

// R46.2 · Retirar quita del calendario; Eliminar (amarillo, a la izquierda) borra; ambos piden «Confirme su acción».
// R46.3 · Crear calendario ofrece agregar las actividades existentes de sus fechas.
test('R46.2: un solo tachito; el modal ofrece Eliminar (amarillo) y Retirar (rojo), y cada uno confirma',async()=>{
 const {readFile}=await import('node:fs/promises');const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/\$\{a\?'<button type="button" class="btn btn-outline-danger" data-delete-current>Retirar actividad<\/button>':''\}/);
 assert.doesNotMatch(app,/Retirar de todos/);
 assert.match(app,/class="btn btn-sm btn-warning me-auto" data-secondary-confirmation><i class="bi bi-exclamation-triangle"/);
 assert.match(app,/title:'Confirme su acción',message:`Esto quita la actividad de /);assert.match(app,/title:'Confirme su acción',message:'Esto borra la actividad\.',label:'Eliminar'/);
 assert.match(app,/secondary:canDelete\?\{label:'Eliminar',run:remove\}:null/);
 assert.doesNotMatch(app.slice(app.indexOf('function confirmRetirement'),app.indexOf('function confirmRemoveHoliday')),/Historial/);
});
test('R46.3: crear calendario ofrece agregar las actividades existentes, completas dentro de sus fechas',async()=>{
 const {readFile}=await import('node:fs/promises');const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/name="withExisting"[^>]*><label class="form-check-label" for="planning-calendar-existing">Agregar las actividades existentes de estas fechas</);
 assert.match(app,/a\.start>=c\.start&&a\.end<=c\.end&&canAssociateActivity\(p,user\(\),a,c\)/);
 assert.equal((app.match(/if\(!subject&&withExisting\)await addExistingActivities\(id\)/g)||[]).length,2,'también al publicar desde el formulario');
});

// R46.5 · El panel Categorías muestra solo categorías, sin el nivel de procesos (actividades principales).
test('R46.5: la app pide el árbol sin procesos y la categoría no se despliega',async()=>{
 const {readFile}=await import('node:fs/promises');const {activityTreeMarkup}=await import('../../src/planning/activityTree.js');
 const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8');assert.match(app,/search:processSearch,processes:false\}\)/);
 const activities=[{id:'p',title:'Proceso',category:'clases',start:'2027-01-01',end:'2027-01-02'},{id:'h',title:'Hija',category:'clases',parentId:'p',start:'2027-01-01',end:'2027-01-01'}];
 const html=activityTreeMarkup({activities,categories:{},processes:false});
 assert.doesNotMatch(html,/data-parent-filter|data-tree-toggle/);assert.match(html,/data-category-filter/);
 assert.match(activityTreeMarkup({activities,categories:{}}),/data-parent-filter value="p"/,'la función conserva el nivel si se pide');
});
