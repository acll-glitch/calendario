import {promoteResponsibleArea} from '../domain/involvedAreas.js';
import {escapeHtml as esc} from '../utils/dom.js';
import {validatePeopleSelection} from './people.js';
import {openActivityTile} from './activityTiles.js';
/** Los campos ocultos son la selección; cada mosaico edita un rol. */
export function createActivityPeople({form,planning,activity={},onChange}){
 const doc=form.ownerDocument,values=doc.createElement('div');values.hidden=true;form.append(values);
 let selected={responsibleAreaId:activity.responsibleAreaId||form.querySelector('[name="responsibleAreaId"]:checked')?.value||'',collaboratorAreaIds:[...(activity.collaboratorAreaIds||[])],responsiblePersonId:activity.responsiblePersonId||'',collaboratorPersonIds:[...(activity.collaboratorPersonIds||[])]};
 const sections=[form.querySelector('[data-responsibility-areas]'),form.querySelector('[data-collaboration-choices]')];
 const configs=[['area','Área responsable'],['person','Persona responsable'],['areas','Áreas colaboradoras'],['people','Personas colaboradoras']];
 configs.forEach(([key,label],i)=>{
  const section=sections[i<2?0:1];if(i%2===0)section.innerHTML='';
  section.insertAdjacentHTML('beforeend','<section class="mb-3"><h3 class="planning-role-heading fw-semibold">'+label+'</h3><input type="search" class="form-control form-control-sm mb-2" data-role-search="'+key+'" aria-label="Buscar '+label.toLowerCase()+'" placeholder="Buscar…"><p class="small text-body-secondary" data-role-notice="'+key+'" hidden></p><div data-role-options="'+key+'"></div></section>');
 });
 function sync(){values.innerHTML=Object.entries(selected).flatMap(([key,value])=>(Array.isArray(value)?value:[value]).map(v=>'<input type="hidden" name="'+key+'" value="'+esc(v)+'">')).join('');onChange();}
 function render(){
  const p=planning(),areas=p.areas.filter(a=>!a.deletedAt&&a.active!==false).sort((a,b)=>Number(b.name==='Institucional')-Number(a.name==='Institucional'));
  for(const [key] of configs){
   const query=form.querySelector('[data-role-search="'+key+'"]').value.toLocaleLowerCase('es');
   const isArea=key==='area'||key==='areas',multiple=key==='areas'||key==='people';
   const field=isArea?(multiple?'collaboratorAreaIds':'responsibleAreaId'):(multiple?'collaboratorPersonIds':'responsiblePersonId');
   const items=isArea?areas:(p.people||[]).filter(person=>key!=='person'||person.areaId===selected.responsibleAreaId);
   form.querySelector('[data-role-options="'+key+'"]').innerHTML=items.filter(item=>(item.name+' '+(p.areas.find(a=>a.id===item.areaId)?.name||'')).toLocaleLowerCase('es').includes(query)).map(item=>{
    const disabled=multiple&&item.id===(isArea?selected.responsibleAreaId:selected.responsiblePersonId),checked=multiple?selected[field].includes(item.id):selected[field]===item.id;
    const label=item.name,areaLabel=key==='people'?(p.areas.find(a=>a.id===item.areaId)?.name||''):'';
    return '<label class="d-flex align-items-center gap-2 mb-2"><input type="'+(multiple?'checkbox':'radio')+'" name="role-'+key+'" data-role-field="'+field+'" value="'+esc(item.id)+'" '+(checked?'checked ':'')+(disabled?'disabled ':'')+'>'+'<span>'+esc(label)+(areaLabel?'<small class="d-block text-body-secondary">'+esc(areaLabel)+'</small>':'')+'</span>'+(disabled?' <span class="badge text-bg-secondary">Responsable</span>':'')+'</label>';
   }).join('')||'<p class="small text-body-secondary">Sin coincidencias</p>';
  }
 }
 sections.forEach(section=>section.insertAdjacentHTML('beforeend','<p class="alert alert-danger planning-tile-error" data-tile-error role="alert" hidden></p>'));
 const change=e=>{
  const field=e.target.dataset.roleField;if(!field)return;
  const value=e.target.value;
  if(Array.isArray(selected[field]))selected[field]=e.target.checked?[...new Set([...selected[field],value])]:selected[field].filter(id=>id!==value);else selected[field]=value;
  if(field==='responsibleAreaId'){

   if(selected.responsiblePersonId&&!planning().people.some(p=>p.id===selected.responsiblePersonId&&p.areaId===value)){
    selected.responsiblePersonId='';const notice=form.querySelector('[data-role-notice="person"]');notice.textContent='El área cambió. Elige una persona responsable.';notice.hidden=false;
   }
   selected=promoteResponsibleArea(selected,value,planning().people);
  }
  if(field==='responsiblePersonId')selected.collaboratorPersonIds=selected.collaboratorPersonIds.filter(id=>id!==value);
  sync();render();form.querySelector('[data-role-field="'+field+'"][value="'+CSS.escape(value)+'"]')?.focus({preventScroll:true});
 };
 const input=e=>{if(e.target.dataset.roleSearch)render();};
 form.addEventListener('change',change);form.addEventListener('input',input);sync();render();
 return {state:()=>structuredClone(selected),validate:()=>{if(!selected.responsibleAreaId)throw Error('Elige el área responsable');return validatePeopleSelection(selected,planning(),{required:true});},open:()=>openActivityTile(form,'areas'),showError(message){const notice=form.querySelector('[data-role-notice="person"]');notice.hidden=false;notice.textContent=message;},destroy(){form.removeEventListener('change',change);form.removeEventListener('input',input);}};
}
