/** Guía solicitada por el alumno: no se abre al cargar ni guarda preferencias. */
export function createFavoritesGuide({root,Popover}){
 const view=root.ownerDocument.defaultView;
 const announcement=root.ownerDocument.createElement('span');announcement.className='visually-hidden';announcement.setAttribute('role','status');announcement.setAttribute('aria-live','polite');announcement.setAttribute('aria-atomic','true');root.append(announcement);
 let stage=null,popover=null,frame=null,announcementFrame=null,anchor=null,marked=false;
 function clear(){view.cancelAnimationFrame(frame);view.cancelAnimationFrame(announcementFrame);frame=null;announcementFrame=null;popover?.dispose();popover=null;anchor?.removeAttribute('data-favorites-guide-anchor');anchor=null;announcement.textContent='';}
 function show(target,message){
  clear();if(!target||!stage)return;
  const draw=()=>{
   if(!stage||!target.isConnected||target.closest('[hidden],[inert]'))return;
   if(target.closest('.offcanvas.showing,.offcanvas.hiding')){frame=view.requestAnimationFrame(draw);return;}
   anchor=target;
   target.setAttribute('data-favorites-guide-anchor','');
   target.dispatchEvent(new view.CustomEvent('planning:guide-anchor',{bubbles:true}));
   const container=target.closest('.offcanvas-body')||target.closest('.tool-panel')||root;container.append(announcement);
   popover=new Popover(target,{trigger:'manual',animation:false,placement:'bottom',fallbackPlacements:['top','left','right'],container,html:true,sanitize:false,
    template:'<div class="popover planning-favorites-guide" role="dialog" aria-label="Ayuda para Mi calendario"><div class="popover-arrow"></div><div class="popover-body"></div></div>',
    content:`<span>${message}</span><button type="button" class="btn btn-sm btn-link" data-favorites-guide-skip>Saltar</button>`});
   popover.show();
   announcementFrame=view.requestAnimationFrame(()=>{if(stage&&target===anchor)announcement.textContent=message;});
  };
  frame=view.requestAnimationFrame(draw);
 }
 const skip=event=>{if(event.target.closest('[data-favorites-guide-skip]')){const target=anchor;clear();stage=null;target?.focus({preventScroll:true});}};
 root.addEventListener('click',skip);
 return {
  start(){stage='choose';marked=false;},
  saved(){if(stage==='choose')marked=true;},
  beforeRender:clear,
  choice(target,hasFavorites){if(!hasFavorites)marked=false;if(stage==='choose')show(target,marked?'Listo. Vuelve con ←':'Toca ★ para guardarla');},
  back(target,hasFavorites){if(stage!=='choose')return;clear();stage=hasFavorites?'activate':null;if(stage)show(target,'Actívalo aquí');},
  close(){const active=!!stage;stage=null;clear();return active;},
  destroy(){stage=null;clear();announcement.remove();root.removeEventListener('click',skip);}
 };
}
