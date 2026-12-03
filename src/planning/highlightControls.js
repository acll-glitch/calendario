/** Ronda 6: sustituye al resaltador con ✕ de la parte 36. */
export function syncClearHighlights(button,ids=[]){
 const count=new Set(ids).size;
 button.hidden=count===0;
 const label=button.querySelector('[data-clear-label]');
 label.textContent=`Quitar resaltados (${count})`;
}
export function syncClearFavorites(button,ids=[]){
 if(!button)return;
 const count=new Set(ids).size;
 button.hidden=count===0;
 button.querySelector('[data-clear-favorites-label]').textContent=`Quitar favoritas (${count})`;
}
