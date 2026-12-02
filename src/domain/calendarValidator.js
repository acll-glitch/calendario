import { parseDate } from '../utils/dates.js';
import { activityCategories } from './activityCategories.js';
export function validatePeriod(period) {
  if (!period || typeof period.title !== 'string' || !period.title.trim() || period.title.length > 120) throw new Error('Escribe un nombre de hasta 120 caracteres.');
  if (typeof period.group !== 'string' || !period.group.trim() || period.group.length > 120) throw new Error('Escribe un grupo de hasta 120 caracteres.');
  const date = parseDate(period.start);
  if (date.getUTCFullYear() < 2000 || date.getUTCFullYear() > 2100) throw new Error('El inicio debe estar entre 2000 y 2100.');
  if (!Number.isInteger(period.weeks) || period.weeks < 1 || period.weeks > (period.kind==='calendar'&&period.calendarType==='custom'?270:52)) throw new Error('La duración debe ser de 1 a 52 semanas.');
}
export function validateActivity(activity, allowedCategories=new Set()) {
  if (!activity || typeof activity.id !== 'string' || !activity.id || typeof activity.title !== 'string' || !activity.title.trim() || activity.title.length > 120) throw new Error('Escribe un nombre válido para la actividad.');
  if (!Object.hasOwn(activityCategories, activity.category) && !allowedCategories.has(activity.category)) throw new Error('Selecciona un tipo de actividad.');
  parseDate(activity.start); parseDate(activity.end);
  if (activity.periodId!==undefined&&(typeof activity.periodId!=='string'||activity.periodId.length>24))throw Error('El periodo asociado no es válido.');
  if (activity.parentActivityId!==undefined&&(typeof activity.parentActivityId!=='string'||activity.parentActivityId.length>120))throw Error('La referencia de subactividad no es válida.');
  if (activity.predecessorIds!==undefined&&(!Array.isArray(activity.predecessorIds)||activity.predecessorIds.length>100||activity.predecessorIds.some(id=>typeof id!=='string'||!id||id.length>120||id===activity.id)))throw Error('Las referencias de dependencias no son válidas.');
  // Compatibilidad de respaldos anteriores; las escrituras nuevas usan roles.
  if(activity.responsibleAreaId!==undefined&&(typeof activity.responsibleAreaId!=='string'||!activity.responsibleAreaId||!Array.isArray(activity.collaboratorAreaIds)||new Set(activity.collaboratorAreaIds).size!==activity.collaboratorAreaIds.length||activity.collaboratorAreaIds.includes(activity.responsibleAreaId)))throw Error('Revisa el área responsable y las colaboradoras');
  if (activity.areaIds!==undefined&&(!Array.isArray(activity.areaIds)||activity.areaIds.length>50||activity.areaIds.some(id=>typeof id!=='string'||!/^[a-z][a-z0-9-]{2,49}$/.test(id))))throw Error('Las áreas de la actividad no son válidas.');
  if (activity.end < activity.start) throw new Error('La fecha final debe ser igual o posterior al inicio.');
}
export function validateCalendars(calendars, allowedCategories=new Set()) {
  if (!Array.isArray(calendars) || calendars.length > 100) throw new Error('Los datos locales no tienen un formato válido.');
  const ids = new Set();
  calendars.forEach(calendar => {
    validatePeriod(calendar);
    if (typeof calendar.id !== 'string' || !calendar.id || ids.has(calendar.id)) throw new Error('Hay identificadores de calendario inválidos o repetidos.');
    ids.add(calendar.id);
    if (!Array.isArray(calendar.activities) || calendar.activities.length > 2000) throw new Error('Las actividades no tienen un formato válido.');
    const activities = new Set();
    calendar.activities.forEach(activity => { validateActivity(activity,allowedCategories); if (activities.has(activity.id)) throw new Error('Hay actividades repetidas.'); activities.add(activity.id); });
  });
}
