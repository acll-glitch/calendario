/** Ronda 21: tiempo aplicado reemplaza la selección de calendarios de R20. */
export const appliedTimePatch=({year,dateFrom='',dateTo=''})=>({calendarIds:[],dateFrom,dateTo,...(year!==undefined?{year}:{}),visibleMonth:'all',selectedDay:null});
