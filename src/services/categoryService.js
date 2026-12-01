import {activityCategories} from '../domain/activityCategories.js';
/** Registro de categorías personalizadas para la demostración local. */
export function createCategoryService({storage,key='isur-v2:categorias'}){
 const parse=()=>{try{const data=JSON.parse(storage.getItem(key)||'[]');return Array.isArray(data)?data:[]}catch{return[]}};
 const apply=(entries)=>{for(const c of entries){if(/^personal_[a-z0-9_-]{1,50}$/i.test(c.id)&&typeof c.label==='string'&&c.label.length<=70&&/^#[0-9a-f]{6}$/i.test(c.color))activityCategories[c.id]={label:c.label,color:c.color,background:c.color+'23',priority:5,custom:true};}};
 apply(parse());
 return {
  list:()=>Object.entries(activityCategories).filter(([id])=>id.startsWith('personal_')).map(([id,{label,color}])=>({id,label,color})),
  replace(entries){
   if(!Array.isArray(entries))throw new Error('El formato de las categorías es inválido.');
   // Primero se escribe; si falla, se conserva el registro actual.
   storage.setItem(key,JSON.stringify(entries));
   for(const id of Object.keys(activityCategories))if(id.startsWith('personal_'))delete activityCategories[id];
   apply(entries);
  },
  create(name,color){
   name=(name||'').trim();if(!name||name.length>70)throw new Error('Indica un nombre de hasta 70 caracteres.');
   if(!/^#[0-9a-f]{6}$/i.test(color))throw new Error('Selecciona un color válido.');
   if(Object.values(activityCategories).some(c=>c.label.toLowerCase()===name.toLowerCase()))throw new Error('Esta categoría ya existe.');
   const id='personal_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6);
   const list=[...this.list(),{id,label:name,color}];
   try{storage.setItem(key,JSON.stringify(list));}catch{ /* funciona en memoria en navegadores restringidos */ }
   apply([{id,label:name,color}]);return id;
  }
 };
}
