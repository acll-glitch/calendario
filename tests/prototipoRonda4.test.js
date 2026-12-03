import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createReferencePlanning} from '../src/planning/domain.js';
import {canViewCalendar} from '../src/planning/access.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../src/planning/repository.js';
import {createPlanningService} from '../src/planning/service.js';
import {planningInitialState,planningActions,planningReducer} from '../src/planning/state.js';
import {createStore} from '../src/core/createStore.js';
import {historyAction} from '../src/planning/history.js';

async function fixture(){
 const db=new Map([[PLANNING_STORAGE_KEY,JSON.stringify(createReferencePlanning())]]);let id=0;
 const repository=createLocalPlanningRepository({storage:{getItem:key=>db.get(key)??null,setItem:(key,value)=>db.set(key,value)}});
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`r4-${++id}`,now:()=>'2027-12-01T12:00:00Z'});await service.initialize();
 return {store,service,repository,get:()=>service.getPlanning()};
}
const draft={name:'R4',group:'Especiales',type:'academic',start:'2027-01-01',end:'2027-12-31'};

test('Borrador → "¿Para quién es?" → Publicado: la elección es la visibilidad, en un solo cambio auditado',async()=>{
 for(const [type,others] of [['administrative',false],['academic',true]]){
  const f=await fixture();await f.service.saveCalendar({...draft,name:'R4 '+type});const before=structuredClone(f.get().calendars.at(-1));
  assert.equal(before.status,'borrador');for(const role of ['alumno','publico'])assert.equal(canViewCalendar(before,role),false);
  await f.service.publishCalendar(before.id,type);const after=f.get().calendars.find(c=>c.id===before.id),entry=f.get().history.at(-1);
  assert.deepEqual([after.status,after.type],['publicado',type]);assert.equal(entry.operation,'publicación');assert.deepEqual(entry.before,before);
  for(const role of ['alumno','publico'])assert.equal(canViewCalendar(after,role),others);
  assert.deepEqual(entry.after,after);assert.equal(f.service.undoChange,undefined);
 }
});
test('Publicar sin elegir conserva la visibilidad y una elección inválida se rechaza sin cambios',async()=>{
 const f=await fixture();await f.service.saveCalendar({...draft,type:'administrative'});const id=f.get().calendars.at(-1).id,count=f.get().history.length;
 await assert.rejects(f.service.publishCalendar(id,'todos'),/para quién/);assert.equal(f.get().history.length,count);assert.equal(f.get().calendars.at(-1).status,'borrador');
 await f.service.publishCalendar(id);assert.equal(f.get().calendars.at(-1).type,'administrative');
});
test('Volver a Borrador oculta el calendario a alumnos y público, queda en Historial sin acciones de recuperacion',async()=>{
 const f=await fixture();const published=f.get().calendars.find(c=>c.type==='academic');assert.equal(canViewCalendar(published,'alumno'),true);
 await f.service.unpublishCalendar(published.id);const after=f.get().calendars.find(c=>c.id===published.id),entry=f.get().history.at(-1);
 assert.deepEqual([after.status,after.type],['borrador','academic']);for(const role of ['alumno','publico'])assert.equal(canViewCalendar(after,role),false);
 assert.equal(entry.operation,'vuelta a borrador');assert.equal(historyAction(entry),'Paso a borrador');
 await assert.rejects(f.service.unpublishCalendar(published.id),/ya está en borrador/);
 assert.deepEqual(entry.before,published);assert.equal((await f.repository.load()).calendars.find(c=>c.id===published.id).status,'borrador');
 for(const role of ['alumno','publico']){f.store.dispatch(planningActions.ui({role}));await assert.rejects(f.service.unpublishCalendar(published.id),/consulta/);}
});
test('Los calendarios existentes conservan su visibilidad (Ingresantes marzo 2027 queda para todos desde R22)',()=>{
 const admission=createReferencePlanning().calendars.find(c=>/Ingresantes marzo 2027/.test(c.name));assert.equal(admission.type,'academic');
});
test('Maquetado ronda 4: Tiempo sin título ni Mes; ＋ Nuevo y Paneles antes que los roles',()=>{
 for(const name of ['administracion','publico']){
  const page=readFileSync(new URL(`../${name}.html`,import.meta.url),'utf8');
  const tiempo=page.slice(page.indexOf('data-time-menu'),page.indexOf('data-time-accept'));
  assert.doesNotMatch(tiempo,/<h2|data-focus-month|Rango de fechas<\//);assert.match(tiempo,/data-range-from/);assert.match(tiempo,/data-range-clear/);
  const barStart=page.indexOf('<nav class="planning-studio-bar'),bar=page.slice(barStart,page.indexOf('</nav>',barStart));
  const order=['data-time-toggle','data-studio-new','data-studio-panels','data-planning-view="year"'] /* ronda 15: Nuevo a la izquierda de Paneles */.map(m=>bar.indexOf(m));
  assert.ok(order.every((p,i)=>p>0&&(i===0||p>order[i-1])),order.join());
 }
 const app=readFileSync(new URL('../src/planning/app.js',import.meta.url),'utf8');
 assert.match(app,/name="status" required data-calendar-status/);assert.doesNotMatch(app,/Se crea como borrador|<span>Visibilidad<\/span><select name="type"/);
});
