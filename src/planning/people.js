const firstNames=['Carlos','Teresa','Jorge','Ana','Luis','Elena','Miguel','Diana','Raúl','Patricia','Sofía','Andrés','Lucía','José','María','Diego','Rosa','Daniel','Carmen','Víctor','Isabel','Pedro','Valeria','Julio','Paola','Martín','Laura','Hugo','Claudia','Renato'];
const lastNames=['Mendoza','Quispe','Salazar','Torres','Vargas','Rojas','Flores','Castro','Huamán','Paredes','Gutiérrez','Álvarez','Vega','Sánchez','Ramos','Herrera','Medina','Cruz','Cáceres','Navarro','Aguilar','López','Silva','Reyes','Morales','Ortiz','Castillo','Díaz','Romero','Chávez'];
/** Añade tres personas por área nueva; conserva nombres y personas existentes. */
export function preparePeopleCatalog(planning){
 const areas=planning.areas||[],original=planning.people||[],people=[...original];
 const usedNames=new Set(original.map(person=>person.name));let cursor=0;
 const nextName=()=>{let name;do{const i=cursor++;name=firstNames[i%firstNames.length]+' '+lastNames[(i+Math.floor(i/firstNames.length))%lastNames.length]+(i>=900?' '+lastNames[Math.floor(i/900)%lastNames.length]:'');}while(usedNames.has(name));usedNames.add(name);return name;};
 for(const area of areas)if(!people.some(person=>person.areaId===area.id))for(const letter of ['A','B','C'])people.push({id:`persona-${area.id}-${letter}`,areaId:area.id,name:nextName()});
 return people.length===original.length?planning:{...planning,people};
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
  // Se conservan referencias históricas del catálogo.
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
