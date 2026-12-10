import test from 'node:test';
import {demoReferencePlanning} from '../fixtures/demoActivityParents.js';const createReferencePlanning=demoReferencePlanning; // 07/12: los padres ficticios viven solo en las pruebas
import assert from 'node:assert/strict';
import {createReferencePlanning as baseReferencePlanning,validatePlanning,visibleActivities,activityNameKey} from '../../src/planning/domain.js';
import {activeChildren,calculatedParentDates,recalculateParentDates,validateActivityParents,monthActivities,isCalculatedParentChange} from '../../src/planning/activityParents.js';
import {createPlanningService} from '../../src/planning/service.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';
import {createStore} from '../../src/core/createStore.js';
import {assertPlanningChanges,canEditActivity} from '../../src/planning/permissions.js';
import {currentUser} from '../../src/planning/users.js';
import {buildCalendarReplica} from '../../src/planning/calendarReplication.js';
import {detailParentage,activityRelationshipSummary} from '../../src/planning/activityDetail.js';
import {parentActivityOptions,activityParentField} from '../../src/planning/activityFormContext.js';
import {historyContent} from '../../src/planning/historyPanel.js';
import {createLocalPlanningRepository,PLANNING_STORAGE_KEY} from '../../src/planning/repository.js';
const parent=(p,n=1)=>p.activities.find(a=>a.title===`Matrícula periodo ${n}`);
const promotion=(p,n=1)=>activeChildren(p,parent(p,n).id).find(a=>a.title==='Promoción de carreras');
const mini=activities=>({activities});
const a=(id,parentId=null)=>({id,title:id,start:'2027-02-01',end:'2027-02-03',parentId});
async function fixture(user='admin-general'){
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo',currentUserId:user}});let seq=0,saves=0;
 const service=createPlanningService({store,seed:demoReferencePlanning,repository:{load:async()=>null,save:async()=>{saves++;}},idFactory:()=>`r37-${++seq}`,now:()=> '2026-12-04T12:00:00Z'});await service.initialize();return {store,service,p:()=>service.getPlanning(),saves:()=>saves};
}
test('R37: un nivel, sin padre propio, sin ciclos ni referencias inexistentes',()=>{
 for(const [activities,error] of [[[a('a','a')],/propio padre/],[[a('a','b')],/no existe/],[[a('a','b'),a('b','a')],/ciclos/],[[a('a'),a('b','a'),a('c','b')],/un nivel/]])assert.throws(()=>validateActivityParents(mini(activities)),error);
 assert.equal(validateActivityParents(mini([a('a'),a('b','a')])),true);assert.deepEqual(activeChildren(mini([a('a')]),undefined),[]);
});
test('R37: validatePlanning rechaza padre inexistente, ciclo, dos niveles, retiro y fechas no calculadas',()=>{
 for(const kind of ['missing','cycle','depth','retired','dates']){const p=createReferencePlanning(),pa=parent(p),child=promotion(p);let error;
 if(kind==='missing'){child.parentId='inexistente';error=/no existe/;}if(kind==='cycle'){pa.parentId=child.id;error=/ciclos/;}if(kind==='depth'){pa.parentId=p.activities[0].id;error=/un nivel/;}if(kind==='retired'){pa.deletedAt='2027-01-01';error=/padre retirado/;}if(kind==='dates'){pa.start='2027-01-01';error=/fechas del padre/;}assert.throws(()=>validatePlanning(p),error);
 }
});
test('R37: recálculo puro inclusivo, admite hijas fuera del rango y no muta entradas',()=>{
 const p=mini([a('parent'),{...a('child','parent'),start:'2027-01-01',end:'2027-05-15'}]),before=structuredClone(p),next=recalculateParentDates(p);assert.deepEqual(p,before);assert.deepEqual(calculatedParentDates(next,'parent'),{start:'2027-01-01',end:'2027-05-15'});assert.equal(next.activities[0].start,'2027-01-01');assert.equal(validateActivityParents(next),true);assert.equal(recalculateParentDates(next),next);
});
test('R37: base de 106 (96 del Excel y 10 ficticias de la prueba), dos padres exactos, siete hijas y tres áreas de tres direcciones',()=>{
 const p=createReferencePlanning();assert.equal(p.activities.length,106);assert.equal(p.meta.demoActivityCount,10);assert.equal(p.meta.initialActivityCount,106);
 for(const [n,start,end] of [[1,'2027-02-01','2027-03-22'],[2,'2027-07-19','2027-08-30']]){const pa=parent(p,n),children=activeChildren(p,pa.id);assert.equal(children.length,7);assert.equal(pa.start,start);assert.equal(pa.end,end);assert.equal(pa.audience,'internal');assert.equal(new Set(children.map(a=>a.responsibleAreaId)).size,3);assert.equal(new Set(children.map(a=>p.areas.find(area=>area.id===a.responsibleAreaId).directionId)).size,3);}
 for(const activity of p.activities.filter(a=>a.source.kind==='demonstration')){assert.deepEqual(activity.calendarIds,['reg-2027']);assert.equal(activity.audience,'internal');assert.ok(activity.responsiblePersonId.endsWith('-A'));assert.deepEqual(activity.source.origins,[]);assert.equal(activity.source.provisional,true);}
});
test('R37: hijas Excel por nombre y fechas, sin tocar otras Matrículas ni perder calendarios compartidos',()=>{
 const p=createReferencePlanning(),aug=p.activities.find(a=>activityNameKey(a.title)==='matriculas'&&a.start==='2027-08-23'&&a.end==='2027-08-25');assert.equal(aug.parentId,parent(p,2).id);assert.deepEqual(aug.calendarIds,['reg-2027','ing-marzo-2027']);
 for(const [start,end] of [['2027-03-15','2027-03-20'],['2027-08-23','2027-08-28']]){const records=p.activities.filter(a=>activityNameKey(a.title)==='matriculas'&&a.start===start&&a.end===end);assert.ok(records.length);assert.ok(records.every(a=>!a.parentId));}
 assert.ok(p.activities.filter(a=>a.category==='pago'||a.title==='Matrícula de recuperación').every(a=>!a.parentId));assert.equal(p.activities.filter(a=>activeChildren(p,a.id).length&&a.category==='matricula').length,2);
});
test('R37: crear una hija extiende las fechas del padre y solo audita la creación de la hija',async()=>{
 const f=await fixture(),pa=parent(f.p()),base=promotion(f.p());await f.service.saveActivity({...base,id:undefined,title:'Hija nueva',start:'2027-01-10',end:'2027-04-01'},{acceptHolidays:true});const child=f.p().activities.at(-1);assert.equal(child.parentId,pa.id);assert.equal(parent(f.p()).start,'2027-01-10');assert.equal(parent(f.p()).end,'2027-04-01');assert.equal(f.p().history.length,1);assert.equal(f.p().history[0].entityId,child.id);
});
for(const letter of ['A','B'])test(`R37: Admisión persona ${letter} mueve su hija y recalcula Registro sin permiso de edición del padre`,async()=>{
 const f=await fixture(`persona-demo-admision-${letter}`),user=currentUser(f.p(),`persona-demo-admision-${letter}`),child=promotion(f.p());assert.equal(canEditActivity(f.p(),user,parent(f.p())),false);assert.equal(canEditActivity(f.p(),user,child),true);await f.service.saveActivity({...child,start:'2027-01-25'},{acceptHolidays:true});assert.equal(parent(f.p()).start,'2027-01-25');assert.equal(parent(f.p()).end,'2027-03-22');assert.equal(f.p().history.length,1);assert.equal(f.p().history[0].entityId,child.id);assert.equal(f.p().history[0].actorId,user.id);await f.service.saveActivity(child,{acceptHolidays:true});assert.equal(parent(f.p()).start,'2027-02-01');
});
test('R37: excepción de permisos solo para fechas exactamente recalculadas, sin otros campos',()=>{
 const p=createReferencePlanning(),user=currentUser(p,'persona-demo-admision-A'),manual=structuredClone(p);promotion(manual).start='2027-01-25';const next=recalculateParentDates(manual);assert.doesNotThrow(()=>assertPlanningChanges(p,next,user));assert.equal(isCalculatedParentChange(next,parent(p),parent(next)),true);
 for(const patch of [{start:'2027-01-24'},{end:'2027-03-23'},{title:'Nombre falso'},{audience:'public'},{responsibleAreaId:'demo-admision'},{calendarIds:[]}]){const forged=structuredClone(next);Object.assign(parent(forged),patch);assert.throws(()=>assertPlanningChanges(p,forged,user),/fuera de tu alcance/);}
 const unauthorized=structuredClone(next);unauthorized.activities[0].title='Cambio ajeno';assert.throws(()=>assertPlanningChanges(p,unauthorized,user),/fuera de tu alcance/);
});
test('R37: padre con hijas bloquea fechas manuales incluso al administrador, sin escrituras parciales',async()=>{
 const f=await fixture(),before=structuredClone(f.p()),saves=f.saves();await assert.rejects(f.service.saveActivity({...parent(f.p()),start:'2027-01-01'},{acceptHolidays:true}),/no se editan a mano/);assert.deepEqual(f.p(),before);assert.equal(f.saves(),saves);
});
test('R37: retirar padre con hijas activas bloquea con el mensaje exacto y no cambia nada',async()=>{
 const f=await fixture(),before=structuredClone(f.p()),saves=f.saves();await assert.rejects(f.service.deleteActivity(parent(f.p()).id),{message:'No se puede retirar «Matrícula periodo 1»: tiene 7 actividades hijas activas. Retíralas o quítales el padre primero.'});assert.deepEqual(f.p(),before);assert.equal(f.saves(),saves);
});
test('R37: retirar las primeras hijas recalcula y las retiradas no cuentan',async()=>{
 const f=await fixture(),first=activeChildren(f.p(),parent(f.p()).id).filter(a=>a.start==='2027-02-01');for(const child of first)await f.service.deleteActivity(child.id);assert.equal(parent(f.p()).start,'2027-02-15');assert.equal(activeChildren(f.p(),parent(f.p()).id).length,5);assert.equal(f.p().history.length,2);
});
test('R37: desvincular hija recalcula fin, conserva actividades y registra parentId en el historial',async()=>{
 const f=await fixture(),pa=parent(f.p()),child=activeChildren(f.p(),pa.id).find(a=>a.title==='Entrega de matriculados a Docencia');await f.service.saveActivity({...child,parentId:null},{acceptHolidays:true});assert.equal(parent(f.p()).end,'2027-03-20');assert.equal(f.p().activities.length,106);const entry=f.p().history.at(-1);assert.deepEqual(entry.changes.parentId,{from:pa.id,to:null});assert.match(entry.parentChange,/Matrícula periodo 1 → Ninguna/);assert.match(historyContent([entry]),/Actividad principal:/);
});
test('R37: padre sin hijas activas conserva últimas fechas y vuelve a ser editable',async()=>{
 const f=await fixture(),id=parent(f.p()).id;for(const child of [...activeChildren(f.p(),id)])await f.service.saveActivity({...child,parentId:null},{acceptHolidays:true});const before={...parent(f.p())};assert.equal(calculatedParentDates(f.p(),id),null);assert.doesNotMatch(activityParentField(f.p(),before),/disabled|data-calculated-parent/);await f.service.saveActivity({...before,start:'2027-05-01',end:'2027-05-02'},{acceptHolidays:true});assert.equal(parent(f.p()).start,'2027-05-01');assert.equal(parent(f.p()).end,'2027-05-02');
});
test('R37: sin hijas activas por retiro también conserva fechas y se puede retirar el antiguo padre',async()=>{
 const f=await fixture(),id=parent(f.p()).id;for(const child of [...activeChildren(f.p(),id)])await f.service.deleteActivity(child.id);const last=parent(f.p());assert.ok(last.start&&last.end);assert.equal(activeChildren(f.p(),id).length,0);assert.equal(recalculateParentDates(f.p()),f.p());await f.service.deleteActivity(id);assert.ok(parent(f.p()).deletedAt);
});
test('R37: relación no hereda área, categoría, calendario ni visibilidad; quitar calendario no quita padre',async()=>{
 const f=await fixture(),child=promotion(f.p()),before=structuredClone(parent(f.p()));await f.service.saveActivity({...child,calendarIds:['ing-abril-2027']},{acceptHolidays:true});const after=promotion(f.p());assert.equal(after.responsibleAreaId,'demo-admision');assert.equal(after.category,'admision');assert.equal(after.audience,'internal');assert.deepEqual(after.calendarIds,['ing-abril-2027']);assert.deepEqual(parent(f.p()),before);await f.service.saveActivity({...after,calendarIds:[]},{acceptHolidays:true});assert.equal(promotion(f.p()).parentId,before.id);
});
test('R37: cambiar de padre recalcula ambos procesos y el autor solo necesita permiso sobre su hija',async()=>{
 const f=await fixture('persona-demo-admision-A'),child=promotion(f.p(),1);await f.service.saveActivity({...child,parentId:parent(f.p(),2).id,start:'2027-01-25'},{acceptHolidays:true});assert.equal(activeChildren(f.p(),parent(f.p()).id).length,6);assert.equal(parent(f.p(),2).start,'2027-01-25');assert.equal(parent(f.p(),2).end,'2027-08-30');assert.equal(f.p().history.length,1);
});
test('R37: alumno y público conservan Matrículas sueltas sin padre ni hijas internas',()=>{
 const p=createReferencePlanning();for(const role of ['alumno','publico']){const visible=visibleActivities(p,{role,scope:'dates',from:'2027-01-01',to:'2028-04-30'});assert.equal(visible.length,79);assert.ok(visible.some(a=>a.title==='Matrículas'&&a.parentId));assert.ok(visible.every(a=>a.audience==='public'&&a.source.kind!=='demonstration'));for(const child of visible.filter(a=>a.parentId&&!visible.some(x=>x.id===a.parentId))){assert.equal(activityRelationshipSummary(p,child,role),'');assert.equal(detailParentage({role},child,p),'');}}
});
test('R37: padre público no hace públicas sus hijas internas ni las enumera en el detalle',()=>{
 const p=createReferencePlanning(),pa=parent(p);pa.audience='public';for(const role of ['alumno','publico']){const html=detailParentage({role},pa,p);assert.match(html,/sus 3 actividades/);assert.doesNotMatch(html,/Promoción|Planificación|Preparación|Entrega/);}
});
test('R37: Meses excluye padres incluso sin hijas en el filtro y mantiene hijas visibles',()=>{
 const p=createReferencePlanning(),pa=parent(p),all=monthActivities(p,p.activities);assert.equal(all.length,102);assert.ok(all.includes(promotion(p)));assert.deepEqual(monthActivities(p,[pa]),[]);assert.ok(!all.some(a=>a.id===pa.id));
});
test('R37: detalle de padre lista siete hijas con área y fechas; hija enlaza al padre',()=>{
 const p=createReferencePlanning(),pa=parent(p),html=detailParentage({role:'administrativo'},pa,p);assert.match(html,/Fechas calculadas con sus 7 actividades/);assert.equal((html.match(/data-detail=/g)||[]).length,7);assert.match(html,/Unidad Académica/);assert.match(html,/Admisión/);assert.match(html,/Registro Académico/);const child=promotion(p);assert.match(detailParentage({role:'administrativo'},child,p),/Parte de:/);assert.equal(activityRelationshipSummary(p,pa,'administrativo'),'Proceso · 7 actividades');
});
test('R37: formulario con búsqueda normalizada, sin propia actividad ni hijas; padre bloqueado y creación libre',()=>{
 const p=createReferencePlanning(),child=promotion(p),pa=parent(p);assert.ok(parentActivityOptions(p,child).some(a=>a.id===pa.id));assert.ok(parentActivityOptions(p,pa).every(a=>!a.parentId&&a.id!==pa.id));assert.equal(parentActivityOptions(p,child,'MATRICULA PERIODO').length,2);assert.match(activityParentField(p,pa),/Es padre de 7 actividades; no puede tener padre/);assert.match(activityParentField(p,pa),/Se calculan con sus actividades hijas/);assert.match(activityParentField(p,pa),/name="parentId" disabled/);assert.doesNotMatch(activityParentField(p,null),/disabled|data-calculated-parent/);
});
test('R37: réplica de Regulares excluye padres y cada copia queda sin parentId',()=>{
 const p=createReferencePlanning();let seq=0;const r=buildCalendarReplica(p,'reg-2027',{name:'Copia independiente',start:'2029-01-01'},()=>`copy-${++seq}`);assert.equal(r.activities.length,39);assert.ok(r.activities.every(a=>!Object.hasOwn(a,'parentId')));assert.ok(!r.activities.some(a=>/^Matrícula periodo [12]$/.test(a.title)));assert.ok(r.activities.some(a=>a.title==='Promoción de carreras'));
});
test('R37: validación y servicio rechazan vínculo inválido de forma atómica',async()=>{
 const f=await fixture(),before=structuredClone(f.p()),child=promotion(f.p());await assert.rejects(f.service.saveActivity({...child,parentId:child.id},{acceptHolidays:true}),/propio padre/);assert.deepEqual(f.p(),before);await assert.rejects(f.service.saveActivity({...child,parentId:'inexistente'},{acceptHolidays:true}),/no existe/);assert.deepEqual(f.p(),before);
});
test('R37: clave vigente purga v12 y conserva preferencias de pantalla',async()=>{
 const db=new Map([['isur:planificacion:prueba-v1_3-consultas-v12','anterior'],['isur:planificacion:prueba-v1_3-consultas-v12:alumno-importantes','anteriores'],['appstudio.v4.panels','paneles'],['isur:calendario:usuario-actual','persona-demo-admision-A'],['isur:calendario:tema','dark']]),storage={get length(){return db.size;},key:i=>[...db.keys()][i],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};assert.match(PLANNING_STORAGE_KEY,/consultas-v15$/);assert.equal(await createLocalPlanningRepository({storage}).load(),null);assert.deepEqual([...db.keys()],['appstudio.v4.panels','isur:calendario:usuario-actual','isur:calendario:tema']);
});

test('R37: padre con todas sus hijas retiradas edita fechas, sigue sin padre y no se replica ni pinta días',async()=>{
 const f=await fixture(),id=parent(f.p()).id;for(const child of [...activeChildren(f.p(),id)])await f.service.deleteActivity(child.id);const before={...parent(f.p())},html=activityParentField(f.p(),before);assert.match(html,/name="parentId" disabled/);assert.doesNotMatch(html,/data-calculated-parent/);await f.service.saveActivity({...before,start:'2027-05-01',end:'2027-05-05'},{acceptHolidays:true});assert.equal(parent(f.p()).start,'2027-05-01');assert.deepEqual(monthActivities(f.p(),[parent(f.p())]),[]);let n=0;const replica=buildCalendarReplica(f.p(),'reg-2027',{name:'Sin padres históricos',start:'2029-01-01'},()=>`history-copy-${++n}`);assert.ok(replica.activities.every(a=>a.title!=='Matrícula periodo 1'&&a.title!=='Matrícula periodo 2'));
});
