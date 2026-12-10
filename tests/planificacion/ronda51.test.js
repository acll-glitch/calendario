import test from 'node:test';
import assert from 'node:assert/strict';
import {createStore} from '../../src/core/createStore.js';
import {createReferencePlanning} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {createPlanningService} from '../../src/planning/service.js';
import {almanacListMarkup,almanacFormContent} from '../../src/planning/almanacViews.js';
import {holidayUpdateImpact} from '../../src/planning/reschedule.js';
async function fixture(){
 const p=createReferencePlanning(),a={...p.activities[0],id:'a',title:'Actividad',start:'2030-06-08',end:'2030-06-12',calendarIds:[],parentId:null,predecessorIds:[],activityNumber:1};
 const seed={...p,activities:[a],almanaque:[],history:[],meta:{...p.meta,nextActivityNumber:2}};
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...planningInitialState.ui,role:'administrativo'}});
 let n=0,saves=0,fail=false;const service=createPlanningService({store,seed:()=>seed,repository:{load:async()=>null,save:async()=>{if(fail)throw Error('Fallo de guardado');saves++;}},idFactory:()=>`r51-${++n}`});await service.initialize();
 return {service,store,get:()=>service.getPlanning(),saves:()=>saves,fail:()=>{fail=true;}};
}
const data=(patch={})=>({nombre:'Descanso',tipo:'feriado',recurrencia:'ninguna',desde:'2030-06-01',hasta:'2030-06-01',...patch});
async function add(f,d){await f.service.addHoliday(d);return f.get().almanaque.at(-1).id;}
async function rejected(f,run,match){const before=f.get(),saves=f.saves();await assert.rejects(run,match);assert.equal(f.get(),before);assert.equal(f.saves(),saves);}
test('R51: editar feriado fijo conserva id y registra una sola ED con antes, después y autor',async()=>{
 const f=await fixture(),d=data({recurrencia:'fija',desde:'06-01',hasta:'06-01'}),id=await add(f,d),before=structuredClone(f.get().almanaque[0]),count=f.get().history.length;
 await f.service.updateHoliday(id,{...d,nombre:'Celebración',desde:'06-02',hasta:'06-03'});
 assert.equal(f.get().almanaque.length,1);assert.equal(f.get().almanaque[0].id,id);assert.equal(f.get().history.length,count+1);
 const h=f.get().history.at(-1);assert.equal(h.operation,'ED');assert.equal(h.actorId,'admin-general');assert.deepEqual(h.before,before);assert.deepEqual(h.after,f.get().almanaque[0]);
});
test('R51: fecha variable edita solo el año elegido y el nombre',async()=>{
 const f=await fixture(),d=data({recurrencia:'variable'}),id=await add(f,d);await f.service.addHoliday({...d,id,desde:'2031-06-01',hasta:'2031-06-01'});
 await f.service.updateHoliday(id,{...d,nombre:'Nuevo nombre',desde:'2030-06-02',hasta:'2030-06-03'},{year:'2030'});
 assert.deepEqual(f.get().almanaque[0].fechas,[{desde:'2030-06-02',hasta:'2030-06-03'},{desde:'2031-06-01',hasta:'2031-06-01'}]);assert.equal(f.get().almanaque[0].nombre,'Nuevo nombre');
 await rejected(f,()=>f.service.updateHoliday(id,{...d,desde:'2031-07-01',hasta:'2031-07-01'},{year:2030}),/Ya hay una fecha/);
});
test('R51: suspensión sobre días nuevos pide decisión y reprograma de forma atómica',async()=>{
 const f=await fixture(),d=data({tipo:'suspension'}),id=await add(f,d),next={...d,desde:'2030-06-10',hasta:'2030-06-11'};
 await rejected(f,()=>f.service.updateHoliday(id,next),e=>e.code==='pause-decisions'&&e.impact.affected[0].id==='a');
 const writes=f.saves();await f.service.updateHoliday(id,next,{mode:'reschedule',selectedIds:['a']});
 assert.equal(f.saves(),writes+1);assert.equal(f.get().activities[0].end,'2030-06-14');assert.equal(f.get().history.filter(h=>h.entityType==='almanac'&&h.operation==='ED').length,1);
 assert.ok(f.get().history.some(h=>h.entityType==='activity'&&h.summary.includes('Suspensión')));
});
test('R51: suspensión permite seguir sin cambios y no vuelve a mover días previos',async()=>{
 const f=await fixture(),d=data({tipo:'suspension',desde:'2030-06-09',hasta:'2030-06-10'});await f.service.addHoliday(d,{mode:'skip'});const id=f.get().almanaque[0].id;
 const next={...d,hasta:'2030-06-11'},impact=holidayUpdateImpact(f.get(),id,next);
 assert.deepEqual(impact.ranges.map(r=>[r.start,r.end]),[['2030-06-11','2030-06-11']]);
 await f.service.updateHoliday(id,next,{mode:'reschedule',selectedIds:['a']});assert.equal(f.get().activities[0].end,'2030-06-13');
 await f.service.updateHoliday(id,{...d,nombre:'Renombrada'});assert.equal(f.get().activities[0].end,'2030-06-13');
});
test('R51: el feriado avisa solo por días incorporados y no mueve actividades',async()=>{
 const f=await fixture(),d=data(),id=await add(f,d),next={...d,desde:'2030-06-10',hasta:'2030-06-10'};
 await rejected(f,()=>f.service.updateHoliday(id,next),e=>e.code==='holiday-activities');
 await f.service.updateHoliday(id,next,{acceptActivities:true});await f.service.updateHoliday(id,{...next,nombre:'Otro nombre'});
 assert.equal(f.get().activities[0].end,'2030-06-12');
});
test('R51: 31 días solo para feriados, superposición de igual tipo rechazada',async()=>{
 const f=await fixture(),id=await add(f,data());
 await rejected(f,()=>f.service.updateHoliday(id,data({desde:'2030-01-01',hasta:'2030-02-01'})),/31 días/);
 await f.service.updateHoliday(id,data({tipo:'suspension',desde:'2030-01-01',hasta:'2030-02-01'}));
 await f.service.addHoliday(data({tipo:'suspension',desde:'2030-03-01',hasta:'2030-03-02'}));
 await rejected(f,()=>f.service.updateHoliday(id,data({tipo:'suspension',desde:'2030-03-02',hasta:'2030-03-03'})),/almanaque/);
});
test('R51: receso exige decisiones y conserva el registro al suspender o reprogramar',async()=>{
 for(const decision of ['retire','reschedule']){
  const f=await fixture(),d=data({tipo:'receso'}),id=await add(f,d),next={...d,desde:'2030-06-10',hasta:'2030-06-11'};
  await rejected(f,()=>f.service.updateHoliday(id,next),e=>e.code==='pause-decisions');
  await f.service.updateHoliday(id,next,{decisions:{a:decision}});assert.equal(f.get().almanaque[0].id,id);
  if(decision==='retire')assert.ok(f.get().activities[0].deletedAt);else assert.equal(f.get().activities[0].start,'2030-06-12');
 }
});
test('R51: fallo de persistencia o decisión incompleta no cambia base ni historial',async()=>{
 const f=await fixture(),id=await add(f,data({tipo:'receso'})),d=data({tipo:'receso',desde:'2030-06-10',hasta:'2030-06-11'});
 await rejected(f,()=>f.service.updateHoliday(id,d,{decisions:{}}),/Elige Suspender/);f.fail();
 await rejected(f,()=>f.service.updateHoliday(id,d,{decisions:{a:'reschedule'}}),/Fallo de guardado/);
});
test('R51: solo AD edita; consulta no ve Editar ni puede guardar',async()=>{
 const f=await fixture(),id=await add(f,data());
 assert.match(almanacListMarkup(f.get().almanaque,{editable:true}),/data-edit-holiday=/);
 assert.doesNotMatch(almanacListMarkup(f.get().almanaque,{editable:false}),/data-edit-holiday=|>Editar</);
 for(const currentUserId of ['director-academico','persona-demo-admision-A','docente-prueba']){
  f.store.dispatch(planningActions.ui({currentUserId}));await rejected(f,()=>f.service.updateHoliday(id,data()),/Administrador general|consulta/);
 }
});
test('R51: formulario fijo y variable precargados sin bloquear nombre ni recurrencia',()=>{
 const r={...data({recurrencia:'fija',desde:'07-06',hasta:'07-07'}),id:'fixed'},html=almanacFormContent([r],{updateId:r.id,year:2030});
 assert.match(html,/value="Descanso"/);assert.match(html,/value="07" selected/);assert.match(html,/value="06" selected/);assert.match(html,/value="fija" selected/);assert.doesNotMatch(html,/readonly|disabled/);
 const v={id:'v',nombre:'Variable',tipo:'suspension',recurrencia:'variable',fechas:[{desde:'2030-04-01',hasta:'2030-04-02'},{desde:'2031-04-11',hasta:'2031-04-12'}]};
 const variable=almanacFormContent([v],{updateId:'v',year:2031});assert.match(variable,/value="2031" selected/);assert.match(variable,/value="2031-04-11"/);assert.match(variable,/value="2031-04-12"/);
});
test('R51: cambiar tipo y recurrencia reemplaza el registro sin conservar campos del esquema anterior',async()=>{
 const f=await fixture(),id=await add(f,data({recurrencia:'variable'}));
 await f.service.updateHoliday(id,data({tipo:'suspension',recurrencia:'fija',desde:'05-01',hasta:'05-02'}));
 const r=f.get().almanaque[0];assert.equal(r.id,id);assert.equal(r.tipo,'suspension');assert.equal(r.recurrencia,'fija');assert.equal(r.fechas,undefined);
 await f.service.updateHoliday(id,data({tipo:'receso',recurrencia:'variable',desde:'2030-05-01',hasta:'2030-05-02'}));
 assert.equal(f.get().almanaque.length,1);assert.equal(f.get().almanaque[0].desde,undefined);assert.equal(f.get().almanaque[0].id,id);
});
test('R51: ampliar una pausa anual fija incorpora solo la diferencia en cada año con actividades',()=>{
 const a={id:'a',title:'Actividad',start:'2030-06-08',end:'2030-06-12'},b={...a,id:'b',start:'2031-06-08',end:'2031-06-12'};
 const before={id:'p',...data({tipo:'suspension',recurrencia:'fija',desde:'06-09',hasta:'06-10'})};
 const result=holidayUpdateImpact({activities:[a,b],almanaque:[before]},'p',{...before,hasta:'06-11',referenceYear:2030});
 assert.deepEqual(result.ranges.map(r=>[r.start,r.end]),[['2030-06-11','2030-06-11'],['2031-06-11','2031-06-11']]);
 assert.deepEqual(result.affected.map(a=>a.id),['a','b']);
});
