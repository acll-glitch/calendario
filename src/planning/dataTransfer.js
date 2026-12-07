import {validatePlanning} from './domain.js';
import {PLANNING_STORAGE_KEY} from './storageKeys.js';

/* R43.5 · Exportar e importar los datos de este navegador.
 * Cada persona que prueba en GitHub Pages guarda sus cambios solo en su navegador.
 * «Exportar mis datos» los descarga como .json; «Importar datos» los carga en otro navegador
 * (por ejemplo, el de quien revisa) después de validarlos y pedir confirmación. */
export const EXPORT_FORMAT='isur-calendario-prueba';

const pad=n=>String(n).padStart(2,'0');
export function exportFileName(now=new Date()){
 return `isur-calendario-datos-${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}.json`;
}

export function buildExport(planning,{userName='',now=new Date()}={}){
 validatePlanning(planning);
 return {formato:EXPORT_FORMAT,clave:PLANNING_STORAGE_KEY,exportado:now.toISOString(),usuario:userName,planificacion:planning};
}

/** Lee el archivo y lo valida por completo. Lanza un error en español si no se puede cargar. */
export function readImport(text){
 let data;
 try{data=JSON.parse(text);}catch{throw Error('El archivo no es un JSON válido.');}
 if(!data||typeof data!=='object'||data.formato!==EXPORT_FORMAT||!data.planificacion||typeof data.planificacion!=='object')throw Error('El archivo no es una exportación del calendario de prueba.');
 if(data.clave!==PLANNING_STORAGE_KEY)throw Error('El archivo es de otra versión del prototipo y no se puede cargar.');
 try{validatePlanning(data.planificacion);}catch(error){throw Error(`El archivo tiene datos inválidos: ${error.message}`);}
 return data;
}

export function importSummary(data){
 const p=data.planificacion,count=list=>(Array.isArray(list)?list:[]).filter(item=>!item?.deletedAt).length;
 const date=new Date(data.exportado),when=Number.isNaN(date.getTime())?'fecha desconocida':date.toLocaleString('es-PE',{dateStyle:'medium',timeStyle:'short'});
 const n=(value,one,many)=>`${value} ${value===1?one:many}`;
 return {who:data.usuario||'Sin usuario',when,counts:[n(count(p.activities),'actividad','actividades'),n(count(p.calendars),'calendario','calendarios'),n((p.almanaque||[]).length,'día no laborable','días no laborables'),n((p.history||[]).length,'cambio en Historial','cambios en Historial')].join(' · ')};
}

/** Reemplaza los datos guardados. Valida otra vez justo antes de escribir. */
export function applyImport(storage,data){
 validatePlanning(data.planificacion);
 storage.setItem(PLANNING_STORAGE_KEY,JSON.stringify(data.planificacion));
}
