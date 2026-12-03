const keys=['data-calendar-period-menu','data-row-more','data-choose-favorites','data-important','data-publish-calendar','data-holiday-type-tile','data-holiday-add-year','data-planning-command','data-tree-add-category','data-tree-add-date','data-tree-rename','data-edit-current','data-open-activity','data-detail-source','data-detail','data-day','data-remove-holiday','data-mark-holiday','data-panel-access'];
export function rememberFocusTarget(element){
 if(!element)return null;
 const key=keys.find(key=>element.hasAttribute?.(key));
 return {element,key,value:key?element.getAttribute(key):null,panelId:element.closest?.('[data-panel]')?.dataset.panel};
}
/** Un guardado puede volver a pintar el botón original; buscar su misma identidad. */
export function restoreFocusTarget(target,root){
 if(!target)return false;
 const usable=element=>element&&root.contains(element)&&!element.disabled&&!element.closest('[inert],[hidden]')&&element.getClientRects().length&&element.ownerDocument.defaultView.getComputedStyle(element).visibility!=='hidden';
 let element=target.element;
 if(!usable(element)&&target.key){
  const candidates=[...root.querySelectorAll(`[${target.key}]`)];
  element=candidates.find(candidate=>candidate.getAttribute(target.key)===target.value&&(!target.panelId||candidate.closest('[data-panel]')?.dataset.panel===target.panelId)&&usable(candidate));
 }
 if(!usable(element))return false;
 element.focus({preventScroll:true});return true;
}
