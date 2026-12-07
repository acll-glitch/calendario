// Copia para pruebas (07/12/2026): los procesos ficticios «Matrícula periodo 1 y 2» salieron de los datos
// del prototipo, pero las pruebas de padres (R37 en adelante) siguen usándolos como escenario.
import {activityNameKey,createReferencePlanning} from '../../src/planning/domain.js';
import {recalculateParentDates} from '../../src/planning/activityParents.js';

/** Procesos ficticios de demostración; no proceden del Excel institucional. */
export function addDemoActivityParents(planning){
 if(!planning.calendars.some(c=>c.id==='reg-2027'))return planning;
 const definitions=[
  {period:1,start:'2027-02-01',end:'2027-03-22',children:[
   ['offer','Planificación de la oferta de cursos','demo-unidad-academica','matricula','2027-02-01','2027-02-12'],
   ['promotion','Promoción de carreras','demo-admision','admision','2027-02-01','2027-03-12'],
   ['system','Preparación del sistema de matrícula','demo-registro-academico','matricula','2027-02-15','2027-03-12'],
   ['delivery','Entrega de matriculados a Docencia','demo-registro-academico','matricula','2027-03-22','2027-03-22']
  ],excel:[['Matrículas','2027-03-15','2027-03-17'],['Revisión de grupos a cerrar','2027-03-18','2027-03-18'],['Modificatoria de matrícula','2027-03-19','2027-03-20']]},
  {period:2,start:'2027-07-19',end:'2027-08-30',children:[
   ['promotion','Promoción de carreras','demo-admision','admision','2027-07-19','2027-08-20'],
   ['offer','Planificación de la oferta de cursos','demo-unidad-academica','matricula','2027-08-09','2027-08-13'],
   ['system','Preparación del sistema de matrícula','demo-registro-academico','matricula','2027-08-16','2027-08-21'],
   ['delivery','Entrega de matriculados a Docencia','demo-registro-academico','matricula','2027-08-30','2027-08-30']
  ],excel:[['Matrículas','2027-08-23','2027-08-25'],['Revisión de grupos a cerrar','2027-08-26','2027-08-26'],['Modificatoria de matrícula','2027-08-27','2027-08-28']]}
 ];
 // Una fuente parcial usada por herramientas/pruebas no recibe procesos incompletos.
 if(definitions.some(d=>d.excel.some(([title,start,end])=>!planning.activities.some(a=>a.calendarIds?.includes('reg-2027')&&activityNameKey(a.title)===activityNameKey(title)&&a.start===start&&a.end===end))))return planning;
 let number=planning.meta.nextActivityNumber;
 const created=[],parents=new Map();
 const make=(id,title,area,category,start,end,parentId=null)=>({id,title,start,end,category,parentId,activityNumber:number++,responsibleAreaId:area,responsiblePersonId:planning.people.find(p=>p.areaId===area&&p.id.endsWith('-A')).id,collaboratorAreaIds:[],collaboratorPersonIds:[],predecessorIds:[],responsibilityType:'area',calendarIds:['reg-2027'],audience:'internal',deletedAt:null,source:{kind:'demonstration',provisional:true,origins:[]}});
 for(const d of definitions){
  const id=`enrollment-process-2027-${d.period}`;
  created.push(make(id,`Matrícula periodo ${d.period}`,'demo-registro-academico','matricula',d.start,d.end));
  for(const [key,title,area,category,start,end] of d.children)created.push(make(`${id}-${key}`,title,area,category,start,end,id));
  for(const [title,start,end] of d.excel){const activity=planning.activities.find(a=>a.calendarIds.includes('reg-2027')&&activityNameKey(a.title)===activityNameKey(title)&&a.start===start&&a.end===end);parents.set(activity.id,id);}
 }
 const all=[...planning.activities.map(a=>parents.has(a.id)?{...a,parentId:parents.get(a.id)}:a),...created];
 const numbers=new Map([...all].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id)).map((a,i)=>[a.id,i+1]));
 return recalculateParentDates({...planning,activities:all.map(a=>({...a,activityNumber:numbers.get(a.id)})),meta:{...planning.meta,mergedActivityCount:planning.meta.initialActivityCount,initialActivityCount:planning.activities.length+created.length,nextActivityNumber:number,demoActivityCount:created.length}});
}
export const demoReferencePlanning=(...args)=>addDemoActivityParents(createReferencePlanning(...args));
