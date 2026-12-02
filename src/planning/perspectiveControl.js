export const PERSPECTIVE_KEY='isur:calendario:perspectiva-visible';

/** Solo recuerda la visibilidad; los permisos y la perspectiva siguen en el estado. */
export function createPerspectiveControl({element,storage,role}){
 const tabs=element.querySelector('[data-planning-host="view-tabs"]');
 const toggle=element.querySelector('[data-perspective-toggle]');
 const badge=element.querySelector('[data-perspective-badge]');
 const allowed=role==='administrativo';
 let shown=false,scope='all';
 try{shown=storage.getItem(PERSPECTIVE_KEY)==='true';}catch{/* Sin almacenamiento: oculta al abrir. */}
 function render(activeScope=scope){
  scope=activeScope;
  tabs.hidden=!allowed||!shown;
  toggle.hidden=!allowed;
  toggle.setAttribute('aria-pressed',String(allowed&&shown));
  toggle.setAttribute('aria-expanded',String(allowed&&shown));
  toggle.setAttribute('aria-label',shown?'Ocultar perspectiva':'Mostrar perspectiva');
  toggle.title=shown?'Ocultar perspectiva':'Mostrar perspectiva';
  toggle.innerHTML=`<i class="bi bi-eye${shown?'-slash':''}" aria-hidden="true"></i>`;
  badge.hidden=!allowed||shown||scope==='all';
  badge.textContent=scope==='academic'?'Académica':scope==='administrative'?'Administrativa':'';
 }
 function setShown(value){
  if(!allowed)return;
  shown=value;
  try{storage.setItem(PERSPECTIVE_KEY,String(shown));}catch{/* La elección dura hasta recargar. */}
  render();
 }
 return {render,toggle:()=>setShown(!shown),show(){setShown(true);tabs.querySelector('.active')?.focus({preventScroll:true});}};
}
