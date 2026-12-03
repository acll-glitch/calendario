import {createHash} from 'node:crypto';
const compare=(a,b)=>a<b?-1:a>b?1:0;
export const recordKey=(calendar,record)=>JSON.stringify([calendar.id,record.title,record.category,record.start,record.end]);
const meaning=(calendar,record)=>JSON.stringify([calendar.id,record.title,record.category]);
/** Igualdad exacta pedida: calendario + título + categoría + inicio + fin. */
export function unionCalendars(imports){
 const calendars=new Map(),records=new Map(),sheets=[],sources=[],dateGroups=new Map();
 for(const [fileIndex,input] of imports.entries()){
  const {file,sha256}=input.dataset;const source={file,sha256,visibleSheets:input.visibleSheets||input.dataset.calendars.map(c=>c.source.sheet),hiddenSheets:input.excludedSheets||[]};sources.push(source);
  for(const calendar of input.dataset.calendars){
   let target=calendars.get(calendar.id);
   if(!target){target={...structuredClone(calendar),activities:[],source:{...structuredClone(calendar.source),sources:[],legend:[],paymentTables:[]}};calendars.set(calendar.id,target);}
   const ledger={file,sheet:calendar.source.sheet,section:calendar.source.section||null,read:calendar.activities.length,repeated:0,unique:0};sheets.push(ledger);
   const prefix=fileIndex?`f${fileIndex+1}-${calendar.source.section||calendar.source.sheet}:`:'';
   const provenance={file,sha256,sheet:calendar.source.sheet,section:calendar.source.section||null,header:calendar.source.header,coverage:calendar.source.coverage,weekLabels:calendar.weekLabels,notes:calendar.source.notes,legend:calendar.source.legend,paymentTables:calendar.source.paymentTables||[]};target.source.sources.push(structuredClone(provenance));
   target.source.legend.push(...calendar.source.legend.map(legend=>({...structuredClone(legend),id:prefix+legend.id,file,sheet:calendar.source.sheet,cell:legend.id})));
   target.source.paymentTables.push(...(calendar.source.paymentTables||[]).map(row=>({...structuredClone(row),file,sheet:calendar.source.sheet,section:calendar.source.section||null})));
   target.source.notes=[...new Set([...target.source.notes,...calendar.source.notes])];
   for(const activity of calendar.activities){
    const key=recordKey(calendar,activity),groupKey=meaning(calendar,activity),origin={...structuredClone(activity.source),file,sha256,section:calendar.source.section||null,legendId:activity.source.legendId?prefix+activity.source.legendId:null};
    const previous=records.get(key);
    if(previous){ledger.repeated++;previous.source.origins.push(origin);}
    else{
     ledger.unique++;
     const record={...structuredClone(activity),id:'xls-'+createHash('sha256').update(key).digest('hex').slice(0,16),source:{...origin,origins:[origin]}};records.set(key,record);target.activities.push(record);
    }
    if(!dateGroups.has(groupKey))dateGroups.set(groupKey,{calendarId:calendar.id,calendar:calendar.title,title:activity.title,category:activity.category,versions:new Map()});
    const group=dateGroups.get(groupKey);if(!group.versions.has(file))group.versions.set(file,new Map());group.versions.get(file).set(JSON.stringify([activity.start,activity.end]),{start:activity.start,end:activity.end,cells:activity.source.cells,sheet:calendar.source.sheet,section:calendar.source.section||null});
   }
  }
 }
 const conflicts=[];
 for(const group of dateGroups.values())if(group.versions.size>1){
  const versions=[...group.versions].map(([file,ranges])=>({file,dates:[...ranges.values()].sort((a,b)=>compare(a.start,b.start)||compare(a.end,b.end))}));
  const keys=versions.map(version=>JSON.stringify(version.dates.map(({start,end})=>[start,end])));
  if(new Set(keys).size>1)conflicts.push({...group,versions});
 }
 const result=[...calendars.values()].sort((a,b)=>compare(a.id,b.id));
 for(const calendar of result)calendar.activities.sort((a,b)=>compare(a.start,b.start)||compare(a.title,b.title)||compare(a.end,b.end)||compare(a.id,b.id));
 result.sort((a,b)=>Number(b.id==='excel-2026-v1-1')-Number(a.id==='excel-2026-v1-1'));
 return {schemaVersion:1,sources,calendars:result,audit:{sheets,conflicts:conflicts.sort((a,b)=>compare(a.calendarId,b.calendarId)||compare(a.title,b.title)),notes:imports.flatMap(input=>input.reports.map(report=>({file:input.dataset.file,...report})))}};
}
