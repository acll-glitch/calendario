import {addDays,parseDate} from '../utils/dates.js';

const DAY_MS=86_400_000;
const dayDistance=(from,to)=>Math.round((parseDate(to)-parseDate(from))/DAY_MS);
const firstOfMonth=(year,month)=>new Date(Date.UTC(year,month,1,12)).toISOString().slice(0,10);
const lastOfMonth=(year,month)=>new Date(Date.UTC(year,month+1,0,12)).toISOString().slice(0,10);
const firstMonthByPeriod=Object.freeze({I:2,II:7,III:9});

function bounds(activities){
 if(!activities.length)return null;
 const min=activities.reduce((v,a)=>a.start<v?a.start:v,activities[0].start);
 const max=activities.reduce((v,a)=>a.end>v?a.end:v,activities[0].end);
 const d1=parseDate(min),d2=parseDate(max);
 return {from:firstOfMonth(d1.getUTCFullYear(),d1.getUTCMonth()),to:lastOfMonth(d2.getUTCFullYear(),d2.getUTCMonth())};
}

/** La vista Año muestra exactamente doce meses consecutivos.
 * Un único periodo desplaza el inicio al primer mes de sus actividades;
 * con varios periodos se mantiene el año de navegación como referencia.
 * Meses usa siempre el intervalo real de las actividades seleccionadas.
 */
export function getGanttTimeline(ui,activities){
 if(ui.planningRange){
  const range=ui.planningRange,focus=typeof ui.visibleMonth==='string'&&/^\d{4}-\d{2}$/.test(ui.visibleMonth)?ui.visibleMonth:range.from.slice(0,7);
  const [y,m]=focus.split('-').map(Number),first=firstOfMonth(y,m-1);
  if(ui.ganttScale==='month')return {from:first,to:lastOfMonth(y,m-1),px:20,major:'month'};
  if(ui.ganttScale==='weeks'){const start=addDays(first,-((parseDate(first).getUTCDay()+6)%7));return {from:start,to:addDays(start,27),px:20,major:'weeks'};}
  if(ui.ganttScale==='year'){const [yy,mm]=range.from.split('-').map(Number);return {from:firstOfMonth(yy,mm-1),to:lastOfMonth(yy,mm+10),px:1.6,major:'year'};}
  return {...range,px:20,major:'months',allDays:true};
 }
 const year=ui.year;
 const periodMonth=firstMonthByPeriod[ui.selectedPeriods?.[0]?.split('-').pop()]??2;
 const yearActivities=activities.filter(a=>a.start.slice(0,4)===String(year)||a.end.slice(0,4)===String(year));
 const firstInYear=yearActivities.length
  ?Math.min(...yearActivities.map(a=>Math.max(0,Number((a.start.slice(0,4)===String(year)?a.start:a.end).slice(5,7))-1)))
  :periodMonth;
 const month=Number.isInteger(ui.visibleMonth)?ui.visibleMonth:firstInYear;
 const range=bounds(activities),single=(ui.selectedPeriods||[]).length===1;
 if(ui.ganttScale==='year'){
  const start=single&&range?range.from:`${year}-01-01`;
  const y=Number(start.slice(0,4)),m=Number(start.slice(5,7))-1;
  return {from:start,to:lastOfMonth(y,m+11),px:1.6,major:'year'};
 }
 if(ui.ganttScale==='months'&&ui.periodRange){
  return {from:ui.periodRange.from,to:ui.periodRange.to,px:3.2,major:'months'};
 }
 if(ui.ganttScale==='months'){
  return range?{...range,px:3.2,major:'months'}:{from:`${year}-01-01`,to:`${year}-12-31`,px:3.2,major:'months'};
 }
 if(ui.ganttScale==='month')return {from:firstOfMonth(year,month),to:lastOfMonth(year,month),px:20,major:'month'};
 const first=firstOfMonth(year,month),offset=(parseDate(first).getUTCDay()+6)%7,start=addDays(first,-offset);
 return {from:start,to:addDays(start,27),px:20,major:'weeks'};
}

/** Dimensiona el cronograma usando los días reales y el ancho disponible.
 * Mantiene una columna mínima en pantallas muy estrechas para permitir desplazamiento.
 */
export function fitGanttTimeline(range,containerWidth,taskWidth){
 const days=dayDistance(range.from,range.to)+1;
 const available=Math.max(240,Math.floor(containerWidth-taskWidth-4));
 const minPx=range.allDays?20:range.major==='year'?1.35:range.major==='months'?2.6:18;
 const px=Math.max(minPx,available/days);
 return {...range,px,days,width:Math.ceil(px*days)};
}

export function isInsideGanttRange(activity,range){return activity.start<=range.to&&activity.end>=range.from;}
export function ganttDayOffset(from,to){return dayDistance(from,to);}
