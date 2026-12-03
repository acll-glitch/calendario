export function calendarTag(calendar,index=0) {
  const base=calendar.academicTag||calendar.shortLabel||`CAL-${index+1}`;
  return calendar.kind==='treasury'?`TES-${base}-${calendar.period?.split('-').pop()||'I'}`:base;
}
export const activityCodes={clases:'CL',matricula:'MA',bienvenida:'BI',evaluacion:'EV',pago:'PA',feriado:'FE',cierre:'CI',modificatoria:'MO',registro:'NO',admision:'AD',informativa:'CH',sin_clasificar:'?'};
