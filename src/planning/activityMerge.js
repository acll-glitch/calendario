import {activityNameKey} from './domain.js';

const dateKey=a=>JSON.stringify([activityNameKey(a.title),a.start,a.end]);
const mergeKey=a=>JSON.stringify([dateKey(a),a.responsibleAreaId]);
const setKey=values=>JSON.stringify([...new Set(values||[])].sort());
const compatibleFields=['category','audience','collaboratorAreaIds','collaboratorPersonIds','predecessorIds'];
const value=(a,field)=>field.endsWith('Ids')?setKey(a[field]):a[field];

/** Une referencias antes del reparto de personas demo. No modifica sus entradas.
 * Ante un conflicto conserva separadas todas las referencias de esa clave.
 */
export function mergeActivities(records){
 const buckets=new Map(),dates=new Map(),conflicts=[],areaConflicts=[];
 for(const record of records){
  const key=mergeKey(record),date=dateKey(record);
  if(!buckets.has(key))buckets.set(key,[]);
  buckets.get(key).push(record);
  if(!dates.has(date))dates.set(date,[]);
  dates.get(date).push(record);
 }
 for(const group of dates.values())if(new Set(group.map(a=>a.responsibleAreaId)).size>1)areaConflicts.push({ids:group.map(a=>a.id),title:group[0].title,start:group[0].start,end:group[0].end,areaIds:[...new Set(group.map(a=>a.responsibleAreaId))]});
 const replacements=new Map(),omitted=new Set();
 for(const group of buckets.values()){
  if(group.length<2)continue;
  const first=group[0],fields=compatibleFields.filter(field=>group.some(a=>value(a,field)!==value(first,field)));
  if(fields.length){conflicts.push({ids:group.map(a=>a.id),title:first.title,start:first.start,end:first.end,fields});continue;}
  replacements.set(first.id,{...first,calendarIds:[...new Set(group.flatMap(a=>a.calendarIds||[]))],source:{...first.source,origins:group.flatMap(a=>a.source?.origins||[])}});
  group.slice(1).forEach(a=>omitted.add(a.id));
 }
 return {activities:records.filter(a=>!omitted.has(a.id)).map(a=>structuredClone(replacements.get(a.id)||a)),conflicts,areaConflicts,recordCount:records.length};
}
