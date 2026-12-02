/** Participación: responsable primero y colaboradoras después. */
export const involvedAreaIds=a=>[a.responsibleAreaId,...(a.collaboratorAreaIds||[])].filter(Boolean);
export const onlyCollaborates=(a,ids=[])=>ids.length>0&&!ids.includes(a.responsibleAreaId)&&(a.collaboratorAreaIds||[]).some(id=>ids.includes(id));
/** Promover un área retira su colaboración y limpia una persona ajena. */
export function promoteResponsibleArea(activity,id,people=[]){return {...activity,responsibleAreaId:id,collaboratorAreaIds:(activity.collaboratorAreaIds||[]).filter(value=>value!==id),responsiblePersonId:people.some(p=>p.id===activity.responsiblePersonId&&p.areaId===id)?activity.responsiblePersonId:''};}
