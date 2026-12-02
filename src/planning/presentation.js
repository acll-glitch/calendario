import {readableCalendarText,calendarLabel} from './calendarCatalog.js';
import {canViewCalendar} from './access.js';
/** Etiquetas de presentación: nunca mutan periodos ni asociaciones existentes. */
export function periodOptionLabel(period){
 if(!period)return '';
 if(period.sourceCalendarId)return visibleVocabulary(period.name);
 const code=String(period.code||'').trim();
 const name=String(period.name||'').trim();
 if(!name||name.toLocaleLowerCase('es')===code.toLocaleLowerCase('es')||['periodo','tramo'].some(label=>name.toLocaleLowerCase('es')===`${label} ${code}`.toLocaleLowerCase('es')))return code;
 return `${code} · ${visibleVocabulary(name)}`;
}

/** Identificadores estables; mostrar etiquetas referenciales incluso sobre datos locales V1. */
export const referenceDirectionNames=Object.freeze({
 'direccion-1':'Dirección de Formación Humana y Vida Comunitaria',
 'direccion-2':'Dirección Académica',
 'direccion-3':'Dirección de Gestión Académica y Tecnologías',
 'direccion-4':'Dirección Administrativa y Financiera',
 'direccion-5':'Dirección de Marketing y Gestión Comercial'
});
export function directionOptionLabel(direction){
 if(!direction)return '';
 const oldName=`Dirección ${String(direction.id||'').replace('direccion-','')}`;
 return direction.name===oldName?(referenceDirectionNames[direction.id]||direction.name):direction.name;
}

/** Cambia solo la presentación de títulos importados.
 * R22: la migración limpia los nombres de área; reemplaza quitar el sufijo de nombres solo al mostrarlos. */
export const visibleVocabulary=value=>/^Consolidado del (?:tramo|periodo) académico$/iu.test(String(value))?'Consolidado del periodo académico':readableCalendarText(value).replace(/\bInicio del (?:tramo|periodo)\b/giu,'Inicio del periodo').replace(/\btramos?\b/giu,word=>(word[0]==='T'?'Periodo':'periodo')+(word.toLowerCase().endsWith('s')?'s':''));
export const periodTypeLabel=period=>period?.type==='administrative'?'Administrativo':'Académico';
function visibleOrigins(activity,{planning=null,role='administrativo'}={}){
 const hidden=new Set((planning?.periods||[]).filter(p=>p.type==='administrative').map(p=>p.sourceCalendarId).filter(Boolean));
 return (activity.source?.origins||[]).filter(origin=>role==='administrativo'||!hidden.has(origin.calendarId));
}
export const activityGroups=(activity,context)=>context?.planning&&Array.isArray(activity.calendarIds)?context.planning.calendars.filter(c=>activity.calendarIds.includes(c.id)&&canViewCalendar(c,context.role)).map(c=>c.name):[...new Set(visibleOrigins(activity,context).map(origin=>calendarLabel(origin.calendarId,origin.calendarTitle)).filter(Boolean))];

export function activityProvenance(activity,context){
 const origins=visibleOrigins(activity,context);
 if(!origins.length)return activity.source?.origins?.length?'Registro':activity.source?.calendarTitle||'Registro manual';
 const sheets=new Map();
 for(const origin of origins){
  const sheet=origin.sheet||origin.calendarTitle;
  if(!sheets.has(sheet))sheets.set(sheet,new Set());
  for(const cell of origin.cells||[])sheets.get(sheet).add(cell);
 }
 return [...sheets].map(([sheet,cells])=>`${sheet}${cells.size?' · '+[...cells].join(', '):''}`).join('; ');
}
