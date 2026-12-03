/**
 * Agrupación provisional de consulta. NO constituye una regla académica aprobada.
 * Los calendarios de Tesorería tienen `period` explícito y se respeta siempre.
 * Regla base: enero-julio (I), agosto-diciembre (II).
 * Extensión provisional: un calendario puede declarar `periodGroup`, por ejemplo `2026-III`,
 * para representar cohortes que nacen en un año y se extienden hasta enero/febrero del siguiente.
 */
// Estas equivalencias solo expresan la cohorte original identificada en el Excel.
// No son reglas institucionales para generar fechas ni períodos futuros.
const cohortBySourceId=Object.freeze({
 'excel-2026-v1-2':'2026-I',   // Ingresantes marzo
 'excel-2026-v1-3':'2026-I',   // Ingresantes abril
 'excel-2026-v1-4':'2026-II',   // Ingresantes agosto
 'excel-2026-v11-octubre':'2026-III' // Encabezado y tabla reales de v1.1 (la pestaña dice II).
});
function normalizePeriod(period, baseYear=null){
  if(!period)return null;
  if(/^20\d{2}-(I|II|III)$/.test(period))return period;
  if(/^(I|II|III)$/.test(period) && baseYear)return `${baseYear}-${period}`;
  return null;
}
export function periodForDate(iso, baseYear=null) {
  const y=Number(iso.slice(0,4)),month=Number(iso.slice(5,7));
  if(baseYear && y===baseYear+1 && month<=2)return `${baseYear}-II`;
  return `${y}-${month<=7?'I':'II'}`;
}
export function activityPeriodKeys(calendar, activity) {
  if(typeof activity.periodId==='string'&&activity.periodId.trim())return [activity.periodId];
  if(Array.isArray(activity.periodIds)&&activity.periodIds.length)return [...new Set(activity.periodIds)];
  if(calendar.kind==='treasury' && calendar.period)return [calendar.period];
  if(Object.hasOwn(cohortBySourceId,calendar.id))return [cohortBySourceId[calendar.id]];
  const baseYear=Number(calendar.start?.slice(0,4));
  const explicit=normalizePeriod(calendar.periodGroup, baseYear);
  if(explicit)return [explicit];
  const a=periodForDate(activity.start,baseYear),b=periodForDate(activity.end,baseYear);
  return a===b?[a]:[a,b];
}
export function availablePeriods(calendars) {
  return [...new Set(calendars.flatMap(c=>c.activities.flatMap(a=>activityPeriodKeys(c,a))))]
    .sort((a,b)=>a.localeCompare(b, 'es'));
}
export function isInSelectedPeriods(calendar, activity, selected) {
  if(!Array.isArray(selected)||!selected.length)return true;
  return activityPeriodKeys(calendar,activity).some(key=>selected.includes(key));
}
