import {activityNameKey} from './domain.js';

export const calendarNameConflict=(planning,name,exceptId=null)=>planning.calendars.some(calendar=>!calendar.deletedAt&&calendar.id!==exceptId&&activityNameKey(calendar.name)===activityNameKey(name));
export function retiredCalendars(planning,search=''){
 const query=activityNameKey(search);
 // R46.9: «Limpiar papelera» marca purgedAt; esos ya no están en la papelera ni se recuperan.
 return planning.calendars.filter(calendar=>calendar.deletedAt&&!calendar.purgedAt&&(!query||activityNameKey(calendar.name).includes(query))).sort((a,b)=>a.name.localeCompare(b.name,'es'));
}
/** Recuperar solo cambia el retiro y, si se pide, el nombre. Conserva estado y asociaciones. */
export function calendarRecovery(planning,id,name){
 const before=planning.calendars.find(calendar=>calendar.id===id&&calendar.deletedAt&&!calendar.purgedAt);
 if(!before)throw Error('Calendario retirado no encontrado.');
 name=name===undefined?before.name:String(name).trim();
 if(!name||name.length>120)throw Error('Indica el nombre del calendario (máximo 120 caracteres).');
 if(calendarNameConflict(planning,name,id))throw Error('Ya existe un calendario con ese nombre. Elige otro nombre para recuperarlo.');
 return {before,after:{...before,name,deletedAt:null}};
}
