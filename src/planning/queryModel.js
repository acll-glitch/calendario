import {createSourceCalendars} from '../data/calendarData.js';
import {addDays} from '../utils/dates.js';
import {calendarCatalog} from './calendarCatalog.js';
import {prepareDependencyDemo} from './dependencies.js';
function preparePeriodStarts(planning,sources){
 if(planning.meta?.periodStartVersion===1)return planning;
 const admission='excel-2026-v1-0',targets={'2026-03-24':'excel-2026-v1-2','2026-04-20':'excel-2026-v1-3','2026-08-31':'excel-2026-v1-4'};
 const fromAdmission=a=>(a.source?.origins||[]).some(o=>o.calendarId===admission)||a.source?.calendarId===admission;
 const calendars=[...planning.calendars];
 if(!calendars.some(c=>c.id===admission)&&sources.some(c=>c.id===admission))calendars.push({id:admission,sourceCalendarId:admission,name:'Admisión 2026',group:'Admisión',type:'academic' /* R22: reemplaza Solo administración. */,start:'2026-01-01',end:'2026-12-30'});
 const activities=planning.activities.map(a=>{
  if(!fromAdmission(a))return a;
  const isStart=a.category==='inicio'&&targets[a.start];
  const ids=[...(a.calendarIds||[]),...(calendars.some(c=>c.id===admission)?[admission]:[]),...(isStart&&calendars.some(c=>c.id===targets[a.start])?[targets[a.start]]:[])];
  return {...a,...(isStart&&/^Inicio del (?:tramo|periodo)$/i.test(a.title)?{title:'Inicio del periodo'}:{}),calendarIds:[...new Set(ids)]};
 });
 return {...planning,calendars,activities,meta:{...planning.meta,periodStartVersion:1}};
}
function prepareCalendars(planning){
 if(planning.meta?.calendarModelVersion===2)return planning;
 const sources=createSourceCalendars();
 const calendars=(planning.calendars||[]).map(c=>({...c,name:calendarCatalog[c.sourceCalendarId||c.id]?.name||c.name,type:c.type||'academic',group:c.group||calendarCatalog[c.sourceCalendarId||c.id]?.group||'Creados',start:sources.find(s=>s.id===(c.sourceCalendarId||c.id))?.start||c.start}));
 const activities=planning.activities.map(a=>({...a,calendarIds:a.calendarIds||calendars.filter(c=>c.activityIds?c.activityIds.includes(a.id):(a.source?.origins||[]).some(o=>o.calendarId===c.id)||a.source?.calendarId===c.id).map(c=>c.id)}));
 return {...planning,calendars,activities,meta:{...planning.meta,calendarModelVersion:2}};
}

export const defaultPeriods=()=>[
 {id:'ref-period-2026-I',code:'2026-I',name:'2026-I',type:'academic',start:'2026-03-23',end:'2026-08-09'},
 {id:'ref-period-2026-II',code:'2026-II',name:'2026-II',type:'academic',start:'2026-08-24',end:'2026-12-20'},
 {id:'ref-period-2026-III',code:'2026-III',name:'2026-III',type:'academic',start:'2026-10-24',end:'2027-02-12'},
 {id:'ref-period-admission-2026',code:'2026-ADM',name:'Admisión 2026',type:'academic',start:'2026-01-01',end:'2026-12-30',sourceCalendarId:'excel-2026-v1-0'}
];

/** Cambia solo el modelo de consulta; conserva actividades, historial y categorías. */
export function prepareQueryModel(planning,sources=createSourceCalendars()){
 if(planning.meta?.queryModelVersion===1)return prepareDependencyDemo(preparePeriodStarts(prepareCalendars(planning),sources));
 const periods=defaultPeriods();
 for(const period of planning.periods||[])if(!period.sourceCalendarId&&!period.id.startsWith('ref-period-')&&!periods.some(p=>p.id===period.id||p.code===period.code))periods.push(period);
 const calendars=sources.filter(c=>c.id!=='excel-2026-v1-0'&&c.title!=='Admisión 2026').map(source=>{
  const activities=planning.activities.filter(a=>(a.source?.origins||[]).some(origin=>origin.calendarId===source.id)||a.source?.calendarId===source.id);
  return {id:source.id,name:source.title.replace(/ \(provisional\)$/,''),sourceCalendarId:source.id,
   start:activities.length?activities.reduce((value,a)=>a.start<value?a.start:value,activities[0].start):source.start,
   end:activities.length?activities.reduce((value,a)=>a.end>value?a.end:value,activities[0].end):addDays(source.start,source.weeks*7-1)};
 });
 return prepareDependencyDemo(preparePeriodStarts(prepareCalendars({...planning,periods,calendars,meta:{...planning.meta,queryModelVersion:1}}),sources));
}
