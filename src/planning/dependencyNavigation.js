import {visibleActivities,queryOptions,queryRange} from './domain.js';

/** Conserva la consulta si contiene el destino; amplía a su año cuando está fuera. */
export function dependencyNavigation(planning,ui,id,token){
 if(ui.role!=='administrativo')throw Error('Este rol es exclusivamente de consulta.');
 const target=planning.activities.find(a=>a.id===id&&!a.deletedAt);
 if(!target)throw Error('Actividad no encontrada.');
 const query=queryOptions(ui),range=queryRange(planning,query);
 const inside=visibleActivities(planning,query).some(a=>a.id===id)&&range&&target.start>=range.start&&target.start<=range.end;
 return {...(!inside?{timeScope:'year',dateFrom:'',dateTo:'',calendarIds:[],onlyFavorites:false,year:Number(target.start.slice(0,4)),viewScope:'all',organizationAreaIds:[],directionId:'all',areaId:'all',categoryFilters:[],activityFilterIds:[],activityNameFilters:[],activityNamesRestricted:false,unifiedNameSelection:true,audienceFilter:'both'}:{}),view:'gantt',visibleMonth:target.start.slice(0,7),...(ui.ganttScale==='weeks'?{ganttScale:'month'}:{}),ganttJump:{id,token}};
}
