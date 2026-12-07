/** Preferencias de pantalla independientes de los datos institucionales v15. */
export const GANTT_OPTIONS_KEY='isur:calendario:gantt-opciones-v1';
export const defaultGanttOptions=Object.freeze({columnWidth:100,rowHeight:2,hideNames:false,hideArrows:false,tableMode:'days'});
export function normalizeGanttOptions(value={}){
 return {columnWidth:[75,100,125,150,175,200].includes(value?.columnWidth)?value.columnWidth:100,rowHeight:[1,2,3].includes(value?.rowHeight)?value.rowHeight:2,hideNames:value?.hideNames===true,hideArrows:value?.hideArrows===true,tableMode:value?.tableMode==='dates'?'dates':'days'};
}
export function loadGanttOptions(storage){try{return normalizeGanttOptions(JSON.parse(storage.getItem(GANTT_OPTIONS_KEY)||'{}'));}catch{return {...defaultGanttOptions};}}
export function saveGanttOptions(storage,value){try{storage.setItem(GANTT_OPTIONS_KEY,JSON.stringify(normalizeGanttOptions(value)));}catch{/* La vista sigue funcionando aunque el navegador no permita preferencias. */}}
