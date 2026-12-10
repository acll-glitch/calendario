// R46.8 (10/12/2026): vuelve a una sola clave. Reemplaza el modo ?datos=2026 de la 46.7 (su espacio «:con-2026»
// se descarta al abrir): 2026 ahora se agrega a los datos de siempre (ver data2026.js).
const BASE='isur:planificacion:prueba-v1_3-consultas-v15';
export const PLANNING_STORAGE_KEY=BASE;
export const IMPORTANT_STORAGE_KEY=PLANNING_STORAGE_KEY+':alumno-importantes';
export const CURRENT_PLANNING_KEYS=Object.freeze([PLANNING_STORAGE_KEY,IMPORTANT_STORAGE_KEY]);
