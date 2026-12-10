export {almanacContent,almanacTilesMarkup,almanacListMarkup,almanacFormContent,almanacImpactMarkup} from './almanacViews.js';

export function syncAlmanacForm(form,{proposeRecurrence=false}={}){
 const type=form?.querySelector('[data-holiday-type]'),recurrence=form?.querySelector('[data-holiday-recurrence]');if(!type||!recurrence)return;
 if(proposeRecurrence)recurrence.value=type.value==='feriado'?'fija':'ninguna';
 const fixed=recurrence.value==='fija';
 for(const [selector,enabled] of [['[data-holiday-fixed-fields]',fixed],['[data-holiday-dated-fields]',!fixed]]){const fields=form.querySelector(selector);fields.hidden=!enabled;fields.disabled=!enabled;}
}
export function readAlmanacForm(form){
 const value=name=>form.querySelector(`[name="${name}"]`).value;
 const recurrencia=value('recurrencia');let desde,hasta;
 if(recurrencia==='fija'){
  const monthDay=(name,optional=false)=>{const month=value(name+'Mes'),day=value(name+'Dia');if(!month&&!day&&optional)return '';if(!month||!day)throw Error(`Indica el día y el mes de ${name==='desde'?'Desde':'Hasta'}.`);return `${month}-${day}`;};
  desde=monthDay('desde');hasta=monthDay('hasta',true)||desde;
 }else{desde=value('desde');hasta=value('hasta')||desde;}
 return {...(form.querySelector('[data-holiday-edit-year]')?{editYear:form.querySelector('[data-holiday-edit-year]').value}:{}),id:form.querySelector('[data-almanac-id]')?.value,tipo:value('tipo'),recurrencia,nombre:value('nombre'),desde,hasta};
}
