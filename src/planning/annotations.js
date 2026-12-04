import {parseDate} from '../utils/dates.js';
import {currentUser,effectiveDirectionId,userRank,userById} from './users.js';
import {selectedCalendarIds} from './calendarSelection.js';

export const annotationTypes=Object.freeze({MA:'Marca',NO:'Nota'});
export const annotationDirectionId=(planning,a)=>a.areaId?planning.areas.find(area=>area.id===a.areaId)?.directionId||null:a.directionId;
export const annotationsEnabled=ui=>ui.role==='administrativo'&&ui.page!=='public';
export function annotationContent(value){
 if(typeof value!=='string'||!value.trim()||[...value].length>150)throw Error('El contenido es obligatorio y admite hasta 150 caracteres.');
 return value.trim();
}
export function annotationOrigin(planning,user,{type,directionId=null,calendarId=null,calendarIds=[]}={}){
 if(!Object.hasOwn(annotationTypes,type))throw Error('Tipo de anotación no válido.');
 const rank=userRank(user);
 if(!['trabajador','director','administrador-general'].includes(rank)||rank==='trabajador'&&!user.areaId)throw Error('Usuario sin origen autorizado.');
 const areaId=rank==='trabajador'?user.areaId:null;
 directionId=areaId?null:rank==='director'?user.directionId:directionId;
 if(areaId&&!planning.areas.some(a=>a.id===areaId&&!a.deletedAt&&a.active!==false))throw Error('El usuario necesita un área activa.');
 if(!areaId&&!planning.directions.some(d=>d.id===directionId&&!d.deletedAt&&d.active!==false))throw Error('Elige una dirección.');
 if(type==='NO'&&areaId){
  calendarId=calendarId||(calendarIds.length===1?calendarIds[0]:null);
  if(!calendarId||!calendarIds.includes(calendarId)||!planning.calendars.some(c=>c.id===calendarId&&!c.deletedAt))throw Error('Debes elegir un calendario.');
 }else calendarId=null;
 return {areaId,directionId,calendarId};
}
export function assertUniqueMark(planning,annotation){
 if(annotation.type!=='MA')return;
 const directionId=annotationDirectionId(planning,annotation);
 if((planning.annotations||[]).some(a=>a.id!==annotation.id&&a.type==='MA'&&a.start===annotation.start&&annotationDirectionId(planning,a)===directionId)){
  const name=planning.directions.find(d=>d.id===directionId)?.name||directionId;
  throw Error(`Ya hay una marca de ${name} el ${annotation.start.split('-').reverse().join('/')}.`);
 }
}
/** ANTCNES_TRAMOS: CK a CK7, referencias e identidad de la constancia. */
export function validateAnnotation(a,planning){
 if(!a||typeof a.id!=='string'||!a.id||!Object.hasOwn(annotationTypes,a.type))throw Error('Anotación o tipo no válido.');
 annotationContent(a.content);parseDate(a.start);parseDate(a.end);
 if(a.end<a.start)throw Error('La fecha final no puede ser anterior al inicio.');
 if(a.type==='MA'&&a.start!==a.end)throw Error('La marca debe ocupar un solo día.');
 if(!((typeof a.areaId==='string'&&a.areaId&&a.directionId===null)||(typeof a.directionId==='string'&&a.directionId&&a.areaId===null)))throw Error('El origen debe ser un área o una dirección, exclusivamente.');
 if(a.areaId&&!planning.areas.some(area=>area.id===a.areaId)||a.directionId&&!planning.directions.some(d=>d.id===a.directionId))throw Error('Origen de anotación no válido.');
 if(a.type==='NO'&&a.areaId){if(typeof a.calendarId!=='string'||!planning.calendars.some(c=>c.id===a.calendarId))throw Error('La nota de área necesita un calendario.');}
 else if(a.calendarId!==null)throw Error('Las marcas y notas de dirección no llevan calendario.');
 if(typeof a.authorId!=='string'||!a.authorId||typeof a.authorName!=='string'||!a.authorName.trim()||!Number.isFinite(Date.parse(a.createdAt))||!Number.isFinite(Date.parse(a.modifiedAt)))throw Error('Autor o fechas de auditoría no válidos.');
 assertUniqueMark(planning,a);return a;
}
export function validateAnnotations(planning){
 if(!Array.isArray(planning.annotations))throw Error('Colección de anotaciones no válida.');
 const ids=new Set();for(const a of planning.annotations){validateAnnotation(a,planning);if(ids.has(a.id))throw Error('Anotaciones duplicadas.');ids.add(a.id);}
 return true;
}
export const canViewAnnotation=(planning,user,a)=>!!a&&userRank(user)!=='consultor'&&(userRank(user)==='administrador-general'||effectiveDirectionId(planning,user)===annotationDirectionId(planning,a));
export const canEditAnnotation=(planning,user,a)=>!!a&&a.authorId===user?.id&&canViewAnnotation(planning,user,a);
export const canMoveAnnotation=(planning,user,a)=>!!a&&a.type==='MA'&&(canEditAnnotation(planning,user,a)||userRank(user)==='director'&&canViewAnnotation(planning,user,a));
export function canDeleteAnnotation(planning,user,a){
 if(!a)return false;
 if(userRank(user)==='administrador-general'||canEditAnnotation(planning,user,a)||userRank(user)==='director'&&canViewAnnotation(planning,user,a))return true;
 const author=userById(planning,a.authorId);
 // Si el autor salió de la dirección, su área original puede eliminar, sin editar.
 return !!a.areaId&&user?.areaId===a.areaId&&(!author||effectiveDirectionId(planning,author)!==annotationDirectionId(planning,a));
}
export function visibleAnnotations(planning,ui){
 if(!annotationsEnabled(ui))return [];
 const user=currentUser(planning,ui.currentUserId),ids=selectedCalendarIds(ui);
 return (planning.annotations||[]).filter(a=>canViewAnnotation(planning,user,a)&&(!a.calendarId||planning.calendars.some(c=>c.id===a.calendarId&&!c.deletedAt)&&(!ids.length||ids.includes(a.calendarId))));
}
/** Proyección de datos para la página pública: ninguna anotación llega a su Store. */
export const planningForAnnotations=(planning,include)=>include?planning:{...planning,annotations:[],history:planning.history.filter(entry=>entry.entityType!=='annotation')};
export function createAnnotation(planning,user,data,{id,now,calendarIds=[]}){
 const origin=annotationOrigin(planning,user,{...data,calendarIds});
 const a={id,type:data.type,content:annotationContent(data.content),start:data.start,end:data.end||data.start,...origin,authorId:user.id,authorName:user.name,createdAt:now,modifiedAt:now};
 return validateAnnotation(a,planning);
}
export function editAnnotation(planning,user,id,patch,now){
 const before=planning.annotations.find(a=>a.id===id);
 if(!canEditAnnotation(planning,user,before))throw Error('Solo el autor autorizado puede editar esta anotación.');
 for(const key of Object.keys(patch))if(!['content','end'].includes(key)&&patch[key]!==before[key])throw Error('El tipo, el origen y la fecha inicial no cambian.');
 const after={...before,...(Object.hasOwn(patch,'content')?{content:annotationContent(patch.content)}:{}),...(Object.hasOwn(patch,'end')?{end:patch.end}:{}),modifiedAt:now};
 validateAnnotation(after,planning);return {before,after};
}
export function moveAnnotation(planning,user,id,start,now){
 const before=planning.annotations.find(a=>a.id===id);
 if(!canMoveAnnotation(planning,user,before))throw Error('No puedes mover esta marca.');
 const after={...before,start,end:start,modifiedAt:now};validateAnnotation(after,planning);return {before,after};
}
