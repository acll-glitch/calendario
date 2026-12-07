import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReferencePlanning,validatePlanning} from '../src/planning/domain.js';
import {preparePeopleCatalog,validatePeopleSelection,peopleSummary} from '../src/planning/people.js';
import {detailHasCancel,detailVisibility,detailCalendars,detailPeople} from '../src/planning/activityDetail.js';
import {historyContent} from '../src/planning/historyPanel.js';
import {studentCalendarControl} from '../src/planning/queryControls.js';
import {panelsMenuModel} from '../src/planning/studioBar.js';
import {RESET_MESSAGE,resetConfirmationMarkup} from '../src/planning/resetConfirmation.js';
import {createStore} from '../src/core/createStore.js';
import {planningInitialState,planningReducer} from '../src/planning/state.js';
import {createPlanningService} from '../src/planning/service.js';
import {createLocalPlanningRepository} from '../src/planning/repository.js';

const seed=createReferencePlanning();
test('El catálogo agrega tres personas por área sin asignar ni cambiar las actividades existentes',()=>{
 const legacy=structuredClone(seed);delete legacy.people;const snapshot=structuredClone(legacy.activities);
 const migrated=preparePeopleCatalog(legacy);assert.deepEqual(migrated.activities,snapshot);assert.equal(migrated.activities,legacy.activities);
 assert.equal(migrated.people.length,migrated.areas.length*3);assert.equal(preparePeopleCatalog(migrated),migrated);
 assert.ok(migrated.activities.every(a=>a.responsiblePersonId));
 for(const area of migrated.areas){const people=migrated.people.filter(p=>p.areaId===area.id);assert.equal(people.length,3);assert.doesNotMatch(people[0].name,/Persona [ABC]|simulación/);}
 validatePlanning(migrated);assert.throws(()=>validatePlanning({...migrated,people:[migrated.people[0],migrated.people[0]]}),/Persona/);
});

test('Detalle público sin Visibilidad; alumno conserva Calendarios y administración conserva personas',()=>{
 const a={...seed.activities[0],responsiblePersonId:seed.people[0].id,collaboratorPersonIds:[seed.people[1].id]};
 for(const role of ['publico','alumno','administrativo'])for(const page of ['admin','public']){
  const ui={role,page},publicView=role==='publico'&&page==='public';
  assert.equal(!!detailVisibility(ui,a),!(page==='public'&&['publico','alumno'].includes(role)));assert.equal(!!detailCalendars(ui,['Calendario de prueba']),!publicView);
  for(const kind of ['detail','source-detail','group'])assert.equal(detailHasCancel(ui,kind),false);
  assert.equal(detailHasCancel(ui,'activity'),false);assert.equal(detailHasCancel(ui,'day'),false);
  const people=detailPeople(ui,a,seed);assert.equal(!!people,role==='administrativo');if(role!=='administrativo')assert.doesNotMatch(people,/Persona|Responsable|Colaboradores/);
 }
 assert.match(detailCalendars({role:'alumno',page:'public'},['A']),/Calendarios:/);
 assert.match(detailPeople({role:'administrativo'},{},seed),/<dd>—<\/dd>/);
});

test('Colisiones solo se ofrece a administración, aunque una distribución antigua incluya el panel',()=>{
 const panels=['tiempo','calendario','actividades','colisiones','mi-calendario'].map(id=>({id,titulo:id,zona:'bottom',abierto:true}));
 for(const role of ['administrativo','publico','alumno'])assert.equal(panelsMenuModel(panels,role).flatMap(group=>group.items).some(p=>p.id==='colisiones'),role==='administrativo');
 for(const page of ['administracion','publico'])assert.match(readFileSync(new URL(`../${page}.html`,import.meta.url),'utf8'),/data-id="colisiones"[^>]+data-roles="administrativo"/);
});

test('Mi calendario sin favoritas conserva la tarjeta y las estrellas, sin selector ni guía',()=>{
 const empty=studentCalendarControl({role:'alumno'});assert.match(empty,/is-empty/);assert.match(empty,/Marca favoritas con ★/);assert.doesNotMatch(empty,/data-choose-favorites|Elegir favoritas/);
 const active=studentCalendarControl({role:'alumno',onlyFavorites:true},2);assert.match(active,/2 favoritas/);assert.match(active,/data-only-favorites checked/);
 const app=readFileSync(new URL('../src/planning/app.js',import.meta.url),'utf8');assert.doesNotMatch(app,/createFavoritesGuide|planning-filter-favorites|data-favorites-search/);
});

test('Restablecer explica solo la distribución original y permite desistir con la cabecera',()=>{
 assert.equal(RESET_MESSAGE,'Se restablecerá la vista original de los paneles.');const html=resetConfirmationMarkup();assert.match(html,/>Restablecer<\/button>/);assert.doesNotMatch(html,/>Cancelar<\/button>/);assert.doesNotMatch(html,/modal|btn-close/);assert.match(html,/data-studio-reset-accept/); // ronda 12: confirmación en línea en el menú Panelesassert.doesNotMatch(html,/plantillas|cerrará/);
});

test('El historial muestra autor y calendario, y no ofrece acciones de recuperacion',()=>{
 const entry={id:'old',entityType:'activity',entityName:'Actividad',operation:'creación',at:'2027-12-01',undo:{allowed:true}};
 const old=historyContent([entry]);assert.match(old,/por —/);assert.match(old,/Calendarios: —/);assert.doesNotMatch(old,/data-undo-change|Deshacer/);
 const current=historyContent([{...entry,actorLabel:'Usuario actual',calendarNames:['Prueba <ISUR>']}]);assert.match(current,/por Usuario actual/);assert.match(current,/Prueba &lt;ISUR&gt;/);
 assert.equal(entry.actorLabel,undefined);
});

test('La selección exige un responsable del área, admite colaboradores de otras áreas y excluye al responsable',()=>{
 const area=seed.areas[0],responsible=seed.people.find(p=>p.areaId===area.id),other=seed.people.find(p=>p.areaId!==area.id),base={responsibleAreaId:area.id,collaboratorAreaIds:[],responsiblePersonId:responsible.id,collaboratorPersonIds:[]};
 assert.equal(validatePeopleSelection(base,seed,{required:true}),true);assert.throws(()=>validatePeopleSelection({...base,responsiblePersonId:''},seed,{required:true}),/Elige un responsable/);
 assert.throws(()=>validatePeopleSelection({...base,responsiblePersonId:other.id},seed,{required:true}),/área responsable/);
 assert.equal(validatePeopleSelection({...base,collaboratorPersonIds:[other.id]},seed,{required:true}),true);
 for(const ids of [[responsible.id],[other.id,other.id],['inexistente']])assert.throws(()=>validatePeopleSelection({...base,collaboratorPersonIds:ids},seed),/colaboradores/);
 assert.ok(peopleSummary({...base,collaboratorPersonIds:[other.id]},seed).includes(responsible.name));
 assert.equal(peopleSummary({...base,collaboratorPersonIds:[other.id]},seed),'Responsable: '+responsible.name+' · 1 colaborador');
 assert.ok(peopleSummary(base,seed,{full:true}).includes(responsible.name));
 assert.equal(validatePeopleSelection({responsibleAreaId:area.id,collaboratorAreaIds:[]},seed),true,'Las actividades heredadas se pueden consultar sin asignar personas');
});

async function fixture(){
 const db=new Map(),storage={getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)};
 const repository=createLocalPlanningRepository({storage,key:'r8-test'}),store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});let id=0;
 const service=createPlanningService({store,repository,idFactory:()=>`r8-${++id}`});await service.initialize();
 return {service,db,store,planning:()=>store.getState().planning};
}

test('Guardar desde el formulario exige responsable, persiste personas y autor sin cambiar las demas actividades',async()=>{
 const f=await fixture(),p=f.planning(),area=p.areas[0],responsible=p.people.find(person=>person.areaId===area.id),collaborator=p.people.find(person=>person.areaId!==area.id),calendar=p.calendars[0];
 const draft={title:'Actividad con personas R8',category:'clases',start:'2027-06-15',end:'2027-06-15',audience:'public',responsibilityType:'area',responsibleAreaId:area.id,collaboratorAreaIds:[],calendarIds:[calendar.id]};
 const before=f.db.get('r8-test');await assert.rejects(f.service.saveActivity(draft,{acceptHolidays:true,requireResponsible:true}),/Elige un responsable/);assert.equal(f.db.get('r8-test'),before);assert.equal(f.planning(),p);
 await f.service.saveActivity({...draft,responsiblePersonId:responsible.id,collaboratorPersonIds:[collaborator.id]},{acceptHolidays:true,requireResponsible:true});
 const saved=f.planning().activities.at(-1),entry=f.service.getHistory()[0];assert.equal(saved.responsiblePersonId,responsible.id);assert.deepEqual(saved.collaboratorPersonIds,[collaborator.id]);assert.equal(entry.actorLabel,'Administrador general');assert.deepEqual(entry.calendarNames,[calendar.name]);assert.ok(entry.changes.responsiblePersonId);
 assert.deepEqual(f.planning().activities.slice(0,-1),p.activities);assert.equal(JSON.parse(f.db.get('r8-test')).activities.at(-1).responsiblePersonId,responsible.id);
 await f.service.refresh();assert.equal(f.planning().activities.at(-1).responsiblePersonId,responsible.id);
 assert.equal(f.service.undoChange,undefined);assert.deepEqual(f.planning().activities.slice(0,-1),p.activities);assert.equal(f.service.getHistory()[0].actorLabel,'Administrador general');
});

test('R22: editar/reprogramar una actividad importada conserva su responsable asignado',async()=>{
 const f=await fixture(),old=f.planning().activities.find(a=>a.category!=='sin_clasificar');
 await f.service.saveActivity({...old,title:'Edición R22'},{acceptHolidays:true});
 assert.equal(f.planning().activities.find(a=>a.id===old.id).responsiblePersonId,old.responsiblePersonId);
 await f.service.moveActivity(old.id,old.start,{acceptHolidays:true});assert.equal(f.planning().activities.find(a=>a.id===old.id).responsiblePersonId,old.responsiblePersonId);
});
