export const GANTT_MOBILE_MESSAGE='El cronograma Gantt no está disponible en celular. Ábrelo en una computadora.';
export function enforceGanttAvailability(ui){
 if(ui.role==='administrativo'&&ui.compactPanels&&ui.view==='gantt')return {...ui,view:'year',ganttActivityKey:null,highlightedActivityIds:[],ganttMobileNotice:(ui.ganttMobileNotice||0)+1};
 return ui;
}
