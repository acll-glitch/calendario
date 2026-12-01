export function calendarTag(calendar,index=0) {
  const sheet=calendar.source?.sheet;
  const tags={'2026 REG MARZO Y REG AGOSTO':'REG','Admisión 2026':'ADM','2026-I ING MARZO':'ING-MAR','2026-I ING ABRIL':'ING-ABR','2026-II ING AGOSTO':'ING-AGO','2026-III ING OCTUBRE (PROVISIONAL)':'ING-OCT','PES 2025 (todos sin GOT)':'PES','PES 2025 GOT':'PES-GOT'};
  const base=calendar.academicTag||calendar.shortLabel||tags[sheet] || `CAL-${index+1}`;
  return calendar.kind==='treasury'?`TES-${base}-${calendar.period?.split('-').pop()||'I'}`:base;
}
export const activityCodes={clases:'CL',matricula:'MA',bienvenida:'BI',evaluacion:'EV',pago:'PA',feriado:'FE',cierre:'CI',modificatoria:'MO',registro:'NO',admision:'AD',informativa:'CH',inicio:'IN',sin_clasificar:'?'};
