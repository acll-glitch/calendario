import {canOpenPlanningPanel,canManageInstitution} from './permissions.js';
/** Presentación reactiva; no concede permisos de escritura. */
export function createScopeControls({root,studio,user,isAdministrative,canCreateActivity}){
 let off;
 function refresh(){
  if(!isAdministrative())return;
  const manager=canManageInstitution(user());
  root.querySelectorAll('[data-institution-action]').forEach(node=>node.hidden=!manager);
  root.querySelectorAll('[data-planning-command="activity"]').forEach(node=>node.hidden=!canCreateActivity());
  for(const panel of studio.paneles())if(!canOpenPlanningPanel(user(),panel.id)&&panel.abierto)studio.comandos.ejecutar('panel.cerrar',panel.id);
 }
 return {refresh,mount(){off=studio.bus.on('paneles:cambio',refresh);refresh();},destroy(){off?.();}};
}
