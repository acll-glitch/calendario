import {hasChildren} from './activityParents.js';
import {canViewActivity} from './access.js';
import {canEditActivity,editableAreaIds,canViewAdminPanels} from './permissions.js';
import {currentUser} from './users.js';
/** Adaptador exclusivo de presentación: permite reutilizar el Gantt V9 sin
 * hacer que las actividades del nuevo modelo vivan dentro de calendarios. */
import {visibleVocabulary} from './presentation.js';
import {visibleActivities,queryOptions,queryRange} from './domain.js';
import {planningActions} from './state.js';
import {panelVisibilityOnlyChange} from './layout.js';
import {dependencyNotices,predecessorIds} from './dependencies.js';

export function projectGanttState(state){
 const planning=state.planning,ui=state.ui,query=queryOptions(ui);
 const filtered=planning?visibleActivities(planning,query):[];
 // Un padre consultable acompaña a sus hijas filtradas, sin traer otras hijas.
 const ids=new Set(filtered.map(a=>a.id));
 const contextParents=planning?[...new Set(filtered.map(a=>a.parentId).filter(Boolean))].map(id=>planning.activities.find(a=>a.id===id)).filter(a=>a&&!ids.has(a.id)&&canViewActivity(a,planning,ui.role)):[];
 const range=planning?queryRange(planning,query):null;
 const calendar={id:'project-institutional',title:'Calendario institucional',kind:'academic',shortLabel:'',start:range?.start||`${ui.year}-01-01`,weeks:52,group:'Institucional',studyLevel:'pregrado',activities:[...filtered,...contextParents].map(a=>{
  const parents=predecessorIds(a).map(id=>planning.activities.find(p=>p.id===id)).filter(Boolean);
  const notices=dependencyNotices(a,planning);
  return {...a,ganttParent:hasChildren(planning,a.id),ganttContextParent:!ids.has(a.id),editable:ui.role==='administrativo'&&canEditActivity(planning,currentUser(planning,ui.currentUserId),a),predecessors:parents.map(p=>({id:p.id,activityNumber:p.activityNumber,title:visibleVocabulary(p.title),start:p.start,end:p.end,deletedAt:p.deletedAt})),predecessorNumbers:parents.map(p=>p.activityNumber).join(';'),predecessorNames:parents.map(p=>`${p.activityNumber} · ${visibleVocabulary(p.title)}`).join('; '),dependencyNotices:notices,dependencyLevel:notices.some(n=>n.level==='conflict')?'conflict':notices.length?'warning':'',dependencyWarning:notices.map(n=>n.message).join('\n'),highlighted:(ui.highlightedActivityIds||[]).includes(a.id),title:visibleVocabulary(a.title),periodId:null};
 })};
 return {calendars:planning?[calendar]:[],ui:{view:ui.view,year:ui.timeScope!=='year'&&range?Number(range.start.slice(0,4)):ui.year,visibleMonth:ui.visibleMonth,ganttScale:ui.ganttScale,ganttActivityKey:ui.ganttActivityKey,ganttDependency:ui.ganttDependency,ganttJump:ui.ganttJump,canEditActivities:ui.role==='administrativo'&&!!planning&&editableAreaIds(planning,currentUser(planning,ui.currentUserId)).length>0,canViewAdminPanels:!!planning&&canViewAdminPanels(currentUser(planning,ui.currentUserId)),almanaque:planning?.almanaque||[],ganttCategories:Object.fromEntries((planning?.categories||[]).map(c=>[c.id,c])),dependencyCatalog:ui.role==='administrativo'&&planning?planning.activities.map(a=>({id:a.id,activityNumber:a.activityNumber,title:visibleVocabulary(a.title),start:a.start,end:a.end,deletedAt:a.deletedAt,predecessorIds:predecessorIds(a)})):[],selectedPeriods:[],selectedCalendarIds:[calendar.id],selectedCalendarId:calendar.id,area:'general',accessMode:ui.role==='administrativo'?'admin':'public',audienceFilter:'both',category:'all',categoryFilters:[],planningRange:range?{from:range.start,to:range.end}:null,periodRange:ui.timeScope==='year'||!range?null:{from:range.start,to:range.end}}};
}
export function createGanttStoreAdapter(store){
 let previousState=null,previousProjection=null;
 const projected=()=>{
  const state=store.getState();
  if(state!==previousState){
   // La selección cambia solo el resaltado. Conservar las filas permite el doble clic.
   const selectionOnly=previousProjection&&previousState?.planning===state.planning&&JSON.stringify({...state.ui,ganttActivityKey:null,ganttDependency:null})===JSON.stringify({...previousState.ui,ganttActivityKey:null,ganttDependency:null});
   if(selectionOnly)previousProjection={...previousProjection,ui:{...previousProjection.ui,ganttActivityKey:state.ui.ganttActivityKey,ganttDependency:state.ui.ganttDependency}};
   else if(!panelVisibilityOnlyChange(previousState,state))previousProjection=projectGanttState(state);
   previousState=state;
  }
  return previousProjection;
 };
 return {
  getState:projected,
  subscribe(selector,listener,options={}){return store.subscribe(()=>selector(projected()),listener,options);},
  dispatch(action){
   if(action.type==='ui/ganttDependency')store.dispatch(planningActions.ui({ganttDependency:action.payload}));
   else if(action.type==='ui/ganttScale')store.dispatch(planningActions.ui({ganttScale:action.payload}));
   else if(action.type==='ui/ganttActivity')store.dispatch(planningActions.ui({ganttActivityKey:action.payload===store.getState().ui.ganttActivityKey?null:action.payload}));
   else if(action.type==='ui/visibleMonth'){
    const state=store.getState(),range=queryRange(state.planning,queryOptions(state.ui));
    const month=Number.isInteger(action.payload)?`${(range?.start||String(state.ui.year)).slice(0,4)}-${String(action.payload+1).padStart(2,'0')}`:action.payload;
    store.dispatch(planningActions.ui({visibleMonth:month}));
   }
  }
 };
}
