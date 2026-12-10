import {escapeHtml as esc} from '../utils/dom.js';
import {listUsers,currentUser,userArea,userDirection,DEFAULT_USER_ID} from './users.js';

export const CURRENT_USER_KEY='isur:calendario:usuario-actual';
// R46.1 (10/12/2026): para las pruebas de Registro y la sustentación, el selector de usuario de prueba
// queda oculto y todos entran como Administrador general. Se activa con ?usuarios=1 en la dirección.
// Sin navegador (pruebas de node) se comporta como antes.
export const testUsersEnabled=(search=globalThis.location?.search)=>search===undefined||new URLSearchParams(search).get('usuarios')==='1';
export function loadCurrentUser(storage,planning,search){
 if(!testUsersEnabled(search))return DEFAULT_USER_ID;
 try{return currentUser(planning,storage.getItem(CURRENT_USER_KEY)).id;}catch{return DEFAULT_USER_ID;}
}
export function saveCurrentUser(storage,planning,id){
 const user=currentUser(planning,id);storage.setItem(CURRENT_USER_KEY,user.id);return user.id;
}
export const userLabel=(planning,user)=>[user.name,userArea(planning,user)?.name||userDirection(planning,user)?.name].filter(Boolean).join(' · ');
export function userMenuMarkup(planning,id){
 const users=listUsers(planning),selected=currentUser(planning,id);
 const row=user=>`<li><button type="button" class="dropdown-item text-nowrap d-flex align-items-center gap-2 ${user.id===selected.id?'active':''}" data-current-user="${esc(user.id)}" ${user.id===selected.id?'aria-current="true"':''}><span class="text-truncate" title="${esc(userLabel(planning,user))}">${esc(userLabel(planning,user))}</span>${user.rank==='director'?'<span class="badge bg-primary-subtle text-primary-emphasis flex-shrink-0">Dirección</span>':''}</button></li>`;
 const groups=planning.directions.map(direction=>({direction,users:users.filter(user=>userDirection(planning,user)?.id===direction.id)})).filter(group=>group.users.length);
 return row(users[0])+groups.map(group=>`<li><hr class="dropdown-divider"></li><li><h6 class="dropdown-header text-truncate">${esc(group.direction.name)}</h6></li>${group.users.sort((a,b)=>Number(b.rank==='director')-Number(a.rank==='director')||a.name.localeCompare(b.name,'es')).map(row).join('')}`).join('')+`<li><hr class="dropdown-divider"></li><li><h6 class="dropdown-header">Consulta</h6></li>${users.filter(user=>user.rank==='consultor').map(row).join('')}`;
}
export function createUserSelector({root,planning,ui,storage,onSelect,onError,enabled=testUsersEnabled()}){
 const button=root.querySelector('[data-user-toggle]');let controller;
 function render(){
  if(!button)return;
  if(!enabled){root.querySelectorAll('[data-user-toggle]').forEach(toggle=>{const box=toggle.closest('.dropdown')||toggle;box.hidden=true;box.classList.add('d-none');});return;}
  // La capa conserva un acceso al mismo selector mientras su fondo bloquea la barra.
  root.querySelectorAll('[data-filter-layer] > .offcanvas-header').forEach(header=>{
   if(header.querySelector('[data-user-toggle]'))return;
   const slot=header.ownerDocument.createElement('div');slot.className='dropdown flex-shrink-0 ms-2';
   slot.innerHTML='<button type="button" class="btn btn-sm btn-link text-body p-0" data-bs-toggle="dropdown" data-user-toggle aria-expanded="false"><i class="bi bi-person-circle" aria-hidden="true"></i><span class="visually-hidden" data-user-label></span></button><ul class="dropdown-menu dropdown-menu-end overflow-y-auto" data-user-menu></ul>';
   header.querySelector('.btn-close').before(slot);header.querySelector('h2')?.classList.add('text-truncate');
  });
  const user=currentUser(planning(),ui().currentUserId),label=userLabel(planning(),user),markup=userMenuMarkup(planning(),user.id);
  for(const toggle of root.querySelectorAll('[data-user-toggle]')){
   toggle.title=label;toggle.setAttribute('aria-label',`Usuario de prueba: ${label}`);toggle.querySelector('[data-user-label]').textContent=label;
   toggle.closest('.dropdown').querySelector('[data-user-menu]').innerHTML=markup;
  }
 }
 return {render,mount(){if(!button)return;if(!enabled){render();return;}controller=new AbortController();root.addEventListener('click',event=>{
  const choice=event.target.closest('[data-current-user]');if(!choice)return;
  try{onSelect(saveCurrentUser(storage,planning(),choice.dataset.currentUser));render();}catch(error){onError(error.message);}
 },{signal:controller.signal});render();},destroy(){controller?.abort();}};
}
