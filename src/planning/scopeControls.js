import {canOpenPlanningPanel,canManageInstitution,canCreateCalendar} from './permissions.js';
/** Presentación reactiva; no concede permisos de escritura. */
export function createScopeControls({root,studio,user,isAdministrative,canCreateActivity,planning=()=>({areas:[]})}){
 let off;
 function refresh(){
  if(!isAdministrative())return;
  const manager=canManageInstitution(user());
  root.querySelectorAll('[data-institution-action]').forEach(node=>node.hidden=!manager);
  root.querySelectorAll('[data-calendar-controls]').forEach(node=>node.hidden=!canCreateCalendar(planning(),user()));
  root.querySelectorAll('[data-planning-command="calendar"]').forEach(node=>node.hidden=!canCreateCalendar(planning(),user()));
  root.querySelectorAll('[data-planning-command="activity"]').forEach(node=>node.hidden=!canCreateActivity());
  for(const panel of studio.paneles())if(!canOpenPlanningPanel(user(),panel.id)&&panel.abierto)studio.comandos.ejecutar('panel.cerrar',panel.id);
 }
 return {refresh,mount(){off=studio.bus.on('paneles:cambio',refresh);refresh();},destroy(){off?.();}};
}
