import test from 'node:test';import assert from 'node:assert/strict';
import {createPlanningService} from '../../src/planning/service.js';import {createStore} from '../../src/core/createStore.js';import {planningReducer,planningInitialState,planningActions} from '../../src/planning/state.js';
import {currentUser} from '../../src/planning/users.js';import {visibleCalendars,draftHiddenFrom} from '../../src/planning/access.js';import {canManageCalendar,canDraftCalendar} from '../../src/planning/permissions.js';
import {calendarGroups} from '../../src/planning/calendarSelection.js';import {catalogMarkup} from '../../src/planning/activityCatalog.js';import {trashRowsMarkup} from '../../src/planning/calendarTrashView.js';
// R49 (10/12/2026): borradores privados: solo el autor y el Administrador general; los institucionales, solo el AD.
const AD='admin-general',EA='persona-demo-admision-A',EB='persona-demo-admision-B',ED='director-academico';
const data=(name,extra={})=>({name,group:'Áreas',type:'academic',start:'2027-01-01',end:'2027-12-31',...extra});
async function fixture(id){let n=0;const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',currentUserId:id}}),service=createPlanningService({store,repository:{load:async()=>null,save:async()=>{}},idFactory:()=>`r49-${++n}`});await service.initialize();return {service,get:()=>store.getState().planning,switch:u=>store.dispatch(planningActions.ui({currentUserId:u}))};}
const sees=(p,id,c)=>visibleCalendars(p,'administrativo',currentUser(p,id)).some(x=>x.id===c.id);
test('R49: el borrador de Diego lo ven él y el AD; ni su compañera ni el director',async()=>{const f=await fixture(EA);await f.service.saveCalendar(data('Borrador de Diego'));const p=f.get(),c=p.calendars.at(-1);assert.equal(c.status,'borrador');
 for(const [id,ok] of [[EA,true],[AD,true],[EB,false],[ED,false]]){assert.equal(sees(p,id,c),ok,id);assert.equal(canManageCalendar(p,currentUser(p,id),c),ok,id);}
 const groups=calendarGroups(p,'administrativo','',currentUser(p,EB)).flatMap(g=>g.calendars.map(x=>x.id));assert.ok(!groups.includes(c.id));
 assert.doesNotMatch(catalogMarkup(p,{user:currentUser(p,EB)}),/Borrador de Diego/);assert.match(catalogMarkup(p,{user:currentUser(p,EA)}),/Borrador de Diego/);
 f.switch(EB);await assert.rejects(()=>f.service.saveCalendar({...c,name:'Otro'}),/administrar/);
 f.switch(EA);await f.service.publishCalendar(c.id);const q=f.get();for(const id of [EB,ED,AD])assert.ok(sees(q,id,c),id);assert.ok(canManageCalendar(q,currentUser(q,EB),q.calendars.find(x=>x.id===c.id)));});
test('R49: borrador institucional, solo el AD',async()=>{const f=await fixture(AD);await f.service.saveCalendar(data('Institucional en borrador',{areaId:null}));const p=f.get(),c=p.calendars.at(-1);assert.equal(c.areaId??null,null);
 assert.ok(sees(p,AD,c));for(const id of [EA,EB,ED])assert.ok(!sees(p,id,c),id);
 await f.service.publishCalendar(c.id);const q=f.get();for(const id of [EA,ED])assert.ok(sees(q,id,c),id);});
test('R49: un borrador del AD con área no lo ve el área',async()=>{const f=await fixture(AD);await f.service.saveCalendar(data('Del AD para Admisión',{areaId:'demo-admision'}));const p=f.get(),c=p.calendars.at(-1);for(const id of [EA,EB,ED])assert.ok(!sees(p,id,c),id);assert.ok(draftHiddenFrom(c,currentUser(p,EA)));});
test('R49: pasar a borrador, solo el autor o el AD',async()=>{const f=await fixture(EA);await f.service.saveCalendar(data('Publicado de Diego'));const id=f.get().calendars.at(-1).id;await f.service.publishCalendar(id);const c=()=>f.get().calendars.find(x=>x.id===id);
 assert.ok(!canDraftCalendar(currentUser(f.get(),EB),c()));assert.ok(canDraftCalendar(currentUser(f.get(),EA),c()));assert.ok(canDraftCalendar(currentUser(f.get(),AD),c()));
 f.switch(EB);await assert.rejects(()=>f.service.unpublishCalendar(id),/autor/);assert.equal(c().status,'publicado');
 f.switch(EA);await f.service.unpublishCalendar(id);assert.equal(c().status,'borrador');});
test('R49: nombre repetido solo contra lo visible y se revisa al publicar',async()=>{const f=await fixture(EA);await f.service.saveCalendar(data('Mismo nombre'));f.switch(EB);await f.service.saveCalendar(data('Mismo nombre'));const mine=f.get().calendars.at(-1);
 f.switch(EA);await f.service.publishCalendar(f.get().calendars.find(c=>c.name==='Mismo nombre'&&c.authorId===EA).id);
 f.switch(EB);await assert.rejects(()=>f.service.publishCalendar(mine.id),/nombre/);});
test('R49: la papelera no muestra borradores ajenos y las actividades se conservan',async()=>{const f=await fixture(EA);await f.service.saveCalendar(data('Retirado de Diego'));const c=f.get().calendars.at(-1),acts=f.get().activities.length;await f.service.deleteCalendar(c.id);const p=f.get();
 assert.match(trashRowsMarkup(p,'',currentUser(p,EA)),/Retirado de Diego/);assert.doesNotMatch(trashRowsMarkup(p,'',currentUser(p,EB)),/Retirado de Diego/);assert.match(trashRowsMarkup(p,'',currentUser(p,AD)),/Retirado de Diego/);assert.equal(p.activities.length,acts);});
