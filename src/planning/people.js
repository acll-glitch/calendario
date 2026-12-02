/** Catálogo ficticio, independiente de las actividades importadas o guardadas. */
export function preparePeopleCatalog(planning){
 const people=planning.people||[],areas=planning.areas||[];
 const missing=areas.filter(area=>!people.some(person=>person.areaId===area.id));
 if(planning.people&&!missing.length)return planning;
 return {...planning,people:[...people,...missing.flatMap(area=>['A','B','C'].map(letter=>({id:`persona-${area.id}-${letter}`,areaId:area.id,name:`Persona ${letter} · ${area.name}`})))]};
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
 const name=responsible?(full?responsible.name:responsible.name.split(' · ')[0]):'—';
 return `Responsable: ${name}${count?` · ${count} ${count===1?'colaborador':'colaboradores'}`:''}`;
}
