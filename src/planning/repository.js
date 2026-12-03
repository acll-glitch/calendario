import {prepareModelAlignment} from './modelAlignment.js';
import {prepareRonda22} from './demoPeople.js';
import {prepareDemoAssignments} from './demoAssignments.js';
/** Contrato mínimo intercambiable: load() / save(model) devuelven Promises.
 * La implementación futura podrá llamar a HttpService del portal sin exponer Oracle al navegador.
 */
import {validatePlanning} from './domain.js';
import {prepareDemoPlanning} from './organization.js';
import {prepareQueryModel} from './queryModel.js';
import {prepareNonWorkingPlanning} from './nonWorkingDays.js';
import {prepareCalendarPublication} from './calendarPublication.js';
export const PLANNING_STORAGE_KEY='isur:planificacion:prueba-v1_3-consultas-v8'; // R29: pagos de 2026-II corregidos
export function discardLegacyPlanning(storage){
 const keys=new Set(['isur:planificacion:prueba-v1_3-consultas-v7','isur:planificacion:prueba-v1_3-consultas-v6','isur:planificacion:prueba-v1_3-consultas-v5','isur:planificacion:prueba-v1_3-consultas-v4','isur:planificacion:prueba-v1_3-grupos-v3','calendario-academico:v1','isur-v2:categorias','isur-periodos-v8','isur:own-direction','isur:own-area']);
 for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith('isur:planificacion:prueba-')&&key!==PLANNING_STORAGE_KEY)keys.add(key);}
 for(const key of keys)storage.removeItem?.(key);
}
export function createLocalPlanningRepository({storage,key=PLANNING_STORAGE_KEY}={}){
 if(!storage||typeof storage.getItem!=='function'||typeof storage.setItem!=='function')throw Error('Repositorio sin almacenamiento.');
 return {
  async load(){if(key===PLANNING_STORAGE_KEY)discardLegacyPlanning(storage);const raw=storage.getItem(key);if(raw===null)return null;const original=JSON.parse(raw);const demo=prepareModelAlignment(prepareRonda22(prepareDemoAssignments(prepareCalendarPublication(prepareNonWorkingPlanning(prepareDemoPlanning(prepareQueryModel(original)),{preserveHistory:true})))));validatePlanning(demo);if(JSON.stringify(demo)!==raw)storage.setItem(key,JSON.stringify(demo));return demo;},
  async save(model){validatePlanning(model);storage.setItem(key,JSON.stringify(model));return true;}
 };
}
