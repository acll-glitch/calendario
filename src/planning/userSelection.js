import {escapeHtml as esc} from '../utils/dom.js';
import {listUsers,currentUser,userArea,userDirection,DEFAULT_USER_ID} from './users.js';

export const CURRENT_USER_KEY='isur:calendario:usuario-actual';
export function loadCurrentUser(storage,planning){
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
 return row(users[0])+groups.map(group=>`<li><hr class="dropdown-divider"></li><li><h6 class="dropdown-header text-truncate">${esc(group.direction.name)}</h6></li>${group.users.sort((a,b)=>Number(b.rank==='director')-Number(a.rank==='director')||a.name.localeCompare(b.name,'es')).map(row).join('')}`).join('');
}
export function createUserSelector({root,planning,ui,storage,onSelect,onError}){
 const button=root.querySelector('[data-user-toggle]'),menu=root.querySelector('[data-user-menu]');let controller;
 function render(){
  if(!button)return;
  const user=currentUser(planning(),ui().currentUserId),label=userLabel(planning(),user);
  button.title=label;button.setAttribute('aria-label',`Usuario de prueba: ${label}`);
  button.querySelector('[data-user-label]').textContent=label;menu.innerHTML=userMenuMarkup(planning(),user.id);
 }
 return {render,mount(){if(!button)return;controller=new AbortController();menu.addEventListener('click',event=>{
  const choice=event.target.closest('[data-current-user]');if(!choice)return;
  try{onSelect(saveCurrentUser(storage,planning(),choice.dataset.currentUser));render();}catch(error){onError(error.message);}
 },{signal:controller.signal});render();},destroy(){controller?.abort();}};
}
