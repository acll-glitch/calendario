// R46.7 (10/12/2026): con ?datos=2026 el prototipo arranca con 2026 y 2027 en un espacio propio del navegador
// («…-consultas-v15:con-2026»), sin tocar los datos de siempre. Sin el parámetro todo sigue igual.
const BASE='isur:planificacion:prueba-v1_3-consultas-v15';
export const DATA_2026=typeof location!=='undefined'&&new URLSearchParams(location.search).get('datos')==='2026';
export const PLANNING_STORAGE_KEY=BASE+(DATA_2026?':con-2026':'');
export const IMPORTANT_STORAGE_KEY=PLANNING_STORAGE_KEY+':alumno-importantes';
/** Claves vigentes de los dos modos: ninguno borra al otro al limpiar versiones anteriores. */
export const CURRENT_PLANNING_KEYS=Object.freeze([BASE,BASE+':alumno-importantes',BASE+':con-2026',BASE+':con-2026:alumno-importantes']);
