import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {listUsers,userById,currentUser,userRank,userArea,userDirection,effectiveDirectionId,DEFAULT_USER_ID} from '../../src/planning/users.js';
import {loadCurrentUser,saveCurrentUser,userMenuMarkup,CURRENT_USER_KEY} from '../../src/planning/userSelection.js';
import {calendarRecovery,calendarNameConflict,retiredCalendars} from '../../src/planning/calendarTrash.js';
import {trashRowsMarkup,trashButtonMarkup} from '../../src/planning/calendarTrashView.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository,discardLegacyPlanning,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {historyAction,historyOperationKey} from '../../src/planning/history.js';
import {historyContent,historyFilters} from '../../src/planning/historyPanel.js';
import {detailVisibility,detailCalendars} from '../../src/planning/activityDetail.js';

const read=file=>readFileSync(new URL('../../'+file,import.meta.url),'utf8');
function memory(){const db=new Map();return {db,storage:{get length(){return db.size;},key:i=>[...db.keys()][i]??null,getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)}};}
async function fixture(){
 const {db,storage}=memory(),repository=createLocalPlanningRepository({storage});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 let id=0;const service=createPlanningService({store,repository,idFactory:()=>`r32-${++id}`,now:()=> '2026-12-04T12:00:00Z'});await service.initialize();
 return {db,storage,repository,store,service,get:()=>service.getPlanning()};
}

test('R32: catálogo único con administrador, dos directores, 14 trabajadores y un consultor',()=>{
 const p=createReferencePlanning(),before=structuredClone(p),users=listUsers(p);
 assert.equal(users.length,18);assert.equal(new Set(users.map(u=>u.id)).size,18);
 assert.equal(listUsers(p,{rank:'administrador-general'}).length,1);assert.equal(listUsers(p,{rank:'director'}).length,2);assert.equal(listUsers(p,{rank:'trabajador'}).length,14);
 assert.deepEqual(users[0],{id:'admin-general',name:'Administrador general',rank:'administrador-general',areaId:null,directionId:null});
 assert.deepEqual(listUsers(p,{rank:'director'}).map(u=>[u.name,u.areaId,effectiveDirectionId(p,u)]),[['María Chanamé',null,'direccion-2'],['Elvis Cáceres',null,'direccion-3']]);
 const expected=[['demo-docencia','direccion-2',['Ana Torres','Luis Vargas']],['demo-evaluaciones','direccion-2',['Miguel Flores','Diana Castro']],['demo-unidad-academica','direccion-2',['Carmen Cáceres','Víctor Navarro']],['demo-registro-academico','direccion-3',['Patricia Paredes','Sofía Gutiérrez']],['demo-tesoreria','direccion-4',['Lucía Vega','José Sánchez']],['demo-vida-estudiantil','direccion-1',['Carlos Mendoza','Teresa Quispe']],['demo-admision','direccion-5',['Diego Herrera','Rosa Medina']]];
 for(const [area,direction,names] of expected){
  const workers=listUsers(p,{areaId:area});assert.deepEqual(workers.map(u=>u.name),names);
  for(const user of workers){assert.equal(userRank(user),'trabajador');assert.equal(userArea(p,user).id,area);assert.equal(userDirection(p,user).id,direction);assert.equal(userById(p,user.id).name,p.people.find(person=>person.id===user.id).name);}
  assert.equal(userById(p,`persona-${area}-C`),null);assert.ok(p.people.some(person=>person.id===`persona-${area}-C`));
 }
 assert.equal(listUsers(p,{directionId:'direccion-2'}).length,7);assert.deepEqual(p,before);
 p.areas.find(a=>a.id==='demo-docencia').directionId='direccion-3';assert.equal(effectiveDirectionId(p,userById(p,'persona-demo-docencia-A')),'direccion-3');
});

test('R32: usuario predeterminado, inválido y preferencia que sobrevive a la purga de versiones anteriores',()=>{
 const p=createReferencePlanning(),{storage,db}=memory();
 assert.equal(loadCurrentUser(storage,p),DEFAULT_USER_ID);assert.equal(currentUser(p,'inexistente').id,DEFAULT_USER_ID);
 assert.equal(PLANNING_STORAGE_KEY,'isur:planificacion:prueba-v1_3-consultas-v15');
 const director=listUsers(p,{rank:'director'})[0];saveCurrentUser(storage,p,director.id);
 db.set('isur:planificacion:prueba-v1_3-consultas-v9','anterior');db.set('isur:planificacion:prueba-v1_3-consultas-v9:alumno-importantes','anterior');db.set('isur:calendario:tema','dark');
 discardLegacyPlanning(storage);assert.equal(loadCurrentUser(storage,p),director.id);assert.equal(db.get(CURRENT_USER_KEY),director.id);assert.equal(db.get('isur:calendario:tema'),'dark');assert.equal(db.has('isur:planificacion:prueba-v1_3-consultas-v9'),false);assert.equal(db.size,2);
 db.set(CURRENT_USER_KEY,'ausente');assert.equal(loadCurrentUser(storage,p),DEFAULT_USER_ID);
 const state=planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),currentUserId:'ausente'}},planningActions.hydrate(p));assert.equal(state.ui.currentUserId,DEFAULT_USER_ID);
});

test('R32: selector agrupado por dirección, sin terceras personas ni direcciones vacías y solo en administración',()=>{
 const p=createReferencePlanning();p.directions.push({id:'sin-usuarios',name:'Sin usuarios'});
 const html=userMenuMarkup(p,DEFAULT_USER_ID);assert.equal((html.match(/data-current-user=/g)||[]).length,18);assert.equal((html.match(/dropdown-header/g)||[]).length,6);assert.ok(html.indexOf('Administrador general')<html.indexOf('dropdown-header'));assert.doesNotMatch(html,/Sin usuarios|Jorge Salazar|Isabel Aguilar/);
 assert.match(read('administracion.html'),/bi-person-circle/);assert.doesNotMatch(read('publico.html'),/data-user-toggle|data-user-menu|data-calendar-trash/);
});

test('R32: cambiar usuario no audita; los editores actúan dentro de su área y el historial conserva su identidad',async()=>{
 const f=await fixture(),initial=f.get();
 for(const user of listUsers(initial).filter(u=>u.rank!=='consultor')){
  const before=f.get();f.store.dispatch(planningActions.ui({currentUserId:saveCurrentUser(f.storage,f.get(),user.id)}));assert.strictEqual(f.get(),before);
  const allowed=initial.areas.filter(area=>user.rank==='administrador-general'||user.rank==='director'&&area.directionId===user.directionId||area.id===user.areaId).map(area=>area.id);
  const activity=f.get().activities.find(a=>allowed.includes(a.responsibleAreaId));await f.service.saveActivity({...activity,title:'Actividad '+user.name},{acceptHolidays:true});
  const entry=f.get().history.at(-1);assert.equal(entry.actorId,user.id);assert.equal(entry.actorLabel,user.name);assert.ok(historyContent(f.service.getHistory()).includes('por '+user.name));
 }
 assert.equal(f.get().history.length,17);assert.equal(f.store.getState().ui.role,'administrativo');assert.equal(f.get().history[0].actorLabel,'Administrador general');
 assert.deepEqual(await f.repository.load(),f.get());
});

test('R32: papelera recupera publicado y borrador sin cambiar actividades, asociaciones',async()=>{
 const f=await fixture();
 for(const status of ['publicado','borrador']){
  const original={...f.get().calendars[0],status};
  f.store.dispatch(planningActions.replace({...f.get(),calendars:f.get().calendars.map(c=>c.id===original.id?original:c)}));
  const activities=structuredClone(f.get().activities),id=original.id;
  await f.service.deleteCalendar(id);assert.equal(retiredCalendars(f.get()).length,1);assert.deepEqual(f.get().activities,activities);
  assert.match(trashButtonMarkup(1),/data-trash-state="lleno"/);assert.match(trashRowsMarkup(f.get()),/Retirado: 04\/12\/2026/);
  await f.service.recoverCalendar(id);assert.deepEqual(f.get().calendars.find(c=>c.id===id),{...original,deletedAt:null});assert.deepEqual(f.get().activities,activities);
  assert.equal(retiredCalendars(f.get()).length,0);assert.match(trashRowsMarkup(f.get()),/No hay calendarios retirados\./);assert.doesNotMatch(trashButtonMarkup(0),/badge|data-trash-state="lleno"/);
  const entry=f.get().history.at(-1);assert.equal(entry.operation,'RS');assert.equal(historyAction(entry),'Recuperación');assert.equal(entry.actorId,'admin-general');assert.equal(entry.before.deletedAt,'2026-12-04T12:00:00Z');assert.equal(entry.after.deletedAt,null);
 }
 assert.deepEqual(await f.repository.load(),f.get());
});

test('R32: choque de nombres exige otro nombre; búsquedas y unicidad ignoran tildes y mayúsculas',async()=>{
 const f=await fixture(),retired=f.get().calendars[0];await f.service.deleteCalendar(retired.id);
 await f.service.createCalendar({name:'  RÉGULARES 2027 ',group:'Regulares',type:'academic',start:retired.start,end:retired.end});
 assert.equal(calendarNameConflict(f.get(),retired.name,retired.id),true);assert.equal(retiredCalendars(f.get(),'REGULARES').length,1);
 const before=f.get();await assert.rejects(f.service.recoverCalendar(retired.id),/Elige otro nombre/);assert.strictEqual(f.get(),before);
 for(const name of ['','  ','x'.repeat(121),'regulares 2027'])await assert.rejects(f.service.recoverCalendar(retired.id,name));
 const next=await f.service.recoverCalendar(retired.id,'Regulares recuperado');assert.equal(next.calendars.find(c=>c.id===retired.id).name,'Regulares recuperado');assert.deepEqual(next.activities,before.activities);
 assert.equal(historyOperationKey('recuperación'),'RS');
 assert.doesNotMatch(historyContent(f.service.getHistory())+historyFilters(next),/<button|data-recover|data-restore|restaurar|deshacer/iu);
 assert.equal(f.service.restoreActivity,undefined);assert.equal(f.service.restoreCategory,undefined);
});

test('R32: recuperación valida permisos y falla de forma atómica al no guardar',async()=>{
 const f=await fixture(),id=f.get().calendars[0].id;await f.service.deleteCalendar(id);
 for(const role of ['publico','alumno']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.recoverCalendar(id),/consulta/);}
 f.store.dispatch(planningActions.ui({role:'administrativo'}));const before=f.get();
 const failing=createPlanningService({store:f.store,repository:{save:async()=>{throw Error('Sin espacio');}}});await assert.rejects(failing.recoverCalendar(id),/Sin espacio/);assert.strictEqual(f.get(),before);
 assert.throws(()=>calendarRecovery(before,'ausente'),/no encontrado/);await f.service.recoverCalendar(id);await assert.rejects(f.service.recoverCalendar(id),/no encontrado/);
});

test('R32: alumno sin Visibilidad y con Calendarios; público mantiene sus campos actuales',()=>{
 const p=createReferencePlanning(),a=p.activities[0];
 assert.equal(detailVisibility({page:'public',role:'alumno'},a),'');assert.match(detailCalendars({page:'public',role:'alumno'},['Regulares 2027']),/Calendarios:.*Regulares 2027/s);
 assert.equal(detailVisibility({page:'public',role:'publico'},a),'');assert.equal(detailCalendars({page:'public',role:'publico'},['Regulares 2027']),'');
 // R42.5: «Visibilidad» pasó a llamarse «Tipo» (Académica / Administrativa).
 assert.match(detailVisibility({page:'admin',role:'administrativo'},a),/<dt>Tipo<\/dt>/);
});
