import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createReferencePlanning,visibleActivities,queryOptions} from '../../src/planning/domain.js';
import {planningInitialState,planningReducer,planningActions} from '../../src/planning/state.js';
import {timeQuery} from '../../src/planning/timeQuery.js';
import {appliedTimePatch} from '../../src/planning/timeSelection.js';
import {changedTimeSelection,timeRangeLabel,readTimeRange} from '../../src/planning/timeDropdown.js';
import {selectedCalendars} from '../../src/planning/calendarSelection.js';
import {prepareDemoAssignments} from '../../src/planning/demoAssignments.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {activityTileSummaries} from '../../src/planning/activityTiles.js';
import {replicationDefaults,replicationPreview} from '../../src/planning/calendarReplication.js';
import {historyFilters} from '../../src/planning/historyPanel.js';
const read=file=>readFile(new URL('../../'+file,import.meta.url),'utf8');
for(const role of ['administrativo','publico','alumno'])test(`R21 tiempo: año/rango reemplazan calendario y contexto para ${role}`,()=>{
 const p=createReferencePlanning(),c={...p.calendars[0],id:'c1',status:'publicado',type:'academic',start:'2026-06-01',end:'2026-06-30'};p.calendars=[c,{...c,id:'c2'}];
 p.activities=[{...p.activities[0],id:'a1',audience:'public',start:'2026-06-10',end:'2026-06-10',calendarIds:['c1']},{...p.activities[1],id:'a2',audience:'public',start:'2026-06-11',end:'2026-06-11',calendarIds:['c2']}];
 const state={...structuredClone(planningInitialState),planning:p,ui:{...structuredClone(planningInitialState.ui),role,calendarIds:['c1']}};
 assert.equal(visibleActivities(p,queryOptions(state.ui)).length,1);
 for(const selection of [{year:2026},{dateFrom:'2026-06-01',dateTo:'2026-06-30'}]){
  const next=planningReducer(state,planningActions.ui(appliedTimePatch(selection)));
  assert.deepEqual(next.ui.calendarIds,[]);assert.deepEqual(selectedCalendars(p,next.ui),[]);assert.equal(visibleActivities(p,queryOptions(next.ui)).length,2);assert.equal(timeQuery(next.ui).scope,selection.year?'year':'dates');
 }
 const cleared=planningReducer(state,planningActions.ui(appliedTimePatch({dateFrom:'',dateTo:''})));assert.equal(timeQuery(cleared.ui).scope,'year');assert.equal(timeRangeLabel('','',cleared.ui.year),'2026');
 const selected=planningReducer(cleared,planningActions.ui({calendarIds:['c1'],dateFrom:'',dateTo:''}));assert.equal(timeQuery(selected.ui).scope,'calendar');
});
test('R21 tiempo: aceptar sin cambios no aplica; cambiar pestaña o limpiar fechas sí aplica',()=>{
 const opened={tab:'range',year:2026,from:'2026-03-23',to:'2026-07-31'};
 assert.equal(changedTimeSelection(opened,{...opened}),false);
 assert.equal(changedTimeSelection(opened,{tab:'year',year:2026}),true);
 assert.equal(changedTimeSelection(opened,{tab:'range',from:'',to:''}),true);
 assert.equal(changedTimeSelection(opened,{...opened,to:'2026-08-01'}),true);
 assert.equal(changedTimeSelection({tab:'year',year:2026},{tab:'year',year:2026}),false);
 assert.deepEqual(readTimeRange('',''),['','']);
});
test('R21 mosaicos: concordancia, partes ausentes y responsable incompleto',()=>{
 const p={areas:[{id:'a',name:'Matrícula'}],people:[{id:'p',name:'Persona A'}],calendars:[],activities:[]},base={calendarIds:[],predecessorIds:[]};
 for(const [areas,people,text] of [[1,2,'1 área · 2 personas'],[2,1,'2 áreas · 1 persona'],[1,0,'1 área'],[0,1,'1 persona'],[0,0,'Ninguno']])assert.equal(activityTileSummaries({...base,collaboratorAreaIds:Array(areas).fill('a'),collaboratorPersonIds:Array(people).fill('p')},p).collaborators.summary,text);
 assert.equal(activityTileSummaries(base,p).areas.summary,'Elige área y persona');assert.equal(activityTileSummaries({...base,responsibleAreaId:'a'},p).areas.summary,'Matrícula · falta persona');assert.equal(activityTileSummaries({...base,responsibleAreaId:'a',responsiblePersonId:'p'},p).areas.summary,'Matrícula · Persona A');
});
function legacy(){const p=createReferencePlanning();delete p.meta.demoCategoryAssignmentsVersion;p.activities=p.activities.map(a=>({...a,responsibleAreaId:'area-institucional',responsiblePersonId:null,collaboratorPersonIds:[],collaboratorAreaIds:[]}));return p;}
test('R21 reparto: categorías, palabras de pago y colaboración en matrícula/bienvenida',()=>{
 const p=legacy(),base=p.activities[0],mapping={clases:'demo-docencia',evaluacion:'demo-evaluaciones',matricula:'demo-registro-academico',modificatoria:'demo-registro-academico',registro:'demo-registro-academico',pago:'demo-tesoreria',admision:'demo-admision',bienvenida:'demo-vida-estudiantil',feriado:'area-institucional',cierre:'area-institucional',inicio:'area-institucional',sin_clasificar:'area-institucional'};
 p.activities=Object.keys(mapping).map(category=>({...base,id:category,title:'Ejemplo',category}));
 const result=prepareDemoAssignments(p);for(const a of result.activities)assert.equal(a.responsibleAreaId,mapping[a.category]);assert.deepEqual(result.activities.find(a=>a.category==='matricula').collaboratorAreaIds,['demo-tesoreria']);assert.deepEqual(result.activities.find(a=>a.category==='bienvenida').collaboratorAreaIds,['demo-admision']);
 for(const title of ['Pago de inscripción','CUOTA escolar','Tesorería','Pensión anual'])assert.equal(prepareDemoAssignments({...p,activities:[{...base,title,category:'inicio'}]}).activities[0].responsibleAreaId,'demo-tesoreria');
 assert.ok(new Set(createReferencePlanning().activities.map(a=>a.responsibleAreaId)).size>1);
});
test('R21 reparto: protege historial individual/lote, manuales, áreas elegidas y no repite',()=>{
 const p=legacy(),base={...p.activities[0],category:'clases',title:'Ejemplo'};
 p.activities=['intacta','editada','lote','manual','otra-area'].map(id=>({...base,id,...(id==='manual'?{source:{kind:'manual'}}:{}),...(id==='otra-area'?{responsibleAreaId:'demo-admision'}:{})}));
 p.history=[{entityType:'activity',entityId:'editada',operation:'actualización'},{entityType:'activity',entityId:'otro',batch:[{entityId:'lote'}]}];
 const before=structuredClone(p),next=prepareDemoAssignments(p);assert.deepEqual(p,before);assert.equal(next.activities[0].responsibleAreaId,'demo-docencia');assert.deepEqual(next.activities.slice(1),p.activities.slice(1));assert.deepEqual(next.history,p.history);assert.strictEqual(prepareDemoAssignments(next),next);
});
test('R21 reparto: comprueba ids existentes antes de asignar',()=>{
 const p=legacy();p.areas=p.areas.filter(a=>a.id!=='demo-tesoreria');p.activities=[{...p.activities[0],category:'matricula',title:'Matrícula'},{...p.activities[0],id:'pago',category:'pago',title:'Pago'}];
 const next=prepareDemoAssignments(p);assert.deepEqual(next.activities[0].collaboratorAreaIds,[]);assert.equal(next.activities[1].responsibleAreaId,'area-institucional');
});
test('R21 reparto: datos locales migran y se guardan una sola vez',async()=>{
 let raw=JSON.stringify(legacy()),writes=0;const repository=createLocalPlanningRepository({key:'r21-test',storage:{getItem:()=>raw,setItem:(key,value)=>{raw=value;writes++;}}});
 const migrated=await repository.load();assert.equal(migrated.meta.demoCategoryAssignmentsVersion,1);assert.equal(writes,1);assert.deepEqual(await repository.load(),migrated);assert.equal(writes,1);
});
test('R21 réplica: inicio del calendario + año, desplazamientos estables y aviso fuera de rango',()=>{
 const p=createReferencePlanning(),c={id:'origen',name:'Ingresantes marzo 2026',start:'2026-03-23',end:'2026-07-31'};p.calendars=[c];p.activities=[{id:'enero',title:'Antes',start:'2026-01-02',end:'2026-01-03',calendarIds:[c.id]},{id:'dentro',title:'Dentro',start:'2026-04-01',end:'2026-04-02',calendarIds:[c.id]},{id:'despues',title:'Después',start:'2026-08-01',end:'2026-08-02',calendarIds:[c.id]}];
 const defaults=replicationDefaults(c,p);assert.equal(defaults.start,'2027-03-23');const preview=replicationPreview(p,c.id,defaults);assert.equal(preview.dates[0].start,'2027-01-02');assert.equal(preview.outsideCount,2);assert.equal(preview.end,'2027-08-02');
 const excluded=replicationPreview(p,c.id,{...defaults,excludedActivityIds:['enero']});assert.equal(excluded.dates[0].start,'2027-04-01');assert.equal(excluded.offset,preview.offset);assert.equal(excluded.outsideCount,2);
 assert.equal(replicationDefaults({...c,start:'2028-02-29'}).start,'2029-02-28');
});
test('R21 historial: filtros separados con utilidades Bootstrap',()=>{assert.match(historyFilters({calendars:[],history:[]}),/d-flex flex-column gap-2 mb-2/);});
test('R21 presentación: réplica readonly/alert y una sola regla de tamaño, listas Bootstrap',async()=>{
 const app=await read('src/planning/app.js'),css=await read('assets/css/appstudio-shell.css')+await read('assets/css/planning.css'),catalog=await read('src/planning/activityCatalog.js');
 assert.match(app,/readonly class="form-control bg-body-tertiary"/);assert.match(app,/alert alert-warning py-2 small/);assert.match(app,/preview.outsideCount/);assert.equal((css.match(/[^{}]*\[data-replica-preview\][^{}]*\{/g)||[]).filter(rule=>!rule.includes(':not(')).length,1);assert.match(app,/planning-replica-row list-group-item d-flex/);assert.match(catalog,/planning-catalog-list list-group/);assert.match(catalog,/planning-catalog-toolbar sticky-top/);
 assert.match(app,/lockedCalendarId=null;dispatch\(appliedTimePatch/);assert.doesNotMatch(app,/yearOverCalendars/);
});
test('R21 scripts anteriores: los cinco están señalados como obsoletos',async()=>{for(const name of ['verificar-ronda9.js','verificar-ronda10.js','check-planning38-browser.mjs','check-planning43-browser.mjs','check-demo-browser.mjs'])assert.match(await read('scripts/'+name),/^\/\/ OBSOLETO desde R20/);});

test('R21 ejemplo visible: Tesorería incluye matrículas y distingue colaboración de responsabilidad',async()=>{
 const {onlyCollaborates}=await import('../../src/domain/involvedAreas.js');const p=createReferencePlanning(),activities=visibleActivities(p,{role:'administrativo',year:2026,areaIds:['demo-tesoreria']});
 assert.ok(activities.some(a=>a.category==='matricula'&&a.responsibleAreaId==='demo-registro-academico'&&onlyCollaborates(a,['demo-tesoreria'])));assert.ok(activities.some(a=>a.responsibleAreaId==='demo-tesoreria'&&!onlyCollaborates(a,['demo-tesoreria'])));
});
