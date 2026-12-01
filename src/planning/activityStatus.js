const limaDate=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima',year:'numeric',month:'2-digit',day:'2-digit'});
export function todayInLima(now=new Date()){
 const parts=Object.fromEntries(limaDate.formatToParts(now).map(part=>[part.type,part.value]));
 return `${parts.year}-${parts.month}-${parts.day}`;
}
export function activityStatus(activity,today=todayInLima()){
 if(activity.end<today)return {label:'Vencida',className:'text-bg-danger'};
 if(activity.start>today)return {label:'Pendiente',className:'text-bg-success'};
 return {label:'En curso',className:'text-bg-warning'};
}
