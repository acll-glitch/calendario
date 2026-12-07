import {parseDate,addDays,formatDate} from '../utils/dates.js';

export function holidayDates(from,to=from,{maxDays=31}={}){
 to=to||from;parseDate(from);parseDate(to);
 if(to<from)throw Error('Hasta debe ser igual o posterior a Desde.');
 const count=Math.round((parseDate(to)-parseDate(from))/86400000)+1;
 if(count>maxDays)throw Error(`El rango puede tener como máximo ${maxDays} días.`);
 return Array.from({length:count},(_,i)=>addDays(from,i));
}
export function groupHolidays(entries=[]){
 const groups=[];
 for(const entry of [...entries].sort((a,b)=>(a.tipo||'feriado').localeCompare(b.tipo||'feriado')||a.nombre.localeCompare(b.nombre)||a.fecha.localeCompare(b.fecha))){
  const last=groups.at(-1);
  if(last&&last.nombre===entry.nombre&&last.tipo===(entry.tipo||'feriado')&&addDays(last.end,1)===entry.fecha){last.end=entry.fecha;last.dates.push(entry.fecha);}
  else groups.push({start:entry.fecha,end:entry.fecha,nombre:entry.nombre,tipo:entry.tipo||'feriado',dates:[entry.fecha]});
 }
 return groups.sort((a,b)=>a.start.localeCompare(b.start)||a.tipo.localeCompare(b.tipo));
}
export function holidayRangeLabel(from,to=from){
 if(from===to)return formatDate(from);
 if(from.slice(0,7)===to.slice(0,7))return `${Number(from.slice(-2))}–${formatDate(to)}`;
 return `${formatDate(from)} – ${formatDate(to)}`;
}
