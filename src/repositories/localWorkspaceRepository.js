import {workspacePreferences} from '../domain/workspaceLayout.js';
export function createLocalWorkspaceRepository({storage,key='calendario-academico:workspace:v1'}){
  return {
    load(){
      const raw=storage.getItem(key);if(raw===null)return null;
      const envelope=JSON.parse(raw);
      if(envelope?.version!==1||!envelope.layout||typeof envelope.layout!=='object')throw new Error('Preferencias de paneles no válidas.');
      return workspacePreferences(envelope.layout);
    },
    save(layout){storage.setItem(key,JSON.stringify({version:1,layout:workspacePreferences(layout)}));},
  };
}
