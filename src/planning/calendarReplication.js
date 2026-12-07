import {hasChildren} from './activityParents.js';
import {categoryForNewActivity} from './categoryManagement.js';
import {validatePeopleSelection} from './people.js';
import {addDays,parseDate} from '../utils/dates.js';
import {activityIdentity,activityNameKey,belongsToCalendar} from './domain.js';
import {predecessorIds} from './dependencies.js';

// Las fechas propuestas conservan la duración y el desplazamiento respecto del inicio.
export function replicationDefaults(calendar,planning=null){
 const shift=date=>{const [year,month,day]=date.split('-').map(Number);const last=new Date(Date.UTC(year+1,month,0)).getUTCDate();return `${year+1}-${String(month).padStart(2,'0')}-${String(Math.min(day,last)).padStart(2,'0')}`;};
 return {name:calendar.name.replace(/\b\d{4}\b/g,n=>String(Number(n)+1))===calendar.name?`${calendar.name} (copia)`.slice(0,120):calendar.name.replace(/\b\d{4}\b/g,n=>String(Number(n)+1)),start:shift(calendar.start)};
}
export function replicationPreview(planning,sourceId,{start,excludedActivityIds=[]}={}){
 const source=planning.calendars.find(c=>c.id===sourceId&&!c.deletedAt);
 if(!source)throw Error('Calendario de origen no encontrado.');
 parseDate(start);
 const candidates=planning.activities.filter(a=>!a.deletedAt&&!hasChildren(planning,a.id)&&belongsToCalendar(a,sourceId,planning)).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es'));
 const excluded=new Set(excludedActivityIds);
 const activities=candidates.filter(a=>!excluded.has(a.id));
 // Ronda 21 reemplaza el anclaje a la primera actividad: excluir filas nunca mueve las restantes.
 const anchor=source.start;
 const offset=Math.round((parseDate(start)-parseDate(anchor))/86400000);
 const candidatesDates=candidates.map(a=>({activity:a,start:addDays(a.start,offset),end:addDays(a.end,offset)}));
 const dates=candidatesDates.filter(a=>!excluded.has(a.activity.id));
 const end=dates.reduce((max,a)=>a.end>max?a.end:max,start);
 parseDate(end);
 const ids=new Set(activities.map(a=>a.id));
 const external=activities.reduce((n,a)=>n+predecessorIds(a).filter(id=>!ids.has(id)).length,0);
 const identities=new Set(planning.activities.filter(a=>!a.deletedAt).map(activityIdentity));
 // El prototipo impide añadir actividades con nombre y fechas idénticos.
 const conflicts=dates.filter(a=>{const key=activityIdentity({...a.activity,start:a.start,end:a.end});if(identities.has(key))return true;identities.add(key);return false;});
 const outsideCount=candidates.filter(a=>a.start<source.start||a.end>source.end).length;
 return {source,dates,candidatesDates,end,external,conflicts,offset,outsideCount};
}
export function buildCalendarReplica(planning,sourceId,data,idFactory){
 const preview=replicationPreview(planning,sourceId,data);
 const name=String(data.name||'').trim();
 if(!name||name.length>120)throw Error('Indica el nombre del nuevo calendario (máximo 120 caracteres).');
 if(planning.calendars.some(c=>!c.deletedAt&&activityNameKey(c.name)===activityNameKey(name)))throw Error('Ya existe un calendario con ese nombre.');
 if(preview.conflicts.length)throw Error(`Hay ${preview.conflicts.length} actividades con el mismo nombre y fechas que registros existentes. Cambia la fecha inicial para evitar duplicados o usa «Nuevo calendario con las mismas actividades».`);
 const source=preview.source,calendar={id:idFactory(),name,group:source.group,type:source.type||'academic',start:data.start,end:preview.end,status:'borrador',deletedAt:null,created:true,activityIds:[]};
 const mapping=new Map(preview.dates.map(({activity})=>[activity.id,idFactory()]));
 let number=planning.meta.nextActivityNumber||Math.max(0,...planning.activities.map(a=>a.activityNumber||0))+1;
 const activities=preview.dates.map(({activity:a,start,end})=>({
  id:mapping.get(a.id),activityNumber:number++,title:a.title,category:data.copyCategories===false?null:categoryForNewActivity(planning,a.category),
  start,end,audience:a.audience,responsibleAreaId:a.responsibleAreaId,collaboratorAreaIds:[...(a.collaboratorAreaIds||[])],responsibilityType:a.responsibilityType||'area',calendarIds:[calendar.id],deletedAt:null,
  responsiblePersonId:a.responsiblePersonId||null /* R22 reemplaza responsable opcional: siempre se conserva */,collaboratorPersonIds:data.copyPeople?[...(a.collaboratorPersonIds||[])]:[],
  predecessorIds:data.copyDependencies?predecessorIds(a).filter(id=>mapping.has(id)).map(id=>mapping.get(id)):[]
 }));
 activities.forEach(activity=>validatePeopleSelection(activity,planning,{required:true}));
 calendar.activityIds=activities.map(a=>a.id);
 return {calendar,activities,nextActivityNumber:number,source};
}

// La búsqueda cambia solo la visibilidad, nunca la selección de actividades.
export function filterReplicaRows(box,query){
  const key=activityNameKey(query),rows=[...box.querySelectorAll('[data-replica-name]')];
  rows.forEach(row=>row.hidden=!activityNameKey(row.dataset.replicaName).includes(key));
  box.querySelector('[data-replica-empty]').hidden=!key||rows.some(row=>!row.hidden);
 }
