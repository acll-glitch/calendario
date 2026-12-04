/** Repositorio local v10: las versiones anteriores se descartan, sin migrar datos. */
import {validatePlanning} from './domain.js';
import {PLANNING_STORAGE_KEY,IMPORTANT_STORAGE_KEY} from './storageKeys.js';
export {PLANNING_STORAGE_KEY} from './storageKeys.js';
export function discardLegacyPlanning(storage){
 const keys=new Set(['isur:planificacion:alumno-importantes-v1','isur:planificacion:alumno-mi-calendario-v1','calendario-academico:v1','isur-v2:categorias','isur-periodos-v8','isur:own-direction','isur:own-area']);
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i);
  if(key?.startsWith('isur:planificacion:')&&![PLANNING_STORAGE_KEY,IMPORTANT_STORAGE_KEY].includes(key))keys.add(key);
 }
 for(const key of keys)storage.removeItem?.(key);
}
export function createLocalPlanningRepository({storage,key=PLANNING_STORAGE_KEY}={}){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('Repositorio sin almacenamiento.');
 return {
  async load(){if(key===PLANNING_STORAGE_KEY)discardLegacyPlanning(storage);const raw=storage.getItem(key);if(raw===null)return null;const model=JSON.parse(raw);validatePlanning(model);return model;},
  async save(model){validatePlanning(model);storage.setItem(key,JSON.stringify(model));return true;}
 };
}
