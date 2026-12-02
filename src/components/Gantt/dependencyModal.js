import {escapeHtml as esc} from '../../utils/dom.js';
import {predecessorIds} from '../../planning/dependencies.js';

const months=['ene.','feb.','mar.','abr.','may.','jun.','jul.','ago.','sep.','oct.','nov.','dic.'];
export function dependencyLabel(a){
 const [year,month,day]=a.start.split('-').map(Number),[endYear,endMonth,endDay]=a.end.split('-').map(Number);
 const end=`${endDay} ${months[endMonth-1]} ${endYear}`;
 const dates=a.start===a.end?end:year===endYear&&month===endMonth?`${day}–${end}`:year===endYear?`${day} ${months[month-1]}–${end}`:`${day} ${months[month-1]} ${year}–${end}`;
 return `${a.activityNumber} · ${a.title} · ${dates}`;
}
const normalize=value=>String(value).normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es').trim();
export function dependencyCandidates(catalog,id,selected=[],query=''){
 const byId=new Map(catalog.map(a=>[a.id,a])),blocked=new Set([id]);
 function reaches(id,seen=new Set()){
  if(blocked.has(id))return true;if(seen.has(id))return false;seen.add(id);
  return predecessorIds(byId.get(id)).some(parent=>reaches(parent,seen));
 }
 const q=normalize(query),byNumber=/^\d+$/.test(q)&&catalog.some(a=>a.activityNumber===Number(q));
 const dateText=iso=>`${Number(iso.slice(8,10))} ${months[Number(iso.slice(5,7))-1]} ${iso.slice(0,4)}`;
 return catalog.filter(a=>!a.deletedAt&&!selected.includes(a.id)&&!reaches(a.id)&&(byNumber?a.activityNumber===Number(q):normalize(`${dependencyLabel(a)} ${a.start} ${a.end} ${dateText(a.start)} ${dateText(a.end)} ${a.start.split('-').reverse().join('/')} ${a.end.split('-').reverse().join('/')}`).includes(q))).sort((a,b)=>a.activityNumber-b.activityNumber);
}
export const dependencyNoticeSummary=count=>`${count} ${count===1?'aviso':'avisos'} de dependencias`;

export function createDependencyModal({catalog,eventBus,actions}){
 let overlay=null,trigger=null,previousOverflow='',app=null,previousInert=false,busy=false,draft=[],current=null,keyboard=null;
 function close(restore=true){
  if(!overlay)return;
  keyboard?.abort();overlay.remove();overlay=null;document.body.style.overflow=previousOverflow;if(app)app.inert=previousInert;
  if(restore&&trigger?.isConnected)trigger.focus();current=null;
 }
 function shell(title,body){
  close(false);trigger=document.activeElement;previousOverflow=document.body.style.overflow;document.body.style.overflow='hidden';
  app=document.querySelector('#app');previousInert=app?.inert||false;if(app)app.inert=true;
  overlay=document.createElement('div');overlay.className='gantt-dependency-modal';
  overlay.innerHTML=`<div class="gantt-dependency-backdrop" data-modal-cancel></div><section role="dialog" aria-modal="true" aria-labelledby="gantt-dependency-title"><header class="d-flex justify-content-between align-items-start gap-3 mb-3"><h2 class="m-0" id="gantt-dependency-title">${esc(title)}</h2><button type="button" class="btn-close flex-shrink-0" data-modal-cancel aria-label="Cerrar"></button></header>${body}</section>`;
  document.body.append(overlay);
  keyboard=new AbortController();
  document.addEventListener('keydown',e=>{
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!busy)close();}
   else if(e.key==='Tab'&&!overlay.contains(document.activeElement)){e.preventDefault();overlay.querySelector('input,button:not(:disabled)')?.focus();}
  },{capture:true,signal:keyboard.signal});
  overlay.addEventListener('click',e=>{
   e.stopPropagation();if(busy)return;
   if(e.target.closest('[data-modal-cancel]')){close();return;}
   const go=e.target.closest('[data-modal-go]');if(go){const id=go.dataset.modalGo;close(false);eventBus.emit('gantt:go-to-activity',{id});return;}
   const remove=e.target.closest('[data-modal-remove]');if(remove){draft=draft.filter(id=>id!==remove.dataset.modalRemove);renderLists();overlay.querySelector('[data-modal-search]').focus();return;}
   const add=e.target.closest('[data-modal-add]');if(add){draft.push(add.dataset.modalAdd);renderLists();overlay.querySelector('[data-modal-search]').focus();}
  });
  overlay.addEventListener('keydown',e=>{
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();if(!busy)close();}
   if(e.key==='Tab'){
    const nodes=[...overlay.querySelectorAll('input,button:not(:disabled)')],first=nodes[0],last=nodes.at(-1);
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
   }
  });
 }
 function renderLists(){
  if(!overlay||!current)return;
  const items=catalog(),byId=new Map([...items,...(current.predecessors||[])].map(a=>[a.id,a]));
  overlay.querySelector('[data-modal-current]').innerHTML=draft.map(id=>byId.get(id)).filter(Boolean).map(a=>`<div class="gantt-modal-item"><span>${esc(dependencyLabel(a))}${a.deletedAt?' (retirada)':''}</span><button type="button" data-modal-go="${esc(a.id)}" ${a.deletedAt?'disabled':''}>Ir</button><button type="button" data-modal-remove="${esc(a.id)}">Quitar</button></div>`).join('')||'<p>Sin predecesoras.</p>';
  const q=overlay.querySelector('[data-modal-search]').value;
  overlay.querySelector('[data-modal-results]').innerHTML=dependencyCandidates(items,current.id,draft,q).map(a=>`<div class="gantt-modal-item"><span>${esc(dependencyLabel(a))}</span><button type="button" data-modal-add="${esc(a.id)}">Agregar</button></div>`).join('')||'<p>Sin coincidencias.</p>';
 }
 return {
  open(activity){
   shell(`Predecesoras de ${activity.title}`,`<form data-predecessor-modal="${esc(activity.id)}"><h3>Predecesoras actuales</h3><div data-modal-current></div><label class="gantt-modal-search">Buscar por nombre, Id o fecha<input type="search" data-modal-search aria-label="Buscar por nombre, Id o fecha" autocomplete="off"></label><div class="gantt-modal-results" data-modal-results></div><div role="alert" data-modal-error hidden></div><div class="gantt-modal-actions"><button type="submit">Guardar</button></div></form>`);
   current=activity;draft=[...predecessorIds(activity)];renderLists();
   overlay.querySelector('[data-modal-search]').addEventListener('input',renderLists);
   overlay.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;busy=true;
    const error=overlay.querySelector('[data-modal-error]');error.hidden=true;
    const numbers=draft.map(id=>catalog().find(a=>a.id===id)?.activityNumber).join(';');
    const controls=[...overlay.querySelectorAll('input,button')].filter(b=>!b.disabled);controls.forEach(b=>b.disabled=true);
    try{await actions.savePredecessors(activity.id,numbers);close(false);}
    catch(err){if(overlay){error.textContent=err.message;error.hidden=false;}}
    finally{busy=false;controls.filter(b=>b.isConnected).forEach(b=>b.disabled=false);}
   });
   overlay.querySelector('[data-modal-search]').focus();
  },
  notices(activities){
   const notices=activities.flatMap(a=>(a.dependencyNotices||[]).map(n=>({a,...n})));
   shell('Avisos de dependencias',`${notices.map(n=>`<button type="button" class="gantt-dependency-link dependency-${n.level}" data-modal-go="${esc(n.activityId)}"><i class="bi bi-exclamation-triangle" aria-hidden="true"></i> ${esc(n.a.activityNumber)} · ${esc(n.a.title)}<small>${esc(n.message)}</small></button>`).join('')}<div class="gantt-modal-actions"><button type="button" data-modal-cancel>Cerrar</button></div>`);
   overlay.querySelector('button')?.focus();
  },
  close,
  isOpen:()=>!!overlay
 };
}
