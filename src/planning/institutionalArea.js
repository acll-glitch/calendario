export const INSTITUTIONAL_AREA_ID='area-institucional';
export const institutionalArea=p=>p.areas.find(a=>a.id===INSTITUTIONAL_AREA_ID||a.name.trim().toLocaleLowerCase('es')==='institucional');
export function restoreActivityAreas(a,p){
 if(!a)return a;
 const {areaIds,...rest}=a;
 if(a.responsibleAreaId!==undefined)return {...rest,collaboratorAreaIds:a.collaboratorAreaIds||[]};
 return {...rest,responsibilityType:'area',responsibleAreaId:areaIds?.[0]||institutionalArea(p).id,collaboratorAreaIds:[...new Set(areaIds?.slice(1)||[])].filter(id=>id!==areaIds?.[0])};
}
export function prepareInstitutionalArea(p){
 const old=a=>a&&Object.hasOwn(a,'areaIds');
 if(p.meta?.areaRolesVersion===1&&!p.activities.some(old)&&!(p.history||[]).some(e=>old(e.before)||old(e.after)||e.batch?.some(c=>old(c.before)||old(c.after))))return p;
 const area=institutionalArea(p)||{id:INSTITUTIONAL_AREA_ID,name:'Institucional',directionId:p.directions[0].id};
 const next={...p,areas:p.areas.some(a=>a.id===area.id)?p.areas:[...p.areas,area]};
 const migrate=a=>restoreActivityAreas(a,next);
 const migrateEntry=e=>{
  if((e.entityType||'activity')!=='activity')return e;
  const before=migrate(e.before),after=migrate(e.after);
  const result={...e,...(Object.hasOwn(e,'before')?{before}:{}),...(Object.hasOwn(e,'after')?{after}:{})};
  if(e.changes?.areaIds){
   const {areaIds,...changes}=e.changes;
   for(const key of ['responsibleAreaId','collaboratorAreaIds'])changes[key]={from:before?.[key]??null,to:after?.[key]??null};
   result.changes=changes;
  }
  if(e.batch)result.batch=e.batch.map(change=>({...change,before:migrate(change.before),after:migrate(change.after)}));
  return result;
 };
 const history=(p.history||[]).map(migrateEntry);
 return {...next,activities:p.activities.map(migrate),history,meta:{...p.meta,institutionalAreaVersion:1,areaRolesVersion:1}};
}
