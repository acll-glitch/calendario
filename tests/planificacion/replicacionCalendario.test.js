import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {replicationDefaults,replicationPreview,filterReplicaRows} from '../../src/planning/calendarReplication.js';
import {canViewActivity,canViewCalendar} from '../../src/planning/access.js';
import {historyFilters,historyContent} from '../../src/planning/historyPanel.js';
const sourceId='ing-marzo-2027';
async function fixture(){
 const db=new Map();let count=0,fail=false;
 const storage={getItem:k=>db.get(k)??null,setItem:(k,v)=>{if(fail)throw Error('Cuota llena');db.set(k,v);}};
 const repository=createLocalPlanningRepository({storage,key:'replication-test'});
 const store=createStore(planningReducer,{...planningInitialState,ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});
 const service=createPlanningService({store,repository,idFactory:()=>`replica-${++count}`});await service.initialize();
 return {service,store,repository,get:()=>store.getState().planning,fail:()=>fail=true};
}
test('Replicar Admisión conserva origen y crea actividades independientes en borrador',async()=>{
 const f=await fixture(),before=structuredClone(f.get()),source=before.calendars.find(c=>c.id===sourceId),data=replicationDefaults(source),preview=replicationPreview(before,sourceId,data);
 const next=await f.service.replicateCalendar(sourceId,{...data,copyCategories:true,copyPeople:false,copyDependencies:true});
 const calendar=next.calendars.at(-1),copied=next.activities.filter(a=>a.calendarIds?.includes(calendar.id));
 assert.equal(calendar.name,'Ingresantes marzo 2028');assert.equal(calendar.status,'borrador');assert.equal(calendar.end,preview.end);assert.equal(preview.offset,Math.round((Date.parse(data.start)-Date.parse(source.start))/86400000));assert.equal(copied.length,preview.dates.length);assert.ok(copied.length>0);
 assert.deepEqual(next.activities.slice(0,before.activities.length),before.activities);
 assert.deepEqual(next.calendars.slice(0,-1),before.calendars);
 for(let i=0;i<copied.length;i++){const a=copied[i],p=preview.dates[i];assert.notEqual(a.id,p.activity.id);assert.deepEqual(a.calendarIds,[calendar.id]);assert.equal(a.start,p.start);assert.equal(a.end,p.end);assert.equal(a.responsibleAreaId,p.activity.responsibleAreaId);assert.deepEqual(a.collaboratorAreaIds,p.activity.collaboratorAreaIds);assert.equal(a.responsiblePersonId,p.activity.responsiblePersonId);assert.ok(a.predecessorIds.every(id=>copied.some(c=>c.id===id)));assert.equal(canViewActivity(a,next,'alumno'),false);}
 assert.equal(canViewCalendar(calendar,'alumno'),false);
 assert.deepEqual((await f.repository.load()).activities,next.activities);
 const history=f.service.getHistory(null,{calendarId:calendar.id});assert.equal(history.length,copied.length+1);assert.ok(history.every(e=>e.operationId===history[0].operationId));
 const replica=f.service.getHistory(null,{calendarId:calendar.id,operation:'replicación'});assert.equal(replica.length,1);assert.match(historyContent(replica),/Origen de réplica: Ingresantes marzo 2027/);assert.match(historyFilters(next,{calendarId:calendar.id}),/Ingresantes marzo 2028/);
 assert.equal(f.service.getHistory(null,{calendarId:sourceId}).length,0);
 await f.service.publishCalendar(calendar.id,'academic');assert.equal(f.service.getHistory(null,{calendarId:calendar.id,operation:'publicación'}).length,1);
});
test('La réplica valida intervalo, coincidencias, permisos y persistencia sin cambios parciales',async()=>{
 const f=await fixture(),before=f.get(),c=before.calendars.find(c=>c.id===sourceId),data=replicationDefaults(c);
 await assert.rejects(f.service.replicateCalendar(sourceId,{...data,start:c.start}),/mismo nombre y fechas/);assert.equal(f.get(),before);
 await assert.rejects(f.service.replicateCalendar(sourceId,{...data,start:'2027-02-30'}),/Fecha inválida/);assert.equal(f.get(),before);
 f.store.dispatch(planningActions.ui({role:'alumno'}));await assert.rejects(f.service.replicateCalendar(sourceId,data),/consulta/);assert.throws(()=>f.service.getHistory(null,{calendarId:sourceId}),/consulta/);
 f.store.dispatch(planningActions.ui({role:'administrativo'}));f.fail();await assert.rejects(f.service.replicateCalendar(sourceId,data),/Cuota llena/);assert.equal(f.get(),before);
});
test('El historial por calendario incluye relaciones anteriores y posteriores',async()=>{
 const f=await fixture(),p=f.get(),a=p.activities.find(a=>a.calendarIds?.includes(sourceId));
 const other=p.calendars.find(c=>c.id!==sourceId);
 await f.service.saveActivity({...a,calendarIds:[other.id]},{acceptHolidays:true});
 assert.equal(f.service.getHistory(null,{calendarId:sourceId}).length,1);assert.equal(f.service.getHistory(null,{calendarId:other.id}).length,1);
 // Ronda 20: se quitó "Año del calendario"; el año se elige en el filtro de tiempo de la barra.
});
test('Las dependencias internas de una réplica apuntan a las nuevas actividades, nunca al origen',async()=>{
 const f=await fixture(),s=f.service;
 await s.createCalendar({name:'Ensayo 2030',group:'Regulares',type:'academic',start:'2030-01-01',end:'2030-12-31'});
 const source=f.get().calendars.at(-1),base={category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[],calendarIds:[source.id]};
 await s.saveActivity({...base,title:'Ensayo origen A',start:'2030-02-01',end:'2030-02-02'},{acceptHolidays:true});const a=f.get().activities.at(-1);
 await s.saveActivity({...base,title:'Ensayo origen B',start:'2030-02-03',end:'2030-02-04',predecessorIds:[a.id]},{acceptHolidays:true});
 const next=await s.replicateCalendar(source.id,{...replicationDefaults(source),copyCategories:false,copyDependencies:true});const c=next.calendars.at(-1),copies=next.activities.filter(a=>a.calendarIds?.includes(c.id));
 assert.equal(copies.length,2);assert.ok(copies.every(a=>a.category===null));assert.deepEqual(copies[1].predecessorIds,[copies[0].id]);assert.notEqual(copies[0].id,a.id);
});

test('El intervalo se calcula con las actividades vinculadas, incluso fuera del rango original, sin arrastrar las ajenas',async()=>{
 const f=await fixture(),s=f.service;
 await s.createCalendar({name:'Origen 2032',group:'Regulares',type:'academic',start:'2032-03-01',end:'2032-03-31'});
 const source=f.get().calendars.at(-1),base={category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[]};
 await s.saveActivity({...base,title:'Antes del intervalo',start:'2032-02-28',end:'2032-03-02',calendarIds:[source.id]},{acceptHolidays:true});
 await s.saveActivity({...base,title:'Después del intervalo',start:'2032-04-02',end:'2032-04-05',calendarIds:[source.id]},{acceptHolidays:true});
 await s.saveActivity({...base,title:'Ajena en las mismas fechas',start:'2032-03-01',end:'2032-03-02',calendarIds:[]},{acceptHolidays:true});
 const preview=replicationPreview(f.get(),source.id,{start:'2033-01-01'});
 assert.deepEqual(preview.dates.map(d=>d.activity.title),['Antes del intervalo','Después del intervalo']);
 assert.equal(preview.dates[0].start,'2032-12-30');assert.equal(preview.end,'2033-02-05');
 const next=await s.replicateCalendar(source.id,{name:'Origen 2033',start:'2033-01-01',end:'1900-01-01'});assert.equal(next.calendars.at(-1).end,preview.end);
 await assert.rejects(s.replicateCalendar(source.id,{name:'  ORÍGEN   2033 ',start:'2034-01-01'}),/Ya existe un calendario/);
});

test('Replicar un calendario vacío produce un calendario de un día',async()=>{
 const f=await fixture();await f.service.createCalendar({name:'Vacío 2030',group:'Regulares',type:'academic',start:'2030-01-01',end:'2030-12-31'});
 const source=f.get().calendars.at(-1),next=await f.service.replicateCalendar(source.id,{name:'Vacío 2031',start:'2031-02-03',confirmEmpty:true});assert.equal(next.calendars.at(-1).end,'2031-02-03');assert.deepEqual(next.calendars.at(-1).activityIds,[]);
});

test('Descartar actividades recalcula el intervalo, copia solo seleccionadas y elimina dependencias a descartadas',async()=>{
 const f=await fixture(),s=f.service;
 await s.createCalendar({name:'Selección 2030',group:'Regulares',type:'academic',start:'2030-01-01',end:'2030-12-31'});
 const source=f.get().calendars.at(-1),base={category:'clases',audience:'public',responsibilityType:'area',responsibleAreaId:'demo-docencia',responsiblePersonId:'persona-'+'demo-docencia'+'-A',collaboratorAreaIds:[],calendarIds:[source.id]};
 await s.saveActivity({...base,title:'Primera selección',start:'2030-02-01',end:'2030-02-02'},{acceptHolidays:true});const a=f.get().activities.at(-1);
 await s.saveActivity({...base,title:'Segunda selección',start:'2030-02-05',end:'2030-02-07',predecessorIds:[a.id]},{acceptHolidays:true});const b=f.get().activities.at(-1);
 await s.saveActivity({...base,title:'Tercera selección',start:'2030-02-12',end:'2030-02-14'},{acceptHolidays:true});const c=f.get().activities.at(-1);
 const data={name:'Selección 2031',start:'2031-03-01',excludedActivityIds:[a.id,c.id],copyDependencies:true};
 const preview=replicationPreview(f.get(),source.id,data);
 assert.equal(preview.candidatesDates.length,3);assert.equal(preview.dates.length,1);assert.equal(preview.dates[0].activity.id,b.id);assert.equal(preview.end,'2031-04-07');assert.equal(preview.external,1);
 const next=await s.replicateCalendar(source.id,data),copy=next.activities.at(-1),calendar=next.calendars.at(-1);
 assert.equal(copy.title,b.title);assert.equal(copy.start,'2031-04-05');assert.equal(copy.end,preview.end);assert.deepEqual(copy.predecessorIds,[]);assert.deepEqual(calendar.activityIds,[copy.id]);
 assert.deepEqual(next.activities.find(x=>x.id===b.id).predecessorIds,[a.id]);
});
test('Las actividades excluidas no bloquean la réplica por duplicidad y se puede replicar sin actividades',async()=>{
 const f=await fixture(),source=f.get().calendars.find(c=>c.id===sourceId),preview=replicationPreview(f.get(),sourceId,replicationDefaults(source));
 const data={name:'Admisión sin actividades',start:preview.dates[0].activity.start,excludedActivityIds:preview.dates.map(d=>d.activity.id)};
 const empty=replicationPreview(f.get(),sourceId,data);assert.equal(empty.dates.length,0);assert.equal(empty.conflicts.length,0);assert.equal(empty.end,data.start);
 const next=await f.service.replicateCalendar(sourceId,{...data,confirmEmpty:true});assert.deepEqual(next.calendars.at(-1).activityIds,[]);assert.equal(next.calendars.at(-1).end,data.start);
});

test('Buscar actividades ignora mayúsculas y tildes sin cambiar su selección',()=>{
 const rows=[{dataset:{replicaName:'Matrícula regular'},hidden:false,checked:true},{dataset:{replicaName:'Examen final'},hidden:false,checked:false}],empty={hidden:true};
 const box={querySelectorAll:()=>rows,querySelector:()=>empty};
 filterReplicaRows(box,'MATRICULA');assert.deepEqual(rows.map(r=>r.hidden),[false,true]);assert.deepEqual(rows.map(r=>r.checked),[true,false]);
 filterReplicaRows(box,'no existe');assert.equal(empty.hidden,false);
 filterReplicaRows(box,'');assert.deepEqual(rows.map(r=>r.hidden),[false,false]);assert.equal(empty.hidden,true);
});
