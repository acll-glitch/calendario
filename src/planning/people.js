import {demoAreas} from './organization.js';
const firstNames=['Carlos','Teresa','Jorge','Ana','Luis','Elena','Miguel','Diana','Raúl','Patricia','Sofía','Andrés','Lucía','José','María','Diego','Rosa','Daniel','Carmen','Víctor','Isabel','Pedro','Valeria','Julio','Paola','Martín','Laura','Hugo','Claudia','Renato'];
const lastNames=['Mendoza','Quispe','Salazar','Torres','Vargas','Rojas','Flores','Castro','Huamán','Paredes','Gutiérrez','Álvarez','Vega','Sánchez','Ramos','Herrera','Medina','Cruz','Cáceres','Navarro','Aguilar','López','Silva','Reyes','Morales','Ortiz','Castillo','Díaz','Romero','Chávez'];
/** R22 reemplaza Persona A/B/C por nombres sin área; conserva ids y nombres personalizados. */
export function preparePeopleCatalog(planning){
 const migrate=planning.meta?.demoNamesVersion!==1;
 const cleanArea=area=>{
  if(!migrate||!area)return area;
  const reference=demoAreas.find(item=>item.id===area.id);
  return reference&&area.name===reference.name+' (simulación)'?{...area,name:reference.name}:area;
 };
 const areas=(planning.areas||[]).map(cleanArea),original=planning.people||[];
 const generated=person=>migrate&&['A','B','C'].some(letter=>person.id===`persona-${person.areaId}-${letter}`&&person.name.startsWith(`Persona ${letter} · `));
 const usedNames=new Set(original.filter(person=>!generated(person)).map(person=>person.name));let cursor=0;
 const nextName=()=>{let name;do{const i=cursor++;name=firstNames[i%firstNames.length]+' '+lastNames[(i+Math.floor(i/firstNames.length))%lastNames.length]+(i>=900?' '+lastNames[Math.floor(i/900)%lastNames.length]:'');}while(usedNames.has(name));usedNames.add(name);return name;};
 const people=original.map(person=>generated(person)?{...person,name:nextName()}:person);
 for(const area of areas)if(!people.some(person=>person.areaId===area.id))for(const letter of ['A','B','C'])people.push({id:`persona-${area.id}-${letter}`,areaId:area.id,name:nextName()});
 if(!migrate&&people.length===original.length)return planning;
 // Las etiquetas históricas de áreas generadas se actualizan, sin alterar cambios del usuario ni sus asociaciones.
 const history=(planning.history||[]).map(entry=>{
  if(!migrate||entry.entityType!=='area')return entry;
  const before=cleanArea(entry.before),after=cleanArea(entry.after),reference=demoAreas.find(area=>area.id===entry.entityId);
  return {...entry,...(Object.hasOwn(entry,'before')?{before}:{}),...(Object.hasOwn(entry,'after')?{after}:{}),...(reference&&entry.entityName===reference.name+' (simulación)'?{entityName:reference.name}:{})};
 });
 return {...planning,areas,people,history,meta:{...planning.meta,demoNamesVersion:1}};
}

export function validatePeopleSelection(activity,planning,{required=false}={}){
 const id=activity.responsiblePersonId,collaborators=activity.collaboratorPersonIds||[],people=planning.people||[];
 if(required&&!id)throw Error('Elige un responsable');
 if(id&&!people.some(person=>person.id===id&&activity.responsibleAreaId===person.areaId))throw Error('Elige un responsable del área responsable');
 if(!Array.isArray(collaborators)||new Set(collaborators).size!==collaborators.length||collaborators.some(value=>value===id||!people.some(person=>person.id===value)))throw Error('Revisa los colaboradores');
 return true;
}

export function validatePeopleCatalog(planning){
 if(planning.people===undefined)return true;
 if(!Array.isArray(planning.people)||planning.people.length>2000)throw Error('Catálogo de personas inválido');
 const ids=new Set();
 for(const person of planning.people){
  // Se conservan referencias del catálogo al deshacer un área, igual que el historial.
  if(!person||typeof person.id!=='string'||!person.id||ids.has(person.id)||typeof person.name!=='string'||!person.name.trim()||typeof person.areaId!=='string'||!person.areaId)throw Error('Persona o área inválida');
  ids.add(person.id);
 }
 return true;
}

export function peopleSummary(activity,planning,{full=false}={}){
 const responsible=planning.people?.find(person=>person.id===activity.responsiblePersonId);
 const count=activity.collaboratorPersonIds?.length||0;
 const name=responsible?responsible.name:'—';
 return `Responsable: ${name}${count?` · ${count} ${count===1?'colaborador':'colaboradores'}`:''}`;
}
