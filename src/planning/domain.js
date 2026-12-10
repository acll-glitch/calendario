import {validateCalendarOwnership} from './calendarOwnership.js';
import {validateActivityParents} from './activityParents.js';
import {addSourceActivityParents} from './sourceActivityParents.js';
import {mergeActivities} from './activityMerge.js';
import {validateAnnotations} from './annotations.js';
import {prepareDemoPeople} from './demoPeople.js';
import {prepareDemoAssignments} from './demoAssignments.js';
import {validateActivityTemplates} from './activityCatalog.js';
import {involvedAreaIds} from '../domain/involvedAreas.js';
/** Modelo funcional de demostración. Sin dependencias de navegador, Store ni datos institucionales. */
import {createSourceCalendars,createSourceAlmanac,excelSources,sourceFileOf} from '../data/calendarData.js';
import {activityCategories} from '../domain/activityCategories.js';
import {parseDate} from '../utils/dates.js';
import {monthAfter,monthCount} from '../domain/periodDefinitions.js';
import {referenceDirectionNames,visibleVocabulary} from './presentation.js';
import {prepareDemoPlanning,belongsToView} from './organization.js';
import {selectedCalendarIds} from './calendarSelection.js';
import {timeQuery} from './timeQuery.js';
import {canViewPeriod,canViewCalendar,canViewActivity} from './access.js';
import {defaultPeriods} from './queryModel.js';
import {validateDependency} from './dependencies.js';
import {validateAlmanac,sortHolidays} from './nonWorkingDays.js';
import {preparePeopleCatalog,validatePeopleSelection,validatePeopleCatalog} from './people.js';

const codePattern=/^20\d{2}-(?:I|II|III|IV|V|[A-Z][A-Z0-9-]{0,19})$/;
export const DEMO_DIRECTIONS=Object.freeze(Object.entries(referenceDirectionNames).map(([id,name])=>({id,name,provisional:true})));
export const defaultId=()=>globalThis.crypto?.randomUUID?.()??`local-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export const monthLabel=month=>{
 const [year,m]=month.split('-').map(Number);
 return `${['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][m-1]} ${year}`;
};
export const monthsBetween=(startMonth,endMonth)=>{
 const count=monthCount(startMonth,endMonth);
 if(count<1||count>60)return [];
 return Array.from({length:count},(_,i)=>monthAfter(startMonth,i));
};
export const overlaps=(a,b,c,d)=>a<=d&&b>=c;
export const activityIdentity=activity=>JSON.stringify([visibleVocabulary(activity.title).normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/gu,' ').toLocaleLowerCase('es'),activity.start,activity.end]);
export function periodDateRange(period){
 if(!period)return null;
 return {start:period.start,end:period.end};
}
export function validatePeriod(period,others=[]){
 if(!period||typeof period.id!=='string'||!period.id)throw Error('Falta el identificador del tramo.');
 if(typeof period.code!=='string'||!codePattern.test(period.code))throw Error('Utiliza un código de tramo como 2027-I.');
 if(typeof period.name!=='string'||!period.name.trim()||period.name.length>120)throw Error('Indica el nombre del tramo (máximo 120 caracteres).');
 parseDate(period.start);parseDate(period.end);
 if(period.end<period.start||monthCount(period.start.slice(0,7),period.end.slice(0,7))>60)throw Error('Selecciona fechas ordenadas (máximo 60 meses).');
 if(period.type&&!['academic','administrative'].includes(period.type))throw Error('Selecciona un tipo de tramo válido.');
 if(others.some(p=>p.id!==period.id&&p.code===period.code))throw Error('El código del tramo ya existe.');
 return period;
}
export function validateActivity(activity,planning){
 if(!activity||typeof activity.id!=='string'||!activity.id)throw Error('Falta el identificador de actividad.');
 if(typeof activity.title!=='string'||!activity.title.trim()||activity.title.length>120)throw Error('El nombre de la actividad es obligatorio (máximo 120 caracteres).');
 if(activity.category!==null&&(typeof activity.category!=='string'||activity.category==='sin_clasificar'||(!(Object.hasOwn(activityCategories,activity.category)&&!activity.category.startsWith('custom-'))&&!planning.categories.some(c=>c.id===activity.category))))throw Error('Selecciona una categoría válida.');
 if(activity.calendarIds!==undefined&&(!Array.isArray(activity.calendarIds)||activity.calendarIds.some(id=>!planning.calendars?.some(c=>c.id===id))))throw Error('Calendario asignado no válido.');
 parseDate(activity.start);parseDate(activity.end);
 if(activity.end<activity.start)throw Error('La fecha final no puede ser anterior al inicio.');
 if(!['public','internal'].includes(activity.audience))throw Error('Selecciona un tipo válido.');
 if(typeof activity.responsibleAreaId!=='string'||!activity.responsibleAreaId)throw Error('Elige el área responsable');
 const collaborators=activity.collaboratorAreaIds;
 if(!Array.isArray(collaborators)||new Set(collaborators).size!==collaborators.length||collaborators.includes(activity.responsibleAreaId))throw Error('Revisa las áreas colaboradoras');
 if(involvedAreaIds(activity).some(id=>!planning.areas.some(a=>a.id===id&&!a.deletedAt&&a.active!==false&&a.activo!==false)))throw Error('Elige áreas registradas y activas');
 validateDependency(activity,planning);
 validatePeopleSelection(activity,planning,{required:true});
 return activity;
}
export function validatePlanning(planning){
 if(!planning||planning.schemaVersion!==1||!Array.isArray(planning.periods)||!Array.isArray(planning.activities)||!Array.isArray(planning.directions)||!Array.isArray(planning.areas)||!Array.isArray(planning.categories)||!Array.isArray(planning.history))throw Error('Formato de planificación no compatible.');
 if(planning.periods.length>100||planning.activities.length>15000||planning.areas.length>500)throw Error('El archivo de planificación excede los límites permitidos.');
 validatePeopleCatalog(planning);
 validateActivityTemplates(planning);
 validateAnnotations(planning);
 validateActivityParents(planning);
 const periodCodes=new Set(),periodIds=new Set(),activityIds=new Set(),activityNumbers=new Set();
 for(const p of planning.periods){validatePeriod(p);if(periodCodes.has(p.code)||periodIds.has(p.id))throw Error('Tramos duplicados.');periodCodes.add(p.code);periodIds.add(p.id);}
 for(const a of planning.activities){
  validateActivity(a,planning);if(activityIds.has(a.id))throw Error('Actividades duplicadas.');activityIds.add(a.id);
  if(a.activityNumber!==undefined){if(!Number.isSafeInteger(a.activityNumber)||a.activityNumber<1||activityNumbers.has(a.activityNumber))throw Error('Id numérico de actividad inválido o duplicado.');activityNumbers.add(a.activityNumber);}
  else throw Error('Falta el Id numérico de actividad.');
 }
 if(!Number.isSafeInteger(planning.meta?.nextActivityNumber)||planning.meta.nextActivityNumber<=Math.max(0,...activityNumbers))throw Error('El siguiente Id de actividad no es válido.');
 if(planning.categories.some(c=>c.id==='sin_clasificar'))throw Error('Sin clasificar no es una categoría guardada.');
 if(planning.calendars!==undefined){
  if(!Array.isArray(planning.calendars))throw Error('Calendarios de consulta inválidos.');
  const ids=new Set(),names=new Set();
  for(const c of planning.calendars){parseDate(c.start);parseDate(c.end);if(!c.id||!c.name||ids.has(c.id)||(c.status!==undefined&&!['borrador','publicado'].includes(c.status))||(!c.deletedAt&&(c.status||'publicado')==='publicado'&&names.has(activityNameKey(c.name)))||c.end<c.start||(c.type&&!['academic','administrative'].includes(c.type))||(c.activityIds!==undefined&&(!Array.isArray(c.activityIds)||c.activityIds.some(id=>typeof id!=='string'))))throw Error('Calendario de consulta inválido.');ids.add(c.id);if(!c.deletedAt&&(c.status||'publicado')==='publicado')names.add(activityNameKey(c.name))/* R49: un borrador privado puede repetir el nombre de otro borrador que su autor no ve; al publicar se revisa */;}
 }
 validateCalendarOwnership(planning);
 if(planning.almanaque!==undefined)validateAlmanac(planning.almanaque);
 const directionIds=new Set(planning.directions.map(x=>x.id));
 if(directionIds.size!==planning.directions.length||planning.areas.some(a=>!directionIds.has(a.directionId)))throw Error('Dirección o área inválida.');
 return true;
}
/** Adapta una copia del JSON limpio al modelo editable, uniendo referencias compatibles de la misma actividad. */
export function createReferencePlanning(sourceCalendars=createSourceCalendars(),almanac=createSourceAlmanac()){
 const periods=defaultPeriods();
 const activities=sourceCalendars.flatMap(calendar=>calendar.activities.map(original=>{
  const origin={file:sourceFileOf(calendar.id),sheet:original.sheet,cells:[...original.cells],calendarId:calendar.id,calendarTitle:calendar.name,originalActivityId:original.id,originalTitle:original.title,category:original.category,start:original.start,end:original.end};
  return {
   id:original.id,title:original.title,category:original.category,start:original.start,end:original.end,
   calendarIds:[calendar.id],audience:['registro','cierre'].includes(original.category)?'internal':'public',
   responsibilityType:'area',responsibleAreaId:null,collaboratorAreaIds:[],
   predecessorIds:[],deletedAt:null,source:{...origin,kind:'excel-reference',origins:[origin]}
  };
 }));
 const planning={schemaVersion:1,periods,activities,
  calendars:sourceCalendars.map(c=>({id:c.id,sourceCalendarId:c.id,name:c.name,group:c.group,type:'academic',start:c.start,end:c.end,status:'publicado'})),
  almanaque:sortHolidays(almanac.map(h=>({id:'almanaque:'+h.date,nombre:h.title,tipo:'feriado',recurrencia:'ninguna',desde:h.date,hasta:h.date,calendars:[...h.calendars]}))),
  directions:structuredClone(DEMO_DIRECTIONS),areas:[],categories:[],history:[],annotations:[],
  meta:{origin:excelSources[0].file,source:structuredClone(excelSources[0]),referenceCount:sourceCalendars.length,initialActivityCount:activities.length,nextActivityNumber:activities.length+1}
 };
 const assigned=prepareDemoAssignments(prepareDemoPlanning(planning));
 const merged=mergeActivities(assigned.activities);
 const numbers=new Map([...merged.activities].sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title,'es')||a.id.localeCompare(b.id)).map((a,i)=>[a.id,i+1]));
 const prepared=prepareDemoPeople(preparePeopleCatalog({...assigned,activities:merged.activities.map(a=>({...a,activityNumber:numbers.get(a.id)})),meta:{...assigned.meta,initialActivityCount:merged.activities.length,mergedActivityCount:merged.activities.length,excelRecordCount:merged.recordCount,nextActivityNumber:merged.activities.length+1,mergeConflicts:merged.conflicts,mergeAreaConflicts:merged.areaConflicts}}));
 const complete=addSourceActivityParents(prepared,sourceCalendars);
 validatePlanning(complete);return complete;
}
/** Los tramos consultan cruces inclusivos de fechas; los vínculos heredados no intervienen. */
export const belongsToCalendar=(activity,id,planning)=>{
 if(Array.isArray(activity.calendarIds))return activity.calendarIds.includes(id);
 const c=planning?.calendars?.find(c=>c.id===id);
 return c?.activityIds?c.activityIds.includes(activity.id):(activity.source?.origins||[]).some(origin=>origin.calendarId===id)||activity.source?.calendarId===id;
};
export function queryRange(planning,{scope='year',year=initialYear(planning),periodId=null,calendarId=null,calendarIds=calendarId?[calendarId]:[],from='',to='',role='publico',importantIds=[]}={}){
 if(scope==='favorites'){
  if(role!=='alumno')return null;
  const favorites=planning.activities.filter(a=>canViewActivity(a,planning,role)&&importantIds.includes(a.id));
  return favorites.length?{start:favorites.reduce((v,a)=>a.start<v?a.start:v,favorites[0].start),end:favorites.reduce((v,a)=>a.end>v?a.end:v,favorites[0].end)}:null;
 }
 if(scope==='year')return {start:`${year}-01-01`,end:`${year}-12-31`};
 if(scope==='period'){const p=planning.periods.find(p=>p.id===periodId);return canViewPeriod(p,role)?periodDateRange(p):null;}
 if(scope==='calendar'){
  const calendars=planning.calendars?.filter(c=>calendarIds.includes(c.id)&&canViewCalendar(c,role,planning))||[];
  return calendars.length?{start:calendars.reduce((v,c)=>c.start<v?c.start:v,calendars[0].start),end:calendars.reduce((v,c)=>c.end>v?c.end:v,calendars[0].end)}:null;
 }
 if(scope==='dates'){try{parseDate(from);parseDate(to);return from<=to?{start:from,end:to}:null;}catch{return null;}}
 return null;
}
export const activityNameKey=title=>visibleVocabulary(title).normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/gu,' ').toLocaleLowerCase('es');
/** Normaliza también las claves guardadas cuando la presentación decía «tramo». */
export const activityNameKeys=names=>[...new Set((names||[]).map(activityNameKey))];
export function activityNameOptions(activities){
 const names=new Map();
 for(const a of activities){const key=activityNameKey(a.title);if(!names.has(key))names.set(key,{key,title:a.title,count:0});names.get(key).count++;}
 return [...names.values()].sort((a,b)=>a.title.localeCompare(b.title,'es'));
}
export const queryOptions=ui=>({scope:ui.timeScope==='period'?'period':timeQuery(ui).scope,year:ui.year,periodId:ui.periodId,calendarIds:selectedCalendarIds(ui),from:ui.dateFrom,to:ui.dateTo,areaIds:ui.role==='administrativo'?ui.organizationAreaIds||[]:[],viewScope:ui.viewScope,categories:ui.unifiedNameSelection?[]:ui.categoryFilters,activityNames:ui.activityNameFilters,activityIds:ui.activityFilterIds||[],activityNamesRestricted:ui.unifiedNameSelection?false:!!ui.activityNamesRestricted,audience:'both',role:ui.role,importantIds:ui.importantActivityIds,onlyFavorites:ui.role==='alumno'&&(ui.onlyFavorites===true||ui.timeScope==='favorites'),month:ui.view==='gantt'?null:ui.visibleMonth});
export function visibleActivities(planning,{scope='year',year=initialYear(planning),periodId=null,calendarId=null,calendarIds=calendarId?[calendarId]:[],from='',to='',directionId='all',areaId='all',areaIds=[],categories=[],activityNames=[],activityIds=[],activityNamesRestricted=false,audience='both',role='publico',viewScope='all',importantIds=[],onlyFavorites=false,month=null}={}){
 const names=new Set(activityNameKeys(activityNames));
 const range=queryRange(planning,{scope,year,periodId,calendarIds,from,to,role,importantIds});
 const calendars=planning.calendars?.filter(c=>calendarIds.includes(c.id)&&canViewCalendar(c,role,planning))||[];
 return planning.activities.filter(a=>canViewActivity(a,planning,role))
  .filter(a=>range&&overlaps(a.start,a.end,range.start,range.end))
  .filter(a=>!calendarIds.length||calendars.some(c=>c.start<=range.end&&c.end>=range.start&&belongsToCalendar(a,c.id,planning)&&overlaps(a.start,a.end,c.start>range.start?c.start:range.start,c.end<range.end?c.end:range.end)))
  .filter(a=>!month||month==='all'||a.start.slice(0,7)<=month&&a.end.slice(0,7)>=month)
  .filter(a=>role==='administrativo'||a.audience==='public')
  .filter(a=>scope!=='favorites'||role==='alumno'&&importantIds.includes(a.id))
  .filter(a=>!onlyFavorites||role==='alumno'&&importantIds.includes(a.id))
  .filter(a=>audience==='both'||a.audience===audience)
  .filter(a=>!activityIds.length||activityIds.includes(a.id))
  .filter(a=>!categories.length||categories.includes(a.category)||a.category===null&&categories.includes('sin_clasificar'))
  .filter(a=>(!activityNamesRestricted&&!names.size)||names.has(activityNameKey(a.title)))
  .filter(a=>belongsToView(a,planning,role!=='administrativo'?'all':viewScope))
  .filter(a=>!areaIds.length||involvedAreaIds(a).some(id=>areaIds.includes(id)))
  .filter(a=>areaId==='all'||areaId==='unassigned'&&!involvedAreaIds(a).length||involvedAreaIds(a).includes(areaId))
  .filter(a=>directionId==='all'||involvedAreaIds(a).some(id=>planning.areas.some(area=>area.id===id&&area.directionId===directionId)))
  .sort((a,b)=>a.start.localeCompare(b.start)||a.title.localeCompare(b.title));
}
export const eventPeriod=(planning,activity)=>planning.periods.find(p=>p.id===activity.periodId)||null;
export const activeYears=planning=>{
 const years=new Set();
 for(const p of planning.periods)for(let y=Number(p.start.slice(0,4));y<=Number(p.end.slice(0,4));y++)years.add(y);
 for(const a of planning.activities)if(!a.deletedAt)for(let y=Number(a.start.slice(0,4));y<=Number(a.end.slice(0,4));y++)years.add(y);
 return [...years].sort((a,b)=>a-b);
};
/** Abre el año actual si tiene actividades; en otro caso, el primero con datos. */
export function initialYear(planning,currentYear=new Date().getFullYear()){
 const years=new Set();
 for(const a of planning.activities)if(!a.deletedAt)for(let y=Number(a.start.slice(0,4));y<=Number(a.end.slice(0,4));y++)years.add(y);
 return years.has(currentYear)?currentYear:years.size?Math.min(...years):currentYear;
}
export function changeSet(before,after){
 const keys=['parentId','title','category','start','end','audience','responsibleAreaId','collaboratorAreaIds','responsibilityType','calendarIds','predecessorIds','acceptedOverlapIds','responsiblePersonId','collaboratorPersonIds'];
 return Object.fromEntries(keys.filter(k=>JSON.stringify(before?.[k])!==JSON.stringify(after?.[k])).map(k=>[k,{from:before?.[k]??null,to:after?.[k]??null}]));
}
