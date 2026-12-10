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

// R46.6 · Datos 2026 para «Importar datos»: se validan como en el navegador; PES sin principal ni hijas.
test('R46.6: el archivo 2026 y 2027 se importa, trae 14 calendarios y PES 2026 sin actividades principales',async()=>{
 const {readFile}=await import('node:fs/promises');const {readImport}=await import('../../src/planning/dataTransfer.js');
 const text=await readFile(new URL('../../datos-prueba/isur-calendario-2026-y-2027.json',import.meta.url),'utf8'),data=readImport(text),p=data.planificacion??data.planning??data;
 const plan=p.calendars?p:JSON.parse(text).planificacion;
 assert.equal(plan.calendars.length,14);
 for(const id of ['adm-2026','reg-2026','ing-marzo-2026','ing-abril-2026','ing-agosto-2026','ing-octubre-2026','pes-2026','pes-got-2026'])assert.ok(plan.calendars.some(c=>c.id===id),id);
 const pes=plan.activities.filter(a=>a.calendarIds.includes('pes-2026')&&a.title==='Dictado de clases PES');
 assert.ok(pes.length>=30);assert.ok(pes.every(a=>!a.parentId&&new Date(a.start+'T00:00:00Z').getUTCDay()===6));
 assert.ok(!plan.activities.some(a=>a.calendarIds.some(id=>id.endsWith('-2026'))&&a.end<'2026-02-01'),'sin fechas de 2025-II');
});

// R46.8 · 2026 se agrega una vez a los datos de cada navegador, sin borrar nada (reemplaza ?datos=2026 de la 46.7).
test('R46.8: agrega 8 calendarios 2026 sin duplicar lo compartido con 2027 y es idempotente',async()=>{
 const {addData2026}=await import('../../src/planning/data2026.js');
 const base=createReferencePlanning(),next=addData2026(base);
 assert.equal(base.calendars.length,6,'el arranque sigue siendo 2027');
 assert.equal(next.calendars.length,14);assert.equal(next.activities.length,248,'igual que el archivo de datos-prueba');
 assert.equal(addData2026(next),next,'una sola vez');
 const exams=next.activities.filter(a=>a.title==='Exámenes de recuperación'&&a.start==='2027-01-06');
 assert.equal(exams.length,1);assert.ok(exams[0].calendarIds.includes('reg-2027')&&exams[0].calendarIds.includes('reg-2026'));
 const numbers=next.activities.map(a=>a.activityNumber);assert.equal(new Set(numbers).size,numbers.length,'números sin repetir');
 assert.equal(next.meta.nextActivityNumber,Math.max(...numbers)+1);
});
test('R46.8: conserva lo que el navegador ya cambió y no revive actividades retiradas',async()=>{
 const {addData2026}=await import('../../src/planning/data2026.js');
 const base=createReferencePlanning(),edited=base.activities.find(a=>a.title==='Matrículas'),retired=base.activities.find(a=>a.id==='act-27cfa390c9ff');
 const mine={...base,activities:base.activities.map(a=>a.id===edited.id?{...a,title:'Matrículas (editada por Registro)'}:a.id===retired.id?{...a,deletedAt:'2026-12-10T10:00:00.000Z'}:a)};
 const next=addData2026(mine);
 assert.equal(next.activities.find(a=>a.id===edited.id).title,'Matrículas (editada por Registro)');
 const r=next.activities.find(a=>a.id===retired.id);assert.ok(r.deletedAt);assert.ok(!r.calendarIds.includes('reg-2026'));
});
test('R46.8: limpiar claves antiguas conserva la vigente y descarta el espacio :con-2026',async()=>{
 const {discardLegacyPlanning}=await import('../../src/planning/repository.js');
 const base='isur:planificacion:prueba-v1_3-consultas-v15',store=new Map([[base,'a'],[base+':alumno-importantes','b'],[base+':con-2026','c'],['isur:planificacion:prueba-v1_3-consultas-v14','viejo']]);
 discardLegacyPlanning({get length(){return store.size;},key:i=>[...store.keys()][i]??null,removeItem:k=>store.delete(k)});
 assert.deepEqual([...store.keys()].sort(),[base,base+':alumno-importantes'].sort());
 const main=await (await import('node:fs/promises')).readFile(new URL('../../src/planning/main.js',import.meta.url),'utf8');
 assert.match(main,/repository:withData2026\(repository\),seed:\(\)=>addData2026\(createReferencePlanning\(\)\)/);
});

// R46.9 · «Limpiar papelera» con confirmación; ícono de papelera con reciclaje.
test('R46.9: limpiar papelera elimina definitivamente solo lo retirado que el usuario administra',async()=>{
 const {retiredCalendars,calendarRecovery}=await import('../../src/planning/calendarTrash.js');
 const {trashButtonMarkup}=await import('../../src/planning/calendarTrashView.js');
 assert.match(trashButtonMarkup(0),/data-trash-state="vacio"/);assert.match(trashButtonMarkup(2),/data-trash-state="lleno"/);
 const p=createReferencePlanning(),retired={...p,calendars:p.calendars.map(c=>c.id==='reg-2027'?{...c,deletedAt:'2026-12-10T10:00:00.000Z'}:c)};
 assert.equal(retiredCalendars(retired).length,1);
 const purged={...retired,calendars:retired.calendars.map(c=>c.id==='reg-2027'?{...c,purgedAt:'2026-12-10T11:00:00.000Z'}:c)};
 assert.equal(retiredCalendars(purged).length,0);assert.throws(()=>calendarRecovery(purged,'reg-2027'),/no encontrado/);
 const {readFile}=await import('node:fs/promises');const view=await readFile(new URL('../../src/planning/calendarTrashView.js',import.meta.url),'utf8'),service=await readFile(new URL('../../src/planning/service.js',import.meta.url),'utf8');
 assert.match(view,/title:'Confirme su acción',message:`Esto elimina definitivamente/);assert.match(view,/label:'Limpiar papelera'/);
 assert.match(service,/targets=current\.calendars\.filter\(c=>c\.deletedAt&&!c\.purgedAt&&canManageCalendar\(current,user,c\)\)/);
});

// R46.10 · Catálogo: confirmación corta con «Confirmar» y el combo se llama «Calendario».
test('R46.10: agregar existente confirma en una línea y el combo dice «Calendario»',async()=>{
 const {readFile}=await import('node:fs/promises');const app=await readFile(new URL('../../src/planning/app.js',import.meta.url),'utf8'),cat=await readFile(new URL('../../src/planning/activityCatalog.js',import.meta.url),'utf8');
 assert.match(app,/title:'Confirme su acción',message:`Se \$\{ids\.length===1\?'agregará 1 actividad':`agregarán \$\{ids\.length\} actividades`\} a \$\{target\}\.`,label:'Confirmar',danger:false/);
 assert.doesNotMatch(app,/Los cambios en esta actividad se verán en todos los calendarios/);
 assert.match(cat,/>Calendario<select/);assert.doesNotMatch(cat,/Calendario actual/);
});

// R46.11 · Con calendario elegido se ocultan las actividades que ya están en él; sin calendario aparecen todas.
test('R46.11: el catálogo oculta lo que ya está en el calendario elegido',async()=>{
 const {catalogMarkup}=await import('../../src/planning/activityCatalog.js');
 const p=createReferencePlanning(),count=html=>(html.match(/name="catalogSourceActivity"/g)||[]).length;
 const all=count(catalogMarkup(p,{})),inReg=p.activities.filter(a=>!a.deletedAt&&a.calendarIds.includes('reg-2027')).length;
 const reg=catalogMarkup(p,{calendarId:'reg-2027'});
 assert.equal(all,p.activities.filter(a=>!a.deletedAt).length);
 assert.equal(count(reg),all-inReg);
 for(const a of p.activities.filter(a=>a.calendarIds.includes('reg-2027')))assert.doesNotMatch(reg,new RegExp('value="'+a.id+'"'));
});

// R46.12 (10/12/2026): el detalle de la actividad ya no muestra el Id.
test('R46.12: el detalle de la actividad no muestra el Id',async()=>{const {readFileSync}=await import('node:fs');const app=readFileSync(new URL('../../src/planning/app.js',import.meta.url),'utf8');assert.doesNotMatch(app,/<dt>Id<\/dt>/);});
