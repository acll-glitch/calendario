/** Los meses son límites de presentación, NO definen pertenencia de una actividad a un periodo. */
const monthPattern=/^(20\d{2})-(0[1-9]|1[0-2])$/;
const periodPattern=/^20\d{2}-(?:I|II|III|IV|V|[A-Z][\w-]{0,19})$/;
export function validMonth(value){return typeof value==='string'&&monthPattern.test(value);}
export function monthAfter(month,count){const [y,m]=month.split('-').map(Number);const d=new Date(Date.UTC(y,m-1+count,1));return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}`;}
export function monthCount(start,end){if(!validMonth(start)||!validMonth(end))return -1;return (Number(end.slice(0,4))-Number(start.slice(0,4)))*12+Number(end.slice(5,7))-Number(start.slice(5,7))+1;}
export function validatePeriodDefinition(period,existing=[]){
 if(!period||typeof period.id!=='string'||!periodPattern.test(period.id))throw Error('El código del periodo debe tener un formato como 2027-I.');
 if(typeof period.title!=='string'||!period.title.trim()||period.title.length>120)throw Error('Indica un nombre de periodo válido.');
 if(!['pregrado','posgrado','otros'].includes(period.studyLevel))throw Error('Selecciona un nivel válido.');
 if(!validMonth(period.startMonth)||monthCount(period.startMonth,period.endMonth)<1||monthCount(period.startMonth,period.endMonth)>60)throw Error('Selecciona meses válidos, en orden, hasta un máximo de 60 meses.');
 if(existing.some(p=>p.id===period.id))throw Error('Ya existe ese código de periodo.');
 return true;
}
export function validatePeriodDefinitions(items){
 if(!Array.isArray(items)||items.length>100)throw Error('La colección de periodos es inválida.');
 const seen=[];for(const item of items){validatePeriodDefinition(item,seen);seen.push(item);}
}
export function validateCustomAreas(areas){
 if(!Array.isArray(areas)||areas.length>50)throw Error('Las áreas del respaldo no son válidas.');
 const seen=new Set();for(const area of areas){
  if(!area||!/^[a-z][a-z0-9-]{2,49}$/.test(area.id)||typeof area.name!=='string'||!area.name.trim()||area.name.length>70||seen.has(area.id))throw Error('Hay áreas inválidas o duplicadas.');
  seen.add(area.id);
 }
}
export function createAnnualCalendar({title,group,studyLevel,startMonth,endMonth,format='natural',periodIds=[]},idFactory){
 if(typeof title!=='string'||!title.trim()||title.length>120)throw Error('Escribe un nombre válido.');
 if(typeof group!=='string'||!group.trim()||group.length>120)throw Error('Escribe un grupo válido.');
 if(!['pregrado','posgrado','otros'].includes(studyLevel))throw Error('Selecciona un nivel válido.');
 if(!validMonth(startMonth))throw Error('Elige el primer mes del calendario.');
 if(!['natural','personalizado','intervalo'].includes(format))throw Error('Selecciona una opción de calendario válida.');
 const first=format==='natural'?`${startMonth.slice(0,4)}-01`:startMonth;
 const last=format==='intervalo'?endMonth:monthAfter(first,11);
 if(!validMonth(last)||monthCount(first,last)<1||monthCount(first,last)>60)throw Error('El intervalo debe estar ordenado y comprender entre 1 y 60 meses.');
 return {id:idFactory(),title:title.trim(),group:group.trim(),studyLevel,kind:'calendar',calendarType:'custom',start:first+'-01',weeks:calendarRangeWeeks(first,last),year:Number(first.slice(0,4)),startMonth:first,endMonth:last,periodIds:[...new Set(periodIds)],activities:[]};
}

/** Semanas técnicas de compatibilidad; el alcance exacto se define por los meses. */
export function calendarRangeWeeks(first,last){
 const [y,m]=first.split('-').map(Number),[ey,em]=last.split('-').map(Number);
 return Math.ceil((Date.UTC(ey,em,1)-Date.UTC(y,m-1,1))/604800000);
}
