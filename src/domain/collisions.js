/** Colisiones o cruces del calendario. Función pura: no lee el DOM ni el Store.
 *
 * a) "almanaque": una actividad que no es "Dictado de clases" cae en uno o más días
 *    no laborables (los días ya vienen expandidos desde el Almanaque).
 * b) "superposicion": dos actividades del mismo calendario y la misma categoría
 *    con fechas superpuestas (una fila por calendario en el que coinciden).
 */
const nameKey=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').trim().replace(/\s+/g,' ').toLowerCase();
export const isClassDictation=activity=>nameKey(activity?.title).startsWith('dictado de clases');
const isDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value);
const usable=activity=>!!activity&&!activity.deletedAt&&isDate(activity.start)&&isDate(activity.end)&&activity.start<=activity.end;
const calendarIdsOf=activity=>Array.isArray(activity.calendarIds)?[...new Set(activity.calendarIds)]:[];

/**
 * @param {{activities?:Array, nonWorkingDays?:Array<{fecha:string,nombre:string,tipo:string}>}} input
 * @returns {Array} filas ordenadas por fecha: {id,type,activityIds,start,end,...}
 */
export function findCollisions({activities=[],nonWorkingDays=[]}={}){
 const list=activities.filter(usable);
 const days=[...nonWorkingDays].filter(day=>isDate(day?.fecha)).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 const rows=[];
 for(const activity of list){
  if(isClassDictation(activity))continue;
  const hits=days.filter(day=>day.fecha>=activity.start&&day.fecha<=activity.end);
  if(!hits.length)continue;
  rows.push({id:`almanaque:${activity.id}`,type:'almanaque',activityIds:[activity.id],start:hits[0].fecha,end:hits.at(-1).fecha,days:hits.map(({fecha,nombre,tipo})=>({fecha,nombre,tipo}))});
 }
 const buckets=new Map();
 for(const activity of list)for(const calendarId of calendarIdsOf(activity)){
  const key=`${calendarId}\u0001${activity.category}`;
  if(!buckets.has(key))buckets.set(key,{calendarId,category:activity.category,items:[]});
  buckets.get(key).items.push(activity);
 }
 for(const {calendarId,category,items} of buckets.values()){
  const sorted=[...items].sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end)||String(a.id).localeCompare(String(b.id)));
  for(let i=0;i<sorted.length;i++)for(let j=i+1;j<sorted.length;j++){
   const a=sorted[i],b=sorted[j];
   if(b.start>a.end)break;
   const start=a.start>b.start?a.start:b.start,end=a.end<b.end?a.end:b.end;
   rows.push({id:`superposicion:${calendarId}:${a.id}:${b.id}`,type:'superposicion',activityIds:[a.id,b.id],calendarId,category,start,end});
  }
 }
 return rows.sort((a,b)=>a.start.localeCompare(b.start)||a.type.localeCompare(b.type)||a.id.localeCompare(b.id));
}
