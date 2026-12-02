import {addDays,parseDate} from '../utils/dates.js';
import {prepareBackup} from '../domain/backupImport.js';
import { actions } from '../state/actions.js';
import { generateCalendar } from '../domain/calendarGenerator.js';
import {createAnnualCalendar,calendarRangeWeeks,monthCount,validMonth} from '../domain/periodDefinitions.js';
import {isReadOnlyScope,activityAreaIds,activityBelongsToArea} from '../domain/areaContext.js';
export function createCalendarService({ store, repository,categoryService=null, sampleFactory, referenceFactory, organizeCalendars = calendars=>calendars, idFactory = () => globalThis.crypto?.randomUUID?.() ?? ('actividad-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2,10)) }) {
  let unsubscribe = null,restoring=false;
  function persist(calendars) {
    if(restoring)return;
    try { repository.save(calendars); store.dispatch(actions.storageError(null)); }
    catch { store.dispatch(actions.storageError('No se pudieron guardar los cambios en este navegador. Puedes continuar en memoria; descarga un respaldo antes de cerrar.')); }
  }
  return {
    initialize() {
      if (unsubscribe) return;
      let calendars;
      let failed = false;
      try { calendars = repository.load(); }
      catch { failed = true; }
      let migrated = false;
      if (referenceFactory) {
        const references = referenceFactory();
        const existing = calendars ?? [];
        const missing = repository.isRestored?.()?[]:references.filter(ref => !existing.some(c => c.id === ref.id));
        calendars = existing.map(calendar => {
          const reference = references.find(ref => ref.id === calendar.id);
          if (!reference || calendar.source?.visualVersion === reference.source.visualVersion) return calendar;
          migrated = true;
          return { ...calendar, source: { ...calendar.source, legend: reference.source.legend, visualVersion: reference.source.visualVersion }, activities: calendar.activities.map(activity => {
            const original = reference.activities.find(a => a.id === activity.id);
            const repairedCategory = original && activity.category==='sin_clasificar' && original.category==='evaluacion' && !activity.source?.locallyModified;
            return !original || activity.category !== original.category && !repairedCategory ? activity : { ...activity, ...(repairedCategory ? {category: original.category} : {}), source: { ...activity.source, appearance: original.source.appearance, legendId: original.source.legendId } };
          }) };
        });
        if (missing.length) {
          const samples = sampleFactory();
          const isPristine = calendar => samples.some(sample => {
            const normalize = c => JSON.stringify({ title: c.title, group: c.group, start: c.start, weeks: c.weeks, activities: [...c.activities].sort((a, b) => a.id.localeCompare(b.id)) });
            return calendar.id === sample.id && normalize(calendar) === normalize(sample);
          });
          calendars = [...missing, ...calendars.filter(c => !isPristine(c))];
          migrated = true;
        }
      }
      const before=calendars??sampleFactory();
      const organized=organizeCalendars(before);if(organized!==before)migrated=true;
      store.dispatch(actions.hydrate(organized));
      if (failed) store.dispatch(actions.storageError('No se pudieron leer los datos locales. Se cargó una muestra en memoria. Los datos anteriores no se sobrescribirán hasta tu próxima edición.'));
      if (!failed && (calendars === null || migrated)) persist(store.getState().calendars);
      unsubscribe = store.subscribe(state => state.calendars, persist);
    },
    previewBackup(text){return prepareBackup(text,organizeCalendars);},
    importBackup(calendars,categories=undefined,periodDefinitions=undefined,customAreas=undefined){
      const envelope=periodDefinitions!==undefined?{version:3,calendars,categories:categories||[],periodDefinitions,customAreas:customAreas||[]}:categories===undefined?{version:1,calendars}:{version:2,calendars,categories};
      const prepared=prepareBackup(JSON.stringify(envelope),organizeCalendars);
      const oldCategories=categoryService?.list?.()||[];
      try{
        if(categories!==undefined)categoryService?.replace?.(prepared.categories);
        repository.save(prepared.calendars,{restored:true});
      }catch{
        if(categories!==undefined)try{categoryService?.replace?.(oldCategories)}catch{}
        throw Error('No se pudo guardar la importación. Los calendarios actuales se conservaron.');
      }
      restoring=true;try{store.dispatch(actions.importCalendars(prepared.calendars));}finally{restoring=false;}
      if(prepared.periodDefinitions!==undefined)store.dispatch(actions.hydratePeriods(prepared.periodDefinitions));
      if(prepared.customAreas!==undefined)store.dispatch(actions.hydrateAreas(prepared.customAreas));
      store.dispatch(actions.storageError(null));
    },
    createPeriod(period) { if(isReadOnlyScope(store.getState().ui))throw new Error('TODOS y la vista pública son exclusivamente de consulta.'); const calendar = generateCalendar(period, idFactory); store.dispatch(actions.addCalendar(calendar));const current=store.getState().calendars;const organized=organizeCalendars(current);if(organized!==current)store.dispatch(actions.replaceCalendars(organized));return calendar.id; },
    createAnnualCalendar(options){
      if(isReadOnlyScope(store.getState().ui))throw Error('TODOS y la vista pública son exclusivamente de consulta.');
      const calendar=createAnnualCalendar(options,idFactory);
      if(Array.isArray(options.areaIds))calendar.areaIds=options.areaIds;
      store.dispatch(actions.addCalendar(calendar));
      return calendar.id;
    },
    extendCalendarMonths(calendarId,newEndMonth) {
      const state=store.getState();
      if(isReadOnlyScope(state.ui))throw Error('No se puede modificar desde esta vista.');
      const calendar=state.calendars.find(c=>c.id===calendarId);
      if(!calendar||calendar.calendarType!=='custom'||!validMonth(calendar.startMonth)||!validMonth(calendar.endMonth))throw Error('Solo puedes ampliar calendarios personalizados.');
      if(Array.isArray(calendar.areaIds)&&calendar.areaIds.length&&!calendar.areaIds.includes(state.ui.area))throw Error('Este calendario no corresponde al área activa.');
      if(monthCount(calendar.endMonth,newEndMonth)<2||monthCount(calendar.startMonth,newEndMonth)>60)throw Error('El nuevo último mes debe ser posterior al actual, hasta un máximo de 60 meses.');
      store.dispatch(actions.replaceCalendars(state.calendars.map(c=>c.id===calendarId?{...c,endMonth:newEndMonth,weeks:calendarRangeWeeks(c.startMonth,newEndMonth)}:c)));
    },
    saveActivity(calendarId, activity) {
      if(isReadOnlyScope(store.getState().ui))throw new Error('TODOS y la vista pública son exclusivamente de consulta.');
      const destination=store.getState().calendars.find(c=>c.id===calendarId);
      if(destination?.kind==='treasury'&&activity.category!=='pago')throw new Error('El calendario de Tesorería contiene únicamente eventos de pago.');
      if(destination?.kind==='academic'&&destination.treasurySplitVersion&&activity.category==='pago')throw new Error('Selecciona un calendario de Tesorería como destino del pago.');
      if(!destination)throw Error('Calendario de destino no encontrado.');
      const previous=destination.activities.find(a=>a.id===activity.id);
      if(previous&&(previous.responsibleAreaId||activityAreaIds(destination,previous)[0])!==store.getState().ui.area)throw Error('La actividad no está asignada a tu área de trabajo.');
      if(!previous){
        const area=activity.responsibleAreaId||store.getState().ui.area;
        if(area!==store.getState().ui.area)throw Error('Debes asociar la actividad a tu área.');
        activity={...activity,responsibleAreaId:area,collaboratorAreaIds:activity.collaboratorAreaIds||[]};
      }
      const changed = previous && ['title', 'category', 'start', 'end'].some(key => previous[key] !== activity[key]);
      const source = activity.source && changed ? { ...activity.source, locallyModified: true } : activity.source;
      store.dispatch(actions.upsertActivity(calendarId, { ...activity, ...(source ? { source } : {}), id: activity.id || idFactory() }));
      if(!store.getState().ui.selectedCalendarIds.includes(calendarId))store.dispatch(actions.selectCalendars([...store.getState().ui.selectedCalendarIds,calendarId]));
    },
    moveActivityRange(calendarId,id,newStart) {
      // Reprograma solo la actividad elegida: no desplaza series ni otros calendarios.
      const calendar=store.getState().calendars.find(c=>c.id===calendarId);
      const activity=calendar?.activities.find(a=>a.id===id);
      if(!activity)throw new Error('No se encontró la actividad seleccionada.');
      parseDate(newStart);
      const diff=Math.round((parseDate(newStart)-parseDate(activity.start))/86_400_000);
      const end=addDays(activity.end,diff);
      this.saveActivity(calendarId,{...activity,start:newStart,end});
      return {start:newStart,end};
    },
    removeActivity(calendarId, id) {
      const state=store.getState();if(isReadOnlyScope(state.ui))throw new Error('TODOS y la vista pública son exclusivamente de consulta.');
      const c=state.calendars.find(c=>c.id===calendarId),activity=c?.activities.find(a=>a.id===id);
      if(!activity||!activityBelongsToArea(c,activity,state.ui.area))throw Error('No tienes acceso de edición a esa actividad desde el área actual.');
      store.dispatch(actions.removeActivity(calendarId,id));
    },
    destroy() { unsubscribe?.(); unsubscribe = null; },
  };
}
