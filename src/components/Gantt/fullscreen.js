/** Reutiliza el mismo Gantt y su Store dentro de una ventana que cubre la página. */
export function createGanttFullscreen(element,{onChange=()=>{},onExit=()=>{}}={}){
 let shell=null,placeholder=null,overflow='';
 function fit(){if(shell){shell.style.width=`${window.innerWidth}px`;shell.style.height=`${window.innerHeight}px`;}}
 const nested=()=>document.querySelector('.gantt-dependency-modal,.planning-modal:not([hidden]),.planning-confirmation:not([hidden]),[data-gantt-popup],[data-gantt-options][open]');
 function exit({render=true,focus=true}={}){
  if(!shell)return;
  placeholder.replaceWith(element);shell.remove();shell=null;placeholder=null;
  element.classList.remove('gantt-fullscreen-view');document.body.classList.remove('gantt-fullscreen-open');
  document.body.style.overflow=document.querySelector('.planning-modal:not([hidden])')?'hidden':overflow;
  onExit(overflow);if(render)onChange();if(focus)element.querySelector('[data-gantt-fullscreen]')?.focus({preventScroll:true});
 }
 return {
  isOpen:()=>!!shell,
  toggle(){
   if(shell){exit();return;}
   overflow=document.body.style.overflow;document.body.style.overflow='hidden';document.body.classList.add('gantt-fullscreen-open');
   placeholder=document.createComment('Gantt');element.before(placeholder);
   shell=document.createElement('div');shell.className='gantt-fullscreen-shell planning-root';shell.setAttribute('role','dialog');shell.setAttribute('aria-modal','true');shell.setAttribute('aria-label','Cronograma Gantt en pantalla completa');
   document.body.append(shell);shell.append(element);fit();element.classList.add('gantt-fullscreen-view');onChange();element.querySelector('[data-gantt-fullscreen]')?.focus({preventScroll:true});
  },
  mount(signal){
   window.addEventListener('resize',fit,{signal});
   document.addEventListener('keydown',e=>{
    if(!shell||nested())return;
    if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();exit();return;}
    if(e.key==='Tab'){
     const nodes=[...element.querySelectorAll('button:not(:disabled),input:not(:disabled),select,[tabindex="0"]')],first=nodes[0],last=nodes.at(-1);
     if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
     else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
    }
   },{capture:true,signal});
   document.addEventListener('focusin',e=>{if(shell&&!nested()&&!element.contains(e.target))element.querySelector('[data-gantt-fullscreen]')?.focus();},{signal});
  },
  exit,
  destroy(){exit({render:false,focus:false});}
 };
}
