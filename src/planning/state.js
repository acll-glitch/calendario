import {defaultDock,dockReduce,safeDockPreferences,mobileDockPreferences,restoredDockPreferences} from './dockAdapter.js';
import {visiblePeriods,canViewPeriod,visibleCalendars,canViewActivity} from './access.js';
import {ownOrganization} from './areaSelection.js';
import {selectedCalendarIds} from './calendarSelection.js';
import {activityNameKeys,initialYear} from './domain.js';
import {createSourceCalendars} from '../data/calendarData.js';
import {timeQuery} from './timeQuery.js';
import {enforceGanttAvailability} from './ganttAvailability.js';
import {currentUser,DEFAULT_USER_ID} from './users.js';
const safePeriodId=(planning,ui)=>canViewPeriod(planning?.periods.find(period=>period.id===ui.periodId),ui.role)?ui.periodId:visiblePeriods(planning,ui.role)[0]?.id??null;
function safeUI(planning,ui){
 ui={...ui,currentUserId:currentUser(planning,ui.currentUserId).id};
 ui={...ui,calendarIds:selectedCalendarIds(ui),activityNameFilters:activityNameKeys(ui.activityNameFilters),organizationAreaIds:ui.role==='administrativo'?[...new Set([...(ui.organizationAreaIds||[])])].filter(id=>planning.areas.some(area=>area.id===id)):[]};
 if(Array.isArray(ui.activityFilterIds))ui.activityFilterIds=[...new Set(ui.activityFilterIds)].filter(id=>planning.activities.some(a=>a.id===id&&canViewActivity(a,planning,ui.role)));
 delete ui.filterMode;
 delete ui.listTab; // R39: Actividades es solo un listado.
 delete ui.organizationInstitutional;
 delete ui.organizationScope;
 delete ui.yearOverCalendars; // Ronda 21: descarta la preferencia retirada de R20 al hidratar datos anteriores.
 delete ui.calendarId;
 delete ui.importantOnly;
 const next={...ui,...ownOrganization(planning,ui),directionId:'all',areaId:'all',audienceFilter:'both',timeScope:timeQuery(ui).scope,onlyFavorites:ui.role==='alumno'&&(ui.onlyFavorites===true||ui.timeScope==='favorites'),periodId:safePeriodId(planning,ui),calendarIds:ui.calendarIds.filter(id=>visibleCalendars(planning,ui.role).some(c=>c.id===id)),viewScope:ui.role!=='administrativo'?'all':ui.viewScope,view:ui.role!=='administrativo'&&ui.view==='gantt'?'year':ui.view};
 next.timeScope=timeQuery(next).scope;
 if(next.onlyFavorites&&!planning.activities.some(activity=>next.importantActivityIds.includes(activity.id)&&canViewActivity(activity,planning,'alumno')))next.onlyFavorites=false;
 return enforceGanttAvailability(next);
}
const highlightContextKeys=['timeScope','onlyFavorites','periodId','calendarIds','dateFrom','dateTo','year','view','viewScope'];
export const planningInitialState={
 planning:null,
 ui:{page:'admin',role:'publico',currentUserId:DEFAULT_USER_ID,timeScope:'year',year:initialYear({activities:createSourceCalendars().flatMap(c=>c.activities)}),periodId:null,calendarIds:[],organizationAreaIds:[],dateFrom:'',dateTo:'',onlyFavorites:false,visibleMonth:'all',view:'year',ganttScale:'months',ganttActivityKey:null,categoryFilters:[],activityNameFilters:[],importantActivityIds:[],audienceFilter:'both',directionId:'all',areaId:'all',viewScope:'all',dock:structuredClone(defaultDock),selectedDay:null,selectedActivityId:null,dialog:null,loading:true,error:null}
};
export const planningActions={
 hydrate:planning=>({type:'planning/hydrate',payload:planning}),
 replace:planning=>({type:'planning/replace',payload:planning}),
 ui:patch=>({type:'planning/ui',payload:patch}),
 dock:action=>({type:'planning/dock',payload:action}),
 restoreDock:value=>({type:'planning/dockRestore',payload:value})
};
export function planningReducer(state,action){
 switch(action.type){
  case 'planning/hydrate': return {...state,planning:action.payload,ui:safeUI(action.payload,{...state.ui,year:initialYear(action.payload),...(state.ui.timeScope!=='dates'?{dateFrom:'',dateTo:''}:{}),...(state.ui.timeScope==='period'?{timeScope:'year',visibleMonth:'all',selectedDay:null,ganttActivityKey:null}:{}),loading:false,error:null})};
  case 'planning/replace': return {...state,planning:action.payload,ui:safeUI(action.payload,state.ui)};
  case 'planning/dock': {const next=dockReduce(state.ui.dock,action.payload);if(next===state.ui.dock)return state;const dock=state.ui.compactPanels?mobileDockPreferences(next):next;return {...state,ui:{...state.ui,dock}};}
  case 'planning/dockRestore': return {...state,ui:{...state.ui,dock:restoredDockPreferences(action.payload)}};
  case 'planning/dockViewport': return {...state,ui:enforceGanttAvailability({...state.ui,compactPanels:action.payload.compact,dock:action.payload.compact?mobileDockPreferences(action.payload.dock):safeDockPreferences(action.payload.dock)})};
  case 'planning/ui': {
   const patch={...action.payload};if(Object.hasOwn(patch,'calendarId')){patch.calendarIds=patch.calendarId?[patch.calendarId]:[];delete patch.calendarId;}
   if(patch.timeScope==='period'){const period=state.planning?.periods.find(p=>p.id===(patch.periodId||state.ui.periodId));if(period){patch.dateFrom=period.start;patch.dateTo=period.end;}}
   const requested={...state.ui,...patch},ui=state.planning?safeUI(state.planning,requested):enforceGanttAvailability(requested);
   return {...state,ui:highlightContextKeys.some(key=>key==='calendarIds'?JSON.stringify(selectedCalendarIds(state.ui))!==JSON.stringify(ui.calendarIds):!Object.is(state.ui[key],ui[key]))?{...ui,highlightedActivityIds:[]}:ui};
  }
  default:return state;
 }
}
