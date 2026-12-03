/** R27: adapta datos operativos sin reescribir las constancias del Historial. */
export function prepareModelAlignment(planning){
 const category=value=>value==='sin_clasificar'||value===undefined?null:value;
 const calendars=(planning.calendars||[]).map(c=>c.periodStart===undefined?{...c,periodStart:null}:c);
 const activities=planning.activities.map(a=>category(a.category)!==a.category?{...a,category:category(a.category)}:a);
 const categories=planning.categories.filter(c=>c.id!=='sin_clasificar');
 const templates=planning.activityTemplates?.map(t=>category(t.category)!==t.category?{...t,category:category(t.category)}:t);
 if(planning.meta?.modelAlignmentVersion===1&&calendars.every((c,i)=>c===planning.calendars[i])&&activities.every((a,i)=>a===planning.activities[i])&&categories.length===planning.categories.length&&(!templates||templates.every((t,i)=>t===planning.activityTemplates[i])))return planning;
 return {...planning,calendars,activities,categories,...(templates?{activityTemplates:templates}:{}),meta:{...planning.meta,modelAlignmentVersion:1}};
}
