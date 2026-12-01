export const INSTITUTIONAL_AREA_ID='area-institucional';
export const institutionalArea=planning=>planning.areas.find(area=>area.id===INSTITUTIONAL_AREA_ID||area.name.trim().toLocaleLowerCase('es')==='institucional');

/** Conserva las áreas elegidas; las antiguas asignaciones vacías pasan al área real. */
export function restoreActivityAreas(activity,planning){
 if(!activity)return activity;
 return {...activity,responsibilityType:'area',areaIds:activity.areaIds.length?[...activity.areaIds]:[institutionalArea(planning).id]};
}
export function prepareInstitutionalArea(planning){
 if(planning.meta?.institutionalAreaVersion===1)return planning;
 const area=institutionalArea(planning)||{id:INSTITUTIONAL_AREA_ID,name:'Institucional',directionId:planning.directions[0].id};
 const next={...planning,areas:planning.areas.some(a=>a.id===area.id)?planning.areas:[...planning.areas,area]};
 return {...next,activities:planning.activities.map(activity=>restoreActivityAreas(activity,next)),meta:{...planning.meta,institutionalAreaVersion:1}};
}
