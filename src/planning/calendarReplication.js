import {canEditActivity} from './permissions.js';
import {escapeHtml as esc} from '../utils/dom.js';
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
export function replicationPreview(planning,sourceId,{start,excludedActivityIds=[]}={},user=null){
 const source=planning.calendars.find(c=>c.id===sourceId&&!c.deletedAt);
 if(!source)throw Error('Calendario de origen no encontrado.');
 parseDate(start);
 const allCandidates=planning.activities.filter(a=>!a.deletedAt&&!hasChildren(planning,a.id)&&belongsToCalendar(a,sourceId,planning)).sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es'));
 const candidates=allCandidates.filter(a=>!user||canEditActivity(planning,user,a));
 const omitted=allCandidates.filter(a=>user&&!canEditActivity(planning,user,a)).map(a=>({id:a.id,title:a.title,areaId:a.responsibleAreaId,areaName:planning.areas.find(area=>area.id===a.responsibleAreaId)?.name||'Sin área'}));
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
 return {source,dates,candidatesDates,end,external,conflicts,offset,outsideCount,omitted,replicatedCount:dates.length,omittedCount:omitted.length};
}
export function buildCalendarReplica(planning,sourceId,data,idFactory,user=null){
 const preview=replicationPreview(planning,sourceId,data,user);
 const name=String(data.name||'').trim();
 if(!name||name.length>120)throw Error('Indica el nombre del nuevo calendario (máximo 120 caracteres).');
 if(planning.calendars.some(c=>!c.deletedAt&&activityNameKey(c.name)===activityNameKey(name)))throw Error('Ya existe un calendario con ese nombre.');
 if(preview.conflicts.length)throw Error(`Hay ${preview.conflicts.length} actividades con el mismo nombre y fechas que registros existentes. Cambia la fecha inicial para evitar duplicados o usa «Nuevo calendario con las mismas actividades».`);
 if(user&&!preview.dates.length&&data.confirmEmpty!==true){const error=Error('No se replicará ninguna actividad. Confirma la creación del calendario vacío.');error.code='confirm-empty-replica';throw error;}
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
 return {calendar,activities,nextActivityNumber:number,source,replicatedCount:activities.length,omittedCount:preview.omittedCount};
}

// La búsqueda cambia solo la visibilidad, nunca la selección de actividades.
export function filterReplicaRows(box,query){
  const key=activityNameKey(query),rows=[...box.querySelectorAll('[data-replica-name]')];
  rows.forEach(row=>row.hidden=!activityNameKey(row.dataset.replicaName).includes(key));
  box.querySelector('[data-replica-empty]').hidden=!key||rows.some(row=>!row.hidden);
 }

/** Diagnóstico visible antes de confirmar; solo clases Bootstrap y texto escapado. */
export function replicationNotice(preview){
 const count=preview.replicatedCount,omitted=preview.omitted||[];
 return `<div class="alert alert-warning py-2 small" role="status" data-replica-diagnostic><p class="mb-1">${count?`${count===1?'Se replicará':'Se replicarán'} ${count} ${count===1?'actividad':'actividades'}.`:'No se replicará ninguna actividad.'}</p>${omitted.length?`<details ${omitted.length<=8?'open':''}><summary>${omitted.length} ${omitted.length===1?'actividad de otra área no se replicará':'actividades de otras áreas no se replicarán'}:</summary><ul class="mb-1">${omitted.map(a=>`<li>${esc(a.title)} (${esc(a.areaName)})</li>`).join('')}</ul></details><p class="mb-0">Cuando su área las cree, agrégalas con «Agregar existente».</p>`:''}</div>`;
}

export function replicationResult(replica){
 const n=replica.replicatedCount,m=replica.omittedCount;
 return `${n} ${n===1?'actividad replicada':'actividades replicadas'} · ${m} ${m===1?'actividad omitida':'actividades omitidas'}`;
}
