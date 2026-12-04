import {preparePeopleCatalog} from './people.js';

export const DEFAULT_USER_ID='admin-general';
const administrators=Object.freeze([
 {id:DEFAULT_USER_ID,name:'Administrador general',rank:'administrador-general',areaId:null,directionId:null},
 {id:'director-academico',name:'María Chanamé',rank:'director',areaId:null,directionId:'direccion-2'},
 {id:'director-gestion-academica',name:'Elvis Cáceres',rank:'director',areaId:null,directionId:'direccion-3'}
]);
export const CONSULTANT_ID='docente-prueba';
const consultant=Object.freeze({id:CONSULTANT_ID,name:'Docente de prueba',rank:'consultor',areaId:null,directionId:null});
export const userType=user=>({'administrador-general':'AD',director:'ED',trabajador:'EA',consultor:'CO'})[user?.rank]||null;
const workerAreas=['demo-docencia','demo-evaluaciones','demo-unidad-academica','demo-registro-academico','demo-tesoreria','demo-vida-estudiantil','demo-admision'];
/** Catálogo único de usuarios de prueba; no cambia los responsables del catálogo de personas. */
export function listUsers(planning,{rank,areaId,directionId}={}){
 const people=preparePeopleCatalog(planning).people||[];
 const workers=workerAreas.flatMap(area=>['A','B'].map(letter=>people.find(p=>p.id===`persona-${area}-${letter}`)).filter(Boolean)).map(p=>({id:p.id,name:p.name,rank:'trabajador',areaId:p.areaId,directionId:null}));
 return [...administrators.map(u=>({...u})),...workers,{...consultant}].filter(u=>(rank===undefined||u.rank===rank)&&(areaId===undefined||u.areaId===areaId)&&(directionId===undefined||effectiveDirectionId(planning,u)===directionId));
}
export const userById=(planning,id)=>listUsers(planning).find(user=>user.id===id)||null;
export const currentUser=(planning,id)=>userById(planning,id)||{...administrators[0]};
export const userRank=user=>user?.rank||null;
export const userArea=(planning,user)=>planning.areas.find(area=>area.id===user?.areaId)||null;
export const effectiveDirectionId=(planning,user)=>user?.areaId?userArea(planning,user)?.directionId||null:user?.directionId||null;
export const userDirection=(planning,user)=>planning.directions.find(direction=>direction.id===effectiveDirectionId(planning,user))||null;
