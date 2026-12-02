import {activityCategories} from '../domain/activityCategories.js';
import {escapeHtml as esc} from '../utils/dom.js';

// Las categorías incorporadas son el catálogo base; las preferencias locales
// de estado se guardan en planning.categories sin alterar su definición visual.
export function categoryRecords(planning){
 const records=new Map(Object.entries(activityCategories).filter(([id])=>!id.startsWith('custom-')).map(([id,c])=>[id,{id,label:c.label,color:c.color,active:true}]));
 for(const c of planning?.categories||[])records.set(c.id,{...records.get(c.id),...c,active:c.active!==false});
 return [...records.values()];
}
export function categoryIsActive(planning,id){
 return id==='sin_clasificar'||categoryRecords(planning).some(c=>c.id===id&&c.active);
}
export function categoryForNewActivity(planning,id){return categoryIsActive(planning,id)?id:'sin_clasificar';}
export function categoryChoices(planning,current=null){
 return categoryRecords(planning).filter(c=>c.active||c.id===current).sort((a,b)=>Number(a.id==='sin_clasificar')-Number(b.id==='sin_clasificar'));
}
const searchKey=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
/** Actividades vigentes (sin retirar) por categoría; las mismas que cuenta la confirmación de desactivar. */
export function categoryActivityCounts(planning){
 const counts=new Map();
 for(const a of planning?.activities||[])if(!a.deletedAt)counts.set(a.category,(counts.get(a.category)||0)+1);
 return counts;
}
export const activityCountLabel=n=>n===1?'1 actividad':`${n} actividades`;
/** Filas del panel Categorías (ronda 23). Cuenta sin filtros (lo avisa el panel): desactivar afecta a todas.
 *  Sin clasificar va al final y sin botón: recibe las actividades de las categorías inactivas. */
export function categoryManagementMarkup(planning,{filter='active',search=''}={}){
 const counts=categoryActivityCounts(planning),fixed=c=>c.id==='sin_clasificar';
 const categories=categoryRecords(planning).filter(c=>(filter==='all'||c.active===(filter==='active'))&&searchKey(c.label).includes(searchKey(search))).sort((a,b)=>Number(fixed(a))-Number(fixed(b))||a.label.localeCompare(b.label,'es'));
 if(!categories.length)return `<p class="planning-empty m-0 p-2">${search.trim()?'No hay categorías con esta búsqueda.':filter==='inactive'?'No hay categorías inactivas.':'No hay categorías.'}</p>`;
 return categories.map(c=>`<div class="d-flex align-items-center gap-2 px-2 py-2 border rounded bg-body" data-category-record="${esc(c.id)}"><span class="planning-tree-color flex-shrink-0" style="background:${esc(c.color)}" aria-hidden="true"></span><span class="flex-grow-1 overflow-hidden"><span class="d-block">${esc(c.label)}</span><small class="d-block text-body-secondary">${activityCountLabel(counts.get(c.id)||0)}${fixed(c)?' · no se desactiva':c.active?'':' · inactiva'}</small></span>${fixed(c)?'':`<button type="button" class="btn btn-sm btn-outline-secondary flex-shrink-0" aria-label="${c.active?'Desactivar':'Activar'} ${esc(c.label)}" data-category-toggle-state="${esc(c.id)}">${c.active?'Desactivar':'Activar'}</button>`}</div>`).join('');
}
