import test from 'node:test';
import assert from 'node:assert/strict';
import {createReferencePlanning,queryOptions,queryRange,visibleActivities} from '../../src/planning/domain.js';
import {timeQuery} from '../../src/planning/timeQuery.js';
import {planningInitialState} from '../../src/planning/state.js';
import {activityStatus,todayInLima} from '../../src/planning/activityStatus.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {studentCalendarControl,timeControls} from '../../src/planning/queryControls.js';
const base=createReferencePlanning();
const ui=patch=>({...planningInitialState.ui,role:'administrativo',...patch});
const model={...base,calendars:[{...base.calendars[0],id:'a',start:'2026-12-01',end:'2027-08-31'},{...base.calendars[0],id:'b',start:'2027-05-01',end:'2028-01-31'}],activities:[['dic','2026-12-15','a'],['ene','2027-01-15','a'],['may','2027-05-15','b'],['siguiente','2028-01-15','b']].map(([id,date,calendar])=>({...base.activities[0],id,start:date,end:date,calendarIds:[calendar]}))};

test('Prioridad: fechas válidas, rango completo de calendarios y finalmente año',()=>{
 const s=ui({year:2026,calendarIds:['a']});
 assert.equal(queryOptions(s).scope,'calendar');assert.deepEqual(queryRange(model,queryOptions(s)),{start:'2026-12-01',end:'2027-08-31'});
 assert.deepEqual(visibleActivities(model,queryOptions(s)).map(a=>a.id),['dic','ene']);
 const dates={...s,dateFrom:'2027-01-01',dateTo:'2027-01-31'};
 assert.equal(queryOptions(dates).scope,'dates');assert.deepEqual(visibleActivities(model,queryOptions(dates)).map(a=>a.id),['ene']);
 const both={...s,calendarIds:['a','b']};assert.deepEqual(queryRange(model,queryOptions(both)),{start:'2026-12-01',end:'2028-01-31'});assert.equal(visibleActivities(model,queryOptions(both)).length,4);
 assert.deepEqual(queryRange(model,queryOptions({...s,calendarIds:[]})),{start:'2026-01-01',end:'2026-12-31'});
 assert.deepEqual(timeQuery({...s,dateFrom:'2027-08-31',dateTo:'2027-01-01'}),{scope:'calendar',valid:false,hasDates:true,error:true});
 assert.match(timeControls(model,s),/Usando calendarios/);assert.match(timeControls(model,dates),/Usando fechas/);
});

test('El semáforo incluye ambos extremos y usa el día de Lima en el cambio de fecha UTC',()=>{
 const activity={start:'2027-05-14',end:'2027-05-15'};
 assert.deepEqual(activityStatus(activity,'2027-05-13'),{label:'Pendiente',className:'text-bg-success'});
 for(const day of ['2027-05-14','2027-05-15'])assert.deepEqual(activityStatus(activity,day),{label:'En curso',className:'text-bg-warning'});
 assert.deepEqual(activityStatus(activity,'2027-05-16'),{label:'Vencida',className:'text-bg-danger'});
 assert.equal(todayInLima(new Date('2027-05-14T04:59:59Z')),'2027-05-13');assert.equal(todayInLima(new Date('2027-05-14T05:00:00Z')),'2027-05-14');
});

test('Institucional encabeza el árbol alineado y Mi calendario es una sección exclusiva del alumno',()=>{
 const tree=organizationTree(base,ui());assert.ok(tree.indexOf('data-organization-area')<tree.indexOf('data-organization-toggle'));assert.match(tree,/planning-tree-spacer/);
 const student=studentCalendarControl(ui({role:'alumno',onlyFavorites:true}),1);assert.match(student,/bi-star-fill[\s\S]*Mi calendario/);assert.match(student,/role="switch"[\s\S]*checked/);
 assert.equal(studentCalendarControl(ui()),'');
});
