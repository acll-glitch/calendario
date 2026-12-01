/** Cambios exclusivos de ventanas; no reconstruir meses o Gantt por un pin o arrastre. */
export function panelVisibilityOnlyChange(previous,next){
 if(!previous||!next||previous.planning!==next.planning||!previous.ui||!next.ui)return false;
 const keys=new Set([...Object.keys(previous.ui),...Object.keys(next.ui)]);
 return [...keys].every(key=>key==='dock'||Object.is(previous.ui[key],next.ui[key]));
}
