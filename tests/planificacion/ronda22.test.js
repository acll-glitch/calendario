import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {attachFormDatePickers,reconcileDatePair,parseDisplayDate,displayFromIso,isoFromDate,dateFromIso} from '../../src/planning/datePickers.js';
import {createReferencePlanning,validatePlanning,visibleActivities} from '../../src/planning/domain.js';
import {preparePeopleCatalog,validatePeopleSelection} from '../../src/planning/people.js';
import {prepareDemoPeople,prepareAdmissionAudience,prepareRonda22} from '../../src/planning/demoPeople.js';
import {demoAreas} from '../../src/planning/organization.js';
import {createPlanningService} from '../../src/planning/service.js';
import {createLocalPlanningRepository} from '../../src/planning/repository.js';
import {createStore} from '../../src/core/createStore.js';
import {planningInitialState,planningReducer} from '../../src/planning/state.js';
import {canViewCalendar} from '../../src/planning/access.js';
import {activityTileSummaries} from '../../src/planning/activityTiles.js';
import {detailPeople} from '../../src/planning/activityDetail.js';
import {organizationTree} from '../../src/planning/organizationSelection.js';
import {historyContent} from '../../src/planning/historyPanel.js';

// Adaptador DOM mínimo: prueba el enlace real entre texto, ISO y eventos sin sustituir su regla de fechas.
class Input extends EventTarget{
 constructor(name,value='',type='date'){super();Object.assign(this,{name,value,type,required:true,dataset:{},className:'form-control',classList:{add(){},remove(){}}});}
 before(text){this.text=text;}after(){}removeAttribute(){}setCustomValidity(message){this.validationMessage=message;}select(){}focus(){}
}
class Picker{
 constructor(element){this.element=element;this.date=dateFromIso(parseDisplayDate(element.value));element.picker=this;this.active=false;}
 getDate(){return this.date;}
 setDate(value){this.date=value instanceof Date?value:undefined;this.element.value=displayFromIso(isoFromDate(this.date));this.element.dispatchEvent(new Event('changeDate'));}
 hide(){}destroy(){this.destroyed=true;}
}
function pairForm(values,names=['start','end'],activity=false){
 const native=values.map((value,i)=>new Input(names[i],value)),doc={body:{},createElement:type=>type==='input'?new Input('','','text'):{className:'',textContent:''}};
 const form={ownerDocument:doc,querySelectorAll:()=>native,querySelector:selector=>selector==='[data-single-date]'&&activity?{}:null};
 const oldDocument=globalThis.document;globalThis.document=doc;
 let rangeCount=0;class Range{constructor(form,{inputs}){rangeCount++;this.datepickers=inputs.map(input=>new Picker(input));}destroy(){}}
 const adapter=attachFormDatePickers(form,{Datepicker:Picker,DateRangePicker:Range});globalThis.document=oldDocument;
 return {native,adapter,get rangeCount(){return rangeCount;},values:()=>native.map(field=>field.value),texts:()=>native.map(field=>field.text.value)};
}
function editDate(pair,index,display,mode){const text=pair.native[index].text;
 if(mode==='picker'){text.picker.setDate(dateFromIso(parseDisplayDate(display)));return;}
 text.value=display;text.selectionStart=display.length;
 if(mode==='typing')text.dispatchEvent(new Event('input'));else{const event=new Event('keydown',{cancelable:true});Object.defineProperty(event,'key',{value:mode==='enter'?'Enter':'Tab'});text.dispatchEvent(event);}
 text.dispatchEvent(new Event('blur'));
}
async function serviceFixture(){let raw;const repository={load:async()=>raw?structuredClone(raw):null,save:async p=>{raw=structuredClone(p);}};
 const store=createStore(planningReducer,{...structuredClone(planningInitialState),ui:{...structuredClone(planningInitialState.ui),role:'administrativo'}});const service=createPlanningService({store,repository});await service.initialize();return {service,saved:()=>raw};}

test('R22 fechas: el último campo manda, sin intercambio, y un par vacío no inventa fechas',()=>{
 const start='2027-03-01',end='2026-12-31';assert.deepEqual(reconcileDatePair(start,end,'start'),[start,start]);assert.deepEqual(reconcileDatePair(start,end,'end'),[end,end]);assert.deepEqual(reconcileDatePair('2027-01-01','2027-02-01','start'),['2027-01-01','2027-02-01']);assert.deepEqual(reconcileDatePair('','2027-01-01','start'),['','2027-01-01']);
});
for(const mode of ['typing','tab','enter','picker'])for(const editing of [false,true])test(`R22 fechas: ${editing?'Regulares editado':'crear calendario'}, ${mode}, comprueba lo guardado`,async()=>{
 const f=await serviceFixture(),source=f.service.getPlanning().calendars.find(c=>c.name==='Regulares 2026');assert.ok(source);
 const pair=pairForm(editing?['2026-03-23','2027-01-08']:['2026-01-01','2026-12-31']);assert.equal(pair.rangeCount,0);
 const start=editing?'22/03/2027':'01/03/2027',end=editing?'07/01/2028':'31/12/2027';
 editDate(pair,0,start,mode);assert.deepEqual(pair.texts(),[start,start]);assert.deepEqual(pair.values(),[parseDisplayDate(start),parseDisplayDate(start)]);
 editDate(pair,1,end,mode);assert.deepEqual(pair.texts(),[start,end]);
 const [from,to]=pair.values();await f.service.saveCalendar({...(editing?source:{name:'Calendario R22 '+mode,group:'Regulares',type:'academic'}),start:from,end:to});
 const saved=editing?f.saved().calendars.find(c=>c.id===source.id):f.saved().calendars.at(-1);assert.equal(saved.start,parseDisplayDate(start));assert.equal(saved.end,parseDisplayDate(end));pair.adapter.destroy();
});
test('R22 fechas: desde/hasta ajusta ambos sentidos, ISO/texto coinciden al notificar y refresh no intercambia',()=>{
 const pair=pairForm(['2026-01-01','2026-12-31'],['desde','hasta']);const notified=[];
 pair.native.forEach(field=>field.addEventListener('change',()=>notified.push({iso:pair.values(),text:pair.texts()})));
 editDate(pair,0,'01/03/2027','typing');editDate(pair,1,'10/02/2027','picker');assert.deepEqual(pair.values(),['2027-02-10','2027-02-10']);
 for(const event of notified)assert.deepEqual(event.text,event.iso.map(displayFromIso));
 pair.native[0].value='2028-01-01';pair.native[1].value='2028-12-31';pair.adapter.refresh();assert.deepEqual(pair.texts(),['01/01/2028','31/12/2028']);pair.adapter.destroy();
});
test('R22 fechas: actividad mantiene su DateRangePicker y no modifica el filtro Tiempo',async()=>{
 const pair=pairForm(['2026-01-01','2026-01-02'],['start','end'],true);assert.equal(pair.rangeCount,1);pair.adapter.destroy();const source=await readFile(new URL('../../src/planning/timeDropdown.js',import.meta.url),'utf8');assert.doesNotMatch(source,/reconcileDatePair/);
});
test('R22 nombres: semilla con 3 personas normales distintas por área, incluida Institucional',()=>{
 const p=createReferencePlanning();assert.equal(p.people.length,21);assert.equal(new Set(p.people.map(person=>person.name)).size,21);
 for(const area of p.areas){assert.doesNotMatch(area.name,/simulación|ficticio|ejemplo/iu);const people=p.people.filter(person=>person.areaId===area.id);assert.equal(people.length,3);for(const person of people){assert.match(person.name,/^\p{L}+ \p{L}+$/u);assert.doesNotMatch(person.name,/Persona [ABC]|·/);assert.match(person.id,new RegExp('^persona-'+area.id+'-[ABC]$'));}}
});
test('R22 nombres: migración única limpia solo nombres generados e históricos y protege los personales',()=>{
 const p=createReferencePlanning();delete p.meta.demoNamesVersion;
 p.areas=p.areas.map(area=>({...area,name:area.id==='demo-docencia'?'Docencia personalizada':area.id.startsWith('demo-')?area.name+' (simulación)':area.name}));
 p.people=p.people.map(person=>({...person,name:'Persona '+person.id.slice(-1)+' · '+p.areas.find(area=>area.id===person.areaId).name}));p.people[0].name='Elvira Guerrero';
 p.history=[{entityType:'area',entityId:'demo-tesoreria',entityName:'Tesorería (simulación)',before:null,after:{...p.areas.find(area=>area.id==='demo-tesoreria')}}];const before=structuredClone(p),next=preparePeopleCatalog(p);
 assert.deepEqual(p,before);assert.equal(next.people[0].name,'Elvira Guerrero');assert.equal(next.areas.find(area=>area.id==='demo-docencia').name,'Docencia personalizada');assert.equal(next.history[0].entityName,'Tesorería');assert.equal(next.history[0].after.name,'Tesorería');assert.strictEqual(preparePeopleCatalog(next),next);
 assert.deepEqual(next.activities,p.activities);assert.deepEqual(next.people.map(person=>person.id),p.people.map(person=>person.id));
});
test('R22 personas: reparto determinista por área entre tres, responsable y colaboradoras válidos en las 128',()=>{
 const p=createReferencePlanning(),second=createReferencePlanning();assert.equal(p.activities.length,128);assert.deepEqual(p.activities,second.activities);
 for(const a of p.activities){validatePeopleSelection(a,p,{required:true});assert.ok(a.collaboratorPersonIds.length);for(const id of a.collaboratorPersonIds){const person=p.people.find(person=>person.id===id);assert.ok((a.collaboratorAreaIds.length?a.collaboratorAreaIds:[a.responsibleAreaId]).includes(person.areaId));}}
 for(const area of p.areas){const activities=p.activities.filter(a=>a.responsibleAreaId===area.id);assert.equal(new Set(activities.map(a=>a.responsiblePersonId)).size,Math.min(3,activities.length));}
});
test('R22 personas: no toca manuales, editadas, lote ni asignaciones existentes, y no repite',()=>{
 const p=createReferencePlanning();delete p.meta.demoPeopleVersion;const base={...p.activities[0],responsiblePersonId:null,collaboratorPersonIds:[]};
 p.activities=['intacta','editada','lote','manual','asignada'].map(id=>({...base,id,...(id==='manual'?{source:{kind:'manual'}}:{}),...(id==='asignada'?{responsiblePersonId:p.people.find(person=>person.areaId===base.responsibleAreaId).id}:{})}));
 p.history=[{entityType:'activity',entityId:'editada'},{entityType:'activity',batch:[{entityId:'lote'}]}];const before=structuredClone(p),next=prepareDemoPeople(p);assert.deepEqual(p,before);assert.ok(next.activities[0].responsiblePersonId);assert.deepEqual(next.activities.slice(1),p.activities.slice(1));assert.deepEqual(next.history,p.history);assert.strictEqual(prepareDemoPeople(next),next);
});
test('R22 migraciones locales se persisten una vez y no vuelven a imponer los datos',async()=>{
 const p=createReferencePlanning();delete p.meta.demoNamesVersion;delete p.meta.demoPeopleVersion;delete p.meta.admissionAudienceVersion;
 p.people=p.people.map(person=>({...person,name:'Persona '+person.id.slice(-1)+' · '+p.areas.find(area=>area.id===person.areaId).name}));p.activities=p.activities.map(a=>({...a,responsiblePersonId:null,collaboratorPersonIds:[]}));p.calendars.find(c=>c.id==='excel-2026-v1-0').type='administrative';let raw=JSON.stringify(p),writes=0;
 const repository=createLocalPlanningRepository({key:'r22',storage:{getItem:()=>raw,setItem:(key,value)=>{raw=value;writes++;}}});const next=await repository.load();validatePlanning(next);assert.ok(next.activities.every(a=>a.responsiblePersonId));assert.equal(writes,1);assert.deepEqual(await repository.load(),next);assert.equal(writes,1);
});
test('R22 guardar siempre exige persona, incluso con la antigua opción false; editar solo fecha sí guarda',async()=>{
 const {service,saved}=await serviceFixture();const activity=service.getPlanning().activities.find(a=>a.title==='Matrícula de recuperación');assert.ok(activity);const before=service.getPlanning();await assert.rejects(service.saveActivity({...activity,responsiblePersonId:null},{requireResponsible:false}),/^Error: Elige un responsable$/);assert.strictEqual(service.getPlanning(),before);
 await service.saveActivity({...activity,start:'2027-06-20',end:'2027-06-20'});const current=saved().activities.find(a=>a.id===activity.id);assert.equal(current.start,'2027-06-20');assert.equal(current.responsiblePersonId,activity.responsiblePersonId);assert.deepEqual(current.collaboratorPersonIds,activity.collaboratorPersonIds);
});
test('R22 Admisión: visible para público y alumno con sus 11 actividades',()=>{
 const p=createReferencePlanning(),c=p.calendars.find(c=>c.id==='excel-2026-v1-0');assert.equal(c.type,'academic');
 for(const role of ['administrativo','publico','alumno']){assert.equal(canViewCalendar(c,role),true);assert.equal(visibleActivities(p,{role,scope:'calendar',calendarId:c.id}).length,11);}
});
test('R22 Admisión: protege historia, incluidos lotes, y respeta nueva visibilidad tras recargar',async()=>{
 const p=createReferencePlanning();delete p.meta.admissionAudienceVersion;const c=p.calendars.find(c=>c.id==='excel-2026-v1-0');c.type='administrative';
 assert.equal(prepareAdmissionAudience(p).calendars.find(x=>x.id===c.id).type,'academic');
 for(const history of [[{entityType:'calendar',entityId:c.id}],[{entityType:'calendar',batch:[{entityId:c.id}]}]])assert.equal(prepareAdmissionAudience({...p,history}).calendars.find(x=>x.id===c.id).type,'administrative');
 const {service}=await serviceFixture();await service.saveCalendar({...service.getPlanning().calendars.find(x=>x.id===c.id),type:'administrative'});await service.refresh();assert.equal(service.getPlanning().calendars.find(x=>x.id===c.id).type,'administrative');
});
test('R22 presentación: Responsable, detalle, Organización e Historial muestran nombres normales',()=>{
 const p=createReferencePlanning(),activity=p.activities.find(a=>a.title==='Matrícula de recuperación'),person=p.people.find(person=>person.id===activity.responsiblePersonId);
 const summary=activityTileSummaries({...activity,calendarIds:activity.calendarIds||[],predecessorIds:[]},p).areas.summary;assert.ok(summary.endsWith(' · '+person.name));
 const area=p.areas.find(a=>a.id==='demo-tesoreria'),history=historyContent([{entityType:'area',entityName:area.name,operation:'actualización',undo:{allowed:true},areaChanges:['Área responsable: '+area.name]}]);
 const markup=summary+detailPeople({role:'administrativo'},activity,p)+organizationTree(p,{organizationAreaIds:[]})+history;assert.doesNotMatch(markup,/simulación|ficticio|ejemplo|Persona [ABC](?:\s|·)/iu);assert.ok(markup.includes(person.name));
});
