import {activityNameKey,activityNameKeys} from './domain.js';

export function selectedNames(activities,ui){
 if(ui.unifiedNameSelection||ui.activityNameFilters?.length)return activityNameKeys(ui.activityNameFilters);
 return [...new Set(activities.filter(a=>ui.categoryFilters?.includes(a.category??'sin_clasificar')).map(a=>activityNameKey(a.title)))];
}
export function categorySelection(activities,category,selected){
 const names=[...new Set(activities.filter(a=>(a.category??'sin_clasificar')===(category??'sin_clasificar')).map(a=>activityNameKey(a.title)))];
 const selection=activityNameKeys(selected),count=names.filter(name=>selection.includes(name)).length;
 return {checked:!!names.length&&count===names.length,indeterminate:count>0&&count<names.length};
}
export function nameSelectionPatch(activities,names){
 const activityNameFilters=activityNameKeys(names);
 return {activityNameFilters,categoryFilters:[...new Set(activities.map(a=>a.category??'sin_clasificar'))].filter(category=>categorySelection(activities,category,activityNameFilters).checked),activityNamesRestricted:false,unifiedNameSelection:true};
}
export function toggleCategoryNames(activities,ui,category,checked){
 const current=selectedNames(activities,ui),names=[...new Set(activities.filter(a=>(a.category??'sin_clasificar')===(category??'sin_clasificar')).map(a=>activityNameKey(a.title)))];
 return nameSelectionPatch(activities,checked?[...current,...names]:current.filter(name=>!names.includes(name)));
}
