import {defaultDock,dockStorageKey,restoredDockPreferences} from './dockAdapter.js';

/** Cambia la distribución por tamaño sin sobrescribir la del otro tamaño. */
export function createResponsivePlanningDock({store,storage,media}){
 const layouts=new Map();let compact=media.matches;
 function restore(){
  let saved=layouts.get(compact);
  if(!saved)try{const raw=storage.getItem(dockStorageKey(compact));if(raw)saved=restoredDockPreferences(JSON.parse(raw));}catch{/*conservar el diseño en memoria*/}
  if(!saved){
   saved=structuredClone(defaultDock);
   if(compact)for(const panel of Object.values(saved.panels))Object.assign(panel,{open:false,pinned:false});
  }
  store.dispatch({type:'planning/dockViewport',payload:{compact,dock:saved}});
 }
 function change(){
  if(compact===media.matches)return;
  const current=store.getState().ui.dock;layouts.set(compact,current);
  try{storage.setItem(dockStorageKey(compact),JSON.stringify(current));}catch{/*conservar el diseño en memoria*/}
  compact=media.matches;restore();
 }
 return {mount(){restore();media.addEventListener('change',change);},destroy(){media.removeEventListener('change',change);}};
}
