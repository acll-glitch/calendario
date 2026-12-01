import {areaContexts,isReadOnlyScope,activityBelongsToArea} from '../domain/areaContext.js';
import {validatePeriodDefinition,validatePeriodDefinitions,monthCount} from '../domain/periodDefinitions.js';
import {normalizeDockWidth,workspacePreferences,panelIds,movePanelOrder} from '../domain/workspaceLayout.js';
import { activityCategories } from '../domain/activityCategories.js';
import { validateCalendars, validateActivity } from '../domain/calendarValidator.js';
import { calendarLegend } from '../domain/eventAppearance.js';
import {studyLevels,calendarIdsForScope,periodsForLevel} from '../domain/calendarScope.js';
// El filtro por nivel y periodos se resuelve en una sola transición del Store.
function withScope(state,patch={}){
  const ui={...state.ui,category:'all',categoryFilters:[],...patch};
  const ids=calendarIdsForScope(state.calendars,{level:ui.studyLevel,area:ui.area,periods:ui.selectedPeriods});
  return {...state,ui:{...ui,selectedCalendarIds:ids,selectedCalendarId:ids[0]??null,
    selectedDay:null,dayCalendarId:null,inspectedEvent:null,ganttActivityKey:null}};
}
export function reducer(state, action) {
  const value = action.payload;
  switch (action.type) {
    case 'periods/hydrate':validatePeriodDefinitions(value);return {...state,periodDefinitions:value};
    case 'periods/add':{if(isReadOnlyScope(state.ui))return state;validatePeriodDefinition(value,state.periodDefinitions);return {...state,periodDefinitions:[...state.periodDefinitions,value]};}
    case 'periods/extend':{
      if(isReadOnlyScope(state.ui))return state;
      const previous=state.periodDefinitions.find(p=>p.id===value.id);
      if(!previous||monthCount(previous.startMonth,value.endMonth)<1||monthCount(previous.startMonth,value.endMonth)>60)return state;
      return {...state,periodDefinitions:state.periodDefinitions.map(p=>p.id===value.id?{...p,endMonth:value.endMonth}:p)};
    }
    case 'areas/hydrate':return {...state,customAreas:Array.isArray(value)?value:[]};
    case 'areas/add':{if(isReadOnlyScope(state.ui)||!value||typeof value.name!=='string'||!value.name.trim()||value.name.length>70||!/^[a-z][a-z0-9-]{2,49}$/.test(value.id)||Object.hasOwn(areaContexts,value.id)||state.customAreas.some(a=>a.id===value.id))return state;return {...state,customAreas:[...state.customAreas,value]};}

    case 'calendars/import': {
      validateCalendars(value);const first=value[0];
      const panels=Object.fromEntries(Object.entries(state.ui.panels).map(([id,panel])=>[id,['activity','period','details'].includes(id)?{...panel,open:false}:panel]));
      return {...state,calendars:value,ui:{...state.ui,panels,dialog:null,inspectedEvent:null,selectedDay:null,dayCalendarId:null,selectedCalendarId:first?.id??null,selectedCalendarIds:first?[first.id,...value.filter(c=>c.parentCalendarId===first.id).map(c=>c.id)]:[],year:first?Number(first.start.slice(0,4)):state.ui.year,visibleMonth:'all',category:'all',view:'year'}};
    }
    case 'ui/movePanel': {
      if(!panelIds.includes(value?.id)||!['left','right'].includes(value?.side)||value.beforeId===value.id)return state;
      if(value.beforeId!==null&&!state.ui.panelOrder[value.side].includes(value.beforeId))return state;
      const panelOrder=movePanelOrder(state.ui.panelOrder,value),previous=state.ui.panels[value.id];
      if(panelOrder===state.ui.panelOrder&&previous?.open&&previous.pinned)return state;
      return {...state,ui:{...state.ui,panelOrder,panels:{...state.ui.panels,[value.id]:{...previous,open:true,pinned:true}}}};
    }
    case 'ui/restoreWorkspace':return {...state,ui:{...state.ui,...workspacePreferences(value||{})}};
    case 'ui/dockWidth': {
      const width=normalizeDockWidth(value?.side,value?.width);
      return width===null||width===state.ui.dockWidths[value.side]?state:{...state,ui:{...state.ui,dockWidths:{...state.ui.dockWidths,[value.side]:width}}};
    }
    case 'ui/panel': {
      if(!panelIds.includes(value?.id))return state;
      const panels=state.ui.panels||{},previous=panels[value.id]||{open:false,pinned:false};
      const patch=value.patch||{};
      const next={open:typeof patch.open==='boolean'?patch.open:previous.open,pinned:typeof patch.pinned==='boolean'?patch.pinned:previous.pinned};
      if(next.open===previous.open&&next.pinned===previous.pinned)return state;
      const updated={...panels,[value.id]:next};
      if(next.open&&!next.pinned)for(const [id,panel] of Object.entries(updated))if(id!==value.id&&!panel.pinned&&panel.open)updated[id]={...panel,open:false};
      return {...state,ui:{...state.ui,panels:updated}};
    }
    case 'calendars/hydrate':
      validateCalendars(value);
      return withScope({...state,calendars:value,ui:{...state.ui,ready:true,year:value[0]?Number(value[0].start.slice(0,4)):2026}});
    case 'calendars/add':
      if(isReadOnlyScope(state.ui))return state;
      validateCalendars([...state.calendars, value]);
      return { ...state, calendars: [...state.calendars, value], ui: { ...state.ui, selectedCalendarId: value.id, selectedCalendarIds:[...state.ui.selectedCalendarIds,value.id], year: Number(value.start.slice(0, 4)), category: 'all', categoryFilters:[], selectedDay: null,dayCalendarId:null,inspectedEvent:null } };
    case 'calendars/replace':validateCalendars(value);return {...state,calendars:value};
    case 'ui/selectCalendar': {
      const calendar = state.calendars.find(c => c.id === value);
      return !calendar ? state : { ...state, ui: { ...state.ui, selectedCalendarId: value, selectedCalendarIds:[value], year: Number(calendar.start.slice(0, 4)), category: 'all', categoryFilters:[], selectedDay: null,dayCalendarId:null,inspectedEvent:null } };
    }
    case 'ui/toggleCalendar': {
      if (!state.calendars.some(c=>c.id===value)) return state;
      const ids=state.ui.selectedCalendarIds.includes(value)?state.ui.selectedCalendarIds.filter(id=>id!==value):[...state.ui.selectedCalendarIds,value];
      return {...state,ui:{...state.ui,selectedCalendarIds:ids,selectedCalendarId:ids[0]??null,category:'all',categoryFilters:[],selectedDay:null,dayCalendarId:null,inspectedEvent:null}};
    }
    case 'ui/selectCalendars': { const ids=Array.isArray(value)?[...new Set(value.filter(id=>state.calendars.some(c=>c.id===id)))]:[];return {...state,ui:{...state.ui,selectedCalendarIds:ids,selectedCalendarId:ids[0]??null,category:'all',categoryFilters:[],selectedDay:null,dayCalendarId:null,inspectedEvent:null}};}
    case 'ui/selectAllCalendars': return {...state,ui:{...state.ui,selectedCalendarIds:state.calendars.map(c=>c.id),selectedCalendarId:state.calendars[0]?.id??null,category:'all',categoryFilters:[],selectedDay:null,dayCalendarId:null,inspectedEvent:null}};
    case 'ui/clearCalendars': return {...state,ui:{...state.ui,selectedCalendarIds:[],selectedCalendarId:null,category:'all',categoryFilters:[],selectedDay:null,dayCalendarId:null,inspectedEvent:null}};
    case 'ui/area': {
      if(!Object.hasOwn(areaContexts,value)&&!state.customAreas.some(a=>a.id===value))return state;
      const allowed=periodsForLevel(state.calendars,state.ui.studyLevel,value,state.periodDefinitions);
      const selected=state.ui.selectedPeriods.filter(p=>allowed.includes(p));
      return withScope(state,{area:value,selectedPeriods:selected.length?selected:allowed,category:'all',categoryFilters:[]});
    }
    case 'ui/studyLevel': {
      if(!Object.hasOwn(studyLevels,value))return state;
      const available=periodsForLevel(state.calendars,value,state.ui.area,state.periodDefinitions);
      return withScope(state,{studyLevel:value,selectedPeriods:available,category:'all',categoryFilters:[]});
    }
    case 'ui/accessMode': {
      if(!['admin','public'].includes(value))return state;
      const area=value==='public'?'todos':state.ui.area;
      return withScope(state,{accessMode:value,area,audienceFilter:value==='public'?'public':'both',view:value==='public'&&state.ui.view==='gantt'?'year':state.ui.view,visibleMonth:value==='public'&&state.ui.view==='gantt'?'all':state.ui.visibleMonth});
    }
    case 'ui/audience':return ['both','public','internal'].includes(value)?{...state,ui:{...state.ui,audienceFilter:value}}:state;
    case 'ui/mode': return ['combined','excel'].includes(value)?{...state,ui:{...state.ui,mode:value,category:'all',categoryFilters:[],selectedDay:null,dayCalendarId:null,inspectedEvent:null}}:state;
    case 'ui/year': return Number.isInteger(value) && value >= 1999 && value <= 2102 && value !== state.ui.year ? { ...state, ui: { ...state.ui, year: value, selectedDay: null,dayCalendarId:null,inspectedEvent:null } } : state;
    case 'ui/visibleMonth': return value==='all'||Number.isInteger(value)&&value>=0&&value<12?{...state,ui:{...state.ui,visibleMonth:value,selectedDay:null,dayCalendarId:null,inspectedEvent:null}}:state;
    case 'ui/category': {
      if(value!=='all'&&!Object.hasOwn(activityCategories,value)&&!calendarLegend(state.calendars.find(c=>c.id===state.ui.selectedCalendarId)).some(item=>item.key===value))return state;
      const current=state.ui.categoryFilters||[];
      const next=value==='all'?[]:current.includes(value)?current.filter(c=>c!==value):[...current,value];
      return {...state,ui:{...state.ui,category:next.length===1?next[0]:'all',categoryFilters:next,ganttActivityKey:null}};
    }
    case 'ui/togglePeriod': {
      if(typeof value!=='string'||!/^20\d{2}-(I|II|III|IV|V|[A-Z][\w-]{0,19})$/.test(value))return state;
      const ids=state.ui.selectedPeriods||[];
      const selectedPeriods=ids.includes(value)?ids.filter(p=>p!==value):[...ids,value];
      return withScope(state,{selectedPeriods});
    }
    case 'ui/selectPeriods': return Array.isArray(value)?withScope(state,{selectedPeriods:[...new Set(value.filter(p=>/^20\d{2}-(I|II|III|IV|V|[A-Z][\w-]{0,19})$/.test(p)))]}):state;
    case 'ui/ganttActivity': return {...state,ui:{...state.ui,ganttActivityKey:state.ui.ganttActivityKey===value?null:value}};
    case 'ui/ganttScale': return ['year','months','month','weeks'].includes(value)?{...state,ui:{...state.ui,ganttScale:value}}:state;
    case 'ui/view': return ['year', 'list','gantt'].includes(value) && !(value==='gantt'&&state.ui.accessMode==='public') && value !== state.ui.view ? { ...state, ui: { ...state.ui, view: value } } : state;
    case 'ui/day': return { ...state, ui: { ...state.ui,inspectedEvent:null, selectedDay: typeof value==='object'&&value!==null?value.day:value, dayCalendarId:typeof value==='object'&&value!==null?value.calendarId??null:null } };
    case 'ui/inspectEvent':return {...state,ui:{...state.ui,inspectedEvent:value,selectedDay:null,dayCalendarId:null}};
    case 'ui/openDialog': return { ...state, ui: { ...state.ui, dialog: { ...value, error: null } } };
    case 'ui/patchDialog': return state.ui.dialog ? { ...state, ui: { ...state.ui, dialog: { ...state.ui.dialog, form: { ...state.ui.dialog.form, ...value }, error: null } } } : state;
    case 'ui/dialogError': return state.ui.dialog ? { ...state, ui: { ...state.ui, dialog: { ...state.ui.dialog, error: value } } } : state;
    case 'ui/closeDialog': return state.ui.dialog ? { ...state, ui: { ...state.ui, dialog: null } } : state;
    case 'ui/storageError': return { ...state, ui: { ...state.ui, storageError: value } };
    case 'activities/upsert': {
      if(isReadOnlyScope(state.ui))return state;
      validateActivity(value.activity);
      const existingCalendar=state.calendars.find(c=>c.id===value.calendarId);
      if(!existingCalendar)throw new Error('Calendario no encontrado.');
      const existing=existingCalendar.activities.find(a=>a.id===value.activity.id);
      if(existing&&!activityBelongsToArea(existingCalendar,existing,state.ui.area))return state;
      return { ...state, calendars: state.calendars.map(c => c.id === value.calendarId ? { ...c, activities: [...c.activities.filter(a => a.id !== value.activity.id), value.activity] } : c) };
    }
    case 'activities/remove': if(isReadOnlyScope(state.ui))return state;return { ...state, calendars: state.calendars.map(c => c.id === value.calendarId ? { ...c, activities: c.activities.filter(a => a.id !== value.activityId) } : c) };
    default: return state;
  }
}
