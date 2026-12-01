import {actions} from '../state/actions.js';
import {sameItems} from '../state/selectors.js';
export function createWorkspacePreferencesService({store,repository,schedule=setTimeout,cancel=clearTimeout}){
  let off,timer,dirty=false;
  function flush(){
    cancel(timer);timer=undefined;if(!dirty)return;
    try{repository.save(store.getState().ui);dirty=false;}
    catch{store.dispatch(actions.storageError('No se pudo guardar la distribución de paneles en este navegador.'));}
  }
  return {
    initialize(){
      try{const preferences=repository.load();if(preferences)store.dispatch(actions.restoreWorkspace(preferences));}
      catch{store.dispatch(actions.storageError('No se pudo recuperar la distribución de paneles. Se usará la distribución inicial.'));}
      off=store.subscribe(s=>[s.ui.panels,s.ui.dockWidths,s.ui.panelOrder],()=>{dirty=true;cancel(timer);timer=schedule(flush,180);},{equals:sameItems});
    },
    flush,
    destroy(){off?.();flush();},
  };
}
