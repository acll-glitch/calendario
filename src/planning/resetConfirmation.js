export const RESET_MESSAGE='Se restablecerá la vista original de los paneles.';

/** Ronda 12: la confirmación va EN EL MISMO LUGAR del menú Paneles (sin ventana encima).
 * "Restablecer distribución" se reemplaza por este renglón; cerrar el menú es desistir. */
export function resetConfirmationMarkup(){
 return `<div class="d-flex align-items-center gap-2 px-3 py-1" data-studio-reset-confirmation><span class="small text-body-secondary flex-grow-1" title="${RESET_MESSAGE}">Se restablecerá la vista original.</span><button type="button" class="btn btn-sm btn-primary py-0" data-studio-reset-accept>Restablecer</button></div>`;
}

/** Vuelve a la distribución inicial de AppStudio (conserva el modo compacto actual). */
export function resetLayout({studio,view}){
 const current=studio.store.getState(),initial=structuredClone(studio.inicial);
 initial.ui.compacto=!!current.ui.compacto;
 studio.persistencia.limpiar();
 studio.store.dispatch(view.AppStudio.acciones.restablecer(initial));
}
