import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,visibleActivities,validatePlanning} from '../../src/planning/domain.js';
import {prepareCalendarPublication} from '../../src/planning/calendarPublication.js';
import {canViewCalendar,visibleCalendars} from '../../src/planning/access.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
import {createPlanningService} from '../../src/planning/service.js';
import {planningInitialState,planningActions,planningReducer} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {studentCalendarControl,calendarControls} from '../../src/planning/queryControls.js';
import {favoriteActivities,buildStudentCalendar,IMPORTANT_STORAGE_KEY,saveImportantActivities,loadImportantActivities} from '../../src/planning/studentTools.js';
import {activityGroups} from '../../src/planning/presentation.js';

async function fixture(seed=createReferencePlanning()){
 const db=new Map([[PLANNING_STORAGE_KEY,JSON.stringify(seed)]]);let writes=0,id=0;
 const storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>{writes++;db.set(key,value);}},repository=createLocalPlanningRepository({storage});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`nuevo43-${++id}`,now:()=> '2026-12-01T12:00:00Z'});await service.initialize();
 return {db,repository,storage,store,service,get:model=>service.getPlanning(),writes:()=>writes};
}
const calendar={name:'Calendario nuevo',group:'Especiales',type:'academic',start:'2026-01-01',end:'2027-12-31'};

test('Migración única: calendarios anteriores publicados, sin tocar ediciones, retiros, almanaque ni Historial',async()=>{
 const legacy=createReferencePlanning();delete legacy.meta.calendarPublicationVersion;legacy.calendars.forEach(calendar=>delete calendar.status);
 legacy.activities[0].title='Edición anterior';legacy.calendars[0].name='Nombre anterior';legacy.calendars[1].deletedAt='2026-11-30T12:00:00Z';
 legacy.history=[{id:'historia-anterior',entityType:'calendar',entityId:legacy.calendars[0].id,operation:'actualización',before:{...legacy.calendars[0],name:'Antes'},after:structuredClone(legacy.calendars[0])}];
 const before=structuredClone(legacy),f=await fixture(legacy),migrated=f.get();assert.ok(migrated.calendars.every(calendar=>calendar.status==='publicado'));assert.equal(f.writes(),1);
 assert.deepEqual(migrated.activities,before.activities);assert.deepEqual(migrated.history,before.history);assert.deepEqual(migrated.almanaque,before.almanaque);assert.deepEqual(migrated.calendars.map(({status,...calendar})=>calendar),before.calendars);
 assert.strictEqual(prepareCalendarPublication(migrated),migrated);await f.repository.load();assert.equal(f.writes(),1);assert.deepEqual(legacy,before);
 await f.service.undoChange('historia-anterior');assert.equal(f.get().calendars.find(calendar=>calendar.id===legacy.calendars[0].id).status,'publicado');assert.deepEqual(f.get().history[0],before.history[0]);
});
test('Crear siempre deja borrador, editar conserva el estado y recargar no lo publica',async()=>{
 const f=await fixture();await f.service.saveCalendar({...calendar,status:'publicado'});let created=f.get().calendars.at(-1);assert.equal(created.status,'borrador');
 await f.service.saveCalendar({...created,name:'Editado',type:'administrative',status:'publicado'});created=f.get().calendars.find(c=>c.id===created.id);assert.equal(created.status,'borrador');assert.equal(created.type,'administrative');
 assert.equal((await f.repository.load()).calendars.find(c=>c.id===created.id).status,'borrador');assert.equal(canViewCalendar(created,'administrativo'),true);for(const role of ['alumno','publico'])assert.equal(canViewCalendar(created,role),false);
 assert.throws(()=>validatePlanning({...f.get(),calendars:f.get().calendars.map(c=>c.id===created.id?{...c,status:'otro'}:c)}),/Calendario/);
});
test('Público y alumno excluyen actividades solo en borradores; admiten compartidas publicadas y sin calendario',()=>{
 const planning=createReferencePlanning(),template=planning.activities.find(a=>a.audience==='public'),published=planning.calendars.find(c=>c.type==='academic');
 const draft={...published,id:'draft43',name:'Reservado',status:'borrador'};planning.calendars.push(draft);
 planning.activities=[{...template,id:'solo',calendarIds:[draft.id],start:'2026-06-01',end:'2026-06-01'},{...template,id:'compartida',calendarIds:[draft.id,published.id],start:'2026-06-01',end:'2026-06-01'},{...template,id:'sin',calendarIds:[],start:'2026-06-01',end:'2026-06-01'},{...template,id:'interna',calendarIds:[published.id],audience:'internal',start:'2026-06-01',end:'2026-06-01'}];
 for(const role of ['publico','alumno']){assert.deepEqual(visibleActivities(planning,{role}).map(a=>a.id).sort(),['compartida','sin']);assert.ok(!visibleCalendars(planning,role).some(c=>c.id===draft.id));assert.deepEqual(activityGroups(planning.activities[1],{planning,role}),[published.name]);}
 assert.equal(visibleActivities(planning,{role:'administrativo'}).length,4);
 assert.deepEqual(favoriteActivities(planning,['solo','compartida','sin']).map(a=>a.id).sort(),['compartida','sin']);
 const ics=buildStudentCalendar(planning,{role:'alumno',importantActivityIds:['solo','compartida','sin']},{favorites:true});assert.doesNotMatch(ics,/UID:solo@/);assert.match(ics,/UID:compartida@/);
});
test('Publicar es un único cambio deshacible y no cambia la visibilidad administrativa',async()=>{
 const f=await fixture();for(const type of ['academic','administrative']){
  await f.service.createCalendar({...calendar,name:type,type});const before=structuredClone(f.get().calendars.at(-1)),count=f.get().history.length;
  await f.service.publishCalendar(before.id);const published=f.get().calendars.find(c=>c.id===before.id),entry=f.get().history.at(-1);assert.equal(published.status,'publicado');assert.equal(published.type,type);assert.equal(f.get().history.length,count+1);assert.equal(entry.operation,'publicación');assert.deepEqual(entry.before,before);
  for(const role of ['alumno','publico'])assert.equal(canViewCalendar(published,role),type==='academic');
  await f.service.undoChange(entry.id);assert.deepEqual(f.get().calendars.find(c=>c.id===before.id),before);assert.equal((await f.repository.load()).calendars.find(c=>c.id===before.id).status,'borrador');
 }
 const id=f.get().calendars.at(-1).id;for(const role of ['alumno','publico']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.publishCalendar(id),/consulta/);}
});
test('Solo administración ve la insignia de borrador; los publicados no la llevan',()=>{
 const planning=createReferencePlanning();assert.doesNotMatch(calendarControls(planning,{role:'administrativo',calendarIds:[]}),/Borrador/);
 planning.calendars[0].status='borrador';const html=calendarControls(planning,{role:'administrativo',calendarIds:[]});assert.match(html,/badge bg-secondary-subtle text-secondary-emphasis rounded-pill">Borrador/);
 assert.doesNotMatch(calendarControls(planning,{role:'alumno',calendarIds:[]}),new RegExp(`value="${planning.calendars[0].id}"`));
});
test('Mi calendario guía sin favoritas, cuenta el singular y conserva el almacenamiento de las estrellas',()=>{
 const ui={role:'alumno',onlyFavorites:true};assert.match(studentCalendarControl(ui),/data-only-favorites\s+disabled/);assert.doesNotMatch(studentCalendarControl(ui),/checked/);assert.match(studentCalendarControl(ui),/Marca favoritas con ★/);assert.doesNotMatch(studentCalendarControl(ui),/data-choose-favorites/);
 assert.match(studentCalendarControl(ui,1),/>1 favorita</);assert.match(studentCalendarControl(ui,3),/>3 favoritas</);assert.match(studentCalendarControl(ui,1),/data-only-favorites checked/);
 for(const role of ['publico','administrativo'])assert.equal(studentCalendarControl({role},5),'');
 const db=new Map(),storage={getItem:key=>db.get(key),setItem:(key,value)=>db.set(key,value)};saveImportantActivities(storage,['id43']);assert.deepEqual(loadImportantActivities(storage),['id43']);assert.equal(db.get(IMPORTANT_STORAGE_KEY),'["id43"]');
});
test('Al quitar la última favorita se apaga el filtro; una favorita oculta en borrador no lo habilita',()=>{
 const planning=createReferencePlanning(),a=planning.activities.find(a=>a.audience==='public');let state=planningReducer({...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'alumno',importantActivityIds:[a.id],onlyFavorites:true}},planningActions.hydrate(planning));assert.equal(state.ui.onlyFavorites,true);
 state=planningReducer(state,planningActions.ui({importantActivityIds:[]}));assert.equal(state.ui.onlyFavorites,false);
 const calendar={...planning.calendars[0],id:'draft',status:'borrador'};const hidden={...a,calendarIds:['draft']};const next={...planning,calendars:[...planning.calendars,calendar],activities:planning.activities.map(activity=>activity.id===a.id?hidden:activity)};
 state=planningReducer({...state,ui:{...state.ui,importantActivityIds:[a.id],onlyFavorites:true}},planningActions.replace(next));assert.equal(state.ui.onlyFavorites,false);assert.deepEqual(state.ui.importantActivityIds,[a.id]);
});
