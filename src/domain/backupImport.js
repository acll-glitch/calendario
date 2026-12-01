import {validateCalendars} from './calendarValidator.js';
import {activityCategories} from './activityCategories.js';
import {validatePeriodDefinitions,validateCustomAreas} from './periodDefinitions.js';
export const maxBackupBytes=10*1024*1024;
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
function source(value){
  if(value===undefined)return;
  if(!object(value))throw Error('Los metadatos del respaldo no son válidos.');
  if(value.notes!==undefined&&(!Array.isArray(value.notes)||value.notes.some(note=>typeof note!=='string')))throw Error('Las observaciones del respaldo no son válidas.');
  if(value.legend!==undefined&&(!Array.isArray(value.legend)||value.legend.some(item=>!object(item)||typeof item.id!=='string'||typeof item.label!=='string')))throw Error('La leyenda del respaldo no es válida.');
  if(value.appearance!==undefined&&!object(value.appearance))throw Error('Los colores del respaldo no son válidos.');
}
export function prepareBackup(text,organize=calendars=>calendars){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>maxBackupBytes)throw Error('El respaldo debe ocupar como máximo 10 MB.');
  let envelope;try{envelope=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw Error('El archivo no contiene un JSON válido.');}
  if(!object(envelope)||![1,2,3].includes(envelope.version))throw Error('El respaldo debe tener el formato de Calendario Académico, versión 1 o 2.');
  const categories=envelope.version>=2?envelope.categories:undefined;
  const periodDefinitions=envelope.version===3?envelope.periodDefinitions:undefined;
  const customAreas=envelope.version===3?envelope.customAreas:undefined;
  if(envelope.version===3){validatePeriodDefinitions(periodDefinitions);validateCustomAreas(customAreas);}
  if(envelope.version>=2){
    if(!Array.isArray(categories)||categories.length>100)throw Error('Las categorías del respaldo no son válidas.');
    const ids=new Set(),names=new Set(Object.values(activityCategories).filter(c=>!c.custom).map(c=>c.label.toLowerCase()));
    for(const c of categories){
      if(!object(c)||!/^personal_[a-z0-9_-]{1,50}$/i.test(c.id)||typeof c.label!=='string'||!c.label.trim()||c.label.length>70||!/^#[0-9a-f]{6}$/i.test(c.color)||ids.has(c.id)||names.has(c.label.trim().toLowerCase()))throw Error('Hay categorías personalizadas duplicadas o inválidas.');
      ids.add(c.id);names.add(c.label.trim().toLowerCase());
    }
  }
  const allowed=new Set((categories||[]).map(c=>c.id));
  validateCalendars(envelope.calendars,allowed);
  for(const c of envelope.calendars){
    if(c.kind!==undefined&&!['academic','treasury','calendar'].includes(c.kind))throw Error('Hay un tipo de calendario no válido.');
    source(c.source);c.activities.forEach(a=>source(a.source));
    if(c.weekLabels!==undefined&&(!object(c.weekLabels)||Object.values(c.weekLabels).some(v=>v!==null&&(!Number.isInteger(v)||v<0||v>100))))throw Error('Las semanas del calendario no son válidas.');
  }
  const calendars=organize(envelope.calendars);validateCalendars(calendars,allowed);
  for(const c of calendars)if(c.kind==='treasury'){
    if(!/^20\d{2}-(I|II|III)$/.test(c.period)||!calendars.some(parent=>parent.id===c.parentCalendarId&&parent.kind!=='treasury')||c.activities.some(a=>a.category!=='pago'))throw Error('Los calendarios de Tesorería deben contener pagos y estar vinculados a un calendario académico válido.');
  }
  return {calendars,categories,periodDefinitions,customAreas,calendarCount:calendars.length,activityCount:calendars.reduce((sum,c)=>sum+c.activities.length,0)};
}
