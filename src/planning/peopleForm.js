import {escapeHtml as esc} from '../utils/dom.js';
import {validatePeopleSelection} from './people.js';
import {closeActivityTile} from './activityTiles.js';

/** Las selecciones viven en el formulario original; la hoja superior solo las edita. */
export function createActivityPeople({form,planning,stack,activity={},onChange}){
 const doc=form.ownerDocument,id=form.closest('[data-filter-layer]').id+'-people';
 let areaId='',returnToForm=false;
 const values=doc.createElement('div');values.hidden=true;values.dataset.personSelection='';
 values.innerHTML=`<input type="hidden" name="responsiblePersonId" value="${esc(activity.responsiblePersonId||'')}"><span data-collaborator-inputs></span>`;form.append(values);
 let collaborators=[...(activity.collaboratorPersonIds||[])];
 const responsible=values.querySelector('[name="responsiblePersonId"]');
 const selectedAreas=()=>[...form.querySelectorAll('[name="areaIds"]:checked')].map(input=>input.value);
 const state=()=>({areaIds:selectedAreas(),responsiblePersonId:responsible.value,collaboratorPersonIds:[...collaborators]});
 function sync(){values.querySelector('[data-collaborator-inputs]').innerHTML=collaborators.map(value=>`<input type="hidden" name="collaboratorPersonIds" value="${esc(value)}">`).join('');onChange();}
 const content='<section class="mb-3"><h3>Responsable</h3><p class="small text-body-secondary" data-people-area></p><label class="d-block mb-2">Buscar responsable<input type="search" class="form-control form-control-sm" data-person-search="responsible" aria-label="Buscar responsable"></label><div data-person-options="responsible"></div></section><section><h3>Colaboradores <span class="small text-body-secondary">(opcional)</span></h3><label class="d-block mb-2">Buscar colaboradores<input type="search" class="form-control form-control-sm" data-person-search="collaborators" aria-label="Buscar colaboradores"></label><div data-person-options="collaborators"></div></section><p class="alert alert-danger mt-2" data-person-error role="alert" hidden></p><button type="button" class="btn btn-primary mt-3" data-people-done>Listo</button>';
 const layer=stack.create({id,title:'Personas',content,onRequestClose:()=>stack.close(id),onClosed:()=>{if(returnToForm){returnToForm=false;closeActivityTile(form);}},initialFocus:()=>layer.element.querySelector('[data-person-search]')});
 layer.element.dataset.peopleLayer='';
 function render(){
  const all=(planning().people||[]).filter(person=>planning().areas.some(area=>area.id===person.areaId)),area=planning().areas.find(area=>area.id===areaId);
  layer.element.querySelector('[data-people-area]').textContent=area?.name||'Elige un área';
  for(const section of ['responsible','collaborators']){
   const query=layer.element.querySelector(`[data-person-search="${section}"]`).value.trim().toLocaleLowerCase('es');
   const people=all.filter(person=>(section!=='responsible'||person.areaId===areaId)&&person.name.toLocaleLowerCase('es').includes(query));
   layer.element.querySelector(`[data-person-options="${section}"]`).innerHTML=people.map(person=>section==='responsible'?`<label><input type="radio" name="${esc(id)}-responsible" data-person-responsible value="${esc(person.id)}" ${responsible.value===person.id?'checked':''}>${esc(person.name)}</label>`:`<label><input type="checkbox" data-person-collaborator value="${esc(person.id)}" ${collaborators.includes(person.id)?'checked':''} ${responsible.value===person.id?'disabled':''}>${esc(person.name)}</label>`).join('')||'<p class="small text-body-secondary">Sin coincidencias</p>';
  }
 }
 function open(requestedArea,trigger){
  const areas=selectedAreas();areaId=areas.includes(requestedArea)?requestedArea:areas.at(-1)||'';
  if(!areaId){const error=form.querySelector('[data-responsibility-areas] [data-tile-error]');error.textContent='Elige un área';error.hidden=false;return;}
  returnToForm=false;layer.element.querySelectorAll('[data-person-search]').forEach(input=>input.value='');layer.element.querySelector('[data-person-error]').hidden=true;render();stack.open(id,trigger);
 }
 const onFormChange=event=>{
  const input=event.target;if(input.name!=='areaIds')return;
  const person=planning().people.find(person=>person.id===responsible.value),areas=selectedAreas();
  if(input.checked||person&&!areas.includes(person.areaId)){responsible.value='';sync();open(input.checked?input.value:areas.at(-1),input);}
  else sync();
 };
 const onLayerChange=event=>{
  const input=event.target;
  if(input.hasAttribute('data-person-responsible')){responsible.value=input.value;collaborators=collaborators.filter(value=>value!==input.value);sync();render();layer.element.querySelector(`[data-person-responsible][value="${CSS.escape(input.value)}"]`)?.focus({preventScroll:true});}
  if(input.hasAttribute('data-person-collaborator')){if(input.value===responsible.value)return;collaborators=input.checked?[...new Set([...collaborators,input.value])]:collaborators.filter(value=>value!==input.value);sync();}
 };
 const onLayerInput=event=>{if(event.target.hasAttribute('data-person-search'))render();};
 const onLayerClick=event=>{
  if(!event.target.closest('[data-people-done]'))return;
  try{validatePeopleSelection(state(),planning(),{required:true});returnToForm=true;stack.close(id);}
  catch(error){const target=layer.element.querySelector('[data-person-error]');target.textContent=error.message;target.hidden=false;}
 };
 const section=form.querySelector('[data-responsibility-areas]'),button=doc.createElement('button');button.type='button';button.className='btn btn-sm btn-outline-primary mb-2';button.dataset.peopleOpen='';button.textContent='Personas';section.querySelector('[data-area-search]').before(button);
 const show=()=>open(planning().people.find(person=>person.id===responsible.value)?.areaId,button);
 button.addEventListener('click',show);form.addEventListener('change',onFormChange);layer.element.addEventListener('change',onLayerChange);layer.element.addEventListener('input',onLayerInput);layer.element.addEventListener('click',onLayerClick);sync();
 return {state,open:show,showError(message){const target=layer.element.querySelector('[data-person-error]');target.textContent=message;target.hidden=false;},validate:()=>validatePeopleSelection(state(),planning(),{required:true}),destroy(){form.removeEventListener('change',onFormChange);layer.element.removeEventListener('change',onLayerChange);layer.element.removeEventListener('input',onLayerInput);layer.element.removeEventListener('click',onLayerClick);stack.remove(id);}};
}
